#!/usr/bin/env python3
"""
Air Traffic Control Simulator - Web Application
Main Flask server file
"""

import copy
import json
import os
import sqlite3
import threading
import time
import uuid
from datetime import datetime, timezone

from flask import Flask, render_template, request, jsonify, send_from_directory

app = Flask(__name__)

# User manual (static HTML + CSS under /Manual)
_MANUAL_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'Manual')

# In-memory active simulation sessions (hosted). Key: session_id, Value: session dict with state.
_sessions = {}

# If the host stops sending PUT /state (crash, lost network), drop the session after this idle time.
# Host tab close also triggers DELETE from the client (keepalive); this is a backup.
HOST_SESSION_IDLE_TTL_SEC = 120.0

# PP vertical merge disabled (speed/ALV/Mode-S come from host state + pp-lateral commands).
_pp_vertical_by_session = {}
_pp_vertical_lock = threading.RLock()
PP_VERTICAL_KEYS = frozenset()

# PP → host only (not merged on GET; EXE never sees this). Host polls lateral, ALV, speed commands.
_pp_lateral_by_session = {}
PP_LATERAL_CMD_TYPES = frozenset({'DCT', 'HDG', 'DCT_PATH', 'APPLY_PATH', 'ALV', 'SPD'})

# ATM (air traffic management display) trajectory: first EXE joiner is master id; patches are merged for
# EXE/PLN/INSTR/EVAL/OBS clients only. FMS/host + PP remain separate (host state + pp-lateral).
_atm_trajectory_lock = threading.RLock()
_atm_trajectory_by_session = {}  # session_id -> { 'masterClientId': str|None, 'patches': { aid: dict } }
# HOST: host pushes FMS-aligned ATM patches after waypoint progression / PP lateral (joiners merge via GET state.atmTrajectory).
ATM_TRAJECTORY_DL_ROLES = frozenset({'EXE', 'PLN', 'INSTR', 'EVAL', 'OBS', 'HOST'})

# Directory for shared data (sectors/exercises) - same for all clients
DATA_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'data')
SECTORS_FILE = os.path.join(DATA_DIR, 'sectors.json')
EXERCISES_FILE = os.path.join(DATA_DIR, 'exercises.json')
FLOWS_LIBRARY_FILE = os.path.join(DATA_DIR, 'flows.json')
AIRCRAFT_OVERRIDES_FILE = os.path.join(DATA_DIR, 'aircraft_db_overrides.json')
TURN_RATE_BANDS_FILE = os.path.join(DATA_DIR, 'turn_rate_bands.json')
SIM_SETTINGS_PRESETS_FILE = os.path.join(DATA_DIR, 'sim_settings_presets.json')
JOIN_SLOTS_DB = os.path.join(DATA_DIR, 'session_join_slots.sqlite3')
JOIN_SLOT_EXCLUSIVE_ROLES = frozenset({'EXE', 'PLN', 'INSTR', 'EVAL'})
JOIN_SLOT_ALLOWED_ROLES = frozenset({'EXE', 'PLN', 'INSTR', 'EVAL', 'OBS', 'PP'})
JOIN_SLOT_NON_EXCLUSIVE_ROLES = frozenset({'OBS', 'PP'})  # no DB row; unlimited users
JOIN_SLOT_TTL_SEC = 10.0  # drop slot ~10s after last heartbeat (disconnect)
_join_slots_lock = threading.RLock()


def _merge_pp_vertical_into_state(session_id, state):
    """Apply latest PP vertical patches onto a session state dict (mutates state)."""
    if not isinstance(state, dict):
        return
    with _pp_vertical_lock:
        ov_all = dict(_pp_vertical_by_session.get(session_id) or {})
    if not ov_all:
        return
    sim = state.get('simulationData') or {}
    aircraft = sim.get('aircraft')
    if not isinstance(aircraft, list):
        return
    for ac in aircraft:
        if not isinstance(ac, dict):
            continue
        aid = ac.get('id')
        if aid is None:
            continue
        patch = ov_all.get(str(aid))
        if not isinstance(patch, dict):
            continue
        for k, v in patch.items():
            if k in PP_VERTICAL_KEYS:
                ac[k] = v


def _join_slots_run(fn):
    """Run fn(conn) with a short-lived SQLite connection (shared across workers)."""
    _ensure_data_dir()
    with _join_slots_lock:
        conn = sqlite3.connect(JOIN_SLOTS_DB, timeout=20, check_same_thread=False)
        try:
            conn.execute(
                '''CREATE TABLE IF NOT EXISTS session_join_slots (
                    session_id TEXT NOT NULL,
                    atc_sector_id TEXT NOT NULL,
                    role TEXT NOT NULL,
                    client_id TEXT NOT NULL,
                    last_seen REAL NOT NULL,
                    PRIMARY KEY (session_id, atc_sector_id, role)
                )'''
            )
            conn.execute(
                '''CREATE TABLE IF NOT EXISTS session_pp_presence (
                    session_id TEXT NOT NULL,
                    atc_sector_id TEXT NOT NULL,
                    client_id TEXT NOT NULL,
                    last_seen REAL NOT NULL,
                    PRIMARY KEY (session_id, atc_sector_id, client_id)
                )'''
            )
            conn.commit()
            return fn(conn)
        finally:
            conn.close()


def _join_slots_prune(conn, now=None):
    t = now if now is not None else time.time()
    conn.execute(
        'DELETE FROM session_join_slots WHERE (? - last_seen) > ?',
        (t, JOIN_SLOT_TTL_SEC),
    )
    conn.execute(
        'DELETE FROM session_pp_presence WHERE (? - last_seen) > ?',
        (t, JOIN_SLOT_TTL_SEC),
    )


def _join_slots_prune_stale_global():
    """Expire disconnected users' slots (no heartbeat within TTL). Must run on hot paths:
    join-slots alone is not enough if nobody has the join modal open."""
    def work(conn):
        _join_slots_prune(conn, time.time())
        conn.commit()

    try:
        _join_slots_run(work)
    except Exception:
        pass


def _remove_session_and_cleanup(session_id):
    """Remove hosted session from memory and SQLite join rows. Idempotent."""

    def work(conn):
        conn.execute('DELETE FROM session_join_slots WHERE session_id = ?', (session_id,))
        conn.execute('DELETE FROM session_pp_presence WHERE session_id = ?', (session_id,))
        conn.commit()

    try:
        _join_slots_run(work)
    except Exception:
        pass
    if session_id in _sessions:
        del _sessions[session_id]
    with _pp_vertical_lock:
        _pp_vertical_by_session.pop(session_id, None)
        _pp_lateral_by_session.pop(session_id, None)
    with _atm_trajectory_lock:
        _atm_trajectory_by_session.pop(session_id, None)


def _merge_atm_into_state(session_id, state_out):
    """Attach ATM display trajectory (non-FMS) for DL clients; PP/host ignore when merging client-side."""
    if not isinstance(state_out, dict):
        return
    with _atm_trajectory_lock:
        bucket = _atm_trajectory_by_session.get(session_id)
    if not bucket:
        return
    state_out['atmTrajectory'] = {
        'masterClientId': bucket.get('masterClientId'),
        'patches': copy.deepcopy(bucket.get('patches') or {}),
    }


def _prune_stale_host_sessions():
    """Drop sessions whose host has not refreshed activity within HOST_SESSION_IDLE_TTL_SEC."""
    now = time.time()
    for sid, s in list(_sessions.items()):
        last = float(s.get('lastHostActivityAt') or s.get('createdAt') or 0)
        if now - last > HOST_SESSION_IDLE_TTL_SEC:
            _remove_session_and_cleanup(sid)


def _ensure_data_dir():
    os.makedirs(DATA_DIR, exist_ok=True)


def _read_json(path, default):
    _ensure_data_dir()
    if not os.path.isfile(path):
        return default
    try:
        with open(path, 'r', encoding='utf-8') as f:
            return json.load(f)
    except (json.JSONDecodeError, OSError):
        return default


def _write_json(path, data):
    _ensure_data_dir()
    with open(path, 'w', encoding='utf-8') as f:
        json.dump(data, f, indent=2, ensure_ascii=False)


@app.route('/')
def index():
    """Main index page with navigation buttons"""
    return render_template('index.html')


@app.route('/manual')
@app.route('/manual/')
def manual_index():
    """AiTC user manual (HTML + CSS)."""
    return send_from_directory(_MANUAL_DIR, 'index.html')


@app.route('/manual/<path:filename>')
def manual_static(filename):
    """CSS and other assets for the manual."""
    return send_from_directory(_MANUAL_DIR, filename)


@app.route('/health')
def health():
    """Health check endpoint"""
    return {'status': 'ok', 'service': 'ATC Simulator'}


@app.route('/api/sectors', methods=['GET'])
def api_get_sectors():
    """Return sectors shared across all clients."""
    data = _read_json(SECTORS_FILE, [])
    return jsonify({'sectors': data if isinstance(data, list) else []})


@app.route('/api/sectors', methods=['POST', 'PUT'])
def api_save_sectors():
    """Save sectors (shared across all clients)."""
    try:
        body = request.get_json(force=True, silent=True) or {}
        sectors = body.get('sectors', [])
        if not isinstance(sectors, list):
            sectors = []
        _write_json(SECTORS_FILE, sectors)
        return jsonify({'ok': True})
    except Exception as e:
        return jsonify({'ok': False, 'error': str(e)}), 400


@app.route('/api/exercises', methods=['GET'])
def api_get_exercises():
    """Return exercises shared across all clients."""
    data = _read_json(EXERCISES_FILE, [])
    return jsonify({'exercises': data if isinstance(data, list) else []})


@app.route('/api/exercises', methods=['POST', 'PUT'])
def api_save_exercises():
    """Save exercises (shared across all clients)."""
    try:
        body = request.get_json(force=True, silent=True) or {}
        exercises = body.get('exercises', [])
        if not isinstance(exercises, list):
            exercises = []
        _write_json(EXERCISES_FILE, exercises)
        return jsonify({'ok': True})
    except Exception as e:
        return jsonify({'ok': False, 'error': str(e)}), 400


@app.route('/api/flows', methods=['GET'])
def api_get_flows_library():
    """Named flow packages (per airspace), stored in flows.json."""
    data = _read_json(FLOWS_LIBRARY_FILE, [])
    return jsonify({'flows': data if isinstance(data, list) else []})


@app.route('/api/flows', methods=['POST', 'PUT'])
def api_save_flows_library():
    """Append a flow package or replace the full library."""
    try:
        body = request.get_json(force=True, silent=True) or {}
        if isinstance(body.get('append'), dict):
            entry = body['append']
            flows_list = _read_json(FLOWS_LIBRARY_FILE, [])
            if not isinstance(flows_list, list):
                flows_list = []
            pkg_name = str(entry.get('packageName') or '').strip() or 'Untitled'
            sector_id = str(entry.get('sectorId') or '').strip()
            sector_name = str(entry.get('sectorName') or '').strip()
            raw_flows = entry.get('flows')
            flows_payload = raw_flows if isinstance(raw_flows, list) else []
            new_id = f"{int(time.time() * 1000)}_{uuid.uuid4().hex[:10]}"
            package = {
                'id': new_id,
                'packageName': pkg_name,
                'sectorId': sector_id,
                'sectorName': sector_name,
                'savedAt': datetime.now(timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ'),
                'flows': copy.deepcopy(flows_payload),
            }
            flows_list.append(package)
            _write_json(FLOWS_LIBRARY_FILE, flows_list)
            return jsonify({'ok': True, 'id': new_id, 'flows': flows_list})
        flows_list = body.get('flows', [])
        if not isinstance(flows_list, list):
            flows_list = []
        _write_json(FLOWS_LIBRARY_FILE, flows_list)
        return jsonify({'ok': True, 'flows': flows_list})
    except Exception as e:
        return jsonify({'ok': False, 'error': str(e)}), 400


@app.route('/api/aircraft-db-overrides', methods=['GET'])
def api_get_aircraft_db_overrides():
    """Return aircraft DB overrides (raw text) shared across all clients."""
    data = _read_json(AIRCRAFT_OVERRIDES_FILE, {})
    raw = data.get('raw', '') if isinstance(data, dict) else ''
    return jsonify({'raw': raw})


@app.route('/api/aircraft-db-overrides', methods=['POST', 'PUT'])
def api_save_aircraft_db_overrides():
    """Save aircraft DB overrides (shared across all clients)."""
    try:
        body = request.get_json(force=True, silent=True) or {}
        raw = body.get('raw', '')
        if not isinstance(raw, str):
            raw = ''
        _write_json(AIRCRAFT_OVERRIDES_FILE, {'raw': raw})
        return jsonify({'ok': True})
    except Exception as e:
        return jsonify({'ok': False, 'error': str(e)}), 400


@app.route('/api/turn-rate-bands', methods=['GET'])
def api_get_turn_rate_bands():
    """Return turn rate bands (turn radius config) shared across all clients."""
    data = _read_json(TURN_RATE_BANDS_FILE, [])
    bands = data if isinstance(data, list) else []
    return jsonify({'bands': bands})


@app.route('/api/turn-rate-bands', methods=['POST', 'PUT'])
def api_save_turn_rate_bands():
    """Save turn rate bands (shared across all clients)."""
    try:
        body = request.get_json(force=True, silent=True) or {}
        bands = body.get('bands', [])
        if not isinstance(bands, list):
            bands = []
        _write_json(TURN_RATE_BANDS_FILE, bands)
        return jsonify({'ok': True})
    except Exception as e:
        return jsonify({'ok': False, 'error': str(e)}), 400


@app.route('/api/sim-settings-presets', methods=['GET'])
def api_get_sim_settings_presets():
    """Return all named sim settings presets (shared across all clients)."""
    data = _read_json(SIM_SETTINGS_PRESETS_FILE, [])
    presets = data if isinstance(data, list) else []
    return jsonify({'presets': presets})


@app.route('/api/sim-settings-presets', methods=['POST'])
def api_save_sim_settings_preset():
    """Save a new named preset (shared across all clients). Body: { "name": "...", "settings": { ... } }."""
    try:
        body = request.get_json(force=True, silent=True) or {}
        name = (body.get('name') or '').strip()
        if not name:
            return jsonify({'ok': False, 'error': 'Name is required'}), 400
        settings = body.get('settings')
        if not isinstance(settings, dict):
            return jsonify({'ok': False, 'error': 'settings object is required'}), 400
        presets = _read_json(SIM_SETTINGS_PRESETS_FILE, [])
        if not isinstance(presets, list):
            presets = []
        import time
        preset_id = str(int(time.time() * 1000))
        presets.append({
            'id': preset_id,
            'name': name,
            'createdAt': preset_id,
            'settings': settings
        })
        _write_json(SIM_SETTINGS_PRESETS_FILE, presets)
        return jsonify({'ok': True, 'id': preset_id})
    except Exception as e:
        return jsonify({'ok': False, 'error': str(e)}), 400


@app.route('/api/sim-settings-presets/<preset_id>', methods=['DELETE'])
def api_delete_sim_settings_preset(preset_id):
    """Remove a saved preset by id."""
    try:
        pid = (preset_id or '').strip()
        if not pid:
            return jsonify({'ok': False, 'error': 'id required'}), 400
        presets = _read_json(SIM_SETTINGS_PRESETS_FILE, [])
        if not isinstance(presets, list):
            presets = []
        new_presets = [p for p in presets if not (isinstance(p, dict) and str(p.get('id')) == pid)]
        if len(new_presets) == len(presets):
            return jsonify({'ok': False, 'error': 'Preset not found'}), 404
        _write_json(SIM_SETTINGS_PRESETS_FILE, new_presets)
        return jsonify({'ok': True})
    except Exception as e:
        return jsonify({'ok': False, 'error': str(e)}), 400


# --- Simulation sessions (Host / Join) ---

@app.route('/api/sessions', methods=['GET'])
def api_list_sessions():
    """List active sessions (for Join). Includes sessions before first /state PUT so the list is not empty during host startup."""
    _prune_stale_host_sessions()
    _join_slots_prune_stale_global()
    out = []
    for sid, s in list(_sessions.items()):
        out.append({
            'id': sid,
            'name': s.get('name', ''),
            'mode': s.get('mode', 'DL'),
            'exerciseName': s.get('exerciseName', ''),
            'sectorName': s.get('sectorName', ''),
            'hasState': bool(s.get('state')),
        })
    return jsonify({'sessions': out})


@app.route('/api/sessions/check-name', methods=['GET'])
def api_check_session_name():
    """Check if a session name is available (no duplicate active names)."""
    name = (request.args.get('name') or '').strip()
    if not name:
        return jsonify({'available': False, 'error': 'Name is required'}), 400
    for s in _sessions.values():
        if (s.get('name') or '').strip().lower() == name.lower():
            return jsonify({'available': False})
    return jsonify({'available': True})


@app.route('/api/sessions', methods=['POST'])
def api_create_session():
    """Create a new hosted session. Body: name, exerciseId, sectorId, exerciseName, sectorName. Mode is always DL."""
    try:
        body = request.get_json(force=True, silent=True) or {}
        name = (body.get('name') or '').strip()
        if not name:
            return jsonify({'ok': False, 'error': 'Session name is required'}), 400
        for s in _sessions.values():
            if (s.get('name') or '').strip().lower() == name.lower():
                return jsonify({'ok': False, 'error': 'Session name already in use'}), 409
        session_id = str(uuid.uuid4())
        now = time.time()
        # Hosted sessions are always DL (host full control); client cannot override.
        _sessions[session_id] = {
            'id': session_id,
            'name': name,
            'mode': 'DL',
            'exerciseId': body.get('exerciseId'),
            'sectorId': body.get('sectorId'),
            'exerciseName': body.get('exerciseName', ''),
            'sectorName': body.get('sectorName', ''),
            'createdAt': now,
            'lastHostActivityAt': now,
            'state': None,
        }
        return jsonify({'ok': True, 'sessionId': session_id, 'name': name, 'mode': _sessions[session_id]['mode']})
    except Exception as e:
        return jsonify({'ok': False, 'error': str(e)}), 400


class JoinSlotClaimConflict(Exception):
    """Raised when an exclusive role is already held by another client."""


@app.route('/api/sessions/<session_id>/join-slots', methods=['GET'])
def api_get_join_slots(session_id):
    """List active exclusive slots; pass ?clientId= so UI can mark occupiedByOther."""
    if session_id not in _sessions:
        return jsonify({'error': 'Session not found'}), 404
    viewer = (request.args.get('clientId') or '').strip()

    def work(conn):
        now = time.time()
        _join_slots_prune(conn, now)
        cur = conn.execute(
            'SELECT atc_sector_id, role, client_id FROM session_join_slots WHERE session_id = ?',
            (session_id,),
        )
        taken = []
        for atc_id, role, cid in cur.fetchall():
            if role not in JOIN_SLOT_EXCLUSIVE_ROLES:
                continue
            cid = cid or ''
            taken.append({
                'atcSectorId': atc_id,
                'role': role,
                'clientId': cid,
                'occupiedByOther': bool(cid and cid != viewer),
            })
        cur2 = conn.execute(
            'SELECT DISTINCT atc_sector_id FROM session_pp_presence WHERE session_id = ? AND (? - last_seen) <= ?',
            (session_id, now, JOIN_SLOT_TTL_SEC),
        )
        pp_sectors = [row[0] for row in cur2.fetchall() if row and row[0]]
        conn.commit()
        return taken, pp_sectors

    taken, pp_sectors = _join_slots_run(work)
    return jsonify({'taken': taken, 'ppSectors': pp_sectors})


@app.route('/api/sessions/<session_id>/join-slots/claim', methods=['POST'])
def api_claim_join_slot(session_id):
    """Reserve an exclusive role (one holder per session+sector+role). OBS and PP do not use DB."""
    if session_id not in _sessions:
        return jsonify({'ok': False, 'error': 'Session not found'}), 404
    body = request.get_json(force=True, silent=True) or {}
    client_id = (body.get('clientId') or '').strip()
    atc_sector_id = (body.get('atcSectorId') or '').strip()
    role = (body.get('role') or '').strip().upper()
    if not client_id or not atc_sector_id or not role:
        return jsonify({'ok': False, 'error': 'clientId, atcSectorId and role are required'}), 400
    if role not in JOIN_SLOT_ALLOWED_ROLES:
        return jsonify({'ok': False, 'error': 'Invalid role'}), 400
    if role in JOIN_SLOT_NON_EXCLUSIVE_ROLES:
        return jsonify({'ok': True})

    try:
        def work(conn):
            now = time.time()
            _join_slots_prune(conn, now)
            cur = conn.execute(
                '''SELECT client_id, last_seen FROM session_join_slots
                   WHERE session_id = ? AND atc_sector_id = ? AND role = ?''',
                (session_id, atc_sector_id, role),
            )
            row = cur.fetchone()
            if row:
                other_id, last_seen = row[0], float(row[1] or 0)
                if other_id and other_id != client_id and (now - last_seen) <= JOIN_SLOT_TTL_SEC:
                    raise JoinSlotClaimConflict()
            conn.execute(
                '''INSERT OR REPLACE INTO session_join_slots
                   (session_id, atc_sector_id, role, client_id, last_seen)
                   VALUES (?, ?, ?, ?, ?)''',
                (session_id, atc_sector_id, role, client_id, now),
            )
            conn.commit()

        _join_slots_run(work)
        if role == 'EXE':
            with _atm_trajectory_lock:
                b = _atm_trajectory_by_session.setdefault(session_id, {'masterClientId': None, 'patches': {}})
                if not b.get('masterClientId'):
                    b['masterClientId'] = client_id
        return jsonify({'ok': True})
    except JoinSlotClaimConflict:
        return jsonify({'ok': False, 'error': 'Role already taken'}), 409
    except Exception as e:
        return jsonify({'ok': False, 'error': str(e)}), 500


@app.route('/api/sessions/<session_id>/join-slots/heartbeat', methods=['POST'])
def api_heartbeat_join_slot(session_id):
    """Refresh lease for an exclusive slot."""
    if session_id not in _sessions:
        return jsonify({'ok': False, 'error': 'Session not found'}), 404
    body = request.get_json(force=True, silent=True) or {}
    client_id = (body.get('clientId') or '').strip()
    atc_sector_id = (body.get('atcSectorId') or '').strip()
    role = (body.get('role') or '').strip().upper()
    if not client_id:
        return jsonify({'ok': False, 'error': 'clientId required'}), 400
    if role in JOIN_SLOT_NON_EXCLUSIVE_ROLES or role not in JOIN_SLOT_EXCLUSIVE_ROLES:
        return jsonify({'ok': True})

    def work(conn):
        now = time.time()
        _join_slots_prune(conn, now)
        cur = conn.execute(
            '''UPDATE session_join_slots SET last_seen = ?
               WHERE session_id = ? AND atc_sector_id = ? AND role = ? AND client_id = ?''',
            (now, session_id, atc_sector_id, role, client_id),
        )
        conn.commit()
        return cur.rowcount > 0

    ok = _join_slots_run(work)
    if not ok:
        return jsonify({'ok': False, 'error': 'No active claim'}), 404
    return jsonify({'ok': True})


@app.route('/api/sessions/<session_id>/join-slots/release', methods=['POST'])
def api_release_join_slots(session_id):
    """Release all exclusive slots for this client in this session."""
    body = request.get_json(force=True, silent=True) or {}
    client_id = (body.get('clientId') or '').strip()
    if not client_id:
        return jsonify({'ok': False, 'error': 'clientId required'}), 400

    def work(conn):
        conn.execute(
            'DELETE FROM session_join_slots WHERE session_id = ? AND client_id = ?',
            (session_id, client_id),
        )
        conn.execute(
            'DELETE FROM session_pp_presence WHERE session_id = ? AND client_id = ?',
            (session_id, client_id),
        )
        conn.commit()

    _join_slots_run(work)
    return jsonify({'ok': True})


@app.route('/api/sessions/<session_id>/join-slots/pp-presence', methods=['POST'])
def api_pp_presence_heartbeat(session_id):
    """PP (and similar) clients heartbeat so EXE can know a PP is active on this ATC sector."""
    if session_id not in _sessions:
        return jsonify({'ok': False, 'error': 'Session not found'}), 404
    body = request.get_json(force=True, silent=True) or {}
    client_id = (body.get('clientId') or '').strip()
    atc_sector_id = (body.get('atcSectorId') or '').strip()
    if not client_id or not atc_sector_id:
        return jsonify({'ok': False, 'error': 'clientId and atcSectorId are required'}), 400

    def work(conn):
        now = time.time()
        _join_slots_prune(conn, now)
        conn.execute(
            '''INSERT OR REPLACE INTO session_pp_presence
               (session_id, atc_sector_id, client_id, last_seen)
               VALUES (?, ?, ?, ?)''',
            (session_id, atc_sector_id, client_id, now),
        )
        conn.commit()

    _join_slots_run(work)
    return jsonify({'ok': True})


@app.route('/api/sessions/<session_id>/pp-vertical', methods=['POST'])
def api_pp_vertical_push(session_id):
    """PP client: optional vertical keys (currently none); speed/ALV use pp-lateral."""
    if session_id not in _sessions:
        return jsonify({'ok': False, 'error': 'Session not found'}), 404
    body = request.get_json(force=True, silent=True) or {}
    client_id = (body.get('clientId') or '').strip()
    aircraft = body.get('aircraft')
    if not client_id:
        return jsonify({'ok': False, 'error': 'clientId required'}), 400
    if not isinstance(aircraft, dict):
        return jsonify({'ok': False, 'error': 'aircraft map required'}), 400

    with _pp_vertical_lock:
        bucket = _pp_vertical_by_session.setdefault(session_id, {})
        for aid, patch in aircraft.items():
            if not isinstance(patch, dict):
                continue
            key = str(aid)
            cleaned = {k: v for k, v in patch.items() if k in PP_VERTICAL_KEYS}
            if not cleaned:
                continue
            prev = bucket.get(key)
            if isinstance(prev, dict):
                prev.update(cleaned)
                bucket[key] = prev
            else:
                bucket[key] = cleaned
    return jsonify({'ok': True})


def _clean_pp_lateral_aircraft_patch(patch):
    """Keep cmdSeq + cmd object with allowed type."""
    if not isinstance(patch, dict):
        return None
    out = {}
    try:
        out['cmdSeq'] = int(patch.get('cmdSeq'))
    except (TypeError, ValueError):
        return None
    cmd = patch.get('cmd')
    if not isinstance(cmd, dict):
        return None
    ctype = (cmd.get('type') or '').strip().upper()
    if ctype not in PP_LATERAL_CMD_TYPES:
        return None
    cleaned_cmd = {'type': ctype}
    if ctype == 'DCT':
        try:
            cleaned_cmd['wpIdx'] = int(cmd.get('wpIdx'))
        except (TypeError, ValueError):
            return None
        cleaned_cmd['immediate'] = bool(cmd.get('immediate', True))
    elif ctype == 'HDG':
        try:
            cleaned_cmd['headingDeg'] = int(cmd.get('headingDeg'))
        except (TypeError, ValueError):
            return None
        cleaned_cmd['immediate'] = bool(cmd.get('immediate', True))
    elif ctype == 'DCT_PATH':
        pts = cmd.get('pathPoints')
        if not isinstance(pts, list):
            return None
        path_points = []
        for p in pts:
            if not isinstance(p, dict):
                continue
            try:
                lat = float(p.get('lat'))
                lon = float(p.get('lon'))
            except (TypeError, ValueError):
                continue
            if not (isinstance(lat, (int, float)) and isinstance(lon, (int, float))):
                continue
            name = p.get('name')
            path_points.append({
                'lat': lat,
                'lon': lon,
                'name': (name if isinstance(name, str) else '') or '',
            })
        if len(pts) > 0 and not path_points:
            return None
        try:
            rj = int(cmd.get('rejoinPointIdx'))
        except (TypeError, ValueError):
            return None
        cleaned_cmd['pathPoints'] = path_points
        cleaned_cmd['rejoinPointIdx'] = rj
    elif ctype == 'APPLY_PATH':
        pts = cmd.get('pathPoints')
        if not isinstance(pts, list) or not pts:
            return None
        path_points = []
        for p in pts:
            if not isinstance(p, dict):
                continue
            try:
                lat = float(p.get('lat'))
                lon = float(p.get('lon'))
            except (TypeError, ValueError):
                continue
            if not (isinstance(lat, (int, float)) and isinstance(lon, (int, float))):
                continue
            name = p.get('name')
            path_points.append({
                'lat': lat,
                'lon': lon,
                'name': (name if isinstance(name, str) else '') or '',
            })
        if not path_points:
            return None
        cleaned_cmd['pathPoints'] = path_points
    elif ctype == 'ALV':
        try:
            tf = int(cmd.get('targetFl'))
        except (TypeError, ValueError):
            return None
        if tf < 0 or tf > 500 or (tf % 10) != 0:
            return None
        cleaned_cmd['targetFl'] = tf
    elif ctype == 'SPD':
        st = (cmd.get('speedType') or '').strip().upper()
        if st not in ('IAS', 'MACH'):
            return None
        cleaned_cmd['speedType'] = st
        if st == 'IAS':
            try:
                iv = int(cmd.get('value'))
            except (TypeError, ValueError):
                return None
            if iv < 0 or iv > 500 or (iv % 10) != 0:
                return None
            cleaned_cmd['value'] = iv
        else:
            try:
                fv = float(cmd.get('value'))
            except (TypeError, ValueError):
                return None
            if fv < 0.29 or fv > 0.96:
                return None
            cleaned_cmd['value'] = round(fv, 2)
    out['cmd'] = cleaned_cmd
    return out


@app.route('/api/sessions/<session_id>/pp-lateral', methods=['GET', 'POST'])
def api_pp_lateral(session_id):
    """PP POST: lateral commands for host only. GET: host polls (not used by EXE)."""
    if session_id not in _sessions:
        return jsonify({'ok': False, 'error': 'Session not found'}), 404
    if request.method == 'GET':
        with _pp_vertical_lock:
            snap = copy.deepcopy(_pp_lateral_by_session.get(session_id) or {})
        return jsonify({'ok': True, 'aircraft': snap})
    body = request.get_json(force=True, silent=True) or {}
    client_id = (body.get('clientId') or '').strip()
    aircraft = body.get('aircraft')
    if not client_id:
        return jsonify({'ok': False, 'error': 'clientId required'}), 400
    if not isinstance(aircraft, dict):
        return jsonify({'ok': False, 'error': 'aircraft map required'}), 400

    with _pp_vertical_lock:
        bucket = _pp_lateral_by_session.setdefault(session_id, {})
        for aid, patch in aircraft.items():
            cleaned = _clean_pp_lateral_aircraft_patch(patch)
            if cleaned:
                bucket[str(aid)] = cleaned
    return jsonify({'ok': True})


@app.route('/api/sessions/<session_id>/state', methods=['PUT'])
def api_update_session_state(session_id):
    """Host pushes simulation state (called periodically by host)."""
    s = _sessions.get(session_id)
    if not s:
        return jsonify({'ok': False, 'error': 'Session not found'}), 404
    _join_slots_prune_stale_global()
    try:
        body = request.get_json(force=True, silent=True) or {}
        prev_state = s.get('state') or {}
        if isinstance(prev_state, dict) and isinstance(body, dict):
            if 'trajectoryAircraftIds' not in body and 'trajectoryAircraftIds' in prev_state:
                body['trajectoryAircraftIds'] = prev_state['trajectoryAircraftIds']
        # Monotonic per host PUT so joiners can reject stale HTTP out-of-order GETs without blocking rewind
        # (rewind lowers simulationSimTimeMs but always carries a newer hostStateSeq).
        if isinstance(body, dict):
            prev_seq = 0
            if isinstance(prev_state, dict):
                try:
                    prev_seq = int(prev_state.get('hostStateSeq') or 0)
                except (TypeError, ValueError):
                    prev_seq = 0
            body['hostStateSeq'] = prev_seq + 1
        s['state'] = body
        s['lastHostActivityAt'] = time.time()
        return jsonify({'ok': True})
    except Exception as e:
        return jsonify({'ok': False, 'error': str(e)}), 400


@app.route('/api/sessions/<session_id>/trajectory-toggle', methods=['POST'])
def api_trajectory_toggle(session_id):
    """Toggle middle-click trajectory overlay for an aircraft (shared across all session clients)."""
    s = _sessions.get(session_id)
    if not s:
        return jsonify({'ok': False, 'error': 'Session not found'}), 404
    st = s.get('state')
    # Never create a minimal state dict here — that would wipe simulationData until the next host PUT.
    if not isinstance(st, dict) or not st.get('simulationData'):
        return jsonify({'ok': False, 'error': 'Session state not ready (host must push state first)'}), 409
    body = request.get_json(force=True, silent=True) or {}
    aid = body.get('aircraftId')
    force_off = bool(body.get('forceOff'))
    ids = []
    raw = st.get('trajectoryAircraftIds')
    if isinstance(raw, list):
        ids = list(raw)
    key_set = {str(x) for x in ids}
    aid_str = str(aid)
    if force_off or aid_str in key_set:
        ids = [x for x in ids if str(x) != aid_str]
    else:
        ids.append(aid)
    st['trajectoryAircraftIds'] = ids
    s['lastHostActivityAt'] = time.time()
    return jsonify({'ok': True, 'trajectoryAircraftIds': ids})


@app.route('/api/sessions/<session_id>/atm-trajectory', methods=['POST'])
def api_atm_trajectory_patch(session_id):
    """ATM display trajectory edits from EXE/PLN/INSTR/EVAL/OBS (not FMS). Merges into session bucket; GET state.atmTrajectory
    fans out to every joiner (including the first EXE client id in masterClientId). Same path for XLV (exitLevelFl), transfer
    metadata (transferFromAtcSectorId, transferToSectorNameNorm, transferReceiverAssumed), and flight status (exeFlightStatus,
    etc.) so TOU/TIN/ASSUME/COU/UOU stay aligned across all connected DL positions."""
    if session_id not in _sessions:
        return jsonify({'ok': False, 'error': 'Session not found'}), 404
    body = request.get_json(force=True, silent=True) or {}
    role = (body.get('role') or '').strip().upper()
    client_id = (body.get('clientId') or '').strip()
    if role == 'HOST':
        client_id = client_id or 'host'
    patches_in = body.get('patches')
    if not client_id:
        return jsonify({'ok': False, 'error': 'clientId required'}), 400
    if role == 'PP':
        return jsonify({'ok': False, 'error': 'PP uses host FMS (pp-lateral), not ATM'}), 400
    if role not in ATM_TRAJECTORY_DL_ROLES:
        return jsonify({'ok': False, 'error': 'Invalid role'}), 400
    if not isinstance(patches_in, dict):
        return jsonify({'ok': False, 'error': 'patches object required'}), 400
    with _atm_trajectory_lock:
        bucket = _atm_trajectory_by_session.setdefault(session_id, {'masterClientId': None, 'patches': {}})
        out = bucket['patches']
        for aid, patch in patches_in.items():
            if patch is None:
                out.pop(str(aid), None)
                continue
            if not isinstance(patch, dict):
                continue
            sid = str(aid)
            if sid in out and isinstance(out[sid], dict):
                merged = copy.deepcopy(out[sid])
                merged.update(patch)
                out[sid] = merged
            else:
                out[sid] = copy.deepcopy(patch)
    _sessions[session_id]['lastHostActivityAt'] = time.time()
    return jsonify({'ok': True})


@app.route('/api/sessions/<session_id>', methods=['GET'])
def api_get_session(session_id):
    """Get session metadata and current state (for Join)."""
    _prune_stale_host_sessions()
    s = _sessions.get(session_id)
    if not s:
        return jsonify({'error': 'Session not found'}), 404
    state = s.get('state')
    if not state:
        return jsonify({'error': 'Session has no state yet'}), 404
    _join_slots_prune_stale_global()
    state_out = copy.deepcopy(state)
    _merge_pp_vertical_into_state(session_id, state_out)
    _merge_atm_into_state(session_id, state_out)
    return jsonify({
        'id': s['id'],
        'name': s.get('name', ''),
        'mode': s.get('mode', 'DL'),
        'exerciseName': s.get('exerciseName', ''),
        'sectorName': s.get('sectorName', ''),
        'state': state_out,
    })


@app.route('/api/sessions/<session_id>', methods=['DELETE'])
def api_delete_session(session_id):
    """Remove session (e.g. when host stops simulation or closes the tab)."""
    _remove_session_and_cleanup(session_id)
    return jsonify({'ok': True})


if __name__ == '__main__':
    import argparse

    default_port = int(os.environ.get('PORT', '5000'))
    parser = argparse.ArgumentParser(description='Air Traffic Control Simulator')
    parser.add_argument('--host', default='0.0.0.0', help='Host to bind to (default: 0.0.0.0)')
    parser.add_argument('--port', type=int, default=default_port, help='Port (default: PORT env or 5000)')
    args = parser.parse_args()

    print('Starting Air Traffic Control Simulator (development server)')
    print(f'Server running on http://{args.host}:{args.port}')

    app.run(host=args.host, port=args.port, debug=True, use_reloader=False)
