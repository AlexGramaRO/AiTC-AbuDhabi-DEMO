// Main JavaScript for Air Traffic Control Simulator

// Data storage keys (fallback / legacy)
const STORAGE_SECTORS_KEY = 'atc_sectors';
const STORAGE_EXERCISES_KEY = 'atc_exercises';

// Server-backed cache: sectors and exercises are shared across all clients
let serverSectorsCache = [];
let serverExercisesCache = [];

// Initialize data storage (legacy fallback)
function initStorage() {
    if (!localStorage.getItem(STORAGE_SECTORS_KEY)) {
        localStorage.setItem(STORAGE_SECTORS_KEY, JSON.stringify([]));
    }
    if (!localStorage.getItem(STORAGE_EXERCISES_KEY)) {
        localStorage.setItem(STORAGE_EXERCISES_KEY, JSON.stringify([]));
    }
}

// Load sectors from server (shared across all computers)
function loadSectorsFromServer() {
    return fetch('/api/sectors')
        .then(r => r.json())
        .then(data => {
            if (Array.isArray(data.sectors)) serverSectorsCache = data.sectors;
        })
        .catch(() => {});
}

// Load exercises from server (shared across all computers)
function loadExercisesFromServer() {
    return fetch('/api/exercises')
        .then(r => r.json())
        .then(data => {
            if (Array.isArray(data.exercises)) serverExercisesCache = data.exercises;
        })
        .catch(() => {});
}

// Get sectors (from server-backed cache)
function getSectors() {
    return serverSectorsCache;
}

// Save sectors to server and update local cache
function saveSectors(sectors) {
    serverSectorsCache = sectors && Array.isArray(sectors) ? sectors : [];
    fetch('/api/sectors', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sectors: serverSectorsCache })
    }).catch(() => {});
}

// Get exercises (from server-backed cache)
function getExercises() {
    return serverExercisesCache;
}

// Save exercises to server and update local cache
function saveExercises(exercises) {
    serverExercisesCache = exercises && Array.isArray(exercises) ? exercises : [];
    fetch('/api/exercises', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ exercises: serverExercisesCache })
    }).catch(() => {});
}

// Modal management
function refreshBodyOverflowForModals() {
    const hasActive = document.querySelector('.modal.active');
    document.body.style.overflow = hasActive ? 'hidden' : '';
}

function openModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) {
        modal.classList.add('active');
        document.body.style.overflow = 'hidden';
    }
}

function closeModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) {
        // Simulation cleanup if closed by any means (stop button or outside click)
        if (modalId === 'simulationModal') {
            try {
                modal.querySelectorAll(':scope > .modal').forEach((el) => el.classList.remove('active'));
            } catch (e) {}
            try { stopSimulationClock(true); } catch (e) {}
            try { setSimulationPaused(false); } catch (e) {}
            try { hideSimulationAlvPicker(); } catch (e) {}
            try { hideSimulationXlvPicker(); } catch (e) {}
            try { hideSimulationSpeedPicker(); } catch (e) {}
            try { hideSimulationDctPicker(); } catch (e) {}
            try { hideSimulationFlightStatusPopup(); } catch (e) {}
            try { if (isSimulationTtsSupported()) window.speechSynthesis.cancel(); } catch (e) {}
            simulationIsSelectingHeading = false;
            simulationSelectingHeadingAircraftId = null;
            simulationHeadingSelectMouse = null;
        }
        if (modalId === 'simulationLabelAuthModal') {
            pendingSimulationLabelAuthAction = null;
        }
        if (modalId === 'simulationFreeTextModal') {
            pendingSimulationFreeTextAircraftId = null;
        }
        if (modalId === 'editAircraftDbModal') {
            try { closeTurnRadiusEditor(); } catch (e) {}
        }
        if (modalId === 'airportsModal') {
            pendingRunwayAirportId = null;
            pendingApproachAirportId = null;
            pendingApproachRunwayId = null;
        }
        if (modalId === 'addRunwayModal') {
            pendingRunwayAirportId = null;
        }
        if (modalId === 'addApproachModal') {
            pendingApproachAirportId = null;
            pendingApproachRunwayId = null;
            pendingApproachEditId = null;
        }
        if (modalId === 'simulationDebugLogModal') {
            if (simulationDebugLogIntervalId) {
                clearInterval(simulationDebugLogIntervalId);
                simulationDebugLogIntervalId = null;
            }
        }
        if (modalId === 'atcSectorsModal') {
            try { clearAtcSectorForm(); } catch (e) {}
        }
        if (modalId === 'joinSessionAssignModal') {
            try { stopJoinAssignModalPolling(); } catch (e) {}
        }
        if (modalId === 'editSectorModal') {
            try { endSectorMapWaypointPlacement(); } catch (e) {}
            try { endSectorMapWaypointDeleteMode(); } catch (eD) {}
            try { endSectorMapWaypointEditMode(); } catch (eE) {}
            try { clearSectorMapMeasurements(); } catch (eM) {}
            try { hideSectorMapContextMenu(); } catch (e2) {}
        }
        if (modalId === 'deleteWaypointConfirmModal') {
            pendingDeleteWaypointId = null;
        }
        modal.classList.remove('active');
        refreshBodyOverflowForModals();
    }
}

// Render sectors for selection (Step 1)
function renderSectorsForSelection() {
    const sectorsList = document.getElementById('sectorsList');
    const sectors = getSectors();
    const exercises = getExercises();

    if (sectors.length === 0) {
        sectorsList.innerHTML = `
            <div class="empty-state">
                <div class="empty-state-icon">📭</div>
                <div class="empty-state-text">No sectors created yet. Create a sector in Settings to get started.</div>
            </div>
        `;
        return;
    }

    sectorsList.innerHTML = sectors.map(sector => {
        const sectorExercises = exercises.filter(ex => ex.sectorId === sector.id);
        const exerciseCount = sectorExercises.length;
        
        return `
            <div class="sector-card" data-sector-id="${sector.id}">
                <div class="sector-card-name">${sector.name}</div>
                ${sector.description ? `<div class="sector-card-description">${sector.description}</div>` : ''}
                <div class="sector-card-description" style="margin-top: 0.5rem; opacity: 0.6;">
                    ${exerciseCount} ${exerciseCount === 1 ? 'exercise' : 'exercises'} available
                </div>
            </div>
        `;
    }).join('');

    // Add click handlers to sector cards
    document.querySelectorAll('.sector-card').forEach(card => {
        card.addEventListener('click', function() {
            const sectorId = this.dataset.sectorId;
            selectSector(sectorId);
        });
    });
}

function formatSimulationExerciseAirspaceTitle(exerciseName, airspaceName) {
    const ex = (exerciseName || '').toString().trim() || '—';
    const ap = (airspaceName || '').toString().trim() || '—';
    return `Exercise: ${ex} / Airspace: ${ap}`;
}

function getJoinerSelectedAtcSectorDisplayName() {
    if (!simulationJoinAtcSectorId || !window.simulationData?.sector) return '—';
    const list = Array.isArray(window.simulationData.sector.atcSectors) ? window.simulationData.sector.atcSectors : [];
    const atc = list.find(s => s && String(s.id) === String(simulationJoinAtcSectorId));
    if (!atc) return '—';
    const nm = (atc.name || atc.id || '').toString().trim();
    return nm || '—';
}

function formatJoinerSimulationTitle(exerciseName, airspaceName, atcSectorDisplayName, role) {
    const base = formatSimulationExerciseAirspaceTitle(exerciseName, airspaceName);
    const sec = (atcSectorDisplayName || '').toString().trim() || '—';
    const r = (role || '').toString().trim().toUpperCase() || '—';
    return `${base} / Sector: ${sec} Role: ${r}`;
}

// Start simulation - load the sector's map
function startSimulation(exercise) {
    try {
        clearAllExeAlvModeSVerifyTimersFromList(window.simulationData?.aircraft);
        exeAlvModeSMismatchFlashById.clear();
        exeAlvDiscrepancyFirstSeenMsById.clear();
        exeAlvMismatchRadarLogKeys.clear();
    } catch (e) {}
    // Get sector data
    const sectors = getSectors();
    const sector = sectors.find(s => s.id === exercise.sectorId);
    
    if (!sector) {
        alert('Sector not found for this exercise');
        return;
    }
    
    // Close exercise selection modal
    closeModal('selectExerciseModal');
    
    // Load sector data for simulation
    const simulationWaypoints = (sector.waypoints || []).filter(wp => 
        wp && 
        typeof wp.latitude === 'number' && 
        typeof wp.longitude === 'number' &&
        !isNaN(wp.latitude) && 
        !isNaN(wp.longitude) &&
        isFinite(wp.latitude) && 
        isFinite(wp.longitude)
    );
    const simulationRoutes = sector.routes || [];
    const simulationBoundaries = getBoundariesFromSectorForSimulation(sector);
    
    // Store simulation data
    window.simulationData = {
        waypoints: simulationWaypoints,
        routes: simulationRoutes,
        boundaries: simulationBoundaries,
        sector: sector,
        exercise: exercise,
        flights: Array.isArray(exercise.flights) ? exercise.flights.map(f => ({ ...f })) : []
    };

    // Include airports/runways (for ARP/runway drawing in the running map)
    try {
        const airportsRaw = Array.isArray(sector.airports) ? JSON.parse(JSON.stringify(sector.airports)) : [];
        airportsRaw.forEach(ap => {
            if (!ap) return;
            if ((!isFinite(ap.arpLat) || !isFinite(ap.arpLon)) && ap.arpCoord) {
                const p = parseCoordinateSegment(normalizeCoordSeg(ap.arpCoord));
                if (p) { ap.arpLat = p.latitude; ap.arpLon = p.longitude; ap.arpCoord = normalizeCoordSeg(ap.arpCoord); }
            }
            (Array.isArray(ap.runways) ? ap.runways : []).forEach(rw => {
                const a = rw?.endA;
                const b = rw?.endB;
                if (a && (!isFinite(a.lat) || !isFinite(a.lon)) && a.coord) {
                    const pa = parseCoordinateSegment(normalizeCoordSeg(a.coord));
                    if (pa) { a.lat = pa.latitude; a.lon = pa.longitude; a.coord = normalizeCoordSeg(a.coord); }
                }
                if (b && (!isFinite(b.lat) || !isFinite(b.lon)) && b.coord) {
                    const pb = parseCoordinateSegment(normalizeCoordSeg(b.coord));
                    if (pb) { b.lat = pb.latitude; b.lon = pb.longitude; b.coord = normalizeCoordSeg(b.coord); }
                }
            });
        });
        window.simulationData.airports = airportsRaw;
    } catch (e) {
        window.simulationData.airports = [];
    }

    // Build aircraft tracks for this exercise
    try { window.simulationData.aircraft = buildSimulationAircraftTracks(window.simulationData); } catch (e) { window.simulationData.aircraft = []; }
    // Initialize label stacking order
    try { simulationLabelZOrder = (window.simulationData.aircraft || []).map(a => a && a.id).filter(Boolean); } catch (e) { simulationLabelZOrder = []; }
    // Reset runtime per-aircraft free text
    simulationAircraftFreeTextById = {};
    pendingSimulationFreeTextAircraftId = null;
    hideSimulationAlvPicker();
    hideSimulationXlvPicker();
    hideSimulationSpeedPicker();
    hideSimulationDctPicker();
    try { hideSimulationFlightStatusPopup(); } catch (e) {}
    simulationIsSelectingHeading = false;
    simulationSelectingHeadingAircraftId = null;
    simulationHeadingSelectMouse = null;
    simulationTrajectoryAircraftIds = new Set();
    simulationSelectedAircraftId = null;
    try { syncAdvancedLabelPanel(); } catch (e) {}
    try { syncSimulationHostAtcScopeSelect(); } catch (e) {}

    // Update simulation title (host + single-user)
    document.getElementById('simulationTitle').textContent = formatSimulationExerciseAirspaceTitle(exercise.name, sector.name);
    
    // Reset simulation zoom and pan
    simulationZoomLevel = 1.0;
    simulationPanX = 0;
    simulationPanY = 0;
    simulationAspectRatio = null;
    
    // Reset measuring tool
    isMeasuring = false;
    measureStartEndpoint = null;
    measureEndEndpoint = null;
    measureCurrentMousePos = null;
    measureCurrentEndAircraftId = null;
    measurements = []; // Clear measurements for new simulation
    measurementTextBounds = [];
    measurementColorCounter = 0;
    activeMeasurementColor = null;

    // Reset debug log for this simulation run
    simulationDebugLogEntries = [];
    try { pushSimulationDebugLog('LOG', null, `Simulation started: ${exercise?.name || ''}`.trim()); } catch (e) {}

    // Reset clock + pause state
    simulationIsPaused = false;
    const overlay = document.getElementById('simulationPausedOverlay');
    if (overlay) overlay.style.display = 'none';
    const pauseBtn = document.getElementById('pauseSimulationBtn');
    if (pauseBtn) pauseBtn.textContent = 'Pause';
    const speedEl = document.getElementById('simulationSpeedStatus');
    if (speedEl) speedEl.textContent = '';
    startSimulationClock(true);

    // Reset mode of operation for each simulation run (unless caller sets it after for Host/Single)
    if (typeof window._runTypePresetMode === 'string') {
        simulationOperationModeId = window._runTypePresetMode;
        delete window._runTypePresetMode;
    } else {
        simulationOperationModeId = 'DL';
    }
    simulationIsMonitorOnly = false;
    updateSimulationOperationModeUi();
    
    // Open simulation modal
    openModal('simulationModal');
    syncSimulationPlaybackButtonsVisibility();

    // Initialize simulation canvas after modal opens
    setTimeout(() => {
        initSimulationCanvas();
    }, 100);
}

// Select a sector and show its exercises (Step 2)
function selectSector(sectorId) {
    const sectors = getSectors();
    const sector = sectors.find(s => s.id === sectorId);
    
    if (!sector) return;

    // Hide sector selection, show exercise selection
    document.getElementById('sectorSelectionStep').style.display = 'none';
    document.getElementById('exerciseSelectionStep').style.display = 'flex';
    
    // Update title
    document.getElementById('selectedSectorTitle').textContent = `Exercises for: ${sector.name}`;
    
    // Render exercises for this sector
    renderExercisesForSector(sectorId);
}

// Render exercises list for selected sector
function renderExercisesForSector(sectorId) {
    const exercisesList = document.getElementById('exercisesList');
    const exercises = getExercises();
    const sectorExercises = exercises.filter(ex => ex.sectorId === sectorId);

    if (sectorExercises.length === 0) {
        exercisesList.innerHTML = `
            <div class="empty-state">
                <div class="empty-state-icon">📋</div>
                <div class="empty-state-text">No exercises available for this sector yet.<br>Click "Create Exercise" to add one.</div>
            </div>
        `;
        return;
    }

    exercisesList.innerHTML = sectorExercises.map(exercise => {
        const createdDate = new Date(exercise.createdAt).toLocaleDateString('en-US', {
            year: 'numeric',
            month: 'long',
            day: 'numeric'
        });
        
        return `
            <div class="exercise-card" data-exercise-id="${exercise.id}">
                <div class="exercise-card-header">
                    <div class="exercise-card-name">${exercise.name}</div>
                    <div class="exercise-card-date">Created: ${createdDate}</div>
                </div>
                <div class="exercise-card-details">
                    <div class="exercise-detail-item">
                        <span class="exercise-detail-label">Exercise ID:</span>
                        <span class="exercise-detail-value">${exercise.id}</span>
                    </div>
                    ${exercise.description ? `
                        <div class="exercise-detail-item">
                            <span class="exercise-detail-label">Description:</span>
                            <span class="exercise-detail-value">${exercise.description}</span>
                        </div>
                    ` : ''}
                    ${exercise.difficulty ? `
                        <div class="exercise-detail-item">
                            <span class="exercise-detail-label">Difficulty:</span>
                            <span class="exercise-detail-value">${exercise.difficulty}</span>
                        </div>
                    ` : ''}
                    ${exercise.duration ? `
                        <div class="exercise-detail-item">
                            <span class="exercise-detail-label">Duration:</span>
                            <span class="exercise-detail-value">${exercise.duration} minutes</span>
                        </div>
                    ` : ''}
                    ${exercise.aircraftCount ? `
                        <div class="exercise-detail-item">
                            <span class="exercise-detail-label">Aircraft Count:</span>
                            <span class="exercise-detail-value">${exercise.aircraftCount}</span>
                        </div>
                    ` : ''}
                </div>
                <div class="exercise-card-action" style="display: none;">
                    <button class="btn btn-success btn-run-simulation" data-exercise-id="${exercise.id}">
                        <span class="btn-icon">▶️</span>
                        <span class="btn-text">RUN Simulation</span>
                    </button>
                </div>
            </div>
        `;
    }).join('');

    // Add click handlers to exercise cards
    document.querySelectorAll('.exercise-card').forEach(card => {
        card.addEventListener('click', function(e) {
            // Don't trigger selection if clicking the RUN button
            if (e.target.closest('.btn-run-simulation')) {
                return;
            }
            
            // Remove previous selection and hide all RUN buttons
            document.querySelectorAll('.exercise-card').forEach(c => {
                c.classList.remove('selected');
                const actionDiv = c.querySelector('.exercise-card-action');
                if (actionDiv) {
                    actionDiv.style.display = 'none';
                }
            });
            
            // Add selection to clicked card
            this.classList.add('selected');
            
            // Show RUN Simulation button for selected card
            const actionDiv = this.querySelector('.exercise-card-action');
            if (actionDiv) {
                actionDiv.style.display = 'flex';
            }
            
            const exerciseId = this.dataset.exerciseId;
            const exercise = sectorExercises.find(ex => ex.id === exerciseId);
            
            console.log('Selected exercise:', exercise);
        });
    });

    // Add click handlers to RUN Simulation buttons
    document.querySelectorAll('.btn-run-simulation').forEach(btn => {
        btn.addEventListener('click', function(e) {
            e.stopPropagation(); // Prevent card selection toggle
            const exerciseId = this.dataset.exerciseId;
            const exercise = sectorExercises.find(ex => ex.id === exerciseId);
            if (!exercise) return;
            pendingRunExercise = exercise;
            closeModal('selectExerciseModal');
            openRunTypeModal();
        });
    });
}

// Go back to sector selection
function backToSectorSelection() {
    document.getElementById('sectorSelectionStep').style.display = 'flex';
    document.getElementById('exerciseSelectionStep').style.display = 'none';
    // Clear any selected exercises and hide RUN buttons
    document.querySelectorAll('.exercise-card').forEach(c => {
        c.classList.remove('selected');
        const actionDiv = c.querySelector('.exercise-card-action');
        if (actionDiv) {
            actionDiv.style.display = 'none';
        }
    });
    renderSectorsForSelection();
}

// Render delete exercises list
function renderDeleteExercisesList() {
    const deleteList = document.getElementById('deleteExercisesList');
    const exercises = getExercises();
    const sectors = getSectors();

    if (exercises.length === 0) {
        deleteList.innerHTML = `
            <div class="empty-state">
                <div class="empty-state-icon">📭</div>
                <div class="empty-state-text">No exercises available to delete.</div>
            </div>
        `;
        return;
    }

    deleteList.innerHTML = exercises.map(exercise => {
        const sector = sectors.find(s => s.id === exercise.sectorId);
        const sectorName = sector ? sector.name : 'Unknown Sector';
        const createdDate = new Date(exercise.createdAt).toLocaleDateString('en-US', {
            year: 'numeric',
            month: 'short',
            day: 'numeric'
        });

        return `
            <div class="delete-exercise-item" data-exercise-id="${exercise.id}">
                <div class="delete-exercise-info">
                    <div class="delete-exercise-name">${exercise.name}</div>
                    <div class="delete-exercise-details">
                        <span class="delete-exercise-sector">Sector: ${sectorName}</span>
                        ${exercise.difficulty ? `<span>Difficulty: ${exercise.difficulty}</span>` : ''}
                        ${exercise.duration ? `<span>Duration: ${exercise.duration} minutes</span>` : ''}
                        <span>Created: ${createdDate}</span>
                    </div>
                </div>
                <button class="delete-exercise-btn" data-exercise-id="${exercise.id}">
                    Delete
                </button>
            </div>
        `;
    }).join('');

    // Add click handlers to delete buttons
    document.querySelectorAll('.delete-exercise-btn').forEach(btn => {
        btn.addEventListener('click', function(e) {
            e.stopPropagation();
            const exerciseId = this.dataset.exerciseId;
            const exercise = exercises.find(ex => ex.id === exerciseId);
            
            if (exercise && confirm(`Are you sure you want to delete the exercise "${exercise.name}"?\n\nThis action cannot be undone.`)) {
                deleteExercise(exerciseId);
            }
        });
    });
}

// Delete an exercise
function deleteExercise(exerciseId) {
    const exercises = getExercises();
    const filteredExercises = exercises.filter(ex => ex.id !== exerciseId);
    saveExercises(filteredExercises);
    
    // Refresh the delete list
    renderDeleteExercisesList();
    
    // Show success message
    const exercise = exercises.find(ex => ex.id === exerciseId);
    if (exercise) {
        alert(`Exercise "${exercise.name}" has been deleted successfully.`);
    }
}

// Render delete sectors list
function renderDeleteSectorsList() {
    const deleteList = document.getElementById('deleteSectorsList');
    if (!deleteList) return;
    const sectors = getSectors();
    const exercises = getExercises();

    if (sectors.length === 0) {
        deleteList.innerHTML = `
            <div class="empty-state">
                <div class="empty-state-icon">📭</div>
                <div class="empty-state-text">No sectors available to delete.</div>
            </div>
        `;
        return;
    }

    deleteList.innerHTML = sectors.map(sector => {
        const linkedCount = exercises.filter(ex => ex && ex.sectorId === sector.id).length;
        return `
            <div class="delete-exercise-item" data-sector-id="${sector.id}">
                <div class="delete-exercise-info">
                    <div class="delete-exercise-name">${sector.name}</div>
                    <div class="delete-exercise-details">
                        <span>Exercises linked: ${linkedCount}</span>
                    </div>
                </div>
                <button class="delete-exercise-btn" data-sector-id="${sector.id}">
                    Delete
                </button>
            </div>
        `;
    }).join('');

    document.querySelectorAll('.delete-exercise-btn[data-sector-id]').forEach(btn => {
        btn.addEventListener('click', function(e) {
            e.stopPropagation();
            const sectorId = this.dataset.sectorId;
            const sector = sectors.find(s => s.id === sectorId);
            if (!sector) return;
            const linkedCount = exercises.filter(ex => ex && ex.sectorId === sectorId).length;
            const msg = `Are you sure you want to delete the sector "${sector.name}"?\n\nThis will also delete ${linkedCount} linked exercise(s).\n\nThis action cannot be undone.`;
            if (confirm(msg)) {
                deleteSector(sectorId);
            }
        });
    });
}

function deleteSector(sectorId) {
    const sectors = getSectors();
    const exercises = getExercises();

    const sector = sectors.find(s => s.id === sectorId);
    const filteredSectors = sectors.filter(s => s.id !== sectorId);
    const filteredExercises = exercises.filter(ex => ex && ex.sectorId !== sectorId);

    saveSectors(filteredSectors);
    saveExercises(filteredExercises);

    // Refresh UI pieces that depend on sectors/exercises
    try { populateSectorSelect(); } catch (e) {}
    try { populateSectorSelectForEdit(); } catch (e) {}
    try { renderSectorsForSelection(); } catch (e) {}
    try { renderDeleteExercisesList(); } catch (e) {}
    try { renderDeleteSectorsList(); } catch (e) {}

    if (sector) {
        alert(`Sector "${sector.name}" has been deleted successfully.`);
    }
}

// --- Edit Exercise (Flights) ---

// Aircraft performance database (TYPE CEILING_FL ... MAX_MACH)
// NOTE: Keep this default database intact. User edits are stored as overrides in localStorage.
const AIRCRAFT_DB_RAW_DEFAULT = `
LJ35 430 310 290 260 300 280 250 290 270 240 5500 3000 6000 3000 0.68 0.74 0.78
LJ45 450 320 300 270 310 290 260 300 280 250 4500 2800 5500 2800 0.70 0.76 0.80
CL30 410 320 300 270 310 290 260 300 280 250 4500 2800 5500 2800 0.70 0.76 0.80
CL35 450 330 310 280 320 300 270 310 290 260 5000 3000 6000 3000 0.72 0.78 0.82
GLF5 510 330 310 280 320 300 270 310 290 260 4500 2800 5500 2800 0.74 0.80 0.85
GLF6 510 340 320 290 330 310 280 320 300 270 4500 3000 5500 3000 0.76 0.84 0.90
FA7X 510 330 310 280 320 300 270 310 290 260 4500 3000 5500 3000 0.74 0.80 0.84
FA8X 510 340 320 290 330 310 280 320 300 270 4500 3000 5500 3000 0.76 0.85 0.90
A318 390 320 300 270 310 290 260 290 270 240 3500 2200 4500 2200 0.72 0.78 0.80
A319 410 320 300 270 310 290 260 295 275 245 3500 2200 4500 2200 0.73 0.78 0.80
A320 410 330 310 280 320 300 270 300 280 250 3500 2300 4500 2300 0.74 0.79 0.82
A20N 410 335 315 285 325 305 275 310 290 260 3800 2500 4800 2400 0.74 0.80 0.82
A321 410 330 310 280 320 300 270 300 280 250 3200 2100 4500 2200 0.74 0.79 0.82
A21N 410 335 315 285 325 305 275 310 290 260 3500 2400 4800 2400 0.74 0.80 0.83
A321X 410 340 320 290 330 310 280 315 295 265 3500 2400 4800 2400 0.75 0.81 0.84
B733 370 320 300 270 310 290 260 290 270 240 3000 2000 4000 2000 0.70 0.74 0.78
B737 410 325 305 275 315 295 265 295 275 245 3200 2100 4500 2200 0.72 0.76 0.80
B738 410 330 310 280 320 300 270 300 280 250 3200 2200 4500 2200 0.73 0.78 0.80
B739 410 330 310 285 320 300 275 300 280 255 3000 2100 4500 2200 0.74 0.78 0.80
B38M 410 335 315 285 325 305 275 310 290 260 3500 2400 4800 2400 0.75 0.79 0.82
B39M 410 335 315 285 325 305 275 310 290 260 3500 2400 4800 2400 0.75 0.80 0.82
A332 410 340 320 290 330 310 280 310 290 260 2500 1800 3500 1800 0.76 0.80 0.84
A333 410 340 320 290 330 310 280 310 290 260 2500 1800 3500 1800 0.76 0.80 0.84
A339 430 345 325 295 335 315 285 320 300 270 3000 2200 4000 2200 0.78 0.83 0.86
A343 390 335 315 285 325 305 275 300 280 250 2200 1600 3200 1600 0.76 0.80 0.82
A346 410 340 320 290 330 310 280 310 290 260 2400 1700 3400 1700 0.78 0.82 0.84
A359 430 350 330 300 340 320 290 320 300 270 3200 2400 4200 2400 0.80 0.85 0.89
A35K 430 355 335 305 345 325 295 325 305 275 3200 2400 4200 2400 0.80 0.85 0.89
A388 430 350 330 300 340 320 290 320 300 270 2500 1800 3500 1800 0.80 0.84 0.86
B763 410 335 315 285 325 305 275 300 280 250 2500 1800 3500 1800 0.76 0.80 0.82
B772 430 350 330 300 340 320 290 320 300 270 2800 2100 3800 2100 0.80 0.84 0.89
B773 430 350 330 300 340 320 290 320 300 270 2800 2100 3800 2100 0.80 0.84 0.89
B77W 430 355 335 305 345 325 295 325 305 275 3000 2300 4000 2300 0.82 0.85 0.89
B788 430 350 330 300 340 320 290 320 300 270 3000 2300 4200 2300 0.80 0.84 0.87
B789 430 350 330 300 340 320 290 320 300 270 3000 2300 4200 2300 0.80 0.85 0.89
B78X 430 355 335 305 345 325 295 325 305 275 3000 2400 4200 2400 0.82 0.85 0.89
B744 410 350 330 300 340 320 290 320 300 270 2400 1800 3500 1800 0.80 0.84 0.86
B748 430 360 340 310 350 330 300 330 310 280 2800 2200 3800 2200 0.82 0.86 0.90
E170 410 310 290 260 300 280 250 290 270 240 3000 2000 4200 2000 0.72 0.76 0.78
E175 410 310 290 260 300 280 250 290 270 240 3000 2000 4200 2000 0.72 0.76 0.78
E190 410 320 300 270 310 290 260 300 280 250 3200 2200 4500 2200 0.74 0.78 0.80
E195 410 320 300 270 310 290 260 300 280 250 3200 2200 4500 2200 0.74 0.78 0.80
E295 410 325 305 275 315 295 265 305 285 255 3400 2300 4600 2300 0.75 0.80 0.82
CRJ7 410 305 285 255 295 275 245 285 265 235 3000 2000 4200 2000 0.72 0.75 0.78
CRJ9 410 310 290 260 300 280 250 290 270 240 3200 2100 4200 2100 0.73 0.76 0.78
CRJX 410 315 295 265 305 285 255 295 275 245 3200 2200 4200 2200 0.74 0.78 0.80
B744F 430 350 330 300 340 320 290 320 300 270 2400 1800 3500 1800 0.80 0.84 0.86
B77F 430 355 335 305 345 325 295 325 305 275 2800 2100 3800 2100 0.82 0.85 0.89
A306F 390 325 305 275 315 295 265 295 275 245 2200 1600 3200 1600 0.74 0.78 0.80
`.trim();

function parseAircraftDatabase(raw) {
    const db = {};
    const lines = (raw || '').split('\n').map(l => l.trim()).filter(Boolean);
    lines.forEach((line, idx) => {
        const parts = line.split(/\s+/);
        if (parts.length !== 18) {
            console.warn(`Aircraft DB line ${idx + 1}: expected 18 fields, got ${parts.length}`);
            return;
        }
        const [
            TYPE,
            CEILING_FL,
            KIAS_LOW_MAX, KIAS_LOW_NORM, KIAS_LOW_MIN,
            KIAS_MID_MAX, KIAS_MID_NORM, KIAS_MID_MIN,
            KIAS_HIGH_MAX, KIAS_HIGH_NORM, KIAS_HIGH_MIN,
            CLIMB_MAX_FPM, CLIMB_NORMAL_FPM,
            DESC_MAX_FPM, DESC_NORMAL_FPM,
            MIN_MACH, NORMAL_MACH, MAX_MACH
        ] = parts;

        const type = (TYPE || '').trim().toUpperCase();
        if (!type) return;

        const asInt = (v) => {
            const n = parseInt(v, 10);
            return Number.isFinite(n) ? n : null;
        };
        const asFloat = (v) => {
            const n = parseFloat(v);
            return Number.isFinite(n) ? n : null;
        };

        const rec = {
            type,
            ceilingFl: asInt(CEILING_FL),
            kias: {
                low: { max: asInt(KIAS_LOW_MAX), norm: asInt(KIAS_LOW_NORM), min: asInt(KIAS_LOW_MIN) },
                mid: { max: asInt(KIAS_MID_MAX), norm: asInt(KIAS_MID_NORM), min: asInt(KIAS_MID_MIN) },
                high: { max: asInt(KIAS_HIGH_MAX), norm: asInt(KIAS_HIGH_NORM), min: asInt(KIAS_HIGH_MIN) }
            },
            climb: { maxFpm: asInt(CLIMB_MAX_FPM), normalFpm: asInt(CLIMB_NORMAL_FPM) },
            desc: { maxFpm: asInt(DESC_MAX_FPM), normalFpm: asInt(DESC_NORMAL_FPM) },
            mach: { min: asFloat(MIN_MACH), normal: asFloat(NORMAL_MACH), max: asFloat(MAX_MACH) }
        };

        db[type] = rec;
    });
    return db;
}

function parseAircraftDatabaseStrict(raw) {
    const db = {};
    const errors = [];
    const lines = (raw || '').split('\n').map(l => l.trim()).filter(Boolean);

    const requiredInt = (v) => {
        const n = parseInt(v, 10);
        return Number.isFinite(n) ? n : null;
    };
    const requiredFloat = (v) => {
        const n = parseFloat(v);
        return Number.isFinite(n) ? n : null;
    };

    lines.forEach((line, idx) => {
        const parts = line.split(/\s+/);
        if (parts.length !== 18) {
            errors.push(`Line ${idx + 1}: expected 18 fields, got ${parts.length}`);
            return;
        }

        const [
            TYPE,
            CEILING_FL,
            KIAS_LOW_MAX, KIAS_LOW_NORM, KIAS_LOW_MIN,
            KIAS_MID_MAX, KIAS_MID_NORM, KIAS_MID_MIN,
            KIAS_HIGH_MAX, KIAS_HIGH_NORM, KIAS_HIGH_MIN,
            CLIMB_MAX_FPM, CLIMB_NORMAL_FPM,
            DESC_MAX_FPM, DESC_NORMAL_FPM,
            MIN_MACH, NORMAL_MACH, MAX_MACH
        ] = parts;

        const type = (TYPE || '').trim().toUpperCase();
        if (!type) {
            errors.push(`Line ${idx + 1}: TYPE is required`);
            return;
        }

        const rec = {
            type,
            ceilingFl: requiredInt(CEILING_FL),
            kias: {
                low: { max: requiredInt(KIAS_LOW_MAX), norm: requiredInt(KIAS_LOW_NORM), min: requiredInt(KIAS_LOW_MIN) },
                mid: { max: requiredInt(KIAS_MID_MAX), norm: requiredInt(KIAS_MID_NORM), min: requiredInt(KIAS_MID_MIN) },
                high: { max: requiredInt(KIAS_HIGH_MAX), norm: requiredInt(KIAS_HIGH_NORM), min: requiredInt(KIAS_HIGH_MIN) }
            },
            climb: { maxFpm: requiredInt(CLIMB_MAX_FPM), normalFpm: requiredInt(CLIMB_NORMAL_FPM) },
            desc: { maxFpm: requiredInt(DESC_MAX_FPM), normalFpm: requiredInt(DESC_NORMAL_FPM) },
            mach: { min: requiredFloat(MIN_MACH), normal: requiredFloat(NORMAL_MACH), max: requiredFloat(MAX_MACH) }
        };

        const hasNull = [
            rec.ceilingFl,
            rec.kias.low.max, rec.kias.low.norm, rec.kias.low.min,
            rec.kias.mid.max, rec.kias.mid.norm, rec.kias.mid.min,
            rec.kias.high.max, rec.kias.high.norm, rec.kias.high.min,
            rec.climb.maxFpm, rec.climb.normalFpm,
            rec.desc.maxFpm, rec.desc.normalFpm,
            rec.mach.min, rec.mach.normal, rec.mach.max
        ].some(v => v === null);
        if (hasNull) {
            errors.push(`Line ${idx + 1}: invalid number(s)`);
            return;
        }

        db[type] = rec;
    });

    return { db, errors };
}

const AIRCRAFT_DB_OVERRIDES_STORAGE_KEY = 'agi_webatc_aircraftDbOverridesRaw_v1';
// Server-backed: null = not loaded yet (use localStorage); string = from server
let serverAircraftOverridesCache = null;
function loadAircraftDbOverridesFromServer() {
    return fetch('/api/aircraft-db-overrides')
        .then(r => r.json())
        .then(data => {
            serverAircraftOverridesCache = (data && typeof data.raw === 'string') ? data.raw : '';
        })
        .catch(() => {});
}
function loadAircraftDbOverridesRaw() {
    try {
        if (serverAircraftOverridesCache !== null) return (serverAircraftOverridesCache || '').trim();
        return (localStorage.getItem(AIRCRAFT_DB_OVERRIDES_STORAGE_KEY) || '').trim();
    } catch (e) {
        return '';
    }
}
function saveAircraftDbOverridesRaw(raw) {
    try {
        const t = (raw || '').trim();
        serverAircraftOverridesCache = t;
        fetch('/api/aircraft-db-overrides', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ raw: t })
        }).catch(() => {});
        if (!t) localStorage.removeItem(AIRCRAFT_DB_OVERRIDES_STORAGE_KEY);
        else localStorage.setItem(AIRCRAFT_DB_OVERRIDES_STORAGE_KEY, t);
    } catch (e) {}
}

const AIRCRAFT_DB_DEFAULT = parseAircraftDatabase(AIRCRAFT_DB_RAW_DEFAULT);
let AIRCRAFT_DB_OVERRIDES = {};
let AIRCRAFT_DB = { ...AIRCRAFT_DB_DEFAULT };
let AIRCRAFT_TYPES = Object.keys(AIRCRAFT_DB).sort();

// Turn performance bands (used for heading/DCT turn rate selection by FL).
// Stored separately from the aircraft DB overrides (global sim behavior).
const TURN_RATE_BANDS_STORAGE_KEY = 'agi_webatc_turnRateBands_v1';
const TURN_RATE_BANDS_DEFAULT = [
    { minFl: 0, maxFl: 99, minDps: 3.5, maxDps: 4.5 },
    { minFl: 100, maxFl: 199, minDps: 2.5, maxDps: 3.2 },
    { minFl: 200, maxFl: 299, minDps: 1.8, maxDps: 2.5 },
    { minFl: 300, maxFl: 350, minDps: 1.5, maxDps: 2.0 },
    { minFl: 351, maxFl: null, minDps: 1.2, maxDps: 1.6 }
];
let TURN_RATE_BANDS = JSON.parse(JSON.stringify(TURN_RATE_BANDS_DEFAULT));
// Server-backed: null = not loaded yet (use localStorage); array = from server
let serverTurnRateBandsCache = null;

function loadTurnRateBandsFromServer() {
    return fetch('/api/turn-rate-bands')
        .then(r => r.json())
        .then(data => {
            if (Array.isArray(data.bands) && data.bands.length) serverTurnRateBandsCache = data.bands;
            else serverTurnRateBandsCache = [];
        })
        .catch(() => {});
}

function loadTurnRateBands() {
    try {
        if (serverTurnRateBandsCache !== null) {
            TURN_RATE_BANDS = sanitizeTurnRateBands(serverTurnRateBandsCache);
            return;
        }
        const raw = localStorage.getItem(TURN_RATE_BANDS_STORAGE_KEY);
        if (!raw) {
            TURN_RATE_BANDS = JSON.parse(JSON.stringify(TURN_RATE_BANDS_DEFAULT));
            return;
        }
        const obj = JSON.parse(raw);
        if (!Array.isArray(obj)) {
            TURN_RATE_BANDS = JSON.parse(JSON.stringify(TURN_RATE_BANDS_DEFAULT));
            return;
        }
        TURN_RATE_BANDS = sanitizeTurnRateBands(obj);
    } catch (e) {
        TURN_RATE_BANDS = JSON.parse(JSON.stringify(TURN_RATE_BANDS_DEFAULT));
    }
}

function saveTurnRateBands() {
    try {
        serverTurnRateBandsCache = JSON.parse(JSON.stringify(TURN_RATE_BANDS));
        fetch('/api/turn-rate-bands', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ bands: TURN_RATE_BANDS })
        }).catch(() => {});
        localStorage.setItem(TURN_RATE_BANDS_STORAGE_KEY, JSON.stringify(TURN_RATE_BANDS));
    } catch (e) {}
}

function sanitizeTurnRateBands(bands) {
    const out = (bands || []).map(b => {
        const minFl = parseInt(b?.minFl, 10);
        const maxFlRaw = b?.maxFl;
        const maxFl = (maxFlRaw === null || maxFlRaw === '' || maxFlRaw === undefined) ? null : parseInt(maxFlRaw, 10);
        const minDps = Number(b?.minDps);
        const maxDps = Number(b?.maxDps);
        return {
            minFl: Number.isFinite(minFl) ? Math.max(0, Math.min(500, minFl)) : 0,
            maxFl: (maxFl === null) ? null : (Number.isFinite(maxFl) ? Math.max(0, Math.min(500, maxFl)) : null),
            minDps: (isFinite(minDps) && minDps > 0) ? minDps : 1.0,
            maxDps: (isFinite(maxDps) && maxDps > 0) ? maxDps : 1.0
        };
    });
    out.sort((a, b) => (a.minFl - b.minFl));
    // ensure min<=max for each band
    out.forEach(b => {
        if (b.maxFl != null && b.maxFl < b.minFl) {
            const t = b.maxFl;
            b.maxFl = b.minFl;
            b.minFl = t;
        }
        if (b.maxDps < b.minDps) {
            const t = b.maxDps;
            b.maxDps = b.minDps;
            b.minDps = t;
        }
    });
    return out.length ? out : JSON.parse(JSON.stringify(TURN_RATE_BANDS_DEFAULT));
}

function getTurnRateBandForFl(fl) {
    const f = parseInt(fl, 10);
    if (!Number.isFinite(f)) return TURN_RATE_BANDS[TURN_RATE_BANDS.length - 1] || TURN_RATE_BANDS_DEFAULT[TURN_RATE_BANDS_DEFAULT.length - 1];
    for (const b of (TURN_RATE_BANDS || [])) {
        if (!b) continue;
        const min = parseInt(b.minFl, 10);
        const max = (b.maxFl === null || b.maxFl === undefined) ? null : parseInt(b.maxFl, 10);
        if (!Number.isFinite(min)) continue;
        if (f < min) continue;
        if (max === null || !Number.isFinite(max) || f <= max) return b;
    }
    return TURN_RATE_BANDS[TURN_RATE_BANDS.length - 1] || TURN_RATE_BANDS_DEFAULT[TURN_RATE_BANDS_DEFAULT.length - 1];
}

function pickTurnRateDpsForAircraft(ac) {
    const mcFeet = Number(ac?.publishedModeCFeet ?? ac?.modeCFeet);
    const fl = isFinite(mcFeet) ? Math.max(0, Math.round(mcFeet / 100)) : 0;
    const b = getTurnRateBandForFl(fl);
    const min = Number(b?.minDps);
    const max = Number(b?.maxDps);
    const lo = (isFinite(min) && min > 0) ? min : 1.0;
    const hi = (isFinite(max) && max > 0) ? max : lo;
    return lo + Math.random() * Math.max(0, (hi - lo));
}

function getMinTurnRateDpsForAircraft(ac) {
    const mcFeet = Number(ac?.publishedModeCFeet ?? ac?.modeCFeet);
    const fl = isFinite(mcFeet) ? Math.max(0, Math.round(mcFeet / 100)) : 0;
    const b = getTurnRateBandForFl(fl);
    const min = Number(b?.minDps);
    const lo = (isFinite(min) && min > 0) ? min : 1.0;
    return lo;
}

function getNominalTurnRateDpsForAircraft(ac) {
    const mcFeet = Number(ac?.publishedModeCFeet ?? ac?.modeCFeet);
    const fl = isFinite(mcFeet) ? Math.max(0, Math.round(mcFeet / 100)) : 0;
    const b = getTurnRateBandForFl(fl);
    const min = Number(b?.minDps);
    const max = Number(b?.maxDps);
    const lo = (isFinite(min) && min > 0) ? min : 1.0;
    const hi = (isFinite(max) && max > 0) ? max : lo;
    return (lo + hi) * 0.5;
}

function getTurnRadiusNmFromGsAndTurnRate(gsKt, turnRateDps) {
    const gs = Number(gsKt);
    const dps = Number(turnRateDps);
    if (!isFinite(gs) || gs <= 0) return null;
    if (!isFinite(dps) || dps <= 0) return null;
    const omegaRadPerSec = (dps * Math.PI) / 180;
    const vNmPerSec = gs / 3600;
    const rNm = vNmPerSec / omegaRadPerSec;
    return (isFinite(rNm) && rNm > 0) ? rNm : null;
}

function computeTurnArcPointsLocalXY(ac, gsKt, refLatDeg, prevLatLon, cornerLatLon, nextLatLon) {
    // Work in the sim's local XY degrees space where:
    // x = lon * cos(refLat), y = lat. In that space, 1 degree ≈ 60 NM in both axes.
    if (!prevLatLon || !cornerLatLon || !nextLatLon) return null;
    if (![prevLatLon.lat, prevLatLon.lon, cornerLatLon.lat, cornerLatLon.lon, nextLatLon.lat, nextLatLon.lon].every(isFinite)) return null;
    const minDps = getMinTurnRateDpsForAircraft(ac);
    const rNm = getTurnRadiusNmFromGsAndTurnRate(gsKt, minDps);
    if (rNm == null) return null;
    const rDeg = rNm / 60;
    if (!isFinite(rDeg) || rDeg <= 0) return null;

    const A = latLonToLocalXY(prevLatLon.lat, prevLatLon.lon, refLatDeg);
    const B = latLonToLocalXY(cornerLatLon.lat, cornerLatLon.lon, refLatDeg);
    const C = latLonToLocalXY(nextLatLon.lat, nextLatLon.lon, refLatDeg);
    if (![A.x, A.y, B.x, B.y, C.x, C.y].every(isFinite)) return null;

    const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
    const add = (p, q) => ({ x: p.x + q.x, y: p.y + q.y });
    const mul = (p, k) => ({ x: p.x * k, y: p.y * k });
    const len = (v) => Math.hypot(v.x, v.y);
    const norm = (v) => {
        const L = len(v);
        if (!isFinite(L) || L <= 1e-12) return null;
        return { x: v.x / L, y: v.y / L };
    };
    const dot = (u, v) => u.x * v.x + u.y * v.y;
    const crossZ = (u, v) => u.x * v.y - u.y * v.x;

    const v1 = sub(B, A); // inbound segment direction
    const v2 = sub(C, B); // outbound segment direction
    const L1 = len(v1);
    const L2 = len(v2);
    if (!isFinite(L1) || !isFinite(L2) || L1 <= 1e-8 || L2 <= 1e-8) return null;
    const d1 = norm(v1);
    const d2 = norm(v2);
    if (!d1 || !d2) return null;

    const cosTh = Math.max(-1, Math.min(1, dot(d1, d2)));
    const theta = Math.acos(cosTh); // 0..pi
    if (!isFinite(theta) || theta < (2 * Math.PI / 180) || theta > (175 * Math.PI / 180)) return null;

    const tanHalf = Math.tan(theta * 0.5);
    if (!isFinite(tanHalf) || tanHalf <= 1e-8) return null;
    const tDeg = rDeg * tanHalf; // tangent distance from corner along each leg (in local degrees)
    if (!isFinite(tDeg) || tDeg <= 0) return null;
    if (tDeg >= L1 || tDeg >= L2) return null; // arc doesn't fit

    const T1 = add(B, mul(d1, -tDeg)); // before corner on inbound leg
    const T2 = add(B, mul(d2, +tDeg)); // after corner on outbound leg

    const turnZ = crossZ(d1, d2);
    if (!isFinite(turnZ) || Math.abs(turnZ) < 1e-12) return null;
    const left = turnZ > 0;
    const n1 = left ? { x: -d1.y, y: d1.x } : { x: d1.y, y: -d1.x };
    const n2 = left ? { x: -d2.y, y: d2.x } : { x: d2.y, y: -d2.x };

    const C1 = add(T1, mul(n1, rDeg));
    const C2 = add(T2, mul(n2, rDeg));
    const center = { x: (C1.x + C2.x) * 0.5, y: (C1.y + C2.y) * 0.5 };

    const ang1 = Math.atan2(T1.y - center.y, T1.x - center.x);
    const ang2 = Math.atan2(T2.y - center.y, T2.x - center.x);
    if (![ang1, ang2].every(isFinite)) return null;

    const wrapPi = (a) => {
        let x = a;
        while (x <= -Math.PI) x += 2 * Math.PI;
        while (x > Math.PI) x -= 2 * Math.PI;
        return x;
    };
    const delta = left ? (wrapPi(ang2 - ang1) <= 0 ? wrapPi(ang2 - ang1) + 2 * Math.PI : wrapPi(ang2 - ang1))
                       : (wrapPi(ang1 - ang2) <= 0 ? wrapPi(ang1 - ang2) + 2 * Math.PI : wrapPi(ang1 - ang2));
    if (!isFinite(delta) || delta <= 0) return null;

    // Sample arc with ~0.25 NM spacing, capped.
    const arcLenNm = rNm * delta;
    const stepNm = 0.25;
    const n = Math.max(4, Math.min(120, Math.ceil(arcLenNm / stepNm)));
    const pts = [];
    for (let i = 0; i <= n; i++) {
        const f = i / n;
        const a = left ? (ang1 + delta * f) : (ang1 - delta * f);
        pts.push({ x: center.x + Math.cos(a) * rDeg, y: center.y + Math.sin(a) * rDeg });
    }

    return { t1: T1, t2: T2, arcPts: pts };
}

function computeFlyByLeadDistanceNm(ac, gsKt, inboundCourseDeg, outboundCourseDeg) {
    const deltaDeg = smallestHeadingDeltaAbs(inboundCourseDeg, outboundCourseDeg);
    if (deltaDeg == null || !isFinite(deltaDeg) || deltaDeg < 2) return 0; // ignore tiny bends
    // Avoid extreme tan() blow-ups near 180°.
    const clampedDeg = Math.max(0, Math.min(175, deltaDeg));
    // Use the *lowest* turn rate in the FL band (largest radius), per sim behavior request.
    const minDps = getMinTurnRateDpsForAircraft(ac);
    const rNm = getTurnRadiusNmFromGsAndTurnRate(gsKt, minDps);
    if (rNm == null) return 0;
    const leadNm = rNm * Math.tan((clampedDeg * Math.PI / 180) * 0.5);
    if (!isFinite(leadNm) || leadNm <= 0) return 0;
    // Keep the sim stable: never lead more than 25nm.
    return Math.max(0, Math.min(25, leadNm));
}

function rebuildAircraftDatabase() {
    const rawOverrides = loadAircraftDbOverridesRaw();
    const parsed = parseAircraftDatabase(rawOverrides); // permissive at runtime; modal save is strict
    AIRCRAFT_DB_OVERRIDES = parsed;
    AIRCRAFT_DB = { ...AIRCRAFT_DB_DEFAULT, ...AIRCRAFT_DB_OVERRIDES };
    AIRCRAFT_TYPES = Object.keys(AIRCRAFT_DB).sort();
}

// Initialize effective DB on load
rebuildAircraftDatabase();

let currentEditingExerciseId = null;
let currentEditingSectorId = null;
let currentEditingFlights = [];
let currentEditingSector = null;
let newCallsignCounter = 1;

let exerciseEditorCanvas = null;
let exerciseEditorCtx = null;
let exerciseEditorZoom = 1.0;
let exerciseEditorPanX = 0;
let exerciseEditorPanY = 0;
let exerciseEditorIsDragging = false;
let exerciseEditorDragStartX = 0;
let exerciseEditorDragStartY = 0;
let exerciseEditorDragStartPanX = 0;
let exerciseEditorDragStartPanY = 0;

function normalizeCallsign(cs) {
    return (cs || '').trim().toUpperCase();
}

function callsignHasSpaces(cs) {
    return /\s/.test(cs || '');
}

function isCallsignUniqueInExercise(callsign, ignoreFlightId = null) {
    const target = normalizeCallsign(callsign);
    if (!target) return false;
    return !currentEditingFlights.some(f =>
        f &&
        normalizeCallsign(f.callsign) === target &&
        (!ignoreFlightId || f.id !== ignoreFlightId)
    );
}

function initNewCallsignCounter() {
    let max = 0;
    currentEditingFlights.forEach(f => {
        const m = (f?.callsign || '').toUpperCase().match(/^NEW(\d{3})$/);
        if (m) {
            const n = parseInt(m[1], 10);
            if (Number.isFinite(n)) max = Math.max(max, n);
        }
    });
    newCallsignCounter = max + 1;
    if (newCallsignCounter < 1) newCallsignCounter = 1;
}

function generateUniqueNewCallsign() {
    const used = new Set(currentEditingFlights.map(f => normalizeCallsign(f?.callsign)));
    for (let i = 0; i < 100000; i++) {
        const candidate = `NEW${String(newCallsignCounter).padStart(3, '0')}`;
        newCallsignCounter += 1;
        if (!used.has(candidate)) return candidate;
    }
    return `NEW${Date.now().toString().slice(-3)}`;
}

function populateEditExerciseSectorSelect() {
    const select = document.getElementById('editExerciseSectorSelect');
    const exerciseSelect = document.getElementById('editExerciseSelect');
    if (!select || !exerciseSelect) return;
    const sectors = getSectors();
    select.innerHTML = '<option value="">-- Select Sector --</option>';
    sectors.forEach(s => {
        const opt = document.createElement('option');
        opt.value = s.id;
        opt.textContent = s.name;
        select.appendChild(opt);
    });
    exerciseSelect.innerHTML = '<option value="">-- Select Exercise --</option>';
    exerciseSelect.disabled = true;
}

function populateEditExerciseSelect(sectorId) {
    const exerciseSelect = document.getElementById('editExerciseSelect');
    if (!exerciseSelect) return;
    const exercises = getExercises().filter(ex => ex && ex.sectorId === sectorId);
    exerciseSelect.innerHTML = '<option value="">-- Select Exercise --</option>';
    exercises.forEach(ex => {
        const opt = document.createElement('option');
        opt.value = ex.id;
        opt.textContent = ex.name;
        exerciseSelect.appendChild(opt);
    });
    exerciseSelect.disabled = false;
}

function setEditExerciseButtonsEnabled(enabled) {
    ['addFlightBtn', 'addMultipleFlightsBtn', 'saveExerciseBtn'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.disabled = !enabled;
    });
}

function openEditExerciseModal() {
    currentEditingExerciseId = null;
    currentEditingSectorId = null;
    currentEditingFlights = [];
    currentEditingSector = null;
    setEditExerciseButtonsEnabled(false);
    populateEditExerciseSectorSelect();

    const flightsContainer = document.getElementById('exerciseFlightsContainer');
    if (flightsContainer) {
        flightsContainer.innerHTML = `
            <div class="empty-state">
                <div class="empty-state-icon">📭</div>
                <div class="empty-state-text">Select an exercise to start adding flights.</div>
            </div>
        `;
    }

    openModal('editExerciseModal');

    // init canvas once modal is visible
    setTimeout(() => {
        initExerciseEditorCanvas();
        drawExerciseEditorCanvas();
    }, 100);
}

function loadExerciseForEditing(exerciseId) {
    const exercises = getExercises();
    const exercise = exercises.find(ex => ex && ex.id === exerciseId);
    if (!exercise) return;
    const sectors = getSectors();
    const sector = sectors.find(s => s && s.id === exercise.sectorId);
    if (!sector) {
        alert('Sector not found for this exercise');
        return;
    }

    currentEditingExerciseId = exercise.id;
    currentEditingSectorId = sector.id;
    currentEditingSector = sector;
    currentEditingFlights = Array.isArray(exercise.flights) ? exercise.flights.map(f => ({ ...f })) : [];
    initNewCallsignCounter();

    document.getElementById('editExerciseTitle').textContent = `Edit Exercise: ${exercise.name} - ${sector.name}`;
    setEditExerciseButtonsEnabled(true);
    renderExerciseFlightsList();
    initExerciseEditorCanvas();
    autoFitExerciseEditorZoom();
    drawExerciseEditorCanvas();
}

function formatFlightLine(f) {
    return [
        f.callsign,
        f.aircraftType,
        f.departure,
        f.destination,
        f.route,
        String(f.spawnTime ?? ''),
        String(f.pel ?? ''),
        String(f.alv ?? ''),
        String(f.rlv ?? '')
    ].join(' ');
}

function renderExerciseFlightsList() {
    const container = document.getElementById('exerciseFlightsContainer');
    if (!container) return;

    if (!currentEditingExerciseId) {
        container.innerHTML = `
            <div class="empty-state">
                <div class="empty-state-icon">📭</div>
                <div class="empty-state-text">Select an exercise to start adding flights.</div>
            </div>
        `;
        return;
    }

    if (!currentEditingFlights.length) {
        container.innerHTML = `
            <div class="empty-state">
                <div class="empty-state-icon">🛫</div>
                <div class="empty-state-text">No flights yet. Click “Add Flight”.</div>
            </div>
        `;
        return;
    }

    container.innerHTML = currentEditingFlights.map(f => {
        const line = formatFlightLine(f);
        return `
            <div class="exercise-flight-item" data-flight-id="${f.id}">
                <div class="exercise-flight-line">${line}</div>
                <div class="exercise-flight-actions">
                    <button class="btn btn-tertiary exercise-flight-edit" data-flight-id="${f.id}">Edit</button>
                    <button class="btn btn-secondary exercise-flight-duplicate" data-flight-id="${f.id}">Duplicate</button>
                    <button class="btn btn-danger exercise-flight-delete" data-flight-id="${f.id}">Delete</button>
                </div>
            </div>
        `;
    }).join('');

    container.querySelectorAll('.exercise-flight-item').forEach(item => {
        item.addEventListener('click', () => {
            container.querySelectorAll('.exercise-flight-item').forEach(i => i.classList.remove('selected'));
            item.classList.add('selected');
        });
    });

    container.querySelectorAll('.exercise-flight-edit').forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.stopPropagation();
            openAddFlightModal(btn.dataset.flightId);
        });
    });
    container.querySelectorAll('.exercise-flight-delete').forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.stopPropagation();
            const flightId = btn.dataset.flightId;
            const flight = currentEditingFlights.find(x => x && x.id === flightId);
            if (!flight) return;
            if (confirm(`Delete flight ${flight.callsign}? This cannot be undone.`)) {
                currentEditingFlights = currentEditingFlights.filter(x => x && x.id !== flightId);
                renderExerciseFlightsList();
            }
        });
    });
    container.querySelectorAll('.exercise-flight-duplicate').forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.stopPropagation();
            const flightId = btn.dataset.flightId;
            const idx = currentEditingFlights.findIndex(x => x && x.id === flightId);
            if (idx === -1) return;
            const original = currentEditingFlights[idx];
            const newCs = generateUniqueNewCallsign();
            const copy = { ...original, id: Date.now().toString() + Math.random().toString(16).slice(2), callsign: newCs };
            currentEditingFlights.splice(idx + 1, 0, copy);
            renderExerciseFlightsList();
        });
    });
}

function saveCurrentExercise() {
    if (!currentEditingExerciseId) return;
    const exercises = getExercises();
    const idx = exercises.findIndex(ex => ex && ex.id === currentEditingExerciseId);
    if (idx === -1) return;
    exercises[idx] = { ...exercises[idx], flights: currentEditingFlights.map(f => ({ ...f })), updatedAt: new Date().toISOString() };
    saveExercises(exercises);
    alert('Exercise saved.');
}

function openAddFlightModal(editingFlightId = null) {
    const form = document.getElementById('addFlightForm');
    if (!form) return;
    form.reset();
    document.getElementById('aircraftTypeError')?.style?.setProperty('display', 'none');
    document.getElementById('aircraftTypeSuggestions')?.style?.setProperty('display', 'none');
    document.getElementById('flightRouteSuggestions')?.style?.setProperty('display', 'none');

    const createBtn = document.getElementById('createFlightBtn');
    const title = document.getElementById('addFlightTitle');
    if (editingFlightId) {
        const flight = currentEditingFlights.find(f => f && f.id === editingFlightId);
        if (!flight) return;
        title.textContent = 'Edit Flight';
        if (createBtn) createBtn.textContent = 'Save';
        form.dataset.editingFlightId = editingFlightId;

        document.getElementById('flightCallsign').value = flight.callsign || '';
        document.getElementById('flightAircraftType').value = flight.aircraftType || '';
        document.getElementById('flightDeparture').value = flight.departure || '';
        document.getElementById('flightDestination').value = flight.destination || '';
        document.getElementById('flightRoute').value = flight.route || '';
        document.getElementById('flightSpawnTime').value = flight.spawnTime ?? '';
        document.getElementById('flightPEL').value = flight.pel ?? '';
        document.getElementById('flightALV').value = flight.alv ?? '';
        document.getElementById('flightRLV').value = flight.rlv ?? '';
        const depP = document.getElementById('flightDepartureProfile');
        if (depP) depP.checked = !!flight.departureProfile;
    } else {
        title.textContent = 'Add Flight';
        if (createBtn) createBtn.textContent = 'Create';
        delete form.dataset.editingFlightId;
        const depP = document.getElementById('flightDepartureProfile');
        if (depP) depP.checked = false;
    }

    // mark aircraft type selection as not-yet-validated until a selection click happens
    const typeInput = document.getElementById('flightAircraftType');
    if (typeInput) typeInput.dataset.selectedType = (typeInput.value || '').trim().toUpperCase();

    openModal('addFlightModal');
    setTimeout(() => document.getElementById('flightCallsign')?.focus(), 50);
}

function parseRouteSegments(routeStr) {
    return (routeStr || '')
        .split(',')
        .map(s => s.trim())
        .filter(Boolean);
}

function isValidCoordinateSegment(seg) {
    return /^\d{6}[NS]\/\d{7}[EW]$/i.test((seg || '').trim());
}

function parseCoordinateSegment(seg) {
    const s = (seg || '').trim().toUpperCase();
    if (!isValidCoordinateSegment(s)) return null;
    const [latStr, lonStr] = s.split('/');
    if (!latStr || !lonStr) return null;

    const latDegrees = parseInt(latStr.substring(0, 2), 10);
    const latMinutes = parseInt(latStr.substring(2, 4), 10);
    const latSeconds = parseInt(latStr.substring(4, 6), 10);
    const latDirection = latStr.substring(6, 7);
    const lonDegrees = parseInt(lonStr.substring(0, 3), 10);
    const lonMinutes = parseInt(lonStr.substring(3, 5), 10);
    const lonSeconds = parseInt(lonStr.substring(5, 7), 10);
    const lonDirection = lonStr.substring(7, 8);

    if (![latDegrees, latMinutes, latSeconds, lonDegrees, lonMinutes, lonSeconds].every(n => Number.isFinite(n))) return null;
    if (latDegrees < 0 || latDegrees > 89) return null;
    if (latMinutes < 0 || latMinutes > 59) return null;
    if (latSeconds < 0 || latSeconds > 59) return null;
    if (latDirection !== 'N' && latDirection !== 'S') return null;
    if (lonDegrees < 0 || lonDegrees > 179) return null;
    if (lonMinutes < 0 || lonMinutes > 59) return null;
    if (lonSeconds < 0 || lonSeconds > 59) return null;
    if (lonDirection !== 'E' && lonDirection !== 'W') return null;

    const latitude = DMSToDecimal(latDegrees, latMinutes, latSeconds, latDirection);
    const longitude = DMSToDecimal(lonDegrees, lonMinutes, lonSeconds, lonDirection);
    if (!isFinite(latitude) || !isFinite(longitude)) return null;
    return { latitude, longitude };
}

function isaAtAltitude(altFeet) {
    const h = Math.max(0, altFeet || 0) * 0.3048; // meters
    const T0 = 288.15;
    const P0 = 101325.0;
    const rho0 = 1.225;
    const g = 9.80665;
    const R = 287.05;
    const L = -0.0065;

    let T;
    let P;
    if (h <= 11000) {
        T = T0 + L * h;
        P = P0 * Math.pow(T / T0, -g / (L * R));
    } else {
        T = 216.65;
        const P11 = P0 * Math.pow(T / T0, -g / (L * R));
        P = P11 * Math.exp(-g * (h - 11000) / (R * T));
    }
    const rho = P / (R * T);
    const sigma = rho / rho0;
    return { T, sigma };
}

function knotsFromMach(mach, altFeet) {
    const { T } = isaAtAltitude(altFeet);
    const gamma = 1.4;
    const R = 287.05;
    const a = Math.sqrt(gamma * R * T); // m/s
    return mach * a * 1.943844492; // knots
}

function ktasFromKias(kias, altFeet) {
    const { sigma } = isaAtAltitude(altFeet);
    if (!isFinite(kias) || kias <= 0) return null;
    if (!isFinite(sigma) || sigma <= 0) return kias;
    return kias / Math.sqrt(sigma);
}

function kiasFromKtas(ktas, altFeet) {
    const { sigma } = isaAtAltitude(altFeet);
    if (!isFinite(ktas) || ktas <= 0) return null;
    if (!isFinite(sigma) || sigma <= 0) return ktas;
    return ktas * Math.sqrt(sigma);
}

function speedOfSoundKt(altFeet) {
    const { T } = isaAtAltitude(altFeet);
    const gamma = 1.4;
    const R = 287.05;
    const a = Math.sqrt(gamma * R * T); // m/s
    return a * 1.943844492; // knots
}

function machFromKtas(ktas, altFeet) {
    const aKt = speedOfSoundKt(altFeet);
    if (!isFinite(ktas) || !isFinite(aKt) || aKt <= 0) return null;
    return ktas / aKt;
}

function computeGroundSpeedKt(aircraftType, flightLevel) {
    const type = (aircraftType || '').trim().toUpperCase();
    const rec = AIRCRAFT_DB?.[type];
    if (!rec) return null;
    const fl = parseInt(flightLevel, 10);
    const altFeet = (Number.isFinite(fl) ? fl : 0) * 100;

    let kiasNorm = rec.kias?.mid?.norm;
    if (Number.isFinite(fl)) {
        if (fl < 100) kiasNorm = rec.kias?.low?.norm;
        else if (fl < 280) kiasNorm = rec.kias?.mid?.norm;
        else kiasNorm = rec.kias?.high?.norm;
    }

    if (Number.isFinite(fl) && fl >= 280 && rec.mach?.normal != null) {
        const gs = knotsFromMach(rec.mach.normal, altFeet);
        return isFinite(gs) ? Math.round(gs) : null;
    }

    const tas = ktasFromKias(kiasNorm, altFeet);
    return isFinite(tas) ? Math.round(tas) : null;
}

function moveTowardKtas(cur, target, maxDelta) {
    if (!isFinite(cur) || !isFinite(target)) return cur;
    if (Math.abs(target - cur) <= maxDelta) return target;
    return cur + Math.sign(target - cur) * maxDelta;
}

/** Manual speed control overrides exercise “Departure” acceleration profile. */
function departureProfileSpeedSuperseded(ac) {
    if (!ac) return true;
    if (ac.speedSelectedType && ac.speedSelectedValue != null) return true;
    if (ac.speedChangeStartSimSec != null && ac.speedTargetKtas != null) return true;
    return false;
}

/**
 * Departure profile: below FL100, target IAS ramps 160→240 with altitude; at/above FL100, target KTAS from aircraft DB for current FL.
 * Acceleration: 7 kt/s below 180 KIAS; 15 kt/s from 180–240 KIAS (Mode-C below FL100); 7 kt/s at/above FL100 to type speed.
 */
function applyDepartureProfileSpeedStep(ac, dtSimSec) {
    const type = (ac.aircraftType || '').trim().toUpperCase();
    const altFeet = Number(ac.modeCFeet);
    if (!isFinite(altFeet)) return;
    const h = Math.max(0, altFeet);
    const dt = Math.max(0, dtSimSec || 0);
    let cur = Number(ac.modeSTasKt);
    if (!isFinite(cur)) {
        const k = ktasFromKias(160, h);
        cur = isFinite(k) ? k : 160;
    }

    const curKias = kiasFromKtas(cur, h);
    let rateKtPerSec = 7;
    if (h < 10000 && isFinite(curKias) && curKias >= 180 && curKias < 240) {
        rateKtPerSec = 15;
    }
    const maxStep = Math.max(0.25, rateKtPerSec * dt);

    if (h < 10000) {
        const t = Math.min(1, h / 10000);
        const targetIas = 160 + (240 - 160) * t;
        const targetKtas = ktasFromKias(targetIas, h);
        if (!isFinite(targetKtas)) return;
        ac.modeSTasKt = moveTowardKtas(cur, targetKtas, maxStep);
    } else {
        const fl = Math.round(h / 100);
        const targetGs = computeGroundSpeedKt(type, fl);
        if (targetGs == null || !isFinite(targetGs)) return;
        ac.modeSTasKt = moveTowardKtas(cur, Number(targetGs), maxStep);
    }
}

function interpolateGreatCircle(lat1, lon1, lat2, lon2, f) {
    // f in [0,1]
    const clampF = Math.max(0, Math.min(1, f));
    const toRad = (d) => d * Math.PI / 180;
    const toDeg = (r) => r * 180 / Math.PI;
    const φ1 = toRad(lat1), λ1 = toRad(lon1);
    const φ2 = toRad(lat2), λ2 = toRad(lon2);

    const sinDφ = Math.sin((φ2 - φ1) / 2);
    const sinDλ = Math.sin((λ2 - λ1) / 2);
    const a = sinDφ * sinDφ + Math.cos(φ1) * Math.cos(φ2) * sinDλ * sinDλ;
    const δ = 2 * Math.asin(Math.min(1, Math.sqrt(Math.max(0, a))));
    if (!isFinite(δ) || δ === 0) return { lat: lat1, lon: lon1 };

    const A = Math.sin((1 - clampF) * δ) / Math.sin(δ);
    const B = Math.sin(clampF * δ) / Math.sin(δ);

    const x = A * Math.cos(φ1) * Math.cos(λ1) + B * Math.cos(φ2) * Math.cos(λ2);
    const y = A * Math.cos(φ1) * Math.sin(λ1) + B * Math.cos(φ2) * Math.sin(λ2);
    const z = A * Math.sin(φ1) + B * Math.sin(φ2);

    const φi = Math.atan2(z, Math.sqrt(x * x + y * y));
    const λi = Math.atan2(y, x);
    return { lat: toDeg(φi), lon: toDeg(λi) };
}

/** Joiner (incl. PP): append host radar frame to ring buffer for history dots / past positions. */
function appendJoinerTrailSampleFromHostDisplay(ac) {
    if (!simulationJoinedSessionId || !ac) return;
    if (ac._displayLat == null || !isFinite(ac._displayLat) || ac._displayLon == null || !isFinite(ac._displayLon)) return;
    const lu = ac._displayLastUpdateSimSec;
    if (lu == null || !isFinite(lu)) return;
    if (!Array.isArray(ac._joinerTrailSamples)) ac._joinerTrailSamples = [];
    const last = ac._joinerTrailSamples[ac._joinerTrailSamples.length - 1];
    if (last && Number(last.simSec) === Number(lu)) return;
    ac._joinerTrailSamples.push({ simSec: Number(lu), lat: ac._displayLat, lon: ac._displayLon });
    while (ac._joinerTrailSamples.length > 20) ac._joinerTrailSamples.shift();
}

/** Joiners: master clock from host only — monotonic (never decreases). Local simulationSimTimeMs is not used. */
function syncJoinerClockFromHostState(state) {
    if (!simulationJoinedSessionId || !state) return;
    if (state.simulationRate != null && isFinite(Number(state.simulationRate))) {
        simulationRate = Number(state.simulationRate);
    }
    if (state.simulationSimTimeMs == null || !isFinite(Number(state.simulationSimTimeMs))) return;
    const hostMs = Math.max(0, Number(state.simulationSimTimeMs));
    joinerHostDisplaySimTimeMs = Math.max(joinerHostDisplaySimTimeMs ?? 0, hostMs);
    joinerLastAppliedHostSimTimeMs = Math.max(joinerLastAppliedHostSimTimeMs ?? 0, hostMs);
}

/** Drop incoming session state if it has no host time or is older than the last applied (out-of-order HTTP). */
function shouldIgnoreJoinerIncomingState(state) {
    if (!simulationJoinedSessionId || !state) return false;
    if (state.simulationSimTimeMs == null || !isFinite(Number(state.simulationSimTimeMs))) return true;
    const t = Number(state.simulationSimTimeMs);
    if (joinerLastAppliedHostSimTimeMs != null && t < joinerLastAppliedHostSimTimeMs) return true;
    return false;
}

/** After ATM lateral is bootstrapped, DL uses only ATM + host lat/lon — not host FMS next/traveledNm. */
function joinerAtmLateralLocked(ac) {
    return !!(ac && ac._atmLateralLocked);
}

/** Last known host radar frame per aircraft — used when a poll omits _display* so we never fall back to local route math. */
function syncJoinerHeldDisplayFromAircraft(ac) {
    if (!simulationJoinedSessionId || !ac) return;
    if (ac._displayLat != null && isFinite(ac._displayLat) && ac._displayLon != null && isFinite(ac._displayLon)) {
        ac._joinerHeldDisplayLat = ac._displayLat;
        ac._joinerHeldDisplayLon = ac._displayLon;
        ac._joinerHeldDisplayGs = ac._displayGs;
        if (!isJoinerAtmDisplayClient()) {
            ac._joinerHeldDisplayNext = ac._displayNext;
        } else {
            delete ac._joinerHeldDisplayNext;
        }
        ac._joinerHeldDisplayLastUpdateSimSec = ac._displayLastUpdateSimSec;
    }
    if (!isJoinerAtmDisplayClient() && ac._displayTraveledNm != null && isFinite(Number(ac._displayTraveledNm))) {
        ac._joinerHeldDisplayTraveledNm = Number(ac._displayTraveledNm);
    } else if (isJoinerAtmDisplayClient()) {
        delete ac._joinerHeldDisplayTraveledNm;
    }
}

/** When server JSON replaces aircraft objects, copy held host frame onto new rows missing _display* (avoids one-frame fallback to local route). */
function preserveJoinerHeldDisplayAcrossAircraftReplace(prevList, nextList) {
    if (!simulationJoinedSessionId || !Array.isArray(prevList) || !Array.isArray(nextList)) return;
    const heldById = new Map();
    prevList.forEach((ac) => {
        if (!ac || ac.id == null) return;
        if (ac._joinerHeldDisplayLat != null && isFinite(ac._joinerHeldDisplayLat) && ac._joinerHeldDisplayLon != null && isFinite(ac._joinerHeldDisplayLon)) {
            heldById.set(ac.id, {
                lat: ac._joinerHeldDisplayLat,
                lon: ac._joinerHeldDisplayLon,
                gs: ac._joinerHeldDisplayGs,
                next: ac._joinerHeldDisplayNext,
                last: ac._joinerHeldDisplayLastUpdateSimSec,
                traveledNm: ac._joinerHeldDisplayTraveledNm
            });
        }
    });
    nextList.forEach((ac) => {
        if (!ac || ac.id == null) return;
        if (ac._displayLat != null && isFinite(ac._displayLat) && ac._displayLon != null && isFinite(ac._displayLon)) return;
        const h = heldById.get(ac.id);
        if (!h) return;
        ac._joinerHeldDisplayLat = h.lat;
        ac._joinerHeldDisplayLon = h.lon;
        ac._joinerHeldDisplayGs = h.gs;
        if (!isJoinerAtmDisplayClient()) {
            ac._joinerHeldDisplayNext = h.next;
        } else {
            delete ac._joinerHeldDisplayNext;
        }
        ac._joinerHeldDisplayLastUpdateSimSec = h.last;
        if (!isJoinerAtmDisplayClient() && (ac._displayTraveledNm == null || !isFinite(Number(ac._displayTraveledNm))) && h.traveledNm != null && isFinite(Number(h.traveledNm))) {
            ac._joinerHeldDisplayTraveledNm = Number(h.traveledNm);
        } else if (isJoinerAtmDisplayClient()) {
            delete ac._joinerHeldDisplayTraveledNm;
        }
    });
}

/** After session JSON replace, keep _atmLateralLocked on the new aircraft row objects. */
function preserveJoinerAtmLateralLockAcrossAircraftReplace(prevList, nextList) {
    if (!simulationJoinedSessionId || !Array.isArray(prevList) || !Array.isArray(nextList)) return;
    const lockById = new Map();
    prevList.forEach((ac) => {
        if (ac && ac.id != null && ac._atmLateralLocked) lockById.set(ac.id, true);
    });
    nextList.forEach((ac) => {
        if (ac && ac.id != null && lockById.get(ac.id)) ac._atmLateralLocked = true;
    });
}

/** EXE/PLN/INSTR/EVAL/OBS: never use host FMS _displayNext / _displayTraveledNm — reporting is display-trajectory + host lat/lon only. */
function stripJoinerAtmDisplayHostFmsReportingFields() {
    if (!isJoinerAtmDisplayClient() || !window.simulationData?.aircraft) return;
    window.simulationData.aircraft.forEach((ac) => {
        if (!ac) return;
        delete ac._displayNext;
        delete ac._displayTraveledNm;
    });
}

/** Joiner trail: past dots only from host-pushed samples (_joinerTrailSamples), never local route math. */
function getJoinerTrailDotAtOrBefore(ac, targetSimSec) {
    const samples = ac?._joinerTrailSamples;
    if (!Array.isArray(samples) || !samples.length) return null;
    const t = Number(targetSimSec);
    if (!isFinite(t)) return null;
    let best = null;
    for (let j = samples.length - 1; j >= 0; j--) {
        const s = samples[j];
        if (!s || !isFinite(s.lat) || !isFinite(s.lon)) continue;
        const ss = Number(s.simSec);
        if (!isFinite(ss) || ss > t) continue;
        if (!best || ss > best.ss) best = { lat: s.lat, lon: s.lon, ss };
    }
    return best ? { lat: best.lat, lon: best.lon } : null;
}

/** Hash of waypoint lat/lon so _trackCache invalidates when coordinates change without points.length changing. */
function getAircraftPointsGeometrySignature(ac) {
    const pts = ac?.points;
    if (!Array.isArray(pts)) return '';
    let h = 2166136261 >>> 0;
    for (let i = 0; i < pts.length; i++) {
        const p = pts[i];
        const lat = Math.round(Number(p?.lat) * 1e6);
        const lon = Math.round(Number(p?.lon) * 1e6);
        h ^= lat;
        h = Math.imul(h, 16777619) >>> 0;
        h ^= lon;
        h = Math.imul(h, 16777619) >>> 0;
    }
    return `${pts.length}:${h}`;
}

/** Joiners never run full getAircraftPositionAtRadarUpdate (early return); sector/label code still needs leg lengths from ac.points. */
function buildTrackCacheForAircraftPointsIfNeeded(ac) {
    if (!ac || !Array.isArray(ac.points) || ac.points.length < 1) return;
    const geomSig = getAircraftPointsGeometrySignature(ac);
    if (ac._trackCache && ac._trackCache.geomSig === geomSig) return;
    const legsNm = [];
    const cumNm = [0];
    let sum = 0;
    for (let i = 0; i < ac.points.length - 1; i++) {
        const p0 = ac.points[i];
        const p1 = ac.points[i + 1];
        const d = calculateNauticalMiles(p0.lat, p0.lon, p1.lat, p1.lon);
        const leg = (isFinite(d) && d > 0) ? d : 0;
        legsNm.push(leg);
        sum += leg;
        cumNm.push(sum);
    }
    ac._trackCache = { n: ac.points.length, legsNm, cumNm, totalNm: sum, geomSig };
}

function getAircraftPositionAtRadarUpdate(ac, simSec, radarSec) {
    if (!ac) return null;
    // Joiner: host snapshot only; if a poll omits _display*, use last held frame — never local route integration.
    if (simulationJoinedSessionId) {
        const lat = (ac._displayLat != null && isFinite(ac._displayLat)) ? ac._displayLat : ac._joinerHeldDisplayLat;
        const lon = (ac._displayLon != null && isFinite(ac._displayLon)) ? ac._displayLon : ac._joinerHeldDisplayLon;
        if (lat != null && isFinite(lat) && lon != null && isFinite(lon)) {
            const spawnJ = parseInt(ac.spawnTimeSec, 10) || 0;
            const hostSec = Math.floor(getEffectiveSimulationSimTimeMs() / 1000);
            if (!Number.isFinite(hostSec) || hostSec < spawnJ) return null;
            const gsUse = (ac._displayGs != null && isFinite(ac._displayGs))
                ? ac._displayGs
                : ((ac._joinerHeldDisplayGs != null && isFinite(ac._joinerHeldDisplayGs)) ? ac._joinerHeldDisplayGs : 200);
            const curLu = (ac._displayLastUpdateSimSec != null && isFinite(ac._displayLastUpdateSimSec))
                ? Number(ac._displayLastUpdateSimSec)
                : ((ac._joinerHeldDisplayLastUpdateSimSec != null && isFinite(ac._joinerHeldDisplayLastUpdateSimSec))
                    ? Number(ac._joinerHeldDisplayLastUpdateSimSec)
                    : null);
            // EXE/PLN/INSTR/EVAL/OBS: position reports = displayed trajectory (middle-click polyline) + host lat/lon only.
            if (isJoinerAtmDisplayClient()) {
                const rep = computeJoinerDisplayTrajectoryPositionReport(ac, lat, lon);
                return {
                    lat,
                    lon,
                    next: rep.next,
                    gs: gsUse,
                    traveledNm: rep.traveledNm,
                    lastUpdateSimSec: curLu
                };
            }
            // PP joiner: host-pushed _display* (FMS) for trajectory/position until host model applies.
            let tNm = 0;
            let nextOut = null;
            const next = ac._displayNext || ac._joinerHeldDisplayNext || null;
            if (ac._displayTraveledNm != null && isFinite(Number(ac._displayTraveledNm))) {
                tNm = Number(ac._displayTraveledNm);
            } else if (ac._joinerHeldDisplayTraveledNm != null && isFinite(Number(ac._joinerHeldDisplayTraveledNm))) {
                tNm = Number(ac._joinerHeldDisplayTraveledNm);
            }
            nextOut = next || null;
            return {
                lat,
                lon,
                next: nextOut || null,
                gs: gsUse,
                traveledNm: tNm,
                lastUpdateSimSec: curLu
            };
        }
        return null;
    }
    if (!Array.isArray(ac.points) || ac.points.length < 1) return null;
    const spawn = parseInt(ac.spawnTimeSec, 10) || 0;
    if (!Number.isFinite(simSec) || simSec < spawn) return null;

    const interval = Math.max(1, parseInt(radarSec, 10) || 1);
    const elapsedSinceSpawn = simSec - spawn;
    const elapsedAtLastUpdate = Math.floor(elapsedSinceSpawn / interval) * interval; // quantize to radar update
    const lastUpdateSimSec = spawn + elapsedAtLastUpdate;

    const clampFl = (fl) => {
        const n = Number(fl);
        if (!isFinite(n)) return null;
        return Math.max(0, Math.min(500, Math.round(n)));
    };

    const getBestFlNow = () => {
        const mcFeet = Number(ac.publishedModeCFeet ?? ac.modeCFeet);
        const flFromMc = isFinite(mcFeet) ? clampFl(mcFeet / 100) : null;
        if (flFromMc != null) return flFromMc;
        const alv = clampFl(ac.alv);
        if (alv != null) return alv;
        const asg = clampFl(ac.assignedFl);
        if (asg != null) return asg;
        return 0;
    };

    const getGsForMovementAtSimSec = (tSec) => {
        const flNow = getBestFlNow();

        // If a speed change is in progress (or was scheduled), compute TAS at that sim-second from the schedule.
        try {
            const start = Number(ac.speedChangeStartSimSec);
            const dur = Number(ac.speedChangeDurationSec);
            const s0 = Number(ac.speedStartKtas);
            const s1 = Number(ac.speedTargetKtas);
            if (isFinite(start) && isFinite(dur) && dur > 0 && isFinite(s0) && isFinite(s1) && isFinite(tSec)) {
                const p = Math.max(0, Math.min(1, (tSec - start) / dur));
                const ktas = s0 + (s1 - s0) * p;
                if (isFinite(ktas) && ktas > 0) return ktas;
            }
        } catch (e) {}

        // If we recently finished a speed change and the schedule fields were cleared,
        // keep using the last change record for past timestamps within that window.
        try {
            const rec = ac.lastSpeedChange;
            const start = Number(rec?.startSimSec);
            const dur = Number(rec?.durationSec);
            const s0 = Number(rec?.startKtas);
            const s1 = Number(rec?.targetKtas);
            if (isFinite(start) && isFinite(dur) && dur > 0 && isFinite(s0) && isFinite(s1) && isFinite(tSec)) {
                if (tSec >= start && tSec <= start + dur) {
                    const p = Math.max(0, Math.min(1, (tSec - start) / dur));
                    const ktas = s0 + (s1 - s0) * p;
                    if (isFinite(ktas) && ktas > 0) return ktas;
                }
            }
        } catch (e) {}

        // Otherwise use current Mode-S TAS if available (no wind model, so TAS ~ GS here).
        const ktasNow = Number(ac.publishedModeSTasKt ?? ac.modeSTasKt);
        if (isFinite(ktasNow) && ktasNow > 0) return ktasNow;

        // Fallback to aircraft DB performance at current FL.
        const gsDb = computeGroundSpeedKt(ac.aircraftType, flNow);
        if (isFinite(gsDb) && gsDb > 0) return gsDb;

        return null;
    };

    // Route-nav distance traveled (NM):
    // Previously this was `gs * elapsedAtLastUpdate / 3600`, which made separation stay constant even after Mach/IAS commands.
    // Now we integrate per radar update using the commanded Mode-S TAS schedule (or DB GS when no command).
    let traveledNm = null;
    try {
        const nPts = Array.isArray(ac.points) ? ac.points.length : 0;
        if (ac.routeNavTravelCacheN == null || ac.routeNavTravelCacheN !== nPts) {
            ac.routeNavTravelCacheN = nPts;
            ac.routeNavTraveledNmByUpdateSec = new Map();
            ac.routeNavLastUpdateSimSec = null;
            ac.routeNavTraveledNm = 0;
        }
        if (!(ac.routeNavTraveledNmByUpdateSec instanceof Map)) ac.routeNavTraveledNmByUpdateSec = new Map();

        // Seed at spawn time.
        if (!ac.routeNavTraveledNmByUpdateSec.has(spawn)) {
            ac.routeNavTraveledNmByUpdateSec.set(spawn, 0);
        }

        let baseSec = Number(ac.routeNavLastUpdateSimSec);
        if (!isFinite(baseSec) || baseSec < spawn) baseSec = spawn;
        let baseNm = Number(ac.routeNavTraveledNmByUpdateSec.get(baseSec));
        if (!isFinite(baseNm)) baseNm = Number(ac.routeNavTraveledNm) || 0;
        if (!isFinite(baseNm)) baseNm = 0;

        if (lastUpdateSimSec > baseSec) {
            for (let tSec = baseSec + interval; tSec <= lastUpdateSimSec; tSec += interval) {
                const prevNm = Number(ac.routeNavTraveledNmByUpdateSec.get(tSec - interval));
                const prev = isFinite(prevNm) ? prevNm : baseNm;
                const gsMid = getGsForMovementAtSimSec(tSec - interval * 0.5);
                const dNm = (isFinite(gsMid) && gsMid > 0) ? (gsMid * interval) / 3600 : 0;
                const nextNm = prev + dNm;
                ac.routeNavTraveledNmByUpdateSec.set(tSec, nextNm);
                baseNm = nextNm;
            }
            ac.routeNavLastUpdateSimSec = lastUpdateSimSec;
            ac.routeNavTraveledNm = baseNm;
        }

        traveledNm = Number(ac.routeNavTraveledNmByUpdateSec.get(lastUpdateSimSec));
        if (!isFinite(traveledNm)) traveledNm = Number(ac.routeNavTraveledNm) || 0;
        if (!isFinite(traveledNm)) traveledNm = 0;
    } catch (e) {
        traveledNm = null;
    }

    const gs = getGsForMovementAtSimSec(lastUpdateSimSec);
    if (!gs || !isFinite(gs) || gs <= 0) return null;

    // Cache legs/cumulative distances (NM). Must run before heading-nav early return; otherwise heading-nav
    // exits without ever building _trackCache (sector sequence, getAircraftPositionAlongTrackAtDistanceNm, etc.).
    const geomSig = getAircraftPointsGeometrySignature(ac);
    if (!ac._trackCache || ac._trackCache.geomSig !== geomSig) {
        const legsNm = [];
        const cumNm = [0];
        let sum = 0;
        for (let i = 0; i < ac.points.length - 1; i++) {
            const p0 = ac.points[i];
            const p1 = ac.points[i + 1];
            const d = calculateNauticalMiles(p0.lat, p0.lon, p1.lat, p1.lon);
            const leg = (isFinite(d) && d > 0) ? d : 0;
            legsNm.push(leg);
            sum += leg;
            cumNm.push(sum);
        }
        ac._trackCache = { n: ac.points.length, legsNm, cumNm, totalNm: sum, geomSig };
    }

    // If this aircraft is in heading-nav mode, prefer the stored position for this radar update.
    // IMPORTANT: never fall back to route interpolation for heading-nav (it can "jump" to the end of a rewritten route).
    try {
        if (ac.navMode === 'heading' && ac.headingNavStatesByUpdateSec instanceof Map) {
            const st = ac.headingNavStatesByUpdateSec.get(lastUpdateSimSec);
            if (st && isFinite(st.lat) && isFinite(st.lon)) {
                return { lat: st.lat, lon: st.lon, next: null, gs, traveledNm: 0, lastUpdateSimSec };
            }
            if (ac.headingNavLastUpdateSimSec === lastUpdateSimSec && isFinite(ac.headingNavLat) && isFinite(ac.headingNavLon)) {
                return { lat: ac.headingNavLat, lon: ac.headingNavLon, next: null, gs, traveledNm: 0, lastUpdateSimSec };
            }
            if (isFinite(ac.headingNavLat) && isFinite(ac.headingNavLon)) {
                return { lat: ac.headingNavLat, lon: ac.headingNavLon, next: null, gs, traveledNm: 0, lastUpdateSimSec };
            }
        }
    } catch (e) {}

    if (traveledNm == null || !isFinite(traveledNm)) {
        traveledNm = (gs * elapsedAtLastUpdate) / 3600;
    }

    const { legsNm, cumNm, totalNm } = ac._trackCache;
    if (!isFinite(totalNm) || totalNm <= 0 || ac.points.length === 1) {
        const p = ac.points[0];
        return { lat: p.lat, lon: p.lon, next: null, gs, traveledNm, lastUpdateSimSec };
    }

    const t = Math.max(0, Number(traveledNm) || 0);
    if (t >= totalNm) {
        const last = ac.points[ac.points.length - 1];
        return { lat: last.lat, lon: last.lon, next: null, gs, traveledNm: totalNm, lastUpdateSimSec };
    }

    // find segment
    let segIdx = 0;
    for (let i = 0; i < legsNm.length; i++) {
        const segStart = cumNm[i];
        const segEnd = cumNm[i + 1];
        if (t >= segStart && t <= segEnd) { segIdx = i; break; }
    }

    const segStartNm = cumNm[segIdx];
    const segLenNm = legsNm[segIdx] || 0;
    const p0 = ac.points[segIdx];
    const p1 = ac.points[segIdx + 1];
    if (!p0 || !p1 || segLenNm <= 0) {
        return { lat: p0?.lat, lon: p0?.lon, next: p1 ? { lat: p1.lat, lon: p1.lon, name: p1.name || '' } : null, gs, traveledNm: t, lastUpdateSimSec };
    }

    const f = (t - segStartNm) / segLenNm;
    const pi = interpolateGreatCircle(p0.lat, p0.lon, p1.lat, p1.lon, f);
    return { lat: pi.lat, lon: pi.lon, next: { lat: p1.lat, lon: p1.lon, name: p1.name || '' }, gs, traveledNm: t, lastUpdateSimSec };
}

function getAircraftPositionAlongTrackAtDistanceNm(ac, distNm) {
    if (!ac || !Array.isArray(ac.points) || ac.points.length < 1) return null;
    const d = Math.max(0, distNm || 0);

    buildTrackCacheForAircraftPointsIfNeeded(ac);

    const cache = ac._trackCache;
    if (!cache || !isFinite(cache.totalNm) || cache.totalNm <= 0 || ac.points.length === 1) {
        const p = ac.points[0];
        return p ? { lat: p.lat, lon: p.lon } : null;
    }

    const legsNm = cache.legsNm;
    const cumNm = cache.cumNm;
    const totalNm = cache.totalNm;
    if (d >= totalNm) {
        const last = ac.points[ac.points.length - 1];
        return { lat: last.lat, lon: last.lon };
    }

    let segIdx = 0;
    for (let i = 0; i < legsNm.length; i++) {
        const segStart = cumNm[i];
        const segEnd = cumNm[i + 1];
        if (d >= segStart && d <= segEnd) { segIdx = i; break; }
    }
    const segStartNm = cumNm[segIdx];
    const segLenNm = legsNm[segIdx] || 0;
    const p0 = ac.points[segIdx];
    const p1 = ac.points[segIdx + 1];
    if (!p0 || !p1 || segLenNm <= 0) return { lat: p0?.lat, lon: p0?.lon };
    const f = (d - segStartNm) / segLenNm;
    const pi = interpolateGreatCircle(p0.lat, p0.lon, p1.lat, p1.lon, f);
    return { lat: pi.lat, lon: pi.lon };
}

/** Joiner DL: advance along the same polyline as middle-click / ATM display (not raw ac.points / host FMS). */
function getAircraftPositionAlongTrackAtDistanceNmFromPoints(pts, distNm) {
    if (!Array.isArray(pts) || pts.length < 1) return null;
    return getAircraftPositionAlongTrackAtDistanceNm({ points: pts, _trackCache: null }, distNm);
}

/** Arbitrary great-circle polyline (e.g. middle-click trajectory: current pos → remaining waypoints). */
function getPositionAlongPolylineAtDistanceNm(points, legsNm, cumNm, distNm) {
    if (!Array.isArray(points) || points.length < 1) return null;
    const d = Math.max(0, distNm || 0);
    if (points.length === 1) {
        const p = points[0];
        return p && isFinite(p.lat) && isFinite(p.lon) ? { lat: p.lat, lon: p.lon } : null;
    }
    if (!Array.isArray(legsNm) || !Array.isArray(cumNm) || legsNm.length + 1 !== points.length) return null;
    const total = cumNm[cumNm.length - 1];
    if (!isFinite(total) || total <= 0) {
        const p = points[0];
        return p && isFinite(p.lat) && isFinite(p.lon) ? { lat: p.lat, lon: p.lon } : null;
    }
    if (d >= total) {
        const last = points[points.length - 1];
        return last && isFinite(last.lat) && isFinite(last.lon) ? { lat: last.lat, lon: last.lon } : null;
    }
    let segIdx = 0;
    for (let i = 0; i < legsNm.length; i++) {
        const s0 = cumNm[i];
        const s1 = cumNm[i + 1];
        if (d >= s0 && d <= s1) {
            segIdx = i;
            break;
        }
    }
    const segStartNm = cumNm[segIdx];
    const segLenNm = legsNm[segIdx] || 0;
    const p0 = points[segIdx];
    const p1 = points[segIdx + 1];
    if (!p0 || !p1 || segLenNm <= 0) return { lat: p0?.lat, lon: p0?.lon };
    const f = (d - segStartNm) / segLenNm;
    const pi = interpolateGreatCircle(p0.lat, p0.lon, p1.lat, p1.lon, f);
    return { lat: pi.lat, lon: pi.lon };
}

function getAircraftDbClimbDescNormalFpm(aircraftType) {
    const rec = AIRCRAFT_DB?.[(aircraftType || '').trim().toUpperCase()];
    const climb = Number.isFinite(rec?.climb?.normalFpm) ? rec.climb.normalFpm : 2000;
    const desc = Number.isFinite(rec?.desc?.normalFpm) ? rec.desc.normalFpm : 2000;
    return { climb, desc };
}

/** DL joiner with merged ATM_Trajectory patch (display route differs from host FMS geometry). */
function hasAtmTrajectoryPatchForSector(ac) {
    return isJoinerAtmDisplayClient() && ac && ac._atmTrajectoryPatch && typeof ac._atmTrajectoryPatch === 'object';
}

/**
 * Cumulative NM along pts[0]→…→pts[n-1] to the closest point on the polyline to (lat,lon) (planar segment projection; same family as host route sampling).
 */
function computeTraveledNmAlongRouteToClosestPoint(pts, lat, lon) {
    if (!Array.isArray(pts) || pts.length < 2 || !isFinite(lat) || !isFinite(lon)) return 0;
    let bestDistNm = Infinity;
    let bestAlongNm = 0;
    let cum = 0;
    for (let i = 0; i < pts.length - 1; i++) {
        const p0 = pts[i];
        const p1 = pts[i + 1];
        if (!p0 || !p1 || !isFinite(p0.lat) || !isFinite(p0.lon) || !isFinite(p1.lat) || !isFinite(p1.lon)) {
            continue;
        }
        const leg = calculateNauticalMiles(p0.lat, p0.lon, p1.lat, p1.lon);
        const legSafe = (isFinite(leg) && leg > 1e-9) ? leg : 0;
        let f = 0;
        if (legSafe > 1e-9) {
            const dlat = p1.lat - p0.lat;
            const dlon = p1.lon - p0.lon;
            const qlat = lat - p0.lat;
            const qlon = lon - p0.lon;
            const denom = dlat * dlat + dlon * dlon;
            f = denom > 1e-18 ? Math.max(0, Math.min(1, (qlat * dlat + qlon * dlon) / denom)) : 0;
        }
        const clat = p0.lat + f * (p1.lat - p0.lat);
        const clon = p0.lon + f * (p1.lon - p0.lon);
        const d = calculateNauticalMiles(lat, lon, clat, clon);
        const along = cum + f * legSafe;
        if (isFinite(d) && d < bestDistNm) {
            bestDistNm = d;
            bestAlongNm = along;
        }
        cum += legSafe;
    }
    return Math.max(0, isFinite(bestAlongNm) ? bestAlongNm : 0);
}

/**
 * Joiner ATM: align along-track distance with the display route (acSeq.points) when it differs from FMS geometry.
 * Host uses integrated traveledNm on ac.points; here we project radar position onto the ATM polyline for the same relationship.
 */
function getSectorSequenceStateForDisplayRoute(ac, acSeq, baseState) {
    if (!baseState) return baseState;
    if (acSeq && acSeq.navMode === 'heading' && Array.isArray(acSeq.points) && acSeq.points.length >= 2) {
        return baseState;
    }
    if (!hasAtmTrajectoryPatchForSector(ac) || !acSeq) return baseState;
    const sigFms = getAircraftPointsGeometrySignature(ac);
    const sigAtm = getAircraftPointsGeometrySignature(acSeq);
    if (sigFms === sigAtm) return baseState;
    const pts = acSeq.points;
    if (!Array.isArray(pts) || pts.length < 2) return baseState;
    const tProj = computeTraveledNmAlongRouteToClosestPoint(pts, baseState.lat, baseState.lon);
    if (!isFinite(tProj)) return baseState;
    return { ...baseState, traveledNm: tProj };
}

/**
 * Estimated FL at a point along the remaining EXE route after `etaSeconds` flight time from now.
 * Uses Mode-C as start, then vertical motion toward ALV (assigned FL) and finally toward XFL (exitLevelFl / RLV).
 * When the sim publishes a significant ROC, that rate is preferred for the matching climb/descent direction.
 */
function estimateFlAtTrajectoryEta(ac, etaSeconds) {
    const T = Math.max(0, Number(etaSeconds) || 0);
    const mcFeet = Number(ac.publishedModeCFeet ?? ac.modeCFeet);
    let fl = Number.isFinite(mcFeet) ? Math.round(mcFeet / 100) : parseInt(ac.assignedFl ?? ac.alv, 10);
    if (!Number.isFinite(fl)) fl = 0;
    fl = Math.max(0, Math.min(500, fl));

    const alvN = parseInt(ac.assignedFl ?? ac.alv, 10);
    const flAlv = Number.isFinite(alvN) ? Math.max(0, Math.min(500, alvN)) : fl;
    const exitN = parseInt(ac.exitLevelFl ?? ac.rlv, 10);
    const flExit = Number.isFinite(exitN) ? Math.max(0, Math.min(500, exitN)) : flAlv;

    const { climb: cFpm, desc: dFpm } = getAircraftDbClimbDescNormalFpm(ac.aircraftType);
    const rocPub = Number(ac.publishedRocFpm ?? ac.rocFpm);
    const useLive = Number.isFinite(rocPub) && Math.abs(rocPub) > 25;

    function stepToward(from, to, tBudget) {
        if (tBudget <= 0 || Math.abs(from - to) < 0.01) return { fl: from, time: 0 };
        const needFt = (to - from) * 100;
        const climbing = needFt > 0;
        let fpm;
        if (useLive) {
            if ((climbing && rocPub > 0) || (!climbing && rocPub < 0)) fpm = Math.abs(rocPub);
            else fpm = climbing ? cFpm : dFpm;
        } else {
            fpm = climbing ? cFpm : dFpm;
        }
        if (!isFinite(fpm) || fpm <= 0) return { fl: from, time: 0 };
        const tNeed = Math.abs(needFt) / (fpm / 60);
        if (tNeed <= tBudget) {
            return { fl: to, time: tNeed };
        }
        const deltaFl = (climbing ? 1 : -1) * (fpm * tBudget) / 6000;
        return { fl: Math.max(0, Math.min(500, from + deltaFl)), time: tBudget };
    }

    let tRem = T;
    const s1 = stepToward(fl, flAlv, tRem);
    fl = s1.fl;
    tRem -= s1.time;
    if (tRem <= 0) return Math.round(fl);
    const s2 = stepToward(fl, flExit, tRem);
    fl = s2.fl;
    return Math.round(fl);
}

function buildSimulationAircraftTracks(simData) {
    const flights = simData?.flights || [];
    const waypoints = simData?.waypoints || [];
    const routes = simData?.routes || [];

    const wpById = new Map();
    const wpByName = new Map();
    waypoints.forEach(wp => {
        if (!wp) return;
        if (wp.id) wpById.set(wp.id, wp);
        const name = (wp.name || '').trim().toUpperCase();
        if (name) wpByName.set(name, wp);
    });

    const routeByName = new Map();
    routes.forEach(r => {
        const name = (r?.name || '').trim().toUpperCase();
        if (name) routeByName.set(name, r);
    });

    const toPoint = (wpOrPoint) => {
        if (!wpOrPoint) return null;
        const lat = wpOrPoint.latitude;
        const lon = wpOrPoint.longitude;
        if (!isFinite(lat) || !isFinite(lon)) return null;
        const nm = (wpOrPoint.name || '').toString().trim();
        const flRaw = wpOrPoint.fl ?? wpOrPoint.flightLevel ?? wpOrPoint.level;
        const flN = parseInt(flRaw, 10);
        const fl = Number.isFinite(flN) ? Math.max(0, Math.min(500, flN)) : null;
        return { lat, lon, name: nm ? nm.toUpperCase() : '', ...(fl != null ? { fl } : {}) };
    };

    const resolveSegmentsToPoints = (routeStr) => {
        const segments = parseRouteSegments(routeStr);
        const pts = [];

        segments.forEach(seg => {
            const token = (seg || '').trim();
            if (!token) return;
            const up = token.toUpperCase();

            // Coordinates segment
            if (isValidCoordinateSegment(up)) {
                const c = parseCoordinateSegment(up);
                if (c) pts.push({ lat: c.latitude, lon: c.longitude, name: '' });
                return;
            }

            // Sector route name
            const r = routeByName.get(up);
            if (r && Array.isArray(r.waypointIds)) {
                r.waypointIds.forEach(id => {
                    const wp = wpById.get(id);
                    const p = toPoint(wp);
                    if (p) pts.push(p);
                });
                return;
            }

            // Waypoint name
            const wp = wpByName.get(up);
            const p = toPoint(wp);
            if (p) {
                pts.push(p);
                return;
            }

            // Fallback: allow "WP1-WP2-WP3" style even if not a named sector route
            if (up.includes('-')) {
                up.split('-').map(s => s.trim()).filter(Boolean).forEach(name => {
                    const wp2 = wpByName.get(name);
                    const p2 = toPoint(wp2);
                    if (p2) pts.push(p2);
                });
            }
        });

        // remove consecutive duplicates
        const dedup = [];
        for (const p of pts) {
            const last = dedup[dedup.length - 1];
            if (!last || last.lat !== p.lat || last.lon !== p.lon) dedup.push(p);
        }
        return dedup;
    };

    return flights.map((f, idx) => {
        const spawnTimeSec = parseInt(f?.spawnTime, 10);
        const spawn = Number.isFinite(spawnTimeSec) && spawnTimeSec >= 0 ? spawnTimeSec : 0;
        const points = resolveSegmentsToPoints(f?.route || '');
        // ALV = current level (Mode-C and initial Mode-S). PEL = assigned level (as if input; after delay Mode-S updates and climb starts), no TTS.
        const initialAlv = Number.isFinite(parseInt(f?.alv, 10)) ? parseInt(f?.alv, 10) : 0;
        const initialPel = Number.isFinite(parseInt(f?.pel, 10)) ? parseInt(f?.pel, 10) : initialAlv;
        const initialGs = computeGroundSpeedKt((f?.aircraftType || '').trim().toUpperCase(), initialAlv);
        const initialAltFeet = initialAlv * 100;
        const useDepartureProfile = !!f?.departureProfile;
        let initialKtas = (initialGs != null && isFinite(initialGs)) ? initialGs : 300;
        let initialPublishedGs = initialGs != null && isFinite(initialGs) ? Math.round(initialGs) : Math.round(initialKtas);
        if (useDepartureProfile) {
            const k160 = ktasFromKias(160, initialAltFeet);
            if (k160 != null && isFinite(k160)) {
                initialKtas = k160;
                initialPublishedGs = Math.round(k160);
            }
        }
        // Schedule Mode-S update to PEL after 3–5 sim seconds (same as ALV picker input), then climb will start
        const pendingFl = (initialPel !== initialAlv) ? initialPel : null;
        const pendingAtSimSec = (pendingFl != null) ? spawn + (3 + Math.random() * 2) : null;
        return {
            id: f?.id || `${idx}`,
            callsign: normalizeCallsign(f?.callsign || `AC${idx + 1}`),
            aircraftType: (f?.aircraftType || '').trim().toUpperCase(),
            destination: (f?.destination || '').trim().toUpperCase(),
            routeStr: (f?.route || '').toString().trim().toUpperCase(),
            alv: initialAlv,
            pel: initialPel,
            rlv: Number.isFinite(parseInt(f?.rlv, 10)) ? parseInt(f?.rlv, 10) : null,
            spawnTimeSec: spawn,
            points,
            labelOffsetX: 28,
            labelOffsetY: -28,
            // Runtime: start at ALV (Mode-C + Mode-S); assigned level = PEL; optional delayed Mode-S update to PEL then climb
            assignedFl: initialPel,
            modeSFl: initialAlv,
            modeCFeet: initialAlv * 100,
            publishedModeCFeet: initialAlv * 100,
            rocFpm: 0,
            publishedRocFpm: 0,
            rocTargetFpm: 0,
            rocRampStartSimSec: null,
            rocRampDurationSec: null,
            pendingModeSTargetFl: pendingFl,
            pendingModeSAtSimSec: pendingAtSimSec,
            lastPublishedRadarUpdateSimSec: null,
            // Runtime-only Exit Level override (for XLV picker)
            exitLevelFl: Number.isFinite(parseInt(f?.rlv, 10)) ? parseInt(f?.rlv, 10) : null,
            // Runtime speed state (Mode-S speed)
            modeSTasKt: initialKtas,
            publishedModeSTasKt: initialKtas,
            publishedLabelGsKt: initialPublishedGs,
            departureProfileActive: useDepartureProfile,
            speedReadoutMode: 'IAS', // 'IAS' | 'MACH' | 'SELECTED'
            speedSelectedType: null, // 'IAS' | 'MACH'
            speedSelectedValue: null, // number
            speedChangeStartSimSec: null,
            speedChangeDurationSec: null,
            speedStartKtas: null,
            speedTargetKtas: null,
            // Runtime heading state (for DL heading commands)
            selectedHeadingDeg: null, // command/selected (HXXX)
            headingTurnTargetDeg: null,
            headingTurnStartSimSec: null,
            headingTurnRateDps: null,
            currentHeadingDeg: null,
            publishedHeadingDeg: null,
            // Destination runway + selected approach (runtime only)
            destRunwayId: null,
            destRunwayEnd: null, // 'A' | 'B'
            destRunwayEndName: null, // e.g. 34R
            selectedApproachId: null,
            selectedApproachName: null,
            approachActive: null,
            // Runtime lateral navigation state for heading commands (published on radar updates)
            navMode: 'heading', // 'route' | 'heading' (aircraft always flies turn-radius corners)
            headingNavLat: null,
            headingNavLon: null,
            headingNavLastUpdateSimSec: null,
            headingNavStatesByUpdateSec: null,
            // Route progression index for trajectory display (0 = between pts[0]->pts[1])
            // In heading-nav, this advances only when aircraft physically passes/abeam the NEXT waypoint.
            routeProgressIdx: 0,
            // Set when the aircraft has passed the final waypoint in its current trajectory.
            // When true and no manual guidance is active, we stop targeting the last point (prevents spinning).
            routeCompleted: false,
            // Direct-to (DCT) waypoint command (label shows waypoint name while active)
            directToWpIdx: null,
            directToWpName: null,
            // Runtime-only silent direct-to (guidance only; no label/TTS). Used for fly-by cornering.
            silentDirectToWpIdx: null,
            silentDirectToTurnWpIdx: null
        };
    }).filter(a => Array.isArray(a.points) && a.points.length >= 1);
}

function validateFlightInputs(values, ignoreFlightId = null) {
    const callsign = normalizeCallsign(values.callsign);
    if (!callsign) return 'Callsign is required.';
    if (callsignHasSpaces(callsign)) return 'Callsign must not contain spaces.';
    if (!isCallsignUniqueInExercise(callsign, ignoreFlightId)) return `Callsign ${callsign} already exists in this exercise.`;

    const acType = (values.aircraftType || '').trim().toUpperCase();
    if (!acType) return 'Aircraft type is required.';
    if (!AIRCRAFT_DB[acType]) return 'Please select a valid aircraft type from the list.';

    const dep = (values.departure || '').trim().toUpperCase();
    const dest = (values.destination || '').trim().toUpperCase();
    if (!/^[A-Z0-9]{4}$/.test(dep)) return 'Departure must be 4 letters/numbers.';
    if (!/^[A-Z0-9]{4}$/.test(dest)) return 'Destination must be 4 letters/numbers.';

    const route = (values.route || '').trim();
    const segments = parseRouteSegments(route);
    if (!segments.length) return 'Route must contain at least one segment.';
    // allow free segments, but coordinates must match format if they contain '/'
    const badCoord = segments.find(s => s.includes('/') && !isValidCoordinateSegment(s));
    if (badCoord) return `Invalid coordinate segment: ${badCoord}`;

    const spawnTime = parseInt(values.spawnTime, 10);
    if (!Number.isFinite(spawnTime) || spawnTime < 0) return 'Spawn time must be a non-negative number (seconds).';
    const pel = parseInt(values.pel, 10);
    const alv = parseInt(values.alv, 10);
    const rlv = parseInt(values.rlv, 10);
    if (![pel, alv, rlv].every(n => Number.isFinite(n) && n >= 0)) return 'PEL/ALV/RLV must be non-negative numbers.';

    return null;
}

function setupAircraftTypeAutocomplete() {
    const input = document.getElementById('flightAircraftType');
    const list = document.getElementById('aircraftTypeSuggestions');
    const error = document.getElementById('aircraftTypeError');
    if (!input || !list) return;

    const render = (items) => {
        if (!items.length) {
            list.style.display = 'none';
            return;
        }
        list.innerHTML = items.map(t => `<div class="autocomplete-suggestion" data-type="${t}">${t}</div>`).join('');
        list.style.display = 'block';
        list.querySelectorAll('.autocomplete-suggestion').forEach(el => {
            el.addEventListener('mousedown', (e) => {
                e.preventDefault();
                const t = el.dataset.type;
                input.value = t;
                input.dataset.selectedType = t;
                list.style.display = 'none';
                if (error) error.style.display = 'none';
            });
        });
    };

    input.addEventListener('input', () => {
        const q = input.value.trim().toUpperCase();
        input.dataset.selectedType = '';
        if (error) error.style.display = 'none';
        if (!q) return render([]);
        const matches = AIRCRAFT_TYPES.filter(t => t.includes(q)).slice(0, 20);
        render(matches);
    });

    input.addEventListener('blur', () => {
        setTimeout(() => { list.style.display = 'none'; }, 100);
        const val = input.value.trim().toUpperCase();
        if (val && !AIRCRAFT_DB[val]) {
            if (error) error.style.display = 'block';
        }
    });
}

function getRouteSuggestionsForToken(token) {
    const t = (token || '').trim().toUpperCase();
    if (!t) return [];
    const suggestions = [];
    const sectorRoutes = currentEditingSector?.routes || [];
    sectorRoutes.forEach(r => {
        if (r?.name && r.name.toUpperCase().includes(t)) suggestions.push(r.name);
    });
    const sectorWpts = currentEditingSector?.waypoints || [];
    sectorWpts.forEach(wp => {
        if (wp?.name && wp.name.toUpperCase().includes(t)) suggestions.push(wp.name);
    });
    // de-dupe
    return Array.from(new Set(suggestions)).slice(0, 20);
}

function setupRouteAutocomplete() {
    const input = document.getElementById('flightRoute');
    const list = document.getElementById('flightRouteSuggestions');
    if (!input || !list) return;

    const render = (items) => {
        if (!items.length) {
            list.style.display = 'none';
            return;
        }
        list.innerHTML = items.map(v => `<div class="autocomplete-suggestion" data-value="${v}">${v}</div>`).join('');
        list.style.display = 'block';
        list.querySelectorAll('.autocomplete-suggestion').forEach(el => {
            el.addEventListener('mousedown', (e) => {
                e.preventDefault();
                const selected = el.dataset.value;
                const full = input.value;
                const lastComma = full.lastIndexOf(',');
                const prefix = lastComma >= 0 ? full.slice(0, lastComma + 1) : '';
                const newVal = (prefix ? prefix + ' ' : '') + selected;
                input.value = prefix ? `${prefix}${selected}` : selected;
                list.style.display = 'none';
            });
        });
    };

    input.addEventListener('input', () => {
        const full = input.value;
        const lastComma = full.lastIndexOf(',');
        const token = (lastComma >= 0 ? full.slice(lastComma + 1) : full).trim();
        const suggestions = getRouteSuggestionsForToken(token);
        render(suggestions);
    });

    input.addEventListener('blur', () => setTimeout(() => { list.style.display = 'none'; }, 100));
}

function openEditAircraftDbModal() {
    const text = document.getElementById('aircraftDbOverridesText');
    const summary = document.getElementById('aircraftDbOverridesSummary');
    const typeSelect = document.getElementById('aircraftDbTypeSelect');
    if (text) text.value = loadAircraftDbOverridesRaw();

    if (summary) {
        const n = Object.keys(AIRCRAFT_DB_OVERRIDES || {}).length;
        summary.textContent = n ? `Active overrides: ${n} aircraft type(s).` : 'Active overrides: none (using defaults).';
    }

    if (typeSelect) {
        const current = (typeSelect.value || '').trim().toUpperCase();
        typeSelect.innerHTML = '<option value="">-- Select Type --</option>' + AIRCRAFT_TYPES.map(t => `<option value="${t}">${t}</option>`).join('');
        if (current && AIRCRAFT_DB[current]) typeSelect.value = current;
    }

    openModal('editAircraftDbModal');
    setTimeout(() => text?.focus(), 50);
}

function setAircraftDbFormEnabled(enabled) {
    [
        'acCeilingFl',
        'acKiasLowMax', 'acKiasLowNorm', 'acKiasLowMin',
        'acKiasMidMax', 'acKiasMidNorm', 'acKiasMidMin',
        'acKiasHighMax', 'acKiasHighNorm', 'acKiasHighMin',
        'acClimbMaxFpm', 'acClimbNormalFpm',
        'acDescMaxFpm', 'acDescNormalFpm',
        'acMinMach', 'acNormalMach', 'acMaxMach'
    ].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.disabled = !enabled;
    });
    document.getElementById('updateSelectedAircraftOverrideBtn')?.toggleAttribute('disabled', !enabled);
    // remove override button state is set separately based on whether override exists
}

function fillAircraftDbFormFromRecord(rec) {
    const setVal = (id, v) => {
        const el = document.getElementById(id);
        if (el) el.value = (v ?? '') === null ? '' : String(v ?? '');
    };
    setVal('acCeilingFl', rec?.ceilingFl);
    setVal('acKiasLowMax', rec?.kias?.low?.max);
    setVal('acKiasLowNorm', rec?.kias?.low?.norm);
    setVal('acKiasLowMin', rec?.kias?.low?.min);
    setVal('acKiasMidMax', rec?.kias?.mid?.max);
    setVal('acKiasMidNorm', rec?.kias?.mid?.norm);
    setVal('acKiasMidMin', rec?.kias?.mid?.min);
    setVal('acKiasHighMax', rec?.kias?.high?.max);
    setVal('acKiasHighNorm', rec?.kias?.high?.norm);
    setVal('acKiasHighMin', rec?.kias?.high?.min);
    setVal('acClimbMaxFpm', rec?.climb?.maxFpm);
    setVal('acClimbNormalFpm', rec?.climb?.normalFpm);
    setVal('acDescMaxFpm', rec?.desc?.maxFpm);
    setVal('acDescNormalFpm', rec?.desc?.normalFpm);
    setVal('acMinMach', rec?.mach?.min);
    setVal('acNormalMach', rec?.mach?.normal);
    setVal('acMaxMach', rec?.mach?.max);
}

function readAircraftDbFormValues(type) {
    const getInt = (id) => {
        const v = document.getElementById(id)?.value;
        const n = parseInt(v, 10);
        return Number.isFinite(n) ? n : null;
    };
    const getFloat = (id) => {
        const v = document.getElementById(id)?.value;
        const n = parseFloat(v);
        return Number.isFinite(n) ? n : null;
    };
    return {
        type,
        ceilingFl: getInt('acCeilingFl'),
        kias: {
            low: { max: getInt('acKiasLowMax'), norm: getInt('acKiasLowNorm'), min: getInt('acKiasLowMin') },
            mid: { max: getInt('acKiasMidMax'), norm: getInt('acKiasMidNorm'), min: getInt('acKiasMidMin') },
            high: { max: getInt('acKiasHighMax'), norm: getInt('acKiasHighNorm'), min: getInt('acKiasHighMin') }
        },
        climb: { maxFpm: getInt('acClimbMaxFpm'), normalFpm: getInt('acClimbNormalFpm') },
        desc: { maxFpm: getInt('acDescMaxFpm'), normalFpm: getInt('acDescNormalFpm') },
        mach: { min: getFloat('acMinMach'), normal: getFloat('acNormalMach'), max: getFloat('acMaxMach') }
    };
}

function aircraftDbRecordToLine(rec) {
    if (!rec?.type) return '';
    const vals = [
        rec.type,
        rec.ceilingFl,
        rec.kias.low.max, rec.kias.low.norm, rec.kias.low.min,
        rec.kias.mid.max, rec.kias.mid.norm, rec.kias.mid.min,
        rec.kias.high.max, rec.kias.high.norm, rec.kias.high.min,
        rec.climb.maxFpm, rec.climb.normalFpm,
        rec.desc.maxFpm, rec.desc.normalFpm,
        rec.mach.min, rec.mach.normal, rec.mach.max
    ];
    return vals.map(v => String(v)).join(' ');
}

function parseOverridesRawToLineMap(raw) {
    const map = {};
    const lines = (raw || '').split('\n').map(l => l.trim()).filter(Boolean);
    lines.forEach(line => {
        const parts = line.split(/\s+/);
        if (parts.length !== 18) return;
        const type = (parts[0] || '').trim().toUpperCase();
        if (!type) return;
        map[type] = parts.join(' ');
    });
    return map;
}

function upsertOverrideLineRaw(raw, type, rec) {
    const map = parseOverridesRawToLineMap(raw);
    map[type] = aircraftDbRecordToLine(rec);
    return Object.keys(map).sort().map(k => map[k]).join('\n').trim();
}

function removeOverrideLineRaw(raw, type) {
    const map = parseOverridesRawToLineMap(raw);
    delete map[type];
    return Object.keys(map).sort().map(k => map[k]).join('\n').trim();
}

function updateAircraftDbEditorForSelectedType() {
    const type = document.getElementById('aircraftDbTypeSelect')?.value?.trim()?.toUpperCase() || '';
    const sourceEl = document.getElementById('aircraftDbTypeSource');
    const removeBtn = document.getElementById('removeSelectedAircraftOverrideBtn');

    if (!type || !AIRCRAFT_DB[type]) {
        setAircraftDbFormEnabled(false);
        if (sourceEl) sourceEl.textContent = 'Source: -';
        if (removeBtn) removeBtn.disabled = true;
        fillAircraftDbFormFromRecord(null);
        return;
    }

    setAircraftDbFormEnabled(true);
    const isOverride = !!AIRCRAFT_DB_OVERRIDES?.[type];
    if (sourceEl) sourceEl.textContent = `Source: ${isOverride ? 'override' : 'default'}`;
    if (removeBtn) removeBtn.disabled = !isOverride;
    fillAircraftDbFormFromRecord(AIRCRAFT_DB[type]);
}

function initExerciseEditorCanvas() {
    const canvas = document.getElementById('exerciseEditorCanvasElement');
    const container = document.getElementById('exerciseEditorCanvas');
    if (!canvas || !container) return;
    exerciseEditorCanvas = canvas;
    exerciseEditorCtx = canvas.getContext('2d');
    if (!exerciseEditorCtx) return;
    canvas.width = container.clientWidth;
    canvas.height = container.clientHeight;

    // Attach pan/zoom handlers once
    if (!canvas.dataset.panZoomInit) {
        canvas.dataset.panZoomInit = '1';

        canvas.addEventListener('contextmenu', (e) => {
            // Keep canvas interactions clean (no native menu)
            e.preventDefault();
        });

        canvas.addEventListener('mousedown', (e) => {
            if (e.button !== 0) return; // left button only
            exerciseEditorIsDragging = true;
            exerciseEditorDragStartX = e.clientX;
            exerciseEditorDragStartY = e.clientY;
            exerciseEditorDragStartPanX = exerciseEditorPanX;
            exerciseEditorDragStartPanY = exerciseEditorPanY;
        });

        window.addEventListener('mousemove', (e) => {
            if (!exerciseEditorIsDragging) return;
            const dx = e.clientX - exerciseEditorDragStartX;
            const dy = e.clientY - exerciseEditorDragStartY;
            exerciseEditorPanX = exerciseEditorDragStartPanX + dx;
            exerciseEditorPanY = exerciseEditorDragStartPanY + dy;
            drawExerciseEditorCanvas();
        });

        window.addEventListener('mouseup', () => {
            exerciseEditorIsDragging = false;
        });

        canvas.addEventListener('mouseleave', () => {
            exerciseEditorIsDragging = false;
        });

        canvas.addEventListener('wheel', (e) => {
            if (!exerciseEditorCanvas) return;
            e.preventDefault();

            const rect = exerciseEditorCanvas.getBoundingClientRect();
            const mx = e.clientX - rect.left;
            const my = e.clientY - rect.top;

            const oldZoom = exerciseEditorZoom;
            const originX = exerciseEditorCanvas.width / 2 + exerciseEditorPanX;
            const originY = exerciseEditorCanvas.height / 2 + exerciseEditorPanY;

            // World coords under mouse (relative lon/lat)
            const relLon = (mx - originX) / oldZoom;
            const relLat = (originY - my) / oldZoom;

            // Smooth zoom
            const factor = Math.pow(1.0015, -e.deltaY);
            const newZoom = Math.max(0.05, Math.min(20000, oldZoom * factor));
            exerciseEditorZoom = newZoom;

            // Adjust pan so the same world point stays under cursor
            const newOriginX = mx - relLon * newZoom;
            const newOriginY = my + relLat * newZoom;
            exerciseEditorPanX = newOriginX - exerciseEditorCanvas.width / 2;
            exerciseEditorPanY = newOriginY - exerciseEditorCanvas.height / 2;

            drawExerciseEditorCanvas();
        }, { passive: false });
    }
}

function autoFitExerciseEditorZoom() {
    if (!exerciseEditorCanvas || !exerciseEditorCtx || !currentEditingSector) return;
    const wpts = (currentEditingSector.waypoints || []).filter(wp => wp && isFinite(wp.latitude) && isFinite(wp.longitude));
    if (!wpts.length) {
        exerciseEditorZoom = 1.0;
        exerciseEditorPanX = 0;
        exerciseEditorPanY = 0;
        return;
    }
    const centre = wpts.find(wp => isCenterWaypointName(wp?.name));
    let minRelLat = Infinity, maxRelLat = -Infinity;
    let minRelLon = Infinity, maxRelLon = -Infinity;
    wpts.forEach(wp => {
        const relLat = centre ? (wp.latitude - centre.latitude) : wp.latitude;
        const relLon = centre ? (wp.longitude - centre.longitude) : wp.longitude;
        minRelLat = Math.min(minRelLat, relLat);
        maxRelLat = Math.max(maxRelLat, relLat);
        minRelLon = Math.min(minRelLon, relLon);
        maxRelLon = Math.max(maxRelLon, relLon);
    });
    const padding = 40;
    const latRange = Math.max(maxRelLat - minRelLat, 0.01);
    const lonRange = Math.max(maxRelLon - minRelLon, 0.01);
    const zoomX = (exerciseEditorCanvas.width - padding * 2) / lonRange;
    const zoomY = (exerciseEditorCanvas.height - padding * 2) / latRange;
    exerciseEditorZoom = Math.max(0.1, Math.min(10000, Math.min(zoomX, zoomY)));
    // center at center waypoint/origin
    exerciseEditorPanX = 0;
    exerciseEditorPanY = 0;
}

function drawExerciseEditorCanvas() {
    if (!exerciseEditorCtx || !exerciseEditorCanvas) return;
    const ctx = exerciseEditorCtx;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, exerciseEditorCanvas.width, exerciseEditorCanvas.height);
    if (!currentEditingSector) return;

    const waypoints = currentEditingSector.waypoints || [];
    const routes = currentEditingSector.routes || [];
    const boundaries = getBoundariesFromSectorForSimulation(currentEditingSector);
    const centre = waypoints.find(wp => isCenterWaypointName(wp?.name));

    const originX = exerciseEditorCanvas.width / 2 + exerciseEditorPanX;
    const originY = exerciseEditorCanvas.height / 2 + exerciseEditorPanY;

    // Boundaries
    ctx.strokeStyle = '#0000ff';
    ctx.lineWidth = 2;
    (boundaries || []).forEach(b => {
        const pts = (b?.points || []).filter(p => p && isFinite(p.latitude) && isFinite(p.longitude));
        if (pts.length < 2) return;
        ctx.beginPath();
        let started = false;
        pts.forEach(p => {
            const relLon = centre ? (p.longitude - centre.longitude) : p.longitude;
            const relLat = centre ? (p.latitude - centre.latitude) : p.latitude;
            const x = originX + relLon * exerciseEditorZoom;
            const y = originY - relLat * exerciseEditorZoom;
            if (!isFinite(x) || !isFinite(y)) return;
            if (!started) { ctx.moveTo(x, y); started = true; }
            else ctx.lineTo(x, y);
        });
        if (started) {
            // close
            const p0 = pts[0];
            const relLon0 = centre ? (p0.longitude - centre.longitude) : p0.longitude;
            const relLat0 = centre ? (p0.latitude - centre.latitude) : p0.latitude;
            ctx.lineTo(originX + relLon0 * exerciseEditorZoom, originY - relLat0 * exerciseEditorZoom);
            ctx.stroke();
        }
    });

    // Routes
    ctx.strokeStyle = '#000000';
    ctx.lineWidth = 2;
    (routes || []).forEach(r => {
        const ids = r?.waypointIds || [];
        if (ids.length < 2) return;
        const pts = ids.map(id => waypoints.find(w => w && w.id === id)).filter(w => w && isFinite(w.latitude) && isFinite(w.longitude));
        if (pts.length < 2) return;
        ctx.beginPath();
        let started = false;
        pts.forEach(p => {
            const relLon = centre ? (p.longitude - centre.longitude) : p.longitude;
            const relLat = centre ? (p.latitude - centre.latitude) : p.latitude;
            const x = originX + relLon * exerciseEditorZoom;
            const y = originY - relLat * exerciseEditorZoom;
            if (!isFinite(x) || !isFinite(y)) return;
            if (!started) { ctx.moveTo(x, y); started = true; }
            else ctx.lineTo(x, y);
        });
        if (started) ctx.stroke();
    });

    // Waypoints
    waypoints.forEach(wp => {
        if (!wp || !isFinite(wp.latitude) || !isFinite(wp.longitude)) return;
        const relLon = centre ? (wp.longitude - centre.longitude) : wp.longitude;
        const relLat = centre ? (wp.latitude - centre.latitude) : wp.latitude;
        const x = originX + relLon * exerciseEditorZoom;
        const y = originY - relLat * exerciseEditorZoom;
        if (!isFinite(x) || !isFinite(y)) return;
        ctx.fillStyle = '#000000';
        ctx.strokeStyle = '#000000';
        ctx.lineWidth = isCenterWaypointName(wp.name) ? 3 : 1;
        ctx.beginPath();
        ctx.moveTo(x, y - 8);
        ctx.lineTo(x - 6, y + 6);
        ctx.lineTo(x + 6, y + 6);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        if (wp.name) {
            ctx.font = '12px Arial';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'top';
            ctx.fillText(wp.name, x, y + 10);
        }
    });
}

// Populate sector select dropdown
function populateSectorSelect() {
    const select = document.getElementById('exerciseSectorSelect');
    const sectors = getSectors();
    
    // Clear existing options except the first one
    select.innerHTML = '<option value="">-- Select a Sector --</option>';
    
    if (sectors.length === 0) {
        select.innerHTML += '<option value="" disabled>No sectors available. Create a sector first.</option>';
        return;
    }
    
    sectors.forEach(sector => {
        const option = document.createElement('option');
        option.value = sector.id;
        option.textContent = sector.name;
        select.appendChild(option);
    });
}

// Populate sector select for edit
function populateSectorSelectForEdit() {
    const select = document.getElementById('sectorSelectForEdit');
    const sectors = getSectors();
    
    select.innerHTML = '<option value="">-- Select Sector to Edit --</option>';
    
    if (sectors.length === 0) {
        select.innerHTML += '<option value="" disabled>No sectors available. Create a sector first.</option>';
        return;
    }
    
    sectors.forEach(sector => {
        const option = document.createElement('option');
        option.value = sector.id;
        option.textContent = sector.name;
        select.appendChild(option);
    });
}

// Canvas and visualization variables
let canvas, ctx;
let simulationCanvas, simulationCtx; // Separate canvas for simulation
let currentSectorId = null;
/** JSON snapshot for Edit Airspace dirty detection (set after load / successful save). */
let editSectorBaselineJson = null;
let currentSectorVerticalLimits = null; // { topFl:number, bottomFl:number, transitionFl:number } | null
let currentSectorAirports = []; // [{id, icao, phraseology, elevationFt, arpCoord, arpLat, arpLon, runways:[...]}]
let expandedSectorAirportIds = new Set();
let pendingRunwayAirportId = null;
let pendingApproachAirportId = null;
let pendingApproachRunwayId = null;
let pendingApproachEditId = null; // approach id when editing (null = add)
let waypoints = [];
let routes = [];
let boundaries = []; // derived from atcSectors[].boundary for map drawing
let atcSectors = []; // { id, name, boundary: { id, points[] }, verticalLimits: { topFl, bottomFl, transitionFl } }
let gridSpacing = 50;
let originX = 0;
let originY = 0;
/** Map: right-click → Add Waypoint → move cursor (hint) → left-click opens form with coords. */
let sectorMapWaypointPlacementActive = false;
/** Map: right-click → Delete Waypoint → hover highlights → left-click confirms in modal. */
let sectorMapWaypointDeleteActive = false;
let sectorMapDeleteHoverWaypointId = null;
let sectorMapDeleteHoverRaf = null;
let pendingDeleteWaypointId = null;
/** Map: right-click → Edit Waypoint → hover highlights (orange) → left-click opens edit modal. */
let sectorMapWaypointEditActive = false;
let sectorMapEditHoverWaypointId = null;
let sectorMapEditHoverRaf = null;
/** Edit Airspace: middle-click drag distance tool (isolated from simulation `measurements`). */
let sectorMapIsMeasuring = false;
let sectorMapMeasureMiddleDown = false;
let sectorMapMeasureStartLatLon = null;
let sectorMapMeasureCurrentPx = null;
let sectorMapMeasurements = [];
let sectorMapMeasurementTextBounds = [];
let sectorMapMeasurementColorCounter = 0;
let sectorMapActiveMeasurementColor = null;
let centreWaypoint = null; // CENTER/CENTRE waypoint coordinates
let zoomLevel = 1.0;
let panX = 0;
let panY = 0;
let showGrid = true; // Grid visibility toggle
let simulationZoomLevel = 1.0;
let simulationPanX = 0;
let simulationPanY = 0;
let simulationAspectRatio = null; // Store the geographic aspect ratio

// Simulation clock + pause state
let simulationIsPaused = false;
let simulationClockTimerId = null;
let simulationSimTimeMs = 0;
let simulationLastRealTickMs = 0;
let simulationRate = 1; // 1,2,4,8,16 or -2,-4,-8,-16
let simulationLastDrawnSecond = null;
/** Joiners: authoritative host session clock (ms), monotonic — updated only from accepted host state. */
let joinerHostDisplaySimTimeMs = null;
/** Joiners: last applied host `simulationSimTimeMs` (reject out-of-order / stale GET responses). */
let joinerLastAppliedHostSimTimeMs = null;
// STCA state computed in same tick as aircraft position update, so projections stay in sync with display
let stcaStateCache = { simSec: null, conflictIds: new Set(), firstBreachPairs: [] };

// Simulation operation mode (runtime only; resets each simulation start)
const SIM_OPERATION_MODES = [
    {
        id: 'DL',
        label: 'DL mode',
        description: 'In DL (Data link) mode all commands entered in the label of the aircraft are transmitted directly to aircraft and executed'
    },
    {
        id: 'DL_PLN',
        label: 'DL + PLN',
        description: 'In DL + PLN (Data Link + Planner), another ATCO can join the training session as planner that can assist the Executive controller'
    },
    {
        id: 'EXE_PP',
        label: 'EXE + PP',
        description: 'In EXE + PP (Executive + Pseudo-Pilot) another person plays the role of the pilot and has to input the comands given by the Executive ATCO before the aircraft takes any action'
    },
    {
        id: 'EXE_PLN_PP',
        label: 'EXE + PLN with PP',
        description: 'In EXE+PLN with PP, another person plays the role of the Planner and another the role of the Pseudo-Pilot'
    },
    {
        id: 'EXE_AI_PP',
        label: 'EXE + AI PP',
        description: 'In EXE + AI PP the Executive Controller sends commands using voice and the Artificial Inteligence Pseudo-Pilot takes action and reply using Text-to-Speech'
    },
    {
        id: 'EXE_PLN_AI_PP',
        label: 'EXE + PLN + AI PP',
        description: 'In EXE + PLN +AI PP the Executive Controller sends commands using voice and the Artificial Inteligence Pseudo-Pilot takes action and reply using Text-to-Speech, while assisted by another person in the role of the Planner'
    }
];
/** Hosted (multiplayer) sessions are always DL; host has full control. Single-user demo: DL only (other modes shown disabled). */
/** Host PUT /state and joiner GET poll interval (ms). Keep ≥250–500 on small hosts (Railway): 50ms overloads CPU/SQLite with large JSON. */
const MULTIPLAYER_STATE_SYNC_INTERVAL_MS = 500;
const HOST_SESSION_ALLOWED_MODE_IDS = ['DL'];
let simulationOperationModeId = 'DL';
let simulationSessionId = null;       // set when hosting; used to push state and delete on stop
let simulationJoinedSessionId = null; // set when joined; used to poll state
let simulationIsMonitorOnly = false;  // true when user joined a DL session (read-only)

/** True when this browser is hosting the live session (not joiner, not single-user with no session id). */
function isSimulationMultiplayerHost() {
    return !!simulationSessionId;
}

/** EXE joiner while a PP is active (heartbeating) on the same ATC sector: ALV/speed/heading/DCT affect display/trajectory only, not aircraft physics. */
function isSimulationExeWithPpAircraftRestrictions() {
    return !!simulationJoinedSessionId
        && String(simulationJoinRole || '').toUpperCase() === 'EXE'
        && !!simulationJoinPpPresentOnMySector;
}

/**
 * EXE joiner: host pushes full state every poll; without this, label + trajectory edits disappear immediately.
 * We re-apply a per-aircraft patch of user-intent fields after each sync (not host physics: Mode-C, position, etc.).
 */
let joinerExeAircraftPatches = null;
/** OBS (non-editor): ATM vertical-only POST queue (no joinerExeAircraftPatches lateral cache). */
let _joinerAtmVerticalOnlyPending = null;
let _joinerAtmVerticalOnlyTimer = null;

function isJoinerExeClient() {
    return !!simulationJoinedSessionId && String(simulationJoinRole || '').toUpperCase() === 'EXE';
}

function isJoinerPpClient() {
    return !!simulationJoinedSessionId && String(simulationJoinRole || '').toUpperCase() === 'PP';
}

/** DL roles that share ATM_Trajectory (display). FMS remains host + PP only. */
const JOIN_ATM_TRAJECTORY_DISPLAY_ROLES = new Set(['EXE', 'PLN', 'INSTR', 'EVAL', 'OBS']);
const JOIN_ATM_TRAJECTORY_EDITOR_ROLES = new Set(['EXE', 'PLN', 'INSTR', 'EVAL']);

/** Session ATM bucket + explicit POSTs own handoff / ASM; host FMS route sync must not push these (stale TOU/TIN overwrites joiner nulls). */
const ATM_FLIGHT_METADATA_KEYS = ['transferFromAtcSectorId', 'transferToSectorNameNorm', 'transferReceiverAssumed', 'exeFlightStatus', 'exeFlightStatusAtcSectorId'];
const ATM_TRANSFER_METADATA_KEYS = ['transferFromAtcSectorId', 'transferToSectorNameNorm', 'transferReceiverAssumed'];
const ATM_FLIGHT_METADATA_PATCH_KEYS = new Set(ATM_FLIGHT_METADATA_KEYS);

/** Route / FMS lateral geometry only — not flight-status or transfer metadata (those merge separately). */
const ATM_PATCH_LATERAL_GEOMETRY_KEYS = new Set([
    'points', '_headingNavStatesEntries', 'approachActive',
    'routeProgressIdx', 'routeCompleted', 'navMode',
    'headingNavLat', 'headingNavLon', 'headingNavLastUpdateSimSec',
    'headingTurnTargetDeg', 'headingTurnStartSimSec', 'headingTurnRateDps', 'currentHeadingDeg',
    'selectedHeadingDeg', 'directToWpIdx', 'directToWpName', 'silentDirectToWpIdx', 'silentDirectToTurnWpIdx',
    'destRunwayId', 'destRunwayEnd', 'destRunwayEndName',
    'selectedApproachId', 'selectedApproachName'
]);

function isJoinerAtmDisplayClient() {
    if (!simulationJoinedSessionId || isJoinerPpClient()) return false;
    return JOIN_ATM_TRAJECTORY_DISPLAY_ROLES.has(String(simulationJoinRole || '').toUpperCase());
}

function isJoinerAtmTrajectoryEditor() {
    if (!simulationJoinedSessionId || isJoinerPpClient()) return false;
    return JOIN_ATM_TRAJECTORY_EDITOR_ROLES.has(String(simulationJoinRole || '').toUpperCase());
}

let _atmTrajectoryPostTimer = null;
/** EXE: metadata-only ATM updates (XLV, ASSUME) queue POST per aircraft id — never broadcast full joinerExeAircraftPatches. */
let _joinerAtmMetadataPostPendingIds = null;
let _joinerAtmMetadataPostTimer = null;
/** TIN→ASM on receiving sector: ignore stale GET atmTrajectory until server bucket matches (avoids TIN flash + XLV clobber from metadata POST). */
let _joinerAtmReceiverAssumeStickyByAid = {};
/** After sender TOU rollback: prefer joinerExe over stale bucket until GET reflects cleared transfer; cleared on new transfer or when server patch has no outbound handoff. */
let _joinerAtmTouRollbackPendingByAid = {};
/** Outbound transfer POST not yet in session bucket: do not copy transfer fields from ac→joinerExe during sync (stale ac would wipe joinerExe TOU before applyJoinerExePatchesAfterStateSync). Cleared when bucket patch p shows active transfer. */
let _joinerAtmOutboundTransferPostPendingByAid = {};
/** EXE: only these aircraft ids are POSTed on the next trajectory batch (DCT/route edits must not re-push stale patches for other aircraft). */
let _joinerAtmTrajectoryPostPendingIds = null;

function schedulePostAtmTrajectoryPatches(aid) {
    if (!isJoinerAtmTrajectoryEditor() || !simulationJoinedSessionId) return;
    if (aid == null || aid === '') return;
    if (!_joinerAtmTrajectoryPostPendingIds) _joinerAtmTrajectoryPostPendingIds = new Set();
    _joinerAtmTrajectoryPostPendingIds.add(String(aid));
    if (_atmTrajectoryPostTimer) clearTimeout(_atmTrajectoryPostTimer);
    _atmTrajectoryPostTimer = setTimeout(() => {
        _atmTrajectoryPostTimer = null;
        const ids = _joinerAtmTrajectoryPostPendingIds ? [..._joinerAtmTrajectoryPostPendingIds] : [];
        _joinerAtmTrajectoryPostPendingIds = null;
        if (!joinerExeAircraftPatches || !ids.length) return;
        const patches = {};
        for (const sid of ids) {
            const p = joinerExeAircraftPatches[sid];
            if (p && typeof p === 'object') {
                try {
                    patches[sid] = JSON.parse(JSON.stringify(p));
                } catch (e) {}
            }
        }
        if (!Object.keys(patches).length) return;
        fetch('/api/sessions/' + encodeURIComponent(simulationJoinedSessionId) + '/atm-trajectory', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                clientId: getOrCreateJoinClientId(),
                role: String(simulationJoinRole || '').toUpperCase(),
                patches
            })
        }).catch(() => {});
    }, 450);
}

function flushJoinerAtmMetadataPatchesOnly() {
    _joinerAtmMetadataPostTimer = null;
    if (!_joinerAtmMetadataPostPendingIds || !simulationJoinedSessionId || !joinerExeAircraftPatches) return;
    const ids = [..._joinerAtmMetadataPostPendingIds];
    _joinerAtmMetadataPostPendingIds = null;
    const patches = {};
    for (const id of ids) {
        const p = joinerExeAircraftPatches[id];
        if (p && typeof p === 'object') {
            try {
                patches[id] = JSON.parse(JSON.stringify(p));
            } catch (e) {}
        }
    }
    if (!Object.keys(patches).length) return;
    fetch('/api/sessions/' + encodeURIComponent(simulationJoinedSessionId) + '/atm-trajectory', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            clientId: getOrCreateJoinClientId(),
            role: String(simulationJoinRole || '').toUpperCase(),
            patches
        })
    }).catch(() => {});
}

function queueJoinerAtmMetadataPatchPostForAircraftId(aidStr) {
    if (!isJoinerAtmTrajectoryEditor() || !simulationJoinedSessionId) return;
    if (!_joinerAtmMetadataPostPendingIds) _joinerAtmMetadataPostPendingIds = new Set();
    _joinerAtmMetadataPostPendingIds.add(String(aidStr));
    if (_joinerAtmMetadataPostTimer) clearTimeout(_joinerAtmMetadataPostTimer);
    _joinerAtmMetadataPostTimer = setTimeout(flushJoinerAtmMetadataPatchesOnly, 450);
}

function flushJoinerAtmVerticalOnlyPatch() {
    _joinerAtmVerticalOnlyTimer = null;
    if (!_joinerAtmVerticalOnlyPending || !simulationJoinedSessionId) return;
    const patches = _joinerAtmVerticalOnlyPending;
    _joinerAtmVerticalOnlyPending = null;
    fetch('/api/sessions/' + encodeURIComponent(simulationJoinedSessionId) + '/atm-trajectory', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            clientId: getOrCreateJoinClientId(),
            role: String(simulationJoinRole || '').toUpperCase(),
            patches
        })
    }).catch(() => {});
}

/**
 * Joiner EXE/PLN/INSTR/EVAL/OBS: POST ATM metadata / vertical fields without replacing route geometry (`points`, FMS nav, etc.).
 * Server merges shallowly. EXE posts only this aircraft’s patch (not all of joinerExeAircraftPatches). Used for XLV, ASSUME (ASM), etc.
 */
function postJoinerAtmTrajectoryVerticalFields(ac, fields) {
    if (!isJoinerAtmDisplayClient() || isJoinerPpClient() || !simulationJoinedSessionId || !ac || ac.id == null) return;
    if (!fields || typeof fields !== 'object') return;
    const id = String(ac.id);
    if (isJoinerAtmTrajectoryEditor()) {
        if (!joinerExeAircraftPatches) joinerExeAircraftPatches = {};
        const merged = { ...(joinerExeAircraftPatches[id] || {}), ...fields };
        ATM_PATCH_LATERAL_GEOMETRY_KEYS.forEach((k) => { delete merged[k]; });
        // Do not carry stale exitLevelFl when this POST is not an explicit XLV edit (ASSUME/transfer/etc. would re-send rlv and overwrite the bucket).
        if (!Object.prototype.hasOwnProperty.call(fields, 'exitLevelFl')) delete merged.exitLevelFl;
        joinerExeAircraftPatches[id] = merged;
        clearAtmSectorSequenceCachesForAircraft(ac);
        queueJoinerAtmMetadataPatchPostForAircraftId(id);
    } else {
        _joinerAtmVerticalOnlyPending = _joinerAtmVerticalOnlyPending || {};
        const merged = { ...(_joinerAtmVerticalOnlyPending[id] || {}), ...fields };
        if (!Object.prototype.hasOwnProperty.call(fields, 'exitLevelFl')) delete merged.exitLevelFl;
        _joinerAtmVerticalOnlyPending[id] = merged;
        if (_joinerAtmVerticalOnlyTimer) clearTimeout(_joinerAtmVerticalOnlyTimer);
        _joinerAtmVerticalOnlyTimer = setTimeout(flushJoinerAtmVerticalOnlyPatch, 450);
    }
}

/**
 * Serialize ATM-relevant fields from a live aircraft (host FMS or joiner). Used for joiner POST and host→server ATM sync.
 * @param opts.skipVerticalForPp When true, omit keys in JOINER_SYNC_VERTICAL_KEYS (EXE+PP same sector).
 * @param opts.skipExitLevelFl When true, omit exitLevelFl (host sync must not push XLV — host never merges ATM bucket into ac,
 *   so ac.exitLevelFl would stay spawn rlv and overwrite deliberate joiner XLV on the server).
 * @param opts.skipPointsForHostSync When true, omit points (host FMS must not overwrite session ATM on each position sync;
 *   canonical lateral is state.atmTrajectory.patches[].points after bootstrap; joiners sync ac.points from GET).
 * @param opts.skipAtmFlightMetadataKeys When true, omit transfer + exeFlightStatus keys (host route sync; use false for explicit rollback/ASM push).
 */
function buildAtmTrajectoryPatchObjectFromAircraft(ac, opts) {
    const o = opts && typeof opts === 'object' ? opts : {};
    const skipVerticalForPp = !!o.skipVerticalForPp;
    const skipExitLevelFl = !!o.skipExitLevelFl;
    const skipPointsForHostSync = !!o.skipPointsForHostSync;
    const skipAtmFlightMetadataKeys = !!o.skipAtmFlightMetadataKeys;
    if (!ac || ac.id == null) return null;
    const p = {};
    const copyIfDefined = (k) => {
        if (skipVerticalForPp && JOINER_SYNC_VERTICAL_KEYS.has(k)) return;
        if (skipExitLevelFl && k === 'exitLevelFl') return;
        if (skipAtmFlightMetadataKeys && ATM_FLIGHT_METADATA_PATCH_KEYS.has(k)) return;
        const v = ac[k];
        if (v !== undefined) p[k] = v;
    };
    [
        'assignedFl', 'alv', 'pel',
        'selectedHeadingDeg', 'directToWpIdx', 'directToWpName',
        'silentDirectToWpIdx', 'silentDirectToTurnWpIdx',
        'routeProgressIdx', 'routeCompleted', 'navMode',
        'headingNavLat', 'headingNavLon', 'headingNavLastUpdateSimSec',
        'headingTurnTargetDeg', 'headingTurnStartSimSec', 'headingTurnRateDps', 'currentHeadingDeg',
        'speedSelectedType', 'speedSelectedValue', 'speedReadoutMode', 'speedReadoutManualBand',
        'speedChangeStartSimSec', 'speedChangeDurationSec', 'speedStartKtas', 'speedTargetKtas',
        'exitLevelFl',
        'pendingModeSTargetFl', 'pendingModeSAtSimSec',
        'destRunwayId', 'destRunwayEnd', 'destRunwayEndName',
        'selectedApproachId', 'selectedApproachName',
        'exeFlightStatus', 'exeFlightStatusAtcSectorId',
        'transferFromAtcSectorId', 'transferToSectorNameNorm', 'transferReceiverAssumed'
    ].forEach(copyIfDefined);
    if (Array.isArray(ac.points) && !skipPointsForHostSync) {
        try { p.points = JSON.parse(JSON.stringify(ac.points)); } catch (e) {}
    }
    if (ac.headingNavStatesByUpdateSec instanceof Map && ac.headingNavStatesByUpdateSec.size) {
        p._headingNavStatesEntries = Array.from(ac.headingNavStatesByUpdateSec.entries()).map(([kk, vv]) => [
            kk,
            vv && typeof vv === 'object' ? { lat: vv.lat, lon: vv.lon, hdg: vv.hdg } : vv
        ]);
    }
    if (ac.approachActive && typeof ac.approachActive === 'object') {
        try { p.approachActive = JSON.parse(JSON.stringify(ac.approachActive)); } catch (e2) {}
    }
    if (!skipVerticalForPp && ac.lastSpeedChange && typeof ac.lastSpeedChange === 'object') {
        try { p.lastSpeedChange = JSON.parse(JSON.stringify(ac.lastSpeedChange)); } catch (e3) {}
    }
    return p;
}

/** Host: push FMS-aligned ATM patch (same shape as joiner EXE patches) after waypoint progression / PP lateral. Debounced per aircraft. */
let _hostAtmSyncTimersByAid = {};
function scheduleHostAtmTrajectorySyncToServer(ac) {
    if (!isSimulationMultiplayerHost() || simulationJoinedSessionId || !ac || ac.id == null) return;
    const aid = String(ac.id);
    if (_hostAtmSyncTimersByAid[aid]) clearTimeout(_hostAtmSyncTimersByAid[aid]);
    _hostAtmSyncTimersByAid[aid] = setTimeout(() => {
        _hostAtmSyncTimersByAid[aid] = null;
        hostPushAtmTrajectoryPatchFromHostNow(ac);
    }, 200);
}

function hostPushAtmTrajectoryPatchFromHostNow(ac, opts) {
    if (!simulationSessionId || simulationJoinedSessionId || !ac || ac.id == null) return;
    const o = opts && typeof opts === 'object' ? opts : {};
    /** Default true: do not push handoff/ASM keys from host FMS (joiner ATM bucket + explicit rollback control those). */
    const skipMeta = o.skipAtmFlightMetadataKeys !== false;
    const patch = buildAtmTrajectoryPatchObjectFromAircraft(ac, {
        skipVerticalForPp: false,
        skipExitLevelFl: true,
        skipPointsForHostSync: true,
        skipAtmFlightMetadataKeys: skipMeta
    });
    if (!patch || typeof patch !== 'object') return;
    const id = String(ac.id);
    fetch('/api/sessions/' + encodeURIComponent(simulationSessionId) + '/atm-trajectory', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            clientId: 'host',
            role: 'HOST',
            patches: { [id]: patch }
        })
    }).catch(() => {});
}

function atmTrajectoryPatchSignature(p) {
    if (!p || typeof p !== 'object') return '';
    try {
        return JSON.stringify(p);
    } catch (e) {
        return '';
    }
}

/** Sector sequence + CIN cache keys depend on ATM_Trajectory; clear when ATM patch content changes (local or from server). */
function clearAtmSectorSequenceCachesForAircraft(ac) {
    if (!ac) return;
    try {
        ac._cinFtCacheKey = null;
        ac._cinFtResult = null;
        if ('_advancedLabelSectorSequence' in ac) delete ac._advancedLabelSectorSequence;
        if ('_atmTrajDrawCache' in ac) delete ac._atmTrajDrawCache;
    } catch (e) {}
}

/** EXE editor: keep joinerExeAircraftPatches flight/transfer fields aligned with ac so the next applyJoinerExePatchesAfterStateSync does not restore stale TOU/TIN. */
function syncJoinerExeAircraftPatchesFlightMetadataFromAircraft(ac) {
    if (!isJoinerAtmTrajectoryEditor() || !joinerExeAircraftPatches || !ac || ac.id == null) return;
    const aidStr = String(ac.id);
    const jp = joinerExeAircraftPatches[aidStr];
    if (!jp || typeof jp !== 'object') return;
    const outboundPending = !!_joinerAtmOutboundTransferPostPendingByAid[aidStr];
    let next = null;
    for (const k of ATM_FLIGHT_METADATA_KEYS) {
        if (ATM_TRANSFER_METADATA_KEYS.includes(k) && outboundPending && aircraftTransferInProgress(jp) && !aircraftTransferInProgress(ac)) {
            continue;
        }
        if (Object.prototype.hasOwnProperty.call(ac, k) && jp[k] !== ac[k]) {
            if (!next) next = { ...jp };
            next[k] = ac[k];
        }
    }
    if (next) joinerExeAircraftPatches[aidStr] = next;
}

/** Transfer + flight-status metadata in ATM bucket (GET fans out to every EXE/PLN/INSTR/EVAL/OBS on the session). */
function applyAtmFlightMetadataFromPatchToAircraft(ac, p) {
    if (!ac || !p || typeof p !== 'object') return;
    /** EXE/PLN/INSTR/EVAL: joinerExeAircraftPatches is applied after merge (applyJoinerExePatchesAfterStateSync) and
     * would otherwise stomp server-derived transfer/ASM metadata (e.g. transferReceiverAssumed stays false → TOU never clears). */
    const syncJoinerExeFlightMetaFromAc = () => syncJoinerExeAircraftPatchesFlightMetadataFromAircraft(ac);
    for (const k of ATM_FLIGHT_METADATA_KEYS) {
        if (Object.prototype.hasOwnProperty.call(p, k)) {
            ac[k] = p[k];
        }
    }
    const aidForRollback = String(ac.id);
    if (!aircraftTransferInProgress(p)) {
        delete _joinerAtmTouRollbackPendingByAid[aidForRollback];
    }
    if (aircraftTransferInProgress(p)) {
        delete _joinerAtmOutboundTransferPostPendingByAid[aidForRollback];
    }
    /** Server bucket may lag one GET behind a local TOU-rollback POST; next merge would apply stale TOU to ac and sync would copy it into joinerExe. Prefer joinerExe only while _joinerAtmTouRollbackPendingByAid is set (cleared on new transfer). */
    if (_joinerAtmTouRollbackPendingByAid[aidForRollback] && isJoinerAtmTrajectoryEditor() && joinerExeAircraftPatches) {
        const jp = joinerExeAircraftPatches[aidForRollback];
        if (jp && typeof jp === 'object' && aircraftTransferInProgress(p) && !aircraftTransferInProgress(jp)) {
            for (const k of ATM_FLIGHT_METADATA_KEYS) {
                if (Object.prototype.hasOwnProperty.call(jp, k)) {
                    ac[k] = jp[k];
                    if (ac._atmTrajectoryPatch && typeof ac._atmTrajectoryPatch === 'object') {
                        ac._atmTrajectoryPatch[k] = jp[k];
                    }
                }
            }
            try {
                if (ac._atmTrajectoryPatch && typeof ac._atmTrajectoryPatch === 'object') {
                    ac._atmTrajectoryPatchSig = atmTrajectoryPatchSignature(ac._atmTrajectoryPatch);
                }
            } catch (eSig) {}
        }
    }
    if (Object.prototype.hasOwnProperty.call(p, 'exitLevelFl') && p.exitLevelFl != null) {
        const xlvN = parseInt(p.exitLevelFl, 10);
        if (Number.isFinite(xlvN)) ac.exitLevelFl = xlvN;
    }
    const aid = String(ac.id);
    const sticky = _joinerAtmReceiverAssumeStickyByAid[aid];
    if (!sticky || sticky.exeFlightStatusAtcSectorId == null) {
        syncJoinerExeFlightMetaFromAc();
        return;
    }
    if (!aircraftTransferInProgress(ac)) {
        delete _joinerAtmReceiverAssumeStickyByAid[aid];
        syncJoinerExeFlightMetaFromAc();
        return;
    }
    const serverAsmOk = p.exeFlightStatus === 'ASM' &&
        String(p.exeFlightStatusAtcSectorId) === String(sticky.exeFlightStatusAtcSectorId) &&
        p.transferReceiverAssumed === true;
    if (serverAsmOk) {
        delete _joinerAtmReceiverAssumeStickyByAid[aid];
        syncJoinerExeFlightMetaFromAc();
        return;
    }
    ac.transferReceiverAssumed = true;
    ac.exeFlightStatus = 'ASM';
    ac.exeFlightStatusAtcSectorId = sticky.exeFlightStatusAtcSectorId;
    const patch = ac._atmTrajectoryPatch;
    if (patch && typeof patch === 'object') {
        patch.transferReceiverAssumed = true;
        patch.exeFlightStatus = 'ASM';
        patch.exeFlightStatusAtcSectorId = sticky.exeFlightStatusAtcSectorId;
    }
    syncJoinerExeFlightMetaFromAc();
}

function mergeAtmTrajectoryFromSessionState(state) {
    if (!isJoinerAtmDisplayClient() || !state || !state.atmTrajectory || !state.atmTrajectory.patches) return;
    try {
        simulationSessionAtmMasterClientId = state.atmTrajectory.masterClientId != null
            ? String(state.atmTrajectory.masterClientId)
            : null;
    } catch (e) {
        simulationSessionAtmMasterClientId = null;
    }
    const patches = state.atmTrajectory.patches;
    const list = window.simulationData?.aircraft;
    if (!Array.isArray(list)) return;
    for (const ac of list) {
        if (!ac || ac.id == null) continue;
        const key = String(ac.id);
        const p = patches[key] ?? patches[ac.id];
        const prevSig = ac._atmTrajectoryPatchSig ?? '';
        let nextSig = '';
        if (p && typeof p === 'object') {
            try {
                // Full server patch including points — canonical ATM lateral for all DL sectors (EXE/PLN/INSTR/EVAL/OBS).
                ac._atmTrajectoryPatch = JSON.parse(JSON.stringify(p));
                nextSig = atmTrajectoryPatchSignature(ac._atmTrajectoryPatch);
                applyAtmFlightMetadataFromPatchToAircraft(ac, p);
            } catch (e) {
                delete ac._atmTrajectoryPatch;
            }
        } else {
            delete ac._atmTrajectoryPatch;
        }
        ac._atmTrajectoryPatchSig = nextSig;
        if (prevSig !== nextSig) clearAtmSectorSequenceCachesForAircraft(ac);
    }
}

/**
 * After mergeAtmTrajectoryFromSessionState: apply server bucket points to ac.points so every sector/browser matches.
 * Skips aircraft with a pending trajectory POST (local edit not yet on server).
 */
function syncCanonicalAtmPointsFromServerPatches(state) {
    if (!isJoinerAtmDisplayClient() || !state || !state.atmTrajectory || !state.atmTrajectory.patches) return;
    const patches = state.atmTrajectory.patches;
    const list = window.simulationData?.aircraft;
    if (!Array.isArray(list)) return;
    for (const ac of list) {
        if (!ac || ac.id == null) continue;
        const key = String(ac.id);
        const p = patches[key] ?? patches[ac.id];
        if (!p || !Array.isArray(p.points) || p.points.length < 1) continue;
        if (_joinerAtmTrajectoryPostPendingIds && _joinerAtmTrajectoryPostPendingIds.has(key)) continue;
        try {
            const ptsClone = JSON.parse(JSON.stringify(p.points));
            ac.points = ptsClone;
            ac._trackCache = null;
            ac.routeNavTravelCacheN = null;
            if (ac.routeNavTraveledNmByUpdateSec instanceof Map) ac.routeNavTraveledNmByUpdateSec.clear();
            if (isJoinerAtmTrajectoryEditor()) {
                if (!joinerExeAircraftPatches) joinerExeAircraftPatches = {};
                joinerExeAircraftPatches[key] = { ...(joinerExeAircraftPatches[key] || {}), points: JSON.parse(JSON.stringify(ptsClone)) };
            }
            ac._atmLateralLocked = true;
        } catch (e) {}
    }
}

/**
 * Host session replace overwrites ac.points with host FMS; re-apply ATM line when lateral is locked.
 */
function restoreJoinerLockedAtmPointsAfterHostStateReplace(state) {
    if (!isJoinerAtmDisplayClient() || !state?.atmTrajectory?.patches) return;
    const patches = state.atmTrajectory.patches;
    const list = window.simulationData?.aircraft;
    if (!Array.isArray(list)) return;
    for (const ac of list) {
        if (!ac || ac.id == null || !ac._atmLateralLocked) continue;
        const key = String(ac.id);
        const p = patches[key] ?? patches[ac.id];
        if (p && Array.isArray(p.points) && p.points.length) continue;
        try {
            const patchPts = ac._atmTrajectoryPatch && ac._atmTrajectoryPatch.points;
            if (Array.isArray(patchPts) && patchPts.length) {
                ac.points = JSON.parse(JSON.stringify(patchPts));
                ac._trackCache = null;
                ac.routeNavTravelCacheN = null;
                if (ac.routeNavTraveledNmByUpdateSec instanceof Map) ac.routeNavTraveledNmByUpdateSec.clear();
                continue;
            }
            if (isJoinerAtmTrajectoryEditor() && joinerExeAircraftPatches) {
                const lp = joinerExeAircraftPatches[key];
                if (lp && Array.isArray(lp.points) && lp.points.length) {
                    ac.points = JSON.parse(JSON.stringify(lp.points));
                    ac._trackCache = null;
                    ac.routeNavTravelCacheN = null;
                    if (ac.routeNavTraveledNmByUpdateSec instanceof Map) ac.routeNavTraveledNmByUpdateSec.clear();
                }
            }
        } catch (e) {}
    }
}

/** Joiner DL: route segment index from host lat/lon projected onto displayed trajectory (not host FMS routeProgressIdx). */
function recomputeJoinerRouteProgressIdxFromAtm(ac) {
    if (!isJoinerAtmDisplayClient() || !ac) return;
    const seq = getAircraftForAtmTrajectorySequence(ac);
    const pts = seq && seq.points;
    if (!Array.isArray(pts) || pts.length < 2) return;
    const lat = (ac._displayLat != null && isFinite(ac._displayLat)) ? ac._displayLat : ac._joinerHeldDisplayLat;
    const lon = (ac._displayLon != null && isFinite(ac._displayLon)) ? ac._displayLon : ac._joinerHeldDisplayLon;
    if (!isFinite(lat) || !isFinite(lon)) return;
    const tNm = computeTraveledNmAlongRouteToClosestPoint(pts, lat, lon);
    if (!isFinite(tNm)) return;
    const tmp = { points: pts, _trackCache: null };
    buildTrackCacheForAircraftPointsIfNeeded(tmp);
    const cache = tmp._trackCache;
    if (!cache || !Array.isArray(cache.cumNm) || !Array.isArray(cache.legsNm) || !cache.legsNm.length) return;
    const total = cache.totalNm;
    if (!isFinite(total) || total <= 0) return;
    let segIdx = 0;
    for (let i = 0; i < cache.legsNm.length; i++) {
        const s0 = cache.cumNm[i];
        const s1 = cache.cumNm[i + 1];
        if (tNm >= s0 && tNm <= s1) {
            segIdx = i;
            break;
        }
    }
    ac.routeProgressIdx = Math.max(0, Math.min(pts.length - 2, segIdx));
}

/** ATM display geometry (non-FMS) for sector sequence and trajectory overlay on DL clients. */
function getAircraftForAtmTrajectorySequence(ac) {
    if (!isJoinerAtmDisplayClient() || !ac) return ac;
    const p = ac._atmTrajectoryPatch;
    if (!p || typeof p !== 'object') return ac;
    let pts = null;
    if (Array.isArray(p.points) && p.points.length) {
        pts = p.points;
    } else if (isJoinerAtmTrajectoryEditor() && joinerExeAircraftPatches) {
        const lp = joinerExeAircraftPatches[String(ac.id)];
        if (lp && Array.isArray(lp.points) && lp.points.length) pts = lp.points;
    }
    if (!pts || !pts.length) pts = ac.points;
    if (!Array.isArray(pts) || pts.length < 1) return ac;
    return { ...ac, ...p, points: pts };
}

/** DCT left-click list + right-click path mode: same trajectory as ATM overlay on joiner EXE/PLN/INSTR/EVAL/OBS. */
function getAircraftForDctTrajectoryUi(ac) {
    return getAircraftForAtmTrajectorySequence(ac);
}

/**
 * DL joiners: "next" reporting fix from current ATM polyline + host aircraft position (not host FMS / _displayNext).
 */
function computeJoinerAtmNextFromDisplayPosition(ac, lat, lon) {
    if (!isJoinerAtmDisplayClient() || !ac || !isFinite(lat) || !isFinite(lon)) return null;
    const seq = getAircraftForAtmTrajectorySequence(ac);
    const pts = seq && seq.points;
    if (!Array.isArray(pts) || pts.length < 2) return null;
    const along = computeTraveledNmAlongRouteToClosestPoint(pts, lat, lon);
    const tmp = { points: pts, _trackCache: null };
    buildTrackCacheForAircraftPointsIfNeeded(tmp);
    const cache = tmp._trackCache;
    if (!cache || !isFinite(cache.totalNm) || cache.totalNm <= 0 || !Array.isArray(cache.legsNm) || !Array.isArray(cache.cumNm)) return null;
    let segIdx = 0;
    for (let i = 0; i < cache.legsNm.length; i++) {
        const s0 = cache.cumNm[i];
        const s1 = cache.cumNm[i + 1];
        if (along >= s0 && along <= s1) {
            segIdx = i;
            break;
        }
    }
    const nextIdx = segIdx + 1;
    if (nextIdx >= pts.length) return null;
    const p1 = pts[nextIdx];
    if (!p1 || !isFinite(p1.lat) || !isFinite(p1.lon)) return null;
    return { lat: p1.lat, lon: p1.lon, name: (p1.name || '').toString() };
}

/**
 * EXE/PLN/INSTR/EVAL/OBS joiners: next fix + along-track NM from the displayed trajectory only (same polyline as
 * middle-click overlay). Uses host lat/lon only for where the aircraft is; ignores HOST/PP _displayNext / _displayTraveledNm.
 */
function computeJoinerDisplayTrajectoryPositionReport(ac, lat, lon) {
    if (!isJoinerAtmDisplayClient() || !ac || !isFinite(lat) || !isFinite(lon)) {
        return { next: null, traveledNm: 0 };
    }
    const seq = getAircraftForAtmTrajectorySequence(ac);
    const pts = seq && seq.points;
    if (!Array.isArray(pts) || pts.length < 2) {
        return { next: null, traveledNm: 0 };
    }
    const tNm = computeTraveledNmAlongRouteToClosestPoint(pts, lat, lon);
    const next = computeJoinerAtmNextFromDisplayPosition(ac, lat, lon);
    return { next: next || null, traveledNm: isFinite(tNm) ? Math.max(0, tNm) : 0 };
}

/** Wall-clock delay after EXE ALV picker input before comparing ALV to Mode-S FL (debug log + label flash). */
const EXE_ALV_MODES_CHECK_DELAY_MS = 7000;
/** Wall-clock delay after continuous ALV≠Mode-S before EXE starts flashing ALV red. */
const EXE_ALV_MODES_DISCREPANCY_FLASH_DELAY_MS = 8000;
/** EXE: ALV flash must live outside aircraft objects — session GET replaces aircraft with new clones every poll. */
const exeAlvModeSMismatchFlashById = new Map();
/** EXE: when continuous discrepancy started (ms since epoch), per aircraft id — reset when values match. */
const exeAlvDiscrepancyFirstSeenMsById = new Map();
/** EXE: keys `${aircraftId}:${radarBoundarySec}` — logged one discrepancy line per radar boundary (after flash delay). */
const exeAlvMismatchRadarLogKeys = new Set();

function clearExeAlvModeSVerifyTimer(ac) {
    if (!ac) return;
    if (ac._exeAlvVerifyTimeoutId != null) {
        clearTimeout(ac._exeAlvVerifyTimeoutId);
        ac._exeAlvVerifyTimeoutId = null;
    }
}

function clearAllExeAlvModeSVerifyTimersFromList(list) {
    if (!Array.isArray(list)) return;
    list.forEach((a) => {
        if (!a) return;
        const sid = String(a.id);
        clearExeAlvModeSVerifyTimer(a);
        exeAlvModeSMismatchFlashById.delete(sid);
        exeAlvDiscrepancyFirstSeenMsById.delete(sid);
    });
}

/**
 * EXE only: 7s after local ALV selection, log ALV vs modeSFl (incl. pending Mode-S). ALV flash uses syncExeAlvModeSMismatchFlashForExe each draw.
 */
function scheduleExeAlvModeSVerifyAfterInput(ac) {
    if (!isJoinerExeClient() || !ac || ac.id == null) return;
    clearExeAlvModeSVerifyTimer(ac);
    const sid0 = String(ac.id);
    exeAlvModeSMismatchFlashById.delete(sid0);
    exeAlvDiscrepancyFirstSeenMsById.delete(sid0);
    const aid = ac.id;
    ac._exeAlvVerifyTimeoutId = setTimeout(() => {
        ac._exeAlvVerifyTimeoutId = null;
        const live = (window.simulationData?.aircraft || []).find((x) => x && x.id === aid);
        if (!live || !isJoinerExeClient()) return;
        const alvNum = parseInt(live.assignedFl ?? live.alv, 10);
        const msNum = parseInt(live.modeSFl, 10);
        const alvOk = Number.isFinite(alvNum);
        const msOk = Number.isFinite(msNum);
        const match = alvOk && msOk && alvNum === msNum;
        const pend = live.pendingModeSTargetFl;
        const msg = `EXE ALV/Mode-S check (7s after ALV input): ALV(assignedFl|alv)=${alvOk ? alvNum : '?'}` +
            ` modeSFl=${msOk ? msNum : '?'}` +
            ` pendingModeSTargetFl=${pend != null && pend !== '' ? pend : '—'}` +
            ` | MATCH=${match ? 'YES' : 'NO'}`;
        try {
            pushSimulationDebugLog('LOG', live, msg);
        } catch (e) {}
        // Flash is updated every canvas pass + each radar boundary in syncExeAlvModeSMismatchFlashForExe (not here).
        try {
            if (document.getElementById('simulationModal')?.classList.contains('active')) drawSimulationCanvas();
        } catch (e2) {}
    }, EXE_ALV_MODES_CHECK_DELAY_MS);
}

function alvModesMismatchFlashActive(ac) {
    if (!isJoinerExeClient() || !ac || ac.id == null) return false;
    return exeAlvModeSMismatchFlashById.get(String(ac.id)) === true;
}

/**
 * EXE: every label draw, compare ALV to modeSFl. After ALV≠Mode-S continuously for EXE_ALV_MODES_DISCREPANCY_FLASH_DELAY_MS,
 * flash red; reset timer if values match or either is invalid. Radar debug log runs once per boundary only after that delay.
 */
function syncExeAlvModeSMismatchFlashForExe(ac, simSec, radarSec) {
    if (!ac || ac.id == null) return;
    if (!isJoinerExeClient()) return;
    const sid = String(ac.id);

    const alvNum = parseInt(ac.assignedFl ?? ac.alv, 10);
    const msNum = parseInt(ac.modeSFl, 10);
    const alvOk = Number.isFinite(alvNum);
    const msOk = Number.isFinite(msNum);

    if (!alvOk || !msOk) {
        exeAlvModeSMismatchFlashById.delete(sid);
        exeAlvDiscrepancyFirstSeenMsById.delete(sid);
        return;
    }

    if (alvNum !== msNum) {
        const now = Date.now();
        let t0 = exeAlvDiscrepancyFirstSeenMsById.get(sid);
        if (t0 == null) {
            t0 = now;
            exeAlvDiscrepancyFirstSeenMsById.set(sid, t0);
        }
        const elapsed = now - t0;
        if (elapsed >= EXE_ALV_MODES_DISCREPANCY_FLASH_DELAY_MS) {
            exeAlvModeSMismatchFlashById.set(sid, true);
            const spawn = parseInt(ac.spawnTimeSec, 10) || 0;
            const interval = Math.max(1, parseInt(radarSec, 10) || 1);
            if (Number.isFinite(simSec) && simSec >= spawn) {
                const boundary = spawn + Math.floor((simSec - spawn) / interval) * interval;
                const key = `${sid}:${boundary}`;
                if (!exeAlvMismatchRadarLogKeys.has(key)) {
                    exeAlvMismatchRadarLogKeys.add(key);
                    try {
                        pushSimulationDebugLog(
                            'LOG',
                            ac,
                            `EXE ALV/Mode-S radar: discrepancy ALV=${alvNum} modeSFl=${msNum}`
                        );
                    } catch (eLog) {}
                    if (exeAlvMismatchRadarLogKeys.size > 800) exeAlvMismatchRadarLogKeys.clear();
                }
            }
        } else {
            exeAlvModeSMismatchFlashById.delete(sid);
        }
    } else {
        exeAlvModeSMismatchFlashById.delete(sid);
        exeAlvDiscrepancyFirstSeenMsById.delete(sid);
        for (const k of [...exeAlvMismatchRadarLogKeys]) {
            if (k.startsWith(`${sid}:`)) exeAlvMismatchRadarLogKeys.delete(k);
        }
    }
}

/** PP no longer uses pp-vertical (empty payload). Speed/ALV go via pp-lateral to host. */
const PP_VERTICAL_PROPAGATION_KEYS = [];

/** Host vertical truth on GET merge (EXE+PP: do not re-apply stale EXE patch for these). Not included: speed *selection* (EXE-only) or assignedFl/alv/pel. */
const JOINER_SYNC_VERTICAL_KEYS = new Set([
    'lastSpeedChange',
    'modeSFl', 'pendingModeSTargetFl', 'pendingModeSAtSimSec',
    'modeCFeet', 'publishedModeCFeet', 'rocFpm', 'rocTargetFpm', 'rocRampStartSimSec', 'rocRampDurationSec', 'publishedRocFpm',
    'modeSTasKt', 'publishedModeSTasKt', 'publishedLabelGsKt'
]);

/**
 * Joiners read altitude/speed/ROC from polled session state only (host is master).
 */
function shouldSkipJoinerVerticalSpeedIntegration() {
    if (!simulationJoinedSessionId) return false;
    return true;
}

/** PP: host is master for trajectory + Mode-C + Gxxx; merge full aircraft from GET, keep label offsets + local speed readout (IAS/MACH/SELECTED) only. */
function applySessionStateForPpJoiner(state) {
    if (state.simulationIsPaused != null) simulationIsPaused = state.simulationIsPaused;
    if (state.simulationOperationModeId) simulationOperationModeId = state.simulationOperationModeId;
    syncJoinerClockFromHostState(state);
    const inc = state.simulationData;
    const prev = window.simulationData;
    if (!inc || !prev || !Array.isArray(prev.aircraft)) return;
    ['waypoints', 'routes', 'boundaries', 'sector', 'exercise', 'flights'].forEach((k) => {
        if (inc[k] !== undefined) prev[k] = inc[k];
    });
    const incList = Array.isArray(inc.aircraft) ? inc.aircraft : [];
    const labelOffsetsById = new Map();
    /** PP-only: IAS/MACH/SELECTED readout toggle is local; host state would reset it every poll. */
    const ppSpeedReadoutPrefsById = new Map();
    prev.aircraft.forEach((ac) => {
        if (!ac || ac.id == null) return;
        labelOffsetsById.set(ac.id, {
            labelOffsetX: ac.labelOffsetX,
            labelOffsetY: ac.labelOffsetY
        });
        ppSpeedReadoutPrefsById.set(ac.id, {
            speedReadoutMode: ac.speedReadoutMode,
            speedReadoutManualBand: ac.speedReadoutManualBand
        });
    });
    const nextAircraft = [];
    incList.forEach((inAc) => {
        if (!inAc || inAc.id == null) return;
        let clone;
        try {
            clone = JSON.parse(JSON.stringify(inAc));
        } catch (e) {
            return;
        }
        const lo = labelOffsetsById.get(inAc.id);
        if (lo) {
            if (Number.isFinite(lo.labelOffsetX)) clone.labelOffsetX = lo.labelOffsetX;
            if (Number.isFinite(lo.labelOffsetY)) clone.labelOffsetY = lo.labelOffsetY;
        }
        const rp = ppSpeedReadoutPrefsById.get(inAc.id);
        if (rp) {
            const m = rp.speedReadoutMode;
            if (m != null && String(m).trim() !== '') clone.speedReadoutMode = m;
            if (rp.speedReadoutManualBand != null && rp.speedReadoutManualBand !== '') {
                clone.speedReadoutManualBand = rp.speedReadoutManualBand;
            }
        }
        nextAircraft.push(clone);
    });
    preserveJoinerHeldDisplayAcrossAircraftReplace(prev.aircraft, nextAircraft);
    prev.aircraft = nextAircraft;
}

function buildPpVerticalPushPayload() {
    // Speed/ALV use pp-lateral to host; pp-vertical merge is disabled server-side.
    return { aircraft: {} };
}

function startJoinPpVerticalPush() {
    if (simulationJoinPpVerticalPushIntervalId) {
        clearInterval(simulationJoinPpVerticalPushIntervalId);
        simulationJoinPpVerticalPushIntervalId = null;
    }
    if (!isJoinerPpClient() || !simulationJoinedSessionId || !simulationJoinClientId) return;
    const sid = simulationJoinedSessionId;
    const cid = simulationJoinClientId;
    const tick = () => {
        if (!simulationJoinedSessionId || simulationJoinedSessionId !== sid) return;
        if (!isJoinerPpClient()) return;
        const { aircraft } = buildPpVerticalPushPayload();
        if (!aircraft || !Object.keys(aircraft).length) return;
        fetch('/api/sessions/' + encodeURIComponent(sid) + '/pp-vertical', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ clientId: cid, aircraft })
        }).catch(() => {});
    };
    tick();
    simulationJoinPpVerticalPushIntervalId = setInterval(tick, 450);
}

let simulationHostPpLateralPollIntervalId = null;
let hostPpLateralPollInFlight = false;
let hostLastAppliedPpLateralSeqById = {};
let ppJoinerLateralCmdSeqById = {};

function ppJoinerPostLateralCommand(aircraftId, cmd) {
    if (!isJoinerPpClient() || !simulationJoinedSessionId || !simulationJoinClientId || aircraftId == null || !cmd) return;
    const sid = String(aircraftId);
    ppJoinerLateralCmdSeqById[sid] = (ppJoinerLateralCmdSeqById[sid] || 0) + 1;
    const cmdSeq = ppJoinerLateralCmdSeqById[sid];
    fetch('/api/sessions/' + encodeURIComponent(simulationJoinedSessionId) + '/pp-lateral', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ clientId: simulationJoinClientId, aircraft: { [sid]: { cmdSeq, cmd } } })
    }).catch(() => {});
}

/** Host runs DL heading command (used for PP → host HDG). */
function applySimulationDlHeadingCommandFromDeg(ac, headingDeg, opts = {}) {
    if (!ac || simulationOperationModeId !== 'DL') return;
    const immediate = !!opts.immediate;
    const suppressTts = !!opts.suppressTts;
    const h = Math.round(Number(headingDeg));
    if (!Number.isFinite(h)) return;
    ac.selectedHeadingDeg = h;
    ac.directToWpIdx = null;
    ac.directToWpName = null;
    ac.selectedApproachId = null;
    ac.selectedApproachName = null;
    ac.approachActive = null;

    const simTimeSec = getEffectiveSimulationSimTimeMs() / 1000;
    const delaySec = immediate ? 0 : (5 + Math.random() * 5);
    ac.headingTurnTargetDeg = heading0to359(ac.selectedHeadingDeg);
    ac.headingTurnStartSimSec = simTimeSec + delaySec;
    ac.headingTurnRateDps = pickTurnRateDpsForAircraft(ac);

    try {
        const simSec = getSimulationClockSeconds();
        const radarSecRaw = simulationSettings?.radarUpdateSeconds ?? SIM_SETTINGS_DEFAULTS.radarUpdateSeconds;
        const radarSec = Math.max(1, parseInt(radarSecRaw, 10) || SIM_SETTINGS_DEFAULTS.radarUpdateSeconds);
        const stNow = getAircraftPositionAtRadarUpdate(ac, simSec, radarSec);
        const spawn = parseInt(ac.spawnTimeSec, 10) || 0;
        const elapsedSinceSpawn = Math.max(0, simSec - spawn);
        const elapsedAtLastUpdate = Math.floor(elapsedSinceSpawn / radarSec) * radarSec;
        const lastUpdateSimSec = spawn + elapsedAtLastUpdate;
        const baseLat = (stNow && isFinite(stNow.lat)) ? stNow.lat : (isFinite(ac.headingNavLat) ? ac.headingNavLat : null);
        const baseLon = (stNow && isFinite(stNow.lon)) ? stNow.lon : (isFinite(ac.headingNavLon) ? ac.headingNavLon : null);
        const baseUpdateSec = (stNow && stNow.lastUpdateSimSec != null) ? stNow.lastUpdateSimSec : lastUpdateSimSec;

        if (baseLat != null && baseLon != null) {
            ac.navMode = 'heading';
            ac.headingNavLat = baseLat;
            ac.headingNavLon = baseLon;
            ac.headingNavLastUpdateSimSec = baseUpdateSec;
            if (!(ac.headingNavStatesByUpdateSec instanceof Map)) ac.headingNavStatesByUpdateSec = new Map();
            for (const k of ac.headingNavStatesByUpdateSec.keys()) {
                if (k > baseUpdateSec) ac.headingNavStatesByUpdateSec.delete(k);
            }
            let hdgSeed = null;
            try {
                if (ac.publishedHeadingDeg != null && isFinite(ac.publishedHeadingDeg)) hdgSeed = heading0to359(Number(ac.publishedHeadingDeg));
                else if (ac.currentHeadingDeg != null && isFinite(ac.currentHeadingDeg)) hdgSeed = heading0to359(Number(ac.currentHeadingDeg));
                else if (stNow?.next && isFinite(stNow.lat) && isFinite(stNow.lon) && isFinite(stNow.next.lat) && isFinite(stNow.next.lon)) {
                    hdgSeed = heading0to359(calculateBearingDegrees(stNow.lat, stNow.lon, stNow.next.lat, stNow.next.lon));
                }
            } catch (eH0) {}
            if (hdgSeed == null || !isFinite(hdgSeed)) hdgSeed = 0;
            ac.headingNavStatesByUpdateSec.set(baseUpdateSec, { lat: baseLat, lon: baseLon, hdg: hdgSeed });

            if (ac.currentHeadingDeg == null || !isFinite(ac.currentHeadingDeg)) {
                if (ac.publishedHeadingDeg != null && isFinite(ac.publishedHeadingDeg)) {
                    ac.currentHeadingDeg = heading0to359(ac.publishedHeadingDeg);
                } else if (stNow?.next && isFinite(stNow.lat) && isFinite(stNow.lon) && isFinite(stNow.next.lat) && isFinite(stNow.next.lon)) {
                    ac.currentHeadingDeg = heading0to359(calculateBearingDegrees(stNow.lat, stNow.lon, stNow.next.lat, stNow.next.lon));
                } else {
                    ac.currentHeadingDeg = heading0to359(ac.selectedHeadingDeg);
                }
            }
        }
    } catch (e) {}

    if (!suppressTts) {
        try {
            const targetHdg = heading0to359(ac.selectedHeadingDeg);
            let curHdg = null;
            if (ac.publishedHeadingDeg != null && isFinite(ac.publishedHeadingDeg)) curHdg = Number(ac.publishedHeadingDeg);
            else if (ac.currentHeadingDeg != null && isFinite(ac.currentHeadingDeg)) curHdg = Number(ac.currentHeadingDeg);
            const side = (curHdg != null) ? getSimulationTurnSide(curHdg, targetHdg) : null;
            const hdgDigits = formatHeadingFrom0to359(targetHdg).split('').join(' ');
            const msg = side ? `turning ${side} heading ${hdgDigits}` : `heading ${hdgDigits}`;
            queueSimulationAircraftTtsReply(ac, 'HDG', msg);
        } catch (e) {}
    }
    try {
        const hdgTxt = formatHeadingFrom0to359(heading0to359(ac.selectedHeadingDeg));
        pushSimulationDebugLog('CMD', ac, `HDG ${hdgTxt} (PP→host replay=${!!suppressTts})`);
    } catch (e) {}
    captureJoinerExePatchFromAircraft(ac);
}

/** Host applies PP ALV selection (Mode-S delay + ROC reset same as local ALV picker). */
function applyHostAlvLevelCommandFromPp(ac, targetFl, opts = {}) {
    if (!ac || simulationOperationModeId !== 'DL') return;
    const suppressTts = !!opts.suppressTts;
    const next = Math.max(0, Math.min(500, Math.trunc(Number(targetFl))));
    if (!Number.isFinite(next) || next % 10 !== 0) return;
    ac.assignedFl = next;
    ac.rocFpm = 0;
    ac.rocTargetFpm = 0;
    ac.rocRampStartSimSec = null;
    ac.rocRampDurationSec = null;
    const simTimeSec = getEffectiveSimulationSimTimeMs() / 1000;
    ac.pendingModeSTargetFl = next;
    ac.pendingModeSAtSimSec = simTimeSec + (3 + Math.random() * 2);
    if (!suppressTts) {
        try {
            const mcFeetNow = Number(ac?.publishedModeCFeet ?? ac?.modeCFeet);
            const flNow = isFinite(mcFeetNow) ? Math.round(mcFeetNow / 100) : next;
            const flTxt = String(Math.max(0, Math.min(999, Math.trunc(next)))).padStart(3, '0');
            const flSpoken = flTxt.split('').join(' ');
            const msg = (Number.isFinite(flNow) && next < flNow)
                ? `Descending to Flight Level ${flSpoken}`
                : `Climbing to Flight Level ${flSpoken}`;
            queueSimulationAircraftTtsReply(ac, 'ALV', msg);
        } catch (e) {}
    }
    try {
        pushSimulationDebugLog('CMD', ac, `ALV PP→host FL${String(next).padStart(3, '0')}`);
    } catch (e) {}
}

/**
 * Apply IAS/MACH speed selection (same as speed picker). Used by host, PP (optimistic), and host PP replay.
 */
function applySimulationSpeedSelectionToAircraft(ac, speedType, rawValue, opts = {}) {
    if (!ac || simulationOperationModeId !== 'DL') return;
    try { ac.departureProfileActive = false; } catch (e) {}
    const playTts = opts.playTts !== false;
    const st = String(speedType || '').toUpperCase();
    if (st !== 'IAS' && st !== 'MACH') return;

    const mcFeetPub = Number(ac.publishedModeCFeet ?? ac.modeCFeet ?? ((parseInt(ac.assignedFl ?? ac.alv ?? 0, 10) || 0) * 100));
    const flPub = isFinite(mcFeetPub) ? Math.round(mcFeetPub / 100) : parseInt(ac.assignedFl ?? ac.alv ?? 0, 10);
    const altFeetSpeed = isFinite(mcFeetPub) ? mcFeetPub : (flPub * 100);
    const ktasNow = (ac.modeSTasKt != null && isFinite(ac.modeSTasKt)) ? Number(ac.modeSTasKt) : null;
    const iasNow = (ktasNow != null) ? kiasFromKtas(ktasNow, altFeetSpeed) : null;
    const machNow = (ktasNow != null) ? machFromKtas(ktasNow, altFeetSpeed) : null;

    const simTimeSec = getEffectiveSimulationSimTimeMs() / 1000;
    let targetKtas;
    let nextVal;
    if (st === 'MACH') {
        nextVal = Number(Number(rawValue).toFixed(2));
        if (!isFinite(nextVal)) return;
        targetKtas = knotsFromMach(nextVal, altFeetSpeed);
    } else {
        nextVal = parseInt(rawValue, 10);
        if (!Number.isFinite(nextVal)) return;
        targetKtas = ktasFromKias(nextVal, altFeetSpeed);
    }
    if (!isFinite(targetKtas)) return;

    if (playTts) {
        try {
            if (st === 'MACH') {
                const cur = (machNow != null && isFinite(machNow)) ? Number(machNow.toFixed(2)) : 0.80;
                const curMach = (machNow != null && isFinite(machNow)) ? Number(machNow.toFixed(2)) : cur;
                const dir = (nextVal > curMach) ? 'Increasing' : (nextVal < curMach) ? 'Reducing' : 'Maintaining';
                const spoken = getSimulationSpokenMach(nextVal);
                const msg = (dir === 'Maintaining') ? `${dir} ${spoken}` : `${dir} to ${spoken}`;
                queueSimulationAircraftTtsReply(ac, 'SPD', msg);
            } else {
                const cur = (iasNow != null && isFinite(iasNow)) ? Math.round(Number(iasNow) / 10) * 10 : 280;
                const curIas = (iasNow != null && isFinite(iasNow)) ? Math.round(Number(iasNow) / 10) * 10 : cur;
                const dir = (nextVal > curIas) ? 'Increasing' : (nextVal < curIas) ? 'Reducing' : 'Maintaining';
                const spoken = getSimulationSpokenKnots(nextVal);
                const msg = (dir === 'Maintaining') ? `${dir} ${spoken}` : `${dir} to ${spoken}`;
                queueSimulationAircraftTtsReply(ac, 'SPD', msg);
            }
        } catch (e) {}
    }

    const start = (ac.modeSTasKt != null && isFinite(ac.modeSTasKt)) ? Number(ac.modeSTasKt) : targetKtas;
    const delta = Math.abs(targetKtas - start);

    ac.speedSelectedType = st;
    ac.speedSelectedValue = nextVal;
    ac.speedReadoutMode = 'SELECTED';
    if (delta < 0.25) {
        ac.modeSTasKt = targetKtas;
        ac.speedChangeStartSimSec = null;
        ac.speedChangeDurationSec = null;
        ac.speedStartKtas = null;
        ac.speedTargetKtas = null;
    } else {
        const dur = Math.max(10, Math.min(30, 10 + 20 * Math.min(1, delta / 100)));
        ac.speedChangeStartSimSec = simTimeSec;
        ac.speedChangeDurationSec = dur;
        ac.speedStartKtas = start;
        ac.speedTargetKtas = targetKtas;
    }

    const mcFeet = Number(ac?.publishedModeCFeet ?? ac?.modeCFeet ?? altFeetSpeed);
    const fl = isFinite(mcFeet) ? Math.round(mcFeet / 100) : parseInt(ac?.assignedFl ?? ac?.alv ?? 0, 10);
    const band = (Number.isFinite(fl) && fl > 315) ? 'HIGH' : 'LOW';
    ac.speedReadoutManualBand = band;

    captureJoinerExePatchFromAircraft(ac);
}

function applyHostPpLateralSnapshotToLocalSim(data) {
    if (!simulationSessionId || !window.simulationData || !Array.isArray(window.simulationData.aircraft) || !data) return;
    const map = data.aircraft;
    if (!map || typeof map !== 'object') return;
    for (const [idStr, entry] of Object.entries(map)) {
        if (!entry || typeof entry !== 'object') continue;
        const seq = Number(entry.cmdSeq);
        if (!Number.isFinite(seq)) continue;
        const last = Number(hostLastAppliedPpLateralSeqById[idStr]) || 0;
        if (seq <= last) continue;
        const ac = window.simulationData.aircraft.find(a => a && String(a.id) === idStr);
        if (!ac) continue;
        const cmd = entry.cmd;
        if (!cmd || !cmd.type) continue;
        const t = String(cmd.type).toUpperCase();
        try {
            if (t === 'DCT') {
                const wpIdx = parseInt(cmd.wpIdx, 10);
                if (!Number.isFinite(wpIdx)) continue;
                issueSimulationDirectTo(ac, wpIdx, { immediate: cmd.immediate !== false, suppressTts: true });
            } else if (t === 'HDG') {
                const hd = parseInt(cmd.headingDeg, 10);
                if (!Number.isFinite(hd)) continue;
                applySimulationDlHeadingCommandFromDeg(ac, hd, { immediate: cmd.immediate !== false, suppressTts: true });
            } else if (t === 'DCT_PATH') {
                const pts = cmd.pathPoints;
                const rj = parseInt(cmd.rejoinPointIdx, 10);
                if (!Array.isArray(pts) || !Number.isFinite(rj)) continue;
                applyDctPathToAircraft(ac, pts, rj);
            } else if (t === 'APPLY_PATH') {
                const pts = cmd.pathPoints;
                if (!Array.isArray(pts) || !pts.length) continue;
                applyPathToAircraft(ac, pts);
            } else if (t === 'ALV') {
                const tf = parseInt(cmd.targetFl, 10);
                if (!Number.isFinite(tf)) continue;
                applyHostAlvLevelCommandFromPp(ac, tf, { suppressTts: true });
            } else if (t === 'SPD') {
                const st = String(cmd.speedType || '').toUpperCase();
                const v = cmd.value;
                if ((st !== 'IAS' && st !== 'MACH') || v === undefined || v === null) continue;
                applySimulationSpeedSelectionToAircraft(ac, st, v, { playTts: false });
            }
        } catch (e) {}
        hostLastAppliedPpLateralSeqById[idStr] = seq;
        try {
            scheduleHostAtmTrajectorySyncToServer(ac);
        } catch (e2) {}
    }
}

function hostPollPpLateralOnce() {
    if (!simulationSessionId || hostPpLateralPollInFlight) return;
    const sid = simulationSessionId;
    hostPpLateralPollInFlight = true;
    fetch('/api/sessions/' + encodeURIComponent(sid) + '/pp-lateral')
        .then(r => (r.ok ? r.json() : null))
        .then(data => {
            hostPpLateralPollInFlight = false;
            if (!data || !data.ok || !data.aircraft) return;
            applyHostPpLateralSnapshotToLocalSim(data);
        })
        .catch(() => { hostPpLateralPollInFlight = false; });
}

function startHostPpLateralPoll() {
    if (simulationHostPpLateralPollIntervalId) {
        clearInterval(simulationHostPpLateralPollIntervalId);
        simulationHostPpLateralPollIntervalId = null;
    }
    if (!simulationSessionId) return;
    const sid = simulationSessionId;
    hostPollPpLateralOnce();
    simulationHostPpLateralPollIntervalId = setInterval(() => {
        if (simulationSessionId !== sid) return;
        hostPollPpLateralOnce();
    }, 320);
}

function stopHostPpLateralPoll() {
    if (simulationHostPpLateralPollIntervalId) {
        clearInterval(simulationHostPpLateralPollIntervalId);
        simulationHostPpLateralPollIntervalId = null;
    }
    hostPpLateralPollInFlight = false;
    hostLastAppliedPpLateralSeqById = {};
}

function clearJoinerExeAircraftPatches() {
    joinerExeAircraftPatches = null;
    _joinerAtmTrajectoryPostPendingIds = null;
    _joinerAtmVerticalOnlyPending = null;
    if (_joinerAtmVerticalOnlyTimer) {
        clearTimeout(_joinerAtmVerticalOnlyTimer);
        _joinerAtmVerticalOnlyTimer = null;
    }
    _joinerAtmMetadataPostPendingIds = null;
    if (_joinerAtmMetadataPostTimer) {
        clearTimeout(_joinerAtmMetadataPostTimer);
        _joinerAtmMetadataPostTimer = null;
    }
    if (_atmTrajectoryPostTimer) {
        clearTimeout(_atmTrajectoryPostTimer);
        _atmTrajectoryPostTimer = null;
    }
    try {
        _joinerAtmReceiverAssumeStickyByAid = {};
        _joinerAtmTouRollbackPendingByAid = {};
        _joinerAtmOutboundTransferPostPendingByAid = {};
        (window.simulationData?.aircraft || []).forEach((ac) => {
            if (ac && '_atmTrajectoryPatch' in ac) delete ac._atmTrajectoryPatch;
            if (ac && '_atmTrajectoryPatchSig' in ac) delete ac._atmTrajectoryPatchSig;
            if (ac && '_atmLateralLocked' in ac) delete ac._atmLateralLocked;
            clearAtmSectorSequenceCachesForAircraft(ac);
        });
    } catch (e) {}
    try {
        clearAllExeAlvModeSVerifyTimersFromList(window.simulationData?.aircraft);
        exeAlvModeSMismatchFlashById.clear();
        exeAlvDiscrepancyFirstSeenMsById.clear();
        exeAlvMismatchRadarLogKeys.clear();
    } catch (e) {}
}

function captureJoinerExePatchFromAircraft(ac) {
    if (!isJoinerAtmTrajectoryEditor() || !ac || ac.id == null) return;
    if (!joinerExeAircraftPatches) joinerExeAircraftPatches = {};
    const id = String(ac.id);
    const p = buildAtmTrajectoryPatchObjectFromAircraft(ac, { skipVerticalForPp: isSimulationExeWithPpAircraftRestrictions() });
    if (!p || !Object.keys(p).length) return;
    joinerExeAircraftPatches[id] = p;
    if (Array.isArray(p.points) && p.points.length) ac._atmLateralLocked = true;
    clearAtmSectorSequenceCachesForAircraft(ac);
    schedulePostAtmTrajectoryPatches(id);
}

/**
 * EXE joiner: first time we see an aircraft (no patch yet), snapshot host state into joinerExeAircraftPatches
 * so PP-driven host updates do not overwrite label/trajectory until EXE edits (same as after first user input).
 */
function ensureJoinerExeBaselinePatchForEachAircraft() {
    if (!isJoinerAtmTrajectoryEditor() || !window.simulationData || !Array.isArray(window.simulationData.aircraft)) return;
    for (const ac of window.simulationData.aircraft) {
        if (!ac || ac.id == null) continue;
        const id = String(ac.id);
        if (joinerExeAircraftPatches && joinerExeAircraftPatches[id]) continue;
        captureJoinerExePatchFromAircraft(ac);
    }
}

function applyJoinerExePatchesAfterStateSync() {
    if (!isJoinerAtmTrajectoryEditor() || !joinerExeAircraftPatches) return;
    const list = window.simulationData && window.simulationData.aircraft;
    if (!Array.isArray(list)) return;
    for (const ac of list) {
        if (!ac || ac.id == null) continue;
        const p = joinerExeAircraftPatches[String(ac.id)];
        if (!p) continue;
        for (const [k, v] of Object.entries(p)) {
            if (isSimulationExeWithPpAircraftRestrictions() && JOINER_SYNC_VERTICAL_KEYS.has(k)) continue;
            if (k === '_headingNavStatesEntries' && Array.isArray(v)) {
                ac.headingNavStatesByUpdateSec = new Map(
                    v.map(([kk, vv]) => [kk, vv && typeof vv === 'object' ? { ...vv } : vv])
                );
                continue;
            }
            if (k === 'points' && Array.isArray(v)) {
                if (joinerAtmLateralLocked(ac)) continue;
                const patchPts = ac._atmTrajectoryPatch && ac._atmTrajectoryPatch.points;
                if (Array.isArray(patchPts) && patchPts.length > 0) continue;
                try {
                    ac.points = JSON.parse(JSON.stringify(v));
                    ac._trackCache = null;
                    ac.routeNavTravelCacheN = null;
                    if (ac.routeNavTraveledNmByUpdateSec instanceof Map) ac.routeNavTraveledNmByUpdateSec.clear();
                } catch (e) {}
                continue;
            }
            if (ac._atmLateralLocked && k === 'routeProgressIdx') continue;
            ac[k] = v;
        }
    }
}

/** Joiner: exclusive slot lease + map filter (only this boundary polygon shown). */
let simulationJoinClientId = null;
let simulationJoinAtcSectorId = null;
let simulationJoinRole = null;
let simulationJoinBoundaryIdFilter = null;
let simulationJoinPpPresentOnMySector = false;
let simulationJoinExePpPollIntervalId = null;
let simulationJoinPpPresenceHeartbeatIntervalId = null;
let simulationJoinPpVerticalPushIntervalId = null;
/** PP: first GET after join must replace local state; then polls merge vertical only. */
let simulationJoinPpAwaitingFullState = false;
let simulationJoinSlotHeartbeatIntervalId = null;
let joinAssignModalPollIntervalId = null;
let joinAssignSessionLoadTimerId = null;
const JOIN_ASSIGN_EXCLUSIVE_ROLES = ['EXE', 'PLN', 'INSTR', 'EVAL'];
const JOIN_ASSIGN_ALL_ROLES = ['EXE', 'PLN', 'INSTR', 'EVAL', 'OBS', 'PP'];
/** No server slot / claim needed (unlimited); join directly so stale servers can't reject PP with "Invalid role". */
const JOIN_ASSIGN_SKIP_CLAIM_ROLES = ['OBS', 'PP'];
/** DL join roles that may use label pickers / commands (OBS is view-only). */
const JOIN_DL_INTERACTIVE_ROLES = new Set(['EXE', 'PLN', 'INSTR', 'EVAL', 'PP']);
let joinAssignPendingSessionId = null;
let joinAssignOptions = [];
let joinAssignSelectedAtcId = null;
let joinAssignSelectedRole = null;
let joinAssignTakenSlots = [];
let simulationHostStateIntervalId = null;
/** Host PUT /state: one request at a time to avoid piling overlapping fetches when the network is slow (fixes connection exhaustion / Railway overload). */
let hostStatePutInFlight = false;
/** After transport failures, retry PUT with backoff before giving up (graceful teardown). */
let hostReconnectPhase = false;
let hostReconnectTimeoutId = null;
let hostReconnectStartedAtMs = 0;
const HOST_STATE_RECONNECT_INTERVAL_MS = 2500;
const HOST_STATE_MAX_RECONNECT_MS = 45000;
let simulationJoinPollIntervalId = null;
/** First EXE joiner client id for this session (server bucket); ATM GET fans out to all EXE/PLN/INSTR/EVAL/OBS. */
let simulationSessionAtmMasterClientId = null;
let pendingRunExercise = null;        // exercise selected when user clicked RUN Simulation (before run-type modal)
/** Single-user host: 'all' or one ATC sector id (localStorage). Joiners use simulationJoinAtcSectorId instead. */
let simulationHostAtcScope = (() => {
    try {
        const v = localStorage.getItem('simulationHostAtcScope');
        if (v == null || v === '') return 'all';
        return v;
    } catch (e) {
        return 'all';
    }
})();

function getSimulationOperationMode() {
    return SIM_OPERATION_MODES.find(m => m.id === simulationOperationModeId) || SIM_OPERATION_MODES[0];
}

function updateSimulationOperationModeUi() {
    updateSimulationTtsUi();
}

// Render mode options into a container (for run-type Host/Single). allowedModeIds optional: if set, only those modes are listed (e.g. host = DL only).
// options.singleUserDemo: list all modes; only DL is selectable; others are styled disabled with demo tag.
function renderSimulationModeOptionsInContainer(containerId, selectedModeId, onSelect, allowedModeIds = null, options = null) {
    const wrap = document.getElementById(containerId);
    if (!wrap) return;
    wrap.innerHTML = '';
    const opts = options && typeof options === 'object' ? options : {};
    const singleUserDemo = !!opts.singleUserDemo;
    const currentMode = selectedModeId || simulationOperationModeId;
    let modes;
    if (singleUserDemo) {
        modes = SIM_OPERATION_MODES;
    } else if (Array.isArray(allowedModeIds) && allowedModeIds.length) {
        modes = SIM_OPERATION_MODES.filter(m => allowedModeIds.includes(m.id));
    } else {
        modes = SIM_OPERATION_MODES;
    }
    modes.forEach(m => {
        const item = document.createElement('div');
        const isDisabled = singleUserDemo && m.id !== 'DL';
        if (isDisabled) {
            item.className = 'sim-mode-option sim-mode-option-disabled';
            item.dataset.modeId = m.id;
            item.setAttribute('aria-disabled', 'true');
        } else {
            item.className = 'sim-mode-option' + (m.id === currentMode ? ' active' : '');
            item.dataset.modeId = m.id;
        }
        const titleHtml = escapeHtml(m.label) + (isDisabled
            ? ' <span class="sim-mode-option-demo-tag">(NOT AVAILABLE IN DEMO MODE)</span>'
            : '');
        item.innerHTML = `
            <div class="sim-mode-option-title">${titleHtml}</div>
            <div class="sim-mode-option-desc">${escapeHtml(m.description)}</div>
        `;
        if (!isDisabled) {
            item.addEventListener('click', () => {
                if (onSelect) onSelect(m.id);
                wrap.querySelectorAll('.sim-mode-option:not(.sim-mode-option-disabled)').forEach(el => el.classList.remove('active'));
                item.classList.add('active');
            });
        }
        wrap.appendChild(item);
    });
}

function escapeHtml(s) {
    if (s == null) return '';
    const t = String(s);
    return t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function openRunTypeModal() {
    document.getElementById('runTypeStepChoice').style.display = 'block';
    document.getElementById('runTypeStepHost').style.display = 'none';
    document.getElementById('runTypeStepJoin').style.display = 'none';
    document.getElementById('runTypeStepSingle').style.display = 'none';
    document.getElementById('runTypeModalTitle').textContent = 'How do you want to run?';
    document.getElementById('runTypeSessionName').value = '';
    const errEl = document.getElementById('runTypeSessionNameError');
    const okEl = document.getElementById('runTypeSessionNameOk');
    if (errEl) { errEl.style.display = 'none'; errEl.textContent = ''; }
    if (okEl) okEl.style.display = 'none';
    openModal('runTypeModal');
}

function showRunTypeStep(stepId) {
    document.getElementById('runTypeStepChoice').style.display = stepId === 'runTypeStepChoice' ? 'block' : 'none';
    document.getElementById('runTypeStepHost').style.display = stepId === 'runTypeStepHost' ? 'block' : 'none';
    document.getElementById('runTypeStepJoin').style.display = stepId === 'runTypeStepJoin' ? 'block' : 'none';
    document.getElementById('runTypeStepSingle').style.display = stepId === 'runTypeStepSingle' ? 'block' : 'none';
    if (stepId === 'runTypeStepHost') {
        document.getElementById('runTypeModalTitle').textContent = 'Host session';
        runTypeHostSelectedMode = 'DL';
        renderSimulationModeOptionsInContainer(
            'runTypeHostModeOptions',
            'DL',
            (modeId) => { runTypeHostSelectedMode = modeId; },
            HOST_SESSION_ALLOWED_MODE_IDS
        );
    } else if (stepId === 'runTypeStepJoin') {
        document.getElementById('runTypeModalTitle').textContent = 'Join Session';
        runTypeFetchSessions();
    } else if (stepId === 'runTypeStepSingle') {
        document.getElementById('runTypeModalTitle').textContent = 'Single User';
        runTypeSingleSelectedMode = 'DL';
        renderSimulationModeOptionsInContainer(
            'runTypeSingleModeOptions',
            'DL',
            (modeId) => { runTypeSingleSelectedMode = modeId; },
            null,
            { singleUserDemo: true }
        );
    }
}

let runTypeHostSelectedMode = 'DL';
let runTypeSingleSelectedMode = 'DL';
let runTypeJoinSelectedId = null;

function runTypeFetchSessions() {
    const listEl = document.getElementById('runTypeJoinList');
    const emptyEl = document.getElementById('runTypeJoinEmpty');
    const joinBtn = document.getElementById('runTypeJoinJoinBtn');
    if (!listEl) return;
    listEl.innerHTML = '';
    runTypeJoinSelectedId = null;
    if (joinBtn) joinBtn.disabled = true;
    fetch('/api/sessions').then(r => r.json()).then(data => {
        const sessions = data.sessions || [];
        if (sessions.length === 0) {
            if (emptyEl) emptyEl.style.display = 'block';
            return;
        }
        if (emptyEl) emptyEl.style.display = 'none';
        sessions.forEach(s => {
            const item = document.createElement('div');
            item.className = 'run-type-join-item';
            item.dataset.sessionId = s.id;
            item.innerHTML = `<span><strong>${escapeHtml(s.name || 'Unnamed')}</strong> · ${escapeHtml(s.mode || 'DL')} · ${escapeHtml(s.exerciseName || '')} / ${escapeHtml(s.sectorName || '')}</span>`;
            item.addEventListener('click', () => {
                listEl.querySelectorAll('.run-type-join-item').forEach(el => el.classList.remove('selected'));
                item.classList.add('selected');
                runTypeJoinSelectedId = s.id;
                if (joinBtn) joinBtn.disabled = false;
            });
            listEl.appendChild(item);
        });
    }).catch(() => {
        if (emptyEl) { emptyEl.style.display = 'block'; emptyEl.textContent = 'Could not load sessions.'; }
    });
}

function buildSessionState() {
    if (!window.simulationData) return null;
    const simSec = getSimulationClockSeconds();
    const radarSec = Math.max(1, parseInt(simulationSettings?.radarUpdateSeconds, 10) || SIM_SETTINGS_DEFAULTS.radarUpdateSeconds);
    const data = JSON.parse(JSON.stringify(window.simulationData));
    const aircraft = data.aircraft || [];
    aircraft.forEach(ac => {
        if (!ac) return;
        const live = window.simulationData.aircraft.find(a => a && a.id === ac.id);
        const state = getAircraftPositionAtRadarUpdate(live, simSec, radarSec);
        if (state && isFinite(state.lat) && isFinite(state.lon)) {
            ac._displayLat = state.lat;
            ac._displayLon = state.lon;
            ac._displayGs = state.gs;
            ac._displayLastUpdateSimSec = state.lastUpdateSimSec;
            ac._displayNext = state.next ? { lat: state.next.lat, lon: state.next.lon, name: state.next.name || '' } : null;
            if (state.traveledNm != null && isFinite(Number(state.traveledNm))) {
                ac._displayTraveledNm = Number(state.traveledNm);
            }
        }
    });
    return {
        simulationData: data,
        simulationSimTimeMs: simulationSimTimeMs,
        simulationIsPaused: simulationIsPaused,
        simulationOperationModeId: simulationOperationModeId,
        simulationRate: simulationRate
    };
}

/** Normalize aircraft id for trajectory Set (JSON may use number or string). */
function normalizeTrajectoryAircraftId(id) {
    if (id == null) return '';
    return String(id);
}

function simulationTrajectoryOverlayHasAircraftId(aircraftId) {
    const k = normalizeTrajectoryAircraftId(aircraftId);
    return simulationTrajectoryAircraftIds.has(k);
}

function applyLocalTrajectoryToggleOnly(aircraftId, opts = {}) {
    const forceOff = !!opts.forceOff;
    const k = normalizeTrajectoryAircraftId(aircraftId);
    if (!k) return;
    if (forceOff) simulationTrajectoryAircraftIds.delete(k);
    else if (simulationTrajectoryAircraftIds.has(k)) simulationTrajectoryAircraftIds.delete(k);
    else simulationTrajectoryAircraftIds.add(k);
}

/** Middle-click trajectory display is local to this browser only (not synced to host or other clients). */
function toggleSimulationTrajectoryForAircraftId(aircraftId, opts = {}) {
    const forceOff = !!opts.forceOff;
    applyLocalTrajectoryToggleOnly(aircraftId, { forceOff });
    return Promise.resolve();
}

/** EXE: never show PP/host "selected speed" — only Mode-S IAS/MACH from host; EXE patch restores SELECTED if EXE picked it. */
function stripIncomingSpeedSelectionForExeJoiner() {
    if (!isJoinerExeClient() || !simulationJoinedSessionId || !window.simulationData || !Array.isArray(window.simulationData.aircraft)) return;
    window.simulationData.aircraft.forEach((ac) => {
        if (!ac) return;
        delete ac.speedSelectedType;
        delete ac.speedSelectedValue;
        ac.speedReadoutMode = 'IAS';
        delete ac.speedReadoutManualBand;
        ac.speedChangeStartSimSec = null;
        ac.speedChangeDurationSec = null;
        ac.speedStartKtas = null;
        ac.speedTargetKtas = null;
    });
}

function applySessionState(state) {
    if (!state) return;
    if (shouldIgnoreJoinerIncomingState(state)) return;
    // PP: host master for trajectory + Mode-C + GS; poll replaces aircraft from GET (label offsets preserved).
    if (isJoinerPpClient() && !simulationJoinPpAwaitingFullState && window.simulationData && Array.isArray(window.simulationData.aircraft)) {
        applySessionStateForPpJoiner(state);
        if (window.simulationData && Array.isArray(window.simulationData.aircraft)) {
            window.simulationData.aircraft.forEach(ac => {
                syncJoinerHeldDisplayFromAircraft(ac);
                appendJoinerTrailSampleFromHostDisplay(ac);
            });
        }
        return;
    }
    // Joiner: preserve our local label positions so they don't reset on each poll
    let joinerLabelOffsetsById = null;
    let joinerTrailById = null;
    if (simulationJoinedSessionId && window.simulationData && Array.isArray(window.simulationData.aircraft)) {
        joinerLabelOffsetsById = new Map();
        joinerTrailById = new Map();
        window.simulationData.aircraft.forEach(ac => {
            if (!ac || !ac.id) return;
            if (Number.isFinite(ac.labelOffsetX) || Number.isFinite(ac.labelOffsetY)) {
                joinerLabelOffsetsById.set(ac.id, { labelOffsetX: ac.labelOffsetX, labelOffsetY: ac.labelOffsetY });
            }
            if (Array.isArray(ac._joinerTrailSamples) && ac._joinerTrailSamples.length) {
                joinerTrailById.set(ac.id, ac._joinerTrailSamples.map(s => ({
                    simSec: Number(s.simSec),
                    lat: s.lat,
                    lon: s.lon
                })));
            }
        });
    }
    if (state.simulationData) {
        const prevSimData = window.simulationData;
        window.simulationData = state.simulationData;
        if (simulationJoinedSessionId && prevSimData && Array.isArray(prevSimData.aircraft) && window.simulationData && Array.isArray(window.simulationData.aircraft)) {
            preserveJoinerAtmLateralLockAcrossAircraftReplace(prevSimData.aircraft, window.simulationData.aircraft);
            preserveJoinerHeldDisplayAcrossAircraftReplace(prevSimData.aircraft, window.simulationData.aircraft);
        }
    }
    if (simulationJoinedSessionId && isJoinerAtmDisplayClient() && window.simulationData && Array.isArray(window.simulationData.aircraft)) {
        stripJoinerAtmDisplayHostFmsReportingFields();
    }
    if (state.simulationSimTimeMs != null && !simulationJoinedSessionId) simulationSimTimeMs = state.simulationSimTimeMs;
    if (state.simulationIsPaused != null) simulationIsPaused = state.simulationIsPaused;
    if (state.simulationOperationModeId) simulationOperationModeId = state.simulationOperationModeId;
    syncJoinerClockFromHostState(state);
    if (joinerLabelOffsetsById && window.simulationData && Array.isArray(window.simulationData.aircraft)) {
        window.simulationData.aircraft.forEach(ac => {
            if (!ac || !ac.id) return;
            const saved = joinerLabelOffsetsById.get(ac.id);
            if (saved) {
                if (Number.isFinite(saved.labelOffsetX)) ac.labelOffsetX = saved.labelOffsetX;
                if (Number.isFinite(saved.labelOffsetY)) ac.labelOffsetY = saved.labelOffsetY;
            }
        });
    }
    if (joinerTrailById && window.simulationData && Array.isArray(window.simulationData.aircraft)) {
        window.simulationData.aircraft.forEach(ac => {
            if (!ac || !ac.id) return;
            const tr = joinerTrailById.get(ac.id);
            if (tr && tr.length) ac._joinerTrailSamples = tr;
        });
    }
    stripIncomingSpeedSelectionForExeJoiner();
    mergeAtmTrajectoryFromSessionState(state);
    syncCanonicalAtmPointsFromServerPatches(state);
    restoreJoinerLockedAtmPointsAfterHostStateReplace(state);
    ensureJoinerExeBaselinePatchForEachAircraft();
    applyJoinerExePatchesAfterStateSync();
    if (simulationJoinedSessionId && window.simulationData && Array.isArray(window.simulationData.aircraft)) {
        window.simulationData.aircraft.forEach((ac) => {
            if (ac && isJoinerAtmDisplayClient()) recomputeJoinerRouteProgressIdxFromAtm(ac);
        });
    }
    if (simulationJoinedSessionId && window.simulationData && Array.isArray(window.simulationData.aircraft)) {
        window.simulationData.aircraft.forEach(ac => {
            syncJoinerHeldDisplayFromAircraft(ac);
            appendJoinerTrailSampleFromHostDisplay(ac);
        });
    }
    if (isJoinerPpClient()) simulationJoinPpAwaitingFullState = false;
}

let _cachedJoinClientId = null;
function getOrCreateJoinClientId() {
    if (_cachedJoinClientId) return _cachedJoinClientId;
    try {
        let id = localStorage.getItem('atcJoinClientId');
        if (!id || String(id).length < 8) {
            id = 'cl_' + Date.now().toString() + '_' + Math.random().toString(16).slice(2, 12);
            try {
                localStorage.setItem('atcJoinClientId', id);
            } catch (e2) {
                /* private mode: keep in-memory id only */
            }
        }
        _cachedJoinClientId = id;
        return id;
    } catch (e) {
        _cachedJoinClientId = 'cl_' + Date.now().toString() + '_' + Math.random().toString(16).slice(2, 12);
        return _cachedJoinClientId;
    }
}

/** Picker rows: { atcSectorId, name, boundaryId } for slot keys + map filter */
function getJoinAtcSectorPickerOptions(sector) {
    if (!sector) return [];
    if (Array.isArray(sector.atcSectors) && sector.atcSectors.length) {
        return sector.atcSectors.filter(s => s && s.boundary && s.boundary.id).map(s => ({
            atcSectorId: String(s.id),
            name: ((s.name || 'ATC Sector').toString().trim()) || 'ATC Sector',
            boundaryId: s.boundary.id
        }));
    }
    const bs = getBoundariesFromSectorForSimulation(sector) || [];
    return bs.map((b, i) => ({
        atcSectorId: b && b.id ? `legacy_bd_${b.id}` : `legacy_idx_${i}_${sector.id || 's'}`,
        name: ((sector.name || 'Airspace').toString()) + (bs.length > 1 ? ` (${i + 1})` : ''),
        boundaryId: b && b.id
    })).filter(o => o.boundaryId);
}

/**
 * Whose sector "counts" for flight-status (CIN): joiner = joined slot; solo host = simulationHostAtcScope.
 * ALL SECTORS => mode 'all' (no CIN tint).
 */
function getSimulationUserAtcSectorContext() {
    if (simulationJoinedSessionId && simulationJoinAtcSectorId) {
        const sec = window.simulationData?.sector;
        const list = Array.isArray(sec?.atcSectors) ? sec.atcSectors : [];
        const atc = list.find(s => s && String(s.id) === String(simulationJoinAtcSectorId));
        if (!atc) return { mode: 'all' };
        const nm = (atc?.name || atc?.id || '').toString().trim();
        return { mode: 'single', atcSectorId: String(simulationJoinAtcSectorId), sectorNameNorm: nm.toUpperCase() };
    }
    if (!simulationJoinedSessionId) {
        const scope = simulationHostAtcScope == null ? 'all' : String(simulationHostAtcScope);
        if (scope === 'all' || scope === '') return { mode: 'all' };
        const sec = window.simulationData?.sector;
        const list = Array.isArray(sec?.atcSectors) ? sec.atcSectors : [];
        const atc = list.find(s => s && String(s.id) === String(scope));
        if (!atc) return { mode: 'all' };
        const nm = (atc?.name || atc?.id || '').toString().trim();
        return { mode: 'single', atcSectorId: String(scope), sectorNameNorm: nm.toUpperCase() };
    }
    return { mode: 'all' };
}

function syncSimulationHostAtcScopeSelect() {
    const sel = document.getElementById('simulationHostAtcScopeSelect');
    if (!sel) return;
    if (simulationJoinedSessionId) {
        sel.style.display = 'none';
        sel.setAttribute('aria-hidden', 'true');
        return;
    }
    sel.style.display = '';
    sel.removeAttribute('aria-hidden');
    const sector = window.simulationData?.sector;
    const opts = getJoinAtcSectorPickerOptions(sector);
    const parts = ['<option value="all">ALL SECTORS</option>'];
    opts.forEach((o) => {
        parts.push(`<option value="${escapeHtml(String(o.atcSectorId))}">${escapeHtml(o.name)}</option>`);
    });
    sel.innerHTML = parts.join('');
    let cur = simulationHostAtcScope == null ? 'all' : String(simulationHostAtcScope);
    if (cur !== 'all' && !opts.some(o => String(o.atcSectorId) === cur)) {
        cur = 'all';
        simulationHostAtcScope = 'all';
        try { localStorage.setItem('simulationHostAtcScope', 'all'); } catch (e) {}
    }
    sel.value = cur;
}

function releaseJoinSlotsOnServer(sessionId, clientId) {
    if (!sessionId || !clientId) return;
    fetch('/api/sessions/' + encodeURIComponent(sessionId) + '/join-slots/release', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ clientId })
    }).catch(() => {});
}

function stopJoinPpAndExeSidecars() {
    if (simulationJoinExePpPollIntervalId) {
        clearInterval(simulationJoinExePpPollIntervalId);
        simulationJoinExePpPollIntervalId = null;
    }
    if (simulationJoinPpPresenceHeartbeatIntervalId) {
        clearInterval(simulationJoinPpPresenceHeartbeatIntervalId);
        simulationJoinPpPresenceHeartbeatIntervalId = null;
    }
    if (simulationJoinPpVerticalPushIntervalId) {
        clearInterval(simulationJoinPpVerticalPushIntervalId);
        simulationJoinPpVerticalPushIntervalId = null;
    }
    simulationJoinPpPresentOnMySector = false;
}

function updateJoinPpPresentFlagFromSnapshot(ppSectors) {
    const mine = simulationJoinAtcSectorId;
    if (!mine) {
        simulationJoinPpPresentOnMySector = false;
        return;
    }
    simulationJoinPpPresentOnMySector = !!(Array.isArray(ppSectors) && ppSectors.some(id => String(id) === String(mine)));
}

function fetchJoinSlotsSnapshot(sessionId) {
    const cid = encodeURIComponent(getOrCreateJoinClientId());
    return fetch('/api/sessions/' + encodeURIComponent(sessionId) + '/join-slots?clientId=' + cid)
        .then(r => (r.ok ? r.json() : { taken: [], ppSectors: [] }))
        .then(d => ({
            taken: Array.isArray(d.taken) ? d.taken : [],
            ppSectors: Array.isArray(d.ppSectors) ? d.ppSectors : []
        }))
        .catch(() => ({ taken: [], ppSectors: [] }));
}

function startJoinPpPresenceHeartbeat() {
    if (simulationJoinPpPresenceHeartbeatIntervalId) {
        clearInterval(simulationJoinPpPresenceHeartbeatIntervalId);
        simulationJoinPpPresenceHeartbeatIntervalId = null;
    }
    if (String(simulationJoinRole || '').toUpperCase() !== 'PP' || !simulationJoinedSessionId || !simulationJoinClientId) return;
    const sid = simulationJoinedSessionId;
    const cid = simulationJoinClientId;
    const atcId = simulationJoinAtcSectorId;
    if (!atcId) return;
    const tick = () => {
        if (!simulationJoinedSessionId || simulationJoinedSessionId !== sid) return;
        fetch('/api/sessions/' + encodeURIComponent(sid) + '/join-slots/pp-presence', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ clientId: cid, atcSectorId: atcId })
        }).catch(() => {});
    };
    tick();
    simulationJoinPpPresenceHeartbeatIntervalId = setInterval(tick, 3000);
}

function startJoinExePpPresencePoll() {
    if (simulationJoinExePpPollIntervalId) {
        clearInterval(simulationJoinExePpPollIntervalId);
        simulationJoinExePpPollIntervalId = null;
    }
    if (String(simulationJoinRole || '').toUpperCase() !== 'EXE' || !simulationJoinedSessionId) return;
    const sid = simulationJoinedSessionId;
    const tick = () => {
        if (!simulationJoinedSessionId || simulationJoinedSessionId !== sid) return;
        fetchJoinSlotsSnapshot(sid).then(snap => updateJoinPpPresentFlagFromSnapshot(snap.ppSectors));
    };
    tick();
    simulationJoinExePpPollIntervalId = setInterval(tick, 4000);
}

function startJoinExclusiveSlotHeartbeat() {
    if (simulationJoinSlotHeartbeatIntervalId) {
        clearInterval(simulationJoinSlotHeartbeatIntervalId);
        simulationJoinSlotHeartbeatIntervalId = null;
    }
    if (!simulationJoinedSessionId || !simulationJoinClientId) return;
    const role = (simulationJoinRole || '').toUpperCase();
    if (role === 'OBS' || role === 'PP' || !JOIN_ASSIGN_EXCLUSIVE_ROLES.includes(role)) return;
    const sid = simulationJoinedSessionId;
    const cid = simulationJoinClientId;
    const atcId = simulationJoinAtcSectorId;
    const tick = () => {
        if (!simulationJoinedSessionId || simulationJoinedSessionId !== sid) return;
        fetch('/api/sessions/' + encodeURIComponent(sid) + '/join-slots/heartbeat', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ clientId: cid, atcSectorId: atcId, role })
        }).catch(() => {});
    };
    tick();
    simulationJoinSlotHeartbeatIntervalId = setInterval(tick, 3000);
}

function applySessionStateAndOpenSimAsJoiner(sessionId, joinOpts = null) {
    fetch('/api/sessions/' + encodeURIComponent(sessionId)).then(r => {
        if (!r.ok) throw new Error(r.statusText);
        return r.json();
    }).then(data => {
        const state = data.state;
        if (!state) throw new Error('No state');
        // Set join identity before applySessionState so EXE label/trajectory patch logic runs on first sync.
        simulationJoinedSessionId = sessionId;
        simulationSessionId = null;
        if (joinOpts && joinOpts.clientId) {
            simulationJoinClientId = joinOpts.clientId;
            simulationJoinAtcSectorId = joinOpts.atcSectorId || null;
            simulationJoinRole = (joinOpts.role || 'OBS').toUpperCase();
            simulationJoinBoundaryIdFilter = joinOpts.boundaryId || null;
        } else {
            simulationJoinClientId = null;
            simulationJoinAtcSectorId = null;
            simulationJoinRole = null;
            simulationJoinBoundaryIdFilter = null;
        }
        const joinRoleU = String(simulationJoinRole || 'OBS').toUpperCase();
        simulationIsMonitorOnly = (data.mode === 'DL') && !JOIN_DL_INTERACTIVE_ROLES.has(joinRoleU);
        stopJoinPpAndExeSidecars();
        clearJoinerExeAircraftPatches();
        if (joinRoleU === 'PP') {
            simulationJoinPpAwaitingFullState = true;
            ppJoinerLateralCmdSeqById = {};
        }
        applySessionState(state);
        const atcSectorLabel = getJoinerSelectedAtcSectorDisplayName();
        document.getElementById('simulationTitle').textContent = formatJoinerSimulationTitle(
            data.exerciseName,
            data.sectorName,
            atcSectorLabel,
            simulationJoinRole
        );
        updateSimulationOperationModeUi();
        startSimulationClock(false);
        updateSimulationSpeedStatusUI();
        updateSimulationClockUI();
        openModal('simulationModal');
        syncSimulationPlaybackButtonsVisibility();
        try { syncSimulationHostAtcScopeSelect(); } catch (e) {}
        setTimeout(() => { initSimulationCanvas(); }, 100);
        startJoinExclusiveSlotHeartbeat();
        startJoinPpPresenceHeartbeat();
        startJoinExePpPresencePoll();
        startJoinPpVerticalPush();
        simulationJoinPollIntervalId = setInterval(() => {
            if (!simulationJoinedSessionId) return;
            fetch('/api/sessions/' + encodeURIComponent(simulationJoinedSessionId)).then(r => r.ok ? r.json() : null).then(data => {
                if (!data || !data.state) return;
                applySessionState(data.state);
                updateSimulationClockUI();
                updateSimulationSpeedStatusUI();
                const modalActive = document.getElementById('simulationModal')?.classList.contains('active');
                // Joiner DL: avoid stacking a full redraw on top of label-drag rAF work (main-thread contention + twitching).
                if (modalActive && !(simulationIsDraggingAircraftLabel && isJoinerAtmDisplayClient())) {
                    drawSimulationCanvas();
                }
            }).catch(() => {});
        }, MULTIPLAYER_STATE_SYNC_INTERVAL_MS);
    }).catch(err => {
        alert('Could not join session: ' + (err.message || 'Unknown error'));
    });
}

function stopJoinAssignModalPolling() {
    if (joinAssignModalPollIntervalId) {
        clearInterval(joinAssignModalPollIntervalId);
        joinAssignModalPollIntervalId = null;
    }
    if (joinAssignSessionLoadTimerId) {
        clearTimeout(joinAssignSessionLoadTimerId);
        joinAssignSessionLoadTimerId = null;
    }
}

function fetchJoinSlotsTaken(sessionId) {
    return fetchJoinSlotsSnapshot(sessionId).then(s => s.taken);
}

function refreshJoinSessionAssignSlots() {
    const sid = joinAssignPendingSessionId;
    if (!sid) return;
    fetchJoinSlotsTaken(sid).then(t => {
        joinAssignTakenSlots = t;
        renderJoinSessionAssignModalUi();
    });
}

function renderJoinSessionAssignModalUi() {
    const loading = document.getElementById('joinSessionAssignLoading');
    const content = document.getElementById('joinSessionAssignContent');
    const sectorList = document.getElementById('joinSessionSectorList');
    const roleRow = document.getElementById('joinSessionRoleRow');
    const errEl = document.getElementById('joinSessionAssignError');
    const confirmBtn = document.getElementById('joinSessionAssignConfirmBtn');
    if (errEl) { errEl.style.display = 'none'; errEl.textContent = ''; }
    if (!sectorList || !roleRow) return;
    if (!joinAssignOptions.length) {
        if (loading) loading.textContent = 'This session has no ATC sector boundaries to join.';
        if (content) content.style.display = 'none';
        if (confirmBtn) confirmBtn.disabled = true;
        return;
    }
    if (loading) loading.style.display = 'none';
    if (content) content.style.display = 'block';
    const myId = getOrCreateJoinClientId();
    sectorList.innerHTML = '';
    joinAssignOptions.forEach(opt => {
        const row = document.createElement('div');
        row.className = 'join-session-sector-item' + (joinAssignSelectedAtcId === opt.atcSectorId ? ' selected' : '');
        row.dataset.atcId = opt.atcSectorId;
        row.innerHTML = `<input type="radio" name="joinAssignSector" ${joinAssignSelectedAtcId === opt.atcSectorId ? 'checked' : ''} style="accent-color:#22c55e" /> <span>${escapeHtml(opt.name)}</span>`;
        row.addEventListener('click', () => {
            joinAssignSelectedAtcId = opt.atcSectorId;
            renderJoinSessionAssignModalUi();
        });
        sectorList.appendChild(row);
    });
    roleRow.innerHTML = '';
    const selAtc = joinAssignSelectedAtcId;
    JOIN_ASSIGN_ALL_ROLES.forEach(role => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'join-session-role-btn';
        btn.textContent = role;
        const taken = joinAssignTakenSlots.find(
            t => t && String(t.atcSectorId) === String(selAtc) && String(t.role).toUpperCase() === role
        );
        const takenByOther = !!(taken && JOIN_ASSIGN_EXCLUSIVE_ROLES.includes(role) && (
            taken.occupiedByOther === true ||
            (taken.clientId && String(taken.clientId) !== String(myId))
        ));
        if (JOIN_ASSIGN_EXCLUSIVE_ROLES.includes(role) && takenByOther) {
            btn.classList.add('taken');
            btn.disabled = true;
            btn.title = 'In use by another participant';
        } else {
            btn.addEventListener('click', () => {
                joinAssignSelectedRole = role;
                renderJoinSessionAssignModalUi();
            });
        }
        if (joinAssignSelectedRole === role) btn.classList.add('selected');
        roleRow.appendChild(btn);
    });
    const canJoin = !!(selAtc && joinAssignSelectedRole && joinAssignOptions.some(o => String(o.atcSectorId) === String(selAtc)));
    let exclusiveBlocked = false;
    if (canJoin && JOIN_ASSIGN_EXCLUSIVE_ROLES.includes(joinAssignSelectedRole)) {
        const t = joinAssignTakenSlots.find(
            x => x && String(x.atcSectorId) === String(selAtc) && String(x.role).toUpperCase() === joinAssignSelectedRole
        );
        exclusiveBlocked = !!(t && (
            t.occupiedByOther === true ||
            (t.clientId && String(t.clientId) !== String(myId))
        ));
    }
    if (confirmBtn) confirmBtn.disabled = !canJoin || exclusiveBlocked;
}

function openJoinSessionAssignModal(sessionId) {
    joinAssignPendingSessionId = sessionId;
    joinAssignOptions = [];
    joinAssignSelectedAtcId = null;
    joinAssignSelectedRole = null;
    joinAssignTakenSlots = [];
    const loading = document.getElementById('joinSessionAssignLoading');
    const content = document.getElementById('joinSessionAssignContent');
    if (loading) {
        loading.style.display = 'block';
        loading.textContent = 'Loading session…';
    }
    if (content) content.style.display = 'none';
    stopJoinAssignModalPolling();
    openModal('joinSessionAssignModal');

    let waitAttempts = 0;
    const maxWaitAttempts = 90;

    const loadWhenReady = () => {
        fetch('/api/sessions/' + encodeURIComponent(sessionId))
            .then(r => r.json().then(data => ({ ok: r.ok, status: r.status, data })))
            .then(({ ok, status, data }) => {
                if (joinAssignPendingSessionId !== sessionId) return;
                const state = data && data.state;
                const hasSim = state && state.simulationData;
                if (!ok || !hasSim) {
                    const errLower = (data && data.error) ? String(data.error).toLowerCase() : '';
                    if (status === 404 && errLower.includes('not found')) {
                        throw new Error(data.error || 'Session not found');
                    }
                    const waitingHost = status === 404 && errLower.includes('no state');
                    if (waitingHost && waitAttempts < maxWaitAttempts) {
                        waitAttempts++;
                        if (loading) loading.textContent = 'Waiting for host simulation to start…';
                        joinAssignSessionLoadTimerId = setTimeout(loadWhenReady, 1000);
                        return;
                    }
                    throw new Error((data && data.error) || 'Session has no simulation data yet');
                }
                const sector = state.simulationData.sector;
                joinAssignOptions = getJoinAtcSectorPickerOptions(sector);
                return fetchJoinSlotsTaken(sessionId);
            })
            .then(taken => {
                if (joinAssignPendingSessionId !== sessionId) return;
                joinAssignTakenSlots = taken;
                if (joinAssignOptions.length && !joinAssignSelectedAtcId) {
                    joinAssignSelectedAtcId = joinAssignOptions[0].atcSectorId;
                }
                renderJoinSessionAssignModalUi();
                joinAssignModalPollIntervalId = setInterval(() => {
                    if (!document.getElementById('joinSessionAssignModal')?.classList.contains('active')) return;
                    if (joinAssignPendingSessionId !== sessionId) return;
                    fetchJoinSlotsTaken(sessionId).then(t => {
                        joinAssignTakenSlots = t;
                        renderJoinSessionAssignModalUi();
                    });
                }, 2000);
            })
            .catch(err => {
                alert('Could not open join dialog: ' + (err.message || 'Unknown error'));
                closeModal('joinSessionAssignModal');
            });
    };

    loadWhenReady();
}

/** Avoid r.json() rejection on HTML/empty error pages (shows real status to user). */
function parseFetchJsonResponse(r) {
    return r.text().then(text => {
        let data = {};
        if (text && text.trim()) {
            try {
                data = JSON.parse(text);
            } catch (e) {
                const snippet = text.replace(/\s+/g, ' ').slice(0, 180);
                throw new Error(`Server returned HTTP ${r.status} (not JSON). ${snippet || '(empty body)'}`);
            }
        }
        return { ok: r.ok, status: r.status, data };
    });
}

function confirmJoinSessionAssign() {
    const sessionId = joinAssignPendingSessionId;
    if (!sessionId || !joinAssignSelectedAtcId || !joinAssignSelectedRole) return;
    const opt = joinAssignOptions.find(o => String(o.atcSectorId) === String(joinAssignSelectedAtcId));
    if (!opt) return;
    const clientId = getOrCreateJoinClientId();
    const role = (joinAssignSelectedRole || '').toString().trim().toUpperCase();
    const errEl = document.getElementById('joinSessionAssignError');
    if (errEl) { errEl.style.display = 'none'; errEl.textContent = ''; }

    function finishJoinAfterClaim() {
        stopJoinAssignModalPolling();
        closeModal('joinSessionAssignModal');
        applySessionStateAndOpenSimAsJoiner(sessionId, {
            clientId,
            atcSectorId: String(joinAssignSelectedAtcId),
            role,
            boundaryId: opt.boundaryId
        });
    }

    if (JOIN_ASSIGN_SKIP_CLAIM_ROLES.includes(role)) {
        finishJoinAfterClaim();
        return;
    }

    fetch('/api/sessions/' + encodeURIComponent(sessionId) + '/join-slots/claim', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            clientId,
            atcSectorId: String(joinAssignSelectedAtcId),
            role
        })
    })
        .then(r => parseFetchJsonResponse(r))
        .then(({ ok, status, data }) => {
            if (!ok) {
                const msg = (data && data.error) || (status === 409 ? 'That role is already taken for this sector.' : `Could not claim role (HTTP ${status}).`);
                if (errEl) {
                    errEl.textContent = msg;
                    errEl.style.display = 'block';
                }
                return fetchJoinSlotsTaken(sessionId).then(t => {
                    joinAssignTakenSlots = t;
                    renderJoinSessionAssignModalUi();
                });
            }
            finishJoinAfterClaim();
        })
        .catch(err => {
            console.error('join-slots/claim failed', err);
            if (errEl) {
                errEl.textContent = (err && err.message) ? err.message : 'Network error — check that the app is open from the same server URL as the host and the server was restarted after updating.';
                errEl.style.display = 'block';
            }
        });
}

function formatHHMMSS(totalSeconds) {
    const s = Math.max(0, Math.floor(totalSeconds || 0));
    const hh = String(Math.floor(s / 3600)).padStart(2, '0');
    const mm = String(Math.floor((s % 3600) / 60)).padStart(2, '0');
    const ss = String(s % 60).padStart(2, '0');
    return `${hh}:${mm}:${ss}`;
}

/** Current simulation time (ms): host/solo use local `simulationSimTimeMs`; joiners use only host state (`joinerHostDisplaySimTimeMs`). */
function getEffectiveSimulationSimTimeMs() {
    if (simulationJoinedSessionId) {
        if (joinerHostDisplaySimTimeMs != null && isFinite(Number(joinerHostDisplaySimTimeMs))) {
            return Math.max(0, Number(joinerHostDisplaySimTimeMs));
        }
        return 0;
    }
    return Math.max(0, simulationSimTimeMs);
}

function getSimulationClockSeconds() {
    return Math.floor(getEffectiveSimulationSimTimeMs() / 1000);
}

function updateSimulationSpeedStatusUI() {
    const el = document.getElementById('simulationSpeedStatus');
    if (!el) return;
    if (simulationRate > 1) el.textContent = `SPEED UP x${simulationRate}`;
    else if (simulationRate < -1) el.textContent = `REWIND x${Math.abs(simulationRate)}`;
    else el.textContent = '';
}

function updateSimulationClockUI() {
    const el = document.getElementById('simulationClock');
    if (!el) return;
    el.textContent = formatHHMMSS(getSimulationClockSeconds());
}

function updateSimulationClockFlashUI() {
    const el = document.getElementById('simulationClock');
    if (!el) return;
    // Flash red at 1Hz only in SPEED UP mode (forward rate > 1)
    if (simulationRate > 1) {
        const beatOn = (Math.floor(Date.now() / 1000) % 2) === 0;
        el.classList.toggle('sim-clock-flash-red', beatOn);
    } else {
        el.classList.remove('sim-clock-flash-red');
    }
}

function simulationClockTick() {
    const now = Date.now();
    if (!simulationLastRealTickMs) simulationLastRealTickMs = now;
    const dt = now - simulationLastRealTickMs;
    simulationLastRealTickMs = now;

    if (!simulationIsPaused) {
        if (!simulationJoinedSessionId) {
            simulationSimTimeMs += dt * simulationRate;
            if (simulationSimTimeMs < 0) simulationSimTimeMs = 0;
        }
    }
    // Joiners: no local clock UI — master time updates only on host GET (MULTIPLAYER_STATE_SYNC_INTERVAL_MS).
    if (!simulationJoinedSessionId) {
        updateSimulationClockUI();
    }
    updateSimulationClockFlashUI();

    // Joiners: no local sim-second integration or tick-based redraw; host poll applies state + clock + draw.
    if (simulationJoinedSessionId) {
        return;
    }

    // Redraw the simulation at least once per sim-second so spawns (e.g. 10s) appear without user interaction.
    try {
        const modal = document.getElementById('simulationModal');
        if (modal && modal.classList.contains('active')) {
            // Update aircraft altitude/ROC/heading only when not paused (pause stops everything)
            try {
                const dtSimSec = (dt * simulationRate) / 1000;
                if (!simulationIsPaused && dtSimSec > 0 && simulationOperationModeId === 'DL') {
                    updateSimulationAircraftAltitudes(dtSimSec);
                    updateSimulationAircraftSpeeds(dtSimSec);
                    updateSimulationAircraftHeadings(dtSimSec);
                }
            } catch (e) {}
            const sec = getSimulationClockSeconds();
            if (simulationLastDrawnSecond === null || sec !== simulationLastDrawnSecond) {
                simulationLastDrawnSecond = sec;
                // Compute STCA in same tick as aircraft updates so projections match displayed positions
                updateStcaStateCache(sec);
                drawSimulationCanvas();
            }
        }
    } catch (e) {}
}

function startSimulationClock(reset = true) {
    if (reset) {
        simulationSimTimeMs = 0;
        simulationRate = 1;
        simulationIsPaused = false;
        simulationLastDrawnSecond = null;
    }
    simulationLastRealTickMs = Date.now();
    if (simulationClockTimerId) clearInterval(simulationClockTimerId);
    simulationClockTimerId = setInterval(simulationClockTick, 250);
    updateSimulationClockUI();
    updateSimulationClockFlashUI();
    updateSimulationSpeedStatusUI();
    updatePauseButtonUI();
}

function stopSimulationClock(resetUI = false) {
    if (simulationClockTimerId) {
        clearInterval(simulationClockTimerId);
        simulationClockTimerId = null;
    }
    simulationSimTimeMs = 0;
    simulationLastRealTickMs = 0;
    simulationRate = 1;
    simulationIsPaused = false;
    simulationLastDrawnSecond = null;
    joinerHostDisplaySimTimeMs = null;
    joinerLastAppliedHostSimTimeMs = null;
    if (resetUI) {
        const el = document.getElementById('simulationClock');
        if (el) el.textContent = '00:00:00';
        if (el) el.classList.remove('sim-clock-flash-red');
        const st = document.getElementById('simulationSpeedStatus');
        if (st) st.textContent = '';
        const overlay = document.getElementById('simulationPausedOverlay');
        if (overlay) overlay.style.display = 'none';
        updatePauseButtonUI();
    }
}

function updatePauseButtonUI() {
    const btn = document.getElementById('pauseSimulationBtn');
    if (!btn) return;
    if (simulationIsPaused) btn.textContent = 'PLAY';
    else if (simulationRate !== 1) btn.textContent = 'PLAY X1';
    else btn.textContent = 'Pause';
}

/** Hosted DL: only the session host may pause / rewind / fast-forward; joiners follow the host clock. */
function syncSimulationPlaybackButtonsVisibility() {
    const hide = !!simulationJoinedSessionId;
    ['pauseSimulationBtn', 'rewindSimulationBtn', 'fastForwardSimulationBtn'].forEach((id) => {
        const el = document.getElementById(id);
        if (!el) return;
        el.style.display = hide ? 'none' : '';
    });
}

function setSimulationPaused(paused) {
    simulationIsPaused = !!paused;
    const overlay = document.getElementById('simulationPausedOverlay');
    if (overlay) overlay.style.display = simulationIsPaused ? 'block' : 'none';
    updatePauseButtonUI();
    updateSimulationClockUI();
    updateSimulationClockFlashUI();
}

function setSimulationRate(nextRate) {
    simulationRate = nextRate;
    // When entering speed/rewind mode, ensure we're not paused
    if (simulationRate !== 1 && simulationIsPaused) {
        simulationIsPaused = false;
        const overlay = document.getElementById('simulationPausedOverlay');
        if (overlay) overlay.style.display = 'none';
    }
    updateSimulationSpeedStatusUI();
    updatePauseButtonUI();
    updateSimulationClockFlashUI();
}

function stopSimulation() {
    window.removeEventListener('resize', handleSimulationResize);
    clearHostReconnectTimers();
    if (simulationHostStateIntervalId) {
        clearInterval(simulationHostStateIntervalId);
        simulationHostStateIntervalId = null;
    }
    stopHostPpLateralPoll();
    if (simulationJoinPollIntervalId) {
        clearInterval(simulationJoinPollIntervalId);
        simulationJoinPollIntervalId = null;
    }
    if (simulationSessionId) {
        const sid = simulationSessionId;
        simulationSessionId = null;
        fetch('/api/sessions/' + encodeURIComponent(sid), { method: 'DELETE' }).catch(() => {});
    }
    simulationSessionAtmMasterClientId = null;
    if (simulationJoinedSessionId && simulationJoinClientId) {
        releaseJoinSlotsOnServer(simulationJoinedSessionId, simulationJoinClientId);
    }
    if (simulationJoinSlotHeartbeatIntervalId) {
        clearInterval(simulationJoinSlotHeartbeatIntervalId);
        simulationJoinSlotHeartbeatIntervalId = null;
    }
    stopJoinPpAndExeSidecars();
    clearJoinerExeAircraftPatches();
    stopJoinAssignModalPolling();
    joinerHostDisplaySimTimeMs = null;
    joinerLastAppliedHostSimTimeMs = null;
    simulationJoinedSessionId = null;
    simulationIsMonitorOnly = false;
    simulationJoinClientId = null;
    simulationJoinAtcSectorId = null;
    simulationJoinRole = null;
    simulationJoinBoundaryIdFilter = null;
    simulationJoinPpAwaitingFullState = false;
    syncSimulationPlaybackButtonsVisibility();
    closeModal('simulationModal');
    closeModal('simulationColorsModal');
    closeModal('simulationMapModal');
    closeModal('simulationSettingsModal');
    closeModal('stopSimulationConfirmModal');
    window.simulationData = null;
    simulationAspectRatio = null;
    try { stopSimulationClock(true); } catch (e) {}
    try { setSimulationPaused(false); } catch (e) {}
    try { syncAdvancedLabelPanel(); } catch (e) {}
}

/**
 * Host closed tab/window without Stop Simulation: DELETE session so Join list does not keep it forever.
 * fetch(..., { keepalive: true }) is designed to complete during page unload (unlike plain fetch).
 */
function sendHostSessionDeleteKeepalive() {
    const sid = simulationSessionId;
    if (!sid) return;
    try {
        fetch('/api/sessions/' + encodeURIComponent(sid), { method: 'DELETE', keepalive: true }).catch(() => {});
    } catch (e) {}
}

function installHostSessionAbandonHandlers() {
    window.addEventListener('pagehide', (ev) => {
        if (ev.persisted) return;
        sendHostSessionDeleteKeepalive();
    });
    window.addEventListener('beforeunload', () => {
        sendHostSessionDeleteKeepalive();
    });
}

function clearHostReconnectTimers() {
    if (hostReconnectTimeoutId != null) {
        clearTimeout(hostReconnectTimeoutId);
        hostReconnectTimeoutId = null;
    }
    hostReconnectPhase = false;
    hostStatePutInFlight = false;
}

/**
 * Hosted session: push state to Railway on an interval. One PUT in flight at a time; on failure, retry with
 * backoff then stop gracefully (avoids tight loops that overload the server and local connection pools).
 */
function startHostSessionStatePushInterval() {
    if (simulationHostStateIntervalId) {
        clearInterval(simulationHostStateIntervalId);
        simulationHostStateIntervalId = null;
    }
    clearHostReconnectTimers();
    if (!simulationSessionId) return;
    simulationHostStateIntervalId = setInterval(() => {
        if (!simulationSessionId || !window.simulationData || hostReconnectPhase) return;
        if (hostStatePutInFlight) return;
        const state = buildSessionState();
        if (!state) return;
        const sid = simulationSessionId;
        hostStatePutInFlight = true;
        fetch('/api/sessions/' + encodeURIComponent(sid) + '/state', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(state) })
            .then((r) => {
                hostStatePutInFlight = false;
                if (!r.ok) {
                    if (r.status === 404) {
                        handleHostSessionConnectionLostFinal('Session no longer exists on the server.');
                        return;
                    }
                    beginHostReconnectAfterPutFailure();
                    return;
                }
                if (document.getElementById('simulationModal')?.classList.contains('active')) drawSimulationCanvas();
            })
            .catch(() => {
                hostStatePutInFlight = false;
                beginHostReconnectAfterPutFailure();
            });
    }, MULTIPLAYER_STATE_SYNC_INTERVAL_MS);
}

function beginHostReconnectAfterPutFailure() {
    if (!simulationSessionId || simulationJoinedSessionId) return;
    if (hostReconnectPhase) return;
    hostReconnectPhase = true;
    if (simulationHostStateIntervalId) {
        clearInterval(simulationHostStateIntervalId);
        simulationHostStateIntervalId = null;
    }
    stopHostPpLateralPoll();
    hostReconnectStartedAtMs = Date.now();
    try {
        const t = document.getElementById('simulationTitle');
        if (t) t.textContent = (t.textContent || '').replace(/\s*\(reconnecting[^)]*\)/i, '') + ' (reconnecting…)';
    } catch (e) {}
    hostReconnectTimeoutId = setTimeout(() => hostReconnectTickAttempt(), HOST_STATE_RECONNECT_INTERVAL_MS);
}

function hostReconnectTickAttempt() {
    hostReconnectTimeoutId = null;
    if (!hostReconnectPhase || !simulationSessionId || simulationJoinedSessionId) return;
    if (Date.now() - hostReconnectStartedAtMs > HOST_STATE_MAX_RECONNECT_MS) {
        handleHostSessionConnectionLostFinal('Could not reconnect to the server. Hosted session ended.');
        return;
    }
    const state = buildSessionState();
    if (!state) {
        hostReconnectTimeoutId = setTimeout(() => hostReconnectTickAttempt(), HOST_STATE_RECONNECT_INTERVAL_MS);
        return;
    }
    const sid = simulationSessionId;
    fetch('/api/sessions/' + encodeURIComponent(sid) + '/state', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(state) })
        .then((r) => {
            if (r.ok) {
                hostReconnectPhase = false;
                clearHostReconnectTimers();
                startHostSessionStatePushInterval();
                startHostPpLateralPoll();
                try {
                    const t = document.getElementById('simulationTitle');
                    if (t) t.textContent = (t.textContent || '').replace(/\s*\(reconnecting[^)]*\)/i, '').trim();
                } catch (e) {}
                if (document.getElementById('simulationModal')?.classList.contains('active')) drawSimulationCanvas();
                return;
            }
            if (r.status === 404) {
                handleHostSessionConnectionLostFinal('Session no longer exists on the server.');
                return;
            }
            hostReconnectTimeoutId = setTimeout(() => hostReconnectTickAttempt(), HOST_STATE_RECONNECT_INTERVAL_MS);
        })
        .catch(() => {
            hostReconnectTimeoutId = setTimeout(() => hostReconnectTickAttempt(), HOST_STATE_RECONNECT_INTERVAL_MS);
        });
}

function handleHostSessionConnectionLostFinal(message) {
    clearHostReconnectTimers();
    if (simulationHostStateIntervalId) {
        clearInterval(simulationHostStateIntervalId);
        simulationHostStateIntervalId = null;
    }
    stopHostPpLateralPoll();
    if (!simulationSessionId || simulationJoinedSessionId) return;
    const msg = message || 'Connection to the server was lost.';
    try {
        alert(msg + ' The simulation will close.');
    } catch (e) {}
    stopSimulation();
}

/** Host only: pause when this tab is hidden (avoids timer throttling while backgrounded; joiners get pause via PUT state). */
function installHostAutoPauseWhenTabHidden() {
    document.addEventListener('visibilitychange', () => {
        if (document.visibilityState !== 'hidden') return;
        if (!simulationSessionId || simulationJoinedSessionId) return;
        const modal = document.getElementById('simulationModal');
        if (!modal || !modal.classList.contains('active')) return;
        if (!window.simulationData) return;
        if (simulationIsPaused) return;
        try {
            if (simulationRate !== 1) setSimulationRate(1);
            setSimulationPaused(true);
        } catch (e) {}
    });
}

// Simulation style controls (colors/transparency/thickness) - simulation only
const SIM_STYLE_STORAGE_KEY = 'atc_simulation_style_v1';
const SIM_STYLE_DEFAULTS = {
    waypoints: { color: '#757575', alpha: 0.52 },
    routes: { color: '#d3e7c5', alpha: 0.33, width: 1 },
    boundaries: { color: '#0000ff', alpha: 0.72, width: 1 },
    background: { color: '#080808' },
    labels: { textColor: '#27aa2f', backgroundColor: '#454545' },
    modeS: { color: '#9ca3af' },
    aircraft: { targetColor: '#04951c' },
    trajectory: { color: '#a6bb07' }
};
let simulationStyle = JSON.parse(JSON.stringify(SIM_STYLE_DEFAULTS));

// Simulation map controls (visibility + sizes) - simulation only
const SIM_MAP_STORAGE_KEY = 'atc_simulation_map_v1';
const SIM_MAP_DEFAULTS = {
    waypointNames: { enabled: true, size: 10 },
    waypointTriangles: { enabled: true, size: 4 },
    labelSize: 19,
    routes: { enabled: true, selectedKeys: null }, // null => all routes
    boundaries: { enabled: true },
    latLonLines: { enabled: false }, // grid + axes labels/lines
    centerWaypoint: { enabled: false }, // draw CENTER waypoint (still used as reference even if hidden)
    airports: { enabled: true, selectedIcaos: null }, // null => all airports
    runways: { enabled: true, selectedKeys: null } // null => all runways
};
let simulationMap = JSON.parse(JSON.stringify(SIM_MAP_DEFAULTS));

// Simulation settings (timings) - simulation only
const SIM_SETTINGS_STORAGE_KEY = 'atc_simulation_settings_v1';
const SIM_SETTINGS_DEFAULTS = {
    radarUpdateSeconds: 6,
    historyDots: 7,
    spvEnabled: true,
    spvMinutes: 1,
    ttsEnabled: true,
    trajectoryDisplayMode: 'turn_radius', // 'point_to_point' | 'turn_radius' (display only)
    trajectoryShowLabels: 'estimates_and_fl', // 'estimates_only' | 'estimates_and_fl' (FL still computed when hidden)
    zoomSensitivity: 2,
    labelMoveButton: 'middle', // 'left' | 'middle' | 'right'
    headingSelectIncrement: 5, // 1 | 5 | 10
    minLocApproachDistNm: 5, // Minimum distance to runway for ILS/LLZ/GPS arming (NM)
    probingLevelMode: 'same_route', // 'off' | 'on' | 'same_route' | 'same_crossing_routes'
    probingHighlightColor: '#c7621a',
    probingDimColor: '#737373',
    stcaGeneralNm: 5, // General STCA horizontal separation (NM)
    stcaLookAheadSeconds: 120, // Look ahead time (seconds)
    stcaType: 'on_track', // 'on_track' | 'on_trajectory' | 'on_track_and_trajectory'
    stcaShowTrigger: 'off', // 'on' | 'off' - show projected positions as red circles
    labelSetupId: '',
    // 5 rows x 5 columns (each row becomes one label line)
    labelLayout: [
        [
            { field: 'CALLSIGN', freeText: '' },
            { field: 'RWY', freeText: '' },
            { field: 'EXIT_WAYPOINT', freeText: '' },
            { field: 'AIRCRAFT_TYPE', freeText: '' },
            { field: '', freeText: '' }
        ],
        [
            { field: 'MODE_C_ALT', freeText: '' },
            { field: 'GS', freeText: '' },
            { field: 'HDG_DCT', freeText: '' },
            { field: 'DESTINATION', freeText: '' },
            { field: '', freeText: '' }
        ],
        [
            { field: 'ALV', freeText: '' },
            { field: 'MODE_S_ALT', freeText: '' },
            { field: 'IAS', freeText: '' },
            { field: 'ROC', freeText: '' },
            { field: 'EXIT_LEVEL', freeText: '' }
        ],
        [
            { field: 'FREE_TEXT', freeText: '' },
            { field: '', freeText: '' },
            { field: '', freeText: '' },
            { field: '', freeText: '' },
            { field: '', freeText: '' }
        ],
        [
            { field: '', freeText: '' },
            { field: '', freeText: '' },
            { field: '', freeText: '' },
            { field: '', freeText: '' },
            { field: '', freeText: '' }
        ]
    ],
    // Flight Status (FST) — primary/secondary colors (logic uses these in a later phase)
    flightStatusColors: {
        CIN: { primary: '#C71585', secondary: '#FF00FF' }, // Concerned IN — dark pink / magenta
        COU: { primary: '#ADD8E6', secondary: '#ADD8E6' }, // Concerned OUT — light blue
        TIN: { primary: '#FF00FF', secondary: '#FF00FF' }, // In Transfer IN
        TOU: { primary: '#8B008B', secondary: '#8B008B' }, // In Transfer OUT — dark magenta
        ASM: { primary: '#22C55E', secondary: '#22C55E' }, // Assumed — green
        UOU: { primary: '#006400', secondary: '#006400' }, // Unconcerned OUT — dark green
        UIN: { primary: '#FFFFFF', secondary: '#FFFFFF' } // Unconcerned IN — white
    },
    selectedAircraftRingColor: '#2563eb',
    selectedAircraftRingThicknessPx: 3
};
const FLIGHT_STATUS_FST_KEYS = ['CIN', 'COU', 'TIN', 'TOU', 'ASM', 'UOU', 'UIN'];
let simulationSettings = JSON.parse(JSON.stringify(SIM_SETTINGS_DEFAULTS));

// Named label setups (save/delete requires password)
const SIM_LABEL_SETUPS_STORAGE_KEY = 'atc_simulation_label_setups_v1';
const LABEL_SETUP_PASSWORD = 'Alexia2014';

// Measuring tool state
let isMeasuring = false;
let measureStartEndpoint = null; // {type:'coord', lat, lon} | {type:'aircraft', aircraftId}
let measureEndEndpoint = null; // (used while finishing) same shape as start
let measureCurrentMousePos = null; // {x, y} - current mouse position during measuring
let measureCurrentEndAircraftId = null; // aircraftId if hovering aircraft during measuring
let measurements = []; // Array of completed measurements: [{start:endpoint, end:endpoint, color:string}]
let measurementTextBounds = []; // Store measurement text bounds for click detection
let simulationAircraftLabelBounds = []; // [{aircraftId, x, y, w, h, acX, acY}]
let simulationAircraftFreeTextIconBounds = []; // [{aircraftId, x, y, w, h}]
let simulationAircraftAlvTextBounds = []; // [{aircraftId, x, y, w, h}]
let simulationAircraftXlvTextBounds = []; // [{aircraftId, x, y, w, h}]
let simulationAircraftCallsignTextBounds = []; // [{aircraftId, x, y, w, h}]
let simulationAircraftSpeedTextBounds = []; // [{aircraftId, x, y, w, h}]
let simulationAircraftRwyTextBounds = []; // [{aircraftId, x, y, w, h}]
let simulationIsDraggingAircraftLabel = false;
let simulationDraggingAircraftId = null;
let simulationLabelDragAnchorX = 0;
let simulationLabelDragAnchorY = 0;
/** Coalesce canvas redraws during label drag to one per animation frame (reduces jank with many aircraft). */
let simulationLabelDragDrawRafId = null;
let simulationHoveredAircraftLabelId = null;
let simulationLabelZOrder = []; // aircraftId[] (last = topmost)
let simulationAircraftScreenStates = []; // [{aircraftId, x, y, lat, lon}]
/** Left-click selection on aircraft symbol (not label); ring drawn per SIM settings. */
let simulationSelectedAircraftId = null;

const ADVANCED_LABEL_POS_KEY = 'atc_sim_advanced_label_pos_v1';

function clampAdvancedLabelPanelToViewport(panel) {
    if (!panel || panel.style.display === 'none') return;
    const r = panel.getBoundingClientRect();
    let left = r.left;
    let top = r.top;
    const w = r.width;
    const h = r.height;
    if (!isFinite(w) || !isFinite(h) || w <= 0 || h <= 0) return;
    left = Math.max(8, Math.min(left, window.innerWidth - w - 8));
    top = Math.max(8, Math.min(top, window.innerHeight - h - 8));
    panel.style.left = `${left}px`;
    panel.style.top = `${top}px`;
}

function applyAdvancedLabelSavedPosition(panel) {
    if (!panel) return;
    panel.style.position = 'fixed';
    panel.style.zIndex = '1200';
    const raw = localStorage.getItem(ADVANCED_LABEL_POS_KEY);
    let left;
    let top;
    if (raw) {
        try {
            const p = JSON.parse(raw);
            left = Number(p.left);
            top = Number(p.top);
        } catch (e) {}
    }
    const place = () => {
        const w = panel.offsetWidth || 280;
        const h = panel.offsetHeight || 88;
        if (!isFinite(left) || !isFinite(top)) {
            left = Math.max(8, window.innerWidth - w - 16);
            top = 100;
        }
        left = Math.max(8, Math.min(left, window.innerWidth - w - 8));
        top = Math.max(8, Math.min(top, window.innerHeight - h - 8));
        panel.style.left = `${left}px`;
        panel.style.top = `${top}px`;
    };
    requestAnimationFrame(place);
}

function saveAdvancedLabelPosition(panel) {
    if (!panel) return;
    try {
        const r = panel.getBoundingClientRect();
        localStorage.setItem(ADVANCED_LABEL_POS_KEY, JSON.stringify({ left: r.left, top: r.top }));
    } catch (e) {}
}

function syncAdvancedLabelPanel() {
    const panel = document.getElementById('simulationAdvancedLabel');
    const flightEl = document.getElementById('simulationAdvancedLabelFlight');
    if (!panel) return;
    const simActive = document.getElementById('simulationModal')?.classList.contains('active');
    const id = simulationSelectedAircraftId;
    if (!simActive || id == null || !window.simulationData?.aircraft) {
        panel.style.display = 'none';
        panel.setAttribute('aria-hidden', 'true');
        return;
    }
    const ac = window.simulationData.aircraft.find(a => a && String(a.id) === String(id));
    if (!ac) {
        simulationSelectedAircraftId = null;
        panel.style.display = 'none';
        panel.setAttribute('aria-hidden', 'true');
        return;
    }
    const wasHidden = panel.style.display === 'none';
    const cs = (ac.callsign || '').toString().trim().toUpperCase() || '—';
    if (flightEl) flightEl.textContent = cs;
    panel.style.display = '';
    panel.setAttribute('aria-hidden', 'false');
    if (wasHidden) {
        requestAnimationFrame(() => applyAdvancedLabelSavedPosition(panel));
    }
    refreshAdvancedLabelPanelBody();
}

let advancedLabelResizeClampTimer = null;
function installAdvancedLabelPanelResizeClamp() {
    if (window._advancedLabelResizeClampInstalled) return;
    window._advancedLabelResizeClampInstalled = true;
    window.addEventListener('resize', () => {
        if (advancedLabelResizeClampTimer) clearTimeout(advancedLabelResizeClampTimer);
        advancedLabelResizeClampTimer = setTimeout(() => {
            const panel = document.getElementById('simulationAdvancedLabel');
            if (panel && panel.style.display !== 'none') clampAdvancedLabelPanelToViewport(panel);
        }, 80);
    });
}

function installAdvancedLabelPanelDrag() {
    const panel = document.getElementById('simulationAdvancedLabel');
    const header = document.getElementById('simulationAdvancedLabelHeader');
    if (!panel || !header || header._advLabelDragInstalled) return;
    header._advLabelDragInstalled = true;
    let drag = null;
    header.addEventListener('mousedown', (e) => {
        if (e.button !== 0) return;
        const r = panel.getBoundingClientRect();
        drag = { startX: e.clientX, startY: e.clientY, origLeft: r.left, origTop: r.top };
        e.preventDefault();
        e.stopPropagation();
        header.style.cursor = 'grabbing';
    });
    window.addEventListener('mousemove', (e) => {
        if (!drag) return;
        const dx = e.clientX - drag.startX;
        const dy = e.clientY - drag.startY;
        let left = drag.origLeft + dx;
        let top = drag.origTop + dy;
        const w = panel.offsetWidth || 280;
        const h = panel.offsetHeight || 88;
        left = Math.max(8, Math.min(left, window.innerWidth - w - 8));
        top = Math.max(8, Math.min(top, window.innerHeight - h - 8));
        panel.style.left = `${left}px`;
        panel.style.top = `${top}px`;
    });
    window.addEventListener('mouseup', () => {
        if (!drag) return;
        saveAdvancedLabelPosition(panel);
        drag = null;
        header.style.cursor = 'grab';
    });
}
let simulationTrajectoryAircraftIds = new Set(); // middle-click trajectory on: local to this browser (not session-synced)
let simulationTrajectoryEstimateBounds = []; // [{aircraftId, x, y, w, h}]
let simulationAircraftFreeTextById = {}; // { [aircraftId]: string } (runtime only)
let pendingSimulationFreeTextAircraftId = null;
let simulationAircraftHdgDctTextBounds = []; // [{aircraftId, x, y, w, h}]
let simulationIsSelectingHeading = false;
let simulationSelectingHeadingAircraftId = null;
let simulationHeadingSelectMouse = null; // {x, y} in canvas coords
let simulationSuppressNextContextMenu = false;
let simulationAlvPickerAircraftId = null;
let simulationAlvPickerOutsideHandler = null;
let simulationXlvPickerAircraftId = null;
let simulationXlvPickerOutsideHandler = null;
let simulationXlvProbeActive = false;
let simulationXlvProbeHoveredFl = null; // number (0..500, step 10)
let simulationXlvHoldProbeActive = false;
let simulationXlvHoldProbeSourceId = null;
let simulationXlvHoldProbeFl = null; // number (0..500, step 10)
let simulationSpeedPickerAircraftId = null;
let simulationSpeedPickerOutsideHandler = null;
let simulationDctPickerAircraftId = null;
let simulationDctPickerOutsideHandler = null;
// DCT path drawing (DL mode): right-click on DCT starts; left-click adds points or rejoin on trajectory waypoint (rejoin with zero points = DCT from current position to that waypoint)
let simulationDctPathDrawingAircraftId = null;
let simulationDctPathPoints = []; // [{ lat, lon, name? }]
let simulationDctPathMouse = null; // { x, y } canvas coords
// When user clicks a waypoint in DCT path mode: if waypoint is on a declared route, show prev/next segments (clickable)
let simulationDctRouteLookup = null; // { center: { id, lat, lon, name }, segments: [ { target: { id, lat, lon, name }, routeKeys: string[] }, ... ] }
let simulationDctRouteLookupSegments = []; // [{ type, x1, y1, x2, y2, routeKeys }] for hit-test and popup
let simulationDctRouteLookupHoveredSegmentIndex = null; // index into simulationDctRouteLookupSegments when mouse over a segment
let simulationRwyPickerAircraftId = null;
let simulationRwyPickerOutsideHandler = null;
let simulationFlightStatusPopupAircraftId = null;
let simulationFlightStatusPopupOutsideHandler = null;
const MEASUREMENT_COLORS = [
    '#00A3FF', // sky blue
    '#22C55E', // green
    '#A78BFA', // purple
    '#FACC15', // yellow
    '#2DD4BF', // teal
    '#60A5FA', // blue
    '#C4B5FD'  // light purple
];
let measurementColorCounter = 0;
let activeMeasurementColor = null;

// Label setup editor state (not persisted)
let simulationLoadedLabelSetupId = '';
let simulationLoadedLabelSetupName = '';

// Landing rollout (runway only): after passing runway point, hide label/leaderline, slow to stop, then remove.
// Stored per-aircraft as `ac.landingRollout`.

// Simulation debug log (runtime only)
let simulationDebugLogEntries = []; // [{tSec:number, kind:string, aircraftId:string, callsign:string, msg:string, data?:object}]
let simulationDebugLogIntervalId = null;
const SIM_DEBUG_LOG_MAX = 2000;

function getSimulationAircraftIdent(ac) {
    if (!ac) return { aircraftId: '', callsign: '' };
    const aircraftId = (ac.id != null) ? String(ac.id) : '';
    const callsign = (ac.callsign != null) ? String(ac.callsign).trim().toUpperCase() : '';
    return { aircraftId, callsign };
}

function pushSimulationDebugLog(kind, ac, msg, data = null) {
    try {
        const tSec = getSimulationClockSeconds();
        const ident = getSimulationAircraftIdent(ac);
        const entry = {
            tSec,
            kind: (kind || '').toString().trim().toUpperCase() || 'LOG',
            aircraftId: ident.aircraftId,
            callsign: ident.callsign,
            msg: (msg || '').toString(),
            data: (data && typeof data === 'object') ? data : null
        };
        simulationDebugLogEntries.push(entry);
        if (simulationDebugLogEntries.length > SIM_DEBUG_LOG_MAX) {
            simulationDebugLogEntries.splice(0, simulationDebugLogEntries.length - SIM_DEBUG_LOG_MAX);
        }
        // Live refresh if the modal is open.
        try {
            const m = document.getElementById('simulationDebugLogModal');
            if (m && m.classList.contains('active')) {
                renderSimulationDebugLogToTextarea(true);
            }
        } catch (e2) {}
    } catch (e) {}
}

function buildSimulationDebugLogText() {
    const lines = [];
    for (const e of simulationDebugLogEntries) {
        if (!e) continue;
        const ts = formatHHMMSS(e.tSec);
        const who = (e.callsign || e.aircraftId) ? `${(e.callsign || '').padEnd(8, ' ')}${e.aircraftId ? ` (${e.aircraftId})` : ''}`.trim() : '';
        const prefix = `[${ts}] ${String(e.kind || 'LOG').padEnd(3, ' ')}`;
        const mid = who ? ` ${who}:` : '';
        const msg = (e.msg || '').toString();
        lines.push(`${prefix}${mid} ${msg}`.trimEnd());
    }
    return lines.join('\n');
}

function renderSimulationDebugLogToTextarea(scrollToBottom = false) {
    const ta = document.getElementById('simulationDebugLogText');
    if (!ta) return;
    const txt = buildSimulationDebugLogText();
    ta.value = txt;
    if (scrollToBottom) {
        ta.scrollTop = ta.scrollHeight;
    }
}

function openSimulationDebugLogModal() {
    renderSimulationDebugLogToTextarea(true);
    openModal('simulationDebugLogModal');
    if (simulationDebugLogIntervalId) clearInterval(simulationDebugLogIntervalId);
    simulationDebugLogIntervalId = setInterval(() => {
        try {
            const m = document.getElementById('simulationDebugLogModal');
            if (!m || !m.classList.contains('active')) return;
            renderSimulationDebugLogToTextarea(false);
        } catch (e) {}
    }, 500);
}

function closeSimulationDebugLogModal() {
    closeModal('simulationDebugLogModal');
    if (simulationDebugLogIntervalId) {
        clearInterval(simulationDebugLogIntervalId);
        simulationDebugLogIntervalId = null;
    }
}

async function copySimulationDebugLogToClipboard() {
    const txt = buildSimulationDebugLogText();
    try {
        if (navigator.clipboard && navigator.clipboard.writeText) {
            await navigator.clipboard.writeText(txt);
            pushSimulationDebugLog('LOG', null, 'Debug log copied to clipboard');
            return true;
        }
    } catch (e) {}
    // Fallback
    try {
        const ta = document.getElementById('simulationDebugLogText');
        if (ta) {
            ta.focus();
            ta.select();
            document.execCommand('copy');
            pushSimulationDebugLog('LOG', null, 'Debug log copied to clipboard');
            return true;
        }
    } catch (e2) {}
    return false;
}

function getNextMeasurementColor() {
    const color = MEASUREMENT_COLORS[measurementColorCounter % MEASUREMENT_COLORS.length];
    measurementColorCounter += 1;
    return color;
}
let isDragging = false;
let dragStartX = 0;
let dragStartY = 0;
let dragStartPanX = 0;
let dragStartPanY = 0;

function isCenterWaypointName(name) {
    const n = (name || '').trim().toUpperCase();
    return n === 'CENTRE' || n === 'CENTER';
}

function clamp01(n) {
    if (!isFinite(n)) return 1;
    return Math.min(1, Math.max(0, n));
}

function getRouteKey(route, index) {
    if (route && (typeof route.id === 'string' || typeof route.id === 'number')) {
        return String(route.id);
    }
    if (route && typeof route.name === 'string' && route.name.trim()) {
        return `name:${route.name.trim()}`;
    }
    return `idx:${index}`;
}

// Resolve route key(s) to display names for popup. Returns array of unique names.
function getRouteDisplayNames(routeKeys) {
    if (!routeKeys || !Array.isArray(routeKeys)) return [];
    const simData = window.simulationData;
    if (!simData || !Array.isArray(simData.routes)) return [];
    const names = [];
    const seen = new Set();
    for (let idx = 0; idx < simData.routes.length; idx++) {
        const route = simData.routes[idx];
        const key = getRouteKey(route, idx);
        if (routeKeys.indexOf(key) >= 0 && route) {
            const name = (route.name && String(route.name).trim()) ? String(route.name).trim() : `Route ${idx + 1}`;
            if (!seen.has(name)) { seen.add(name); names.push(name); }
        }
    }
    return names;
}

// Set of waypoint names (uppercase) from an aircraft's trajectory (ac.points). Used for same/crossing route probing.
function waypointNameSetFromAircraft(ac) {
    const set = new Set();
    if (!ac || !Array.isArray(ac.points)) return set;
    for (const p of ac.points) {
        if (!p) continue;
        const n = (p.name || '').toString().trim();
        if (n.length > 0) set.add(n.toUpperCase());
    }
    return set;
}

// Find route object and index by route key. Returns { route, index } or null.
function getRouteByKey(routeKey) {
    const simData = window.simulationData;
    if (!simData || !Array.isArray(simData.routes)) return null;
    for (let idx = 0; idx < simData.routes.length; idx++) {
        const route = simData.routes[idx];
        if (getRouteKey(route, idx) === routeKey) return { route, index: idx };
    }
    return null;
}

let dctRouteNamesPopupEl = null;
let dctRouteNamesPopupClose = null;
let dctRouteNamesPopupEscape = null;

// Called when user clicks a route name in the arrow popup: close routes popup and show Route-End popup.
function onDctRouteNameClicked(routeKey, routeName, center, target, clientX, clientY) {
    hideDctRouteNamesPopup();
    if (center && target && routeKey) showRouteEndPopup(routeKey, center, target, clientX, clientY);
}

function showRouteEndPopup(routeKey, center, target, clientX, clientY) {
    const found = getRouteByKey(routeKey);
    if (!found || !found.route || !Array.isArray(found.route.waypointIds)) return;
    const waypointIds = found.route.waypointIds;
    const simWaypoints = window.simulationData?.waypoints || [];
    const wpById = new Map(simWaypoints.filter(w => w && w.id).map(w => [w.id, w]));
    const centerIdx = waypointIds.indexOf(center.id);
    const targetIdx = waypointIds.indexOf(target.id);
    if (centerIdx < 0 || targetIdx < 0) return;
    let routeEndWaypoints = [];
    if (targetIdx === centerIdx - 1) {
        for (let i = centerIdx - 1; i >= 0; i--) {
            const w = wpById.get(waypointIds[i]);
            if (w && isFinite(w.latitude) && isFinite(w.longitude)) {
                routeEndWaypoints.push({
                    lat: w.latitude,
                    lon: w.longitude,
                    name: (w.name && String(w.name).trim()) ? String(w.name).trim().toUpperCase() : ''
                });
            }
        }
    } else if (targetIdx === centerIdx + 1) {
        for (let i = centerIdx + 1; i < waypointIds.length; i++) {
            const w = wpById.get(waypointIds[i]);
            if (w && isFinite(w.latitude) && isFinite(w.longitude)) {
                routeEndWaypoints.push({
                    lat: w.latitude,
                    lon: w.longitude,
                    name: (w.name && String(w.name).trim()) ? String(w.name).trim().toUpperCase() : ''
                });
            }
        }
    }
    if (!routeEndWaypoints.length) return;
    const canvasWrap = document.getElementById('simulationCanvas');
    if (!canvasWrap) return;
    const r = canvasWrap.getBoundingClientRect();
    const offsetX = 12;
    const offsetY = 8;
    dctRouteNamesPopupEl = document.createElement('div');
    dctRouteNamesPopupEl.className = 'sim-alv-picker sim-dct-picker';
    dctRouteNamesPopupEl.setAttribute('id', 'dctRouteEndPopup');
    dctRouteNamesPopupEl.style.display = 'block';
    dctRouteNamesPopupEl.style.left = '0';
    dctRouteNamesPopupEl.style.top = '0';
    dctRouteNamesPopupEl.style.zIndex = '100';
    dctRouteNamesPopupEl._routeEndWaypoints = routeEndWaypoints;
    const header = document.createElement('div');
    header.className = 'sim-alv-picker-header';
    header.textContent = 'Route-End';
    dctRouteNamesPopupEl.appendChild(header);
    const list = document.createElement('div');
    list.className = 'sim-alv-picker-list';
    routeEndWaypoints.forEach((wp, idx) => {
        const item = document.createElement('div');
        item.className = 'sim-alv-item';
        item.textContent = wp.name || `WP${idx + 1}`;
        item.dataset.routeEndIndex = String(idx);
        item.addEventListener('mousedown', (e) => {
            e.preventDefault();
            e.stopPropagation();
            const waypoints = dctRouteNamesPopupEl._routeEndWaypoints;
            if (!waypoints || !Array.isArray(waypoints)) return;
            const clickIdx = parseInt(item.dataset.routeEndIndex, 10);
            if (!Number.isFinite(clickIdx) || clickIdx < 0) return;
            const acId = simulationDctPathDrawingAircraftId;
            const ac = acId && window.simulationData && Array.isArray(window.simulationData.aircraft)
                ? window.simulationData.aircraft.find(a => a && a.id === acId) : null;
            if (!ac) { hideDctRouteNamesPopup(); return; }
            const segmentUpToClicked = waypoints.slice(0, clickIdx + 1);
            const userPath = Array.isArray(simulationDctPathPoints) ? simulationDctPathPoints.map(p => ({
                lat: Number(p.lat),
                lon: Number(p.lon),
                name: (p.name && String(p.name).trim()) ? String(p.name).trim() : null
            })) : [];
            const fullPath = userPath.concat(segmentUpToClicked);
            if (isJoinerPpClient()) {
                const pathSnap = fullPath.map(p => ({
                    lat: Number(p.lat),
                    lon: Number(p.lon),
                    name: (p.name && String(p.name).trim()) ? String(p.name).trim().toUpperCase() : ''
                }));
                ppJoinerPostLateralCommand(ac.id, { type: 'APPLY_PATH', pathPoints: pathSnap });
            } else {
                applyPathToAircraft(ac, fullPath);
            }
            cancelDctPathMode();
            hideDctRouteNamesPopup();
            drawSimulationCanvas();
        });
        list.appendChild(item);
    });
    dctRouteNamesPopupEl.appendChild(list);
    canvasWrap.appendChild(dctRouteNamesPopupEl);
    const pw = dctRouteNamesPopupEl.offsetWidth || 160;
    const ph = dctRouteNamesPopupEl.offsetHeight || 120;
    let left = clientX - r.left + offsetX;
    let top = clientY - r.top + offsetY;
    if (left + pw > r.width) left = r.width - pw - 4;
    if (left < 4) left = 4;
    if (top + ph > r.height) top = r.height - ph - 4;
    if (top < 4) top = 4;
    dctRouteNamesPopupEl.style.left = `${left}px`;
    dctRouteNamesPopupEl.style.top = `${top}px`;
    dctRouteNamesPopupEscape = (e) => { if (e.key === 'Escape') hideDctRouteNamesPopup(); };
    document.addEventListener('keydown', dctRouteNamesPopupEscape);
    dctRouteNamesPopupClose = (e) => {
        if (dctRouteNamesPopupEl && e.target && !dctRouteNamesPopupEl.contains(e.target)) hideDctRouteNamesPopup();
    };
    setTimeout(() => document.addEventListener('mousedown', dctRouteNamesPopupClose, true), 0);
}

function showDctRouteNamesPopup(routeKeys, clientX, clientY, center, target) {
    hideDctRouteNamesPopup();
    if (!routeKeys || !routeKeys.length) return;
    const canvasWrap = document.getElementById('simulationCanvas');
    if (!canvasWrap) return;
    const container = canvasWrap;
    const r = canvasWrap.getBoundingClientRect();
    const offsetX = 12;
    const offsetY = 8;
    dctRouteNamesPopupEl = document.createElement('div');
    dctRouteNamesPopupEl.className = 'sim-alv-picker sim-dct-picker';
    dctRouteNamesPopupEl.setAttribute('id', 'dctRouteNamesPopup');
    dctRouteNamesPopupEl.style.display = 'block';
    dctRouteNamesPopupEl.style.left = '0';
    dctRouteNamesPopupEl.style.top = '0';
    dctRouteNamesPopupEl.style.zIndex = '100';
    if (center) dctRouteNamesPopupEl._center = center;
    if (target) dctRouteNamesPopupEl._target = target;
    const header = document.createElement('div');
    header.className = 'sim-alv-picker-header';
    header.textContent = 'Routes';
    dctRouteNamesPopupEl.appendChild(header);
    const list = document.createElement('div');
    list.className = 'sim-alv-picker-list';
    routeKeys.forEach((routeKey) => {
        const names = getRouteDisplayNames([routeKey]);
        const routeName = names.length ? names[0] : routeKey;
        const item = document.createElement('div');
        item.className = 'sim-alv-item';
        item.textContent = routeName;
        item.dataset.routeKey = routeKey;
        item.dataset.routeName = routeName;
        item.addEventListener('mousedown', (e) => {
            e.preventDefault();
            e.stopPropagation();
            const cen = dctRouteNamesPopupEl._center;
            const tgt = dctRouteNamesPopupEl._target;
            try { onDctRouteNameClicked(routeKey, routeName, cen, tgt, e.clientX, e.clientY); } catch (err) {}
        });
        list.appendChild(item);
    });
    dctRouteNamesPopupEl.appendChild(list);
    container.appendChild(dctRouteNamesPopupEl);
    const pw = dctRouteNamesPopupEl.offsetWidth || 160;
    const ph = dctRouteNamesPopupEl.offsetHeight || 120;
    let left = clientX - r.left + offsetX;
    let top = clientY - r.top + offsetY;
    if (left + pw > r.width) left = r.width - pw - 4;
    if (left < 4) left = 4;
    if (top + ph > r.height) top = r.height - ph - 4;
    if (top < 4) top = 4;
    dctRouteNamesPopupEl.style.left = `${left}px`;
    dctRouteNamesPopupEl.style.top = `${top}px`;
    dctRouteNamesPopupEscape = (e) => { if (e.key === 'Escape') hideDctRouteNamesPopup(); };
    document.addEventListener('keydown', dctRouteNamesPopupEscape);
    dctRouteNamesPopupClose = (e) => {
        if (dctRouteNamesPopupEl && e.target && !dctRouteNamesPopupEl.contains(e.target)) hideDctRouteNamesPopup();
    };
    setTimeout(() => document.addEventListener('mousedown', dctRouteNamesPopupClose, true), 0);
}

function hideDctRouteNamesPopup() {
    if (dctRouteNamesPopupEl && dctRouteNamesPopupEl.parentNode) {
        dctRouteNamesPopupEl.parentNode.removeChild(dctRouteNamesPopupEl);
        dctRouteNamesPopupEl = null;
    }
    if (dctRouteNamesPopupClose) {
        document.removeEventListener('mousedown', dctRouteNamesPopupClose, true);
        dctRouteNamesPopupClose = null;
    }
    if (dctRouteNamesPopupEscape) {
        document.removeEventListener('keydown', dctRouteNamesPopupEscape);
        dctRouteNamesPopupEscape = null;
    }
}

// All unique directions (prev/next) at this waypoint across all routes; each direction has list of route keys.
// Returns { center: { id, lat, lon, name }, segments: [ { target: { id, lat, lon, name }, routeKeys: string[] }, ... ] }.
function findAllRouteDirections(waypointId) {
    const simData = window.simulationData;
    if (!simData || !Array.isArray(simData.routes)) return null;
    const simWaypoints = simData.waypoints || [];
    const wpById = new Map(simWaypoints.filter(w => w && w.id).map(w => [w.id, w]));
    const toWp = (id) => {
        const w = wpById.get(id);
        if (!w || !isFinite(w.latitude) || !isFinite(w.longitude)) return null;
        return { id: w.id, lat: w.latitude, lon: w.longitude, name: (w.name || '').toString().trim().toUpperCase() || null };
    };
    const centerWp = wpById.get(waypointId);
    if (!centerWp || !isFinite(centerWp.latitude) || !isFinite(centerWp.longitude)) return null;
    const center = { id: centerWp.id, lat: centerWp.latitude, lon: centerWp.longitude, name: (centerWp.name || '').toString().trim().toUpperCase() || null };
    const dirMap = new Map(); // key = target id (or lat,lon string) -> { target, routeKeys }
    const keyOf = (wp) => wp.id != null ? String(wp.id) : `${wp.lat},${wp.lon}`;
    for (let idx = 0; idx < simData.routes.length; idx++) {
        const route = simData.routes[idx];
        if (!route || !Array.isArray(route.waypointIds)) continue;
        const i = route.waypointIds.indexOf(waypointId);
        if (i < 0) continue;
        const routeKey = getRouteKey(route, idx);
        const prev = i > 0 ? toWp(route.waypointIds[i - 1]) : null;
        const next = i < route.waypointIds.length - 1 ? toWp(route.waypointIds[i + 1]) : null;
        if (prev) {
            const k = keyOf(prev);
            if (!dirMap.has(k)) dirMap.set(k, { target: prev, routeKeys: [] });
            dirMap.get(k).routeKeys.push(routeKey);
        }
        if (next) {
            const k = keyOf(next);
            if (!dirMap.has(k)) dirMap.set(k, { target: next, routeKeys: [] });
            dirMap.get(k).routeKeys.push(routeKey);
        }
    }
    const segments = Array.from(dirMap.values());
    if (!segments.length) return null;
    return { center, segments };
}

// Distance from point (px, py) to line segment (x1,y1)-(x2,y2) in pixels.
function distanceToSegment(px, py, x1, y1, x2, y2) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const lenSq = dx * dx + dy * dy;
    if (lenSq === 0) return Math.hypot(px - x1, py - y1);
    let t = ((px - x1) * dx + (py - y1) * dy) / lenSq;
    t = Math.max(0, Math.min(1, t));
    const qx = x1 + t * dx;
    const qy = y1 + t * dy;
    return Math.hypot(px - qx, py - qy);
}

// Resolve (lat, lon) or name to a sector waypoint for route lookup. Returns { id, lat, lon, name } or null.
function getSectorWaypointForRouteLookup(lat, lon, name) {
    const simWaypoints = window.simulationData?.waypoints || [];
    const nameNorm = (name && String(name).trim().toUpperCase()) || null;
    const POS_EPS = 1e-5;
    for (const w of simWaypoints) {
        if (!w || !w.id || !isFinite(w.latitude) || !isFinite(w.longitude)) continue;
        if (lat != null && lon != null && Math.abs(w.latitude - lat) < POS_EPS && Math.abs(w.longitude - lon) < POS_EPS)
            return { id: w.id, lat: w.latitude, lon: w.longitude, name: (w.name || '').toString().trim().toUpperCase() || null };
        if (nameNorm && (w.name || '').toString().trim().toUpperCase() === nameNorm)
            return { id: w.id, lat: w.latitude, lon: w.longitude, name: nameNorm };
    }
    return null;
}

function loadSimulationMap() {
    try {
        const raw = localStorage.getItem(SIM_MAP_STORAGE_KEY);
        if (!raw) return;
        const parsed = JSON.parse(raw);
        if (!parsed || typeof parsed !== 'object') return;
        simulationMap = {
            waypointNames: {
                enabled: !!(parsed.waypointNames?.enabled ?? SIM_MAP_DEFAULTS.waypointNames.enabled),
                size: Math.min(48, Math.max(6, parseInt(parsed.waypointNames?.size ?? SIM_MAP_DEFAULTS.waypointNames.size, 10) || SIM_MAP_DEFAULTS.waypointNames.size))
            },
            waypointTriangles: {
                enabled: !!(parsed.waypointTriangles?.enabled ?? SIM_MAP_DEFAULTS.waypointTriangles.enabled),
                size: Math.min(60, Math.max(2, parseInt(parsed.waypointTriangles?.size ?? SIM_MAP_DEFAULTS.waypointTriangles.size, 10) || SIM_MAP_DEFAULTS.waypointTriangles.size))
            },
            labelSize: Math.min(24, Math.max(8, parseInt(parsed.labelSize ?? SIM_MAP_DEFAULTS.labelSize, 10) || SIM_MAP_DEFAULTS.labelSize)),
            routes: {
                enabled: !!(parsed.routes?.enabled ?? SIM_MAP_DEFAULTS.routes.enabled),
                selectedKeys: Array.isArray(parsed.routes?.selectedKeys) ? parsed.routes.selectedKeys.map(String) : null
            },
            boundaries: {
                enabled: !!(parsed.boundaries?.enabled ?? SIM_MAP_DEFAULTS.boundaries.enabled)
            },
            latLonLines: {
                enabled: !!(parsed.latLonLines?.enabled ?? SIM_MAP_DEFAULTS.latLonLines.enabled)
            },
            centerWaypoint: {
                enabled: !!(parsed.centerWaypoint?.enabled ?? SIM_MAP_DEFAULTS.centerWaypoint.enabled)
            },
            airports: {
                enabled: !!(parsed.airports?.enabled ?? SIM_MAP_DEFAULTS.airports.enabled),
                selectedIcaos: Array.isArray(parsed.airports?.selectedIcaos) ? parsed.airports.selectedIcaos.map(String) : null
            },
            runways: {
                enabled: !!(parsed.runways?.enabled ?? SIM_MAP_DEFAULTS.runways.enabled),
                selectedKeys: Array.isArray(parsed.runways?.selectedKeys) ? parsed.runways.selectedKeys.map(String) : null
            }
        };
    } catch (e) {
        // ignore
    }
}

function loadSimulationSettings() {
    try {
        const raw = localStorage.getItem(SIM_SETTINGS_STORAGE_KEY);
        if (raw) {
            const obj = JSON.parse(raw);
            if (obj && typeof obj === 'object') {
                simulationSettings = { ...SIM_SETTINGS_DEFAULTS, ...obj };
            } else {
                simulationSettings = JSON.parse(JSON.stringify(SIM_SETTINGS_DEFAULTS));
            }
        } else {
            simulationSettings = JSON.parse(JSON.stringify(SIM_SETTINGS_DEFAULTS));
        }
    } catch (e) {
        simulationSettings = JSON.parse(JSON.stringify(SIM_SETTINGS_DEFAULTS));
    }

    // sanitize
    const v = parseInt(simulationSettings.radarUpdateSeconds, 10);
    simulationSettings.radarUpdateSeconds = (Number.isFinite(v) && v >= 1 && v <= 60) ? v : SIM_SETTINGS_DEFAULTS.radarUpdateSeconds;

    const hd = parseInt(simulationSettings.historyDots, 10);
    simulationSettings.historyDots = (Number.isFinite(hd) && hd >= 0 && hd <= 7) ? hd : SIM_SETTINGS_DEFAULTS.historyDots;

    simulationSettings.spvEnabled = !!(simulationSettings.spvEnabled ?? SIM_SETTINGS_DEFAULTS.spvEnabled);
    const spv = parseInt(simulationSettings.spvMinutes, 10);
    simulationSettings.spvMinutes = (Number.isFinite(spv) && spv >= 0 && spv <= 60) ? spv : SIM_SETTINGS_DEFAULTS.spvMinutes;

    simulationSettings.ttsEnabled = !!(simulationSettings.ttsEnabled ?? SIM_SETTINGS_DEFAULTS.ttsEnabled);

    const tdm = (simulationSettings.trajectoryDisplayMode || SIM_SETTINGS_DEFAULTS.trajectoryDisplayMode).toString().toLowerCase();
    simulationSettings.trajectoryDisplayMode = (tdm === 'turn_radius' || tdm === 'point_to_point') ? tdm : SIM_SETTINGS_DEFAULTS.trajectoryDisplayMode;

    const tsl = (simulationSettings.trajectoryShowLabels || SIM_SETTINGS_DEFAULTS.trajectoryShowLabels).toString().toLowerCase();
    simulationSettings.trajectoryShowLabels = (tsl === 'estimates_only' || tsl === 'estimates_and_fl') ? tsl : SIM_SETTINGS_DEFAULTS.trajectoryShowLabels;

    const zs = parseInt(simulationSettings.zoomSensitivity, 10);
    simulationSettings.zoomSensitivity = (Number.isFinite(zs) && zs >= 1 && zs <= 10) ? zs : SIM_SETTINGS_DEFAULTS.zoomSensitivity;

    const lmb = (simulationSettings.labelMoveButton || SIM_SETTINGS_DEFAULTS.labelMoveButton).toString().toLowerCase();
    simulationSettings.labelMoveButton = (lmb === 'middle' || lmb === 'right' || lmb === 'left') ? lmb : SIM_SETTINGS_DEFAULTS.labelMoveButton;

    const hsi = parseInt(simulationSettings.headingSelectIncrement, 10);
    simulationSettings.headingSelectIncrement = (hsi === 1 || hsi === 5 || hsi === 10) ? hsi : SIM_SETTINGS_DEFAULTS.headingSelectIncrement;

    const md = parseInt(simulationSettings.minLocApproachDistNm, 10);
    simulationSettings.minLocApproachDistNm = (Number.isFinite(md) && md >= 1 && md <= 15) ? md : SIM_SETTINGS_DEFAULTS.minLocApproachDistNm;

    const plm = (simulationSettings.probingLevelMode || SIM_SETTINGS_DEFAULTS.probingLevelMode).toString().toLowerCase();
    simulationSettings.probingLevelMode = (plm === 'on' || plm === 'same_route' || plm === 'same_crossing_routes' || plm === 'off') ? plm : SIM_SETTINGS_DEFAULTS.probingLevelMode;

    const isHex6 = (s) => /^#[0-9a-fA-F]{6}$/.test((s || '').toString().trim());
    simulationSettings.probingHighlightColor = isHex6(simulationSettings.probingHighlightColor)
        ? simulationSettings.probingHighlightColor
        : SIM_SETTINGS_DEFAULTS.probingHighlightColor;
    simulationSettings.probingDimColor = isHex6(simulationSettings.probingDimColor)
        ? simulationSettings.probingDimColor
        : SIM_SETTINGS_DEFAULTS.probingDimColor;

    simulationSettings.selectedAircraftRingColor = isHex6(simulationSettings.selectedAircraftRingColor)
        ? simulationSettings.selectedAircraftRingColor
        : SIM_SETTINGS_DEFAULTS.selectedAircraftRingColor;
    const ringT = parseInt(simulationSettings.selectedAircraftRingThicknessPx, 10);
    simulationSettings.selectedAircraftRingThicknessPx = (Number.isFinite(ringT) && ringT >= 1 && ringT <= 12)
        ? ringT
        : SIM_SETTINGS_DEFAULTS.selectedAircraftRingThicknessPx;

    const mergedFsc = {};
    const srcFsc = simulationSettings.flightStatusColors;
    for (const key of FLIGHT_STATUS_FST_KEYS) {
        const def = SIM_SETTINGS_DEFAULTS.flightStatusColors[key];
        const row = srcFsc && typeof srcFsc === 'object' ? srcFsc[key] : null;
        mergedFsc[key] = {
            primary: isHex6(row?.primary) ? row.primary : def.primary,
            secondary: isHex6(row?.secondary) ? row.secondary : def.secondary
        };
    }
    simulationSettings.flightStatusColors = mergedFsc;

    const stcaNm = parseFloat(simulationSettings.stcaGeneralNm, 10);
    simulationSettings.stcaGeneralNm = (Number.isFinite(stcaNm) && stcaNm >= 0) ? stcaNm : SIM_SETTINGS_DEFAULTS.stcaGeneralNm;
    const stcaSec = parseInt(simulationSettings.stcaLookAheadSeconds, 10);
    simulationSettings.stcaLookAheadSeconds = (Number.isFinite(stcaSec) && stcaSec >= 1) ? stcaSec : SIM_SETTINGS_DEFAULTS.stcaLookAheadSeconds;
    const stcaType = (simulationSettings.stcaType || SIM_SETTINGS_DEFAULTS.stcaType).toString().toLowerCase();
    simulationSettings.stcaType = (stcaType === 'on_trajectory' || stcaType === 'on_track_and_trajectory' || stcaType === 'on_track') ? stcaType : SIM_SETTINGS_DEFAULTS.stcaType;
    const stcaShowTrigger = (simulationSettings.stcaShowTrigger || SIM_SETTINGS_DEFAULTS.stcaShowTrigger).toString().toLowerCase();
    simulationSettings.stcaShowTrigger = (stcaShowTrigger === 'on' || stcaShowTrigger === 'off') ? stcaShowTrigger : SIM_SETTINGS_DEFAULTS.stcaShowTrigger;

    // label setup + layout
    simulationSettings.labelSetupId = (simulationSettings.labelSetupId || '').toString();
    const layout = Array.isArray(simulationSettings.labelLayout) ? simulationSettings.labelLayout : null;
    // Back-compat: previously was an array of 5 row objects => treat as first column
    if (layout && layout.length === 5 && !Array.isArray(layout[0])) {
        const migrated = JSON.parse(JSON.stringify(SIM_SETTINGS_DEFAULTS.labelLayout));
        for (let r = 0; r < 5; r++) {
            migrated[r][0].field = (layout[r]?.field || '').toString();
            migrated[r][0].freeText = (layout[r]?.freeText || '').toString();
        }
        simulationSettings.labelLayout = migrated;
    } else if (!layout || layout.length !== 5 || !layout.every(row => Array.isArray(row) && row.length === 5)) {
        simulationSettings.labelLayout = JSON.parse(JSON.stringify(SIM_SETTINGS_DEFAULTS.labelLayout));
    } else {
        simulationSettings.labelLayout = layout.map(row => row.map(cell => ({
            field: (cell?.field || '').toString(),
            freeText: (cell?.freeText || '').toString()
        })));
    }

    // If the user hasn't explicitly placed RWY yet, default it to 2nd item on first line,
    // and shift EXIT_WAYPOINT to 3rd (as requested).
    try {
        const hasRwy = simulationSettings.labelLayout.some(row => row.some(cell => (cell?.field || '') === 'RWY'));
        if (!hasRwy) {
            const row0 = simulationSettings.labelLayout[0];
            if (row0 && row0.length === 5) {
                // Find EXIT_WAYPOINT on row 0 if present
                const exitIdx = row0.findIndex(c => (c?.field || '') === 'EXIT_WAYPOINT');
                // Put RWY at col 1
                row0[1].field = 'RWY';
                row0[1].freeText = '';
                // If EXIT_WAYPOINT was at col 1, move it to col 2
                if (exitIdx === 1) {
                    row0[2].field = 'EXIT_WAYPOINT';
                    row0[2].freeText = '';
                }
            }
        }
    } catch (e) {}
}

function saveSimulationSettings() {
    try {
        localStorage.setItem(SIM_SETTINGS_STORAGE_KEY, JSON.stringify(simulationSettings));
    } catch (e) {}
}

// --- Sim settings presets (Load all / Save all) - stored on server, shared for all users ---
function collectCurrentSimPreset() {
    applySimulationSettingsFromControls();
    return {
        simulationSettings: JSON.parse(JSON.stringify(simulationSettings)),
        simulationMap: JSON.parse(JSON.stringify(simulationMap)),
        simulationStyle: JSON.parse(JSON.stringify(simulationStyle))
    };
}

function applySimPreset(preset) {
    const s = preset?.settings;
    if (!s || typeof s !== 'object') return;
    try {
        if (s.simulationSettings && typeof s.simulationSettings === 'object') {
            localStorage.setItem(SIM_SETTINGS_STORAGE_KEY, JSON.stringify(s.simulationSettings));
        }
        if (s.simulationMap && typeof s.simulationMap === 'object') {
            localStorage.setItem(SIM_MAP_STORAGE_KEY, JSON.stringify(s.simulationMap));
        }
        if (s.simulationStyle && typeof s.simulationStyle === 'object') {
            localStorage.setItem(SIM_STYLE_STORAGE_KEY, JSON.stringify(s.simulationStyle));
        }
        loadSimulationSettings();
        loadSimulationMap();
        loadSimulationStyle();
        syncSimulationSettingsControlsFromState();
        saveSimulationSettings();
        saveSimulationMap();
        saveSimulationStyle();
        updateSpvUi();
        if (document.getElementById('simulationModal')?.classList.contains('active')) {
            drawSimulationCanvas();
        }
    } catch (e) {}
}

function hasAnyLocalSimSettingsStorage() {
    try {
        return !!(
            localStorage.getItem(SIM_SETTINGS_STORAGE_KEY) ||
            localStorage.getItem(SIM_MAP_STORAGE_KEY) ||
            localStorage.getItem(SIM_STYLE_STORAGE_KEY)
        );
    } catch (e) {
        return false;
    }
}

function tryApplyDefaultSimSettingsPresetFromServer() {
    return fetch('/api/sim-settings-presets')
        .then((r) => r.json())
        .then((data) => {
            const presets = Array.isArray(data?.presets) ? data.presets : [];
            const preset = presets.find((p) => p && (String(p.name || '').trim() === 'Default_Settings' || p.id === 'default'));
            if (preset && preset.settings) {
                applySimPreset(preset);
            }
        })
        .catch(() => {});
}

function getFirstFlightStatusActionForAircraftId(aircraftId) {
    const ac = (window.simulationData?.aircraft || []).find((a) => a && a.id === aircraftId);
    if (!ac) return null;
    if (aircraftShowAssumeInFlightStatusMenu(ac) && !aircraftIsAsmActiveForCurrentUserContext(ac)) {
        return 'assume';
    }
    return 'transfer';
}

function runSimulationFlightStatusAction(aircraftId, action) {
    if (action === 'assume') {
        const ac2 = window.simulationData.aircraft.find((a) => a && a.id === aircraftId);
        if (!ac2) return;
        const ctx = getSimulationUserAtcSectorContext();
        if (ctx.mode !== 'single' || !ctx.sectorNameNorm) return;
        if (!aircraftShowAssumeInFlightStatusMenu(ac2)) return;
        const tinReceive = aircraftTransferInProgress(ac2) && !ac2.transferReceiverAssumed &&
            ctx.sectorNameNorm === ac2.transferToSectorNameNorm;
        const senderTouRollback = aircraftTransferInProgress(ac2) && !ac2.transferReceiverAssumed &&
            String(ctx.atcSectorId) === String(ac2.transferFromAtcSectorId);
        // Transferring sector (TOU): ASSUME cancels outbound handoff — clear transfer metadata for all clients; sender stays ASM.
        // Receiver (TIN) UI reverts to route-based FST (CIN/UIN/UOU) once transfer fields clear. If receiver already assumed
        // (transferReceiverAssumed), aircraftShowAssumeInFlightStatusMenu does not offer this path — unchanged behavior.
        // Edge: simultaneous ASSUME on both sides — last ATM patch wins; avoid testing two browsers on same aircraft id without sync.
        if (senderTouRollback) {
            if (_joinerAtmReceiverAssumeStickyByAid[String(ac2.id)]) {
                delete _joinerAtmReceiverAssumeStickyByAid[String(ac2.id)];
            }
            if (simulationJoinedSessionId) {
                _joinerAtmTouRollbackPendingByAid[String(ac2.id)] = true;
            }
            delete _joinerAtmOutboundTransferPostPendingByAid[String(ac2.id)];
            ac2.transferFromAtcSectorId = null;
            ac2.transferToSectorNameNorm = null;
            ac2.transferReceiverAssumed = false;
            ac2.exeFlightStatus = 'ASM';
            ac2.exeFlightStatusAtcSectorId = ctx.atcSectorId;
            try { ac2._cinFtCacheKey = null; } catch (e) {}
            clearAtmSectorSequenceCachesForAircraft(ac2);
            if (isJoinerAtmDisplayClient() && ac2._atmTrajectoryPatch && typeof ac2._atmTrajectoryPatch === 'object') {
                ac2._atmTrajectoryPatch.transferFromAtcSectorId = null;
                ac2._atmTrajectoryPatch.transferToSectorNameNorm = null;
                ac2._atmTrajectoryPatch.transferReceiverAssumed = false;
                ac2._atmTrajectoryPatch.exeFlightStatus = 'ASM';
                ac2._atmTrajectoryPatch.exeFlightStatusAtcSectorId = ctx.atcSectorId;
                try { ac2._atmTrajectoryPatchSig = atmTrajectoryPatchSignature(ac2._atmTrajectoryPatch); } catch (eP) {}
            }
            const rollbackPatch = {
                exeFlightStatus: 'ASM',
                exeFlightStatusAtcSectorId: ctx.atcSectorId,
                transferFromAtcSectorId: null,
                transferToSectorNameNorm: null,
                transferReceiverAssumed: false
            };
            try { postJoinerAtmTrajectoryVerticalFields(ac2, rollbackPatch); } catch (e2) {}
            try { syncJoinerExeAircraftPatchesFlightMetadataFromAircraft(ac2); } catch (eSync) {}
            try {
                if (simulationSessionId && !simulationJoinedSessionId) {
                    hostPushAtmTrajectoryPatchFromHostNow(ac2, { skipAtmFlightMetadataKeys: false });
                }
            } catch (eH) {}
            drawSimulationCanvas();
            return;
        }
        ac2.exeFlightStatus = 'ASM';
        ac2.exeFlightStatusAtcSectorId = ctx.atcSectorId;
        if (tinReceive) ac2.transferReceiverAssumed = true;
        if (tinReceive) {
            _joinerAtmReceiverAssumeStickyByAid[String(ac2.id)] = { exeFlightStatusAtcSectorId: ctx.atcSectorId };
        }
        if (isJoinerAtmDisplayClient() && ac2._atmTrajectoryPatch && typeof ac2._atmTrajectoryPatch === 'object') {
            ac2._atmTrajectoryPatch.exeFlightStatus = 'ASM';
            ac2._atmTrajectoryPatch.exeFlightStatusAtcSectorId = ctx.atcSectorId;
            if (tinReceive) ac2._atmTrajectoryPatch.transferReceiverAssumed = true;
            try { ac2._atmTrajectoryPatchSig = atmTrajectoryPatchSignature(ac2._atmTrajectoryPatch); } catch (eP) {}
        }
        try { ac2._cinFtCacheKey = null; } catch (e) {}
        const asmPatch = {
            exeFlightStatus: 'ASM',
            exeFlightStatusAtcSectorId: ctx.atcSectorId
        };
        if (tinReceive) asmPatch.transferReceiverAssumed = true;
        try { postJoinerAtmTrajectoryVerticalFields(ac2, asmPatch); } catch (e2) {}
        drawSimulationCanvas();
    } else if (action === 'transfer') {
        const ac2 = window.simulationData.aircraft.find((a) => a && a.id === aircraftId);
        if (!ac2) return;
        const ctx = getSimulationUserAtcSectorContext();
        if (ctx.mode !== 'single') return;
        if (aircraftTransferInProgress(ac2) && !ac2.transferReceiverAssumed) return;
        if (!aircraftIsRawAsmForCurrentUserContext(ac2)) return;
        const nextNm = getNextSectorNameNormAfterUserInSequence(ac2);
        if (!nextNm) return;
        delete _joinerAtmTouRollbackPendingByAid[String(ac2.id)];
        if (simulationJoinedSessionId) {
            _joinerAtmOutboundTransferPostPendingByAid[String(ac2.id)] = true;
        }
        ac2.transferFromAtcSectorId = ctx.atcSectorId;
        ac2.transferToSectorNameNorm = nextNm;
        ac2.transferReceiverAssumed = false;
        try { ac2._cinFtCacheKey = null; } catch (e3) {}
        try {
            postJoinerAtmTrajectoryVerticalFields(ac2, {
                transferFromAtcSectorId: ctx.atcSectorId,
                transferToSectorNameNorm: nextNm,
                transferReceiverAssumed: false
            });
        } catch (e4) {}
        drawSimulationCanvas();
    }
}

function fillLoadSimSettingsPresetsList() {
    const listEl = document.getElementById('loadSimSettingsPresetsList');
    const emptyEl = document.getElementById('loadSimSettingsPresetsEmpty');
    if (!listEl || !emptyEl) return;
    listEl.innerHTML = '';
    emptyEl.style.display = 'none';
    emptyEl.textContent = 'No saved presets yet. Use "Save all settings" to create one.';
    fetch('/api/sim-settings-presets')
        .then(r => r.json())
        .then(data => {
            const presets = Array.isArray(data?.presets) ? data.presets : [];
            if (!presets.length) {
                emptyEl.style.display = 'block';
                return;
            }
            presets.forEach((p) => {
                const li = document.createElement('li');
                li.className = 'sim-preset-row';
                const name = (p.name || 'Unnamed').trim() || 'Unnamed';
                const pid = (p.id || '').toString();
                const nameSpan = document.createElement('span');
                nameSpan.className = 'sim-preset-name';
                nameSpan.textContent = name;
                nameSpan.addEventListener('click', () => {
                    applySimPreset(p);
                    closeModal('loadSimSettingsPresetsModal');
                });
                const delBtn = document.createElement('button');
                delBtn.type = 'button';
                delBtn.className = 'btn btn-danger sim-preset-delete-btn';
                delBtn.textContent = 'Delete';
                delBtn.setAttribute('aria-label', `Delete preset ${name}`);
                delBtn.addEventListener('click', (ev) => {
                    ev.stopPropagation();
                    if (!confirm(`Delete saved preset "${name}"?`)) return;
                    fetch('/api/sim-settings-presets/' + encodeURIComponent(pid), { method: 'DELETE' })
                        .then((r) => r.json().then((body) => ({ ok: r.ok, status: r.status, body })))
                        .then(({ ok, body }) => {
                            if (ok && body && body.ok) {
                                fillLoadSimSettingsPresetsList();
                                return;
                            }
                            alert((body && body.error) || 'Could not delete preset.');
                        })
                        .catch(() => alert('Could not delete preset.'));
                });
                li.appendChild(nameSpan);
                li.appendChild(delBtn);
                listEl.appendChild(li);
            });
        })
        .catch(() => {
            emptyEl.style.display = 'block';
            emptyEl.textContent = 'Could not load presets from server.';
        });
}

function openLoadSimSettingsPresetsModal() {
    fillLoadSimSettingsPresetsList();
    openModal('loadSimSettingsPresetsModal');
}

function openSaveSimSettingsPresetModal() {
    const nameEl = document.getElementById('saveSimSettingsPresetName');
    if (nameEl) { nameEl.value = ''; nameEl.focus(); }
    openModal('saveSimSettingsPresetModal');
}

function updateSpvUi() {
    const valueEl = document.getElementById('spvValueText');
    if (!valueEl) return;
    if (!simulationSettings?.spvEnabled) {
        valueEl.textContent = 'OFF';
    } else {
        valueEl.textContent = String(Math.max(0, parseInt(simulationSettings.spvMinutes, 10) || 0));
    }
}

function isSimulationTtsSupported() {
    return (typeof window !== 'undefined') && ('speechSynthesis' in window) && (typeof SpeechSynthesisUtterance !== 'undefined');
}

let simulationTtsIsSpeaking = false;

function isSimulationTtsSpeakingNow() {
    try {
        if (!isSimulationTtsSupported()) return false;
        return !!(simulationTtsIsSpeaking || window.speechSynthesis.speaking);
    } catch (e) {
        return simulationTtsIsSpeaking;
    }
}

function simulationSpeakNow(text) {
    try {
        if (simulationOperationModeId !== 'DL' || simulationIsMonitorOnly) return;
        if (!simulationSettings?.ttsEnabled) return;
        if (!isSimulationTtsSupported()) return;
        try { window.speechSynthesis.resume(); } catch (e) {}
        window.speechSynthesis.cancel();
        const u = new SpeechSynthesisUtterance((text || '').toString());
        u.rate = 1;
        u.pitch = 1;
        u.volume = 1;
        u.onstart = () => { simulationTtsIsSpeaking = true; };
        u.onend = () => { simulationTtsIsSpeaking = false; };
        u.onerror = () => { simulationTtsIsSpeaking = false; };
        window.speechSynthesis.speak(u);
    } catch (e) {}
}

function getSimulationSpokenCallsign(callsignRaw) {
    const cs = (callsignRaw || '').toString().trim().toUpperCase().replace(/\s+/g, '');
    if (!cs) return '';
    const phon = (window.AVIATION_PHONETIC && typeof window.AVIATION_PHONETIC === 'object') ? window.AVIATION_PHONETIC : {};
    const airlines = (window.AIRLINE_CALLSIGNS && typeof window.AIRLINE_CALLSIGNS === 'object') ? window.AIRLINE_CALLSIGNS : {};

    const title = (w) => {
        const s = (w || '').toString();
        if (!s) return '';
        return s.charAt(0).toUpperCase() + s.slice(1);
    };

    const speakChar = (ch) => {
        const c = (ch || '').toString().toUpperCase();
        if (!c) return '';
        if (/[0-9]/.test(c)) return c; // digits spoken individually (e.g. "1 2 3")
        if (/[A-Z]/.test(c)) return (phon[c] || c.toLowerCase());
        return '';
    };

    const prefix = cs.slice(0, 3);
    const rest = cs.slice(3);
    if (/^[A-Z]{3}$/.test(prefix) && airlines[prefix]) {
        const airline = airlines[prefix];
        const restSpoken = rest.split('').map(speakChar).filter(Boolean).map(title).join(' ');
        return `${airline}${restSpoken ? ' ' + restSpoken : ''}`.trim();
    }

    return cs.split('').map(speakChar).filter(Boolean).map(title).join(' ').trim();
}

function getSimulationSpokenWaypointName(rawName) {
    const nm = (rawName || '').toString().trim().toUpperCase().replace(/\s+/g, '');
    if (!nm) return '';
    const phon = (window.AVIATION_PHONETIC && typeof window.AVIATION_PHONETIC === 'object') ? window.AVIATION_PHONETIC : {};
    const title = (w) => {
        const s = (w || '').toString();
        if (!s) return '';
        return s.charAt(0).toUpperCase() + s.slice(1);
    };
    // If exactly 5 letters (A-Z), pronounce as a word (not letter-by-letter).
    if (/^[A-Z]{5}$/.test(nm)) {
        return title(nm.toLowerCase());
    }
    const speakChar = (ch) => {
        const c = (ch || '').toString().toUpperCase();
        if (!c) return '';
        if (/[0-9]/.test(c)) return c;
        if (/[A-Z]/.test(c)) return title(phon[c] || c.toLowerCase());
        return '';
    };
    return nm.split('').map(speakChar).filter(Boolean).join(' ').trim();
}

function getSimulationSpokenApproachName(rawName) {
    const nm = (rawName || '').toString().trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (!nm) return '';

    const lettersSpaced = (s) => (s || '').split('').filter(ch => /[A-Z]/.test(ch)).join(' ').trim();
    const digitsSpaced = (s) => (s || '').split('').filter(ch => /[0-9]/.test(ch)).join(' ').trim();

    // Expected pattern: TYPE(3 letters) + RWY(2 digits) + optional side (R/L/C)
    const m = nm.match(/^([A-Z]{3})(\d{1,2})([LRC])?$/);
    if (m) {
        const typ = lettersSpaced(m[1]);
        const rwy = digitsSpaced(m[2].padStart(2, '0'));
        const side = (m[3] || '').toUpperCase();
        const sideSpoken = side === 'R' ? 'Right' : side === 'L' ? 'Left' : side === 'C' ? 'Center' : '';
        return `${typ}${rwy ? ' ' + rwy : ''}${sideSpoken ? ' ' + sideSpoken : ''}`.trim();
    }

    // Fallback: speak as letters/digits individually
    const parts = nm.split('').map(ch => {
        if (/[A-Z]/.test(ch)) return ch;
        if (/[0-9]/.test(ch)) return ch;
        return '';
    }).filter(Boolean);
    return parts.join(' ').trim();
}

function getSimulationTurnSide(fromDeg, toDeg) {
    const wrap360 = (deg) => {
        const d = Number(deg);
        if (!isFinite(d)) return null;
        return ((d % 360) + 360) % 360;
    };
    const a = wrap360(fromDeg);
    const b = wrap360(toDeg);
    if (a == null || b == null) return null;
    let d = b - a;
    while (d > 180) d -= 360;
    while (d < -180) d += 360;
    if (d > 0) return 'right';
    if (d < 0) return 'left';
    return null;
}

function signedHeadingDelta(fromDeg, toDeg) {
    const wrap360 = (deg) => {
        const d = Number(deg);
        if (!isFinite(d)) return null;
        return ((d % 360) + 360) % 360;
    };
    const a = wrap360(fromDeg);
    const b = wrap360(toDeg);
    if (a == null || b == null) return null;
    let d = b - a;
    while (d > 180) d -= 360;
    while (d < -180) d += 360;
    return d;
}

function smallestHeadingDeltaAbs(fromDeg, toDeg) {
    const wrap360 = (deg) => {
        const d = Number(deg);
        if (!isFinite(d)) return null;
        return ((d % 360) + 360) % 360;
    };
    const a = wrap360(fromDeg);
    const b = wrap360(toDeg);
    if (a == null || b == null) return null;
    let d = b - a;
    while (d > 180) d -= 360;
    while (d < -180) d += 360;
    return Math.abs(d);
}

function getSimulationSpokenKnots(kts) {
    const n = Math.max(0, Math.min(999, Math.round(Number(kts))));
    const digits = String(n).padStart(3, '0').split('').join(' ');
    return `${digits} knots`;
}

function getSimulationSpokenMach(mach) {
    const m = Number(mach);
    if (!isFinite(m)) return '';
    const s = m.toFixed(2); // e.g. "0.83"
    const parts = s.split('.');
    const after = (parts[1] || '').slice(0, 2);
    const digits = after.split('').join(' ').trim();
    return `Mach Point ${digits}`.trim();
}

function clearSimulationAircraftTtsQueue(ac) {
    try {
        if (!ac) return;
        if (ac._ttsReplyTimerId) {
            clearTimeout(ac._ttsReplyTimerId);
            ac._ttsReplyTimerId = null;
        }
        if (ac._ttsPumpTimerId) {
            clearTimeout(ac._ttsPumpTimerId);
            ac._ttsPumpTimerId = null;
        }
        ac._ttsPendingByType = null;
        ac._ttsPendingTypeOrder = null;
        ac._ttsInputInProgress = null; // Set<string>
        ac._ttsEarliestSpeakAtMs = null;
        ac._ttsLatestSpeakAtMs = null;
    } catch (e) {}
}

function isSimulationLabelHoveredForAircraftId(aircraftId) {
    const id = (aircraftId || '').toString();
    if (!id) return false;
    if (simulationHoveredAircraftLabelId && simulationHoveredAircraftLabelId === id) return true;
    if (simulationIsDraggingAircraftLabel && simulationDraggingAircraftId === id) return true;
    return false;
}

function bumpSimulationAircraftTtsDueTimes(ac) {
    if (!ac) return;
    const now = Date.now();
    ac._ttsEarliestSpeakAtMs = now + 2000;
    ac._ttsLatestSpeakAtMs = now + 5000;
}

function ensureSimulationAircraftTtsPump(ac) {
    try {
        if (!ac) return;
        if (simulationOperationModeId !== 'DL' || simulationIsMonitorOnly) return;
        if (!simulationSettings?.ttsEnabled) return;
        if (!isSimulationTtsSupported()) return;

        if (ac._ttsPumpTimerId) {
            clearTimeout(ac._ttsPumpTimerId);
            ac._ttsPumpTimerId = null;
        }

        const tick = () => {
            try {
                if (simulationOperationModeId !== 'DL' || !simulationSettings?.ttsEnabled || !isSimulationTtsSupported()) {
                    clearSimulationAircraftTtsQueue(ac);
                    return;
                }

                const byType = (ac._ttsPendingByType && typeof ac._ttsPendingByType === 'object') ? ac._ttsPendingByType : {};
                const order = Array.isArray(ac._ttsPendingTypeOrder) ? ac._ttsPendingTypeOrder : [];
                const parts = order.map(k => (byType[k] || '').toString().trim()).filter(Boolean);
                if (!parts.length) {
                    clearSimulationAircraftTtsQueue(ac);
                    return;
                }

                if (isSimulationTtsSpeakingNow()) {
                    ac._ttsPumpTimerId = setTimeout(tick, 200);
                    return;
                }

                const inProg = (ac._ttsInputInProgress instanceof Set) ? ac._ttsInputInProgress : new Set();
                ac._ttsInputInProgress = inProg;
                if (inProg.size > 0) {
                    ac._ttsPumpTimerId = setTimeout(tick, 200);
                    return;
                }

                const now = Date.now();
                const earliest = Number(ac._ttsEarliestSpeakAtMs);
                const latest = Number(ac._ttsLatestSpeakAtMs);
                const eOk = isFinite(earliest) ? earliest : (now + 2000);
                const lOk = isFinite(latest) ? latest : (now + 5000);

                if (now < eOk) {
                    ac._ttsPumpTimerId = setTimeout(tick, Math.max(25, Math.min(250, eOk - now)));
                    return;
                }

                const hovered = isSimulationLabelHoveredForAircraftId(ac.id);
                if (hovered && now < lOk) {
                    // If still hovered at 2s mark, wait up to total 5s.
                    ac._ttsPumpTimerId = setTimeout(tick, Math.max(50, Math.min(250, lOk - now)));
                    return;
                }

                // Speak now (2s + unhover) OR at 5s max (unless blocked by input-in-progress, handled above).
                const spokenCs = getSimulationSpokenCallsign(ac.callsign);
                if (!spokenCs) { clearSimulationAircraftTtsQueue(ac); return; }
                const full = `${parts.join(', ')}, ${spokenCs}`.trim();
                clearSimulationAircraftTtsQueue(ac);
                if (full) simulationSpeakNow(full);
            } catch (e) {
                clearSimulationAircraftTtsQueue(ac);
            }
        };

        ac._ttsPumpTimerId = setTimeout(tick, 50);
    } catch (e) {}
}

function markSimulationAircraftTtsInputStart(ac, type) {
    try {
        if (!ac) return;
        if (simulationOperationModeId !== 'DL' || simulationIsMonitorOnly) return;
        if (!simulationSettings?.ttsEnabled) return;
        if (!isSimulationTtsSupported()) return;
        const t = (type || '').toString().trim().toUpperCase();
        if (!t) return;
        if (!(ac._ttsInputInProgress instanceof Set)) ac._ttsInputInProgress = new Set();
        ac._ttsInputInProgress.add(t);
        bumpSimulationAircraftTtsDueTimes(ac);
        ensureSimulationAircraftTtsPump(ac);
    } catch (e) {}
}

function markSimulationAircraftTtsInputEnd(ac, type) {
    try {
        if (!ac) return;
        const t = (type || '').toString().trim().toUpperCase();
        if (ac._ttsInputInProgress instanceof Set && t) ac._ttsInputInProgress.delete(t);
        bumpSimulationAircraftTtsDueTimes(ac);
        ensureSimulationAircraftTtsPump(ac);
    } catch (e) {}
}

function queueSimulationAircraftTtsReply(ac, type, message) {
    try {
        if (simulationOperationModeId !== 'DL' || simulationIsMonitorOnly) return;
        if (!simulationSettings?.ttsEnabled) return;
        if (!isSimulationTtsSupported()) return;
        if (!ac) return;

        const t = (type || '').toString().trim().toUpperCase();
        const msg = (message || '').toString().trim();
        if (!t) return;
        if (!msg) return; // don't queue empty messages

        // Some browsers require a "resume" call from a user gesture for delayed speech to work reliably.
        try { window.speechSynthesis.resume(); } catch (e) {}

        if (!ac._ttsPendingByType || typeof ac._ttsPendingByType !== 'object') ac._ttsPendingByType = {};
        if (!Array.isArray(ac._ttsPendingTypeOrder)) ac._ttsPendingTypeOrder = [];

        if (!Object.prototype.hasOwnProperty.call(ac._ttsPendingByType, t)) {
            ac._ttsPendingTypeOrder.push(t);
        }
        // Overwrite message for same type, so the latest command wins.
        ac._ttsPendingByType[t] = msg;

        bumpSimulationAircraftTtsDueTimes(ac);
        ensureSimulationAircraftTtsPump(ac);
    } catch (e) {}
}

function updateSimulationTtsUi() {
    const btn = document.getElementById('simulationTtsToggleBtn');
    const valueEl = document.getElementById('simulationTtsValue');
    if (!btn || !valueEl) return;

    const inDl = (simulationOperationModeId === 'DL') && !simulationIsMonitorOnly;
    btn.style.display = inDl ? '' : 'none';
    if (!inDl) return;

    const supported = isSimulationTtsSupported();
    const enabled = !!simulationSettings?.ttsEnabled;
    valueEl.textContent = enabled ? 'ON' : 'OFF';
    btn.classList.toggle('sim-tts-disabled', !supported);
    btn.classList.toggle('sim-tts-on', supported && enabled);
    btn.title = supported ? 'Text-to-Speech (DL mode)' : 'Text-to-Speech not supported in this browser';
}

function getLabelFieldOptions() {
    return [
        { id: '', label: '(empty)' },
        { id: 'CALLSIGN', label: 'Callsign' },
        { id: 'RWY', label: 'Runway (destination)' },
        { id: 'AIRCRAFT_TYPE', label: 'Aircraft type' },
        { id: 'DESTINATION', label: 'Destination airport' },
        { id: 'IAS', label: 'Current IAS' },
        { id: 'GS', label: 'GS' },
        { id: 'MACH', label: 'Mach' },
        { id: 'MODE_C_ALT', label: 'MODE-C Altitude' },
        { id: 'MODE_S_ALT', label: 'Mode-S Altitude' },
        { id: 'EXIT_WAYPOINT', label: 'Exit waypoint' },
        { id: 'EXIT_LEVEL', label: 'Exit Level' },
        { id: 'ROC', label: 'Rate of climb/descent' },
        { id: 'HDG_DCT', label: 'HDG/DCT selector' },
        { id: 'ALV', label: 'ALV (level)' },
        { id: 'FREE_TEXT', label: 'Free text input' }
    ];
}

function loadLabelSetups() {
    try {
        const raw = localStorage.getItem(SIM_LABEL_SETUPS_STORAGE_KEY);
        const arr = raw ? JSON.parse(raw) : [];
        if (!Array.isArray(arr)) return [];
        return arr.filter(s =>
            s &&
            typeof s === 'object' &&
            s.id &&
            s.name &&
            Array.isArray(s.layout) &&
            s.layout.length === 5 &&
            s.layout.every(r => Array.isArray(r) && r.length === 5)
        );
    } catch (e) {
        return [];
    }
}

function saveLabelSetups(setups) {
    try {
        localStorage.setItem(SIM_LABEL_SETUPS_STORAGE_KEY, JSON.stringify(setups || []));
    } catch (e) {}
}

function renderLabelFieldSelectOptions() {
    const options = getLabelFieldOptions();
    document.querySelectorAll('.sim-label-cell-select').forEach(sel => {
        sel.innerHTML = options.map(o => `<option value="${o.id}">${o.label}</option>`).join('');
    });
}

function syncSimulationLabelEditorControlsFromState() {
    // Setup select
    const setups = loadLabelSetups();
    const setupSelect = document.getElementById('labelSetupSelect');
    if (setupSelect) {
        setupSelect.innerHTML = `<option value="">-- Current (unsaved) --</option>` + setups
            .slice()
            .sort((a, b) => (a.name || '').localeCompare(b.name || ''))
            .map(s => `<option value="${s.id}">${s.name}</option>`)
            .join('');
        setupSelect.value = simulationSettings.labelSetupId || '';
    }

    const deleteBtn = document.getElementById('deleteLabelSetupBtn');
    if (deleteBtn) deleteBtn.disabled = !(simulationSettings.labelSetupId && setups.some(s => s.id === simulationSettings.labelSetupId));

    // Name input should reflect selected setup
    const nameEl = document.getElementById('labelSetupName');
    if (nameEl) {
        const curId = (simulationSettings.labelSetupId || '').toString();
        const setup = curId ? setups.find(s => s && s.id === curId) : null;
        if (setup) {
            nameEl.value = setup.name || '';
        }
    }

    const layout = Array.isArray(simulationSettings.labelLayout) ? simulationSettings.labelLayout : SIM_SETTINGS_DEFAULTS.labelLayout;
    document.querySelectorAll('.sim-label-cell-select').forEach(sel => {
        const r = parseInt(sel.dataset.row, 10);
        const c = parseInt(sel.dataset.col, 10);
        const cell = layout?.[r]?.[c] || { field: '', freeText: '' };
        sel.value = cell.field || '';
    });
    document.querySelectorAll('.sim-label-cell-free-text').forEach(inp => {
        const r = parseInt(inp.dataset.row, 10);
        const c = parseInt(inp.dataset.col, 10);
        const cell = layout?.[r]?.[c] || { field: '', freeText: '' };
        inp.value = cell.freeText || '';
        inp.style.display = 'none';
    });
}

function applySimulationLabelEditorControlsToState() {
    const layout = [];
    for (let r = 0; r < 5; r++) {
        const row = [];
        for (let c = 0; c < 5; c++) {
            const sel = document.querySelector(`.sim-label-cell-select[data-row="${r}"][data-col="${c}"]`);
            const inp = document.querySelector(`.sim-label-cell-free-text[data-row="${r}"][data-col="${c}"]`);
            const field = (sel?.value || '').toString();
            const freeText = (inp?.value || '').toString();
            row.push({ field, freeText });
            if (inp) inp.style.display = 'none';
        }
        layout.push(row);
    }
    simulationSettings.labelLayout = layout;
}

function getLabelLayoutLinesForAircraft(ac, state, opts = {}) {
    const layout = Array.isArray(simulationSettings.labelLayout) ? simulationSettings.labelLayout : SIM_SETTINGS_DEFAULTS.labelLayout;
    const rec = AIRCRAFT_DB?.[(ac?.aircraftType || '').trim().toUpperCase()];
    const fl = parseInt((ac?.assignedFl ?? ac?.alv), 10);
    const altFeet = (Number.isFinite(fl) ? fl : 0) * 100;
    const showFreeText = (opts?.showFreeText !== false);

    const computeCurrentIASKt = () => {
        if (!rec) return null;
        let kiasNorm = rec.kias?.mid?.norm;
        if (Number.isFinite(fl)) {
            if (fl < 100) kiasNorm = rec.kias?.low?.norm;
            else if (fl < 280) kiasNorm = rec.kias?.mid?.norm;
            else kiasNorm = rec.kias?.high?.norm;
        }
        return Number.isFinite(kiasNorm) ? Math.round(kiasNorm) : null;
    };

    const exitWaypointName = () => {
        const pts = (simulationJoinedSessionId && isJoinerAtmDisplayClient())
            ? (getAircraftForAtmTrajectorySequence(ac)?.points || [])
            : (ac?.points || []);
        for (let i = pts.length - 1; i >= 0; i--) {
            const n = (pts[i]?.name || '').trim();
            if (n) return n.toUpperCase();
        }
        return '';
    };

    const machStr = () => {
        if (!rec?.mach?.normal) return '';
        const m = rec.mach.normal;
        return isFinite(m) ? m.toFixed(2) : '';
    };

    const gsForLabel = (state?.labelGs != null && isFinite(state.labelGs)) ? state.labelGs : state?.gs;
    const gsStr = (gsForLabel != null && isFinite(gsForLabel)) ? String(gsForLabel) : '';

    const fl3 = () => {
        if (!Number.isFinite(fl)) return '';
        const n = Math.max(0, Math.min(999, Math.trunc(fl)));
        return String(n).padStart(3, '0');
    };

    const modeS3 = () => {
        const ms = parseInt(ac?.modeSFl, 10);
        if (!Number.isFinite(ms)) return '';
        return String(Math.max(0, Math.min(999, Math.trunc(ms)))).padStart(3, '0');
    };

    const modeC3 = () => {
        const mcFeet = Number(ac?.publishedModeCFeet ?? ac?.modeCFeet);
        if (!isFinite(mcFeet)) return '';
        const flc = Math.round(mcFeet / 100);
        return String(Math.max(0, Math.min(999, Math.trunc(flc)))).padStart(3, '0');
    };

    const valFor = (id) => {
        switch (id) {
            case 'CALLSIGN': return (ac?.callsign || '').toString();
            case 'AIRCRAFT_TYPE': return (ac?.aircraftType || '').toString();
            case 'DESTINATION': {
                const destIcao = normalizeAirportIcao(ac?.destination);
                return destIcao || '';
            }
            case 'RWY': {
                const destIcao = normalizeAirportIcao(ac?.destination);
                if (!destIcao) return '';
                const ap = getSimulationSectorAirports().find(a => normalizeAirportIcao(a?.icao) === destIcao);
                if (!ap) return '';
                const rw = (ac?.destRunwayEndName || '').toString().trim().toUpperCase();
                return rw || 'RW';
            }
            case 'IAS': {
                const mcFeet = Number(ac?.publishedModeCFeet ?? ac?.modeCFeet ?? altFeet);
                const altFeetSpeed = isFinite(mcFeet) ? mcFeet : altFeet;
                // Display Mode-S speed based on published value (updates only at radar updates)
                const ktas = (ac?.publishedModeSTasKt != null && isFinite(ac.publishedModeSTasKt))
                    ? Number(ac.publishedModeSTasKt)
                    : ((ac?.modeSTasKt != null && isFinite(ac.modeSTasKt)) ? Number(ac.modeSTasKt) : null);
                const ias = (ktas != null) ? kiasFromKtas(ktas, altFeetSpeed) : null;
                const mach = (ktas != null) ? machFromKtas(ktas, altFeetSpeed) : null;
                const iasText = (ias != null && isFinite(ias)) ? `N${String(Math.round(ias))}` : '';
                const machText = (mach != null && isFinite(mach)) ? mach.toFixed(2) : '';

                let mode = (ac?.speedReadoutMode || 'IAS').toString().toUpperCase();
                const hasSel = (ac?.speedSelectedType && ac?.speedSelectedValue != null);
                if (mode === 'SELECTED' && !hasSel) mode = 'IAS';
                if (mode !== 'IAS' && mode !== 'MACH' && mode !== 'SELECTED') mode = 'IAS';

                if (mode === 'IAS') return iasText;
                if (mode === 'MACH') return machText;
                // SELECTED
                const t = (ac.speedSelectedType || '').toString().toUpperCase();
                const v = Number(ac.speedSelectedValue);
                if (t === 'IAS' && isFinite(v)) return `N${String(Math.round(v))}`;
                if (t === 'MACH' && isFinite(v)) return v.toFixed(2);
                return iasText;
            }
            case 'GS': return gsStr ? `G${gsStr}` : '';
            case 'MACH': {
                // Show same speed field as IAS (toggle controls which readout appears)
                return valFor('IAS');
            }
            case 'MODE_C_ALT': return modeC3();
            case 'MODE_S_ALT': return modeS3();
            case 'EXIT_WAYPOINT': return exitWaypointName();
            case 'EXIT_LEVEL': {
                const xlv = parseInt(ac?.exitLevelFl, 10);
                if (Number.isFinite(xlv)) return String(xlv);
                const rlv = parseInt(ac?.rlv, 10);
                return Number.isFinite(rlv) ? String(rlv) : '';
            }
            case 'ROC': {
                const roc = Number(ac?.publishedRocFpm ?? ac?.rocFpm);
                if (!isFinite(roc) || Math.abs(roc) < 10) return '*0';
                const arrow = roc > 0 ? '↑' : '↓';
                // 2 digits only: take first 2 digits of FPM (e.g., 1900 -> 19)
                const two = Math.min(99, Math.floor(Math.abs(roc) / 100));
                return `${arrow}${String(two).padStart(2, '0')}`;
            }
            case 'HDG_DCT': {
                const appName = (ac?.selectedApproachName || '').toString().trim().toUpperCase();
                if (appName) return appName;
                const dctName = (ac?.directToWpName || '').toString().trim();
                if (dctName) return dctName;
                const hdg = parseInt(ac?.selectedHeadingDeg, 10);
                if (Number.isFinite(hdg)) return `H${String(heading0to359(hdg)).padStart(3, '0')}`;
                return 'DCT';
            }
            case 'ALV': return (Number.isFinite(fl) ? String(fl) : '');
            default: return '';
        }
    };

    const lines = [];
    for (let r = 0; r < 5; r++) {
        const row = layout?.[r] || [];
        const parts = [];
        for (let c = 0; c < 5; c++) {
            const cell = row?.[c];
            const field = (cell?.field || '').toString();
            if (!field) continue;
            if (field === 'FREE_TEXT') {
                if (!showFreeText) continue; // hidden unless hovered/dragged
                const runtime = (simulationAircraftFreeTextById?.[ac?.id] || '').toString().trim();
                const t = runtime.slice(0, 18);
                if (t) parts.push(t);
                continue;
            }
            const t = (valFor(field) || '').toString().trim();
            if (t) parts.push(t);
        }
        const line = parts.join(' ').trim();
        if (line) lines.push(line);
    }
    return lines;
}

/** Same display text as the radar label for one layout field (Advanced Label left grid). */
function getLabelLayoutDisplayValueForField(ac, state, field) {
    const f = (field || '').toString();
    if (!f) return '';
    const fl = parseInt((ac?.assignedFl ?? ac?.alv), 10);
    const altFeet = (Number.isFinite(fl) ? fl : 0) * 100;
    const gsForLabel = (state?.labelGs != null && isFinite(state.labelGs)) ? state.labelGs : state?.gs;
    const gsStr = (gsForLabel != null && isFinite(gsForLabel)) ? String(gsForLabel) : '';

    const exitWaypointName = () => {
        const pts = (simulationJoinedSessionId && isJoinerAtmDisplayClient())
            ? (getAircraftForAtmTrajectorySequence(ac)?.points || [])
            : (ac?.points || []);
        for (let i = pts.length - 1; i >= 0; i--) {
            const n = (pts[i]?.name || '').trim();
            if (n) return n.toUpperCase();
        }
        return '';
    };
    const modeC3 = () => {
        const mcFeet = Number(ac?.publishedModeCFeet ?? ac?.modeCFeet);
        if (!isFinite(mcFeet)) return '';
        const flc = Math.round(mcFeet / 100);
        return String(Math.max(0, Math.min(999, Math.trunc(flc)))).padStart(3, '0');
    };
    const modeS3 = () => {
        const ms = parseInt(ac?.modeSFl, 10);
        if (!Number.isFinite(ms)) return '';
        return String(Math.max(0, Math.min(999, Math.trunc(ms)))).padStart(3, '0');
    };

    const valFor = (id) => {
        switch (id) {
            case 'CALLSIGN': return (ac?.callsign || '').toString();
            case 'AIRCRAFT_TYPE': return (ac?.aircraftType || '').toString();
            case 'DESTINATION': {
                const destIcao = normalizeAirportIcao(ac?.destination);
                return destIcao || '';
            }
            case 'RWY': {
                const destIcao = normalizeAirportIcao(ac?.destination);
                if (!destIcao) return '';
                const ap = getSimulationSectorAirports().find(a => normalizeAirportIcao(a?.icao) === destIcao);
                if (!ap) return '';
                const rw = (ac?.destRunwayEndName || '').toString().trim().toUpperCase();
                return rw || 'RW';
            }
            case 'IAS': {
                const mcFeet = Number(ac?.publishedModeCFeet ?? ac?.modeCFeet ?? altFeet);
                const altFeetSpeed = isFinite(mcFeet) ? mcFeet : altFeet;
                const ktas = (ac?.publishedModeSTasKt != null && isFinite(ac.publishedModeSTasKt))
                    ? Number(ac.publishedModeSTasKt)
                    : ((ac?.modeSTasKt != null && isFinite(ac.modeSTasKt)) ? Number(ac.modeSTasKt) : null);
                const ias = (ktas != null) ? kiasFromKtas(ktas, altFeetSpeed) : null;
                const mach = (ktas != null) ? machFromKtas(ktas, altFeetSpeed) : null;
                const iasText = (ias != null && isFinite(ias)) ? `N${String(Math.round(ias))}` : '';
                const machText = (mach != null && isFinite(mach)) ? mach.toFixed(2) : '';

                let mode = (ac?.speedReadoutMode || 'IAS').toString().toUpperCase();
                const hasSel = (ac?.speedSelectedType && ac?.speedSelectedValue != null);
                if (mode === 'SELECTED' && !hasSel) mode = 'IAS';
                if (mode !== 'IAS' && mode !== 'MACH' && mode !== 'SELECTED') mode = 'IAS';

                if (mode === 'IAS') return iasText;
                if (mode === 'MACH') return machText;
                const t = (ac.speedSelectedType || '').toString().toUpperCase();
                const v = Number(ac.speedSelectedValue);
                if (t === 'IAS' && isFinite(v)) return `N${String(Math.round(v))}`;
                if (t === 'MACH' && isFinite(v)) return v.toFixed(2);
                return iasText;
            }
            case 'GS': return gsStr ? `G${gsStr}` : '';
            case 'MACH': return valFor('IAS');
            case 'MODE_C_ALT': return modeC3();
            case 'MODE_S_ALT': return modeS3();
            case 'EXIT_WAYPOINT': return exitWaypointName();
            case 'EXIT_LEVEL': {
                const xlv = parseInt(ac?.exitLevelFl, 10);
                if (Number.isFinite(xlv)) return String(xlv);
                const rlv = parseInt(ac?.rlv, 10);
                return Number.isFinite(rlv) ? String(rlv) : '';
            }
            case 'ROC': {
                const roc = Number(ac?.publishedRocFpm ?? ac?.rocFpm);
                if (!isFinite(roc) || Math.abs(roc) < 10) return '*0';
                const arrow = roc > 0 ? '↑' : '↓';
                const two = Math.min(99, Math.floor(Math.abs(roc) / 100));
                return `${arrow}${String(two).padStart(2, '0')}`;
            }
            case 'HDG_DCT': {
                const appName = (ac?.selectedApproachName || '').toString().trim().toUpperCase();
                if (appName) return appName;
                const dctName = (ac?.directToWpName || '').toString().trim();
                if (dctName) return dctName;
                const hdg = parseInt(ac?.selectedHeadingDeg, 10);
                if (Number.isFinite(hdg)) return `H${String(heading0to359(hdg)).padStart(3, '0')}`;
                return 'DCT';
            }
            case 'ALV': return (Number.isFinite(fl) ? String(fl) : '');
            default: return '';
        }
    };

    if (f === 'FREE_TEXT') {
        return (simulationAircraftFreeTextById?.[ac?.id] || '').toString().trim().slice(0, 18);
    }
    if (f === 'MACH') return valFor('IAS');
    return valFor(f) || '';
}

function getAircraftStateForAdvancedLabel(ac) {
    const radarSecRaw = simulationSettings?.radarUpdateSeconds ?? SIM_SETTINGS_DEFAULTS.radarUpdateSeconds;
    const radarSec = Math.max(1, parseInt(radarSecRaw, 10) || SIM_SETTINGS_DEFAULTS.radarUpdateSeconds);
    const simSec = getSimulationClockSeconds();
    return getAircraftPositionAtRadarUpdate(ac, simSec, radarSec);
}

function collectTrajectoryWaypointNames(ac) {
    const acT = getAircraftForAtmTrajectorySequence(ac);
    const pts = acT?.points || [];
    return pts.map((p, i) => {
        const n = (p?.name || '').toString().trim();
        if (n) return n.toUpperCase();
        return `WP${String(i + 1).padStart(2, '0')}`;
    });
}

/** Ray casting: point (lat, lon) inside closed polygon of {latitude, longitude}. */
function isPointInPolygonLatLon(lat, lon, polygonPoints) {
    const poly = (polygonPoints || []).filter((p) => p && isFinite(p.latitude) && isFinite(p.longitude));
    if (poly.length < 3) return false;
    let inside = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
        const yi = poly[i].latitude;
        const xi = poly[i].longitude;
        const yj = poly[j].latitude;
        const xj = poly[j].longitude;
        const denom = yj - yi;
        if (Math.abs(denom) < 1e-14) continue;
        const intersect = ((yi > lat) !== (yj > lat)) &&
            (lon < ((xj - xi) * (lat - yi)) / denom + xi);
        if (intersect) inside = !inside;
    }
    return inside;
}

function getSimulationAtcSectorsList() {
    const sec = window.simulationData?.sector;
    return Array.isArray(sec?.atcSectors) ? sec.atcSectors : [];
}

function getTrajectoryGsKtForSector(ac) {
    const radarSecRaw = simulationSettings?.radarUpdateSeconds ?? SIM_SETTINGS_DEFAULTS.radarUpdateSeconds;
    const radarSec = Math.max(1, parseInt(radarSecRaw, 10) || SIM_SETTINGS_DEFAULTS.radarUpdateSeconds);
    const simSec = getSimulationClockSeconds();
    const state = getAircraftPositionAtRadarUpdate(ac, simSec, radarSec);
    const gs = Number(state?.gs);
    if (isFinite(gs) && gs > 0) return gs;
    const fl = parseInt(ac.assignedFl ?? ac.alv, 10);
    const g = computeGroundSpeedKt((ac.aircraftType || '').trim().toUpperCase(), Number.isFinite(fl) ? fl : 0);
    return (isFinite(g) && g > 0) ? g : 300;
}

/**
 * FL for sector sequence along the *remaining* trajectory (same horizontal + ETA model as middle-click trajectory
 * labels: distance from current position along current→remaining waypoints, time = dist/GS). Does not snap to
 * waypoint `p.fl` from the route DB (same rationale as trajectory FL between waypoints).
 * @param optAlongState Optional state whose traveledNm is already expressed along `ac.points` (e.g. ATM display route for joiners).
 */
function getTrajectoryFlForSectorSequenceAtRemainingNm(ac, remainingNmFromCurrent, remainingTotalNm, optAlongState) {
    const clampFl = (fl) => {
        const n = Number(fl);
        if (!isFinite(n)) return null;
        return Math.max(0, Math.min(500, Math.round(n)));
    };

    const rem = Math.max(0, Number(remainingNmFromCurrent) || 0);
    const remTotal = Math.max(0, Number(remainingTotalNm) || 0);

    buildTrackCacheForAircraftPointsIfNeeded(ac);
    const totalNm = ac._trackCache?.totalNm;

    const radarSecRaw = simulationSettings?.radarUpdateSeconds ?? SIM_SETTINGS_DEFAULTS.radarUpdateSeconds;
    const radarSec = Math.max(1, parseInt(radarSecRaw, 10) || SIM_SETTINGS_DEFAULTS.radarUpdateSeconds);
    const simSec = getSimulationClockSeconds();
    const state = (optAlongState && optAlongState.traveledNm != null && isFinite(Number(optAlongState.traveledNm)))
        ? optAlongState
        : getAircraftPositionAtRadarUpdate(ac, simSec, radarSec);
    const t0 = Math.max(0, Number(state?.traveledNm) || 0);

    if (!isFinite(totalNm) || totalNm <= 0 || !Array.isArray(ac.points) || ac.points.length < 2) {
        return estimateFlAtTrajectoryEta(ac, 0);
    }

    const gsKt = getTrajectoryGsKtForSector(ac);
    const remFallback = Math.max(0, isFinite(remTotal) && remTotal > 0 ? remTotal : Math.max(0, totalNm - t0));
    if (!isFinite(gsKt) || gsKt <= 0) {
        const flNow = estimateFlAtTrajectoryEta(ac, 0);
        const ex = clampFl(parseInt(ac.exitLevelFl ?? ac.rlv, 10));
        const flEnd = ex != null ? ex : flNow;
        if (remFallback <= 1e-9) return Math.round(flNow);
        const frac = Math.min(1, Math.max(0, rem / remFallback));
        return Math.round(flNow + (flEnd - flNow) * frac);
    }
    const etaSec = (rem / gsKt) * 3600;
    return estimateFlAtTrajectoryEta(ac, etaSec);
}

/** Same segment index rules as trajectory drawing when middle-click trajectory is shown (drawSimulationCanvas). */
function getTrajectorySegStateForAircraft(ac, state) {
    const pts = ac?.points || [];
    buildTrackCacheForAircraftPointsIfNeeded(ac);
    const cache = ac._trackCache;
    const cumNm = cache?.cumNm;
    const legsNm = cache?.legsNm;
    const tNm = Math.max(0, Number(state?.traveledNm) || 0);
    let segIdx = 0;
    if (ac.navMode === 'heading' && pts.length >= 2) {
        segIdx = Math.max(0, Math.min(pts.length - 2, parseInt(ac.routeProgressIdx, 10) || 0));
    } else if (Array.isArray(legsNm) && Array.isArray(cumNm) && legsNm.length) {
        for (let i = 0; i < legsNm.length; i++) {
            const s0 = cumNm[i];
            const s1 = cumNm[i + 1];
            if (tNm >= s0 && tNm <= s1) {
                segIdx = i;
                break;
            }
        }
    }
    return { segIdx, tNm, cache };
}

/** Horizontal polyline for sector sequence = middle-click trajectory (point-to-point legs from current position). */
function buildRemainingTrajectoryPolylineForSectorSequence(ac, state) {
    const pts = ac?.points || [];
    if (!pts.length || !state || !isFinite(state.lat) || !isFinite(state.lon)) return null;
    buildTrackCacheForAircraftPointsIfNeeded(ac);
    const { segIdx } = getTrajectorySegStateForAircraft(ac, state);
    const rem = [{ lat: Number(state.lat), lon: Number(state.lon) }];
    for (let i = segIdx + 1; i < pts.length; i++) {
        const p = pts[i];
        if (!p || !isFinite(p.lat) || !isFinite(p.lon)) continue;
        const flRaw = p.fl ?? p.flightLevel ?? p.level;
        const flN = parseInt(flRaw, 10);
        const o = { lat: p.lat, lon: p.lon };
        if (Number.isFinite(flN)) o.fl = Math.max(0, Math.min(500, flN));
        rem.push(o);
    }
    if (rem.length < 2) {
        return { points: rem, cumNm: [0], legsNm: [], totalNm: 0 };
    }
    const legsNm = [];
    const cumNm = [0];
    let sum = 0;
    for (let i = 0; i < rem.length - 1; i++) {
        const p0 = rem[i];
        const p1 = rem[i + 1];
        const legD = calculateNauticalMiles(p0.lat, p0.lon, p1.lat, p1.lon);
        const leg = (isFinite(legD) && legD > 0) ? legD : 0;
        legsNm.push(leg);
        sum += leg;
        cumNm.push(sum);
    }
    return { points: rem, cumNm, legsNm, totalNm: sum };
}

/** Canonical key for "same geography" so stacked FL bands share boundary rules (order of vertices ignored). */
function getPolygonBoundarySignature(points) {
    if (!Array.isArray(points) || points.length < 3) return '';
    const keys = points
        .map((p) => {
            if (!p || !isFinite(p.latitude) || !isFinite(p.longitude)) return null;
            return `${Number(p.latitude).toFixed(5)},${Number(p.longitude).toFixed(5)}`;
        })
        .filter(Boolean)
        .sort();
    return keys.join(';');
}

function normalizeSectorVerticalLimits(vl) {
    let bottom = Number(vl?.bottomFl);
    let top = Number(vl?.topFl);
    if (!isFinite(bottom) || !isFinite(top)) return null;
    if (bottom > top) {
        const t = bottom;
        bottom = top;
        top = t;
    }
    return { bottom, top };
}

/**
 * For each sector: if another sector shares the same polygon signature and its bottomFl equals this sector's topFl,
 * that sector is stacked above — this (lower) sector must not claim FL at the shared top (half-open upper bound).
 * Upper sector still includes its bottomFl (e.g. FL 285 belongs to the upper band only).
 */
function buildAtcSectorVerticalMeta(atcSectors) {
    const n = atcSectors.length;
    const meta = [];
    for (let i = 0; i < n; i++) {
        const s = atcSectors[i];
        const pts = s?.boundary?.points;
        const polygonSig = getPolygonBoundarySignature(pts);
        const norm = normalizeSectorVerticalLimits(s?.verticalLimits);
        let allowTop = true;
        if (norm && polygonSig) {
            for (let j = 0; j < n; j++) {
                if (j === i) continue;
                const o = atcSectors[j];
                const oSig = getPolygonBoundarySignature(o?.boundary?.points);
                if (oSig !== polygonSig) continue;
                const onorm = normalizeSectorVerticalLimits(o?.verticalLimits);
                if (!onorm) continue;
                if (onorm.bottom === norm.top) {
                    allowTop = false;
                    break;
                }
            }
        }
        meta.push({ norm, allowTop, polygonSig });
    }
    return meta;
}

function flMatchesSectorVerticalMeta(fl, m) {
    if (!m || !m.norm) return false;
    const { bottom, top } = m.norm;
    if (fl < bottom || fl > top) return false;
    if (fl === top && !m.allowTop) return false;
    return true;
}

/**
 * Sector applies when (lat,lon) is inside the boundary polygon and FL is in the vertical band, with stacked
 * same-polygon sectors using a half-open top on the lower band so climb/descent transitions are unambiguous.
 * If several sectors match (overlapping polygons), the narrowest FL band wins, then list order.
 */
function findAtcSectorNameForSample(lat, lon, fl, atcSectors, verticalMeta) {
    const meta = verticalMeta || buildAtcSectorVerticalMeta(atcSectors);
    const candidates = [];
    for (let i = 0; i < atcSectors.length; i++) {
        const m = meta[i];
        if (!flMatchesSectorVerticalMeta(fl, m)) continue;
        const s = atcSectors[i];
        const pts = s?.boundary?.points;
        if (!pts || pts.length < 3) continue;
        if (!isPointInPolygonLatLon(lat, lon, pts)) continue;
        const nm = (s.name || s.id || '').toString().trim();
        const name = nm || `SECTOR_${i}`;
        const span = m.norm ? (m.norm.top - m.norm.bottom) : 0;
        candidates.push({ i, span, name });
    }
    if (!candidates.length) return null;
    if (candidates.length === 1) return candidates[0].name;
    candidates.sort((a, b) => (a.span - b.span) || (a.i - b.i));
    return candidates[0].name;
}

function computeAdvancedLabelSectorSequence(ac) {
    const acSeq = getAircraftForAtmTrajectorySequence(ac);
    const atcSectors = getSimulationAtcSectorsList();
    if (!atcSectors.length || !acSeq || !Array.isArray(acSeq.points) || acSeq.points.length < 1) return [];

    const verticalMeta = buildAtcSectorVerticalMeta(atcSectors);
    const baseState = getAircraftStateForAdvancedLabel(ac);
    if (!baseState) return [];
    const state = getSectorSequenceStateForDisplayRoute(ac, acSeq, baseState);

    const poly = buildRemainingTrajectoryPolylineForSectorSequence(acSeq, state);
    if (!poly || !poly.points || !poly.points.length) return [];

    const { points, cumNm, legsNm, totalNm } = poly;
    const lat0 = state.lat ?? points[0]?.lat;
    const lon0 = state.lon ?? points[0]?.lon;

    if (!isFinite(totalNm) || totalNm <= 0 || points.length < 2) {
        if (!isFinite(lat0) || !isFinite(lon0)) return [];
        const fl0 = getTrajectoryFlForSectorSequenceAtRemainingNm(acSeq, 0, 0, state);
        const one = findAtcSectorNameForSample(lat0, lon0, fl0, atcSectors, verticalMeta);
        return one ? [one] : [];
    }

    // Same horizontal path as middle-click trajectory (straight legs current → remaining waypoints).
    // Turn-radius display mode draws arcs on screen; sector sampling uses these chords (matches point_to_point mode).
    let stepNm = 0.25;
    const maxSamples = 4000;
    const spanNm = totalNm;
    if (spanNm / stepNm > maxSamples) stepNm = spanNm / maxSamples;

    const distSamples = [];
    for (let d = 0; d < totalNm; d += stepNm) distSamples.push(d);
    if (!distSamples.length || distSamples[distSamples.length - 1] < totalNm - 1e-9) {
        distSamples.push(totalNm);
    }

    const seq = [];
    let last = null;
    for (let i = 0; i < distSamples.length; i++) {
        const d = distSamples[i];
        const pos = getPositionAlongPolylineAtDistanceNm(points, legsNm, cumNm, d);
        if (!pos || !isFinite(pos.lat) || !isFinite(pos.lon)) continue;
        const fl = getTrajectoryFlForSectorSequenceAtRemainingNm(acSeq, d, totalNm, state);
        const name = findAtcSectorNameForSample(pos.lat, pos.lon, fl, atcSectors, verticalMeta);
        if (name && name !== last) {
            seq.push(name);
            last = name;
        }
    }
    return seq;
}

/**
 * ASSUMED (ASM) may live on ac or on ATM_Trajectory patch after host sync; XLV / level / trajectory must not drop ASM.
 */
function resolveAsmFlightStatusFromAircraft(ac) {
    if (!ac) return { status: null, sectorId: null };
    let st = ac.exeFlightStatus;
    let sid = ac.exeFlightStatusAtcSectorId;
    if (st !== 'ASM' && ac._atmTrajectoryPatch && typeof ac._atmTrajectoryPatch === 'object') {
        const p = ac._atmTrajectoryPatch;
        if (p.exeFlightStatus === 'ASM') {
            st = 'ASM';
            if (p.exeFlightStatusAtcSectorId != null) sid = p.exeFlightStatusAtcSectorId;
        }
    }
    return { status: st, sectorId: sid };
}

function aircraftIsRawAsmForCurrentUserContext(ac) {
    const ctx = getSimulationUserAtcSectorContext();
    if (!ctx || ctx.mode !== 'single') return false;
    const { status, sectorId } = resolveAsmFlightStatusFromAircraft(ac);
    if (status !== 'ASM') return false;
    return String(sectorId || '') === String(ctx.atcSectorId);
}

function aircraftIsAsmActiveForCurrentUserContext(ac) {
    const ctx = getSimulationUserAtcSectorContext();
    if (!ctx || ctx.mode !== 'single') return false;
    const { status, sectorId } = resolveAsmFlightStatusFromAircraft(ac);
    if (status !== 'ASM') return false;
    if (String(sectorId || '') !== String(ctx.atcSectorId)) return false;
    if (aircraftTransferInProgress(ac) && !ac.transferReceiverAssumed &&
        String(ac.transferFromAtcSectorId || '') === String(ctx.atcSectorId)) {
        return false;
    }
    return true;
}

/** True if remaining-route sector sequence includes the user's ATC sector (CIN). Cached per aircraft. */
function aircraftHasCinFlightStatus(ac) {
    if (aircraftIsAsmActiveForCurrentUserContext(ac)) return false;
    const ctx = getSimulationUserAtcSectorContext();
    if (!ctx || ctx.mode !== 'single' || !ctx.sectorNameNorm) return false;
    const radarSec = Math.max(1, parseInt(simulationSettings?.radarUpdateSeconds ?? SIM_SETTINGS_DEFAULTS.radarUpdateSeconds, 10) || SIM_SETTINGS_DEFAULTS.radarUpdateSeconds);
    const simSec = getSimulationClockSeconds();
    const tick = Math.floor(simSec / radarSec);
    const geom = getAircraftPointsGeometrySignature(ac);
    const vKey = `${ac.exitLevelFl}|${ac.assignedFl}|${ac.alv}|${ac.publishedModeCFeet}|${ac.modeSFl}`;
    const atmKey = hasAtmTrajectoryPatchForSector(ac)
        ? `|${getAircraftPointsGeometrySignature(getAircraftForAtmTrajectorySequence(ac))}|${ac._atmTrajectoryPatchSig ?? ''}`
        : '';
    const cacheKey = `${ctx.atcSectorId}|${geom}|${tick}|${ctx.sectorNameNorm}|${vKey}${atmKey}`;
    if (ac._cinFtCacheKey === cacheKey && ac._cinFtResult != null) return ac._cinFtResult;
    const seq = computeAdvancedLabelSectorSequence(ac);
    const target = ctx.sectorNameNorm;
    const hit = seq.some(n => (n || '').toString().trim().toUpperCase() === target);
    ac._cinFtCacheKey = cacheKey;
    ac._cinFtResult = hit;
    return hit;
}

function aircraftUserSectorIsFirstInSectorSequence(ac) {
    const ctx = getSimulationUserAtcSectorContext();
    if (!ctx || ctx.mode !== 'single' || !ctx.sectorNameNorm) return false;
    const seq = computeAdvancedLabelSectorSequence(ac);
    if (!seq.length) return false;
    const first = (seq[0] || '').toString().trim().toUpperCase();
    return first === ctx.sectorNameNorm;
}

function aircraftTransferInProgress(ac) {
    return !!(ac && ac.transferFromAtcSectorId != null && String(ac.transferFromAtcSectorId) !== '' &&
        ac.transferToSectorNameNorm != null && String(ac.transferToSectorNameNorm).trim() !== '');
}

function getNextSectorNameNormAfterUserInSequence(ac) {
    const ctx = getSimulationUserAtcSectorContext();
    if (!ctx || ctx.mode !== 'single' || !ctx.sectorNameNorm) return null;
    const seq = computeAdvancedLabelSectorSequence(ac);
    if (!seq.length) return null;
    const target = ctx.sectorNameNorm;
    const idx = seq.findIndex(n => (n || '').toString().trim().toUpperCase() === target);
    if (idx < 0 || idx + 1 >= seq.length) return null;
    return (seq[idx + 1] || '').toString().trim().toUpperCase();
}

function aircraftIsInsideAtcSectorBoundaryById(ac, atcSectorId) {
    const list = getSimulationAtcSectorsList();
    const meta = buildAtcSectorVerticalMeta(list);
    const idx = list.findIndex(s => s && String(s.id) === String(atcSectorId));
    if (idx < 0) return false;
    const s = list[idx];
    const pts = s?.boundary?.points;
    if (!pts || pts.length < 3) return false;
    const acSeq = getAircraftForAtmTrajectorySequence(ac);
    const baseState = getAircraftStateForAdvancedLabel(ac);
    if (!baseState || !isFinite(baseState.lat) || !isFinite(baseState.lon)) return false;
    const state = getSectorSequenceStateForDisplayRoute(ac, acSeq, baseState);
    const poly = buildRemainingTrajectoryPolylineForSectorSequence(acSeq, state);
    const totalNm = poly?.totalNm ?? 0;
    const fl = getTrajectoryFlForSectorSequenceAtRemainingNm(acSeq, 0, totalNm, state);
    if (!isFinite(fl)) return false;
    const m = meta[idx];
    if (!flMatchesSectorVerticalMeta(fl, m)) return false;
    return isPointInPolygonLatLon(state.lat, state.lon, pts);
}

function aircraftShowAssumeInFlightStatusMenu(ac) {
    const ctx = getSimulationUserAtcSectorContext();
    if (!ctx || ctx.mode !== 'single' || !ctx.sectorNameNorm) return false;
    // Active transfer, receiver not yet assumed: receiver (TIN) may ASSUME; transferring sector (TOU) may ASSUME to cancel handoff.
    if (aircraftTransferInProgress(ac) && !ac.transferReceiverAssumed && ac.transferToSectorNameNorm) {
        if (ctx.sectorNameNorm === ac.transferToSectorNameNorm) return true;
        if (String(ctx.atcSectorId) === String(ac.transferFromAtcSectorId)) return true;
        return false;
    }
    if (!aircraftHasCinFlightStatus(ac)) return false;
    if (ac.transferFromAtcSectorId != null && String(ac.transferFromAtcSectorId) !== '' &&
        String(ctx.atcSectorId) === String(ac.transferFromAtcSectorId)) {
        return false;
    }
    return aircraftUserSectorIsFirstInSectorSequence(ac);
}

function escapeHtmlAdvancedLabel(s) {
    if (s == null) return '';
    return String(s)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}

function buildAdvancedLabelLeftGridHtml(ac, state) {
    const layout = Array.isArray(simulationSettings.labelLayout) ? simulationSettings.labelLayout : SIM_SETTINGS_DEFAULTS.labelLayout;
    let html = '<table class="sim-adv-grid">';
    for (let r = 0; r < 5; r++) {
        html += '<tr>';
        const row = layout?.[r] || [];
        for (let c = 0; c < 5; c++) {
            const cell = row?.[c];
            const field = (cell?.field || '').toString();
            if (!field) {
                html += '<td class="sim-adv-cell-empty"></td>';
                continue;
            }
            const text = getLabelLayoutDisplayValueForField(ac, state, field);
            const cls = text ? '' : 'sim-adv-cell-empty';
            html += `<td${cls ? ` class="${cls}"` : ''}>${escapeHtmlAdvancedLabel(text)}</td>`;
        }
        html += '</tr>';
    }
    html += '</table>';
    return html;
}

function formatOldiCell(v) {
    const s = (v == null) ? '' : String(v).trim();
    if (!s) return '—';
    return escapeHtmlAdvancedLabel(s.length > 3 ? s.slice(0, 3) : s);
}

function buildAdvancedLabelRouteTokensHtml(pts) {
    if (!pts || !pts.length) {
        return '<div class="sim-adv-route-tokens"><span class="sim-adv-route-wp">—</span></div>';
    }
    const parts = [];
    pts.forEach((name, i) => {
        const tok = (name || '').toString().trim() || '·';
        if (i > 0) parts.push('<span class="sim-adv-route-sep"> - </span>');
        parts.push(`<span class="sim-adv-route-wp">${escapeHtmlAdvancedLabel(tok)}</span>`);
    });
    return `<div class="sim-adv-route-tokens">${parts.join('')}</div>`;
}

function buildAdvancedLabelRightHtml(ac, state) {
    const pts = collectTrajectoryWaypointNames(ac);
    const routeHtml = buildAdvancedLabelRouteTokensHtml(pts);

    const o = ac?._advancedLabelOldi && typeof ac._advancedLabelOldi === 'object' ? ac._advancedLabelOldi : {};
    const abiIn = formatOldiCell(o.abiIn);
    const actRevIn = formatOldiCell(o.actRevIn);
    const abiOut = formatOldiCell(o.abiOut);
    const actRevOut = formatOldiCell(o.actRevOut);

    let sectorBody = '—';
    const sectorsFromData = getSimulationAtcSectorsList();
    if (sectorsFromData.length) {
        const seq = computeAdvancedLabelSectorSequence(ac);
        sectorBody = seq.length ? escapeHtmlAdvancedLabel(seq.join(' → ')) : '—';
    } else if (ac?._advancedLabelSectorSequence != null) {
        const raw = ac._advancedLabelSectorSequence;
        const t = Array.isArray(raw)
            ? raw.map((x) => (x == null ? '' : String(x).trim())).filter(Boolean).join(', ')
            : (raw || '').toString().trim();
        sectorBody = t ? escapeHtmlAdvancedLabel(t) : '—';
    }

    return `
<div class="sim-adv-route-block">
  <div class="sim-adv-route-label">Route</div>
  ${routeHtml}
</div>
<div class="sim-adv-oldi-block">
  <div class="sim-adv-oldi-title">OLDI</div>
  <div class="sim-adv-oldi-cols">
    <div><div class="sim-adv-h">ABI IN</div><div class="sim-adv-v">${abiIn}</div></div>
    <div><div class="sim-adv-h">ACT/REV IN</div><div class="sim-adv-v">${actRevIn}</div></div>
    <div><div class="sim-adv-h">ABI OUT</div><div class="sim-adv-v">${abiOut}</div></div>
    <div><div class="sim-adv-h">ACT/REV OUT</div><div class="sim-adv-v">${actRevOut}</div></div>
  </div>
</div>
<div class="sim-adv-sector-block">
  <div class="sim-adv-sector-title">SECTOR Sequence</div>
  <div class="sim-adv-sector-body">${sectorBody}</div>
</div>`;
}

function refreshAdvancedLabelPanelBody() {
    const id = simulationSelectedAircraftId;
    const panel = document.getElementById('simulationAdvancedLabel');
    const leftEl = document.getElementById('simulationAdvancedLabelLeft');
    const rightEl = document.getElementById('simulationAdvancedLabelRight');
    if (!panel || panel.style.display === 'none' || id == null || !leftEl || !rightEl || !window.simulationData?.aircraft) return;
    const ac = window.simulationData.aircraft.find(a => a && String(a.id) === String(id));
    if (!ac) return;
    const state = getAircraftStateForAdvancedLabel(ac);
    leftEl.innerHTML = buildAdvancedLabelLeftGridHtml(ac, state);
    rightEl.innerHTML = buildAdvancedLabelRightHtml(ac, state);
}

function getLabelLayoutSegmentsForAircraft(ac, state, opts = {}) {
    const layout = Array.isArray(simulationSettings.labelLayout) ? simulationSettings.labelLayout : SIM_SETTINGS_DEFAULTS.labelLayout;
    const showFreeText = (opts?.showFreeText !== false);
    const lines = [];

    // Use string function to keep formatting identical with getLabelLayoutLinesForAircraft
    // but preserve per-field segments for click detection.
    const lineStrings = getLabelLayoutLinesForAircraft(ac, state, opts);

    // Rebuild segments by re-walking layout, to avoid brittle parsing.
    const rec = AIRCRAFT_DB?.[(ac?.aircraftType || '').trim().toUpperCase()];
    const fl = parseInt((ac?.assignedFl ?? ac?.alv), 10);
    const altFeet = (Number.isFinite(fl) ? fl : 0) * 100;

    const computeCurrentIASKt = () => {
        if (!rec) return null;
        let kiasNorm = rec.kias?.mid?.norm;
        if (Number.isFinite(fl)) {
            if (fl < 100) kiasNorm = rec.kias?.low?.norm;
            else if (fl < 280) kiasNorm = rec.kias?.mid?.norm;
            else kiasNorm = rec.kias?.high?.norm;
        }
        return Number.isFinite(kiasNorm) ? Math.round(kiasNorm) : null;
    };
    const exitWaypointName = () => {
        const pts = (simulationJoinedSessionId && isJoinerAtmDisplayClient())
            ? (getAircraftForAtmTrajectorySequence(ac)?.points || [])
            : (ac?.points || []);
        for (let i = pts.length - 1; i >= 0; i--) {
            const n = (pts[i]?.name || '').trim();
            if (n) return n.toUpperCase();
        }
        return '';
    };
    const machStr = () => {
        if (!rec?.mach?.normal) return '';
        const m = rec.mach.normal;
        return isFinite(m) ? m.toFixed(2) : '';
    };
    const gsForLabel = (state?.labelGs != null && isFinite(state.labelGs)) ? state.labelGs : state?.gs;
    const gsStr = (gsForLabel != null && isFinite(gsForLabel)) ? String(gsForLabel) : '';
    const modeS3 = () => {
        const ms = parseInt(ac?.modeSFl, 10);
        if (!Number.isFinite(ms)) return '';
        return String(Math.max(0, Math.min(999, Math.trunc(ms)))).padStart(3, '0');
    };
    const modeC3 = () => {
        const mcFeet = Number(ac?.publishedModeCFeet ?? ac?.modeCFeet);
        if (!isFinite(mcFeet)) return '';
        const flc = Math.round(mcFeet / 100);
        return String(Math.max(0, Math.min(999, Math.trunc(flc)))).padStart(3, '0');
    };
    const rocStr = () => {
        const roc = Number(ac?.publishedRocFpm ?? ac?.rocFpm);
        if (!isFinite(roc) || Math.abs(roc) < 10) return '*0';
        const arrow = roc > 0 ? '↑' : '↓';
        const two = Math.min(99, Math.floor(Math.abs(roc) / 100));
        return `${arrow}${String(two).padStart(2, '0')}`;
    };
    const valFor = (id) => {
        switch (id) {
            case 'CALLSIGN': return (ac?.callsign || '').toString();
            case 'AIRCRAFT_TYPE': return (ac?.aircraftType || '').toString();
            case 'DESTINATION': return (ac?.destination || '').toString();
            case 'IAS': {
                const ias = computeCurrentIASKt();
                return (ias != null) ? `N${String(ias)}` : '';
            }
            case 'GS': return gsStr ? `G${gsStr}` : '';
            case 'MACH': return machStr();
            case 'MODE_C_ALT': return modeC3();
            case 'MODE_S_ALT': return modeS3();
            case 'EXIT_WAYPOINT': return exitWaypointName();
            case 'EXIT_LEVEL': {
                const xlv = parseInt(ac?.exitLevelFl, 10);
                if (Number.isFinite(xlv)) return String(xlv);
                const rlv = parseInt(ac?.rlv, 10);
                return Number.isFinite(rlv) ? String(rlv) : '';
            }
            case 'ROC': return rocStr();
            case 'HDG_DCT': {
                const appName = (ac?.selectedApproachName || '').toString().trim().toUpperCase();
                if (appName) return appName;
                const dctName = (ac?.directToWpName || '').toString().trim();
                if (dctName) return dctName;
                const hdg = parseInt(ac?.selectedHeadingDeg, 10);
                if (Number.isFinite(hdg)) return `H${String(heading0to359(hdg)).padStart(3, '0')}`;
                return 'DCT';
            }
            case 'ALV': return (Number.isFinite(fl) ? String(fl) : '');
            default: return '';
        }
    };

    let builtLineIndex = 0;
    for (let r = 0; r < 5; r++) {
        const row = layout?.[r] || [];
        const segs = [];
        for (let c = 0; c < 5; c++) {
            const cell = row?.[c];
            const field = (cell?.field || '').toString();
            if (!field) continue;
            if (field === 'FREE_TEXT') {
                if (!showFreeText) continue;
                const runtime = (simulationAircraftFreeTextById?.[ac?.id] || '').toString().trim().slice(0, 18);
                if (runtime) segs.push({ field: 'FREE_TEXT', text: runtime });
                continue;
            }
            if (field === 'IAS' || field === 'MACH') {
                const mcFeet = Number(ac?.publishedModeCFeet ?? ac?.modeCFeet ?? altFeet);
                const altFeetSpeed = isFinite(mcFeet) ? mcFeet : altFeet;
                // Display Mode-S speed based on published value (updates only at radar updates)
                const ktas = (ac?.publishedModeSTasKt != null && isFinite(ac.publishedModeSTasKt))
                    ? Number(ac.publishedModeSTasKt)
                    : ((ac?.modeSTasKt != null && isFinite(ac.modeSTasKt)) ? Number(ac.modeSTasKt) : (state?.gs ?? null));
                const ias = (ktas != null && isFinite(ktas)) ? kiasFromKtas(ktas, altFeetSpeed) : null;
                const mach = (ktas != null && isFinite(ktas)) ? machFromKtas(ktas, altFeetSpeed) : null;
                const iasText = (ias != null && isFinite(ias)) ? `N${String(Math.round(ias))}` : '';
                const machText = (mach != null && isFinite(mach)) ? mach.toFixed(2) : '';

                let mode = (ac?.speedReadoutMode || 'IAS').toString().toUpperCase();
                const hasSel = (ac?.speedSelectedType && ac?.speedSelectedValue != null);
                if (mode === 'SELECTED' && !hasSel) mode = 'IAS';
                if (mode !== 'IAS' && mode !== 'MACH' && mode !== 'SELECTED') mode = 'IAS';

                if (mode === 'IAS') {
                    if (iasText) segs.push({ field, text: iasText, kind: 'mode_s' });
                } else if (mode === 'MACH') {
                    if (machText) segs.push({ field, text: machText, kind: 'mode_s' });
                } else {
                    const t = (ac.speedSelectedType || '').toString().toUpperCase();
                    const v = Number(ac.speedSelectedValue);
                    if (t === 'IAS' && isFinite(v)) {
                        const txt = `N${String(Math.round(v))}`;
                        const match = (ias != null && isFinite(ias)) ? (Math.abs(ias - v) < 10) : false;
                        segs.push({ field, text: txt, kind: 'selected_speed', color: match ? '#22C55E' : '#F87171' });
                    } else if (t === 'MACH' && isFinite(v)) {
                        const txt = v.toFixed(2);
                        const match = (mach != null && isFinite(mach)) ? (Math.abs(mach - v) < 0.01) : false;
                        segs.push({ field, text: txt, kind: 'selected_speed', color: match ? '#22C55E' : '#F87171' });
                    }
                }
                continue;
            }
            if (field === 'DESTINATION') {
                const destIcao = normalizeAirportIcao(ac?.destination);
                if (destIcao) segs.push({ field: 'DESTINATION', text: destIcao });
                continue;
            }
            if (field === 'RWY') {
                const destIcao = normalizeAirportIcao(ac?.destination);
                const ap = destIcao ? getSimulationSectorAirports().find(a => normalizeAirportIcao(a?.icao) === destIcao) : null;
                if (!ap) continue; // only show RWY if destination exists in sector airports
                const rw = (ac?.destRunwayEndName || '').toString().trim().toUpperCase() || 'RW';
                segs.push({ field: 'RWY', text: rw });
                continue;
            }
            const t = (valFor(field) || '').toString().trim();
            if (t) {
                const kind = (field === 'MODE_S_ALT' || field === 'ROC') ? 'mode_s' : '';
                segs.push(kind ? { field, text: t, kind } : { field, text: t });
            }
        }
        if (segs.length) {
            // Keep exact same inclusion rules as string builder
            // (if it produced a line, we keep segments)
            if (lineStrings[builtLineIndex]) {
                lines.push(segs);
                builtLineIndex += 1;
            }
        }
    }
    return lines;
}

function updateSimulationAircraftAltitudes(dtSimSec) {
    if (!window.simulationData || !Array.isArray(window.simulationData.aircraft)) return;
    if (shouldSkipJoinerVerticalSpeedIntegration()) return;
    const simTimeSec = getEffectiveSimulationSimTimeMs() / 1000;

    window.simulationData.aircraft.forEach(ac => {
        if (!ac) return;
        const spawn = parseInt(ac.spawnTimeSec, 10) || 0;
        if (simTimeSec < spawn) return;

        // Apply pending Mode-S target
        if (ac.pendingModeSAtSimSec != null && simTimeSec >= ac.pendingModeSAtSimSec) {
            if (ac.pendingModeSTargetFl != null) {
                ac.modeSFl = ac.pendingModeSTargetFl;
            }
            ac.pendingModeSAtSimSec = null;
            ac.pendingModeSTargetFl = null;

            // Start ROC ramp towards modeS target
            const targetFeet = (parseInt(ac.modeSFl, 10) || 0) * 100;
            const curFeet = Number(ac.modeCFeet);
            const diff = targetFeet - curFeet;
            if (!isFinite(curFeet) || diff === 0) {
                ac.modeCFeet = targetFeet;
                ac.rocFpm = 0;
                ac.rocTargetFpm = 0;
                ac.rocRampStartSimSec = null;
                ac.rocRampDurationSec = null;
                return;
            }

            const rec = AIRCRAFT_DB?.[(ac?.aircraftType || '').trim().toUpperCase()];
            // Database schema uses climb.normalFpm and desc.normalFpm
            const climbNorm = Number(rec?.climb?.normalFpm);
            const descNorm = Number(rec?.desc?.normalFpm);
            const norm = diff > 0
                ? (isFinite(climbNorm) ? climbNorm : 0)
                : -(isFinite(descNorm) ? descNorm : 0);
            ac.rocTargetFpm = norm;
            ac.rocRampStartSimSec = simTimeSec;
            ac.rocRampDurationSec = 7 + Math.random() * 5; // 7-12 seconds
            ac.rocFpm = 0;
        }

        if (!isFinite(ac.modeCFeet)) ac.modeCFeet = (parseInt(ac.assignedFl, 10) || 0) * 100;

        // Glidepath (GP angle) vertical logic (ILS/LLZ/GPS):
        // After passing INTC (procedure phase), use *distance to runway* to decide whether to maintain Mode‑C altitude or descend.
        // - Glidepath altitude at distance d: elevFt + tan(angle) * d_nm * 6076.12
        // - If aircraft is below the glidepath altitude: hold steady altitude (no climb/descent).
        // - If aircraft is at/slightly above the glidepath altitude: start/continue a descent that reaches elevFt at the runway.
        // - Only Mode‑C altitude + ROC are affected; Mode‑S/ALV remain unchanged.
        try {
            const proc = ac.approachActive;
            const gpDeg = (proc?.gpAngleDeg != null && isFinite(proc.gpAngleDeg)) ? Number(proc.gpAngleDeg) : null;
            const elevFt = (proc?.airportElevationFt != null && isFinite(proc.airportElevationFt)) ? Number(proc.airportElevationFt) : null;
            const afterIntc = proc && (proc.type === 'LOC_PROC' || proc.type === 'LOC_PROC_ROUTE') && proc.mode === 'procedure' && (Number(proc.idx) || 0) >= 1;
            if (afterIntc && gpDeg != null && gpDeg > 0 && elevFt != null) {
                const simSec = getSimulationClockSeconds();
                const radarSecRaw = simulationSettings?.radarUpdateSeconds ?? SIM_SETTINGS_DEFAULTS.radarUpdateSeconds;
                const radarSec = Math.max(1, parseInt(radarSecRaw, 10) || SIM_SETTINGS_DEFAULTS.radarUpdateSeconds);
                const st = getAircraftPositionAtRadarUpdate(ac, simSec, radarSec);
                const cl = computeExtendedCenterline50Nm(ac);
                if (st && cl && isFinite(st.lat) && isFinite(st.lon) && isFinite(cl.runwayLat) && isFinite(cl.runwayLon)) {
                    const lastUpd = st.lastUpdateSimSec;
                    if (lastUpd != null) {
                        const prevUpd = (proc._gpLastAppliedUpdateSimSec != null && isFinite(proc._gpLastAppliedUpdateSimSec))
                            ? Number(proc._gpLastAppliedUpdateSimSec)
                            : null;
                        if (prevUpd == null || prevUpd !== lastUpd) {
                            const dtSec = (prevUpd != null && isFinite(prevUpd)) ? Math.max(0, Math.min(120, lastUpd - prevUpd)) : radarSec;
                            proc._gpLastAppliedUpdateSimSec = lastUpd;

                            const dNm = calculateNauticalMiles(st.lat, st.lon, Number(cl.runwayLat), Number(cl.runwayLon));
                            const angleRad = gpDeg * Math.PI / 180;
                            const gpAltFt = elevFt + Math.tan(angleRad) * (Math.max(0, dNm) * 6076.12);

                            const mc = Number(ac.modeCFeet);
                            const DELTA_ABOVE_FT = 150; // "slightly above" window
                            const belowGp = isFinite(mc) && isFinite(gpAltFt) && mc < (gpAltFt - DELTA_ABOVE_FT);

                            // Throttled log (1Hz) for debugging
                            try {
                                const lastLog = Number(proc._gpLastLogSimSec);
                                const nowLog = getSimulationClockSeconds();
                                if (!isFinite(lastLog) || (nowLog - lastLog) >= 1) {
                                    proc._gpLastLogSimSec = nowLog;
                                    pushSimulationDebugLog('ACT', ac, `GP dist: d=${isFinite(dNm) ? dNm.toFixed(1) : 'NaN'}nm gpAlt=${isFinite(gpAltFt) ? Math.round(gpAltFt) : 'NaN'}ft mc=${isFinite(mc) ? Math.round(mc) : 'NaN'}ft`);
                                }
                            } catch (eLg) {}

                            if (!isFinite(dNm) || dNm <= 0.1 || !isFinite(mc) || !isFinite(gpAltFt)) {
                                // At runway (or invalid): clamp to elevation
                                ac.modeCFeet = Math.max(elevFt, isFinite(mc) ? mc : elevFt);
                                ac.rocFpm = 0;
                                ac.rocTargetFpm = 0;
                                ac.rocRampStartSimSec = null;
                                ac.rocRampDurationSec = null;
                                return;
                            }

                            if (belowGp) {
                                // Below glidepath: hold steady altitude (no vertical changes)
                                ac.rocFpm = 0;
                                ac.rocTargetFpm = 0;
                                ac.rocRampStartSimSec = null;
                                ac.rocRampDurationSec = null;
                                // If already intercepted earlier, keep the descent rate stable (do not flicker to 0).
                                if (proc.gpIntercepted && proc._gpVsFpm != null && isFinite(proc._gpVsFpm)) {
                                    ac.rocFpm = Number(proc._gpVsFpm);
                                    ac.rocTargetFpm = Number(proc._gpVsFpm);
                                }
                                return;
                            }

                            // At or slightly above glidepath: intercept (leave ALV) once, then descend on the glidepath.
                            // Descent rate must adjust if GS changes.
                            const gsKt = (() => {
                                const v = Number(ac.modeSTasKt);
                                if (isFinite(v) && v > 0) return v;
                                const flc = Math.max(0, Math.min(500, Math.round(Number(ac.modeCFeet) / 100)));
                                const g = computeGroundSpeedKt(ac.aircraftType, flc);
                                return (isFinite(g) && g > 0) ? g : 0;
                            })();
                            if (!(isFinite(gsKt) && gsKt > 1)) return;

                            // VS needed to stay on glidepath: VS ≈ GS * 101.27 * tan(angle)
                            let vsNeed = -Math.abs(gsKt * 101.27 * Math.tan(angleRad));
                            if (!isFinite(vsNeed)) return;

                            // Clamp to aircraft normal descent, if available.
                            const rec = AIRCRAFT_DB?.[(ac?.aircraftType || '').trim().toUpperCase()];
                            const descNorm = Number(rec?.desc?.normalFpm);
                            if (isFinite(descNorm) && descNorm > 0) {
                                const cap = -Math.abs(descNorm);
                                // Do not exceed normal descent rate (more negative).
                                vsNeed = Math.max(cap, vsNeed);
                            }
                            const vsFpm = Math.max(-6000, vsNeed); // sanity clamp

                            // One-time: mark GP intercepted + TTS + log when leaving ALV altitude.
                            if (!proc.gpIntercepted) {
                                proc.gpIntercepted = true;
                                try { pushSimulationDebugLog('ACT', ac, `GP intercept: leaving ALV altitude (mc=${Math.round(mc)}ft)`); } catch (e0) {}
                                try {
                                    if (!proc._gpEstablishedTtsSent) {
                                        proc._gpEstablishedTtsSent = true;
                                        queueSimulationAircraftTtsReply(ac, 'GP', 'Full established');
                                    }
                                } catch (eT) {}
                            }

                            ac.rocRampStartSimSec = null;
                            ac.rocRampDurationSec = null;
                            ac.rocTargetFpm = vsFpm;
                            ac.rocFpm = vsFpm;
                            proc._gpVsFpm = vsFpm;

                            const dFeet = (vsFpm * dtSec) / 60;
                            let nextFeet = mc + dFeet;
                            if (nextFeet < elevFt) nextFeet = elevFt;
                            // Do not descend below the glidepath altitude at this distance.
                            if (nextFeet < gpAltFt) nextFeet = gpAltFt;
                            ac.modeCFeet = nextFeet;
                            try {
                                pushSimulationDebugLog('ACT', ac, `GP descend: d=${dNm.toFixed(1)}nm gs=${Math.round(gsKt)}kt vs=${Math.round(vsFpm)}fpm mc=${Math.round(ac.modeCFeet)}ft`);
                            } catch (eD) {}
                            return;
                        }
                    }
                }
            }
        } catch (e) {}

        const targetFeet = (parseInt(ac.modeSFl, 10) || 0) * 100;

        const remaining = targetFeet - ac.modeCFeet;
        if (Math.abs(remaining) < 1) {
            ac.modeCFeet = targetFeet;
            ac.rocFpm = 0;
            ac.rocTargetFpm = 0;
            ac.rocRampStartSimSec = null;
            ac.rocRampDurationSec = null;
            return;
        }

        // If we have a target ROC, ramp it up then maintain until reaching target.
        const targetRoc = Number(ac.rocTargetFpm);
        if (!isFinite(targetRoc) || targetRoc === 0) {
            ac.rocFpm = 0;
            return;
        }

        if (ac.rocRampStartSimSec != null && ac.rocRampDurationSec != null) {
            const t = (simTimeSec + dtSimSec) - ac.rocRampStartSimSec;
            const p = Math.max(0, Math.min(1, t / ac.rocRampDurationSec));
            ac.rocFpm = targetRoc * p;
            if (p >= 1) {
                ac.rocRampStartSimSec = null;
                ac.rocRampDurationSec = null;
                ac.rocFpm = targetRoc;
            }
        } else {
            ac.rocFpm = targetRoc;
        }

        // Integrate Mode-C altitude
        const dFeet = (ac.rocFpm * dtSimSec) / 60;
        let nextFeet = ac.modeCFeet + dFeet;

        // Clamp on overshoot
        if ((remaining > 0 && nextFeet >= targetFeet) || (remaining < 0 && nextFeet <= targetFeet)) {
            nextFeet = targetFeet;
            ac.rocFpm = 0;
            ac.rocTargetFpm = 0;
            ac.rocRampStartSimSec = null;
            ac.rocRampDurationSec = null;
        }
        ac.modeCFeet = nextFeet;
    });
}

function updateSimulationAircraftSpeeds(dtSimSec) {
    if (!window.simulationData || !Array.isArray(window.simulationData.aircraft)) return;
    if (shouldSkipJoinerVerticalSpeedIntegration()) return;
    const simTimeSec = getEffectiveSimulationSimTimeMs() / 1000;

    window.simulationData.aircraft.forEach(ac => {
        if (!ac) return;
        const spawn = parseInt(ac.spawnTimeSec, 10) || 0;
        if (simTimeSec < spawn) return;

        if (ac.departureProfileActive && departureProfileSpeedSuperseded(ac)) {
            try { ac.departureProfileActive = false; } catch (e) {}
        }

        if (ac.departureProfileActive) {
            try {
                applyDepartureProfileSpeedStep(ac, dtSimSec);
            } catch (e) {}
            return;
        }

        // If a commanded IAS/MACH is active, the *maintained value* is IAS or Mach, not TAS.
        // Therefore the TAS (and GS in this sim: no wind) should vary with altitude during climb/descent.
        // We recompute the implied TAS from the selected IAS/Mach using the current Mode-C altitude.
        try {
            const hasSel = !!(ac.speedSelectedType && ac.speedSelectedValue != null);
            const isChanging = (ac.speedChangeStartSimSec != null && ac.speedChangeDurationSec != null && ac.speedStartKtas != null && ac.speedTargetKtas != null);
            if (hasSel && !isChanging) {
                const t = (ac.speedSelectedType || '').toString().toUpperCase();
                const v = Number(ac.speedSelectedValue);
                const altFeet = Number.isFinite(Number(ac.modeCFeet))
                    ? Number(ac.modeCFeet)
                    : (Number.isFinite(Number(ac.publishedModeCFeet)) ? Number(ac.publishedModeCFeet) : (parseInt(ac.assignedFl ?? ac.alv ?? 0, 10) * 100));
                let targetKtasNow = null;
                if (t === 'MACH') targetKtasNow = knotsFromMach(v, altFeet);
                else if (t === 'IAS') targetKtasNow = ktasFromKias(v, altFeet);
                if (targetKtasNow != null && isFinite(targetKtasNow) && targetKtasNow > 0) {
                    ac.modeSTasKt = targetKtasNow;
                }
            }
        } catch (e) {}

        if (ac.speedChangeStartSimSec != null && ac.speedChangeDurationSec != null && ac.speedStartKtas != null && ac.speedTargetKtas != null) {
            const t = simTimeSec - ac.speedChangeStartSimSec;
            const d = Math.max(0.001, ac.speedChangeDurationSec);
            const p = Math.max(0, Math.min(1, t / d));
            ac.modeSTasKt = ac.speedStartKtas + (ac.speedTargetKtas - ac.speedStartKtas) * p;
            if (p >= 1) {
                ac.modeSTasKt = ac.speedTargetKtas;
                // Keep a record so movement integration can reconstruct GS during catch-up frames.
                try {
                    ac.lastSpeedChange = {
                        startSimSec: Number(ac.speedChangeStartSimSec),
                        durationSec: Number(ac.speedChangeDurationSec),
                        startKtas: Number(ac.speedStartKtas),
                        targetKtas: Number(ac.speedTargetKtas)
                    };
                } catch (e) {}
                ac.speedChangeStartSimSec = null;
                ac.speedChangeDurationSec = null;
                ac.speedStartKtas = null;
                ac.speedTargetKtas = null;
            }
        }
    });
}

function updateSimulationAircraftHeadings(dtSimSec) {
    if (!window.simulationData || !Array.isArray(window.simulationData.aircraft)) return;
    // Joiners: host advances routes/heading/DCT in pushed state — local integration fights polled physics (jitter).
    if (simulationJoinedSessionId) return;
    const simTimeSec = getEffectiveSimulationSimTimeMs() / 1000;
    const simSec = getSimulationClockSeconds();

    const wrap360 = (deg) => {
        const d = Number(deg);
        if (!isFinite(d)) return 0;
        return ((d % 360) + 360) % 360; // 0..360
    };

    const signedDelta = (fromDeg, toDeg) => {
        const a = wrap360(fromDeg);
        const b = wrap360(toDeg);
        let d = b - a;
        while (d > 180) d -= 360;
        while (d < -180) d += 360;
        return d;
    };

    window.simulationData.aircraft.forEach(ac => {
        if (!ac) return;
        const spawn = parseInt(ac.spawnTimeSec, 10) || 0;
        if (simTimeSec < spawn) return;

        // Landing rollout: lock heading and suppress all guidance.
        try {
            const roll = ac.landingRollout;
            if (roll && roll.active && roll.runwayHeadingDeg != null && isFinite(roll.runwayHeadingDeg)) {
                const hh = heading0to359(Number(roll.runwayHeadingDeg));
                ac.navMode = 'heading';
                ac.selectedHeadingDeg = null;
                ac.directToWpIdx = null;
                ac.directToWpName = null;
                ac.headingTurnTargetDeg = null;
                ac.headingTurnStartSimSec = null;
                ac.headingTurnRateDps = null;
                ac.currentHeadingDeg = hh;
                return;
            }
        } catch (e) {}

        // Approach intercept (ILS/LLZ/GPS heading-case):
        // While flying to INTC (idx 0), we must ensure the aircraft is guided DIRECT-TO INTC,
        // and block any other guidance from overriding that.
        try {
            const proc = ac.approachActive;
            const idx = proc ? (Number(proc.idx) || 0) : 0;
            if (proc && proc.type === 'LOC_PROC' && proc.mode === 'to_temp' && idx === 0) {
                // Ensure DCT points to INTC (points[1]) and turning is active immediately.
                ac.selectedHeadingDeg = null;
                ac.directToWpIdx = 1;
                ac.directToWpName = 'INTC';
                if (ac.headingTurnStartSimSec == null || !isFinite(ac.headingTurnStartSimSec)) {
                    ac.headingTurnStartSimSec = simTimeSec;
                } else if (ac.headingTurnStartSimSec > simTimeSec) {
                    // Never delay once intercept mode is armed.
                    ac.headingTurnStartSimSec = simTimeSec;
                }
                // Approach interception uses a fixed (non-random) turn rate.
                try {
                    const fixed = getMinTurnRateDpsForAircraft(ac);
                    if (isFinite(fixed) && fixed > 0) ac.headingTurnRateDps = fixed;
                } catch (eR) {}
                // Let the DCT block below compute and continuously update headingTurnTargetDeg toward INTC.
            }
        } catch (e) {}

        // Direct-to (DCT): continuously update turn target bearing to the selected waypoint.
        try {
            if (ac.directToWpIdx != null && Array.isArray(ac.points) && ac.points[ac.directToWpIdx]) {
                const wp = ac.points[ac.directToWpIdx];
                if (wp && isFinite(wp.lat) && isFinite(wp.lon)) {
                    let lat = (ac.headingNavLat != null && isFinite(ac.headingNavLat)) ? Number(ac.headingNavLat) : null;
                    let lon = (ac.headingNavLon != null && isFinite(ac.headingNavLon)) ? Number(ac.headingNavLon) : null;
                    let gsNowKt = null;
                    if (lat == null || lon == null) {
                        const st = getAircraftPositionAtRadarUpdate(ac, simSec, Math.max(1, parseInt(simulationSettings?.radarUpdateSeconds, 10) || SIM_SETTINGS_DEFAULTS.radarUpdateSeconds));
                        if (st && isFinite(st.lat) && isFinite(st.lon)) { lat = st.lat; lon = st.lon; }
                        if (st && isFinite(st.gs) && st.gs > 0) gsNowKt = Number(st.gs);
                    }
                    if (lat != null && lon != null) {
                        if (gsNowKt == null) {
                            const v = Number(ac.publishedModeSTasKt ?? ac.modeSTasKt);
                            if (isFinite(v) && v > 0) gsNowKt = v;
                        }

                        const brgToWp = heading0to359(calculateBearingDegrees(lat, lon, wp.lat, wp.lon));
                        const distToWpNm = calculateNauticalMiles(lat, lon, wp.lat, wp.lon);

                        // Fly-by anticipation for DCT: if there is a next route leg after this fix,
                        // start the turn before reaching the fix using lead distance based on GS and the FL turn-rate band.
                        let targetDeg = brgToWp;
                        try {
                            const nextAfter = ac.points[ac.directToWpIdx + 1];
                            if (nextAfter && isFinite(nextAfter.lat) && isFinite(nextAfter.lon) && isFinite(distToWpNm) && distToWpNm > 0) {
                                const outCourse = heading0to359(calculateBearingDegrees(wp.lat, wp.lon, nextAfter.lat, nextAfter.lon));
                                const leadNm = computeFlyByLeadDistanceNm(ac, gsNowKt, brgToWp, outCourse);
                                if (leadNm > 0 && distToWpNm <= leadNm) {
                                    // Aim at a look-ahead point on the outbound leg so we roll out *on course*,
                                    // not just to a fixed heading.
                                    // If the next leg ends at the selected runway threshold, do NOT aim beyond the runway.
                                    // Aim at the runway point itself to guarantee we pass within trigger distance.
                                    let isNextRunway = false;
                                    try {
                                        const rwInfo = getSelectedRunwayEndsForAircraft(ac);
                                        if (rwInfo && rwInfo.sel) {
                                            const dNm = calculateNauticalMiles(Number(nextAfter.lat), Number(nextAfter.lon), Number(rwInfo.sel.lat), Number(rwInfo.sel.lon));
                                            isNextRunway = isFinite(dNm) && dNm <= 0.05;
                                        }
                                    } catch (eRw) {}
                                    if (isNextRunway) {
                                        targetDeg = heading0to359(calculateBearingDegrees(lat, lon, nextAfter.lat, nextAfter.lon));
                                    } else {
                                        const aim = projectLatLonByNm(wp.lat, wp.lon, outCourse, 40);
                                        targetDeg = heading0to359(calculateBearingDegrees(lat, lon, aim.lat, aim.lon));
                                    }
                                }
                            }
                        } catch (eFly) {}

                        ac.headingTurnTargetDeg = targetDeg;
                        // Turn rate policy: manual DCT keeps its randomized rate; approach guidance uses fixed.
                        try {
                            const isApproachGuidance = !!(ac.approachActive && typeof ac.approachActive === 'object');
                            if (isApproachGuidance) {
                                const fixed = getMinTurnRateDpsForAircraft(ac);
                                if (isFinite(fixed) && fixed > 0) ac.headingTurnRateDps = fixed;
                            }
                        } catch (eR2) {}
                        try {
                            const prev = (ac._dbgLastDctBdg != null && isFinite(ac._dbgLastDctBdg)) ? Number(ac._dbgLastDctBdg) : null;
                            if (prev == null || Math.abs(prev - targetDeg) >= 1) {
                                ac._dbgLastDctBdg = targetDeg;
                                pushSimulationDebugLog('ACT', ac, `DCT target bearing -> ${formatHeadingFrom0to359(targetDeg)} to ${String((wp.name || '').toString().trim().toUpperCase() || 'WP')}`);
                            }
                        } catch (e2) {}
                    }
                }
            }
        } catch (e) {}

        // If we're in heading-nav but have no explicit heading or DCT (and no active approach procedure),
        // follow the next planned waypoint.
        // This ensures that after completing a DCT, the aircraft continues along the trajectory.
        try {
            const hasManualHdg = (ac.selectedHeadingDeg != null && isFinite(ac.selectedHeadingDeg));
            const hasDct = (ac.directToWpIdx != null);
            const hasApproach = !!(ac.approachActive && typeof ac.approachActive === 'object');
            if (ac.navMode === 'heading' && !hasManualHdg && !hasDct && !hasApproach && Array.isArray(ac.points) && ac.points.length >= 2) {
                const idx = Math.max(0, Math.min(ac.points.length - 2, parseInt(ac.routeProgressIdx, 10) || 0));
                const prevWp = ac.points[idx];
                const nextWp = ac.points[idx + 1];
                const nextAfter = ac.points[idx + 2];
                if (nextWp && isFinite(nextWp.lat) && isFinite(nextWp.lon) && prevWp && isFinite(prevWp.lat) && isFinite(prevWp.lon)) {
                    let lat = (ac.headingNavLat != null && isFinite(ac.headingNavLat)) ? Number(ac.headingNavLat) : null;
                    let lon = (ac.headingNavLon != null && isFinite(ac.headingNavLon)) ? Number(ac.headingNavLon) : null;
                    let gsNowKt = null;
                    if (lat == null || lon == null) {
                        const st = getAircraftPositionAtRadarUpdate(ac, simSec, Math.max(1, parseInt(simulationSettings?.radarUpdateSeconds, 10) || SIM_SETTINGS_DEFAULTS.radarUpdateSeconds));
                        if (st && isFinite(st.lat) && isFinite(st.lon)) { lat = st.lat; lon = st.lon; }
                        if (st && isFinite(st.gs) && st.gs > 0) gsNowKt = Number(st.gs);
                    }
                    if (lat != null && lon != null) {
                        if (gsNowKt == null) {
                            const v = Number(ac.publishedModeSTasKt ?? ac.modeSTasKt);
                            if (isFinite(v) && v > 0) gsNowKt = v;
                        }

                        // Default: continuously guide to the next waypoint (bearing from *current position*).
                        const brgToNext = heading0to359(calculateBearingDegrees(lat, lon, nextWp.lat, nextWp.lon));
                        let targetDeg = brgToNext;

                        // Fly-by anticipation: if there is a next leg after `nextWp`, begin turning before reaching it.
                        try {
                            if (nextAfter && isFinite(nextAfter.lat) && isFinite(nextAfter.lon)) {
                                const distToWpNm = calculateNauticalMiles(lat, lon, nextWp.lat, nextWp.lon);
                                const outboundCourse = heading0to359(calculateBearingDegrees(nextWp.lat, nextWp.lon, nextAfter.lat, nextAfter.lon));
                                const leadNm = computeFlyByLeadDistanceNm(ac, gsNowKt, brgToNext, outboundCourse);
                                if (leadNm > 0 && isFinite(distToWpNm) && distToWpNm <= leadNm) {
                                    // Aim at a look-ahead point on the outbound leg so we roll out *on course*.
                                    const aim = projectLatLonByNm(nextWp.lat, nextWp.lon, outboundCourse, 40);
                                    targetDeg = heading0to359(calculateBearingDegrees(lat, lon, aim.lat, aim.lon));
                                }
                            }
                        } catch (eFly2) {}

                        ac.headingTurnTargetDeg = targetDeg;
                        if (ac.headingTurnStartSimSec == null || !isFinite(ac.headingTurnStartSimSec)) {
                            ac.headingTurnStartSimSec = simTimeSec; // immediate (no command delay)
                        }
                        // Use min band turn rate (non-random) so radius matches GS/turn-rate geometry.
                        const minDps = getMinTurnRateDpsForAircraft(ac);
                        if (isFinite(minDps) && minDps > 0) ac.headingTurnRateDps = minDps;
                    }
                }
            }
        } catch (e) {}

        if (isSimulationExeWithPpAircraftRestrictions()) return;

        const target = (ac.headingTurnTargetDeg != null && isFinite(ac.headingTurnTargetDeg)) ? wrap360(ac.headingTurnTargetDeg) : null;
        if (target == null) return;

        const startAt = Number(ac.headingTurnStartSimSec);
        if (!isFinite(startAt) || simTimeSec < startAt) return;

        // initialize current heading at turn start if missing
        if (ac.currentHeadingDeg == null || !isFinite(ac.currentHeadingDeg)) {
            try {
                const st = getAircraftPositionAtRadarUpdate(ac, simSec, Math.max(1, parseInt(simulationSettings?.radarUpdateSeconds, 10) || SIM_SETTINGS_DEFAULTS.radarUpdateSeconds));
                if (st?.next && isFinite(st.next.lat) && isFinite(st.next.lon) && isFinite(st.lat) && isFinite(st.lon)) {
                    ac.currentHeadingDeg = heading0to359(calculateBearingDegrees(st.lat, st.lon, st.next.lat, st.next.lon));
                } else {
                    ac.currentHeadingDeg = target;
                }
            } catch (e) {
                ac.currentHeadingDeg = target;
            }
        }

        const rate = Number(ac.headingTurnRateDps);
        if (!isFinite(rate) || rate <= 0) return;
        const cur = wrap360(ac.currentHeadingDeg);
        const d = signedDelta(cur, target);
        const step = rate * dtSimSec;

        // If already essentially on target heading, avoid artificial start/complete churn.
        // (Common when guidance recomputes the same bearing every tick, e.g., DCT.)
        if (Math.abs(d) < 0.25) {
            ac.currentHeadingDeg = target;
            if (ac.directToWpIdx == null) {
                ac.headingTurnTargetDeg = null;
                ac.headingTurnStartSimSec = null;
                ac.headingTurnRateDps = null;
            }
            if (ac._dbgTurnActive) ac._dbgTurnActive = false;
            return;
        }

        // Log turn start once (only when a meaningful heading change is required).
        try {
            if (!ac._dbgTurnActive) {
                ac._dbgTurnActive = true;
                pushSimulationDebugLog('ACT', ac, `TURN start -> ${formatHeadingFrom0to359(target)} (rate ${Number(ac.headingTurnRateDps).toFixed(2)} dps)`);
            }
        } catch (e0) {}

        if (Math.abs(d) <= step) {
            ac.currentHeadingDeg = target;
            // In DCT mode, keep the turn fields so guidance doesn't cause start/complete spam on the next tick.
            if (ac.directToWpIdx == null) {
                ac.headingTurnTargetDeg = null;
                ac.headingTurnStartSimSec = null;
                ac.headingTurnRateDps = null;
            }
            try {
                if (ac._dbgTurnActive) {
                    ac._dbgTurnActive = false;
                    pushSimulationDebugLog('ACT', ac, `TURN complete at ${formatHeadingFrom0to359(target)}`);
                }
            } catch (e3) {}
            return;
        }
        ac.currentHeadingDeg = wrap360(cur + Math.sign(d) * step);
    });
}

function labelLayoutHasFreeText() {
    const layout = Array.isArray(simulationSettings?.labelLayout) ? simulationSettings.labelLayout : SIM_SETTINGS_DEFAULTS.labelLayout;
    for (let r = 0; r < 5; r++) {
        for (let c = 0; c < 5; c++) {
            if ((layout?.[r]?.[c]?.field || '') === 'FREE_TEXT') return true;
        }
    }
    return false;
}

function openSimulationFreeTextModal(aircraftId) {
    pendingSimulationFreeTextAircraftId = aircraftId || null;
    const input = document.getElementById('simulationFreeTextInput');
    if (input) {
        input.value = (simulationAircraftFreeTextById?.[aircraftId] || '').toString().slice(0, 18);
    }
    openModal('simulationFreeTextModal');
    setTimeout(() => input?.focus(), 50);
}

function hideSimulationAlvPicker() {
    const p = document.getElementById('simulationAlvPicker');
    if (p) p.style.display = 'none';
    try {
        const id = simulationAlvPickerAircraftId;
        const ac = id ? (window.simulationData?.aircraft || []).find(a => a && a.id === id) : null;
        if (ac) markSimulationAircraftTtsInputEnd(ac, 'ALV');
    } catch (e) {}
    simulationAlvPickerAircraftId = null;
    if (simulationAlvPickerOutsideHandler) {
        document.removeEventListener('mousedown', simulationAlvPickerOutsideHandler, true);
        simulationAlvPickerOutsideHandler = null;
    }
}

function hideSimulationXlvPicker() {
    const p = document.getElementById('simulationXlvPicker');
    if (p) p.style.display = 'none';
    simulationXlvPickerAircraftId = null;
    simulationXlvProbeActive = false;
    simulationXlvProbeHoveredFl = null;
    // Do not change hold-probe here; it is controlled by middle-button hold
    if (simulationXlvPickerOutsideHandler) {
        document.removeEventListener('mousedown', simulationXlvPickerOutsideHandler, true);
        simulationXlvPickerOutsideHandler = null;
    }
}

function openSimulationXlvPicker(aircraftId, clientX, clientY) {
    if (simulationOperationModeId !== 'DL' || simulationIsMonitorOnly) return;
    try { hideSimulationFlightStatusPopup(); } catch (e) {}
    if (!window.simulationData || !Array.isArray(window.simulationData.aircraft)) return;
    const ac = window.simulationData.aircraft.find(a => a && a.id === aircraftId);
    if (!ac) return;

    const picker = document.getElementById('simulationXlvPicker');
    const list = document.getElementById('simulationXlvPickerList');
    const canvasWrap = document.getElementById('simulationCanvas');
    if (!picker || !list || !canvasWrap) return;

    const cur = Math.max(0, Math.min(500, parseInt(ac.exitLevelFl ?? ac.rlv ?? 0, 10) || 0));

    list.innerHTML = '';
    for (let fl = 500; fl >= 0; fl -= 10) {
        const item = document.createElement('div');
        item.className = 'sim-alv-item' + (fl === cur ? ' current' : '');
        item.textContent = String(fl).padStart(3, '0');
        item.dataset.fl = String(fl);
        item.addEventListener('mouseenter', () => {
            simulationXlvProbeActive = true;
            simulationXlvProbeHoveredFl = fl;
            drawSimulationCanvas();
        });
        item.addEventListener('mousemove', () => {
            simulationXlvProbeActive = true;
            simulationXlvProbeHoveredFl = fl;
        });
        item.addEventListener('mousedown', (e) => {
            e.preventDefault();
            e.stopPropagation();
            const next = parseInt(item.dataset.fl, 10);
            if (!Number.isFinite(next)) { hideSimulationXlvPicker(); return; }
            if (next === cur) { hideSimulationXlvPicker(); return; }
            // XLV only: runtime override, no aircraft action
            ac.exitLevelFl = next;
            if (isJoinerAtmDisplayClient() && ac._atmTrajectoryPatch && typeof ac._atmTrajectoryPatch === 'object') {
                ac._atmTrajectoryPatch.exitLevelFl = next;
                try { ac._atmTrajectoryPatchSig = atmTrajectoryPatchSignature(ac._atmTrajectoryPatch); } catch (e) {}
            }
            postJoinerAtmTrajectoryVerticalFields(ac, { exitLevelFl: next });
            hideSimulationXlvPicker();
            drawSimulationCanvas();
            try { refreshAdvancedLabelPanelBody(); } catch (e) {}
        });
        list.appendChild(item);
    }
    list.addEventListener('mouseleave', () => {
        simulationXlvProbeActive = false;
        simulationXlvProbeHoveredFl = null;
        drawSimulationCanvas();
    }, { once: false });

    const r = canvasWrap.getBoundingClientRect();
    const localX = clientX - r.left;
    const localY = clientY - r.top;

    picker.style.display = 'block';
    picker.style.left = '0px';
    picker.style.top = '0px';

    const pw = picker.offsetWidth || 120;
    const ph = picker.offsetHeight || 220;
    const pad = 8;
    let left = localX + 10;
    let top = localY + 10;
    left = Math.max(pad, Math.min(left, canvasWrap.clientWidth - pw - pad));
    top = Math.max(pad, Math.min(top, canvasWrap.clientHeight - ph - pad));
    picker.style.left = `${left}px`;
    picker.style.top = `${top}px`;

    const idx = Math.round((500 - cur) / 10);
    const itemH = 26;
    const targetScroll = Math.max(0, idx * itemH - 3 * itemH);
    list.scrollTop = targetScroll;

    simulationXlvPickerAircraftId = aircraftId;
    simulationXlvProbeActive = false;
    simulationXlvProbeHoveredFl = null;

    if (!simulationXlvPickerOutsideHandler) {
        simulationXlvPickerOutsideHandler = (e) => {
            const p = document.getElementById('simulationXlvPicker');
            if (!p || p.style.display === 'none') return;
            if (p.contains(e.target)) return;
            hideSimulationXlvPicker();
        };
        document.addEventListener('mousedown', simulationXlvPickerOutsideHandler, true);
    }
}

function hideSimulationSpeedPicker() {
    const p = document.getElementById('simulationSpeedPicker');
    if (p) p.style.display = 'none';
    try {
        const id = simulationSpeedPickerAircraftId;
        const ac = id ? (window.simulationData?.aircraft || []).find(a => a && a.id === id) : null;
        if (ac) markSimulationAircraftTtsInputEnd(ac, 'SPD');
    } catch (e) {}
    simulationSpeedPickerAircraftId = null;
    if (simulationSpeedPickerOutsideHandler) {
        document.removeEventListener('mousedown', simulationSpeedPickerOutsideHandler, true);
        simulationSpeedPickerOutsideHandler = null;
    }
}

function hideSimulationDctPicker() {
    const p = document.getElementById('simulationDctPicker');
    if (p) p.style.display = 'none';
    try {
        const id = simulationDctPickerAircraftId;
        const ac = id ? (window.simulationData?.aircraft || []).find(a => a && a.id === id) : null;
        if (ac) markSimulationAircraftTtsInputEnd(ac, 'DCT');
    } catch (e) {}
    simulationDctPickerAircraftId = null;
    if (simulationDctPickerOutsideHandler) {
        document.removeEventListener('mousedown', simulationDctPickerOutsideHandler, true);
        simulationDctPickerOutsideHandler = null;
    }
}

function hideSimulationRwyPicker() {
    const p = document.getElementById('simulationRwyPicker');
    if (p) p.style.display = 'none';
    simulationRwyPickerAircraftId = null;
    if (simulationRwyPickerOutsideHandler) {
        document.removeEventListener('mousedown', simulationRwyPickerOutsideHandler, true);
        simulationRwyPickerOutsideHandler = null;
    }
}

/** Topmost aircraft under cursor whose callsign text was hit (canvas coords). */
function resolveCallsignHitAircraftId(clickX, clickY) {
    if (!simulationAircraftCallsignTextBounds.length) return null;
    const csById = new Map(simulationAircraftCallsignTextBounds.map(b => [b.aircraftId, b]));
    const isInside = (b) => b && clickX >= b.x && clickX <= b.x + b.w && clickY >= b.y && clickY <= b.y + b.h;
    const preferredId = (simulationIsDraggingAircraftLabel && simulationDraggingAircraftId) ? simulationDraggingAircraftId : null;
    if (preferredId) {
        const b = csById.get(preferredId);
        if (isInside(b)) return preferredId;
    }
    for (let zi = simulationLabelZOrder.length - 1; zi >= 0; zi--) {
        const id = simulationLabelZOrder[zi];
        const b = csById.get(id);
        if (isInside(b)) return id;
    }
    return null;
}

function hideSimulationFlightStatusPopup() {
    const p = document.getElementById('simulationFlightStatusPopup');
    if (p) {
        p.style.display = 'none';
        p.style.fontSize = '';
        p.setAttribute('aria-hidden', 'true');
    }
    simulationFlightStatusPopupAircraftId = null;
    if (simulationFlightStatusPopupOutsideHandler) {
        document.removeEventListener('mousedown', simulationFlightStatusPopupOutsideHandler, false);
        simulationFlightStatusPopupOutsideHandler = null;
    }
}

function openSimulationFlightStatusPopup(aircraftId, clientX, clientY) {
    if (simulationOperationModeId !== 'DL' || simulationIsMonitorOnly) return;
    if (!window.simulationData || !Array.isArray(window.simulationData.aircraft)) return;
    const ac = window.simulationData.aircraft.find(a => a && a.id === aircraftId);
    if (!ac) return;

    hideSimulationAlvPicker();
    hideSimulationXlvPicker();
    hideSimulationSpeedPicker();
    hideSimulationDctPicker();
    hideSimulationRwyPicker();

    const picker = document.getElementById('simulationFlightStatusPopup');
    const list = document.getElementById('simulationFlightStatusPopupList');
    const titleEl = document.getElementById('simulationFlightStatusPopupTitle');
    const canvasWrap = document.getElementById('simulationCanvas');
    if (!picker || !list || !canvasWrap) return;
    list.setAttribute('role', 'menu');

    const cs = (ac.callsign || '').toString().trim().toUpperCase();
    if (titleEl) titleEl.textContent = cs || '—';

    const labelFs = Math.min(24, Math.max(8, parseInt(simulationMap?.labelSize ?? SIM_MAP_DEFAULTS.labelSize, 10) || SIM_MAP_DEFAULTS.labelSize));
    picker.style.fontSize = `${labelFs}px`;

    const rows = [];
    if (aircraftShowAssumeInFlightStatusMenu(ac) && !aircraftIsAsmActiveForCurrentUserContext(ac)) {
        rows.push({ label: 'ASSUME', action: 'assume' });
    }
    rows.push(
        { label: 'TRANSFER', action: 'transfer' },
        { label: 'TRANSFER FREE', action: 'transfer_free' },
        { label: 'SKIP', action: 'skip' }
    );
    list.innerHTML = '';
    rows.forEach(({ label, action }) => {
        const item = document.createElement('div');
        item.className = 'sim-alv-item sim-flight-status-item';
        item.textContent = label;
        item.dataset.action = action;
        item.setAttribute('role', 'menuitem');
        item.addEventListener('mousedown', (ev) => {
            ev.preventDefault();
            ev.stopPropagation();
            hideSimulationFlightStatusPopup();
            runSimulationFlightStatusAction(aircraftId, action);
        });
        list.appendChild(item);
    });

    const r = canvasWrap.getBoundingClientRect();
    const localX = clientX - r.left;
    const localY = clientY - r.top;

    picker.style.display = 'block';
    picker.style.left = '0px';
    picker.style.top = '0px';
    picker.setAttribute('aria-hidden', 'false');

    const pw = picker.offsetWidth || 168;
    const ph = picker.offsetHeight || 140;
    const pad = 8;
    let left = localX + 10;
    let top = localY + 10;
    left = Math.max(pad, Math.min(left, canvasWrap.clientWidth - pw - pad));
    top = Math.max(pad, Math.min(top, canvasWrap.clientHeight - ph - pad));
    picker.style.left = `${left}px`;
    picker.style.top = `${top}px`;

    simulationFlightStatusPopupAircraftId = aircraftId;
    if (!simulationFlightStatusPopupOutsideHandler) {
        // Bubble phase (not capture): canvas mousedown must run first so a second click on the
        // callsign can run ASSUME/TRANSFER before this handler treats the click as "outside".
        simulationFlightStatusPopupOutsideHandler = (e) => {
            const pEl = document.getElementById('simulationFlightStatusPopup');
            if (!pEl || pEl.style.display === 'none') return;
            if (pEl.contains(e.target)) return;
            hideSimulationFlightStatusPopup();
        };
        document.addEventListener('mousedown', simulationFlightStatusPopupOutsideHandler, false);
    }
}

function openSimulationRwyPicker(aircraftId, clientX, clientY) {
    if (simulationOperationModeId !== 'DL' || simulationIsMonitorOnly) return;
    try { hideSimulationFlightStatusPopup(); } catch (e) {}
    if (isSimulationTtsSpeakingNow()) return;
    const picker = document.getElementById('simulationRwyPicker');
    const list = document.getElementById('simulationRwyPickerList');
    const canvasWrap = document.getElementById('simulationCanvas');
    if (!picker || !list || !canvasWrap) return;
    const ac = (window.simulationData?.aircraft || []).find(a => a && a.id === aircraftId);
    if (!ac) return;

    const destIcao = normalizeAirportIcao(ac.destination);
    const ap = getSimulationSectorAirports().find(a => normalizeAirportIcao(a?.icao) === destIcao);
    const runways = Array.isArray(ap?.runways) ? ap.runways : [];
    if (!destIcao || !runways.length) return;

    list.innerHTML = '';
    runways.forEach(rw => {
        const rid = rw?.id;
        const a = rw?.endA;
        const b = rw?.endB;
        const aName = normalizeRunwayDesignator(a?.name);
        const bName = normalizeRunwayDesignator(b?.name);
        if (aName) {
            const item = document.createElement('div');
            const isCur = (ac.destRunwayId && String(ac.destRunwayId) === String(rid) && ac.destRunwayEnd === 'A');
            item.className = 'sim-alv-item' + (isCur ? ' current' : '');
            item.textContent = aName;
            item.dataset.rwId = String(rid || '');
            item.dataset.rwEnd = 'A';
            item.dataset.rwName = aName;
            item.addEventListener('mousedown', (e) => {
                e.preventDefault();
                e.stopPropagation();
                ac.destRunwayId = item.dataset.rwId || null;
                ac.destRunwayEnd = item.dataset.rwEnd || null;
                ac.destRunwayEndName = item.dataset.rwName || null;
                // Changing runway invalidates any selected approach
                ac.selectedApproachId = null;
                ac.selectedApproachName = null;
                captureJoinerExePatchFromAircraft(ac);
                hideSimulationRwyPicker();
                drawSimulationCanvas();
            });
            list.appendChild(item);
        }
        if (bName) {
            const item = document.createElement('div');
            const isCur = (ac.destRunwayId && String(ac.destRunwayId) === String(rid) && ac.destRunwayEnd === 'B');
            item.className = 'sim-alv-item' + (isCur ? ' current' : '');
            item.textContent = bName;
            item.dataset.rwId = String(rid || '');
            item.dataset.rwEnd = 'B';
            item.dataset.rwName = bName;
            item.addEventListener('mousedown', (e) => {
                e.preventDefault();
                e.stopPropagation();
                ac.destRunwayId = item.dataset.rwId || null;
                ac.destRunwayEnd = item.dataset.rwEnd || null;
                ac.destRunwayEndName = item.dataset.rwName || null;
                ac.selectedApproachId = null;
                ac.selectedApproachName = null;
                captureJoinerExePatchFromAircraft(ac);
                hideSimulationRwyPicker();
                drawSimulationCanvas();
            });
            list.appendChild(item);
        }
    });

    if (!list.children.length) return;

    const r = canvasWrap.getBoundingClientRect();
    const localX = clientX - r.left;
    const localY = clientY - r.top;

    picker.style.display = 'block';
    picker.style.left = '0px';
    picker.style.top = '0px';

    const pw = picker.offsetWidth || 90;
    const ph = picker.offsetHeight || 220;
    const pad = 8;
    let left = localX + 10;
    let top = localY + 10;
    left = Math.max(pad, Math.min(left, canvasWrap.clientWidth - pw - pad));
    top = Math.max(pad, Math.min(top, canvasWrap.clientHeight - ph - pad));
    picker.style.left = `${left}px`;
    picker.style.top = `${top}px`;

    // Try to center current selection.
    const children = Array.from(list.children);
    const curIdx = children.findIndex(el => el.classList.contains('current'));
    if (curIdx >= 0) {
        const itemH = 26;
        list.scrollTop = Math.max(0, curIdx * itemH - 3 * itemH);
    } else {
        list.scrollTop = 0;
    }

    simulationRwyPickerAircraftId = aircraftId;
    if (!simulationRwyPickerOutsideHandler) {
        simulationRwyPickerOutsideHandler = (e) => {
            const p = document.getElementById('simulationRwyPicker');
            if (!p || p.style.display === 'none') return;
            if (p.contains(e.target)) return;
            hideSimulationRwyPicker();
        };
        document.addEventListener('mousedown', simulationRwyPickerOutsideHandler, true);
    }
}

function issueSimulationDirectTo(ac, wpIdx, opts = {}) {
    if (!ac) return;
    const acSeq = getAircraftForAtmTrajectorySequence(ac);
    if (!Array.isArray(acSeq.points)) return;
    const idx = parseInt(wpIdx, 10);
    if (!Number.isFinite(idx) || idx < 1 || idx >= acSeq.points.length) return;
    const p = acSeq.points[idx];
    if (!p || !isFinite(p.lat) || !isFinite(p.lon)) return;

    // Any new navigation clears "completed route" state.
    ac.routeCompleted = false;

    const silent = !!opts?.silent;
    const suppressCmdLog = !!opts?.suppressCmdLog;
    const suppressTts = !!opts?.suppressTts;
    const immediate = !!opts?.immediate;
    const preserveApproach = !!opts?.preserveApproach;
    const preserveManualHeading = !!opts?.preserveManualHeading;
    const silentTurnWpIdx = (opts?.silentTurnWpIdx != null && isFinite(opts?.silentTurnWpIdx)) ? parseInt(opts.silentTurnWpIdx, 10) : null;

    // PP: lateral commands go to host only; label updates locally until host state sync.
    if (isJoinerPpClient()) {
        if (silent) return;
        if (!silent || !preserveManualHeading) ac.selectedHeadingDeg = null;
        if (!silent || !preserveApproach) {
            ac.selectedApproachId = null;
            ac.selectedApproachName = null;
        }
        ac.routeProgressIdx = Math.max(0, idx - 1);
        ac.directToWpIdx = idx;
        ac.directToWpName = (p.name || '').toString().trim().toUpperCase() || `WP${idx}`;
        if (!suppressTts) {
            try {
                const spokenWp = getSimulationSpokenWaypointName(ac.directToWpName);
                const lat = (ac.headingNavLat != null && isFinite(ac.headingNavLat)) ? Number(ac.headingNavLat) : null;
                const lon = (ac.headingNavLon != null && isFinite(ac.headingNavLon)) ? Number(ac.headingNavLon) : null;
                const brg = (lat != null && lon != null) ? heading0to359(calculateBearingDegrees(lat, lon, p.lat, p.lon)) : null;
                let curHdg = null;
                if (ac.publishedHeadingDeg != null && isFinite(ac.publishedHeadingDeg)) curHdg = Number(ac.publishedHeadingDeg);
                else if (ac.currentHeadingDeg != null && isFinite(ac.currentHeadingDeg)) curHdg = Number(ac.currentHeadingDeg);
                const side = (curHdg != null && brg != null) ? getSimulationTurnSide(curHdg, brg) : null;
                const msg = side ? `turning ${side} to ${spokenWp}` : `turning to ${spokenWp}`;
                queueSimulationAircraftTtsReply(ac, 'DCT', msg);
            } catch (e) {}
        }
        ppJoinerPostLateralCommand(ac.id, { type: 'DCT', wpIdx: idx, immediate: true });
        return;
    }

    if (!silent && !suppressCmdLog) {
        try {
            pushSimulationDebugLog('CMD', ac, `DCT ${String((p.name || '').toString().trim().toUpperCase() || `WP${idx}`)}`);
        } catch (e) {}
    }

    // Selecting DCT overrides a manual heading display (label shows waypoint name instead).
    if (!silent || !preserveManualHeading) ac.selectedHeadingDeg = null;
    // Selecting DCT overrides any selected approach display
    if (!silent || !preserveApproach) {
        ac.selectedApproachId = null;
        ac.selectedApproachName = null;
    }

    // Update trajectory now: skip any waypoints before the selected one.
    ac.routeProgressIdx = Math.max(0, idx - 1);

    const simTimeSec = getEffectiveSimulationSimTimeMs() / 1000;
    const exePpLateralDisplayOnly = !silent && isSimulationExeWithPpAircraftRestrictions();
    const delaySec = (silent || immediate || exePpLateralDisplayOnly) ? 0 : (5 + Math.random() * 5); // 5–10s (manual), immediate (silent/immediate)

    // Re-base heading-nav from current published position (do not snap back to original route).
    if (!exePpLateralDisplayOnly) try {
        const simSec = getSimulationClockSeconds();
        const radarSecRaw = simulationSettings?.radarUpdateSeconds ?? SIM_SETTINGS_DEFAULTS.radarUpdateSeconds;
        const radarSec = Math.max(1, parseInt(radarSecRaw, 10) || SIM_SETTINGS_DEFAULTS.radarUpdateSeconds);
        const stNow = getAircraftPositionAtRadarUpdate(ac, simSec, radarSec);

        const spawn = parseInt(ac.spawnTimeSec, 10) || 0;
        const elapsedSinceSpawn = Math.max(0, simSec - spawn);
        const elapsedAtLastUpdate = Math.floor(elapsedSinceSpawn / radarSec) * radarSec;
        const lastUpdateSimSec = spawn + elapsedAtLastUpdate;
        const baseLat = (stNow && isFinite(stNow.lat)) ? stNow.lat : (isFinite(ac.headingNavLat) ? ac.headingNavLat : null);
        const baseLon = (stNow && isFinite(stNow.lon)) ? stNow.lon : (isFinite(ac.headingNavLon) ? ac.headingNavLon : null);
        const baseUpdateSec = (stNow && stNow.lastUpdateSimSec != null) ? stNow.lastUpdateSimSec : lastUpdateSimSec;

        if (baseLat != null && baseLon != null) {
            ac.navMode = 'heading';
            ac.headingNavLat = baseLat;
            ac.headingNavLon = baseLon;
            ac.headingNavLastUpdateSimSec = baseUpdateSec;
            if (!(ac.headingNavStatesByUpdateSec instanceof Map)) ac.headingNavStatesByUpdateSec = new Map();
            for (const k of ac.headingNavStatesByUpdateSec.keys()) {
                if (k > baseUpdateSec) ac.headingNavStatesByUpdateSec.delete(k);
            }
            let hdgSeed = null;
            try {
                if (ac.publishedHeadingDeg != null && isFinite(ac.publishedHeadingDeg)) hdgSeed = heading0to359(Number(ac.publishedHeadingDeg));
                else if (ac.currentHeadingDeg != null && isFinite(ac.currentHeadingDeg)) hdgSeed = heading0to359(Number(ac.currentHeadingDeg));
                else if (stNow?.next && isFinite(stNow.lat) && isFinite(stNow.lon) && isFinite(stNow.next.lat) && isFinite(stNow.next.lon)) {
                    hdgSeed = heading0to359(calculateBearingDegrees(stNow.lat, stNow.lon, stNow.next.lat, stNow.next.lon));
                }
            } catch (eH0) {}
            if (hdgSeed == null || !isFinite(hdgSeed)) hdgSeed = 0;
            ac.headingNavStatesByUpdateSec.set(baseUpdateSec, { lat: baseLat, lon: baseLon, hdg: hdgSeed });

            if (ac.currentHeadingDeg == null || !isFinite(ac.currentHeadingDeg)) {
                if (ac.publishedHeadingDeg != null && isFinite(ac.publishedHeadingDeg)) {
                    ac.currentHeadingDeg = heading0to359(ac.publishedHeadingDeg);
                } else if (stNow?.next && isFinite(stNow.lat) && isFinite(stNow.lon) && isFinite(stNow.next.lat) && isFinite(stNow.next.lon)) {
                    ac.currentHeadingDeg = heading0to359(calculateBearingDegrees(stNow.lat, stNow.lon, stNow.next.lat, stNow.next.lon));
                }
            }
        }
    } catch (e) {}

    if (silent) {
        ac.silentDirectToWpIdx = idx;
        ac.silentDirectToTurnWpIdx = (silentTurnWpIdx != null && Number.isFinite(silentTurnWpIdx)) ? silentTurnWpIdx : null;
    } else {
        ac.directToWpIdx = idx;
        ac.directToWpName = (p.name || '').toString().trim().toUpperCase() || `WP${idx}`;
        if (!suppressCmdLog) {
            try { pushSimulationDebugLog('CMD', ac, `DCT ${ac.directToWpName} (idx=${idx})`); } catch (e) {}
        }
    }

    // Turning model (same as heading command): delay then turn at banded random rate.
    if (exePpLateralDisplayOnly) {
        ac.headingTurnStartSimSec = null;
        ac.headingTurnRateDps = null;
        ac.headingTurnTargetDeg = null;
    } else {
        ac.headingTurnStartSimSec = simTimeSec + delaySec;
        ac.headingTurnRateDps = silent ? getMinTurnRateDpsForAircraft(ac) : pickTurnRateDpsForAircraft(ac);
        ac.headingTurnTargetDeg = null;
    }

    if (!silent && !suppressCmdLog) {
        try {
            pushSimulationDebugLog('ACT', ac, `DCT armed: idx=${idx} name=${ac.directToWpName} delay=${delaySec.toFixed(1)}s`);
        } catch (e) {}
    }

    // TTS reply (DL only): aggregated (2s after last input), callsign spoken once at end.
    if (!silent && !suppressTts) {
        try {
            const spokenWp = getSimulationSpokenWaypointName(ac.directToWpName);
            // Determine current heading for left/right wording.
            let curHdg = null;
            if (ac.publishedHeadingDeg != null && isFinite(ac.publishedHeadingDeg)) curHdg = Number(ac.publishedHeadingDeg);
            else if (ac.currentHeadingDeg != null && isFinite(ac.currentHeadingDeg)) curHdg = Number(ac.currentHeadingDeg);

            // Compute bearing to waypoint from current position (best-effort).
            const lat = (ac.headingNavLat != null && isFinite(ac.headingNavLat)) ? Number(ac.headingNavLat) : null;
            const lon = (ac.headingNavLon != null && isFinite(ac.headingNavLon)) ? Number(ac.headingNavLon) : null;
            const brg = (lat != null && lon != null) ? heading0to359(calculateBearingDegrees(lat, lon, p.lat, p.lon)) : null;
            const side = (curHdg != null && brg != null) ? getSimulationTurnSide(curHdg, brg) : null;
            const msg = side ? `turning ${side} to ${spokenWp}` : `turning to ${spokenWp}`;
            queueSimulationAircraftTtsReply(ac, 'DCT', msg);
        } catch (e) {}
    }
    captureJoinerExePatchFromAircraft(ac);
}

function cycleAircraftSpeedReadoutMode(ac) {
    if (!ac) return;
    const hasSel = !!(ac.speedSelectedType && ac.speedSelectedValue != null);
    const order = hasSel ? ['IAS', 'MACH', 'SELECTED'] : ['IAS', 'MACH'];
    const cur = (ac.speedReadoutMode || 'IAS').toString().toUpperCase();
    const idx = order.indexOf(cur);
    ac.speedReadoutMode = order[(idx >= 0 ? idx + 1 : 0) % order.length];
    // Manual override: prevent auto IAS/MACH switching within current band
    const mcFeet = Number(ac?.publishedModeCFeet ?? ac?.modeCFeet);
    const fl = isFinite(mcFeet) ? Math.round(mcFeet / 100) : parseInt(ac?.assignedFl ?? ac?.alv ?? 0, 10);
    const band = (Number.isFinite(fl) && fl > 315) ? 'HIGH' : 'LOW';
    ac.speedReadoutManualBand = band;
    captureJoinerExePatchFromAircraft(ac);
}

function applyAutoSpeedReadoutMode(ac) {
    if (!ac) return;
    const hasSel = !!(ac.speedSelectedType && ac.speedSelectedValue != null);
    if (hasSel) return; // auto switching must not affect selected-speed reading

    const mcFeet = Number(ac?.publishedModeCFeet ?? ac?.modeCFeet);
    const fl = isFinite(mcFeet) ? Math.round(mcFeet / 100) : parseInt(ac?.assignedFl ?? ac?.alv ?? 0, 10);
    const band = (Number.isFinite(fl) && fl > 315) ? 'HIGH' : 'LOW';

    // If user manually toggled within this band, respect it. If band changes, clear manual band.
    if (ac.speedReadoutManualBand && ac.speedReadoutManualBand !== band) {
        ac.speedReadoutManualBand = null;
    }
    if (ac.speedReadoutManualBand === band) return;

    const desired = (band === 'HIGH') ? 'MACH' : 'IAS';
    const cur = (ac.speedReadoutMode || 'IAS').toString().toUpperCase();
    if (cur === 'SELECTED') return; // should not happen when hasSel false, but keep safe
    if (cur !== desired) ac.speedReadoutMode = desired;
}

function openSimulationSpeedPicker(aircraftId, clientX, clientY) {
    if (simulationOperationModeId !== 'DL' || simulationIsMonitorOnly) return;
    try { hideSimulationFlightStatusPopup(); } catch (e) {}
    if (isSimulationTtsSpeakingNow()) return;
    if (!window.simulationData || !Array.isArray(window.simulationData.aircraft)) return;
    const ac = window.simulationData.aircraft.find(a => a && a.id === aircraftId);
    if (!ac) return;
    try { markSimulationAircraftTtsInputStart(ac, 'SPD'); } catch (e) {}

    const picker = document.getElementById('simulationSpeedPicker');
    const list = document.getElementById('simulationSpeedPickerList');
    const header = document.getElementById('simulationSpeedPickerHeader');
    const canvasWrap = document.getElementById('simulationCanvas');
    if (!picker || !list || !header || !canvasWrap) return;

    const mcFeetPub = Number(ac.publishedModeCFeet ?? ac.modeCFeet ?? ((parseInt(ac.assignedFl ?? ac.alv ?? 0, 10) || 0) * 100));
    const flPub = isFinite(mcFeetPub) ? Math.round(mcFeetPub / 100) : parseInt(ac.assignedFl ?? ac.alv ?? 0, 10);
    const isMachMode = Number.isFinite(flPub) && flPub > 315;

    const altFeetSpeed = isFinite(mcFeetPub) ? mcFeetPub : (flPub * 100);
    const ktasNow = (ac.modeSTasKt != null && isFinite(ac.modeSTasKt)) ? Number(ac.modeSTasKt) : null;
    const iasNow = (ktasNow != null) ? kiasFromKtas(ktasNow, altFeetSpeed) : null;
    const machNow = (ktasNow != null) ? machFromKtas(ktasNow, altFeetSpeed) : null;

    list.innerHTML = '';

    if (isMachMode) {
        header.textContent = 'MACH';
        const cur = (machNow != null && isFinite(machNow)) ? Number(machNow.toFixed(2)) : 0.80;
        for (let m = 0.95; m >= 0.30; m -= 0.01) {
            const mm = Number(m.toFixed(2));
            const item = document.createElement('div');
            item.className = 'sim-alv-item' + (mm === cur ? ' current' : '');
            item.textContent = mm.toFixed(2);
            item.dataset.value = item.textContent;
            item.addEventListener('mousedown', (e) => {
                e.preventDefault();
                e.stopPropagation();
                const next = parseFloat(item.dataset.value);
                if (!isFinite(next)) { hideSimulationSpeedPicker(); return; }
                applySimulationSpeedSelectionToAircraft(ac, 'MACH', next, { playTts: true });
                if (isJoinerPpClient()) {
                    ppJoinerPostLateralCommand(ac.id, { type: 'SPD', speedType: 'MACH', value: Number(next.toFixed(2)) });
                }
                hideSimulationSpeedPicker();
                drawSimulationCanvas();
            });
            list.appendChild(item);
        }
    } else {
        header.textContent = 'IAS';
        const cur = (iasNow != null && isFinite(iasNow)) ? Math.round(iasNow / 10) * 10 : 280;
        for (let k = 500; k >= 0; k -= 10) {
            const item = document.createElement('div');
            item.className = 'sim-alv-item' + (k === cur ? ' current' : '');
            item.textContent = String(k).padStart(3, '0');
            item.dataset.value = String(k);
            item.addEventListener('mousedown', (e) => {
                e.preventDefault();
                e.stopPropagation();
                const next = parseInt(item.dataset.value, 10);
                if (!Number.isFinite(next)) { hideSimulationSpeedPicker(); return; }
                applySimulationSpeedSelectionToAircraft(ac, 'IAS', next, { playTts: true });
                if (isJoinerPpClient()) {
                    ppJoinerPostLateralCommand(ac.id, { type: 'SPD', speedType: 'IAS', value: next });
                }
                hideSimulationSpeedPicker();
                drawSimulationCanvas();
            });
            list.appendChild(item);
        }
    }

    // Position near click point
    const r = canvasWrap.getBoundingClientRect();
    const localX = clientX - r.left;
    const localY = clientY - r.top;

    picker.style.display = 'block';
    picker.style.left = '0px';
    picker.style.top = '0px';

    const pw = picker.offsetWidth || 90;
    const ph = picker.offsetHeight || 220;
    const pad = 8;
    let left = localX + 10;
    let top = localY + 10;
    left = Math.max(pad, Math.min(left, canvasWrap.clientWidth - pw - pad));
    top = Math.max(pad, Math.min(top, canvasWrap.clientHeight - ph - pad));
    picker.style.left = `${left}px`;
    picker.style.top = `${top}px`;

    // Center the current (preselected) value in the visible 7-row window:
    // 3 above, current, 3 below (when not near ends).
    setTimeout(() => {
        try {
            const items = Array.from(list.querySelectorAll('.sim-alv-item'));
            const idx = items.findIndex(el => el.classList.contains('current'));
            if (idx < 0) return;
            const itemH = items[0]?.offsetHeight || 26;
            const padTop = parseFloat(getComputedStyle(list).paddingTop || '0') || 0;
            const target = padTop + Math.max(0, (idx - 3) * itemH);
            list.scrollTop = target;
        } catch (e) {}
    }, 0);

    simulationSpeedPickerAircraftId = aircraftId;

    if (!simulationSpeedPickerOutsideHandler) {
        simulationSpeedPickerOutsideHandler = (e) => {
            const p = document.getElementById('simulationSpeedPicker');
            if (!p || p.style.display === 'none') return;
            if (p.contains(e.target)) return;
            hideSimulationSpeedPicker();
        };
        document.addEventListener('mousedown', simulationSpeedPickerOutsideHandler, true);
    }
}

function openSimulationDctPicker(aircraftId, clientX, clientY) {
    if (simulationOperationModeId !== 'DL' || simulationIsMonitorOnly) return;
    try { hideSimulationFlightStatusPopup(); } catch (e) {}
    if (isSimulationTtsSpeakingNow()) return;
    if (!window.simulationData || !Array.isArray(window.simulationData.aircraft)) return;
    const ac = window.simulationData.aircraft.find(a => a && a.id === aircraftId);
    const acDct = getAircraftForDctTrajectoryUi(ac);
    if (!ac || !acDct || !Array.isArray(acDct.points) || acDct.points.length < 2) return;
    try { markSimulationAircraftTtsInputStart(ac, 'DCT'); } catch (e) {}

    const picker = document.getElementById('simulationDctPicker');
    const list = document.getElementById('simulationDctPickerList');
    const canvasWrap = document.getElementById('simulationCanvas');
    if (!picker || !list || !canvasWrap) return;

    const pts = acDct.points;
    const segIdx = Math.max(0, Math.min(pts.length - 2, parseInt(acDct.routeProgressIdx, 10) || 0));

    list.innerHTML = '';
    for (let i = segIdx + 1; i < pts.length; i++) {
        const p = pts[i];
        if (!p || !isFinite(p.lat) || !isFinite(p.lon)) continue;
        const name = (p.name || '').toString().trim().toUpperCase() || `WP${i}`;
        const item = document.createElement('div');
        item.className = 'sim-alv-item' + ((parseInt(acDct.directToWpIdx, 10) === i) ? ' current' : '');
        item.textContent = name;
        item.dataset.wpIdx = String(i);
        item.addEventListener('mousedown', (e) => {
            e.preventDefault();
            e.stopPropagation();
            const nextIdx = parseInt(item.dataset.wpIdx, 10);
            if (!Number.isFinite(nextIdx)) { hideSimulationDctPicker(); return; }
            if (parseInt(acDct.directToWpIdx, 10) === nextIdx) { hideSimulationDctPicker(); return; }
            issueSimulationDirectTo(ac, nextIdx);
            hideSimulationDctPicker();
            drawSimulationCanvas();
        });
        list.appendChild(item);
    }

    // Append runway approaches (if destination airport exists and runway selected)
    try {
        const destIcao = normalizeAirportIcao(ac.destination);
        const ap = getSimulationSectorAirports().find(a => normalizeAirportIcao(a?.icao) === destIcao);
        const rwId = (ac.destRunwayId != null) ? String(ac.destRunwayId) : null;
        const rw = (ap && rwId && Array.isArray(ap.runways)) ? ap.runways.find(r => r && String(r.id) === rwId) : null;
        const approaches = Array.isArray(rw?.approaches) ? rw.approaches : [];
        approaches.forEach(app => {
            const nm = normalizeApproachName(app?.name || '');
            if (!nm) return;
            const item = document.createElement('div');
            item.className = 'sim-alv-item' + ((ac.selectedApproachId && String(ac.selectedApproachId) === String(app.id)) ? ' current' : '');
            item.textContent = nm;
            item.dataset.appId = String(app.id || '');
            item.dataset.appName = nm;
            item.addEventListener('mousedown', (e) => {
                e.preventDefault();
                e.stopPropagation();
                const prevApproachId = ac.selectedApproachId;
                const prevApproachName = ac.selectedApproachName;
                const chosenApproachId = item.dataset.appId || null;
                const chosenApproachName = item.dataset.appName || null;
                try { pushSimulationDebugLog('CMD', ac, `APPROACH select ${chosenApproachName || ''}`.trim()); } catch (e0) {}
                // Localizer-type approaches (ILS/LLZ/GPS) (HEADING case only, per user spec):
                // - Detect if current heading intersects the 50 NM extended centerline segment.
                // - Create a temporary waypoint at the intersection.
                // - Continue on current heading to that point.
                // - Then follow approach procedure waypoint sequence, then runway threshold coordinates.
                try {
                    if (approachNameIsLocType(chosenApproachName)) {
                        const simSec = getSimulationClockSeconds();
                        const radarSecRaw = simulationSettings?.radarUpdateSeconds ?? SIM_SETTINGS_DEFAULTS.radarUpdateSeconds;
                        const radarSec = Math.max(1, parseInt(radarSecRaw, 10) || SIM_SETTINGS_DEFAULTS.radarUpdateSeconds);
                        const stNow = getAircraftPositionAtRadarUpdate(ac, simSec, radarSec);
                        const cl = computeExtendedCenterline50Nm(ac);

                        // ROUTE-NAV (not heading mode): just append approach waypoints + runway to the trajectory (no INTC).
                        // Keep the same "Cleared ..." TTS.
                        if (stNow && cl && ac.navMode !== 'heading') {
                            const appObj = approaches.find(a => a && String(a.id) === String(chosenApproachId)) || null;
                            const appPts = getApproachWaypointsLatLon(appObj);
                            const rwName = (ac.destRunwayEndName || 'RWY').toString().trim().toUpperCase() || 'RWY';
                            const rwPt = { lat: cl.runwayLat, lon: cl.runwayLon, name: rwName };

                            // Commit approach selection to label.
                            ac.selectedApproachId = chosenApproachId;
                            ac.selectedApproachName = chosenApproachName;

                            // TTS (DL): cleared approach
                            try {
                                const spokenApp = getSimulationSpokenApproachName(chosenApproachName);
                                queueSimulationAircraftTtsReply(ac, 'APP', `Cleared ${spokenApp || chosenApproachName}`);
                            } catch (eT0) {}

                            // Append to trajectory without disturbing current traveled distance.
                            try {
                                const orig = Array.isArray(ac.points) ? ac.points : [];
                                const nextPts = orig.slice();
                                (Array.isArray(appPts) ? appPts : []).forEach(p => {
                                    if (!p || !isFinite(p.lat) || !isFinite(p.lon)) return;
                                    nextPts.push({ lat: p.lat, lon: p.lon, name: (p.name || '').toString().trim().toUpperCase() });
                                });
                                // Append runway point (avoid duplicate exact last point).
                                const last = nextPts[nextPts.length - 1];
                                const sameLast = last && isFinite(last.lat) && isFinite(last.lon) && Math.abs(last.lat - rwPt.lat) < 1e-9 && Math.abs(last.lon - rwPt.lon) < 1e-9;
                                if (!sameLast) {
                                    nextPts.push({ lat: rwPt.lat, lon: rwPt.lon, name: rwName });
                                }
                                ac.points = nextPts;
                                ac._trackCache = null;
                                // Prevent route-nav travel integrator from resetting due to point-count change.
                                ac.routeNavTravelCacheN = nextPts.length;
                            } catch (eR0) {}

                            // Store GP/elevation for vertical logic (no lateral guidance).
                            try {
                                ac.approachActive = {
                                    type: 'LOC_PROC_ROUTE',
                                    name: chosenApproachName,
                                    mode: 'procedure',
                                    idx: 1,
                                    points: [],
                                    gpAngleDeg: (appObj?.gpAngleDeg != null && isFinite(appObj.gpAngleDeg)) ? Number(appObj.gpAngleDeg) : null,
                                    airportElevationFt: (ap?.elevationFt != null && isFinite(ap.elevationFt)) ? Number(ap.elevationFt) : 0
                                };
                            } catch (eV0) {}

                            captureJoinerExePatchFromAircraft(ac);
                            hideSimulationDctPicker();
                            drawSimulationCanvas();
                            return;
                        }
                        // "Maintain current heading" means the *actual current* heading at the moment the approach is selected
                        // (not necessarily the selected/target heading, which could still be turning).
                        const hdgHoldRaw = (ac.currentHeadingDeg != null && isFinite(ac.currentHeadingDeg))
                            ? Number(ac.currentHeadingDeg)
                            : (ac.publishedHeadingDeg != null && isFinite(ac.publishedHeadingDeg))
                                ? Number(ac.publishedHeadingDeg)
                                : (ac.selectedHeadingDeg != null && isFinite(ac.selectedHeadingDeg))
                                    ? Number(ac.selectedHeadingDeg)
                                    : null;
                        const hasManualHdg = (ac.navMode === 'heading' && hdgHoldRaw != null && isFinite(hdgHoldRaw));
                        if (stNow && cl && hasManualHdg) {
                            // If a heading has been commanded but the aircraft hasn't reached it yet,
                            // do NOT start the approach immediately. Let it complete the turn to that heading first,
                            // then compute INTC using the commanded heading.
                            const commandedHdg = (ac.selectedHeadingDeg != null && isFinite(ac.selectedHeadingDeg))
                                ? heading0to359(ac.selectedHeadingDeg)
                                : null;
                            const curHdgNow = (ac.currentHeadingDeg != null && isFinite(ac.currentHeadingDeg))
                                ? heading0to359(ac.currentHeadingDeg)
                                : null;
                            const deltaToCmd = (commandedHdg != null && curHdgNow != null) ? smallestHeadingDeltaAbs(curHdgNow, commandedHdg) : null;
                            const notYetOnCmd = (deltaToCmd != null && isFinite(deltaToCmd) && deltaToCmd > 0.5);
                            if (commandedHdg != null && notYetOnCmd) {
                                // Queue this approach arming until the commanded heading is reached.
                                const appObj = approaches.find(a => a && String(a.id) === String(chosenApproachId)) || null;
                                ac.pendingApproachArm = {
                                    type: 'LOC_PROC',
                                    approachId: chosenApproachId,
                                    approachName: chosenApproachName,
                                    appObj,
                                    waitForHeadingDeg: commandedHdg,
                                    createdAtSimSec: simSec,
                                    ttsClearedQueued: true
                                };
                                try {
                                    pushSimulationDebugLog('ACT', ac, `APP pending: wait to reach HDG ${formatHeadingFrom0to359(commandedHdg)} then compute INTC`);
                                } catch (eP) {}
                                // TTS (DL): say the approach clearance even though the action is queued.
                                // If later the heading cannot start the approach, we'll issue a second "Unable..." message.
                                try {
                                    const spokenApp = getSimulationSpokenApproachName(chosenApproachName);
                                    queueSimulationAircraftTtsReply(ac, 'APP', `Cleared ${spokenApp || chosenApproachName}`);
                                } catch (eT) {}
                                // Do not change label yet; retain current HDG/DCT display (e.g., Hxxx).
                                ac.selectedApproachId = prevApproachId ?? null;
                                ac.selectedApproachName = prevApproachName ?? null;
                                captureJoinerExePatchFromAircraft(ac);
                                hideSimulationDctPicker();
                                drawSimulationCanvas();
                                return;
                            }

                            const refLat = cl.runwayLat;
                            // Extended centerline segment: from opposite threshold through selected threshold, extend 50 NM beyond selected
                            const far = projectLatLonByNm(cl.thrSel.lat, cl.thrSel.lon, cl.brgIn, 50);
                            const segStart = latLonToLocalXY(cl.thrOpp.lat, cl.thrOpp.lon, refLat);
                            const segEnd = latLonToLocalXY(far.lat, far.lon, refLat);
                            const segDir = { x: segEnd.x - segStart.x, y: segEnd.y - segStart.y };

                            const p0 = latLonToLocalXY(stNow.lat, stNow.lon, refLat);
                            // If a commanded heading exists (and is already reached), use that heading for INTC definition.
                            const hdg = heading0to359((commandedHdg != null) ? commandedHdg : hdgHoldRaw);
                            const p1ll = projectLatLonByNm(stNow.lat, stNow.lon, hdg, 1);
                            const p1 = latLonToLocalXY(p1ll.lat, p1ll.lon, refLat);
                            const rayDir = { x: p1.x - p0.x, y: p1.y - p0.y };

                            const hit = intersectRayWithSegment(p0, rayDir, segStart, segDir);
                            if (hit) {
                                const ll = localXYToLatLon(hit.x, hit.y, refLat);
                                const distToRunwayNm = calculateNauticalMiles(ll.lat, ll.lon, cl.runwayLat, cl.runwayLon);
                                try {
                                    pushSimulationDebugLog('ACT', ac, `APP intersect: distToRWY=${isFinite(distToRunwayNm) ? distToRunwayNm.toFixed(1) : 'NaN'}nm hdg=${formatHeadingFrom0to359(hdg)}`);
                                } catch (e1) {}
                                if (isFinite(distToRunwayNm) && distToRunwayNm <= 50) {
                                    // If INTC is too close to the runway, do NOT arm the approach.
                                    // The controller must vector the aircraft further out to intercept.
                                    const minNm = Number(simulationSettings?.minLocApproachDistNm ?? SIM_SETTINGS_DEFAULTS.minLocApproachDistNm);
                                    if (distToRunwayNm < minNm) {
                                        try {
                                            const msg = 'Too close to the runway, request vector to intercept';
                                            ac.approachBlockedReason = 'TOO_CLOSE_INTC';
                                            ac.approachBlockedMsg = msg;
                                            ac.approachBlockedAtSimSec = getSimulationClockSeconds();
                                            pushSimulationDebugLog('ACT', ac, `APP blocked: INTC ${distToRunwayNm.toFixed(1)}nm < ${isFinite(minNm) ? minNm : 5}nm. ${msg}. Holding present heading; no turns.`);
                                        } catch (e0) {}
                                        // TTS (DL): unable to start approach
                                        try {
                                            queueSimulationAircraftTtsReply(ac, 'APP', 'Unable to start the approach, too close to the runway on that heading');
                                        } catch (eT) {}
                                        // Do not commit approach selection to the label (retain Hxxx / existing HDG_DCT state).
                                        try {
                                            ac.selectedApproachId = prevApproachId ?? null;
                                            ac.selectedApproachName = prevApproachName ?? null;
                                        } catch (e00) {}
                                        // Ensure no new turns are triggered; keep present heading.
                                        try {
                                            const hh = heading0to359(hdgHoldRaw);
                                            ac.currentHeadingDeg = hh;
                                            ac.headingTurnTargetDeg = null;
                                            ac.headingTurnStartSimSec = null;
                                            ac.headingTurnRateDps = null;
                                            ac.directToWpIdx = null;
                                            ac.directToWpName = null;
                                            ac.approachActive = null;
                                            ac.navMode = 'heading';
                                        } catch (e2) {}
                                    } else {
                                    // IMPORTANT: stop any in-progress auto-turning before we rewrite the trajectory,
                                    // otherwise the aircraft can briefly turn toward a previously-targeted route waypoint.
                                    try {
                                        // Cancel any pending/active turn targets from earlier logic.
                                        ac.headingTurnTargetDeg = null;
                                        ac.headingTurnStartSimSec = null;
                                        ac.headingTurnRateDps = null;

                                        // Ensure we are in heading-nav mode immediately.
                                        ac.navMode = 'heading';
                                    } catch (e) {}

                                    // Build procedure sequence: INTC -> approach waypoints -> runway(threshold, named as RWY)
                                    const appObj = approaches.find(a => a && String(a.id) === String(chosenApproachId)) || null;
                                    const appPts = getApproachWaypointsLatLon(appObj);
                                    // Keep only those procedure waypoints that are closer to the runway than INTC.
                                    const keptPts = (Array.isArray(appPts) ? appPts : []).filter(p => {
                                        if (!p || !isFinite(p.lat) || !isFinite(p.lon)) return false;
                                        const dWp = calculateNauticalMiles(p.lat, p.lon, cl.runwayLat, cl.runwayLon);
                                        return isFinite(dWp) && dWp < distToRunwayNm;
                                    });
                                    const rwName = (ac.destRunwayEndName || 'RWY').toString().trim().toUpperCase() || 'RWY';
                                    const rwPt = { lat: cl.runwayLat, lon: cl.runwayLon, name: rwName };
                                    const seq = [{ lat: ll.lat, lon: ll.lon, name: 'INTC' }, ...keptPts, rwPt];

                                    ac.approachActive = {
                                        type: 'LOC_PROC',
                                        name: chosenApproachName,
                                        mode: 'to_temp',
                                        points: seq,
                                        idx: 0,
                                        lastDistNm: null,
                                        gpAngleDeg: (appObj?.gpAngleDeg != null && isFinite(appObj.gpAngleDeg)) ? Number(appObj.gpAngleDeg) : null,
                                        airportElevationFt: (ap?.elevationFt != null && isFinite(ap.elevationFt)) ? Number(ap.elevationFt) : 0
                                    };
                                    // Commit approach selection to label ONLY when successfully armed.
                                    ac.selectedApproachId = chosenApproachId;
                                    ac.selectedApproachName = chosenApproachName;
                                    // TTS (DL): cleared approach
                                    try {
                                        const spokenApp = getSimulationSpokenApproachName(chosenApproachName);
                                        queueSimulationAircraftTtsReply(ac, 'APP', `Cleared ${spokenApp || chosenApproachName}`);
                                    } catch (eT2) {}
                                    try {
                                        pushSimulationDebugLog('ACT', ac, `APP armed: INTC(${distToRunwayNm.toFixed(1)}nm) + ${keptPts.length}/${appPts.length} WPs kept + RWY (${rwName}); direct-to INTC`);
                                    } catch (e2) {}

                                    // Replace remaining trajectory: (hidden current-pos) -> INTC -> approach waypoints -> RWY(name)
                                    // This deletes all old route waypoints above the procedure.
                                    try {
                                        const cur = { lat: stNow.lat, lon: stNow.lon, name: '' };
                                        ac.points = [cur, ...seq.map(p => ({ lat: p.lat, lon: p.lon, name: (p.name || '').toString().trim().toUpperCase() }))];
                                        ac.routeProgressIdx = 0;
                                        ac._trackCache = null;
                                        ac.routeNavTravelCacheN = null;
                                        ac.routeNavTraveledNmByUpdateSec = null;
                                        ac.routeNavLastUpdateSimSec = null;
                                        ac.routeNavTraveledNm = 0;
                                    } catch (e) {}

                                    // Ensure we actually HOLD this heading until intercept (prevents auto-follow of route).
                                    // Also ensure movement is heading-driven while waiting for the intercept.
                                    try {
                                        // Proceed direct to the temporary intercept point (INTC).
                                        // (We use DCT guidance instead of forcing a fixed heading.)
                                        ac.selectedHeadingDeg = null;
                                        ac.directToWpIdx = 1; // points[0] is hidden current-pos, points[1] is INTC
                                        ac.directToWpName = 'INTC';
                                        const simTimeSec = getEffectiveSimulationSimTimeMs() / 1000;
                                        ac.headingTurnStartSimSec = simTimeSec; // immediate
                                        if (ac.headingTurnRateDps == null || !isFinite(ac.headingTurnRateDps) || ac.headingTurnRateDps <= 0) {
                                            ac.headingTurnRateDps = pickTurnRateDpsForAircraft(ac);
                                        }
                                        // Target will be continuously updated toward INTC in updateSimulationAircraftHeadings().
                                        ac.headingTurnTargetDeg = null;
                                        ac.navMode = 'heading';
                                        // Re-base heading-nav from current published position.
                                        const spawn = parseInt(ac.spawnTimeSec, 10) || 0;
                                        const elapsedSinceSpawn = Math.max(0, simSec - spawn);
                                        const elapsedAtLastUpdate = Math.floor(elapsedSinceSpawn / radarSec) * radarSec;
                                        const lastUpdateSimSec = spawn + elapsedAtLastUpdate;
                                        const baseUpdateSec = (stNow.lastUpdateSimSec != null) ? stNow.lastUpdateSimSec : lastUpdateSimSec;
                                        ac.headingNavLat = stNow.lat;
                                        ac.headingNavLon = stNow.lon;
                                        ac.headingNavLastUpdateSimSec = baseUpdateSec;
                                        if (!(ac.headingNavStatesByUpdateSec instanceof Map)) ac.headingNavStatesByUpdateSec = new Map();
                                        for (const k of ac.headingNavStatesByUpdateSec.keys()) {
                                            if (k > baseUpdateSec) ac.headingNavStatesByUpdateSec.delete(k);
                                        }
                                        ac.headingNavStatesByUpdateSec.set(baseUpdateSec, { lat: stNow.lat, lon: stNow.lon });
                                    } catch (e) {}
                                    }
                                }
                            }
                        }
                    }
                } catch (e2) {}
                captureJoinerExePatchFromAircraft(ac);
                hideSimulationDctPicker();
                drawSimulationCanvas();
            });
            list.appendChild(item);

            // Under the procedure, show waypoint names (no altitude constraints)
            try {
                const pts = getApproachWaypointsLatLon(app);
                pts.forEach((p, j) => {
                    const nm2 = (p?.name || '').toString().trim().toUpperCase();
                    if (!nm2) return;
                    const sub = document.createElement('div');
                    sub.className = 'sim-alv-item sim-alv-subitem';
                    sub.textContent = nm2;
                    sub.dataset.appId = String(app?.id || '');
                    sub.dataset.appName = nm;
                    sub.dataset.appWpIdx = String(j);
                    sub.addEventListener('mousedown', (e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        try {
                            const chosenApproachId = sub.dataset.appId || null;
                            const chosenApproachName = sub.dataset.appName || null;
                            const chosenWpIdx = parseInt(sub.dataset.appWpIdx, 10);
                            if (!chosenApproachId || !chosenApproachName || !Number.isFinite(chosenWpIdx) || chosenWpIdx < 0) return;
                            const appObj = approaches.find(a => a && String(a.id) === String(chosenApproachId)) || null;
                            if (!appObj) return;
                            const appPts = getApproachWaypointsLatLon(appObj);
                            if (!Array.isArray(appPts) || chosenWpIdx >= appPts.length) return;
                            const chosenWp = appPts[chosenWpIdx];
                            if (!chosenWp || !isFinite(chosenWp.lat) || !isFinite(chosenWp.lon)) return;

                            const simSec = getSimulationClockSeconds();
                            const radarSecRaw = simulationSettings?.radarUpdateSeconds ?? SIM_SETTINGS_DEFAULTS.radarUpdateSeconds;
                            const radarSec = Math.max(1, parseInt(radarSecRaw, 10) || SIM_SETTINGS_DEFAULTS.radarUpdateSeconds);
                            const stNow = getAircraftPositionAtRadarUpdate(ac, simSec, radarSec);
                            const cl = computeExtendedCenterline50Nm(ac);
                            if (!stNow || !cl) return;

                            const rwName = (ac.destRunwayEndName || 'RWY').toString().trim().toUpperCase() || 'RWY';
                            const rwPt = { lat: cl.runwayLat, lon: cl.runwayLon, name: rwName };

                            const remaining = appPts.slice(chosenWpIdx).map(x => ({
                                lat: Number(x.lat),
                                lon: Number(x.lon),
                                name: (x.name || '').toString().trim().toUpperCase()
                            })).filter(x => isFinite(x.lat) && isFinite(x.lon));
                            if (!remaining.length) return;

                            // Rewrite trajectory: current position (hidden) -> selected approach WP -> remaining WPs -> RWY
                            const cur = { lat: stNow.lat, lon: stNow.lon, name: '' };
                            const seq = [...remaining, { lat: rwPt.lat, lon: rwPt.lon, name: rwName }];
                            ac.points = [cur, ...seq.map(p => ({ lat: p.lat, lon: p.lon, name: p.name }))];
                            ac.routeProgressIdx = 0;
                            ac._trackCache = null;
                            ac.routeNavTravelCacheN = null;
                            ac.routeNavTraveledNmByUpdateSec = null;
                            ac.routeNavLastUpdateSimSec = null;
                            ac.routeNavTraveledNm = 0;

                            // Commit approach selection to label (approach name has priority over DCT display).
                            ac.selectedApproachId = chosenApproachId;
                            ac.selectedApproachName = chosenApproachName;
                            ac.pendingApproachArm = null;

                            // Procedure guidance (no INTC): start at the selected waypoint.
                            ac.approachActive = {
                                type: 'LOC_PROC',
                                name: chosenApproachName,
                                mode: 'procedure',
                                points: seq,
                                idx: 0,
                                lastDistNm: null,
                                gpAngleDeg: (appObj?.gpAngleDeg != null && isFinite(appObj.gpAngleDeg)) ? Number(appObj.gpAngleDeg) : null,
                                airportElevationFt: (ap?.elevationFt != null && isFinite(ap.elevationFt)) ? Number(ap.elevationFt) : 0
                            };

                            // Manual action: proceed direct to the selected approach waypoint (points[1]),
                            // but suppress the default DCT TTS because we want the combined phrase below.
                            issueSimulationDirectTo(ac, 1, { preserveApproach: true, suppressCmdLog: true, suppressTts: true, immediate: true });

                            // TTS: Proceed direct to <WP> cleared <approach>.
                            try {
                                const spokenWp = getSimulationSpokenWaypointName((chosenWp.name || '').toString().trim().toUpperCase() || nm2);
                                const spokenApp = getSimulationSpokenApproachName(chosenApproachName);
                                const msg = `Proceed direct to ${spokenWp}, Cleared ${spokenApp || chosenApproachName}`.trim();
                                queueSimulationAircraftTtsReply(ac, 'APP', msg);
                            } catch (eT) {}

                            try { pushSimulationDebugLog('CMD', ac, `APP DCT ${nm2}: Cleared ${chosenApproachName}`); } catch (eL) {}
                        } catch (err) {}
                        hideSimulationDctPicker();
                        drawSimulationCanvas();
                    });
                    list.appendChild(sub);
                });
            } catch (e) {}
        });
    } catch (e) {}

    if (!list.children.length) return;

    const r = canvasWrap.getBoundingClientRect();
    const localX = clientX - r.left;
    const localY = clientY - r.top;

    picker.style.display = 'block';
    picker.style.left = '0px';
    picker.style.top = '0px';

    const pw = picker.offsetWidth || 160;
    const ph = picker.offsetHeight || 220;
    const pad = 8;
    let left = localX + 10;
    let top = localY + 10;
    left = Math.max(pad, Math.min(left, canvasWrap.clientWidth - pw - pad));
    top = Math.max(pad, Math.min(top, canvasWrap.clientHeight - ph - pad));
    picker.style.left = `${left}px`;
    picker.style.top = `${top}px`;

    // Try to center the currently active target.
    const children = Array.from(list.children);
    const curIdx = children.findIndex(el => el.classList.contains('current'));
    if (curIdx >= 0) {
        const itemH = 26;
        list.scrollTop = Math.max(0, curIdx * itemH - 3 * itemH);
    } else {
        list.scrollTop = 0;
    }

    simulationDctPickerAircraftId = aircraftId;
    if (!simulationDctPickerOutsideHandler) {
        simulationDctPickerOutsideHandler = (e) => {
            const p = document.getElementById('simulationDctPicker');
            if (!p || p.style.display === 'none') return;
            if (p.contains(e.target)) return;
            hideSimulationDctPicker();
        };
        document.addEventListener('mousedown', simulationDctPickerOutsideHandler, true);
    }
}

function openSimulationAlvPicker(aircraftId, clientX, clientY) {
    if (simulationOperationModeId !== 'DL' || simulationIsMonitorOnly) return;
    try { hideSimulationFlightStatusPopup(); } catch (e) {}
    if (isSimulationTtsSpeakingNow()) return;
    if (!window.simulationData || !Array.isArray(window.simulationData.aircraft)) return;
    const ac = window.simulationData.aircraft.find(a => a && a.id === aircraftId);
    if (!ac) return;
    try { markSimulationAircraftTtsInputStart(ac, 'ALV'); } catch (e) {}

    const picker = document.getElementById('simulationAlvPicker');
    const list = document.getElementById('simulationAlvPickerList');
    const canvasWrap = document.getElementById('simulationCanvas');
    if (!picker || !list || !canvasWrap) return;

    const cur = Math.max(0, Math.min(500, parseInt(ac.assignedFl ?? ac.alv, 10) || 0));

    list.innerHTML = '';
    for (let fl = 500; fl >= 0; fl -= 10) {
        const item = document.createElement('div');
        item.className = 'sim-alv-item' + (fl === cur ? ' current' : '');
        item.textContent = String(fl).padStart(3, '0');
        item.dataset.fl = String(fl);
        item.addEventListener('mousedown', (e) => {
            e.preventDefault();
            e.stopPropagation();
            const next = parseInt(item.dataset.fl, 10);
            if (!Number.isFinite(next)) { hideSimulationAlvPicker(); return; }
            if (next === cur) { hideSimulationAlvPicker(); return; }

            // TTS reply (DL only): aggregated (2s after last input), callsign spoken once at end.
            try {
                const mcFeetNow = Number(ac?.publishedModeCFeet ?? ac?.modeCFeet);
                const flNow = isFinite(mcFeetNow) ? Math.round(mcFeetNow / 100) : cur;
                const flTxt = String(Math.max(0, Math.min(999, Math.trunc(next)))).padStart(3, '0');
                const flSpoken = flTxt.split('').join(' ');
                const msg = (Number.isFinite(flNow) && next < flNow)
                    ? `Descending to Flight Level ${flSpoken}`
                    : `Climbing to Flight Level ${flSpoken}`;
                queueSimulationAircraftTtsReply(ac, 'ALV', msg);
            } catch (e) {}

            // Apply ALV immediately (runtime only)
            ac.assignedFl = next;
            if (isJoinerExeClient()) scheduleExeAlvModeSVerifyAfterInput(ac);

            // PP: host computes Mode-S + ROC; do not change local physics here beyond label hint.
            if (isJoinerPpClient()) {
                ppJoinerPostLateralCommand(ac.id, { type: 'ALV', targetFl: next });
                hideSimulationAlvPicker();
                drawSimulationCanvas();
                return;
            }

            if (isSimulationExeWithPpAircraftRestrictions()) {
                // EXE + PP on sector: show cleared level on label only — no Mode-S change, no climb/descent.
                captureJoinerExePatchFromAircraft(ac);
                hideSimulationAlvPicker();
                drawSimulationCanvas();
                return;
            }

            // Reset any in-progress climb/descent until Mode-S updates
            ac.rocFpm = 0;
            ac.rocTargetFpm = 0;
            ac.rocRampStartSimSec = null;
            ac.rocRampDurationSec = null;

            // Schedule Mode-S update in 3-5 seconds (simulation time)
            const simTimeSec = getEffectiveSimulationSimTimeMs() / 1000;
            ac.pendingModeSTargetFl = next;
            ac.pendingModeSAtSimSec = simTimeSec + (3 + Math.random() * 2);

            captureJoinerExePatchFromAircraft(ac);
            hideSimulationAlvPicker();
            drawSimulationCanvas();
        });
        list.appendChild(item);
    }

    // Position near click point (relative to simulation canvas container)
    const r = canvasWrap.getBoundingClientRect();
    const localX = clientX - r.left;
    const localY = clientY - r.top;

    picker.style.display = 'block';
    picker.style.left = '0px';
    picker.style.top = '0px';

    // After display to measure size
    const pw = picker.offsetWidth || 120;
    const ph = picker.offsetHeight || 220;
    const pad = 8;
    let left = localX + 10;
    let top = localY + 10;
    left = Math.max(pad, Math.min(left, canvasWrap.clientWidth - pw - pad));
    top = Math.max(pad, Math.min(top, canvasWrap.clientHeight - ph - pad));
    picker.style.left = `${left}px`;
    picker.style.top = `${top}px`;

    // Scroll list so current is in the middle (7 lines visible)
    const idx = Math.round((500 - cur) / 10); // index from top (since list is descending)
    const itemH = 26;
    const targetScroll = Math.max(0, idx * itemH - 3 * itemH);
    list.scrollTop = targetScroll;

    simulationAlvPickerAircraftId = aircraftId;

    // Click outside closes with no action
    if (!simulationAlvPickerOutsideHandler) {
        simulationAlvPickerOutsideHandler = (e) => {
            const p = document.getElementById('simulationAlvPicker');
            if (!p || p.style.display === 'none') return;
            if (p.contains(e.target)) return;
            hideSimulationAlvPicker();
        };
        document.addEventListener('mousedown', simulationAlvPickerOutsideHandler, true);
    }
}

let pendingSimulationLabelAuthAction = null; // () => void

function openSimulationLabelAuthModal(title, onSuccess) {
    pendingSimulationLabelAuthAction = onSuccess || null;
    const t = document.getElementById('simulationLabelAuthTitle');
    const pw = document.getElementById('simulationLabelAuthPassword');
    const err = document.getElementById('simulationLabelAuthError');
    if (t) t.textContent = title || 'Authentication required';
    if (pw) pw.value = '';
    if (err) err.style.display = 'none';
    openModal('simulationLabelAuthModal');
    setTimeout(() => pw?.focus(), 50);
}

function syncSimulationSettingsControlsFromState() {
    const el = document.getElementById('radarUpdateSeconds');
    if (el) el.value = String(simulationSettings.radarUpdateSeconds ?? SIM_SETTINGS_DEFAULTS.radarUpdateSeconds);
    const hd = document.getElementById('historyDotsSelect');
    if (hd) hd.value = String(simulationSettings.historyDots ?? SIM_SETTINGS_DEFAULTS.historyDots);
    const tdm = document.getElementById('simulationTrajectoryDisplayMode');
    if (tdm) tdm.value = (simulationSettings.trajectoryDisplayMode ?? SIM_SETTINGS_DEFAULTS.trajectoryDisplayMode) || 'point_to_point';
    const tsl = document.getElementById('simulationTrajectoryShowSelect');
    if (tsl) tsl.value = (simulationSettings.trajectoryShowLabels ?? SIM_SETTINGS_DEFAULTS.trajectoryShowLabels) || 'estimates_and_fl';
    const zs = document.getElementById('simulationZoomSensitivity');
    if (zs) zs.value = String(simulationSettings.zoomSensitivity ?? SIM_SETTINGS_DEFAULTS.zoomSensitivity);
    const lmb = document.getElementById('simulationLabelMoveSelect');
    if (lmb) lmb.value = (simulationSettings.labelMoveButton ?? SIM_SETTINGS_DEFAULTS.labelMoveButton) || 'left';
    const hsi = document.getElementById('simulationHeadingSelectIncrement');
    if (hsi) hsi.value = String(simulationSettings.headingSelectIncrement ?? SIM_SETTINGS_DEFAULTS.headingSelectIncrement);
    const md = document.getElementById('simulationMinLocApproachDistNm');
    if (md) md.value = String(simulationSettings.minLocApproachDistNm ?? SIM_SETTINGS_DEFAULTS.minLocApproachDistNm);
    const plm = document.getElementById('simulationProbingLevelSelect');
    if (plm) plm.value = (simulationSettings.probingLevelMode ?? SIM_SETTINGS_DEFAULTS.probingLevelMode) || 'off';
    const ph = document.getElementById('simulationProbingHighlightColor');
    if (ph) ph.value = simulationSettings.probingHighlightColor ?? SIM_SETTINGS_DEFAULTS.probingHighlightColor;
    const pd = document.getElementById('simulationProbingDimColor');
    if (pd) pd.value = simulationSettings.probingDimColor ?? SIM_SETTINGS_DEFAULTS.probingDimColor;
    const srCol = document.getElementById('simulationSelectedAircraftRingColor');
    if (srCol) srCol.value = simulationSettings.selectedAircraftRingColor ?? SIM_SETTINGS_DEFAULTS.selectedAircraftRingColor;
    const srTh = document.getElementById('simulationSelectedAircraftRingThickness');
    if (srTh) srTh.value = String(simulationSettings.selectedAircraftRingThicknessPx ?? SIM_SETTINGS_DEFAULTS.selectedAircraftRingThicknessPx);
    syncSimulationLabelEditorControlsFromState();
}

function syncFlightStatusColorsModalFromState() {
    for (const key of FLIGHT_STATUS_FST_KEYS) {
        const def = SIM_SETTINGS_DEFAULTS.flightStatusColors[key];
        const row = simulationSettings.flightStatusColors?.[key] ?? def;
        const pri = document.getElementById(`fstColorPrimary_${key}`);
        const sec = document.getElementById(`fstColorSecondary_${key}`);
        if (pri) pri.value = row.primary || def.primary;
        if (sec) sec.value = row.secondary || def.secondary;
    }
}

function saveFlightStatusColorsFromControls() {
    const isHex6Local = (s) => /^#[0-9a-fA-F]{6}$/.test((s || '').toString().trim());
    if (!simulationSettings.flightStatusColors) {
        simulationSettings.flightStatusColors = JSON.parse(JSON.stringify(SIM_SETTINGS_DEFAULTS.flightStatusColors));
    }
    for (const key of FLIGHT_STATUS_FST_KEYS) {
        const def = SIM_SETTINGS_DEFAULTS.flightStatusColors[key];
        const priEl = document.getElementById(`fstColorPrimary_${key}`);
        const secEl = document.getElementById(`fstColorSecondary_${key}`);
        const p = priEl?.value;
        const s = secEl?.value;
        simulationSettings.flightStatusColors[key] = {
            primary: isHex6Local(p) ? p : def.primary,
            secondary: isHex6Local(s) ? s : def.secondary
        };
    }
    saveSimulationSettings();
}

function syncStcaParametersControlsFromState() {
    const nm = document.getElementById('stcaGeneralNm');
    if (nm) nm.value = String(simulationSettings.stcaGeneralNm ?? SIM_SETTINGS_DEFAULTS.stcaGeneralNm);
    const sec = document.getElementById('stcaLookAheadSeconds');
    if (sec) sec.value = String(simulationSettings.stcaLookAheadSeconds ?? SIM_SETTINGS_DEFAULTS.stcaLookAheadSeconds);
    const type = document.getElementById('stcaTypeSelect');
    if (type) type.value = (simulationSettings.stcaType ?? SIM_SETTINGS_DEFAULTS.stcaType) || 'on_track';
    const showTrigger = document.getElementById('stcaShowTriggerSelect');
    if (showTrigger) showTrigger.value = (simulationSettings.stcaShowTrigger ?? SIM_SETTINGS_DEFAULTS.stcaShowTrigger) || 'off';
}

function saveStcaParametersFromControls() {
    const nmEl = document.getElementById('stcaGeneralNm');
    const nm = parseFloat(nmEl?.value, 10);
    simulationSettings.stcaGeneralNm = (Number.isFinite(nm) && nm >= 0) ? nm : SIM_SETTINGS_DEFAULTS.stcaGeneralNm;
    const secEl = document.getElementById('stcaLookAheadSeconds');
    const sec = parseInt(secEl?.value, 10);
    simulationSettings.stcaLookAheadSeconds = (Number.isFinite(sec) && sec >= 1) ? sec : SIM_SETTINGS_DEFAULTS.stcaLookAheadSeconds;
    const typeVal = (document.getElementById('stcaTypeSelect')?.value || '').toString().toLowerCase();
    simulationSettings.stcaType = (typeVal === 'on_trajectory' || typeVal === 'on_track_and_trajectory' || typeVal === 'on_track') ? typeVal : SIM_SETTINGS_DEFAULTS.stcaType;
    const showTriggerVal = (document.getElementById('stcaShowTriggerSelect')?.value || '').toString().toLowerCase();
    simulationSettings.stcaShowTrigger = (showTriggerVal === 'on' || showTriggerVal === 'off') ? showTriggerVal : SIM_SETTINGS_DEFAULTS.stcaShowTrigger;
    try { localStorage.setItem(SIM_SETTINGS_STORAGE_KEY, JSON.stringify(simulationSettings)); } catch (e) {}
}

function applySimulationSettingsFromControls() {
    const el = document.getElementById('radarUpdateSeconds');
    const v = parseInt(el?.value, 10);
    simulationSettings.radarUpdateSeconds = (Number.isFinite(v) && v >= 1 && v <= 60) ? v : SIM_SETTINGS_DEFAULTS.radarUpdateSeconds;

    const hd = document.getElementById('historyDotsSelect');
    const n = parseInt(hd?.value, 10);
    simulationSettings.historyDots = (Number.isFinite(n) && n >= 0 && n <= 7) ? n : SIM_SETTINGS_DEFAULTS.historyDots;

    const tdm = (document.getElementById('simulationTrajectoryDisplayMode')?.value || '').toString().toLowerCase();
    simulationSettings.trajectoryDisplayMode = (tdm === 'turn_radius' || tdm === 'point_to_point') ? tdm : SIM_SETTINGS_DEFAULTS.trajectoryDisplayMode;

    const tsl = (document.getElementById('simulationTrajectoryShowSelect')?.value || '').toString().toLowerCase();
    simulationSettings.trajectoryShowLabels = (tsl === 'estimates_only' || tsl === 'estimates_and_fl') ? tsl : SIM_SETTINGS_DEFAULTS.trajectoryShowLabels;

    const zs = document.getElementById('simulationZoomSensitivity');
    const z = parseInt(zs?.value, 10);
    simulationSettings.zoomSensitivity = (Number.isFinite(z) && z >= 1 && z <= 10) ? z : SIM_SETTINGS_DEFAULTS.zoomSensitivity;

    const lmb = document.getElementById('simulationLabelMoveSelect');
    const mv = (lmb?.value || '').toString().toLowerCase();
    simulationSettings.labelMoveButton = (mv === 'middle' || mv === 'right' || mv === 'left') ? mv : SIM_SETTINGS_DEFAULTS.labelMoveButton;

    const hsi = document.getElementById('simulationHeadingSelectIncrement');
    const inc = parseInt(hsi?.value, 10);
    simulationSettings.headingSelectIncrement = (inc === 1 || inc === 5 || inc === 10) ? inc : SIM_SETTINGS_DEFAULTS.headingSelectIncrement;

    const md = document.getElementById('simulationMinLocApproachDistNm');
    const m = parseInt(md?.value, 10);
    simulationSettings.minLocApproachDistNm = (Number.isFinite(m) && m >= 1 && m <= 15) ? m : SIM_SETTINGS_DEFAULTS.minLocApproachDistNm;

    const plm = document.getElementById('simulationProbingLevelSelect');
    const pm = (plm?.value || '').toString().toLowerCase();
    simulationSettings.probingLevelMode = (pm === 'on' || pm === 'same_route' || pm === 'same_crossing_routes' || pm === 'off') ? pm : SIM_SETTINGS_DEFAULTS.probingLevelMode;

    const ph = document.getElementById('simulationProbingHighlightColor');
    const pd = document.getElementById('simulationProbingDimColor');
    const isHex6 = (s) => /^#[0-9a-fA-F]{6}$/.test((s || '').toString().trim());
    simulationSettings.probingHighlightColor = isHex6(ph?.value) ? ph.value : SIM_SETTINGS_DEFAULTS.probingHighlightColor;
    simulationSettings.probingDimColor = isHex6(pd?.value) ? pd.value : SIM_SETTINGS_DEFAULTS.probingDimColor;

    const srCol = document.getElementById('simulationSelectedAircraftRingColor');
    const srTh = document.getElementById('simulationSelectedAircraftRingThickness');
    simulationSettings.selectedAircraftRingColor = isHex6(srCol?.value) ? srCol.value : SIM_SETTINGS_DEFAULTS.selectedAircraftRingColor;
    const rt = parseInt(srTh?.value, 10);
    simulationSettings.selectedAircraftRingThicknessPx = (Number.isFinite(rt) && rt >= 1 && rt <= 12) ? rt : SIM_SETTINGS_DEFAULTS.selectedAircraftRingThicknessPx;

    applySimulationLabelEditorControlsToState();
}

function renderTurnRadiusEditor() {
    const grid = document.getElementById('turnRadiusGrid');
    if (!grid) return;
    const bands = Array.isArray(TURN_RATE_BANDS) ? TURN_RATE_BANDS : TURN_RATE_BANDS_DEFAULT;
    grid.innerHTML = '';

    // headers
    const addHeader = (txt) => {
        const d = document.createElement('div');
        d.className = 'turn-radius-col-header';
        d.textContent = txt;
        grid.appendChild(d);
    };
    addHeader('BAND');
    addHeader('FROM FL');
    addHeader('TO FL');
    addHeader('MIN °/SEC');
    addHeader('MAX °/SEC');

    bands.forEach((b, idx) => {
        const band = b || {};
        const minFl = parseInt(band.minFl, 10);
        const maxFl = (band.maxFl === null || band.maxFl === undefined) ? null : parseInt(band.maxFl, 10);
        const minDps = Number(band.minDps);
        const maxDps = Number(band.maxDps);

        const label = document.createElement('div');
        label.className = 'turn-radius-row-label';
        const maxTxt = (maxFl == null || !Number.isFinite(maxFl)) ? 'UNL' : String(maxFl);
        label.textContent = `FL ${Number.isFinite(minFl) ? minFl : 0} – ${maxTxt}`;
        grid.appendChild(label);

        const mkNum = (value, field, opts = {}) => {
            const wrap = document.createElement('div');
            wrap.className = 'turn-radius-row-input';
            const input = document.createElement('input');
            input.type = 'number';
            input.className = 'form-input';
            input.value = (value == null || !isFinite(value)) ? '' : String(value);
            if (opts.step != null) input.step = String(opts.step);
            if (opts.min != null) input.min = String(opts.min);
            if (opts.max != null) input.max = String(opts.max);
            input.dataset.idx = String(idx);
            input.dataset.field = field;
            wrap.appendChild(input);
            return wrap;
        };

        grid.appendChild(mkNum(Number.isFinite(minFl) ? minFl : 0, 'minFl', { step: 1, min: 0, max: 500 }));
        const toWrap = mkNum((maxFl == null || !Number.isFinite(maxFl)) ? '' : maxFl, 'maxFl', { step: 1, min: 0, max: 500 });
        grid.appendChild(toWrap);
        grid.appendChild(mkNum(isFinite(minDps) ? minDps : '', 'minDps', { step: 0.1, min: 0.1, max: 20 }));
        grid.appendChild(mkNum(isFinite(maxDps) ? maxDps : '', 'maxDps', { step: 0.1, min: 0.1, max: 20 }));
    });
}

function openTurnRadiusEditor() {
    const el = document.getElementById('turnRadiusEditor');
    if (!el) return;
    loadTurnRateBands();
    renderTurnRadiusEditor();
    el.style.display = 'block';
}

function closeTurnRadiusEditor() {
    const el = document.getElementById('turnRadiusEditor');
    if (!el) return;
    el.style.display = 'none';
}

function saveSimulationMap() {
    try {
        localStorage.setItem(SIM_MAP_STORAGE_KEY, JSON.stringify(simulationMap));
    } catch (e) {
        // ignore
    }
}

function getSimulationSectorAirports() {
    const airports = window.simulationData?.airports
        ?? window.simulationData?.sector?.airports
        ?? [];
    return Array.isArray(airports) ? airports : [];
}

function getSimulationRunwayKey(airportIcao, runway) {
    const icao = normalizeAirportIcao(airportIcao);
    const rid = (runway && runway.id != null) ? String(runway.id) : '';
    if (icao && rid) return `${icao}:${rid}`;
    const a = normalizeRunwayDesignator(runway?.endA?.name);
    const b = normalizeRunwayDesignator(runway?.endB?.name);
    return `${icao}:${a}-${b}`;
}

function updateSimulationMapSummary() {
    const summaryEl = document.getElementById('simRoutesSelectedSummary');
    if (!summaryEl) return;
    if (!window.simulationData || !Array.isArray(window.simulationData.routes)) {
        summaryEl.textContent = 'All routes';
        return;
    }
    if (!simulationMap.routes.enabled) {
        summaryEl.textContent = 'Routes off';
        return;
    }
    const routes = window.simulationData.routes || [];
    if (!simulationMap.routes.selectedKeys) {
        summaryEl.textContent = routes.length ? 'All routes' : 'No routes';
        return;
    }
    const selectedCount = simulationMap.routes.selectedKeys.length;
    summaryEl.textContent = `${selectedCount}/${routes.length} selected`;
}

function updateSimulationAirportsSummary() {
    const summaryEl = document.getElementById('simAirportsSelectedSummary');
    if (!summaryEl) return;
    const airports = getSimulationSectorAirports();
    if (!simulationMap.airports.enabled) {
        summaryEl.textContent = 'Airports off';
        return;
    }
    if (!simulationMap.airports.selectedIcaos) {
        summaryEl.textContent = airports.length ? 'All airports' : 'No airports';
        return;
    }
    summaryEl.textContent = `${simulationMap.airports.selectedIcaos.length}/${airports.length} selected`;
}

function updateSimulationRunwaysSummary() {
    const summaryEl = document.getElementById('simRunwaysSelectedSummary');
    if (!summaryEl) return;
    const airports = getSimulationSectorAirports();
    const runways = [];
    airports.forEach(ap => (Array.isArray(ap?.runways) ? ap.runways : []).forEach(rw => runways.push({ ap, rw })));
    if (!simulationMap.runways.enabled) {
        summaryEl.textContent = 'Runways off';
        return;
    }
    if (!simulationMap.runways.selectedKeys) {
        summaryEl.textContent = runways.length ? 'All runways' : 'No runways';
        return;
    }
    summaryEl.textContent = `${simulationMap.runways.selectedKeys.length}/${runways.length} selected`;
}

function renderSimulationRoutesCheckboxes() {
    const list = document.getElementById('simRoutesCheckboxList');
    if (!list) return;
    list.innerHTML = '';

    const routes = window.simulationData?.routes || [];
    if (!routes.length) {
        list.innerHTML = '<div style="color: rgba(245, 247, 250, 0.7); font-size: 0.85rem;">No routes in this sector.</div>';
        return;
    }

    const selected = new Set(simulationMap.routes.selectedKeys || []);

    routes.forEach((route, idx) => {
        const key = getRouteKey(route, idx);
        const label = (route && route.name) ? route.name : `Route ${idx + 1}`;

        const row = document.createElement('label');
        row.className = 'sim-route-checkbox';

        const cb = document.createElement('input');
        cb.type = 'checkbox';
        cb.checked = simulationMap.routes.selectedKeys ? selected.has(key) : true;
        cb.dataset.routeKey = key;

        cb.addEventListener('change', () => {
            // if we're in "all routes" mode, switch to selective with all checked first
            if (!simulationMap.routes.selectedKeys) {
                simulationMap.routes.selectedKeys = routes.map((r, i) => getRouteKey(r, i));
            }
            const s = new Set(simulationMap.routes.selectedKeys);
            if (cb.checked) s.add(key);
            else s.delete(key);
            simulationMap.routes.selectedKeys = Array.from(s);
            saveSimulationMap();
            updateSimulationMapSummary();
            drawSimulationCanvas();
        });

        const text = document.createElement('span');
        text.textContent = label;

        row.appendChild(cb);
        row.appendChild(text);
        list.appendChild(row);
    });
}

function renderSimulationAirportsCheckboxes() {
    const list = document.getElementById('simAirportsCheckboxList');
    if (!list) return;
    list.innerHTML = '';

    const airports = getSimulationSectorAirports();
    if (!airports.length) {
        list.innerHTML = '<div style="color: rgba(245, 247, 250, 0.7); font-size: 0.85rem;">No airports in this sector.</div>';
        return;
    }
    const selected = new Set(simulationMap.airports.selectedIcaos || []);

    airports.forEach(ap => {
        const icao = normalizeAirportIcao(ap?.icao);
        if (!icao) return;
        const row = document.createElement('label');
        row.className = 'sim-route-checkbox';
        const cb = document.createElement('input');
        cb.type = 'checkbox';
        cb.checked = simulationMap.airports.selectedIcaos ? selected.has(icao) : true;
        cb.dataset.icao = icao;
        cb.addEventListener('change', () => {
            if (!simulationMap.airports.selectedIcaos) {
                simulationMap.airports.selectedIcaos = airports.map(a => normalizeAirportIcao(a?.icao)).filter(Boolean);
            }
            const s = new Set(simulationMap.airports.selectedIcaos);
            if (cb.checked) s.add(icao);
            else s.delete(icao);
            simulationMap.airports.selectedIcaos = Array.from(s);
            saveSimulationMap();
            updateSimulationAirportsSummary();
            drawSimulationCanvas();
        });
        const text = document.createElement('span');
        text.textContent = icao;
        row.appendChild(cb);
        row.appendChild(text);
        list.appendChild(row);
    });
}

function renderSimulationRunwaysCheckboxes() {
    const list = document.getElementById('simRunwaysCheckboxList');
    if (!list) return;
    list.innerHTML = '';

    const airports = getSimulationSectorAirports();
    const rows = [];
    airports.forEach(ap => {
        const icao = normalizeAirportIcao(ap?.icao);
        (Array.isArray(ap?.runways) ? ap.runways : []).forEach(rw => rows.push({ icao, rw }));
    });

    if (!rows.length) {
        list.innerHTML = '<div style="color: rgba(245, 247, 250, 0.7); font-size: 0.85rem;">No runways in this sector.</div>';
        return;
    }

    const selected = new Set(simulationMap.runways.selectedKeys || []);
    rows.forEach(({ icao, rw }) => {
        const key = getSimulationRunwayKey(icao, rw);
        const a = normalizeRunwayDesignator(rw?.endA?.name);
        const b = normalizeRunwayDesignator(rw?.endB?.name);
        const label = `${icao} ${a}/${b}`;

        const row = document.createElement('label');
        row.className = 'sim-route-checkbox';
        const cb = document.createElement('input');
        cb.type = 'checkbox';
        cb.checked = simulationMap.runways.selectedKeys ? selected.has(key) : true;
        cb.dataset.runwayKey = key;
        cb.addEventListener('change', () => {
            if (!simulationMap.runways.selectedKeys) {
                simulationMap.runways.selectedKeys = rows.map(r => getSimulationRunwayKey(r.icao, r.rw));
            }
            const s = new Set(simulationMap.runways.selectedKeys);
            if (cb.checked) s.add(key);
            else s.delete(key);
            simulationMap.runways.selectedKeys = Array.from(s);
            saveSimulationMap();
            updateSimulationRunwaysSummary();
            drawSimulationCanvas();
        });
        const text = document.createElement('span');
        text.textContent = label;
        row.appendChild(cb);
        row.appendChild(text);
        list.appendChild(row);
    });
}

function syncSimulationMapControlsFromState() {
    const wpNamesEnabled = document.getElementById('simWpNamesEnabled');
    const wpNameSize = document.getElementById('simWpNameSize');
    const wpTriEnabled = document.getElementById('simWpTriangleEnabled');
    const wpTriSize = document.getElementById('simWpTriangleSize');
    const routesEnabled = document.getElementById('simRoutesEnabled');
    const boundariesEnabled = document.getElementById('simBoundariesEnabled');
    const latLonLinesEnabled = document.getElementById('simLatLonLinesEnabled');
    const centerWpEnabled = document.getElementById('simCenterWpEnabled');
    const airportsEnabled = document.getElementById('simAirportsEnabled');
    const runwaysEnabled = document.getElementById('simRunwaysEnabled');
    const labelSize = document.getElementById('simLabelSize');

    if (wpNamesEnabled) wpNamesEnabled.checked = !!simulationMap.waypointNames.enabled;
    if (wpNameSize) wpNameSize.value = String(simulationMap.waypointNames.size);
    const wpNameSizeValue = document.getElementById('simWpNameSizeValue');
    if (wpNameSizeValue) wpNameSizeValue.textContent = String(simulationMap.waypointNames.size);

    if (wpTriEnabled) wpTriEnabled.checked = !!simulationMap.waypointTriangles.enabled;
    if (wpTriSize) wpTriSize.value = String(simulationMap.waypointTriangles.size);
    const wpTriSizeValue = document.getElementById('simWpTriangleSizeValue');
    if (wpTriSizeValue) wpTriSizeValue.textContent = String(simulationMap.waypointTriangles.size);

    if (routesEnabled) routesEnabled.checked = !!simulationMap.routes.enabled;
    if (boundariesEnabled) boundariesEnabled.checked = !!simulationMap.boundaries.enabled;
    if (latLonLinesEnabled) latLonLinesEnabled.checked = !!simulationMap.latLonLines.enabled;
    if (centerWpEnabled) centerWpEnabled.checked = !!simulationMap.centerWaypoint.enabled;
    if (airportsEnabled) airportsEnabled.checked = !!simulationMap.airports.enabled;
    if (runwaysEnabled) runwaysEnabled.checked = !!simulationMap.runways.enabled;

    if (labelSize) labelSize.value = String(simulationMap.labelSize ?? SIM_MAP_DEFAULTS.labelSize);
    const labelSizeValue = document.getElementById('simLabelSizeValue');
    if (labelSizeValue) labelSizeValue.textContent = String(simulationMap.labelSize ?? SIM_MAP_DEFAULTS.labelSize);

    updateSimulationMapSummary();
    updateSimulationAirportsSummary();
    updateSimulationRunwaysSummary();
    renderSimulationRoutesCheckboxes();
    renderSimulationAirportsCheckboxes();
    renderSimulationRunwaysCheckboxes();
}

function applySimulationMapFromControls() {
    const wpNamesEnabled = document.getElementById('simWpNamesEnabled');
    const wpNameSize = document.getElementById('simWpNameSize');
    const wpTriEnabled = document.getElementById('simWpTriangleEnabled');
    const wpTriSize = document.getElementById('simWpTriangleSize');
    const routesEnabled = document.getElementById('simRoutesEnabled');
    const boundariesEnabled = document.getElementById('simBoundariesEnabled');
    const latLonLinesEnabled = document.getElementById('simLatLonLinesEnabled');
    const centerWpEnabled = document.getElementById('simCenterWpEnabled');
    const airportsEnabled = document.getElementById('simAirportsEnabled');
    const runwaysEnabled = document.getElementById('simRunwaysEnabled');
    const labelSize = document.getElementById('simLabelSize');

    if (wpNamesEnabled) simulationMap.waypointNames.enabled = !!wpNamesEnabled.checked;
    if (wpNameSize) simulationMap.waypointNames.size = Math.min(48, Math.max(6, parseInt(wpNameSize.value, 10) || SIM_MAP_DEFAULTS.waypointNames.size));
    if (wpTriEnabled) simulationMap.waypointTriangles.enabled = !!wpTriEnabled.checked;
    if (wpTriSize) simulationMap.waypointTriangles.size = Math.min(60, Math.max(2, parseInt(wpTriSize.value, 10) || SIM_MAP_DEFAULTS.waypointTriangles.size));
    if (routesEnabled) simulationMap.routes.enabled = !!routesEnabled.checked;
    if (boundariesEnabled) simulationMap.boundaries.enabled = !!boundariesEnabled.checked;
    if (latLonLinesEnabled) simulationMap.latLonLines.enabled = !!latLonLinesEnabled.checked;
    if (centerWpEnabled) simulationMap.centerWaypoint.enabled = !!centerWpEnabled.checked;
    if (airportsEnabled) simulationMap.airports.enabled = !!airportsEnabled.checked;
    if (runwaysEnabled) simulationMap.runways.enabled = !!runwaysEnabled.checked;
    if (labelSize) simulationMap.labelSize = Math.min(24, Math.max(8, parseInt(labelSize.value, 10) || SIM_MAP_DEFAULTS.labelSize));

    const wpNameSizeValue = document.getElementById('simWpNameSizeValue');
    if (wpNameSizeValue) wpNameSizeValue.textContent = String(simulationMap.waypointNames.size);
    const wpTriSizeValue = document.getElementById('simWpTriangleSizeValue');
    if (wpTriSizeValue) wpTriSizeValue.textContent = String(simulationMap.waypointTriangles.size);
    const labelSizeValue = document.getElementById('simLabelSizeValue');
    if (labelSizeValue) labelSizeValue.textContent = String(simulationMap.labelSize);

    saveSimulationMap();
    updateSimulationMapSummary();
    updateSimulationAirportsSummary();
    updateSimulationRunwaysSummary();

    if (document.getElementById('simulationModal')?.classList.contains('active')) {
        drawSimulationCanvas();
    }
}

function hexToRgba(hex, alpha) {
    const a = clamp01(alpha);
    const h = (hex || '').replace('#', '').trim();
    if (h.length !== 6) return `rgba(0,0,0,${a})`;
    const r = parseInt(h.slice(0, 2), 16);
    const g = parseInt(h.slice(2, 4), 16);
    const b = parseInt(h.slice(4, 6), 16);
    if (![r, g, b].every(v => Number.isFinite(v))) return `rgba(0,0,0,${a})`;
    return `rgba(${r},${g},${b},${a})`;
}

function loadSimulationStyle() {
    try {
        const raw = localStorage.getItem(SIM_STYLE_STORAGE_KEY);
        if (!raw) return;
        const parsed = JSON.parse(raw);
        if (!parsed || typeof parsed !== 'object') return;
        simulationStyle = {
            waypoints: {
                color: parsed.waypoints?.color || SIM_STYLE_DEFAULTS.waypoints.color,
                alpha: clamp01((parsed.waypoints?.alpha ?? SIM_STYLE_DEFAULTS.waypoints.alpha))
            },
            routes: {
                color: parsed.routes?.color || SIM_STYLE_DEFAULTS.routes.color,
                alpha: clamp01((parsed.routes?.alpha ?? SIM_STYLE_DEFAULTS.routes.alpha)),
                width: Math.min(10, Math.max(1, parseInt(parsed.routes?.width ?? SIM_STYLE_DEFAULTS.routes.width, 10) || SIM_STYLE_DEFAULTS.routes.width))
            },
            boundaries: {
                color: parsed.boundaries?.color || SIM_STYLE_DEFAULTS.boundaries.color,
                alpha: clamp01((parsed.boundaries?.alpha ?? SIM_STYLE_DEFAULTS.boundaries.alpha)),
                width: Math.min(10, Math.max(1, parseInt(parsed.boundaries?.width ?? SIM_STYLE_DEFAULTS.boundaries.width, 10) || SIM_STYLE_DEFAULTS.boundaries.width))
            },
            background: {
                color: parsed.background?.color || SIM_STYLE_DEFAULTS.background.color
            },
            labels: {
                textColor: parsed.labels?.textColor || SIM_STYLE_DEFAULTS.labels.textColor,
                backgroundColor: parsed.labels?.backgroundColor || SIM_STYLE_DEFAULTS.labels.backgroundColor
            },
            modeS: {
                color: parsed.modeS?.color || SIM_STYLE_DEFAULTS.modeS.color
            },
            aircraft: {
                targetColor: parsed.aircraft?.targetColor || SIM_STYLE_DEFAULTS.aircraft.targetColor
            },
            trajectory: {
                color: parsed.trajectory?.color || SIM_STYLE_DEFAULTS.trajectory.color
            }
        };
    } catch (e) {
        // ignore
    }
}

function saveSimulationStyle() {
    try {
        localStorage.setItem(SIM_STYLE_STORAGE_KEY, JSON.stringify(simulationStyle));
    } catch (e) {
        // ignore
    }
}

function applySimulationStyleFromControls() {
    const wpColor = document.getElementById('simWaypointColor');
    const wpAlpha = document.getElementById('simWaypointAlpha');
    const rtColor = document.getElementById('simRouteColor');
    const rtAlpha = document.getElementById('simRouteAlpha');
    const rtWidth = document.getElementById('simRouteWidth');
    const bdColor = document.getElementById('simBoundaryColor');
    const bdAlpha = document.getElementById('simBoundaryAlpha');
    const bdWidth = document.getElementById('simBoundaryWidth');
    const bgColor = document.getElementById('simBackgroundColor');
    const lblText = document.getElementById('simLabelTextColor');
    const lblBg = document.getElementById('simLabelBackgroundColor');
    const modeSColor = document.getElementById('simModeSColor');
    const acTarget = document.getElementById('simAircraftTargetColor');
    const trajColor = document.getElementById('simTrajectoryColor');

    if (wpColor) simulationStyle.waypoints.color = wpColor.value || SIM_STYLE_DEFAULTS.waypoints.color;
    if (wpAlpha) simulationStyle.waypoints.alpha = clamp01((parseInt(wpAlpha.value, 10) || 0) / 100);

    if (rtColor) simulationStyle.routes.color = rtColor.value || SIM_STYLE_DEFAULTS.routes.color;
    if (rtAlpha) simulationStyle.routes.alpha = clamp01((parseInt(rtAlpha.value, 10) || 0) / 100);
    if (rtWidth) simulationStyle.routes.width = Math.min(10, Math.max(1, parseInt(rtWidth.value, 10) || SIM_STYLE_DEFAULTS.routes.width));

    if (bdColor) simulationStyle.boundaries.color = bdColor.value || SIM_STYLE_DEFAULTS.boundaries.color;
    if (bdAlpha) simulationStyle.boundaries.alpha = clamp01((parseInt(bdAlpha.value, 10) || 0) / 100);
    if (bdWidth) simulationStyle.boundaries.width = Math.min(10, Math.max(1, parseInt(bdWidth.value, 10) || SIM_STYLE_DEFAULTS.boundaries.width));
    if (bgColor) simulationStyle.background.color = bgColor.value || SIM_STYLE_DEFAULTS.background.color;
    if (lblText) simulationStyle.labels.textColor = lblText.value || SIM_STYLE_DEFAULTS.labels.textColor;
    if (lblBg) simulationStyle.labels.backgroundColor = lblBg.value || SIM_STYLE_DEFAULTS.labels.backgroundColor;
    if (modeSColor) simulationStyle.modeS.color = modeSColor.value || SIM_STYLE_DEFAULTS.modeS.color;
    if (acTarget) simulationStyle.aircraft.targetColor = acTarget.value || SIM_STYLE_DEFAULTS.aircraft.targetColor;
    if (trajColor) simulationStyle.trajectory.color = trajColor.value || SIM_STYLE_DEFAULTS.trajectory.color;

    // update value labels
    const setText = (id, text) => { const el = document.getElementById(id); if (el) el.textContent = text; };
    if (wpAlpha) setText('simWaypointAlphaValue', `${parseInt(wpAlpha.value, 10) || 0}%`);
    if (rtAlpha) setText('simRouteAlphaValue', `${parseInt(rtAlpha.value, 10) || 0}%`);
    if (bdAlpha) setText('simBoundaryAlphaValue', `${parseInt(bdAlpha.value, 10) || 0}%`);
    if (rtWidth) setText('simRouteWidthValue', `${parseInt(rtWidth.value, 10) || 1}`);
    if (bdWidth) setText('simBoundaryWidthValue', `${parseInt(bdWidth.value, 10) || 1}`);

    saveSimulationStyle();

    // redraw if simulation visible
    if (document.getElementById('simulationModal')?.classList.contains('active')) {
        drawSimulationCanvas();
    }
}

function syncSimulationStyleControlsFromState() {
    const wpColor = document.getElementById('simWaypointColor');
    const wpAlpha = document.getElementById('simWaypointAlpha');
    const rtColor = document.getElementById('simRouteColor');
    const rtAlpha = document.getElementById('simRouteAlpha');
    const rtWidth = document.getElementById('simRouteWidth');
    const bdColor = document.getElementById('simBoundaryColor');
    const bdAlpha = document.getElementById('simBoundaryAlpha');
    const bdWidth = document.getElementById('simBoundaryWidth');
    const bgColor = document.getElementById('simBackgroundColor');
    const lblText = document.getElementById('simLabelTextColor');
    const lblBg = document.getElementById('simLabelBackgroundColor');
    const modeSColor = document.getElementById('simModeSColor');
    const acTarget = document.getElementById('simAircraftTargetColor');
    const trajColor = document.getElementById('simTrajectoryColor');

    if (wpColor) wpColor.value = simulationStyle.waypoints.color;
    if (wpAlpha) wpAlpha.value = String(Math.round(clamp01(simulationStyle.waypoints.alpha) * 100));
    if (rtColor) rtColor.value = simulationStyle.routes.color;
    if (rtAlpha) rtAlpha.value = String(Math.round(clamp01(simulationStyle.routes.alpha) * 100));
    if (rtWidth) rtWidth.value = String(simulationStyle.routes.width);
    if (bdColor) bdColor.value = simulationStyle.boundaries.color;
    if (bdAlpha) bdAlpha.value = String(Math.round(clamp01(simulationStyle.boundaries.alpha) * 100));
    if (bdWidth) bdWidth.value = String(simulationStyle.boundaries.width);
    if (bgColor) bgColor.value = simulationStyle.background?.color || SIM_STYLE_DEFAULTS.background.color;
    if (lblText) lblText.value = simulationStyle.labels?.textColor || SIM_STYLE_DEFAULTS.labels.textColor;
    if (lblBg) lblBg.value = simulationStyle.labels?.backgroundColor || SIM_STYLE_DEFAULTS.labels.backgroundColor;
    if (modeSColor) modeSColor.value = simulationStyle.modeS?.color || SIM_STYLE_DEFAULTS.modeS.color;
    if (acTarget) acTarget.value = simulationStyle.aircraft?.targetColor || SIM_STYLE_DEFAULTS.aircraft.targetColor;
    if (trajColor) trajColor.value = simulationStyle.trajectory?.color || SIM_STYLE_DEFAULTS.trajectory.color;

    applySimulationStyleFromControls();
}

// DMS conversion functions
function DMSToDecimal(degrees, minutes, seconds, direction) {
    let decimal = degrees + (minutes / 60) + (seconds / 3600);
    if (direction === 'S' || direction === 'W') {
        decimal = -decimal;
    }
    return decimal;
}

function decimalToDMS(decimal, isLatitude) {
    const absDecimal = Math.abs(decimal);
    const degrees = Math.floor(absDecimal);
    const minutesFloat = (absDecimal - degrees) * 60;
    const minutes = Math.floor(minutesFloat);
    const seconds = Math.round((minutesFloat - minutes) * 60);
    
    let direction;
    if (isLatitude) {
        direction = decimal >= 0 ? 'N' : 'S';
    } else {
        direction = decimal >= 0 ? 'E' : 'W';
    }
    
    return {
        degrees: degrees,
        minutes: minutes,
        seconds: seconds,
        direction: direction
    };
}

function formatDMS(dms, isLatitude) {
    const degPad = isLatitude ? 2 : 3;
    const degStr = String(dms.degrees).padStart(degPad, '0');
    const minStr = String(dms.minutes).padStart(2, '0');
    const secStr = String(dms.seconds).padStart(2, '0');
    return `${degStr}${minStr}${secStr}${dms.direction}`;
}

// Parse bulk route format: <route name> <waypoint name> <waypoint name> ...
function parseBulkRouteLine(line) {
    line = line.trim();
    if (!line) return null;
    
    // Split by whitespace
    const parts = line.split(/\s+/).filter(p => p.trim());
    
    // Need at least: route name + 2 waypoints
    if (parts.length < 3) {
        return { error: `Route must have at least 2 waypoints: ${line}` };
    }
    
    // Get route name (first part)
    const routeName = parts[0].trim();
    if (!routeName) {
        return { error: `Missing route name: ${line}` };
    }
    
    // Get waypoint names (remaining parts)
    const waypointNames = parts.slice(1).map(name => name.trim()).filter(name => name);
    
    if (waypointNames.length < 2) {
        return { error: `Route must have at least 2 waypoints: ${line}` };
    }
    
    return {
        name: routeName,
        waypointNames: waypointNames
    };
}

// Parse bulk waypoint format: <name> <name> <DDMMSSN> <DDDMMSSE> D P E
function parseBulkWaypointLine(line) {
    line = line.trim();
    if (!line) return null;
    
    // Split by whitespace
    const parts = line.split(/\s+/);
    
    // Need at least: name name lat lon (and possibly D P E)
    if (parts.length < 4) {
        return { error: `Invalid format: ${line}` };
    }
    
    // Get waypoint name (first occurrence, ignore duplicate)
    const name = parts[0].trim();
    if (!name) {
        return { error: `Missing waypoint name: ${line}` };
    }
    
    // Get latitude (format: DDMMSSN or DDMMSSS)
    const latStr = parts[2].trim().toUpperCase();
    if (!latStr || latStr.length < 7) {
        return { error: `Invalid latitude format: ${line}` };
    }
    
    // Parse latitude: DDMMSSN
    const latDegrees = parseInt(latStr.substring(0, 2));
    const latMinutes = parseInt(latStr.substring(2, 4));
    const latSeconds = parseInt(latStr.substring(4, 6));
    const latDirection = latStr.substring(6, 7); // N or S
    
    if (isNaN(latDegrees) || latDegrees < 0 || latDegrees > 89) {
        return { error: `Invalid latitude degrees (0-89): ${line}` };
    }
    if (isNaN(latMinutes) || latMinutes < 0 || latMinutes > 59) {
        return { error: `Invalid latitude minutes (0-59): ${line}` };
    }
    if (isNaN(latSeconds) || latSeconds < 0 || latSeconds > 59) {
        return { error: `Invalid latitude seconds (0-59): ${line}` };
    }
    if (latDirection !== 'N' && latDirection !== 'S') {
        return { error: `Invalid latitude direction (N/S): ${line}` };
    }
    
    // Get longitude (format: DDDMMSSE or DDDMMSSW)
    const lonStr = parts[3].trim().toUpperCase();
    if (!lonStr || lonStr.length < 8) {
        return { error: `Invalid longitude format: ${line}` };
    }
    
    // Parse longitude: DDDMMSSE
    const lonDegrees = parseInt(lonStr.substring(0, 3));
    const lonMinutes = parseInt(lonStr.substring(3, 5));
    const lonSeconds = parseInt(lonStr.substring(5, 7));
    const lonDirection = lonStr.substring(7, 8); // E or W
    
    if (isNaN(lonDegrees) || lonDegrees < 0 || lonDegrees > 179) {
        return { error: `Invalid longitude degrees (0-179): ${line}` };
    }
    if (isNaN(lonMinutes) || lonMinutes < 0 || lonMinutes > 59) {
        return { error: `Invalid longitude minutes (0-59): ${line}` };
    }
    if (isNaN(lonSeconds) || lonSeconds < 0 || lonSeconds > 59) {
        return { error: `Invalid longitude seconds (0-59): ${line}` };
    }
    if (lonDirection !== 'E' && lonDirection !== 'W') {
        return { error: `Invalid longitude direction (E/W): ${line}` };
    }
    
    // Convert to decimal degrees
    const latitude = DMSToDecimal(latDegrees, latMinutes, latSeconds, latDirection);
    const longitude = DMSToDecimal(lonDegrees, lonMinutes, lonSeconds, lonDirection);
    
    return {
        name: name,
        latitude: latitude,
        longitude: longitude
    };
}

// Parse boundary point format: <name> <DDMMSSN> <DDDMMSSE>
function parseBoundaryPointLine(line) {
    line = line.trim();
    if (!line) return null;
    
    // Split by whitespace
    const parts = line.split(/\s+/);
    
    // Need at least: name lat lon
    if (parts.length < 3) {
        return { error: `Invalid format: ${line}` };
    }
    
    // Get boundary point name (first part)
    const name = parts[0].trim();
    if (!name) {
        return { error: `Missing point name: ${line}` };
    }
    
    // Get latitude (format: DDMMSSN)
    const latStr = parts[1].trim().toUpperCase();
    if (!latStr || latStr.length < 7) {
        return { error: `Invalid latitude format: ${line}` };
    }
    
    // Parse latitude: DDMMSSN
    const latDegrees = parseInt(latStr.substring(0, 2));
    const latMinutes = parseInt(latStr.substring(2, 4));
    const latSeconds = parseInt(latStr.substring(4, 6));
    const latDirection = latStr.substring(6, 7); // N or S
    
    if (isNaN(latDegrees) || latDegrees < 0 || latDegrees > 89) {
        return { error: `Invalid latitude degrees (0-89): ${line}` };
    }
    if (isNaN(latMinutes) || latMinutes < 0 || latMinutes > 59) {
        return { error: `Invalid latitude minutes (0-59): ${line}` };
    }
    if (isNaN(latSeconds) || latSeconds < 0 || latSeconds > 59) {
        return { error: `Invalid latitude seconds (0-59): ${line}` };
    }
    if (latDirection !== 'N' && latDirection !== 'S') {
        return { error: `Invalid latitude direction (N/S): ${line}` };
    }
    
    // Get longitude (format: DDDMMSSE)
    const lonStr = parts[2].trim().toUpperCase();
    if (!lonStr || lonStr.length < 8) {
        return { error: `Invalid longitude format: ${line}` };
    }
    
    // Parse longitude: DDDMMSSE
    const lonDegrees = parseInt(lonStr.substring(0, 3));
    const lonMinutes = parseInt(lonStr.substring(3, 5));
    const lonSeconds = parseInt(lonStr.substring(5, 7));
    const lonDirection = lonStr.substring(7, 8); // E or W
    
    if (isNaN(lonDegrees) || lonDegrees < 0 || lonDegrees > 179) {
        return { error: `Invalid longitude degrees (0-179): ${line}` };
    }
    if (isNaN(lonMinutes) || lonMinutes < 0 || lonMinutes > 59) {
        return { error: `Invalid longitude minutes (0-59): ${line}` };
    }
    if (isNaN(lonSeconds) || lonSeconds < 0 || lonSeconds > 59) {
        return { error: `Invalid longitude seconds (0-59): ${line}` };
    }
    if (lonDirection !== 'E' && lonDirection !== 'W') {
        return { error: `Invalid longitude direction (E/W): ${line}` };
    }
    
    // Convert to decimal degrees
    const latitude = DMSToDecimal(latDegrees, latMinutes, latSeconds, latDirection);
    const longitude = DMSToDecimal(lonDegrees, lonMinutes, lonSeconds, lonDirection);
    
    return {
        name: name,
        latitude: latitude,
        longitude: longitude
    };
}

// Initialize canvas
function initCanvas() {
    canvas = document.getElementById('sectorCanvas');
    if (!canvas) return;
    
    ctx = canvas.getContext('2d');
    
    // Set canvas size to match container
    const container = document.getElementById('visualizationCanvas');
    canvas.width = container.clientWidth;
    canvas.height = container.clientHeight;
    
    // Reset zoom and pan
    zoomLevel = 1.0;
    panX = 0;
    panY = 0;
    
    // Find CENTRE waypoint
    updateCentreWaypoint();
    
    // Set origin based on CENTRE waypoint or center of canvas
    if (centreWaypoint) {
        originX = canvas.width / 2;
        originY = canvas.height / 2;
    } else {
        originX = canvas.width / 2;
        originY = canvas.height / 2;
    }
    
    // Auto-fit zoom
    autoFitZoom();
    
    // Add event listeners for zoom and pan
    setupCanvasInteractions();
    ensureSectorMapCanvasExtras();
    ensureVisualizationCanvasContextMenu();

    drawCanvas();
}

// Initialize simulation canvas
function initSimulationCanvas() {
    // IMPORTANT: Replace the canvas node on each sim start.
    // This guarantees we never accumulate duplicate event listeners across runs
    // (which can cause middle-click trajectory toggles to "flip twice" and appear broken).
    const oldCanvas = document.getElementById('simulationCanvasElement');
    if (!oldCanvas) return;
    try {
        const fresh = oldCanvas.cloneNode(true);
        oldCanvas.parentNode?.replaceChild(fresh, oldCanvas);
        simulationCanvas = fresh;
    } catch (e) {
        simulationCanvas = oldCanvas;
    }
    if (!simulationCanvas) return;
    
    const container = document.getElementById('simulationCanvas');
    if (!container) return;
    
    simulationCtx = simulationCanvas.getContext('2d');
    if (!simulationCtx) return;
    
    // Calculate and store geographic aspect ratio first
    calculateSimulationAspectRatio();
    
    // Set canvas size maintaining aspect ratio
    resizeSimulationCanvas();
    
    // Ensure canvas has valid dimensions before proceeding
    if (simulationCanvas.width <= 0 || simulationCanvas.height <= 0) {
        console.error('Canvas dimensions invalid:', simulationCanvas.width, simulationCanvas.height);
        return;
    }
    
    // Reset zoom and pan first
    simulationZoomLevel = 1.0;
    simulationPanX = 0;
    simulationPanY = 0;
    
    // Auto-fit zoom for simulation (this will also ensure pan is set to 0 to center at CENTRE)
    autoFitSimulationZoom();
    
    // Explicitly ensure pan is 0 to center at CENTRE waypoint
    simulationPanX = 0;
    simulationPanY = 0;
    
    // Add event listeners for zoom and pan
    setupSimulationCanvasInteractions();

    // Add resize handler (remove any existing one first)
    window.removeEventListener('resize', handleSimulationResize);
    window.addEventListener('resize', handleSimulationResize);
    
    // Initial draw
    drawSimulationCanvas();
}

// Calculate geographic aspect ratio from waypoints
function calculateSimulationAspectRatio() {
    if (!window.simulationData) {
        simulationAspectRatio = null;
        return;
    }
    
    const simWaypoints = window.simulationData.waypoints || [];
    const validWaypoints = simWaypoints.filter(wp => 
        wp && 
        typeof wp.latitude === 'number' && 
        typeof wp.longitude === 'number' &&
        isFinite(wp.latitude) && 
        isFinite(wp.longitude)
    );
    
    if (validWaypoints.length === 0) {
        simulationAspectRatio = null;
        return;
    }
    
    // Find CENTER/CENTRE waypoint
    const simCentreWaypoint = validWaypoints.find(wp => isCenterWaypointName(wp?.name));
    
    // Calculate bounds relative to CENTRE waypoint
    let minRelLat = Infinity, maxRelLat = -Infinity;
    let minRelLon = Infinity, maxRelLon = -Infinity;
    
    validWaypoints.forEach(wp => {
        let relLat = wp.latitude;
        let relLon = wp.longitude;
        
        if (simCentreWaypoint) {
            relLat = wp.latitude - simCentreWaypoint.latitude;
            relLon = wp.longitude - simCentreWaypoint.longitude;
        }
        
        if (isFinite(relLat) && isFinite(relLon)) {
            minRelLat = Math.min(minRelLat, relLat);
            maxRelLat = Math.max(maxRelLat, relLat);
            minRelLon = Math.min(minRelLon, relLon);
            maxRelLon = Math.max(maxRelLon, relLon);
        }
    });
    
    const latRange = Math.max(maxRelLat - minRelLat, 0.01);
    const lonRange = Math.max(maxRelLon - minRelLon, 0.01);

    let refLatDeg = null;
    if (simCentreWaypoint && isFinite(simCentreWaypoint.latitude)) refLatDeg = simCentreWaypoint.latitude;
    else {
        let sum = 0;
        let n = 0;
        validWaypoints.forEach((wp) => {
            if (isFinite(wp.latitude)) {
                sum += wp.latitude;
                n++;
            }
        });
        if (n > 0) refLatDeg = sum / n;
    }
    const cosLat = refLatDeg != null && isFinite(refLatDeg) ? Math.cos((refLatDeg * Math.PI) / 180) : 1;
    const safeCos = isFinite(cosLat) && Math.abs(cosLat) > 1e-10 ? cosLat : 1;

    // Aspect ratio in distance-like units (scale lon by cos φ₀)
    simulationAspectRatio = (lonRange * safeCos) / latRange;
    
    // Ensure aspect ratio is finite
    if (!isFinite(simulationAspectRatio) || simulationAspectRatio <= 0) {
        simulationAspectRatio = 1.0;
    }
}

// Resize simulation canvas - always fill container, adjust zoom to maintain aspect ratio
function resizeSimulationCanvas() {
    if (!simulationCanvas) return;
    
    const container = document.getElementById('simulationCanvas');
    if (!container) return;
    
    const containerWidth = container.clientWidth;
    const containerHeight = container.clientHeight;
    
    // Always fill the container
    simulationCanvas.width = containerWidth;
    simulationCanvas.height = containerHeight;
    simulationCanvas.style.marginLeft = '0px';
    simulationCanvas.style.marginTop = '0px';
}

// Handle simulation canvas resize
function handleSimulationResize() {
    if (!document.getElementById('simulationModal')?.classList.contains('active')) {
        return; // Only handle resize when simulation modal is active
    }
    
    if (!simulationCanvas) return;
    
    // Resize canvas maintaining aspect ratio
    resizeSimulationCanvas();
    
    // Recalculate zoom and pan to maintain view
    autoFitSimulationZoom();
    
    // Redraw
    drawSimulationCanvas();
}

// Auto-fit zoom for simulation - maintains geographic aspect ratio while filling container
function autoFitSimulationZoom() {
    if (!simulationCanvas || !simulationCtx || !window.simulationData) {
        return;
    }
    
    // Ensure canvas has valid dimensions
    if (simulationCanvas.width <= 0 || simulationCanvas.height <= 0) {
        return;
    }
    
    const simWaypoints = window.simulationData.waypoints || [];
    const validWaypoints = simWaypoints.filter(wp => 
        wp && 
        typeof wp.latitude === 'number' && 
        typeof wp.longitude === 'number' &&
        isFinite(wp.latitude) && 
        isFinite(wp.longitude)
    );
    
    if (validWaypoints.length === 0) {
        simulationZoomLevel = 1.0;
        simulationPanX = 0;
        simulationPanY = 0;
        return;
    }
    
    // Find CENTER/CENTRE waypoint
    const simCentreWaypoint = validWaypoints.find(wp => isCenterWaypointName(wp?.name));
    
    if (!simCentreWaypoint) {
        // No CENTRE waypoint - center at bounds center
        let minLat = Infinity, maxLat = -Infinity;
        let minLon = Infinity, maxLon = -Infinity;
        
        validWaypoints.forEach(wp => {
            if (isFinite(wp.latitude) && isFinite(wp.longitude)) {
                minLat = Math.min(minLat, wp.latitude);
                maxLat = Math.max(maxLat, wp.latitude);
                minLon = Math.min(minLon, wp.longitude);
                maxLon = Math.max(maxLon, wp.longitude);
            }
        });
        
        const centerLat = (minLat + maxLat) / 2;
        const centerLon = (minLon + maxLon) / 2;
        const latRange = Math.max(maxLat - minLat, 0.01);
        const lonRange = Math.max(maxLon - minLon, 0.01);
        
        const containerWidth = simulationCanvas.width;
        const containerHeight = simulationCanvas.height;
        const padding = 50;
        const cosLat = Math.cos((centerLat * Math.PI) / 180);
        const safeCos = isFinite(cosLat) && Math.abs(cosLat) > 1e-10 ? cosLat : 1;
        const zoomX = (containerWidth - padding * 2) / (lonRange * safeCos);
        const zoomY = (containerHeight - padding * 2) / latRange;
        simulationZoomLevel = Math.min(zoomX, zoomY);
        
        // Center at bounds center (not ideal, but better than nothing)
        simulationPanX = 0;
        simulationPanY = 0;
        return;
    }
    
    // Calculate bounds relative to CENTRE waypoint
    let minRelLat = Infinity, maxRelLat = -Infinity;
    let minRelLon = Infinity, maxRelLon = -Infinity;
    
    validWaypoints.forEach(wp => {
        const relLat = wp.latitude - simCentreWaypoint.latitude;
        const relLon = wp.longitude - simCentreWaypoint.longitude;
        
        if (isFinite(relLat) && isFinite(relLon)) {
            minRelLat = Math.min(minRelLat, relLat);
            maxRelLat = Math.max(maxRelLat, relLat);
            minRelLon = Math.min(minRelLon, relLon);
            maxRelLon = Math.max(maxRelLon, relLon);
        }
    });
    
    // Calculate geographic ranges
    const padding = 50;
    const latRange = Math.max(maxRelLat - minRelLat, 0.01);
    const lonRange = Math.max(maxRelLon - minRelLon, 0.01);

    const refLatDeg = isFinite(simCentreWaypoint.latitude) ? simCentreWaypoint.latitude : 0;
    const cosLat = Math.cos((refLatDeg * Math.PI) / 180);
    const safeCos = isFinite(cosLat) && Math.abs(cosLat) > 1e-10 ? cosLat : 1;

    // Get container dimensions
    const containerWidth = simulationCanvas.width;
    const containerHeight = simulationCanvas.height;
    const containerAspectRatio = containerWidth / containerHeight;
    
    // Calculate zoom to maintain geographic aspect ratio while filling container
    // Canvas always fills container, zoom adjusts to show more/less content while maintaining aspect ratio
    const zoomX = (containerWidth - padding * 2) / (lonRange * safeCos);
    const zoomY = (containerHeight - padding * 2) / latRange;
    
    if (simulationAspectRatio && isFinite(simulationAspectRatio)) {
        // Geographic aspect ratio exists - maintain it by fitting to the limiting dimension
        if (containerAspectRatio > simulationAspectRatio) {
            // Container is wider than geographic content - fit to height (vertical is limiting)
            // This means horizontal will show more content (zoom out horizontally)
            simulationZoomLevel = zoomY;
        } else {
            // Container is taller than geographic content - fit to width (horizontal is limiting)
            // This means vertical will show more content (zoom out vertically)
            simulationZoomLevel = zoomX;
        }
    } else {
        // No aspect ratio constraint - fit to container (use smaller zoom to fit everything)
        simulationZoomLevel = Math.min(zoomX, zoomY);
    }
    
    // Ensure zoom is finite and reasonable
    if (!isFinite(simulationZoomLevel) || simulationZoomLevel <= 0) {
        simulationZoomLevel = 1.0;
    }
    if (simulationZoomLevel > 10000) simulationZoomLevel = 10000;
    if (simulationZoomLevel < 0.1) simulationZoomLevel = 0.1;
    
    // IMPORTANT: Center the view at CENTRE waypoint
    // CENTRE waypoint is at (0, 0) relative to itself
    // Canvas center is at (width/2, height/2)
    // effectiveOriginX = width/2 + panX, effectiveOriginY = height/2 + panY
    // For CENTRE: x = effectiveOriginX + 0*zoom = effectiveOriginX, y = effectiveOriginY - 0*zoom = effectiveOriginY
    // To center CENTRE at (width/2, height/2): panX = 0, panY = 0
    simulationPanX = 0;
    simulationPanY = 0;
}

// Center map at CENTRE waypoint
function centerMapAtCentre() {
    if (!simulationCanvas || !window.simulationData) {
        return;
    }
    
    const simWaypoints = window.simulationData.waypoints || [];
    const simCentreWaypoint = simWaypoints.find(wp => isCenterWaypointName(wp?.name));
    
    if (!simCentreWaypoint) {
        return; // No CENTER/CENTRE waypoint to center on
    }
    
    // Reset pan to center at CENTRE waypoint (0, 0 relative to CENTRE)
    // CENTRE waypoint is at (0, 0) relative to itself
    // Canvas center is at (width/2, height/2)
    // effectiveOriginX = width/2 + panX, effectiveOriginY = height/2 + panY
    // For CENTRE (relLon=0, relLat=0): x = effectiveOriginX, y = effectiveOriginY
    // To center: x = width/2, y = height/2, so panX = 0, panY = 0
    simulationPanX = 0;
    simulationPanY = 0;
    
    // Redraw
    drawSimulationCanvas();
}

// Setup simulation canvas interactions (zoom and pan)
function setupSimulationCanvasInteractions() {
    if (!simulationCanvas) return;

    // Remove any previously bound handlers (within this page session).
    try {
        const prev = simulationCanvas._simHandlers;
        if (prev) {
            if (prev.wheel) simulationCanvas.removeEventListener('wheel', prev.wheel);
            if (prev.mousedown) simulationCanvas.removeEventListener('mousedown', prev.mousedown);
            if (prev.mousemove) simulationCanvas.removeEventListener('mousemove', prev.mousemove);
            if (prev.mouseup) simulationCanvas.removeEventListener('mouseup', prev.mouseup);
            if (prev.mouseleave) simulationCanvas.removeEventListener('mouseleave', prev.mouseleave);
            if (prev.contextmenu) simulationCanvas.removeEventListener('contextmenu', prev.contextmenu);
        }
    } catch (e) {}
    const handlers = {};
    try { simulationCanvas._simHandlers = handlers; } catch (e) {}
    
    let isDragging = false;
    let dragStartX = 0;
    let dragStartY = 0;
    let dragStartPanX = 0;
    let dragStartPanY = 0;
    
    const labelMoveMouseButton = () => {
        const v = (simulationSettings?.labelMoveButton || SIM_SETTINGS_DEFAULTS.labelMoveButton || 'left').toString().toLowerCase();
        if (v === 'middle') return 1;
        if (v === 'right') return 2;
        return 0;
    };

    const tryStartLabelDragAt = (clickX, clickY) => {
        for (let i = simulationAircraftLabelBounds.length - 1; i >= 0; i--) {
            const b = simulationAircraftLabelBounds[i];
            if (!b) continue;
            if (clickX >= b.x && clickX <= b.x + b.w && clickY >= b.y && clickY <= b.y + b.h) {
                simulationIsDraggingAircraftLabel = true;
                simulationDraggingAircraftId = b.aircraftId;
                simulationLabelDragAnchorX = clickX - b.x;
                simulationLabelDragAnchorY = clickY - b.y;
                // Bring to front when grabbed
                if (simulationDraggingAircraftId) {
                    simulationLabelZOrder = simulationLabelZOrder.filter(id => id !== simulationDraggingAircraftId);
                    simulationLabelZOrder.push(simulationDraggingAircraftId);
                }
                return true;
            }
        }
        return false;
    };

    // Mouse wheel zoom
    handlers.wheel = function(e) {
        e.preventDefault();

        // Zoom sensitivity (1..10). Use exponential mapping for smoothness across mouse types.
        const sens = Math.max(1, Math.min(10, parseInt(simulationSettings?.zoomSensitivity, 10) || SIM_SETTINGS_DEFAULTS.zoomSensitivity));
        const k = 0.0010 * sens; // higher => more zoom per wheel delta
        const zoomFactor = Math.exp(-e.deltaY * k);
        const newZoom = simulationZoomLevel * zoomFactor;
        
        if (newZoom >= 0.1 && newZoom <= 10000) {
            const centerX = simulationCanvas.width / 2;
            const centerY = simulationCanvas.height / 2;
            
            const simOriginX = simulationCanvas.width / 2;
            const simOriginY = simulationCanvas.height / 2;
            const lonScale = getSimulationLonCosScale();

            const worldX = (centerX - simOriginX - simulationPanX) / (simulationZoomLevel * lonScale);
            const worldY = -(centerY - simOriginY - simulationPanY) / simulationZoomLevel;
            
            simulationZoomLevel = newZoom;
            
            simulationPanX = centerX - simOriginX - worldX * simulationZoomLevel * lonScale;
            simulationPanY = centerY - simOriginY + worldY * simulationZoomLevel;
            
            drawSimulationCanvas();
        }
    };
    simulationCanvas.addEventListener('wheel', handlers.wheel);
    
    // Right-click measuring tool state
    let rightMouseDown = false;

    const getAircraftAtScreenPoint = (sx, sy) => {
        const r = 10; // slightly larger than symbol
        for (let i = simulationAircraftScreenStates.length - 1; i >= 0; i--) {
            const a = simulationAircraftScreenStates[i];
            if (!a) continue;
            const dx = sx - a.x;
            const dy = sy - a.y;
            if ((dx * dx + dy * dy) <= r * r) return a;
        }
        return null;
    };
    
    // Mouse drag panning (left click only)
    handlers.mousedown = function(e) {
        const rect = simulationCanvas.getBoundingClientRect();
        const clickX = e.clientX - rect.left;
        const clickY = e.clientY - rect.top;

        // Heading selector: while active, left-click commits, right-click cancels.
        if (simulationIsSelectingHeading) {
            if (e.button === 0) {
                e.preventDefault();
                e.stopPropagation();
                try {
                    const id = simulationSelectingHeadingAircraftId;
                    const ac = (window.simulationData?.aircraft || []).find(a => a && a.id === id);
                    if (ac) {
                        // Convert click to lat/lon
                        const simWaypoints = window.simulationData?.waypoints || [];
                        const simCentreWaypoint = simWaypoints.find(wp => isCenterWaypointName(wp?.name));
                        const simOriginX = simulationCanvas.width / 2;
                        const simOriginY = simulationCanvas.height / 2;
                        const effectiveOriginX = simOriginX + simulationPanX;
                        const effectiveOriginY = simOriginY + simulationPanY;
                        const lonScale = getSimulationLonCosScale();
                        const relLon = (clickX - effectiveOriginX) / (simulationZoomLevel * lonScale);
                        const relLat = -(clickY - effectiveOriginY) / simulationZoomLevel;
                        let lat = relLat;
                        let lon = relLon;
                        if (simCentreWaypoint) {
                            lat = relLat + simCentreWaypoint.latitude;
                            lon = relLon + simCentreWaypoint.longitude;
                        }

                        const aState = simulationAircraftScreenStates.find(s => s && s.aircraftId === id);
                        if (aState && isFinite(aState.lat) && isFinite(aState.lon)) {
                            const brgRaw = heading0to359(calculateBearingDegrees(aState.lat, aState.lon, lat, lon));
                            const inc = parseInt(simulationSettings?.headingSelectIncrement ?? SIM_SETTINGS_DEFAULTS.headingSelectIncrement, 10) || 1;
                            const brg = roundHeadingToIncrement(brgRaw, inc);
                            ac.selectedHeadingDeg = Math.round(brg);
                            ac.directToWpIdx = null;
                            ac.directToWpName = null;
                            ac.selectedApproachId = null;
                            ac.selectedApproachName = null;
                            ac.approachActive = null;
                            // TTS reply (DL only): aggregated (2s after last input), callsign spoken once at end.
                            try {
                                const targetHdg = heading0to359(ac.selectedHeadingDeg);
                                // Determine current heading for left/right wording.
                                let curHdg = null;
                                if (ac.publishedHeadingDeg != null && isFinite(ac.publishedHeadingDeg)) curHdg = Number(ac.publishedHeadingDeg);
                                else if (ac.currentHeadingDeg != null && isFinite(ac.currentHeadingDeg)) curHdg = Number(ac.currentHeadingDeg);
                                else {
                                    const simSec = getSimulationClockSeconds();
                                    const radarSecRaw = simulationSettings?.radarUpdateSeconds ?? SIM_SETTINGS_DEFAULTS.radarUpdateSeconds;
                                    const radarSec = Math.max(1, parseInt(radarSecRaw, 10) || SIM_SETTINGS_DEFAULTS.radarUpdateSeconds);
                                    const stNow = getAircraftPositionAtRadarUpdate(ac, simSec, radarSec);
                                    if (stNow?.next && isFinite(stNow.lat) && isFinite(stNow.lon) && isFinite(stNow.next.lat) && isFinite(stNow.next.lon)) {
                                        curHdg = heading0to359(calculateBearingDegrees(stNow.lat, stNow.lon, stNow.next.lat, stNow.next.lon));
                                    }
                                }
                                const side = (curHdg != null) ? getSimulationTurnSide(curHdg, targetHdg) : null;
                                // Phraseology: 000 should be read back as 360
                                const hdgDigits = formatHeadingFrom0to359(targetHdg).split('').join(' ');
                                const msg = side ? `turning ${side} heading ${hdgDigits}` : `heading ${hdgDigits}`;
                                queueSimulationAircraftTtsReply(ac, 'HDG', msg);
                            } catch (e) {}

                            // DL heading command: after random delay, start turning to target at an altitude-banded random rate.
                            if (simulationOperationModeId === 'DL' && isJoinerPpClient()) {
                                ppJoinerPostLateralCommand(ac.id, { type: 'HDG', headingDeg: Math.round(brg), immediate: true });
                            } else if (simulationOperationModeId === 'DL' && !isSimulationExeWithPpAircraftRestrictions()) {
                                const simTimeSec = getEffectiveSimulationSimTimeMs() / 1000;
                                const delaySec = 5 + Math.random() * 5; // 5–10s
                                ac.headingTurnTargetDeg = heading0to359(ac.selectedHeadingDeg);
                                ac.headingTurnStartSimSec = simTimeSec + delaySec;
                                ac.headingTurnRateDps = pickTurnRateDpsForAircraft(ac);

                                try {
                                    const hdgTxt = formatHeadingFrom0to359(heading0to359(ac.selectedHeadingDeg));
                                    pushSimulationDebugLog('CMD', ac, `HDG ${hdgTxt} (delay ${delaySec.toFixed(1)}s, rate ${Number(ac.headingTurnRateDps).toFixed(2)} dps)`);
                                } catch (e) {}

                                // Enter/continue heading-nav mode: from now on, lateral movement is driven by heading (published on radar updates).
                                try {
                                    const simSec = getSimulationClockSeconds();
                                    const radarSecRaw = simulationSettings?.radarUpdateSeconds ?? SIM_SETTINGS_DEFAULTS.radarUpdateSeconds;
                                    const radarSec = Math.max(1, parseInt(radarSecRaw, 10) || SIM_SETTINGS_DEFAULTS.radarUpdateSeconds);
                                    // Re-base from the aircraft's CURRENT published position (do NOT snap back to the original route).
                                    const stNow = getAircraftPositionAtRadarUpdate(ac, simSec, radarSec);
                                    const spawn = parseInt(ac.spawnTimeSec, 10) || 0;
                                    const elapsedSinceSpawn = Math.max(0, simSec - spawn);
                                    const elapsedAtLastUpdate = Math.floor(elapsedSinceSpawn / radarSec) * radarSec;
                                    const lastUpdateSimSec = spawn + elapsedAtLastUpdate;
                                    const baseLat = (stNow && isFinite(stNow.lat)) ? stNow.lat : aState.lat;
                                    const baseLon = (stNow && isFinite(stNow.lon)) ? stNow.lon : aState.lon;
                                    const baseUpdateSec = (stNow && stNow.lastUpdateSimSec != null) ? stNow.lastUpdateSimSec : lastUpdateSimSec;

                                    ac.navMode = 'heading';
                                    ac.headingNavLat = baseLat;
                                    ac.headingNavLon = baseLon;
                                    ac.headingNavLastUpdateSimSec = baseUpdateSec;
                                    if (!(ac.headingNavStatesByUpdateSec instanceof Map)) {
                                        ac.headingNavStatesByUpdateSec = new Map();
                                    }
                                    // Drop any future heading-nav points; continue from "now".
                                    for (const k of ac.headingNavStatesByUpdateSec.keys()) {
                                        if (k > baseUpdateSec) ac.headingNavStatesByUpdateSec.delete(k);
                                    }
                                    ac.headingNavStatesByUpdateSec.set(baseUpdateSec, { lat: baseLat, lon: baseLon });

                                    // Seed current heading from where it's going NOW (never seed from the target, or you'll get an instant jump).
                                    if (ac.currentHeadingDeg == null || !isFinite(ac.currentHeadingDeg)) {
                                        if (ac.publishedHeadingDeg != null && isFinite(ac.publishedHeadingDeg)) {
                                            ac.currentHeadingDeg = heading0to359(ac.publishedHeadingDeg);
                                        } else if (stNow?.next && isFinite(stNow.lat) && isFinite(stNow.lon) && isFinite(stNow.next.lat) && isFinite(stNow.next.lon)) {
                                            ac.currentHeadingDeg = heading0to359(calculateBearingDegrees(stNow.lat, stNow.lon, stNow.next.lat, stNow.next.lon));
                                        } else {
                                            ac.currentHeadingDeg = heading0to359(ac.selectedHeadingDeg);
                                        }
                                    }
                                } catch (e) {}
                            }
                        }
                    }
                } catch (err) {}
                const idHeadingDone = simulationSelectingHeadingAircraftId;
                const acHeadingDone = idHeadingDone ? (window.simulationData?.aircraft || []).find(a => a && a.id === idHeadingDone) : null;
                try {
                    if (acHeadingDone) markSimulationAircraftTtsInputEnd(acHeadingDone, 'HDG');
                } catch (e) {}
                simulationIsSelectingHeading = false;
                simulationSelectingHeadingAircraftId = null;
                simulationHeadingSelectMouse = null;
                if (acHeadingDone) captureJoinerExePatchFromAircraft(acHeadingDone);
                drawSimulationCanvas();
                return;
            }
            if (e.button === 2) {
                e.preventDefault();
                e.stopPropagation();
                simulationSuppressNextContextMenu = true;
                try {
                    const id = simulationSelectingHeadingAircraftId;
                    const ac = id ? (window.simulationData?.aircraft || []).find(a => a && a.id === id) : null;
                    if (ac) markSimulationAircraftTtsInputEnd(ac, 'HDG');
                } catch (e) {}
                simulationIsSelectingHeading = false;
                simulationSelectingHeadingAircraftId = null;
                simulationHeadingSelectMouse = null;
                drawSimulationCanvas();
                return;
            }
        }

        // Flight status menu: left-click on callsign (DL only; before label drag)
        if (e.button === 0 && simulationOperationModeId === 'DL' && !simulationIsMonitorOnly) {
            const flightStatusId = resolveCallsignHitAircraftId(clickX, clickY);
            if (flightStatusId != null) {
                const fsPopup = document.getElementById('simulationFlightStatusPopup');
                const fsOpen = fsPopup && fsPopup.style.display !== 'none';
                if (fsOpen && simulationFlightStatusPopupAircraftId === flightStatusId) {
                    const firstAction = getFirstFlightStatusActionForAircraftId(flightStatusId);
                    hideSimulationFlightStatusPopup();
                    if (firstAction) runSimulationFlightStatusAction(flightStatusId, firstAction);
                    e.preventDefault();
                    e.stopPropagation();
                    return;
                }
                openSimulationFlightStatusPopup(flightStatusId, e.clientX, e.clientY);
                e.preventDefault();
                e.stopPropagation();
                return;
            }
        }

        // Label drag only with configured mouse button.
        // But: preserve middle-click special actions (trajectory toggle/removal) even when label-move is set to Middle Click.
        const labelMoveBtn = labelMoveMouseButton();
        const hitXlv = () => {
            if (!simulationAircraftXlvTextBounds.length) return false;
            const xlvById = new Map(simulationAircraftXlvTextBounds.map(b => [b.aircraftId, b]));
            const opaqueId = (simulationIsDraggingAircraftLabel && simulationDraggingAircraftId)
                ? simulationDraggingAircraftId
                : simulationHoveredAircraftLabelId;
            if (!opaqueId) return false;
            const b = xlvById.get(opaqueId);
            if (!b) return false;
            return (clickX >= b.x && clickX <= b.x + b.w && clickY >= b.y && clickY <= b.y + b.h);
        };
        const hitCallsign = () => {
            if (!simulationAircraftCallsignTextBounds.length) return false;
            const csById = new Map(simulationAircraftCallsignTextBounds.map(b => [b.aircraftId, b]));
            const isInside = (b) => b && clickX >= b.x && clickX <= b.x + b.w && clickY >= b.y && clickY <= b.y + b.h;

            // Prefer actively dragged label, otherwise use z-order (topmost first).
            const preferredId = (simulationIsDraggingAircraftLabel && simulationDraggingAircraftId) ? simulationDraggingAircraftId : null;
            if (preferredId) {
                const b = csById.get(preferredId);
                if (isInside(b)) return true;
            }
            for (let zi = simulationLabelZOrder.length - 1; zi >= 0; zi--) {
                const id = simulationLabelZOrder[zi];
                const b = csById.get(id);
                if (isInside(b)) return true;
            }
            return false;
        };
        const hitTrajectoryEstimate = () => {
            for (let i = simulationTrajectoryEstimateBounds.length - 1; i >= 0; i--) {
                const b = simulationTrajectoryEstimateBounds[i];
                if (!b) continue;
                if (clickX >= b.x && clickX <= b.x + b.w && clickY >= b.y && clickY <= b.y + b.h) return true;
            }
            return false;
        };
        const hitHdgDct = () => {
            if (!simulationAircraftHdgDctTextBounds.length) return false;
            const hdgById = new Map(simulationAircraftHdgDctTextBounds.map(b => [b.aircraftId, b]));
            const opaqueId = (simulationIsDraggingAircraftLabel && simulationDraggingAircraftId)
                ? simulationDraggingAircraftId
                : simulationHoveredAircraftLabelId;
            if (!opaqueId) return false;
            const b = hdgById.get(opaqueId);
            if (!b) return false;
            return (clickX >= b.x && clickX <= b.x + b.w && clickY >= b.y && clickY <= b.y + b.h);
        };

        if (e.button === labelMoveBtn) {
            // Reserve label inputs from initiating label drag.
            const reserved =
                (e.button === 1 && (hitCallsign() || hitTrajectoryEstimate() || hitXlv() || hitHdgDct())) ||
                (e.button === 0 && hitHdgDct());
            if (!reserved) {
                if (tryStartLabelDragAt(clickX, clickY)) {
                    e.preventDefault();
                    e.stopPropagation();
                    return;
                }
            }
        }

        // (old block replaced)
        if (false) {
            if (tryStartLabelDragAt(clickX, clickY)) {
                e.preventDefault();
                e.stopPropagation();
                return;
            }
        }

        if (e.button === 0) { // Left mouse button
            // DCT path drawing: left-click adds point (snap to waypoint if < 1 NM) or rejoin on trajectory waypoint; route prev/next lines clickable
            if (simulationDctPathDrawingAircraftId) {
                e.preventDefault();
                e.stopPropagation();
                const ac = (window.simulationData?.aircraft || []).find(a => a && a.id === simulationDctPathDrawingAircraftId);
                const acSeq = ac ? getAircraftForDctTrajectoryUi(ac) : null;
                if (!ac || !acSeq || !Array.isArray(acSeq.points)) { cancelDctPathMode(); drawSimulationCanvas(); return; }
                const ll = simulationScreenToLatLon(clickX, clickY);
                if (!ll) { drawSimulationCanvas(); return; }
                const SNAP_NM = 1;
                const REJOIN_PIXEL_RADIUS = 18;
                const ROUTE_LINE_HIT_PX = 14;

                // 1) Click on route direction arrow -> popup with all route names for that direction
                if (simulationDctRouteLookupSegments.length && simulationDctRouteLookup && simulationDctRouteLookup.center) {
                    for (let si = 0; si < simulationDctRouteLookupSegments.length; si++) {
                        const seg = simulationDctRouteLookupSegments[si];
                        const d = distanceToSegment(clickX, clickY, seg.x1, seg.y1, seg.x2, seg.y2);
                        if (d <= ROUTE_LINE_HIT_PX) {
                            const routeKeys = seg.routeKeys || [];
                            const target = simulationDctRouteLookup.segments[si] ? simulationDctRouteLookup.segments[si].target : null;
                            if (routeKeys.length) {
                                showDctRouteNamesPopup(routeKeys, e.clientX, e.clientY, simulationDctRouteLookup.center, target);
                            }
                            drawSimulationCanvas();
                            return;
                        }
                    }
                }

                // 2) Click on existing trajectory waypoint (rejoin)
                for (let i = 0; i < acSeq.points.length; i++) {
                    const p = acSeq.points[i];
                    if (!p || !isFinite(p.lat) || !isFinite(p.lon)) continue;
                    const sc = simulationLatLonToScreen(p.lat, p.lon);
                    if (sc && isFinite(sc.x) && isFinite(sc.y)) {
                        const dx = clickX - sc.x;
                        const dy = clickY - sc.y;
                        if (dx * dx + dy * dy <= REJOIN_PIXEL_RADIUS * REJOIN_PIXEL_RADIUS) {
                            if (isJoinerPpClient()) {
                                const pathSnap = simulationDctPathPoints.map(pt => ({
                                    lat: Number(pt.lat),
                                    lon: Number(pt.lon),
                                    name: (pt.name && String(pt.name).trim()) ? String(pt.name).trim().toUpperCase() : ''
                                }));
                                ppJoinerPostLateralCommand(ac.id, { type: 'DCT_PATH', pathPoints: pathSnap, rejoinPointIdx: i });
                            } else {
                                applyDctPathToAircraft(ac, simulationDctPathPoints, i);
                            }
                            cancelDctPathMode();
                            drawSimulationCanvas();
                            return;
                        }
                    }
                }

                // 3) Click on existing user path circle -> show route prev/next if waypoint is on a route (no new point)
                for (const pt of simulationDctPathPoints) {
                    const sc = simulationLatLonToScreen(pt.lat, pt.lon);
                    if (!sc || !isFinite(sc.x) || !isFinite(sc.y)) continue;
                    const dx = clickX - sc.x;
                    const dy = clickY - sc.y;
                    if (dx * dx + dy * dy <= REJOIN_PIXEL_RADIUS * REJOIN_PIXEL_RADIUS) {
                        const centerWp = getSectorWaypointForRouteLookup(pt.lat, pt.lon, pt.name);
                        if (centerWp) {
                            const all = findAllRouteDirections(centerWp.id);
                            if (all && all.segments.length) {
                                simulationDctRouteLookup = { center: centerWp, segments: all.segments };
                                simulationDctPathMouse = { x: clickX, y: clickY };
                                drawSimulationCanvas();
                                return;
                            }
                        }
                        break; // only one circle under cursor
                    }
                }

                // 4) Click on trajectory waypoint (no path points yet) -> show route prev/next only
                if (simulationDctPathPoints.length === 0) {
                    const segIdxDct = Math.max(0, Math.min(acSeq.points.length - 2, parseInt(acSeq.routeProgressIdx, 10) || 0));
                    for (let i = segIdxDct + 1; i < acSeq.points.length; i++) {
                        const p = acSeq.points[i];
                        if (!p || !isFinite(p.lat) || !isFinite(p.lon)) continue;
                        const sc = simulationLatLonToScreen(p.lat, p.lon);
                        if (!sc || !isFinite(sc.x) || !isFinite(sc.y)) continue;
                        const dx = clickX - sc.x;
                        const dy = clickY - sc.y;
                        if (dx * dx + dy * dy <= REJOIN_PIXEL_RADIUS * REJOIN_PIXEL_RADIUS) {
                            const centerWp = getSectorWaypointForRouteLookup(p.lat, p.lon, p.name);
                            if (centerWp) {
                                const all = findAllRouteDirections(centerWp.id);
                                if (all && all.segments.length) {
                                    simulationDctRouteLookup = { center: centerWp, segments: all.segments };
                                    simulationDctPathMouse = { x: clickX, y: clickY };
                                    drawSimulationCanvas();
                                    return;
                                }
                            }
                            break;
                        }
                    }
                }

                // 5) Add new point (snap to sector waypoint if within 1 NM)
                const simWaypoints = window.simulationData?.waypoints || [];
                let snapped = null;
                for (const wp of simWaypoints) {
                    if (!wp || !isFinite(wp.latitude) || !isFinite(wp.longitude)) continue;
                    const d = calculateNauticalMiles(ll.lat, ll.lon, wp.latitude, wp.longitude);
                    if (d < SNAP_NM) {
                        snapped = { lat: wp.latitude, lon: wp.longitude, name: (wp.name || '').toString().trim().toUpperCase() };
                        break;
                    }
                }
                if (snapped) {
                    simulationDctPathPoints.push(snapped);
                    const centerWp = getSectorWaypointForRouteLookup(snapped.lat, snapped.lon, snapped.name);
                    if (centerWp) {
                        const all = findAllRouteDirections(centerWp.id);
                        simulationDctRouteLookup = (all && all.segments.length) ? { center: centerWp, segments: all.segments } : null;
                    } else simulationDctRouteLookup = null;
                } else {
                    simulationDctPathPoints.push({ lat: ll.lat, lon: ll.lon, name: null });
                    simulationDctRouteLookup = null;
                }
                simulationDctPathMouse = { x: clickX, y: clickY };
                drawSimulationCanvas();
                return;
            }

            // Check if clicking on a measurement text label
            // (rect/clickX/clickY computed above)

            // If ALV picker is open and click is outside, close it (no action)
            const alvPickerEl = document.getElementById('simulationAlvPicker');
            if (alvPickerEl && alvPickerEl.style.display !== 'none') {
                const pr = alvPickerEl.getBoundingClientRect();
                if (!(e.clientX >= pr.left && e.clientX <= pr.right && e.clientY >= pr.top && e.clientY <= pr.bottom)) {
                    hideSimulationAlvPicker();
                }
            }
            // If XLV picker is open and click is outside, close it (no action)
            const xlvPickerEl = document.getElementById('simulationXlvPicker');
            if (xlvPickerEl && xlvPickerEl.style.display !== 'none') {
                const pr = xlvPickerEl.getBoundingClientRect();
                if (!(e.clientX >= pr.left && e.clientX <= pr.right && e.clientY >= pr.top && e.clientY <= pr.bottom)) {
                    hideSimulationXlvPicker();
                }
            }
            // If DCT picker is open and click is outside, close it (no action)
            const dctPickerEl = document.getElementById('simulationDctPicker');
            if (dctPickerEl && dctPickerEl.style.display !== 'none') {
                const pr = dctPickerEl.getBoundingClientRect();
                if (!(e.clientX >= pr.left && e.clientX <= pr.right && e.clientY >= pr.top && e.clientY <= pr.bottom)) {
                    hideSimulationDctPicker();
                }
            }
            // If RWY picker is open and click is outside, close it (no action)
            const rwyPickerEl = document.getElementById('simulationRwyPicker');
            if (rwyPickerEl && rwyPickerEl.style.display !== 'none') {
                const pr = rwyPickerEl.getBoundingClientRect();
                if (!(e.clientX >= pr.left && e.clientX <= pr.right && e.clientY >= pr.top && e.clientY <= pr.bottom)) {
                    hideSimulationRwyPicker();
                }
            }
            const flightStatusEl = document.getElementById('simulationFlightStatusPopup');
            if (flightStatusEl && flightStatusEl.style.display !== 'none') {
                const pr = flightStatusEl.getBoundingClientRect();
                if (!(e.clientX >= pr.left && e.clientX <= pr.right && e.clientY >= pr.top && e.clientY <= pr.bottom)) {
                    hideSimulationFlightStatusPopup();
                }
            }

            // ALV click (DL mode only, not monitor-only) - open selector (topmost label first)
            if (simulationOperationModeId === 'DL' && !simulationIsMonitorOnly && simulationAircraftAlvTextBounds.length) {
                const alvById = new Map(simulationAircraftAlvTextBounds.map(b => [b.aircraftId, b]));
                for (let zi = simulationLabelZOrder.length - 1; zi >= 0; zi--) {
                    const id = simulationLabelZOrder[zi];
                    const b = alvById.get(id);
                    if (!b) continue;
                    if (clickX >= b.x && clickX <= b.x + b.w && clickY >= b.y && clickY <= b.y + b.h) {
                        openSimulationAlvPicker(id, e.clientX, e.clientY);
                        e.preventDefault();
                        e.stopPropagation();
                        return;
                    }
                }
            }

            // XLV click (DL mode only, not monitor-only) - open selector (topmost label first)
            if (simulationOperationModeId === 'DL' && !simulationIsMonitorOnly && simulationAircraftXlvTextBounds.length) {
                const xlvById = new Map(simulationAircraftXlvTextBounds.map(b => [b.aircraftId, b]));
                for (let zi = simulationLabelZOrder.length - 1; zi >= 0; zi--) {
                    const id = simulationLabelZOrder[zi];
                    const b = xlvById.get(id);
                    if (!b) continue;
                    if (clickX >= b.x && clickX <= b.x + b.w && clickY >= b.y && clickY <= b.y + b.h) {
                        openSimulationXlvPicker(id, e.clientX, e.clientY);
                        e.preventDefault();
                        e.stopPropagation();
                        return;
                    }
                }
            }

            // RWY click (DL mode, not monitor-only): left-click on RW segment opens runway picker (opaque label only)
            if (simulationOperationModeId === 'DL' && !simulationIsMonitorOnly && simulationAircraftRwyTextBounds.length) {
                if (isSimulationTtsSpeakingNow()) return;
                const rwById = new Map(simulationAircraftRwyTextBounds.map(b => [b.aircraftId, b]));
                const opaqueId = (simulationIsDraggingAircraftLabel && simulationDraggingAircraftId)
                    ? simulationDraggingAircraftId
                    : simulationHoveredAircraftLabelId;
                if (opaqueId) {
                    const b = rwById.get(opaqueId);
                    if (b && clickX >= b.x && clickX <= b.x + b.w && clickY >= b.y && clickY <= b.y + b.h) {
                        openSimulationRwyPicker(opaqueId, e.clientX, e.clientY);
                        e.preventDefault();
                        e.stopPropagation();
                        return;
                    }
                }
            }

            // DCT click (DL mode, not monitor-only): left-click on HDG/DCT field opens waypoint picker (opaque label only)
            if (simulationOperationModeId === 'DL' && !simulationIsMonitorOnly && simulationAircraftHdgDctTextBounds.length) {
                if (isSimulationTtsSpeakingNow()) return;
                const hdgById = new Map(simulationAircraftHdgDctTextBounds.map(b => [b.aircraftId, b]));
                const opaqueId = (simulationIsDraggingAircraftLabel && simulationDraggingAircraftId)
                    ? simulationDraggingAircraftId
                    : simulationHoveredAircraftLabelId;
                if (opaqueId) {
                    const b = hdgById.get(opaqueId);
                    if (b && clickX >= b.x && clickX <= b.x + b.w && clickY >= b.y && clickY <= b.y + b.h) {
                        openSimulationDctPicker(opaqueId, e.clientX, e.clientY);
                        e.preventDefault();
                        e.stopPropagation();
                        return;
                    }
                }
            }

            // Speed select (left click on IAS/MACH field) opens IAS/MACH picker (not monitor-only)
            if (simulationOperationModeId === 'DL' && !simulationIsMonitorOnly && simulationAircraftSpeedTextBounds.length) {
                if (isSimulationTtsSpeakingNow()) return;
                const spById = new Map(simulationAircraftSpeedTextBounds.map(b => [b.aircraftId, b]));
                const opaqueId = (simulationIsDraggingAircraftLabel && simulationDraggingAircraftId)
                    ? simulationDraggingAircraftId
                    : simulationHoveredAircraftLabelId;
                if (opaqueId) {
                    const b = spById.get(opaqueId);
                    if (b && clickX >= b.x && clickX <= b.x + b.w && clickY >= b.y && clickY <= b.y + b.h) {
                        openSimulationSpeedPicker(opaqueId, e.clientX, e.clientY);
                        e.preventDefault();
                        e.stopPropagation();
                        return;
                    }
                }
            }

            // Free-text icon click (topmost label first; disabled when monitor-only)
            if (!simulationIsMonitorOnly && labelLayoutHasFreeText() && simulationAircraftFreeTextIconBounds.length) {
                const iconById = new Map(simulationAircraftFreeTextIconBounds.map(b => [b.aircraftId, b]));
                for (let zi = simulationLabelZOrder.length - 1; zi >= 0; zi--) {
                    const id = simulationLabelZOrder[zi];
                    const b = iconById.get(id);
                    if (!b) continue;
                    if (clickX >= b.x && clickX <= b.x + b.w && clickY >= b.y && clickY <= b.y + b.h) {
                        openSimulationFreeTextModal(id);
                        e.preventDefault();
                        e.stopPropagation();
                        return;
                    }
                }
            }

            // Left-click aircraft symbol (not on label box): select for ring highlight
            {
                const symHit = getAircraftAtScreenPoint(clickX, clickY);
                if (symHit && symHit.aircraftId != null) {
                    const boundsById = new Map(simulationAircraftLabelBounds.map((b) => [b.aircraftId, b]));
                    const lb = boundsById.get(symHit.aircraftId);
                    const onLabelRect = lb
                        && clickX >= lb.x
                        && clickX <= lb.x + lb.w
                        && clickY >= lb.y
                        && clickY <= lb.y + lb.h;
                    if (!onLabelRect) {
                        simulationSelectedAircraftId = symHit.aircraftId;
                        drawSimulationCanvas();
                        syncAdvancedLabelPanel();
                        e.preventDefault();
                        e.stopPropagation();
                        return;
                    }
                }
            }
            
            // If label move is configured to left click, label drag has already been handled above.

            // Otherwise, start dragging (map pan) — clear aircraft selection
            simulationSelectedAircraftId = null;
            syncAdvancedLabelPanel();
            isDragging = true;
            dragStartX = e.clientX;
            dragStartY = e.clientY;
            dragStartPanX = simulationPanX;
            dragStartPanY = simulationPanY;
        } else if (e.button === 2) { // Right mouse button - start measuring
            e.preventDefault();

            // If the mouse is on an aircraft label, do NOT trigger measuring.
            // (Prevents accidental measuring while working around labels.)
            if (simulationAircraftLabelBounds.length) {
                // Prefer hovered label, but also fall back to any label under cursor
                const boundsById = new Map(simulationAircraftLabelBounds.map(b => [b.aircraftId, b]));
                const hb = simulationHoveredAircraftLabelId ? boundsById.get(simulationHoveredAircraftLabelId) : null;
                const isInside = (b) => b && clickX >= b.x && clickX <= b.x + b.w && clickY >= b.y && clickY <= b.y + b.h;
                let onLabel = isInside(hb);
                if (!onLabel) {
                    for (let zi = simulationLabelZOrder.length - 1; zi >= 0; zi--) {
                        const id = simulationLabelZOrder[zi];
                        const b = boundsById.get(id);
                        if (isInside(b)) { onLabel = true; break; }
                    }
                }
                if (onLabel) {
                    // Right-click on DCT field starts DCT path drawing (define path with waypoints, then rejoin on trajectory)
                    if (simulationOperationModeId === 'DL' && !simulationIsMonitorOnly && simulationAircraftHdgDctTextBounds.length) {
                        const hdgById = new Map(simulationAircraftHdgDctTextBounds.map(b => [b.aircraftId, b]));
                        const opaqueId = (simulationIsDraggingAircraftLabel && simulationDraggingAircraftId)
                            ? simulationDraggingAircraftId
                            : simulationHoveredAircraftLabelId;
                        if (opaqueId) {
                            const b = hdgById.get(opaqueId);
                            if (b && clickX >= b.x && clickX <= b.x + b.w && clickY >= b.y && clickY <= b.y + b.h) {
                                const ac = (window.simulationData?.aircraft || []).find(a => a && a.id === opaqueId);
                                const acDct = ac ? getAircraftForDctTrajectoryUi(ac) : null;
                                if (ac && acDct && Array.isArray(acDct.points) && acDct.points.length >= 1) {
                                    simulationDctPathDrawingAircraftId = opaqueId;
                                    simulationDctPathPoints = [];
                                    simulationDctPathMouse = { x: clickX, y: clickY };
                                    try { markSimulationAircraftTtsInputStart(ac, 'DCT'); } catch (e) {}
                                    drawSimulationCanvas();
                                    rightMouseDown = false;
                                    return;
                                }
                            }
                        }
                    }
                    // Right-click on speed field cycles IAS/MACH/SELECTED for the opaque label
                    if (simulationOperationModeId === 'DL' && !simulationIsMonitorOnly && simulationAircraftSpeedTextBounds.length) {
                        const spById = new Map(simulationAircraftSpeedTextBounds.map(b => [b.aircraftId, b]));
                        const opaqueId = (simulationIsDraggingAircraftLabel && simulationDraggingAircraftId)
                            ? simulationDraggingAircraftId
                            : simulationHoveredAircraftLabelId;
                        if (opaqueId) {
                            const sb = spById.get(opaqueId);
                            if (sb && clickX >= sb.x && clickX <= sb.x + sb.w && clickY >= sb.y && clickY <= sb.y + sb.h) {
                                const ac = (window.simulationData.aircraft || []).find(a => a && a.id === opaqueId);
                                if (ac) {
                                    cycleAircraftSpeedReadoutMode(ac);
                                    drawSimulationCanvas();
                                }
                                rightMouseDown = false;
                                return;
                            }
                        }
                    }
                    rightMouseDown = false;
                    return;
                }
            }
            // Right-click while in DCT path mode: discard all inputs and exit
            if (simulationDctPathDrawingAircraftId) {
                e.preventDefault();
                e.stopPropagation();
                simulationSuppressNextContextMenu = true; // prevent browser "Inspect" menu
                cancelDctPathMode();
                drawSimulationCanvas();
                rightMouseDown = false;
                return;
            }

            rightMouseDown = true;
            
            if (!window.simulationData) return;
            
            const rect = simulationCanvas.getBoundingClientRect();
            const x = e.clientX - rect.left;
            const y = e.clientY - rect.top;

            const hit = getAircraftAtScreenPoint(x, y);
            if (hit && hit.aircraftId) {
                measureStartEndpoint = { type: 'aircraft', aircraftId: hit.aircraftId };
            } else {
                // Convert screen coordinates to geographic coordinates
                const simWaypoints = window.simulationData.waypoints || [];
                const simCentreWaypoint = simWaypoints.find(wp => isCenterWaypointName(wp?.name));
                
                const simOriginX = simulationCanvas.width / 2;
                const simOriginY = simulationCanvas.height / 2;
                const effectiveOriginX = simOriginX + simulationPanX;
                const effectiveOriginY = simOriginY + simulationPanY;
                const lonScale = getSimulationLonCosScale();

                const relLon = (x - effectiveOriginX) / (simulationZoomLevel * lonScale);
                const relLat = -(y - effectiveOriginY) / simulationZoomLevel;
                
                let lat = relLat;
                let lon = relLon;
                if (simCentreWaypoint) {
                    lat = relLat + simCentreWaypoint.latitude;
                    lon = relLon + simCentreWaypoint.longitude;
                }
                measureStartEndpoint = { type: 'coord', lat, lon };
            }

            isMeasuring = true;
            measureEndEndpoint = null;
            measureCurrentMousePos = { x, y };
            measureCurrentEndAircraftId = null;
            activeMeasurementColor = getNextMeasurementColor();
            
            drawSimulationCanvas();
        } else if (e.button === 1) { // Middle mouse button
            e.preventDefault();
            if (!window.simulationData) return;
            // (rect/clickX/clickY computed above)

            // Middle-click on HDG/DCT starts heading select (opaque label only; not monitor-only)
            if (simulationOperationModeId === 'DL' && !simulationIsMonitorOnly && simulationAircraftHdgDctTextBounds.length) {
                if (isSimulationTtsSpeakingNow()) return;
                const hdgById = new Map(simulationAircraftHdgDctTextBounds.map(b => [b.aircraftId, b]));
                const opaqueId = (simulationIsDraggingAircraftLabel && simulationDraggingAircraftId)
                    ? simulationDraggingAircraftId
                    : simulationHoveredAircraftLabelId;
                if (opaqueId) {
                    const b = hdgById.get(opaqueId);
                    if (b && clickX >= b.x && clickX <= b.x + b.w && clickY >= b.y && clickY <= b.y + b.h) {
                        simulationIsSelectingHeading = true;
                        simulationSelectingHeadingAircraftId = opaqueId;
                        simulationHeadingSelectMouse = { x: clickX, y: clickY };
                        try {
                            const ac = (window.simulationData?.aircraft || []).find(a => a && a.id === opaqueId);
                            if (ac) markSimulationAircraftTtsInputStart(ac, 'HDG');
                        } catch (e) {}
                        drawSimulationCanvas();
                        return;
                    }
                }
            }

            // Hold-to-probe XLV: middle-click and hold on XLV value
            const probingMode = (simulationSettings?.probingLevelMode || SIM_SETTINGS_DEFAULTS.probingLevelMode || 'off').toString().toLowerCase();
            if ((probingMode === 'on' || probingMode === 'same_route' || probingMode === 'same_crossing_routes') && simulationAircraftXlvTextBounds.length) {
                const xlvById = new Map(simulationAircraftXlvTextBounds.map(b => [b.aircraftId, b]));
                const opaqueId = (simulationIsDraggingAircraftLabel && simulationDraggingAircraftId)
                    ? simulationDraggingAircraftId
                    : simulationHoveredAircraftLabelId;
                if (opaqueId) {
                    const b = xlvById.get(opaqueId);
                    if (b && clickX >= b.x && clickX <= b.x + b.w && clickY >= b.y && clickY <= b.y + b.h) {
                        const ac = (window.simulationData.aircraft || []).find(a => a && a.id === opaqueId);
                        const fl = parseInt(ac?.exitLevelFl ?? ac?.rlv, 10);
                        if (Number.isFinite(fl)) {
                            simulationXlvHoldProbeActive = true;
                            simulationXlvHoldProbeSourceId = opaqueId;
                            simulationXlvHoldProbeFl = fl;
                            drawSimulationCanvas();
                            return; // reserve middle-click for this label input
                        }
                    }
                }
            }

            // Middle-click on any ETA estimate removes trajectory for that aircraft
            for (let i = simulationTrajectoryEstimateBounds.length - 1; i >= 0; i--) {
                const b = simulationTrajectoryEstimateBounds[i];
                if (!b) continue;
                if (clickX >= b.x && clickX <= b.x + b.w && clickY >= b.y && clickY <= b.y + b.h) {
                    toggleSimulationTrajectoryForAircraftId(b.aircraftId, { forceOff: true }).then(() => drawSimulationCanvas());
                    return;
                }
            }

            // Middle-click on callsign toggles trajectory for the topmost label under cursor
            if (simulationAircraftCallsignTextBounds.length) {
                const csById = new Map(simulationAircraftCallsignTextBounds.map(b => [b.aircraftId, b]));
                const isInside = (b) => b && clickX >= b.x && clickX <= b.x + b.w && clickY >= b.y && clickY <= b.y + b.h;

                // Prefer the actively dragged label (if any), otherwise use z-order.
                const preferredId = (simulationIsDraggingAircraftLabel && simulationDraggingAircraftId) ? simulationDraggingAircraftId : null;
                if (preferredId) {
                    const b = csById.get(preferredId);
                    if (isInside(b)) {
                        toggleSimulationTrajectoryForAircraftId(preferredId).then(() => drawSimulationCanvas());
                        return;
                    }
                }
                for (let zi = simulationLabelZOrder.length - 1; zi >= 0; zi--) {
                    const id = simulationLabelZOrder[zi];
                    const b = csById.get(id);
                    if (!isInside(b)) continue;
                    toggleSimulationTrajectoryForAircraftId(id).then(() => drawSimulationCanvas());
                    return;
                }
            }

            // Middle-click on aircraft symbol only (not on label box): cycle label anchor clockwise (45° steps, same leader length)
            {
                const symHit = getAircraftAtScreenPoint(clickX, clickY);
                if (symHit && symHit.aircraftId != null) {
                    const boundsById = new Map(simulationAircraftLabelBounds.map((b) => [b.aircraftId, b]));
                    const lb = boundsById.get(symHit.aircraftId);
                    const onLabelRect =
                        lb &&
                        clickX >= lb.x &&
                        clickX <= lb.x + lb.w &&
                        clickY >= lb.y &&
                        clickY <= lb.y + lb.h;
                    if (!onLabelRect) {
                        const ac = (window.simulationData.aircraft || []).find((a) => a && a.id === symHit.aircraftId);
                        if (ac && !ac.hideLabel) {
                            advanceSimulationLabelAnchorClockwise(ac);
                            drawSimulationCanvas();
                            return;
                        }
                    }
                }
            }

            // Middle-click deletes measurements ONLY when not interacting with a hovered label.
            // (In hover mode, middle-click is reserved for label inputs like callsign/trajectory.)
            const isClickOnAnyLabel = () => {
                if (!simulationAircraftLabelBounds.length) return false;
                const boundsById = new Map(simulationAircraftLabelBounds.map(b => [b.aircraftId, b]));
                const isInside = (b) => b && clickX >= b.x && clickX <= b.x + b.w && clickY >= b.y && clickY <= b.y + b.h;
                // z-order aware (topmost first)
                for (let zi = simulationLabelZOrder.length - 1; zi >= 0; zi--) {
                    const id = simulationLabelZOrder[zi];
                    const b = boundsById.get(id);
                    if (isInside(b)) return true;
                }
                return false;
            };

            if (!isClickOnAnyLabel()) {
                // Middle-click on measurement text removes that measurement
                // (Check in reverse order to handle overlapping measurement labels)
                for (let i = measurementTextBounds.length - 1; i >= 0; i--) {
                    const bounds = measurementTextBounds[i];
                    if (!bounds) continue;
                    const padding = 2;
                    if (clickX >= bounds.x - padding && clickX <= bounds.x + bounds.width + padding &&
                        clickY >= bounds.y - padding && clickY <= bounds.y + bounds.height + padding) {
                        measurements.splice(bounds.index, 1);
                        drawSimulationCanvas();
                        return;
                    }
                }
            }
        }
    };
    simulationCanvas.addEventListener('mousedown', handlers.mousedown);
    
    handlers.mousemove = function(e) {
        if (simulationIsSelectingHeading) {
            const rect = simulationCanvas.getBoundingClientRect();
            const mx = e.clientX - rect.left;
            const my = e.clientY - rect.top;
            simulationHeadingSelectMouse = { x: mx, y: my };
            drawSimulationCanvas();
            return;
        }
        if (simulationDctPathDrawingAircraftId) {
            const rect = simulationCanvas.getBoundingClientRect();
            const mx = e.clientX - rect.left;
            const my = e.clientY - rect.top;
            simulationDctPathMouse = { x: mx, y: my };
            drawSimulationCanvas();
            return;
        }
        if (simulationIsDraggingAircraftLabel && window.simulationData) {
            const rect = simulationCanvas.getBoundingClientRect();
            const mx = e.clientX - rect.left;
            const my = e.clientY - rect.top;

            // Find current bound entry for this aircraft (contains current aircraft x/y)
            const b = simulationAircraftLabelBounds.find(x => x && x.aircraftId === simulationDraggingAircraftId);
            if (b) {
                const newLabelX = mx - simulationLabelDragAnchorX;
                const newLabelY = my - simulationLabelDragAnchorY;
                // Offsets are aircraft → label center (top-left of box + half size)
                const cx = newLabelX + b.w / 2;
                const cy = newLabelY + b.h / 2;
                const dx = cx - b.acX;
                const dy = cy - b.acY;

                const ac = (window.simulationData.aircraft || []).find(a => a && a.id === simulationDraggingAircraftId);
                if (ac) {
                    ac.labelOffsetX = dx;
                    ac.labelOffsetY = dy;
                    ac.labelLeaderOffsetToCenter = true;
                }
                if (simulationLabelDragDrawRafId == null) {
                    simulationLabelDragDrawRafId = requestAnimationFrame(() => {
                        simulationLabelDragDrawRafId = null;
                        drawSimulationCanvas();
                    });
                }
            }
            return;
        }

        if (isDragging) {
            const deltaX = e.clientX - dragStartX;
            const deltaY = e.clientY - dragStartY;
            
            simulationPanX = dragStartPanX + deltaX;
            simulationPanY = dragStartPanY + deltaY;
            
            drawSimulationCanvas();
        } else if (isMeasuring && rightMouseDown) {
            // Update measurement line while dragging
            const rect = simulationCanvas.getBoundingClientRect();
            const mouseX = e.clientX - rect.left;
            const mouseY = e.clientY - rect.top;
            
            measureCurrentMousePos = { x: mouseX, y: mouseY };
            const hit = getAircraftAtScreenPoint(mouseX, mouseY);
            measureCurrentEndAircraftId = hit?.aircraftId || null;
            drawSimulationCanvas();
        }

        // Hover detection for aircraft label background
        if (!window.simulationData) return;
        const rect = simulationCanvas.getBoundingClientRect();
        const mx = e.clientX - rect.left;
        const my = e.clientY - rect.top;

        // Determine hovered label by z-order (topmost first)
        let hovered = null;
        const boundsById = new Map(simulationAircraftLabelBounds.map(b => [b.aircraftId, b]));
        for (let zi = simulationLabelZOrder.length - 1; zi >= 0; zi--) {
            const id = simulationLabelZOrder[zi];
            const b = boundsById.get(id);
            if (!b) continue;
            if (mx >= b.x && mx <= b.x + b.w && my >= b.y && my <= b.y + b.h) {
                hovered = id;
                break;
            }
        }

        if (hovered !== simulationHoveredAircraftLabelId) {
            simulationHoveredAircraftLabelId = hovered;
            // Bring last-hovered to front (top layer)
            if (hovered) {
                simulationLabelZOrder = simulationLabelZOrder.filter(id => id !== hovered);
                simulationLabelZOrder.push(hovered);
            }
            drawSimulationCanvas();
        }
    };
    simulationCanvas.addEventListener('mousemove', handlers.mousemove);
    
    handlers.mouseup = function(e) {
        // Release hold-to-probe XLV on middle button up
        if (e.button === 1 && simulationXlvHoldProbeActive) {
            simulationXlvHoldProbeActive = false;
            simulationXlvHoldProbeSourceId = null;
            simulationXlvHoldProbeFl = null;
            drawSimulationCanvas();
        }

        // End label dragging on mouseup (any button) so it works for left/middle/right selection
        if (simulationIsDraggingAircraftLabel) {
            if (simulationLabelDragDrawRafId != null) {
                cancelAnimationFrame(simulationLabelDragDrawRafId);
                simulationLabelDragDrawRafId = null;
            }
            simulationIsDraggingAircraftLabel = false;
            simulationDraggingAircraftId = null;
            isDragging = false;
            drawSimulationCanvas();
            return;
        }

        if (e.button === 0) { // Left mouse button
            isDragging = false;
        } else if (e.button === 2 && isMeasuring && rightMouseDown) { // Right mouse button - finish measuring
            e.preventDefault();
            rightMouseDown = false;
            
            const rect = simulationCanvas.getBoundingClientRect();
            const x = e.clientX - rect.left;
            const y = e.clientY - rect.top;

            const hit = getAircraftAtScreenPoint(x, y);
            if (hit && hit.aircraftId) {
                measureEndEndpoint = { type: 'aircraft', aircraftId: hit.aircraftId };
            } else {
                // Convert screen coordinates to geographic coordinates
                const simWaypoints = window.simulationData.waypoints || [];
                const simCentreWaypoint = simWaypoints.find(wp => isCenterWaypointName(wp?.name));
                
                const simOriginX = simulationCanvas.width / 2;
                const simOriginY = simulationCanvas.height / 2;
                const effectiveOriginX = simOriginX + simulationPanX;
                const effectiveOriginY = simOriginY + simulationPanY;
                const lonScale = getSimulationLonCosScale();

                const relLon = (x - effectiveOriginX) / (simulationZoomLevel * lonScale);
                const relLat = -(y - effectiveOriginY) / simulationZoomLevel;
                
                let lat = relLat;
                let lon = relLon;
                if (simCentreWaypoint) {
                    lat = relLat + simCentreWaypoint.latitude;
                    lon = relLon + simCentreWaypoint.longitude;
                }
                measureEndEndpoint = { type: 'coord', lat, lon };
            }

            if (measureStartEndpoint && measureEndEndpoint) {
                measurements.push({
                    start: { ...measureStartEndpoint },
                    end: { ...measureEndEndpoint },
                    color: activeMeasurementColor || getNextMeasurementColor()
                });
            }
            
            isMeasuring = false;
            measureStartEndpoint = null;
            measureEndEndpoint = null;
            measureCurrentMousePos = null;
            measureCurrentEndAircraftId = null;
            activeMeasurementColor = null;
            
            drawSimulationCanvas();
        }
    };
    simulationCanvas.addEventListener('mouseup', handlers.mouseup);
    
    handlers.mouseleave = function() {
        isDragging = false;
        simulationIsDraggingAircraftLabel = false;
        simulationDraggingAircraftId = null;
        if (simulationIsSelectingHeading) {
            try {
                const id = simulationSelectingHeadingAircraftId;
                const ac = id ? (window.simulationData?.aircraft || []).find(a => a && a.id === id) : null;
                if (ac) markSimulationAircraftTtsInputEnd(ac, 'HDG');
            } catch (e) {}
            simulationIsSelectingHeading = false;
            simulationSelectingHeadingAircraftId = null;
            simulationHeadingSelectMouse = null;
        }
        if (simulationDctPathDrawingAircraftId) {
            if (dctRouteNamesPopupEl && dctRouteNamesPopupEl.parentNode) {
                // Route names popup is open: don't cancel so user can move to it and select a route
            } else {
                cancelDctPathMode();
                drawSimulationCanvas();
            }
        }
        if (simulationXlvHoldProbeActive) {
            simulationXlvHoldProbeActive = false;
            simulationXlvHoldProbeSourceId = null;
            simulationXlvHoldProbeFl = null;
        }
        if (simulationHoveredAircraftLabelId !== null) {
            simulationHoveredAircraftLabelId = null;
            drawSimulationCanvas();
        }
    };
    simulationCanvas.addEventListener('mouseleave', handlers.mouseleave);
    
    // Prevent context menu on right-click when measuring or interacting with labels
    handlers.contextmenu = function(e) {
        if (simulationSuppressNextContextMenu) {
            simulationSuppressNextContextMenu = false;
            e.preventDefault();
            return;
        }
        if (simulationIsSelectingHeading) {
            e.preventDefault();
            return;
        }
        if (simulationDctPathDrawingAircraftId) {
            e.preventDefault();
            return;
        }
        // Always block browser context menu when on a label (prevents "Inspect")
        try {
            const rect = simulationCanvas.getBoundingClientRect();
            const x = e.clientX - rect.left;
            const y = e.clientY - rect.top;
            const boundsById = new Map(simulationAircraftLabelBounds.map(b => [b.aircraftId, b]));
            const hb = simulationHoveredAircraftLabelId ? boundsById.get(simulationHoveredAircraftLabelId) : null;
            const isInside = (b) => b && x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h;
            let onLabel = isInside(hb);
            if (!onLabel) {
                for (let zi = simulationLabelZOrder.length - 1; zi >= 0; zi--) {
                    const id = simulationLabelZOrder[zi];
                    const b = boundsById.get(id);
                    if (isInside(b)) { onLabel = true; break; }
                }
            }
            if (onLabel) {
                e.preventDefault();
                return;
            }
        } catch (err) {}

        if (rightMouseDown || isMeasuring) e.preventDefault();
    };
    simulationCanvas.addEventListener('contextmenu', handlers.contextmenu);
    
    // Keyboard shortcut: 'S' key to center map at CENTRE waypoint
    // Store handler reference to avoid duplicate listeners
    if (!window.simulationCenterKeyHandler) {
        window.simulationCenterKeyHandler = function(e) {
            // Only handle if simulation modal is active
            const simulationModal = document.getElementById('simulationModal');
            if (!simulationModal || !simulationModal.classList.contains('active')) {
                return;
            }
            
            // Don't trigger if user is typing in an input field
            if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.isContentEditable) {
                return;
            }
            
            if (e.key === 'S' || e.key === 's') {
                e.preventDefault();
                e.stopPropagation();
                centerMapAtCentre();
            }
        };
        
        // Add keyboard listener to document
        document.addEventListener('keydown', window.simulationCenterKeyHandler);
    }
}

// Calculate distance in nautical miles between two geographic points using Haversine formula
function calculateNauticalMiles(lat1, lon1, lat2, lon2) {
    if (!isFinite(lat1) || !isFinite(lon1) || !isFinite(lat2) || !isFinite(lon2)) {
        return 0;
    }
    
    // Convert degrees to radians
    const R = 3440.065; // Earth's radius in nautical miles
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLon = (lon2 - lon1) * Math.PI / 180;
    
    const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
              Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
              Math.sin(dLon / 2) * Math.sin(dLon / 2);
    
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    const distance = R * c;
    
    return isFinite(distance) ? distance : 0;
}

/** cos(refLat) for equirectangular X: lon × cos φ₀ so east–west and north–south NM match on screen near CENTRE. */
function getSimulationLonCosScale() {
    const wps = window.simulationData?.waypoints;
    if (!Array.isArray(wps) || wps.length === 0) return 1;
    const centre = wps.find((wp) => isCenterWaypointName(wp?.name));
    let refLat = null;
    if (centre && isFinite(centre.latitude)) refLat = centre.latitude;
    else {
        let sum = 0;
        let n = 0;
        for (let i = 0; i < wps.length; i++) {
            const wp = wps[i];
            if (wp && isFinite(wp.latitude)) {
                sum += wp.latitude;
                n++;
            }
        }
        if (n > 0) refLat = sum / n;
    }
    if (refLat == null || !isFinite(refLat)) return 1;
    const c = Math.cos((refLat * Math.PI) / 180);
    if (!isFinite(c) || Math.abs(c) < 1e-10) return 1;
    return c;
}

/** cos(refLat) for Edit Airspace map — equirectangular lon × cos φ₀ (same idea as simulation). */
function getSectorMapLonCosScale() {
    updateCentreWaypoint();
    if (centreWaypoint && isFinite(centreWaypoint.latitude)) {
        const c = Math.cos((centreWaypoint.latitude * Math.PI) / 180);
        if (isFinite(c) && Math.abs(c) >= 1e-10) return c;
        return 1;
    }
    if (!Array.isArray(waypoints) || waypoints.length === 0) return 1;
    let sum = 0;
    let n = 0;
    for (let i = 0; i < waypoints.length; i++) {
        const wp = waypoints[i];
        if (wp && isFinite(wp.latitude)) {
            sum += wp.latitude;
            n++;
        }
    }
    if (n === 0) return 1;
    const refLat = sum / n;
    const c = Math.cos((refLat * Math.PI) / 180);
    if (!isFinite(c) || Math.abs(c) < 1e-10) return 1;
    return c;
}

// Simulation canvas: screen (canvas) coords to lat/lon
function simulationScreenToLatLon(screenX, screenY) {
    if (!simulationCanvas || !window.simulationData) return null;
    const simWaypoints = window.simulationData.waypoints || [];
    const simCentreWaypoint = simWaypoints.find(wp => isCenterWaypointName(wp?.name));
    const simOriginX = simulationCanvas.width / 2;
    const simOriginY = simulationCanvas.height / 2;
    const effectiveOriginX = simOriginX + simulationPanX;
    const effectiveOriginY = simOriginY + simulationPanY;
    const lonScale = getSimulationLonCosScale();
    const relLon = (screenX - effectiveOriginX) / (simulationZoomLevel * lonScale);
    const relLat = -(screenY - effectiveOriginY) / simulationZoomLevel;
    let lat = relLat;
    let lon = relLon;
    if (simCentreWaypoint && isFinite(simCentreWaypoint.latitude) && isFinite(simCentreWaypoint.longitude)) {
        lat = relLat + simCentreWaypoint.latitude;
        lon = relLon + simCentreWaypoint.longitude;
    }
    return isFinite(lat) && isFinite(lon) ? { lat, lon } : null;
}

// Simulation canvas: lat/lon to screen (canvas) coords
function simulationLatLonToScreen(lat, lon) {
    if (!simulationCanvas || !window.simulationData || !isFinite(lat) || !isFinite(lon)) return null;
    const simWaypoints = window.simulationData.waypoints || [];
    const simCentreWaypoint = simWaypoints.find(wp => isCenterWaypointName(wp?.name));
    const simOriginX = simulationCanvas.width / 2;
    const simOriginY = simulationCanvas.height / 2;
    const effectiveOriginX = simOriginX + simulationPanX;
    const effectiveOriginY = simOriginY + simulationPanY;
    let rLon = lon;
    let rLat = lat;
    if (simCentreWaypoint && isFinite(simCentreWaypoint.latitude) && isFinite(simCentreWaypoint.longitude)) {
        rLon = lon - simCentreWaypoint.longitude;
        rLat = lat - simCentreWaypoint.latitude;
    }
    const lonScale = getSimulationLonCosScale();
    const x = effectiveOriginX + rLon * simulationZoomLevel * lonScale;
    const y = effectiveOriginY - rLat * simulationZoomLevel;
    return isFinite(x) && isFinite(y) ? { x, y } : null;
}

/**
 * Eight label directions: clockwise from screen-up (0°=up, 45°, …, 315°).
 * Exact unit vectors — avoids Math.sin/cos float error at 90°/270° breaking atan2 recovery.
 */
const SIM_LABEL_ANCHOR_K = Math.SQRT1_2;
const SIM_LABEL_ANCHOR_UX = [0, SIM_LABEL_ANCHOR_K, 1, SIM_LABEL_ANCHOR_K, 0, -SIM_LABEL_ANCHOR_K, -1, -SIM_LABEL_ANCHOR_K];
const SIM_LABEL_ANCHOR_UY = [-1, -SIM_LABEL_ANCHOR_K, 0, SIM_LABEL_ANCHOR_K, 1, SIM_LABEL_ANCHOR_K, 0, -SIM_LABEL_ANCHOR_K];

/** Smallest t in (0,1] where segment A→B meets the rectangle boundary (for A outside, B inside label). */
function segmentFirstBoundaryT(ax, ay, bx, by, rx, ry, rw, rh) {
    const dx = bx - ax;
    const dy = by - ay;
    if (dx * dx + dy * dy < 1e-12) return null;
    const x0 = rx;
    const x1 = rx + rw;
    const y0 = ry;
    const y1 = ry + rh;
    let tMin = Infinity;
    const tryVert = (xv) => {
        if (Math.abs(dx) < 1e-12) return;
        const t = (xv - ax) / dx;
        if (t < 1e-9 || t > 1) return;
        const y = ay + t * dy;
        if (y >= y0 - 1e-6 && y <= y1 + 1e-6) tMin = Math.min(tMin, t);
    };
    const tryHoriz = (yv) => {
        if (Math.abs(dy) < 1e-12) return;
        const t = (yv - ay) / dy;
        if (t < 1e-9 || t > 1) return;
        const x = ax + t * dx;
        if (x >= x0 - 1e-6 && x <= x1 + 1e-6) tMin = Math.min(tMin, t);
    };
    tryVert(x0);
    tryVert(x1);
    tryHoriz(y0);
    tryHoriz(y1);
    if (!isFinite(tMin) || tMin > 1) return null;
    return tMin;
}

function labelAnchorIndexFromOffset(dx, dy) {
    const L = Math.hypot(dx, dy);
    if (L < 1e-9) return 0;
    const ux = dx / L;
    const uy = dy / L;
    let best = 0;
    let bestD = Infinity;
    for (let i = 0; i < 8; i++) {
        const d =
            (ux - SIM_LABEL_ANCHOR_UX[i]) * (ux - SIM_LABEL_ANCHOR_UX[i]) +
            (uy - SIM_LABEL_ANCHOR_UY[i]) * (uy - SIM_LABEL_ANCHOR_UY[i]);
        if (d < bestD) {
            bestD = d;
            best = i;
        }
    }
    return best;
}

function advanceSimulationLabelAnchorClockwise(ac) {
    if (!ac) return;
    const dx0 = Number.isFinite(ac.labelOffsetX) ? ac.labelOffsetX : 28;
    const dy0 = Number.isFinite(ac.labelOffsetY) ? ac.labelOffsetY : -28;
    // Offsets are aircraft → label center (after migration). Hypot = leader length.
    const L = Math.max(Math.hypot(dx0, dy0), 1e-3);
    const curIdx = labelAnchorIndexFromOffset(dx0, dy0);
    const nextIdx = (curIdx + 1) % 8;
    ac.labelOffsetX = L * SIM_LABEL_ANCHOR_UX[nextIdx];
    ac.labelOffsetY = L * SIM_LABEL_ANCHOR_UY[nextIdx];
    ac.labelLeaderOffsetToCenter = true;
}

function cancelDctPathMode() {
    const id = simulationDctPathDrawingAircraftId;
    simulationDctPathDrawingAircraftId = null;
    simulationDctPathPoints = [];
    simulationDctPathMouse = null;
    simulationDctRouteLookup = null;
    simulationDctRouteLookupSegments = [];
    simulationDctRouteLookupHoveredSegmentIndex = null;
    try { hideDctRouteNamesPopup(); } catch (e) {}
    try {
        const ac = id ? (window.simulationData?.aircraft || []).find(a => a && a.id === id) : null;
        if (ac) markSimulationAircraftTtsInputEnd(ac, 'DCT');
    } catch (e) {}
}

// Apply user-defined DCT path: new trajectory = (current pos) + path points (WP01 for unnamed) then rejoin waypoint then rest of old trajectory
// Prepend current position as hidden points[0] so segment 0 is current -> first path waypoint (first waypoint is not skipped)
function applyDctPathToAircraft(ac, pathPoints, rejoinPointIdx) {
    if (!ac) return;
    const acSeq = getAircraftForAtmTrajectorySequence(ac);
    const oldPoints = Array.isArray(acSeq.points) ? acSeq.points : ac.points;
    if (!Array.isArray(oldPoints) || !Array.isArray(pathPoints) || !Number.isFinite(rejoinPointIdx) || rejoinPointIdx < 0 || rejoinPointIdx >= oldPoints.length) return;
    const radarSecRaw = simulationSettings?.radarUpdateSeconds ?? SIM_SETTINGS_DEFAULTS.radarUpdateSeconds;
    const radarSec = Math.max(1, parseInt(radarSecRaw, 10) || SIM_SETTINGS_DEFAULTS.radarUpdateSeconds);
    const simSec = getSimulationClockSeconds();
    const state = getAircraftPositionAtRadarUpdate(ac, simSec, radarSec);
    const curLat = (state && isFinite(state.lat)) ? state.lat : (isFinite(ac.headingNavLat) ? ac.headingNavLat : null);
    const curLon = (state && isFinite(state.lon)) ? state.lon : (isFinite(ac.headingNavLon) ? ac.headingNavLon : null);
    if (curLat == null || curLon == null) return;
    let randomCounter = 0;
    const pathPart = pathPoints.map(p => ({
        lat: Number(p.lat),
        lon: Number(p.lon),
        name: (p.name && String(p.name).trim()) ? String(p.name).trim().toUpperCase() : `WP${String(++randomCounter).padStart(2, '0')}`
    }));
    const rejoinWp = oldPoints[rejoinPointIdx];
    if (rejoinWp && isFinite(rejoinWp.lat) && isFinite(rejoinWp.lon)) {
        pathPart.push({ lat: rejoinWp.lat, lon: rejoinWp.lon, name: (rejoinWp.name || '').toString().trim().toUpperCase() || `WP${rejoinPointIdx}` });
    }
    for (let i = rejoinPointIdx + 1; i < oldPoints.length; i++) {
        const p = oldPoints[i];
        if (p && isFinite(p.lat) && isFinite(p.lon)) {
            pathPart.push({ lat: p.lat, lon: p.lon, name: (p.name || '').toString().trim().toUpperCase() || `WP${i}` });
        }
    }
    ac.points = [{ lat: curLat, lon: curLon, name: '' }, ...pathPart];
    ac._trackCache = null;
    ac.routeNavTravelCacheN = null;
    if (ac.routeNavTraveledNmByUpdateSec instanceof Map) ac.routeNavTraveledNmByUpdateSec.clear();
    ac.routeNavLastUpdateSimSec = null;
    ac.routeNavTraveledNm = 0;
    ac.routeProgressIdx = 0;
    ac.directToWpIdx = null;
    ac.directToWpName = null;
    ac.routeCompleted = false;
    try { pushSimulationDebugLog('CMD', ac, `DCT path applied: ${pathPoints.length} new points, rejoin at idx ${rejoinPointIdx}`); } catch (e) {}
    captureJoinerExePatchFromAircraft(ac);
}

// Apply path to aircraft (no rejoin): trajectory = current position + path points. Used when user picks Route-End waypoint.
function applyPathToAircraft(ac, pathPoints) {
    if (!ac || !Array.isArray(pathPoints)) return;
    const radarSecRaw = simulationSettings?.radarUpdateSeconds ?? SIM_SETTINGS_DEFAULTS.radarUpdateSeconds;
    const radarSec = Math.max(1, parseInt(radarSecRaw, 10) || SIM_SETTINGS_DEFAULTS.radarUpdateSeconds);
    const simSec = getSimulationClockSeconds();
    const state = getAircraftPositionAtRadarUpdate(ac, simSec, radarSec);
    const curLat = (state && isFinite(state.lat)) ? state.lat : (isFinite(ac.headingNavLat) ? ac.headingNavLat : null);
    const curLon = (state && isFinite(state.lon)) ? state.lon : (isFinite(ac.headingNavLon) ? ac.headingNavLon : null);
    if (curLat == null || curLon == null) return;
    let randomCounter = 0;
    const pathPart = pathPoints.map(p => ({
        lat: Number(p.lat),
        lon: Number(p.lon),
        name: (p.name && String(p.name).trim()) ? String(p.name).trim().toUpperCase() : `WP${String(++randomCounter).padStart(2, '0')}`
    }));
    ac.points = [{ lat: curLat, lon: curLon, name: '' }, ...pathPart];
    ac._trackCache = null;
    ac.routeNavTravelCacheN = null;
    if (ac.routeNavTraveledNmByUpdateSec instanceof Map) ac.routeNavTraveledNmByUpdateSec.clear();
    ac.routeNavLastUpdateSimSec = null;
    ac.routeNavTraveledNm = 0;
    ac.routeProgressIdx = 0;
    ac.directToWpIdx = null;
    ac.directToWpName = null;
    ac.routeCompleted = false;
    try { pushSimulationDebugLog('CMD', ac, `Path applied: ${pathPoints.length} points (user + route-end)`); } catch (e) {}
    captureJoinerExePatchFromAircraft(ac);
}

// Direction (bearing) from point 1 to point 2.
// Definition per sim UI: angle from vertical (north) measured clockwise, 0..359 with 0 displayed as 360.
function calculateBearingDegrees(lat1, lon1, lat2, lon2) {
    if (![lat1, lon1, lat2, lon2].every(isFinite)) return 0;
    const φ1 = lat1 * Math.PI / 180;
    const φ2 = lat2 * Math.PI / 180;
    const Δλ = (lon2 - lon1) * Math.PI / 180;

    const y = Math.sin(Δλ) * Math.cos(φ2);
    const x = Math.cos(φ1) * Math.sin(φ2) - Math.sin(φ1) * Math.cos(φ2) * Math.cos(Δλ);
    const θ = Math.atan2(y, x); // radians, -pi..pi
    const deg = (θ * 180 / Math.PI + 360) % 360; // 0..359.999
    return isFinite(deg) ? deg : 0;
}

// Destination point from (lat, lon) given bearing (degrees) and distance (nautical miles).
function destinationPointNm(lat, lon, bearingDeg, distanceNm) {
    if (!isFinite(lat) || !isFinite(lon) || !isFinite(bearingDeg) || !isFinite(distanceNm) || distanceNm <= 0) return null;
    const R = 3440.065; // Earth radius in NM
    const dRad = distanceNm / R;
    const φ1 = lat * Math.PI / 180;
    const λ1 = lon * Math.PI / 180;
    const brgRad = bearingDeg * Math.PI / 180;
    const φ2 = Math.asin(Math.sin(φ1) * Math.cos(dRad) + Math.cos(φ1) * Math.sin(dRad) * Math.cos(brgRad));
    const λ2 = λ1 + Math.atan2(Math.sin(brgRad) * Math.sin(dRad) * Math.cos(φ1), Math.cos(dRad) - Math.sin(φ1) * Math.sin(φ2));
    return { lat: φ2 * 180 / Math.PI, lon: λ2 * 180 / Math.PI };
}

function distancePointToSegmentNm(pLat, pLon, aLat, aLon, bLat, bLon, refLatDeg) {
    if (![pLat, pLon, aLat, aLon, bLat, bLon].every(isFinite)) return null;
    const refLat = (refLatDeg != null && isFinite(refLatDeg)) ? Number(refLatDeg) : Number(pLat);
    const P = latLonToLocalXY(pLat, pLon, refLat);
    const A = latLonToLocalXY(aLat, aLon, refLat);
    const B = latLonToLocalXY(bLat, bLon, refLat);
    const ABx = B.x - A.x;
    const ABy = B.y - A.y;
    const APx = P.x - A.x;
    const APy = P.y - A.y;
    const ab2 = ABx * ABx + ABy * ABy;
    if (!isFinite(ab2) || ab2 <= 1e-18) {
        const dDeg = Math.hypot(APx, APy);
        return isFinite(dDeg) ? dDeg * 60 : null;
    }
    let t = (APx * ABx + APy * ABy) / ab2;
    if (!isFinite(t)) t = 0;
    t = Math.max(0, Math.min(1, t));
    const Qx = A.x + ABx * t;
    const Qy = A.y + ABy * t;
    const dDeg = Math.hypot(P.x - Qx, P.y - Qy);
    return isFinite(dDeg) ? dDeg * 60 : null;
}

// Project a point from (lat,lon) given bearing (deg) and distance (nautical miles).
function projectLatLonByNm(lat, lon, bearingDeg, distNm) {
    if (![lat, lon, bearingDeg, distNm].every(isFinite)) return { lat, lon };
    const R = 3440.065; // Earth radius in NM
    const δ = distNm / R;
    const θ = (bearingDeg % 360) * Math.PI / 180;
    const φ1 = lat * Math.PI / 180;
    const λ1 = lon * Math.PI / 180;

    const sinφ1 = Math.sin(φ1);
    const cosφ1 = Math.cos(φ1);
    const sinδ = Math.sin(δ);
    const cosδ = Math.cos(δ);

    const sinφ2 = sinφ1 * cosδ + cosφ1 * sinδ * Math.cos(θ);
    const φ2 = Math.asin(Math.max(-1, Math.min(1, sinφ2)));
    const y = Math.sin(θ) * sinδ * cosφ1;
    const x = cosδ - sinφ1 * Math.sin(φ2);
    const λ2 = λ1 + Math.atan2(y, x);

    const outLat = φ2 * 180 / Math.PI;
    const outLon = ((λ2 * 180 / Math.PI + 540) % 360) - 180; // normalize -180..180
    return { lat: outLat, lon: outLon };
}

// STCA On Track: project one aircraft forward (position + altitude) for lookAheadSec in steps of radarSec.
// Returns array of { lat, lon, altFeet } for instance 0 (current), 1, 2, ... up to lookAheadSec.
// Uses current GS, current heading, current Mode-C. Altitude uses actual rate of climb/descent (rocFpm): each
// step adds vsFpm * (radarSec/60) feet, clamped to ALV (assignedFl) when set.
function computeStcaOnTrackProjection(ac, simSec, radarSec, lookAheadSec) {
    const state = getAircraftPositionAtRadarUpdate(ac, simSec, radarSec);
    if (!state || !isFinite(state.lat) || !isFinite(state.lon)) return [];
    const interval = Math.max(1, parseInt(radarSec, 10) || 1);
    const gs = (state.gs != null && isFinite(state.gs)) ? Number(state.gs) : (state.labelGs != null && isFinite(state.labelGs)) ? Number(state.labelGs) : null;
    if (!gs || gs <= 0) return [];
    let hdg = (ac.publishedHeadingDeg != null && isFinite(ac.publishedHeadingDeg)) ? heading0to359(Number(ac.publishedHeadingDeg))
        : (ac.currentHeadingDeg != null && isFinite(ac.currentHeadingDeg)) ? heading0to359(Number(ac.currentHeadingDeg)) : null;
    if (hdg == null && state.next && isFinite(state.next.lat) && isFinite(state.next.lon)) {
        hdg = heading0to359(calculateBearingDegrees(state.lat, state.lon, state.next.lat, state.next.lon));
    }
    if (hdg == null) hdg = 0;
    const altFeetNow = Number(ac.publishedModeCFeet ?? ac.modeCFeet);
    const altNow = isFinite(altFeetNow) ? altFeetNow : 0;
    const alvFl = parseInt(ac.assignedFl, 10);
    const targetFeet = (Number.isFinite(alvFl) && alvFl > 0) ? alvFl * 100 : null;
    // Use actual rate of climb/descent (fpm). Per radar interval: delta = vsFpm * (radarSec/60).
    const vsFpm = Number(ac.publishedRocFpm ?? ac.rocFpm);
    const vsFpmValid = isFinite(vsFpm) ? vsFpm : 0;
    const numSteps = Math.max(0, Math.floor(lookAheadSec / interval));
    const out = [];
    let prevAlt = altNow;
    for (let k = 0; k <= numSteps; k++) {
        const tSec = k * interval;
        const distNm = (gs * tSec) / 3600;
        const pos = k === 0 ? { lat: state.lat, lon: state.lon } : projectLatLonByNm(state.lat, state.lon, hdg, distNm);
        let alt = prevAlt;
        if (k > 0) {
            const dFeet = (vsFpmValid * interval) / 60;
            alt = prevAlt + dFeet;
            if (targetFeet != null && isFinite(targetFeet)) {
                if (dFeet >= 0 && alt >= targetFeet) alt = targetFeet;
                else if (dFeet < 0 && alt <= targetFeet) alt = targetFeet;
            }
            alt = Math.max(0, alt);
            prevAlt = alt;
        }
        out.push({ lat: pos.lat, lon: pos.lon, altFeet: alt });
    }
    return out;
}

const STCA_VERTICAL_SEP_FT = 1000;
const STCA_NEARBY_NM = 25;

// STCA On Track: compute set of aircraft ids in conflict and first-breach positions per pair.
// Returns { conflictIds: Set, firstBreachPairs: [{ idA, idB, posA: {lat,lon,altFeet}, posB }] }.
// Only compares pairs within 25 NM at that instance; conflict = horizontal < generalStcaNm AND vertical < 1000 ft.
function computeStcaConflictsOnTrack(aircraft, simSec, radarSec, lookAheadSec, generalStcaNm) {
    const conflictIds = new Set();
    const firstBreachByPair = new Map(); // key = "idA,idB" (sorted), value = { idA, idB, posA, posB }
    if (!aircraft || aircraft.length < 2 || !Number.isFinite(generalStcaNm) || generalStcaNm <= 0) {
        return { conflictIds, firstBreachPairs: [] };
    }
    const lookAhead = Math.max(1, parseInt(lookAheadSec, 10) || 120);
    const interval = Math.max(1, parseInt(radarSec, 10) || 1);
    const numSteps = Math.max(0, Math.floor(lookAhead / interval));
    const projections = [];
    for (let i = 0; i < aircraft.length; i++) {
        const ac = aircraft[i];
        if (!ac || !ac.id) continue;
        const proj = computeStcaOnTrackProjection(ac, simSec, radarSec, lookAhead);
        if (proj.length === 0) continue;
        projections.push({ id: ac.id, proj });
    }
    for (let k = 0; k <= numSteps; k++) {
        for (let i = 0; i < projections.length; i++) {
            const pi = projections[i];
            const posI = pi.proj[k];
            if (!posI || !isFinite(posI.lat) || !isFinite(posI.lon)) continue;
            for (let j = i + 1; j < projections.length; j++) {
                const pj = projections[j];
                const posJ = pj.proj[k];
                if (!posJ || !isFinite(posJ.lat) || !isFinite(posJ.lon)) continue;
                const distNm = calculateNauticalMiles(posI.lat, posI.lon, posJ.lat, posJ.lon);
                if (!isFinite(distNm) || distNm > STCA_NEARBY_NM) continue;
                if (distNm >= generalStcaNm) continue;
                const altI = Number(posI.altFeet);
                const altJ = Number(posJ.altFeet);
                const vertSepFt = Math.abs((isFinite(altI) ? altI : 0) - (isFinite(altJ) ? altJ : 0));
                if (vertSepFt >= STCA_VERTICAL_SEP_FT) continue;
                conflictIds.add(pi.id);
                conflictIds.add(pj.id);
                const pairKey = [pi.id, pj.id].sort().join(',');
                if (!firstBreachByPair.has(pairKey)) {
                    firstBreachByPair.set(pairKey, {
                        idA: pi.id,
                        idB: pj.id,
                        posA: { lat: posI.lat, lon: posI.lon, altFeet: posI.altFeet },
                        posB: { lat: posJ.lat, lon: posJ.lon, altFeet: posJ.altFeet }
                    });
                }
            }
        }
    }
    return { conflictIds, firstBreachPairs: Array.from(firstBreachByPair.values()) };
}

// Called from simulation clock tick after aircraft updates; keeps STCA in sync with displayed positions.
function updateStcaStateCache(simSec) {
    if (!window.simulationData || !Array.isArray(window.simulationData.aircraft)) return;
    const aircraft = window.simulationData.aircraft;
    const stcaType = (simulationSettings?.stcaType || SIM_SETTINGS_DEFAULTS.stcaType || 'on_track').toString().toLowerCase();
    const radarSecRaw = simulationSettings?.radarUpdateSeconds ?? SIM_SETTINGS_DEFAULTS.radarUpdateSeconds;
    const radarSec = Math.max(1, parseInt(radarSecRaw, 10) || SIM_SETTINGS_DEFAULTS.radarUpdateSeconds);
    if (stcaType !== 'on_track' || aircraft.length < 2) {
        stcaStateCache = { simSec, conflictIds: new Set(), firstBreachPairs: [] };
        return;
    }
    const lookAheadSec = Math.max(1, parseInt(simulationSettings?.stcaLookAheadSeconds, 10) || parseInt(SIM_SETTINGS_DEFAULTS.stcaLookAheadSeconds, 10) || 120);
    const generalStcaNm = Math.max(0, parseFloat(simulationSettings?.stcaGeneralNm, 10) ?? parseFloat(SIM_SETTINGS_DEFAULTS.stcaGeneralNm, 10) ?? 5);
    const result = computeStcaConflictsOnTrack(aircraft, simSec, radarSec, lookAheadSec, generalStcaNm);
    stcaStateCache = { simSec, conflictIds: result.conflictIds, firstBreachPairs: result.firstBreachPairs || [] };
}

function getSelectedRunwayEndsForAircraft(ac) {
    try {
        if (!ac || ac.destRunwayId == null || !ac.destRunwayEndName) return null;
        const destIcao = normalizeAirportIcao(ac.destination);
        const ap = destIcao ? getSimulationSectorAirports().find(a => normalizeAirportIcao(a?.icao) === destIcao) : null;
        const rwId = String(ac.destRunwayId);
        const rw = (ap && Array.isArray(ap.runways)) ? ap.runways.find(r => r && String(r.id) === rwId) : null;
        const endA = rw?.endA;
        const endB = rw?.endB;
        const selName = String(ac.destRunwayEndName || '').toUpperCase();
        const aName = String(endA?.name || '').toUpperCase();
        const bName = String(endB?.name || '').toUpperCase();
        const sel = (selName && selName === aName) ? endA : (selName && selName === bName) ? endB : null;
        const other = (sel === endA) ? endB : (sel === endB) ? endA : null;
        if (!sel || !other) return null;
        if (![sel.lat, sel.lon, other.lat, other.lon].every(isFinite)) return null;
        return { sel, other, ap, rw };
    } catch (e) {
        return null;
    }
}

function approachNameIsLocType(nameRaw) {
    const s = (nameRaw || '').toString().toUpperCase();
    return s.includes('ILS') || s.includes('LLZ') || s.includes('GPS');
}

function latLonToLocalXY(lat, lon, refLatDeg) {
    const φ0 = (Number(refLatDeg) || 0) * Math.PI / 180;
    const k = Math.cos(φ0) || 1;
    return { x: Number(lon) * k, y: Number(lat) };
}

function localXYToLatLon(x, y, refLatDeg) {
    const φ0 = (Number(refLatDeg) || 0) * Math.PI / 180;
    const k = Math.cos(φ0) || 1;
    return { lat: Number(y), lon: Number(x) / k };
}

function intersectRayWithSegment(p, r, q, s) {
    // Solve p + t r = q + u s, with t>=0 (ray), u in [0,1] (segment)
    const cross = (a, b) => a.x * b.y - a.y * b.x;
    const qp = { x: q.x - p.x, y: q.y - p.y };
    const rxs = cross(r, s);
    if (!isFinite(rxs) || Math.abs(rxs) < 1e-12) return null; // parallel
    const t = cross(qp, s) / rxs;
    const u = cross(qp, r) / rxs;
    if (!isFinite(t) || !isFinite(u)) return null;
    if (t < 0) return null;
    if (u < 0 || u > 1) return null;
    return { t, u, x: p.x + t * r.x, y: p.y + t * r.y };
}

function intersectRayWithLine(p, r, a, d) {
    // Solve p + t r = a + u d, with t>=0 (ray), u free (infinite line)
    const cross = (v1, v2) => v1.x * v2.y - v1.y * v2.x;
    const ap = { x: a.x - p.x, y: a.y - p.y };
    const rxd = cross(r, d);
    if (!isFinite(rxd) || Math.abs(rxd) < 1e-12) return null; // parallel
    const t = cross(ap, d) / rxd;
    const u = cross(ap, r) / rxd;
    if (!isFinite(t) || !isFinite(u)) return null;
    if (t < 0) return null;
    return { t, u, x: p.x + t * r.x, y: p.y + t * r.y };
}

function intersectSegmentWithLine(p, r, a, d) {
    // Solve p + t r = a + u d, with t in [0,1] (segment), u free (line)
    const cross = (v1, v2) => v1.x * v2.y - v1.y * v2.x;
    const ap = { x: a.x - p.x, y: a.y - p.y };
    const rxd = cross(r, d);
    if (!isFinite(rxd) || Math.abs(rxd) < 1e-12) return null;
    const t = cross(ap, d) / rxd;
    const u = cross(ap, r) / rxd;
    if (!isFinite(t) || !isFinite(u)) return null;
    if (t < 0 || t > 1) return null;
    return { t, u, x: p.x + t * r.x, y: p.y + t * r.y };
}

function intersectSegmentWithSegment(p, r, q, s) {
    // Solve p + t r = q + u s, with t,u in [0,1]
    const cross = (a, b) => a.x * b.y - a.y * b.x;
    const qp = { x: q.x - p.x, y: q.y - p.y };
    const rxs = cross(r, s);
    if (!isFinite(rxs) || Math.abs(rxs) < 1e-12) return null; // parallel
    const t = cross(qp, s) / rxs;
    const u = cross(qp, r) / rxs;
    if (!isFinite(t) || !isFinite(u)) return null;
    if (t < 0 || t > 1) return null;
    if (u < 0 || u > 1) return null;
    return { t, u, x: p.x + t * r.x, y: p.y + t * r.y };
}

function getSelectedRunwayForAircraftDestination(ac) {
    const destIcao = normalizeAirportIcao(ac?.destination);
    if (!destIcao) return null;
    const ap = getSimulationSectorAirports().find(a => normalizeAirportIcao(a?.icao) === destIcao);
    if (!ap) return null;
    const rwId = (ac?.destRunwayId != null) ? String(ac.destRunwayId) : null;
    const rw = (rwId && Array.isArray(ap.runways)) ? ap.runways.find(r => r && String(r.id) === rwId) : null;
    if (!rw) return null;
    const end = (ac?.destRunwayEnd || '').toString().toUpperCase(); // 'A'|'B'
    const thrSel = (end === 'B') ? rw.endB : rw.endA;
    const thrOpp = (end === 'B') ? rw.endA : rw.endB;
    if (!thrSel || !thrOpp) return null;
    if (![thrSel.lat, thrSel.lon, thrOpp.lat, thrOpp.lon].every(isFinite)) return null;
    return { airport: ap, runway: rw, thrSel, thrOpp, destIcao, end };
}

function computeExtendedCenterline50Nm(ac) {
    const rwSel = getSelectedRunwayForAircraftDestination(ac);
    if (!rwSel) return null;
    const { thrSel, thrOpp } = rwSel;
    // Inbound bearing towards selected runway end (from opposite threshold to selected threshold).
    const brgIn = heading0to359(calculateBearingDegrees(thrOpp.lat, thrOpp.lon, thrSel.lat, thrSel.lon));
    return {
        brgIn,
        runwayLat: thrSel.lat,
        runwayLon: thrSel.lon,
        thrSel: { lat: thrSel.lat, lon: thrSel.lon },
        thrOpp: { lat: thrOpp.lat, lon: thrOpp.lon }
    };
}

function getApproachWaypointsLatLon(approachObj) {
    const legs = Array.isArray(approachObj?.legs) ? approachObj.legs : [];
    const byName = new Map();
    (Array.isArray(window.simulationData?.waypoints) ? window.simulationData.waypoints : []).forEach(wp => {
        const nm = (wp?.name || '').toString().trim().toUpperCase();
        if (nm && isFinite(wp.latitude) && isFinite(wp.longitude)) {
            byName.set(nm, { lat: wp.latitude, lon: wp.longitude, name: nm });
        }
    });
    const pts = [];
    legs.forEach(l => {
        const nm = (l?.wp || '').toString().trim().toUpperCase();
        const p = byName.get(nm);
        if (p) pts.push(p);
    });
    return pts;
}


function roundHeadingToIncrement(deg, inc) {
    const d = Number(deg);
    const step = parseInt(inc, 10);
    if (!isFinite(d)) return 0;
    if (!(step === 5 || step === 10)) return heading0to359(d);
    const r = Math.round(d / step) * step;
    return heading0to359(r);
}

function heading0to359(deg) {
    const d = Math.round(deg);
    return ((d % 360) + 360) % 360; // 0..359
}

function formatHeadingFrom0to359(h) {
    const hh = ((h % 360) + 360) % 360;
    if (hh === 0) return '360';
    return String(hh).padStart(3, '0');
}

// Draw simulation canvas
function drawSimulationCanvas() {
    if (!simulationCtx || !simulationCanvas || !window.simulationData) return;
    
    // Validate canvas dimensions
    if (simulationCanvas.width <= 0 || simulationCanvas.height <= 0) {
        return;
    }
    
    // Validate zoom and pan values
    if (!isFinite(simulationZoomLevel) || simulationZoomLevel <= 0) {
        simulationZoomLevel = 1.0;
    }
    if (!isFinite(simulationPanX)) simulationPanX = 0;
    if (!isFinite(simulationPanY)) simulationPanY = 0;
    
    try {
        // Clear canvas with configurable background
        simulationCtx.fillStyle = simulationStyle?.background?.color || '#ffffff';
        simulationCtx.fillRect(0, 0, simulationCanvas.width, simulationCanvas.height);
        
        const simData = window.simulationData;
        const simWaypoints = simData.waypoints || [];
        const simRoutes = simData.routes || [];
        let simBoundaries = simData.boundaries || [];
        if (simulationJoinedSessionId && simulationJoinBoundaryIdFilter) {
            simBoundaries = simBoundaries.filter(b => b && b.id === simulationJoinBoundaryIdFilter);
        }
        
        // Find CENTER/CENTRE waypoint
        const simCentreWaypoint = simWaypoints.find(wp => isCenterWaypointName(wp?.name));
        
        // Set origin to center of canvas
        const simOriginX = simulationCanvas.width / 2;
        const simOriginY = simulationCanvas.height / 2;
        
        // Apply pan offset
        const effectiveOriginX = simOriginX + simulationPanX;
        const effectiveOriginY = simOriginY + simulationPanY;
        
        // Validate effective origin
        if (!isFinite(effectiveOriginX) || !isFinite(effectiveOriginY)) {
            return;
        }

        const simLonScale = getSimulationLonCosScale();
        
        // Draw latitude/longitude lines (grid) if enabled (simulation-only)
        if (simulationMap.latLonLines.enabled) {
            const gridIntervalDegrees = 5 / 60;
            
            let refLon = 0;
            let refLat = 0;
            if (simCentreWaypoint && 
                typeof simCentreWaypoint.longitude === 'number' && 
                typeof simCentreWaypoint.latitude === 'number' &&
                isFinite(simCentreWaypoint.longitude) && 
                isFinite(simCentreWaypoint.latitude)) {
                refLon = simCentreWaypoint.longitude;
                refLat = simCentreWaypoint.latitude;
            }
            
            const topLeftRelLon = (0 - effectiveOriginX) / (simulationZoomLevel * simLonScale);
            const topLeftRelLat = -(0 - effectiveOriginY) / simulationZoomLevel;
            const bottomRightRelLon = (simulationCanvas.width - effectiveOriginX) / (simulationZoomLevel * simLonScale);
            const bottomRightRelLat = -(simulationCanvas.height - effectiveOriginY) / simulationZoomLevel;
            
            const lonMin = refLon + Math.min(topLeftRelLon, bottomRightRelLon);
            const lonMax = refLon + Math.max(topLeftRelLon, bottomRightRelLon);
            const latMin = refLat + Math.min(topLeftRelLat, bottomRightRelLat);
            const latMax = refLat + Math.max(topLeftRelLat, bottomRightRelLat);
            
            const startLon = Math.floor(lonMin / gridIntervalDegrees) * gridIntervalDegrees;
            const endLon = Math.ceil(lonMax / gridIntervalDegrees) * gridIntervalDegrees;
            const startLat = Math.floor(latMin / gridIntervalDegrees) * gridIntervalDegrees;
            const endLat = Math.ceil(latMax / gridIntervalDegrees) * gridIntervalDegrees;
            
            simulationCtx.strokeStyle = '#cccccc';
            simulationCtx.lineWidth = 1;
            
            // Vertical lines (longitude)
            for (let lon = startLon; lon <= endLon; lon += gridIntervalDegrees) {
                const relLon = lon - refLon;
                const x = effectiveOriginX + relLon * simulationZoomLevel * simLonScale;
                
                if (x >= -10 && x <= simulationCanvas.width + 10) {
                    simulationCtx.beginPath();
                    simulationCtx.moveTo(x, 0);
                    simulationCtx.lineTo(x, simulationCanvas.height);
                    simulationCtx.stroke();
                }
            }
            
            // Horizontal lines (latitude)
            for (let lat = startLat; lat <= endLat; lat += gridIntervalDegrees) {
                const relLat = lat - refLat;
                const y = effectiveOriginY - relLat * simulationZoomLevel;
                
                if (y >= -10 && y <= simulationCanvas.height + 10) {
                    simulationCtx.beginPath();
                    simulationCtx.moveTo(0, y);
                    simulationCtx.lineTo(simulationCanvas.width, y);
                    simulationCtx.stroke();
                }
            }
        }
        
        // Draw axes + labels if lat/lon lines enabled (simulation-only)
        if (simulationMap.latLonLines.enabled) {
            simulationCtx.strokeStyle = '#000000';
            simulationCtx.lineWidth = 2;
            
            // X axis (Longitude)
            simulationCtx.beginPath();
            simulationCtx.moveTo(0, effectiveOriginY);
            simulationCtx.lineTo(simulationCanvas.width, effectiveOriginY);
            simulationCtx.stroke();
            
            // Y axis (Latitude)
            simulationCtx.beginPath();
            simulationCtx.moveTo(effectiveOriginX, 0);
            simulationCtx.lineTo(effectiveOriginX, simulationCanvas.height);
            simulationCtx.stroke();
            
            // Draw axis labels
            simulationCtx.fillStyle = '#000000';
            simulationCtx.font = '14px Arial';
            simulationCtx.textAlign = 'center';
            simulationCtx.fillText('Longitude', simulationCanvas.width / 2, effectiveOriginY - 10);
            
            simulationCtx.save();
            simulationCtx.translate(effectiveOriginX - 30, simulationCanvas.height / 2);
            simulationCtx.rotate(-Math.PI / 2);
            simulationCtx.fillText('Latitude', 0, 0);
            simulationCtx.restore();
        }
        
        // Draw boundaries (style-controlled)
        if (!simulationMap.boundaries.enabled) {
            // skip
        } else {
        simulationCtx.strokeStyle = hexToRgba(simulationStyle.boundaries.color, simulationStyle.boundaries.alpha);
        simulationCtx.lineWidth = simulationStyle.boundaries.width;
        
        simBoundaries.forEach(boundary => {
            if (!boundary || !boundary.points || boundary.points.length < 2) return;
            
            const validPoints = boundary.points.filter(point => 
                point && 
                typeof point.latitude === 'number' && 
                typeof point.longitude === 'number' &&
                isFinite(point.latitude) && 
                isFinite(point.longitude)
            );
            
            if (validPoints.length < 2) return;
            
            simulationCtx.beginPath();
            let isFirstPoint = true;
            let hasValidPoints = false;
            
            validPoints.forEach(point => {
                let relLon = point.longitude;
                let relLat = point.latitude;
                
                if (simCentreWaypoint) {
                    relLon = point.longitude - simCentreWaypoint.longitude;
                    relLat = point.latitude - simCentreWaypoint.latitude;
                }
                
                const x = effectiveOriginX + relLon * simulationZoomLevel * simLonScale;
                const y = effectiveOriginY - relLat * simulationZoomLevel;
                
                if (isNaN(x) || isNaN(y) || !isFinite(x) || !isFinite(y)) return;
                
                if (isFirstPoint) {
                    simulationCtx.moveTo(x, y);
                    isFirstPoint = false;
                    hasValidPoints = true;
                } else {
                    simulationCtx.lineTo(x, y);
                }
            });
            
            // Close boundary
            if (hasValidPoints && validPoints.length >= 2) {
                const firstPointData = validPoints[0];
                let relLon = firstPointData.longitude;
                let relLat = firstPointData.latitude;
                
                if (simCentreWaypoint) {
                    relLon = firstPointData.longitude - simCentreWaypoint.longitude;
                    relLat = firstPointData.latitude - simCentreWaypoint.latitude;
                }
                
                const x = effectiveOriginX + relLon * simulationZoomLevel * simLonScale;
                const y = effectiveOriginY - relLat * simulationZoomLevel;
                
                if (isFinite(x) && isFinite(y)) {
                    simulationCtx.lineTo(x, y);
                }
                simulationCtx.stroke();
            }
        });
        }
        
        // Draw routes (style-controlled)
        if (simulationMap.routes.enabled) {
            simulationCtx.strokeStyle = hexToRgba(simulationStyle.routes.color, simulationStyle.routes.alpha);
            simulationCtx.lineWidth = simulationStyle.routes.width;
            
            const selectedKeys = simulationMap.routes.selectedKeys ? new Set(simulationMap.routes.selectedKeys) : null;
            
            simRoutes.forEach((route, idx) => {
            if (!route || !route.waypointIds || route.waypointIds.length < 2) return;
            if (selectedKeys && !selectedKeys.has(getRouteKey(route, idx))) return;
            
            const validWaypoints = [];
            for (const waypointId of route.waypointIds) {
                const waypoint = simWaypoints.find(w => w && w.id === waypointId);
                if (waypoint && typeof waypoint.latitude === 'number' && typeof waypoint.longitude === 'number') {
                    validWaypoints.push(waypoint);
                }
            }
            
            if (validWaypoints.length < 2) return;
            
            simulationCtx.beginPath();
            let firstPoint = true;
            
            validWaypoints.forEach(waypoint => {
                let relLon = waypoint.longitude;
                let relLat = waypoint.latitude;
                
                if (simCentreWaypoint) {
                    relLon = waypoint.longitude - simCentreWaypoint.longitude;
                    relLat = waypoint.latitude - simCentreWaypoint.latitude;
                }
                
                const x = effectiveOriginX + relLon * simulationZoomLevel * simLonScale;
                const y = effectiveOriginY - relLat * simulationZoomLevel;
                
                if (isNaN(x) || isNaN(y) || !isFinite(x) || !isFinite(y)) return;
                
                if (firstPoint) {
                    simulationCtx.moveTo(x, y);
                    firstPoint = false;
                } else {
                    simulationCtx.lineTo(x, y);
                }
            });
            
            if (!firstPoint) {
                simulationCtx.stroke();
            }
            });
        }
        
        // Draw waypoints (triangles) - draw before measurements so measurements appear on top
        simWaypoints.forEach(waypoint => {
            if (!waypoint || typeof waypoint.latitude !== 'number' || typeof waypoint.longitude !== 'number') return;
            if (isNaN(waypoint.latitude) || isNaN(waypoint.longitude) || 
                !isFinite(waypoint.latitude) || !isFinite(waypoint.longitude)) return;
            
            // Optionally hide the center waypoint marker/label (still used as reference)
            if (isCenterWaypointName(waypoint.name) && !simulationMap.centerWaypoint.enabled) {
                return;
            }

            // Calculate relative coordinates to CENTRE waypoint
            let relLon = waypoint.longitude;
            let relLat = waypoint.latitude;
            
            if (simCentreWaypoint) {
                relLon = waypoint.longitude - simCentreWaypoint.longitude;
                relLat = waypoint.latitude - simCentreWaypoint.latitude;
            }
            
            // Calculate screen coordinates
            // effectiveOriginX/Y is the canvas center + pan offset
            // For CENTRE waypoint (relLon=0, relLat=0), this should be at canvas center when panX=0, panY=0
            const x = effectiveOriginX + relLon * simulationZoomLevel * simLonScale;
            const y = effectiveOriginY - relLat * simulationZoomLevel; // Negative because Y axis is flipped
            
            if (isNaN(x) || isNaN(y) || !isFinite(x) || !isFinite(y)) return;
            
            // Draw triangle
            const wpColor = hexToRgba(simulationStyle.waypoints.color, simulationStyle.waypoints.alpha);
            if (simulationMap.waypointTriangles.enabled) {
                if (isCenterWaypointName(waypoint.name)) {
                    simulationCtx.fillStyle = wpColor;
                    simulationCtx.strokeStyle = wpColor;
                    simulationCtx.lineWidth = 3;
                } else {
                    simulationCtx.fillStyle = wpColor;
                    simulationCtx.strokeStyle = wpColor;
                    simulationCtx.lineWidth = 1;
                }
                
                const triSize = Math.max(2, simulationMap.waypointTriangles.size);
                simulationCtx.beginPath();
                simulationCtx.moveTo(x, y - triSize);
                simulationCtx.lineTo(x - Math.round(triSize * 0.75), y + Math.round(triSize * 0.75));
                simulationCtx.lineTo(x + Math.round(triSize * 0.75), y + Math.round(triSize * 0.75));
                simulationCtx.closePath();
                simulationCtx.fill();
                simulationCtx.stroke();
            }
            
            // Draw waypoint name
            if (waypoint.name && simulationMap.waypointNames.enabled) {
                simulationCtx.fillStyle = wpColor;
                const fontSize = Math.min(48, Math.max(6, simulationMap.waypointNames.size));
                simulationCtx.font = `${fontSize}px Arial`;
                simulationCtx.textAlign = 'center';
                simulationCtx.textBaseline = 'top';
                const nameYOffset = simulationMap.waypointTriangles.enabled ? (Math.max(2, simulationMap.waypointTriangles.size) + 2) : 6;
                simulationCtx.fillText(waypoint.name, x, y + nameYOffset);
            }
        });

        // Draw Airports (ARP) + Runways in magenta (simulation-only)
        try {
            const MAGENTA = '#ff00ff';
            const airports = getSimulationSectorAirports();
            const airportsSelected = (simulationMap.airports.selectedIcaos && Array.isArray(simulationMap.airports.selectedIcaos))
                ? new Set(simulationMap.airports.selectedIcaos.map(String))
                : null;
            const runwaysSelected = (simulationMap.runways.selectedKeys && Array.isArray(simulationMap.runways.selectedKeys))
                ? new Set(simulationMap.runways.selectedKeys.map(String))
                : null;

            // Use label size as a base for airport text sizing
            const labelFontSize = Math.min(24, Math.max(8, parseInt(simulationMap?.labelSize ?? SIM_MAP_DEFAULTS.labelSize, 10) || SIM_MAP_DEFAULTS.labelSize));

            simulationCtx.save();
            simulationCtx.strokeStyle = MAGENTA;
            simulationCtx.fillStyle = MAGENTA;
            simulationCtx.lineWidth = 2;
            simulationCtx.font = `bold ${Math.max(10, Math.min(18, labelFontSize))}px Arial`;
            simulationCtx.textAlign = 'left';
            simulationCtx.textBaseline = 'top';

            airports.forEach(ap => {
                const icao = normalizeAirportIcao(ap?.icao);

                // ARP
                if (simulationMap.airports.enabled) {
                    if (!airportsSelected || airportsSelected.has(icao)) {
                        const lat = Number(ap?.arpLat);
                        const lon = Number(ap?.arpLon);
                        if (isFinite(lat) && isFinite(lon)) {
                            let relLon = lon;
                            let relLat = lat;
                            if (simCentreWaypoint) {
                                relLon = lon - simCentreWaypoint.longitude;
                                relLat = lat - simCentreWaypoint.latitude;
                            }
                            const x = effectiveOriginX + relLon * simulationZoomLevel * simLonScale;
                            const y = effectiveOriginY - relLat * simulationZoomLevel;
                            if (isFinite(x) && isFinite(y)) {
                                const s = 6;
                                simulationCtx.fillRect(x - s / 2, y - s / 2, s, s);
                                if (icao) simulationCtx.fillText(icao, x + 8, y - 8);
                            }
                        }
                    }
                }

                // Runways
                if (simulationMap.runways.enabled) {
                    (Array.isArray(ap?.runways) ? ap.runways : []).forEach(rw => {
                        const key = getSimulationRunwayKey(icao, rw);
                        if (runwaysSelected && !runwaysSelected.has(key)) return;
                        const a = rw?.endA;
                        const b = rw?.endB;
                        const aLat = Number(a?.lat);
                        const aLon = Number(a?.lon);
                        const bLat = Number(b?.lat);
                        const bLon = Number(b?.lon);
                        if (![aLat, aLon, bLat, bLon].every(isFinite)) return;

                        let raLon = aLon, raLat = aLat, rbLon = bLon, rbLat = bLat;
                        if (simCentreWaypoint) {
                            raLon = aLon - simCentreWaypoint.longitude;
                            raLat = aLat - simCentreWaypoint.latitude;
                            rbLon = bLon - simCentreWaypoint.longitude;
                            rbLat = bLat - simCentreWaypoint.latitude;
                        }
                        const ax = effectiveOriginX + raLon * simulationZoomLevel * simLonScale;
                        const ay = effectiveOriginY - raLat * simulationZoomLevel;
                        const bx = effectiveOriginX + rbLon * simulationZoomLevel * simLonScale;
                        const by = effectiveOriginY - rbLat * simulationZoomLevel;
                        if (![ax, ay, bx, by].every(isFinite)) return;

                        simulationCtx.beginPath();
                        simulationCtx.moveTo(ax, ay);
                        simulationCtx.lineTo(bx, by);
                        simulationCtx.stroke();

                        const aName = normalizeRunwayDesignator(a?.name);
                        const bName = normalizeRunwayDesignator(b?.name);
                        if (aName) simulationCtx.fillText(aName, ax + 6, ay - 10);
                        if (bName) simulationCtx.fillText(bName, bx + 6, by - 10);
                    });
                }
            });

            simulationCtx.restore();
        } catch (e) {
            try { simulationCtx.restore(); } catch (e2) {}
        }

        // Draw aircraft (fixed-size circles) - position updates at radar interval
        const aircraft = simData.aircraft || [];
        const radarSecRaw = simulationSettings?.radarUpdateSeconds ?? SIM_SETTINGS_DEFAULTS.radarUpdateSeconds;
        const radarSec = Math.max(1, parseInt(radarSecRaw, 10) || SIM_SETTINGS_DEFAULTS.radarUpdateSeconds);
        const simSec = getSimulationClockSeconds();

        const aircraftTargetColor = simulationStyle?.aircraft?.targetColor || '#111827';
        const aircraftGreyColor = '#9CA3AF';
        const labelBaseColor = simulationStyle?.labels?.textColor || '#111827';
        simulationCtx.fillStyle = aircraftTargetColor;
        simulationCtx.strokeStyle = '#000000';
        simulationCtx.lineWidth = 1;
        const rPx = 6;
        const trailDots = Math.max(0, Math.min(7, parseInt(simulationSettings?.historyDots, 10) || 0));
        const trailRPx = 2.5;
        const spvEnabled = !!(simulationSettings?.spvEnabled);
        const spvMinutes = Math.max(0, parseInt(simulationSettings?.spvMinutes, 10) || 0);

        simulationAircraftLabelBounds = [];
        simulationAircraftScreenStates = [];
        simulationAircraftFreeTextIconBounds = [];
        simulationAircraftAlvTextBounds = [];
        simulationAircraftXlvTextBounds = [];
        simulationAircraftCallsignTextBounds = [];
        simulationAircraftSpeedTextBounds = [];
        simulationAircraftRwyTextBounds = [];
        simulationAircraftHdgDctTextBounds = [];
        simulationTrajectoryEstimateBounds = [];
        const labelItems = []; // collect then draw by z-order
        const hasFreeTextField = labelLayoutHasFreeText();

        // STCA On Track: use cache when it was computed for this simSec (same tick as aircraft update), else compute
        let stcaConflictAircraftIds = new Set();
        let stcaFirstBreachPairs = [];
        const stcaType = (simulationSettings?.stcaType || SIM_SETTINGS_DEFAULTS.stcaType || 'on_track').toString().toLowerCase();
        const lookAheadSec = Math.max(1, parseInt(simulationSettings?.stcaLookAheadSeconds, 10) || parseInt(SIM_SETTINGS_DEFAULTS.stcaLookAheadSeconds, 10) || 120);
        if (stcaType === 'on_track' && aircraft.length >= 2) {
            if (stcaStateCache.simSec === simSec && stcaStateCache.conflictIds && stcaStateCache.firstBreachPairs) {
                stcaConflictAircraftIds = stcaStateCache.conflictIds;
                stcaFirstBreachPairs = stcaStateCache.firstBreachPairs;
            } else {
                const generalStcaNm = Math.max(0, parseFloat(simulationSettings?.stcaGeneralNm, 10) ?? parseFloat(SIM_SETTINGS_DEFAULTS.stcaGeneralNm, 10) ?? 5);
                const stcaResult = computeStcaConflictsOnTrack(aircraft, simSec, radarSec, lookAheadSec, generalStcaNm);
                stcaConflictAircraftIds = stcaResult.conflictIds;
                stcaFirstBreachPairs = stcaResult.firstBreachPairs || [];
                stcaStateCache = { simSec, conflictIds: stcaConflictAircraftIds, firstBreachPairs: stcaFirstBreachPairs };
            }
        }
        // First-breach visualization (On Track): line between first breach positions + circles and FL at each end
        if (stcaType === 'on_track' && stcaFirstBreachPairs.length > 0) {
            const labelFontSize = Math.min(24, Math.max(8, parseInt(simulationMap?.labelSize ?? SIM_MAP_DEFAULTS.labelSize, 10) || SIM_MAP_DEFAULTS.labelSize));
            simulationCtx.strokeStyle = '#dc2626';
            simulationCtx.lineWidth = 2;
            simulationCtx.fillStyle = '#dc2626';
            simulationCtx.font = `bold ${labelFontSize}px Arial`;
            stcaFirstBreachPairs.forEach(pair => {
                const scA = simulationLatLonToScreen(pair.posA.lat, pair.posA.lon);
                const scB = simulationLatLonToScreen(pair.posB.lat, pair.posB.lon);
                if (![scA.x, scA.y, scB.x, scB.y].every(isFinite)) return;
                simulationCtx.beginPath();
                simulationCtx.moveTo(scA.x, scA.y);
                simulationCtx.lineTo(scB.x, scB.y);
                simulationCtx.stroke();
                const distNm = calculateNauticalMiles(pair.posA.lat, pair.posA.lon, pair.posB.lat, pair.posB.lon);
                const midX = (scA.x + scB.x) / 2;
                const midY = (scA.y + scB.y) / 2;
                if (isFinite(distNm)) {
                    const distTxt = Number(distNm).toFixed(1) + ' NM';
                    simulationCtx.textAlign = 'center';
                    simulationCtx.textBaseline = 'middle';
                    simulationCtx.fillText(distTxt, midX, midY);
                    simulationCtx.textAlign = 'start';
                    simulationCtx.textBaseline = 'alphabetic';
                }
                const drawCircleAndFl = (sc, altFeet) => {
                    simulationCtx.beginPath();
                    simulationCtx.arc(sc.x, sc.y, 5, 0, 2 * Math.PI);
                    simulationCtx.fill();
                    if (altFeet != null && isFinite(altFeet)) {
                        const modeCTxt = altFeet >= 10000 ? 'FL' + Math.round(altFeet / 100) : String(Math.round(altFeet));
                        simulationCtx.fillText(modeCTxt, sc.x + 6, sc.y + labelFontSize * 0.35);
                    }
                };
                drawCircleAndFl(scA, pair.posA.altFeet);
                drawCircleAndFl(scB, pair.posB.altFeet);
            });
            simulationCtx.strokeStyle = '#000000';
            simulationCtx.lineWidth = 1;
        }
        // Show STCA trigger: draw projected positions as small red circles + expected Mode-C when On Track and setting is On
        const showStcaTrigger = (simulationSettings?.stcaShowTrigger ?? SIM_SETTINGS_DEFAULTS.stcaShowTrigger ?? 'off').toString().toLowerCase();
        if (stcaType === 'on_track' && showStcaTrigger === 'on' && aircraft.length > 0) {
            simulationCtx.fillStyle = '#dc2626';
            simulationCtx.font = '10px Arial';
            aircraft.forEach(ac => {
                if (!ac) return;
                const proj = computeStcaOnTrackProjection(ac, simSec, radarSec, lookAheadSec);
                proj.forEach(p => {
                    if (!isFinite(p.lat) || !isFinite(p.lon)) return;
                    const sc = simulationLatLonToScreen(p.lat, p.lon);
                    if (!isFinite(sc.x) || !isFinite(sc.y)) return;
                    simulationCtx.beginPath();
                    simulationCtx.arc(sc.x, sc.y, 3, 0, 2 * Math.PI);
                    simulationCtx.fill();
                    // Expected Mode-C at this projected position (flight level or feet)
                    const altFeet = p.altFeet != null && isFinite(p.altFeet) ? Math.round(Number(p.altFeet)) : null;
                    if (altFeet != null) {
                        const modeCTxt = altFeet >= 10000 ? 'FL' + Math.round(altFeet / 100) : String(altFeet);
                        simulationCtx.fillText(modeCTxt, sc.x + 5, sc.y + 4);
                    }
                });
            });
        }

        const removeAircraftIds = new Set();
        aircraft.forEach(ac => {
            if (!ac) return;
            let state = getAircraftPositionAtRadarUpdate(ac, simSec, radarSec);
            if (!state || !isFinite(state.lat) || !isFinite(state.lon)) return;

            try { syncExeAlvModeSMismatchFlashForExe(ac, simSec, radarSec); } catch (eAlvClr) {}

            // If in heading-nav mode, advance and publish positions at radar updates (host/single/PP; other joiners follow host state only).
            try {
                if (!simulationJoinedSessionId && ac.navMode === 'heading') {
                    if (!(ac.headingNavStatesByUpdateSec instanceof Map)) ac.headingNavStatesByUpdateSec = new Map();

                    const desiredUpdateSec = state.lastUpdateSimSec;
                    if (desiredUpdateSec != null) {
                        // Ensure we have a base position.
                        if (ac.headingNavLastUpdateSimSec == null || !isFinite(ac.headingNavLat) || !isFinite(ac.headingNavLon)) {
                            ac.headingNavLastUpdateSimSec = desiredUpdateSec;
                            ac.headingNavLat = state.lat;
                            ac.headingNavLon = state.lon;
                            // Seed with a best-effort heading.
                            let hdgSeed = null;
                            try {
                                if (ac.publishedHeadingDeg != null && isFinite(ac.publishedHeadingDeg)) hdgSeed = heading0to359(Number(ac.publishedHeadingDeg));
                                else if (ac.currentHeadingDeg != null && isFinite(ac.currentHeadingDeg)) hdgSeed = heading0to359(Number(ac.currentHeadingDeg));
                                else if (Array.isArray(ac.points) && ac.points.length >= 2 && ac.points[0] && ac.points[1]) {
                                    hdgSeed = heading0to359(calculateBearingDegrees(ac.points[0].lat, ac.points[0].lon, ac.points[1].lat, ac.points[1].lon));
                                }
                            } catch (eH0) {}
                            if (hdgSeed == null || !isFinite(hdgSeed)) hdgSeed = 0;
                            ac.headingNavStatesByUpdateSec.set(desiredUpdateSec, { lat: state.lat, lon: state.lon, hdg: hdgSeed });
                        }

                        const baseSec = ac.headingNavLastUpdateSimSec;
                        if (isFinite(baseSec) && desiredUpdateSec > baseSec) {
                            // Step one or more radar intervals forward.
                            for (let tSec = baseSec + radarSec; tSec <= desiredUpdateSec; tSec += radarSec) {
                                const prev = ac.headingNavStatesByUpdateSec.get(tSec - radarSec) || { lat: ac.headingNavLat, lon: ac.headingNavLon, hdg: ac.publishedHeadingDeg };

                                const mcFeetNow = Number(ac.publishedModeCFeet ?? ac.modeCFeet);
                                const flNow = isFinite(mcFeetNow) ? Math.max(0, Math.min(500, Math.round(mcFeetNow / 100))) : null;
                                let gsStepKt = (ac.publishedLabelGsKt != null && isFinite(ac.publishedLabelGsKt))
                                    ? Number(ac.publishedLabelGsKt)
                                    : (ac.modeSTasKt != null && isFinite(ac.modeSTasKt))
                                        ? Number(ac.modeSTasKt)
                                        : (flNow != null ? (computeGroundSpeedKt(ac.aircraftType, flNow) || state.gs) : state.gs);

                                // Landing rollout:
                                // - When armed, snap to runway threshold on the NEXT radar update.
                                // - After snap: hide label/leaderline, continue on runway heading, slow down toward opposite end.
                                // - Remove aircraft after 4 radar updates (regardless of speed).
                                try {
                                    const roll = ac.landingRollout;
                                    if (roll && roll.active) {
                                        // Snap to runway on the first radar update after arming.
                                        if (roll.snapPending && roll.snapArmedUpdateSec != null && isFinite(roll.snapArmedUpdateSec) && tSec > Number(roll.snapArmedUpdateSec)) {
                                            roll.snapPending = false;
                                            roll.snapDoneAtUpdateSec = tSec;
                                            roll.updatesSinceSnap = 0;
                                            roll._lastCountedUpdateSec = null;

                                            if (isFinite(roll.startLat) && isFinite(roll.startLon)) {
                                                const snap = { lat: Number(roll.startLat), lon: Number(roll.startLon) };
                                                const hdgSnap = (roll.runwayHeadingDeg != null && isFinite(roll.runwayHeadingDeg)) ? heading0to359(Number(roll.runwayHeadingDeg)) : (isFinite(prev?.hdg) ? heading0to359(prev.hdg) : 0);
                                                ac.headingNavStatesByUpdateSec.set(tSec, { ...snap, hdg: hdgSnap });
                                                ac.headingNavLat = snap.lat;
                                                ac.headingNavLon = snap.lon;
                                                ac.headingNavLastUpdateSimSec = tSec;
                                            }

                                            // Hide label + leaderline from the runway point onward.
                                            ac.hideLabel = true;

                                            // Lock runway heading and cancel any turning.
                                            if (roll.runwayHeadingDeg != null && isFinite(roll.runwayHeadingDeg)) {
                                                const hh = heading0to359(Number(roll.runwayHeadingDeg));
                                                ac.currentHeadingDeg = hh;
                                                ac.publishedHeadingDeg = hh;
                                                ac.headingTurnTargetDeg = null;
                                                ac.headingTurnStartSimSec = null;
                                                ac.headingTurnRateDps = null;
                                            }
                                        }

                                        // After snap, count radar updates and remove after 4.
                                        if (roll.snapDoneAtUpdateSec != null && isFinite(roll.snapDoneAtUpdateSec) && tSec >= Number(roll.snapDoneAtUpdateSec)) {
                                            if (roll._lastCountedUpdateSec !== tSec) {
                                                roll._lastCountedUpdateSec = tSec;
                                                roll.updatesSinceSnap = (Number(roll.updatesSinceSnap) || 0) + 1;
                                            }
                                            if ((Number(roll.updatesSinceSnap) || 0) >= 4) {
                                                ac._removeAfterRollout = true;
                                            }
                                        }

                                        // Slowdown model toward opposite end (if defined).
                                        if (isFinite(roll.endLat) && isFinite(roll.endLon) && isFinite(roll.startSpeedKt) && isFinite(roll.totalNm) && roll.totalNm > 0) {
                                            const remNm = calculateNauticalMiles(prev.lat, prev.lon, Number(roll.endLat), Number(roll.endLon));
                                            const frac = (isFinite(remNm) ? Math.max(0, Math.min(1, remNm / Number(roll.totalNm))) : 0);
                                            gsStepKt = Math.max(0, Number(roll.startSpeedKt) * frac);
                                            roll.currentSpeedKt = gsStepKt;
                                            roll.remainingNm = remNm;
                                        }
                                    }
                                } catch (eR) {}

                                // During approach intercept ("to_temp"), the aircraft must *only* fly the held heading to INTC,
                                // regardless of any published/turning heading state.
                                const proc = ac.approachActive;
                                const holdHdg = (proc && proc.mode === 'to_temp' && (Number(proc.idx) || 0) === 0 && proc.holdHeadingDeg != null && isFinite(proc.holdHeadingDeg))
                                    ? heading0to359(Number(proc.holdHeadingDeg))
                                    : null;

                                // Heading integration for this radar interval:
                                // - We integrate turn rate (deg/sec) so aircraft follows an arc consistent with GS + turn rate.
                                // - Guidance target is recomputed at the start of the interval (sufficient for small intervals).
                                let hdgNow = (prev && prev.hdg != null && isFinite(prev.hdg))
                                    ? heading0to359(Number(prev.hdg))
                                    : (ac.publishedHeadingDeg != null && isFinite(ac.publishedHeadingDeg))
                                        ? heading0to359(Number(ac.publishedHeadingDeg))
                                        : (ac.currentHeadingDeg != null && isFinite(ac.currentHeadingDeg))
                                            ? heading0to359(Number(ac.currentHeadingDeg))
                                            : (ac.selectedHeadingDeg != null && isFinite(ac.selectedHeadingDeg) ? heading0to359(Number(ac.selectedHeadingDeg)) : 0);

                                // Determine guidance target heading.
                                let targetHdg = null;
                                try {
                                    const roll = ac.landingRollout;
                                    if (roll && roll.active && roll.runwayHeadingDeg != null && isFinite(roll.runwayHeadingDeg)) {
                                        targetHdg = heading0to359(Number(roll.runwayHeadingDeg));
                                    } else if (holdHdg != null && isFinite(holdHdg)) {
                                        targetHdg = heading0to359(Number(holdHdg));
                                    } else if (ac.selectedHeadingDeg != null && isFinite(ac.selectedHeadingDeg)) {
                                        targetHdg = heading0to359(Number(ac.selectedHeadingDeg));
                                    } else if ((ac.silentDirectToWpIdx != null || ac.directToWpIdx != null) && Array.isArray(ac.points)) {
                                        // DCT guidance (manual or silent fly-by DCT):
                                        // - aim at the DCT waypoint normally
                                        // - if a subsequent leg exists after the DCT waypoint, apply fly-by lead + aim to a look-ahead point on outbound leg
                                        const dctIdxRaw = (ac.silentDirectToWpIdx != null) ? ac.silentDirectToWpIdx : ac.directToWpIdx;
                                        const dctIdx = parseInt(dctIdxRaw, 10);
                                        const wp = Number.isFinite(dctIdx) ? ac.points[dctIdx] : null;
                                        const nextAfter = (Number.isFinite(dctIdx) ? ac.points[dctIdx + 1] : null);
                                        if (wp && isFinite(wp.lat) && isFinite(wp.lon) && isFinite(prev.lat) && isFinite(prev.lon)) {
                                            const brgToWp = heading0to359(calculateBearingDegrees(prev.lat, prev.lon, wp.lat, wp.lon));
                                            targetHdg = brgToWp;

                                            // Fly-by for DCT if the DCT waypoint is part of a longer trajectory.
                                            if (nextAfter && isFinite(nextAfter.lat) && isFinite(nextAfter.lon)) {
                                                const distToWpNm = calculateNauticalMiles(prev.lat, prev.lon, wp.lat, wp.lon);
                                                const outCourse = heading0to359(calculateBearingDegrees(wp.lat, wp.lon, nextAfter.lat, nextAfter.lon));
                                                const leadNm = computeFlyByLeadDistanceNm(ac, gsStepKt, brgToWp, outCourse);
                                                if (leadNm > 0 && isFinite(distToWpNm) && distToWpNm <= leadNm) {
                                                    const aim = projectLatLonByNm(wp.lat, wp.lon, outCourse, 40);
                                                    targetHdg = heading0to359(calculateBearingDegrees(prev.lat, prev.lon, aim.lat, aim.lon));
                                                }
                                            }
                                        }
                                    } else if (Array.isArray(ac.points) && ac.points.length >= 2 && !ac.routeCompleted) {
                                        // Auto route-follow (fly-by): guide to next WP, then aim at a look-ahead point on outbound leg within lead distance.
                                        const pts = ac.points;
                                        // If we're in the middle of a fly-by, let guidance behave as if we've already progressed past the turning waypoint.
                                        let idx = Math.max(0, Math.min(pts.length - 2, parseInt(ac.routeProgressIdx, 10) || 0));
                                        try {
                                            const turnIdx = parseInt(ac.silentDirectToTurnWpIdx, 10);
                                            const silentIdx = parseInt(ac.silentDirectToWpIdx, 10);
                                            if (Number.isFinite(turnIdx) && Number.isFinite(silentIdx) && silentIdx === turnIdx + 1) {
                                                idx = Math.max(idx, turnIdx);
                                            }
                                        } catch (eShift) {}
                                        const nextWp = pts[idx + 1];
                                        const nextAfter = pts[idx + 2];
                                        const prevWp = pts[idx];
                                        if (nextWp && prevWp && isFinite(prevWp.lat) && isFinite(prevWp.lon) && isFinite(nextWp.lat) && isFinite(nextWp.lon) && isFinite(prev.lat) && isFinite(prev.lon)) {
                                            const brgToNext = heading0to359(calculateBearingDegrees(prev.lat, prev.lon, nextWp.lat, nextWp.lon));
                                            targetHdg = brgToNext;
                                            if (nextAfter && isFinite(nextAfter.lat) && isFinite(nextAfter.lon)) {
                                                const distToNextNm = calculateNauticalMiles(prev.lat, prev.lon, nextWp.lat, nextWp.lon);
                                                const outCourse = heading0to359(calculateBearingDegrees(nextWp.lat, nextWp.lon, nextAfter.lat, nextAfter.lon));
                                                // Use the fixed inbound leg course (prevWp->nextWp) so lead distance matches the displayed geometry.
                                                const inCourse = heading0to359(calculateBearingDegrees(prevWp.lat, prevWp.lon, nextWp.lat, nextWp.lon));
                                                const leadNm = computeFlyByLeadDistanceNm(ac, gsStepKt, inCourse, outCourse);
                                                if (leadNm > 0 && isFinite(distToNextNm) && distToNextNm <= leadNm) {
                                                    // As soon as we start the fly-by, silently "Proceed direct" to the waypoint AFTER the turning waypoint.
                                                    // This should behave like the manual DCT action (updates routeProgressIdx, rebases nav),
                                                    // but without posting the waypoint in the label/TTS.
                                                    if (ac.silentDirectToWpIdx == null) {
                                                        issueSimulationDirectTo(ac, idx + 2, {
                                                            silent: true,
                                                            immediate: true,
                                                            preserveApproach: true,
                                                            preserveManualHeading: true,
                                                            silentTurnWpIdx: idx + 1
                                                        });
                                                    }
                                                    // If the outbound leg ends at the selected runway threshold, aim at the runway itself.
                                                    // This avoids a tiny parallel offset that can miss the rollout trigger at high GS.
                                                    let isNextRunway = false;
                                                    try {
                                                        const rwInfo = getSelectedRunwayEndsForAircraft(ac);
                                                        if (rwInfo && rwInfo.sel) {
                                                            const dNm = calculateNauticalMiles(Number(nextAfter.lat), Number(nextAfter.lon), Number(rwInfo.sel.lat), Number(rwInfo.sel.lon));
                                                            isNextRunway = isFinite(dNm) && dNm <= 0.05;
                                                        }
                                                    } catch (eRw2) {}
                                                    if (isNextRunway) {
                                                        targetHdg = heading0to359(calculateBearingDegrees(prev.lat, prev.lon, nextAfter.lat, nextAfter.lon));
                                                    } else {
                                                        const aim = projectLatLonByNm(nextWp.lat, nextWp.lon, outCourse, 40);
                                                        targetHdg = heading0to359(calculateBearingDegrees(prev.lat, prev.lon, aim.lat, aim.lon));
                                                    }
                                                }
                                            }
                                        }
                                    }
                                } catch (eT) {}

                                // Turn rate policy:
                                // - Manual user commands (HDG or manual DCT): keep the randomized banded rate already assigned.
                                // - Everything else (route waypoint turns, silent fly-by DCT, approach intercept): fixed (min band) rate.
                                const manualHdgActive = (ac.selectedHeadingDeg != null && isFinite(ac.selectedHeadingDeg));
                                const manualDctActive = (ac.directToWpIdx != null && isFinite(ac.directToWpIdx));
                                const silentDctActive = (ac.silentDirectToWpIdx != null && isFinite(ac.silentDirectToWpIdx));
                                const forceFixed = silentDctActive || !!(ac.approachActive && typeof ac.approachActive === 'object') || (holdHdg != null && isFinite(holdHdg));
                                const allowRandom = !forceFixed && (manualHdgActive || manualDctActive);

                                const rateDps = allowRandom
                                    ? ((ac.headingTurnRateDps != null && isFinite(ac.headingTurnRateDps) && Number(ac.headingTurnRateDps) > 0)
                                        ? Number(ac.headingTurnRateDps)
                                        : pickTurnRateDpsForAircraft(ac))
                                    : getMinTurnRateDpsForAircraft(ac);
                                const dtTotal = radarSec;
                                const subStepSec = 1; // 1-second substeps gives a smooth arc at normal radar intervals
                                const nSteps = Math.max(1, Math.round(dtTotal / subStepSec));
                                const dt = dtTotal / nSteps;

                                let latNow = Number(prev.lat);
                                let lonNow = Number(prev.lon);
                                for (let si = 0; si < nSteps; si++) {
                                    if (targetHdg != null && isFinite(targetHdg) && isFinite(rateDps) && rateDps > 0) {
                                        const cur = heading0to359(hdgNow);
                                        const d = signedHeadingDelta(cur, targetHdg);
                                        const step = rateDps * dt;
                                        if (Math.abs(d) <= step) hdgNow = targetHdg;
                                        else hdgNow = heading0to359(cur + Math.sign(d) * step);
                                    }
                                    const distNm = (isFinite(gsStepKt) && gsStepKt > 0) ? (gsStepKt * dt) / 3600 : 0;
                                    if (distNm > 0 && isFinite(latNow) && isFinite(lonNow) && isFinite(hdgNow)) {
                                        const nxt = projectLatLonByNm(latNow, lonNow, hdgNow, distNm);
                                        latNow = nxt.lat;
                                        lonNow = nxt.lon;
                                    }
                                }

                                const nxt = { lat: latNow, lon: lonNow, hdg: hdgNow };

                                if (isFinite(nxt.lat) && isFinite(nxt.lon)) {
                                    ac.headingNavStatesByUpdateSec.set(tSec, { lat: nxt.lat, lon: nxt.lon, hdg: (isFinite(nxt.hdg) ? heading0to359(nxt.hdg) : hdgNow) });
                                    ac.headingNavLat = nxt.lat;
                                    ac.headingNavLon = nxt.lon;
                                    ac.headingNavLastUpdateSimSec = tSec;
                                }
                            }
                        }

                        const published = ac.headingNavStatesByUpdateSec.get(desiredUpdateSec);
                        if (published && isFinite(published.lat) && isFinite(published.lon)) {
                            state = { ...state, lat: published.lat, lon: published.lon, next: null };
                            // Publish heading consistent with the movement integration.
                            if (published.hdg != null && isFinite(published.hdg)) {
                                const hh = heading0to359(Number(published.hdg));
                                ac.currentHeadingDeg = hh;
                                ac.publishedHeadingDeg = hh;
                            }
                        }
                    }
                }
            } catch (e) {}

            // Publish MODE-C + ROC only when the radar/position updates (same cadence as aircraft position)
            if (state.lastUpdateSimSec != null) {
                if (ac.lastPublishedRadarUpdateSimSec == null || ac.lastPublishedRadarUpdateSimSec !== state.lastUpdateSimSec) {
                    ac.lastPublishedRadarUpdateSimSec = state.lastUpdateSimSec;
                    ac.publishedModeCFeet = Number.isFinite(Number(ac.modeCFeet)) ? Number(ac.modeCFeet) : ac.publishedModeCFeet;
                    ac.publishedRocFpm = Number.isFinite(Number(ac.rocFpm)) ? Number(ac.rocFpm) : ac.publishedRocFpm;
                    // Publish heading only on radar updates (UI should change only then)
                    if (ac.currentHeadingDeg != null && isFinite(ac.currentHeadingDeg)) {
                        ac.publishedHeadingDeg = heading0to359(ac.currentHeadingDeg);
                    }
                    // Publish route progression index for trajectory display.
                    // - In route-nav, follow the planned track by traveledNm.
                    // - In heading-nav, advance only when physically passing/abeam the NEXT waypoint (position-based).
                    try {
                        const pts = ac.points || [];
                        const cache = ac._trackCache;
                        const cumNm = cache?.cumNm;
                        const legsNm = cache?.legsNm;
                        if (Array.isArray(pts) && pts.length >= 2 && Array.isArray(cumNm) && Array.isArray(legsNm)) {
                            if (ac.navMode === 'heading') {
                                let idx = Math.max(0, Math.min(pts.length - 2, parseInt(ac.routeProgressIdx, 10) || 0));
                                const PASS_RADIUS_NM = 1.5;
                                const ABEAM_MAX_NM = 15;
                                let guard = 0;
                                while (idx < pts.length - 1 && guard < 5) {
                                    const prev = pts[idx];
                                    const next = pts[idx + 1];
                                    if (!prev || !next || !isFinite(next.lat) || !isFinite(next.lon)) break;
                                    const dNext = calculateNauticalMiles(state.lat, state.lon, next.lat, next.lon);
                                    const directPass = isFinite(dNext) && dNext <= PASS_RADIUS_NM;

                                    let abeamPass = false;
                                    if (!directPass && isFinite(dNext) && dNext <= ABEAM_MAX_NM && prev && isFinite(prev.lat) && isFinite(prev.lon)) {
                                        // Planar dot-product test using the sim's lat/lon-as-cartesian convention.
                                        const dx = next.lon - prev.lon;
                                        const dy = next.lat - prev.lat;
                                        const ax = state.lon - next.lon;
                                        const ay = state.lat - next.lat;
                                        const dot = ax * dx + ay * dy;
                                        const legOk = (dx * dx + dy * dy) > 0;
                                        abeamPass = legOk && isFinite(dot) && dot > 0;
                                    }

                                    if (directPass || abeamPass) {
                                        idx += 1;
                                        guard += 1;
                                        continue;
                                    }
                                    break;
                                }
                                ac.routeProgressIdx = idx;

                                // If we have progressed past the final waypoint, mark route complete and stop guidance to the last point.
                                try {
                                    if (idx >= pts.length - 1) {
                                        ac.routeCompleted = true;
                                        // Clear any non-manual guidance that could cause orbiting back to the last point.
                                        ac.silentDirectToWpIdx = null;
                                        ac.silentDirectToTurnWpIdx = null;
                                        ac.directToWpIdx = null;
                                        ac.directToWpName = null;
                                        if (ac.selectedHeadingDeg == null || !isFinite(ac.selectedHeadingDeg)) {
                                            ac.headingTurnTargetDeg = null;
                                            ac.headingTurnStartSimSec = null;
                                            ac.headingTurnRateDps = null;
                                        }
                                    }
                                } catch (eDone) {}

                                // Clear silent fly-by DCT once we've progressed past the turning waypoint.
                                try {
                                    const turnIdx = parseInt(ac.silentDirectToTurnWpIdx, 10);
                                    if (Number.isFinite(turnIdx) && idx >= turnIdx) {
                                        ac.silentDirectToWpIdx = null;
                                        ac.silentDirectToTurnWpIdx = null;
                                    }
                                } catch (eS) {}

                                // If a DCT waypoint is active, clear it once we have physically passed/abeam that waypoint.
                                const dctIdx = parseInt(ac.directToWpIdx, 10);
                                if (Number.isFinite(dctIdx) && idx >= dctIdx) {
                                    ac.directToWpIdx = null;
                                    ac.directToWpName = null;
                                }
                            } else {
                                const tNm = Math.max(0, Number(state.traveledNm) || 0);
                                let segIdx = 0;
                                for (let i = 0; i < legsNm.length; i++) {
                                    const s0 = cumNm[i];
                                    const s1 = cumNm[i + 1];
                                    if (tNm >= s0 && tNm <= s1) { segIdx = i; break; }
                                }
                                ac.routeProgressIdx = segIdx;
                            }
                            try {
                                if (simulationSessionId && !simulationJoinedSessionId) {
                                    const cur = parseInt(ac.routeProgressIdx, 10) || 0;
                                    if (ac._hostLastAtmSyncedRouteProgressIdx !== cur) {
                                        ac._hostLastAtmSyncedRouteProgressIdx = cur;
                                        scheduleHostAtmTrajectorySyncToServer(ac);
                                    }
                                }
                            } catch (eAtm) {}
                        }
                    } catch (e) {}
                    // Publish Mode-S speed + label GS only on radar updates (UI should change only then)
                    if (ac.modeSTasKt != null && isFinite(ac.modeSTasKt)) {
                        ac.publishedModeSTasKt = Number(ac.modeSTasKt);
                    }
                    // Compute instantaneous GS for publishing (commanded vs default perf)
                    try {
                        const mcFeetNow = Number(ac.publishedModeCFeet ?? ac.modeCFeet);
                        const flNow = isFinite(mcFeetNow) ? Math.max(0, Math.min(500, Math.round(mcFeetNow / 100))) : null;
                        const hasSpeedCommand = !!(ac.speedSelectedType || ac.speedChangeStartSimSec != null);
                        const departureActive = !!ac.departureProfileActive;
                        if (hasSpeedCommand && ac.modeSTasKt != null && isFinite(ac.modeSTasKt)) {
                            ac.publishedLabelGsKt = Math.round(ac.modeSTasKt);
                        } else if (departureActive && ac.modeSTasKt != null && isFinite(ac.modeSTasKt)) {
                            ac.publishedLabelGsKt = Math.round(ac.modeSTasKt);
                        } else if (flNow != null) {
                            const gsLabel = computeGroundSpeedKt(ac.aircraftType, flNow);
                            if (gsLabel != null && isFinite(gsLabel)) ac.publishedLabelGsKt = Math.round(gsLabel);
                        }
                    } catch (e) {}

                    // Pending approach arming (wait-for-heading):
                    // If the user selected an approach while a heading command was still being flown,
                    // arm the approach only after the commanded heading is reached, and define INTC using that heading.
                    try {
                        const pend = ac.pendingApproachArm;
                        if (pend && pend.type === 'LOC_PROC' && !ac.approachActive) {
                            const cmd = (ac.selectedHeadingDeg != null && isFinite(ac.selectedHeadingDeg)) ? heading0to359(ac.selectedHeadingDeg) : null;
                            if (cmd == null) {
                                ac.pendingApproachArm = null;
                                pushSimulationDebugLog('ACT', ac, 'APP pending cleared: no commanded heading');
                            } else {
                                // Keep pending synced if heading command changes.
                                if (pend.waitForHeadingDeg != null && isFinite(pend.waitForHeadingDeg)) {
                                    const dd = smallestHeadingDeltaAbs(pend.waitForHeadingDeg, cmd);
                                    if (dd != null && isFinite(dd) && dd > 0.5) {
                                        pend.waitForHeadingDeg = cmd;
                                        pushSimulationDebugLog('ACT', ac, `APP pending: updated wait heading -> ${formatHeadingFrom0to359(cmd)}`);
                                    }
                                } else {
                                    pend.waitForHeadingDeg = cmd;
                                }

                                const curHdg = (ac.currentHeadingDeg != null && isFinite(ac.currentHeadingDeg))
                                    ? heading0to359(ac.currentHeadingDeg)
                                    : (ac.publishedHeadingDeg != null && isFinite(ac.publishedHeadingDeg))
                                        ? heading0to359(ac.publishedHeadingDeg)
                                        : null;
                                const delta = (curHdg != null) ? smallestHeadingDeltaAbs(curHdg, cmd) : null;
                                if (delta != null && isFinite(delta) && delta <= 0.5) {
                                    // Now arm using this commanded heading.
                                    const simSec = getSimulationClockSeconds();
                                    const radarSecRaw = simulationSettings?.radarUpdateSeconds ?? SIM_SETTINGS_DEFAULTS.radarUpdateSeconds;
                                    const radarSec = Math.max(1, parseInt(radarSecRaw, 10) || SIM_SETTINGS_DEFAULTS.radarUpdateSeconds);
                                    const stNow = getAircraftPositionAtRadarUpdate(ac, simSec, radarSec);
                                    const cl = computeExtendedCenterline50Nm(ac);
                                    if (stNow && cl) {
                                        const refLat = cl.runwayLat;
                                        const far = projectLatLonByNm(cl.thrSel.lat, cl.thrSel.lon, cl.brgIn, 50);
                                        const segStart = latLonToLocalXY(cl.thrOpp.lat, cl.thrOpp.lon, refLat);
                                        const segEnd = latLonToLocalXY(far.lat, far.lon, refLat);
                                        const segDir = { x: segEnd.x - segStart.x, y: segEnd.y - segStart.y };

                                        const p0 = latLonToLocalXY(stNow.lat, stNow.lon, refLat);
                                        const p1ll = projectLatLonByNm(stNow.lat, stNow.lon, cmd, 1);
                                        const p1 = latLonToLocalXY(p1ll.lat, p1ll.lon, refLat);
                                        const rayDir = { x: p1.x - p0.x, y: p1.y - p0.y };

                                        const hit = intersectRayWithSegment(p0, rayDir, segStart, segDir);
                                        if (hit) {
                                            const ll = localXYToLatLon(hit.x, hit.y, refLat);
                                            const distToRunwayNm = calculateNauticalMiles(ll.lat, ll.lon, cl.runwayLat, cl.runwayLon);
                                            pushSimulationDebugLog('ACT', ac, `APP pending arm: intersect at HDG ${formatHeadingFrom0to359(cmd)} distToRWY=${isFinite(distToRunwayNm) ? distToRunwayNm.toFixed(1) : 'NaN'}nm`);
                                            if (isFinite(distToRunwayNm) && distToRunwayNm <= 50) {
                                                const minNm = Number(simulationSettings?.minLocApproachDistNm ?? SIM_SETTINGS_DEFAULTS.minLocApproachDistNm);
                                                if (distToRunwayNm < minNm) {
                                                    // blocked
                                                    try {
                                                        queueSimulationAircraftTtsReply(ac, 'APP_UNABLE', 'Unable to start the approach, too close to the runway on that heading');
                                                    } catch (eT) {}
                                                    pushSimulationDebugLog('ACT', ac, `APP blocked (pending): INTC ${distToRunwayNm.toFixed(1)}nm < ${isFinite(minNm) ? minNm : 5}nm`);
                                                } else {
                                                    // Arm + rewrite trajectory.
                                                    const appObj = pend.appObj || null;
                                                    const appPts = getApproachWaypointsLatLon(appObj);
                                                    const keptPts = (Array.isArray(appPts) ? appPts : []).filter(p => {
                                                        if (!p || !isFinite(p.lat) || !isFinite(p.lon)) return false;
                                                        const dWp = calculateNauticalMiles(p.lat, p.lon, cl.runwayLat, cl.runwayLon);
                                                        return isFinite(dWp) && dWp < distToRunwayNm;
                                                    });
                                                    const rwName = (ac.destRunwayEndName || 'RWY').toString().trim().toUpperCase() || 'RWY';
                                                    const rwPt = { lat: cl.runwayLat, lon: cl.runwayLon, name: rwName };
                                                    const seq = [{ lat: ll.lat, lon: ll.lon, name: 'INTC' }, ...keptPts, rwPt];

                                                    ac.approachActive = {
                                                        type: 'LOC_PROC',
                                                        name: pend.approachName,
                                                        mode: 'to_temp',
                                                        points: seq,
                                                        idx: 0,
                                                        lastDistNm: null,
                                                        gpAngleDeg: (appObj?.gpAngleDeg != null && isFinite(appObj.gpAngleDeg)) ? Number(appObj.gpAngleDeg) : null,
                                                        airportElevationFt: (() => {
                                                            try {
                                                                const destIcao = normalizeAirportIcao(ac.destination);
                                                                const ap = destIcao ? getSimulationSectorAirports().find(a => normalizeAirportIcao(a?.icao) === destIcao) : null;
                                                                return (ap?.elevationFt != null && isFinite(ap.elevationFt)) ? Number(ap.elevationFt) : 0;
                                                            } catch (e) { return 0; }
                                                        })()
                                                    };
                                                    // Commit approach selection to label only when armed.
                                                    ac.selectedApproachId = pend.approachId || null;
                                                    ac.selectedApproachName = pend.approachName || null;

                                                    // Do NOT repeat "Cleared ..." here if it was already spoken when the approach was queued.
                                                    if (!pend.ttsClearedQueued) {
                                                        try {
                                                            const spokenApp = getSimulationSpokenApproachName(pend.approachName);
                                                            queueSimulationAircraftTtsReply(ac, 'APP', `Cleared ${spokenApp || pend.approachName}`);
                                                        } catch (eT2) {}
                                                    }

                                                    try {
                                                        pushSimulationDebugLog('ACT', ac, `APP armed (pending): INTC(${distToRunwayNm.toFixed(1)}nm) + ${keptPts.length}/${(Array.isArray(appPts) ? appPts.length : 0)} WPs kept + RWY (${rwName}); direct-to INTC`);
                                                    } catch (eL) {}

                                                    try {
                                                        const cur = { lat: stNow.lat, lon: stNow.lon, name: '' };
                                                        ac.points = [cur, ...seq.map(p => ({ lat: p.lat, lon: p.lon, name: (p.name || '').toString().trim().toUpperCase() }))];
                                                        ac.routeProgressIdx = 0;
                                                        ac._trackCache = null;
                                                        ac.routeNavTravelCacheN = null;
                                                        ac.routeNavTraveledNmByUpdateSec = null;
                                                        ac.routeNavLastUpdateSimSec = null;
                                                        ac.routeNavTraveledNm = 0;
                                                    } catch (eR) {}

                                                    // Proceed direct to INTC immediately (heading already established).
                                                    try {
                                                        ac.directToWpIdx = 1;
                                                        ac.directToWpName = 'INTC';
                                                        ac.headingTurnStartSimSec = simTimeSec;
                                                        if (ac.headingTurnRateDps == null || !isFinite(ac.headingTurnRateDps) || ac.headingTurnRateDps <= 0) {
                                                            ac.headingTurnRateDps = pickTurnRateDpsForAircraft(ac);
                                                        }
                                                        ac.headingTurnTargetDeg = null;
                                                        ac.navMode = 'heading';

                                                        // Re-base heading-nav from current published position.
                                                        const spawn = parseInt(ac.spawnTimeSec, 10) || 0;
                                                        const elapsedSinceSpawn = Math.max(0, simSec - spawn);
                                                        const elapsedAtLastUpdate = Math.floor(elapsedSinceSpawn / radarSec) * radarSec;
                                                        const lastUpdateSimSec = spawn + elapsedAtLastUpdate;
                                                        const baseUpdateSec = (stNow.lastUpdateSimSec != null) ? stNow.lastUpdateSimSec : lastUpdateSimSec;
                                                        ac.headingNavLat = stNow.lat;
                                                        ac.headingNavLon = stNow.lon;
                                                        ac.headingNavLastUpdateSimSec = baseUpdateSec;
                                                        if (!(ac.headingNavStatesByUpdateSec instanceof Map)) ac.headingNavStatesByUpdateSec = new Map();
                                                        for (const k of ac.headingNavStatesByUpdateSec.keys()) {
                                                            if (k > baseUpdateSec) ac.headingNavStatesByUpdateSec.delete(k);
                                                        }
                                                        ac.headingNavStatesByUpdateSec.set(baseUpdateSec, { lat: stNow.lat, lon: stNow.lon });
                                                    } catch (eHB) {}
                                                }
                                            } else {
                                                // Intercept exists geometrically, but outside acceptance criteria.
                                                try {
                                                    queueSimulationAircraftTtsReply(ac, 'APP_UNABLE', 'Unable to start the approach, that heading will not intercept');
                                                } catch (eT4) {}
                                                pushSimulationDebugLog('ACT', ac, `APP pending arm: intersection outside criteria (distToRWY=${isFinite(distToRunwayNm) ? distToRunwayNm.toFixed(1) : 'NaN'}nm)`);
                                            }
                                        } else {
                                            pushSimulationDebugLog('ACT', ac, `APP pending arm: no intersection at HDG ${formatHeadingFrom0to359(cmd)}`);
                                            try {
                                                queueSimulationAircraftTtsReply(ac, 'APP_UNABLE', 'Unable to start the approach, that heading will not intercept');
                                            } catch (eT3) {}
                                        }
                                    }
                                    // Either armed/blocked/no-intersect: clear pending.
                                    ac.pendingApproachArm = null;
                                }
                            }
                        }
                    } catch (e) {}

                    // Runway landing snap/rollout arming (runway-specific behavior):
                    // If the next/target point is the selected runway threshold and the aircraft is within 0.15 NM,
                    // arm a snap on the next radar update. Do not let waypoint logic handle runway behavior.
                    try {
                        if (!ac._removeAfterRollout && !(ac.landingRollout && ac.landingRollout.active)) {
                            const rwInfo = getSelectedRunwayEndsForAircraft(ac);
                            if (rwInfo) {
                                const sel = rwInfo.sel;
                                const other = rwInfo.other;
                                const selName = String(sel?.name || ac.destRunwayEndName || '').toUpperCase();

                                // Only arm rollout if the aircraft is actually navigating to the runway point (by coordinate),
                                // so we don't affect normal waypoint behavior.
                                let nextPt = null;
                                try {
                                    const pts = Array.isArray(ac.points) ? ac.points : [];
                                    const idx = Math.max(0, Math.min(pts.length - 2, parseInt(ac.routeProgressIdx, 10) || 0));
                                    nextPt = pts[idx + 1] || null;
                                } catch (eN) {}

                                const nextLooksLikeRunway =
                                    nextPt && isFinite(nextPt.lat) && isFinite(nextPt.lon) &&
                                    (calculateNauticalMiles(Number(nextPt.lat), Number(nextPt.lon), Number(sel.lat), Number(sel.lon)) <= 0.05);

                                if (nextLooksLikeRunway) {
                                    const dRw = calculateNauticalMiles(state.lat, state.lon, Number(sel.lat), Number(sel.lon));
                                    // High-GS safeguard: if the aircraft "skips over" the 0.15 NM trigger between sweeps,
                                    // arm rollout if the swept segment between the previous plot and this plot passes within 0.15 NM.
                                    let dSeg = null;
                                    try {
                                        const t0 = (state.lastUpdateSimSec != null && isFinite(state.lastUpdateSimSec)) ? Number(state.lastUpdateSimSec) - radarSec : null;
                                        const prevSt = (t0 != null && ac.headingNavStatesByUpdateSec instanceof Map) ? ac.headingNavStatesByUpdateSec.get(t0) : null;
                                        const aLat = (prevSt && isFinite(prevSt.lat)) ? Number(prevSt.lat) : Number(state.lat);
                                        const aLon = (prevSt && isFinite(prevSt.lon)) ? Number(prevSt.lon) : Number(state.lon);
                                        dSeg = distancePointToSegmentNm(Number(sel.lat), Number(sel.lon), aLat, aLon, Number(state.lat), Number(state.lon), Number(sel.lat));
                                    } catch (eS) {}

                                    const hit = (isFinite(dRw) && dRw <= 0.15) || (dSeg != null && isFinite(dSeg) && dSeg <= 0.15);
                                    if (hit) {
                                        const runwayHeadingDeg = heading0to359(calculateBearingDegrees(sel.lat, sel.lon, other.lat, other.lon));
                                        const totalNm = calculateNauticalMiles(sel.lat, sel.lon, other.lat, other.lon);
                                        const startSpeedKt = (state?.gs != null && isFinite(state.gs)) ? Number(state.gs) : (ac.modeSTasKt != null && isFinite(ac.modeSTasKt)) ? Number(ac.modeSTasKt) : 120;
                                        ac.landingRollout = {
                                            active: true,
                                            snapPending: true,
                                            snapArmedUpdateSec: state.lastUpdateSimSec,
                                            runwayHeadingDeg,
                                            startLat: sel.lat,
                                            startLon: sel.lon,
                                            endLat: other.lat,
                                            endLon: other.lon,
                                            totalNm: isFinite(totalNm) ? totalNm : 0,
                                            startSpeedKt: Math.max(0, startSpeedKt),
                                            startedAtSimSec: getSimulationClockSeconds()
                                        };
                                        // Ensure heading-nav stepping is active so snap/slowdown works.
                                        try {
                                            ac.navMode = 'heading';
                                            ac.headingNavLat = state.lat;
                                            ac.headingNavLon = state.lon;
                                            ac.headingNavLastUpdateSimSec = state.lastUpdateSimSec;
                                            if (!(ac.headingNavStatesByUpdateSec instanceof Map)) ac.headingNavStatesByUpdateSec = new Map();
                                            for (const k of ac.headingNavStatesByUpdateSec.keys()) {
                                                if (k > state.lastUpdateSimSec) ac.headingNavStatesByUpdateSec.delete(k);
                                            }
                                            ac.headingNavStatesByUpdateSec.set(state.lastUpdateSimSec, { lat: state.lat, lon: state.lon, hdg: (ac.publishedHeadingDeg != null && isFinite(ac.publishedHeadingDeg)) ? heading0to359(ac.publishedHeadingDeg) : 0 });
                                        } catch (eH) {}
                                        pushSimulationDebugLog('ACT', ac, `LAND snap armed: d=${dRw.toFixed(2)}nm to RWY ${selName}`);
                                    }
                                }
                            }
                        }
                    } catch (e) {}

                    // Approach procedure (ILS/LLZ/GPS) (heading case):
                    // - Fly current heading to the temporary intersection point.
                    // - Then follow approach waypoints (if any) and finally runway coordinates.
                    try {
                        const proc = ac.approachActive;
                        if (proc && proc.type === 'LOC_PROC' && Array.isArray(proc.points) && proc.points.length) {
                            const PASS_NM = 1.5;
                            const PASS_RUNWAY_NM = 0.15; // arm runway snap when within 0.15 NM
                            const simTimeSec = getEffectiveSimulationSimTimeMs() / 1000;

                            const curIdx = Math.max(0, parseInt(proc.idx, 10) || 0);
                            let didStartRunwayRollout = false;
                            const tgt = proc.points[curIdx];
                            if (tgt && isFinite(tgt.lat) && isFinite(tgt.lon)) {
                                const d = calculateNauticalMiles(state.lat, state.lon, tgt.lat, tgt.lon);
                                const last = (proc.lastDistNm != null && isFinite(proc.lastDistNm)) ? Number(proc.lastDistNm) : null;
                                proc.lastDistNm = (isFinite(d) ? d : null);
                                const isLastPoint = curIdx === (proc.points.length - 1);
                                let isRunwayLast = false;
                                if (isLastPoint) {
                                    // Detect runway by name OR by coordinate match to selected runway threshold.
                                    const nameMatch = (ac?.destRunwayEndName && String(ac.destRunwayEndName).toUpperCase() === String(tgt.name || '').toUpperCase());
                                    let coordMatch = false;
                                    try {
                                        const rwInfo = getSelectedRunwayEndsForAircraft(ac);
                                        if (rwInfo && rwInfo.sel) {
                                            const dNm = calculateNauticalMiles(Number(tgt.lat), Number(tgt.lon), Number(rwInfo.sel.lat), Number(rwInfo.sel.lon));
                                            coordMatch = isFinite(dNm) && dNm <= 0.05;
                                        }
                                    } catch (eC) {}
                                    isRunwayLast = !!(nameMatch || coordMatch);
                                }
                                const passNm = isRunwayLast ? PASS_RUNWAY_NM : PASS_NM;
                                const reached = isFinite(d) && d <= passNm;
                                const overshot = (!isRunwayLast) && (last != null) && isFinite(d) && d > last && last <= (PASS_NM + 1.0);

                                if (reached || overshot) {
                                    // Special case: last point is runway threshold -> start landing rollout instead of snapping/completing.
                                    if (isRunwayLast && reached) {
                                        try {
                                            const destIcao = normalizeAirportIcao(ac.destination);
                                            const ap = destIcao ? getSimulationSectorAirports().find(a => normalizeAirportIcao(a?.icao) === destIcao) : null;
                                            const rwId = (ac.destRunwayId != null) ? String(ac.destRunwayId) : null;
                                            const rw = (ap && rwId && Array.isArray(ap.runways)) ? ap.runways.find(r => r && String(r.id) === rwId) : null;
                                            const endA = rw?.endA;
                                            const endB = rw?.endB;
                                            const selName = String(ac.destRunwayEndName || tgt.name || '').toUpperCase();
                                            const aName = String(endA?.name || '').toUpperCase();
                                            const bName = String(endB?.name || '').toUpperCase();
                                            const sel = (selName && selName === aName) ? endA : (selName && selName === bName) ? endB : endA;
                                            const other = (sel === endA) ? endB : endA;
                                            if (sel && other && isFinite(sel.lat) && isFinite(sel.lon) && isFinite(other.lat) && isFinite(other.lon)) {
                                                const runwayHeadingDeg = heading0to359(calculateBearingDegrees(sel.lat, sel.lon, other.lat, other.lon));
                                                const totalNm = calculateNauticalMiles(sel.lat, sel.lon, other.lat, other.lon);
                                                const startSpeedKt = (state?.gs != null && isFinite(state.gs)) ? Number(state.gs) : (ac.modeSTasKt != null && isFinite(ac.modeSTasKt)) ? Number(ac.modeSTasKt) : 120;
                                                ac.landingRollout = {
                                                    active: true,
                                                    snapPending: true,
                                                    snapArmedUpdateSec: state.lastUpdateSimSec,
                                                    runwayHeadingDeg,
                                                    startLat: sel.lat,
                                                    startLon: sel.lon,
                                                    endLat: other.lat,
                                                    endLon: other.lon,
                                                    totalNm: isFinite(totalNm) ? totalNm : 0,
                                                    startSpeedKt: Math.max(0, startSpeedKt),
                                                    startedAtSimSec: getSimulationClockSeconds()
                                                };
                                                // Clear approach guidance now; the snap + label hide happens on the next radar update.
                                                ac.approachActive = null;
                                                ac.directToWpIdx = null;
                                                ac.directToWpName = null;
                                                ac.selectedHeadingDeg = null;
                                                pushSimulationDebugLog('ACT', ac, `LAND snap armed: within ${PASS_RUNWAY_NM}nm of RWY ${selName}. Next update snap + rollout to ${String(other?.name || '').toUpperCase()}`);
                                                didStartRunwayRollout = true;
                                            }
                                        } catch (eL) {}
                                    }
                                    if (!didStartRunwayRollout) {
                                        // Arrived at this procedure point -> advance
                                        proc.idx = curIdx + 1;
                                        proc.lastDistNm = null;
                                        try {
                                            const reason = reached ? 'REACHED' : 'OVERSHOT';
                                            pushSimulationDebugLog('ACT', ac, `APP point ${reason}: idx ${curIdx} (${String(tgt.name || '').toUpperCase() || 'PT'}) -> idx ${proc.idx}`);
                                        } catch (e0) {}

                                        // If we just reached the temp intercept point (idx 0), drop manual heading command
                                        if (curIdx === 0) {
                                            ac.selectedHeadingDeg = null;
                                            // Drop DCT-to-INTC now that we are established on the procedure.
                                            ac.directToWpIdx = null;
                                            ac.directToWpName = null;
                                            ac.headingTurnTargetDeg = null;
                                            ac.headingTurnStartSimSec = null;
                                            ac.headingTurnRateDps = null;
                                            ac.directToWpIdx = null;
                                            ac.directToWpName = null;
                                            // keep heading-nav mode so movement is heading-driven (radar-step)
                                            ac.navMode = 'heading';
                                            // Re-base heading-nav from current published position
                                            try {
                                                const baseLat = state.lat;
                                                const baseLon = state.lon;
                                                const baseUpdateSec = state.lastUpdateSimSec;
                                                ac.headingNavLat = baseLat;
                                                ac.headingNavLon = baseLon;
                                                ac.headingNavLastUpdateSimSec = baseUpdateSec;
                                                if (!(ac.headingNavStatesByUpdateSec instanceof Map)) ac.headingNavStatesByUpdateSec = new Map();
                                                for (const k of ac.headingNavStatesByUpdateSec.keys()) {
                                                    if (k > baseUpdateSec) ac.headingNavStatesByUpdateSec.delete(k);
                                                }
                                                ac.headingNavStatesByUpdateSec.set(baseUpdateSec, { lat: baseLat, lon: baseLon });
                                            } catch (e) {}
                                        }
                                    }
                                }
                            }

                            // If we started runway rollout this frame, skip the remainder of approach logic
                            // but continue drawing the aircraft symbol/history.
                            if (didStartRunwayRollout) {
                                // no-op
                            } else {
                            const nextIdx = Math.max(0, parseInt(proc.idx, 10) || 0);
                            if (nextIdx >= proc.points.length) {
                                // done
                                if (ac.landingRollout && ac.landingRollout.active) {
                                    // rollout in progress; do not switch nav modes here
                                    ac.approachActive = null;
                                    try { pushSimulationDebugLog('ACT', ac, 'APP completed (runway rollout)'); } catch (e1) {}
                                } else {
                                    ac.approachActive = null;
                                // After completing the procedure at the runway point, stop heading-nav guidance.
                                // Route-nav will keep the aircraft at the last point because traveled distance exceeds total track.
                                try {
                                    ac.directToWpIdx = null;
                                    ac.directToWpName = null;
                                    ac.selectedHeadingDeg = null;
                                    ac.headingTurnTargetDeg = null;
                                    ac.headingTurnStartSimSec = null;
                                    ac.headingTurnRateDps = null;
                                    ac.navMode = 'route';
                                    ac.routeProgressIdx = Math.max(0, (Array.isArray(ac.points) ? ac.points.length - 2 : 0));
                                } catch (e0) {}
                                try { pushSimulationDebugLog('ACT', ac, 'APP completed'); } catch (e1) {}
                                }
                            } else {
                                // While flying to the temporary intercept point (idx 0), proceed DIRECT-TO INTC
                                // (INTC is `ac.points[1]` after trajectory rewrite) and do not issue any other guidance.
                                if (nextIdx === 0 && proc.mode === 'to_temp') {
                                    try {
                                        ac.selectedHeadingDeg = null;
                                        ac.directToWpIdx = 1;
                                        ac.directToWpName = 'INTC';
                                        ac.navMode = 'heading';
                                        if (ac.headingTurnStartSimSec == null || !isFinite(ac.headingTurnStartSimSec)) {
                                            ac.headingTurnStartSimSec = simTimeSec; // immediate
                                        } else if (ac.headingTurnStartSimSec > simTimeSec) {
                                            ac.headingTurnStartSimSec = simTimeSec;
                                        }
                                        if (ac.headingTurnRateDps == null || !isFinite(ac.headingTurnRateDps) || ac.headingTurnRateDps <= 0) {
                                            ac.headingTurnRateDps = pickTurnRateDpsForAircraft(ac);
                                        }
                                        // headingTurnTargetDeg is computed continuously in updateSimulationAircraftHeadings()
                                    } catch (e) {}
                                    // Throttled state log while intercepting.
                                    try {
                                        const last = Number(ac._dbgLastApproachStateLogSec);
                                        if (!isFinite(last) || (getSimulationClockSeconds() - last) >= 1) {
                                            ac._dbgLastApproachStateLogSec = getSimulationClockSeconds();
                                            pushSimulationDebugLog('ACT', ac, `APP to_temp: nav=${ac.navMode} DCT=${ac.directToWpName || ''} turnTgt=${ac.headingTurnTargetDeg != null ? formatHeadingFrom0to359(heading0to359(ac.headingTurnTargetDeg)) : 'null'} curHdg=${ac.currentHeadingDeg != null ? formatHeadingFrom0to359(heading0to359(ac.currentHeadingDeg)) : 'null'} d=${isFinite(d) ? d.toFixed(2) : 'NaN'}nm`);
                                        }
                                    } catch (e2) {}
                                    // Intentionally skip procedure guidance while intercepting.
                                } else {
                                    if (proc.mode === 'to_temp' && nextIdx > 0) {
                                        // After intercept: switch to procedure guidance
                                        proc.mode = 'procedure';
                                        try { pushSimulationDebugLog('ACT', ac, 'APP phase -> procedure'); } catch (e3) {}
                                    }
                                    const next = proc.points[nextIdx];
                                    if (next && isFinite(next.lat) && isFinite(next.lon)) {
                                        const brg = heading0to359(calculateBearingDegrees(state.lat, state.lon, next.lat, next.lon));

                                        // Only retarget when we change target index, or if we're badly off-course.
                                        const curHdg = (ac.currentHeadingDeg != null && isFinite(ac.currentHeadingDeg)) ? heading0to359(ac.currentHeadingDeg)
                                            : (ac.publishedHeadingDeg != null && isFinite(ac.publishedHeadingDeg)) ? heading0to359(ac.publishedHeadingDeg)
                                                : null;
                                        const delta = (curHdg == null) ? 999 : (() => {
                                            let d = brg - curHdg;
                                            while (d > 180) d -= 360;
                                            while (d < -180) d += 360;
                                            return Math.abs(d);
                                        })();

                                        if (proc._lastGuidanceIdx !== nextIdx || (ac.headingTurnTargetDeg == null && delta >= 5)) {
                                            proc._lastGuidanceIdx = nextIdx;
                                            ac.navMode = 'heading';
                                            ac.headingTurnTargetDeg = brg;
                                            ac.headingTurnStartSimSec = simTimeSec; // immediate
                                            if (ac.headingTurnRateDps == null || !isFinite(ac.headingTurnRateDps) || ac.headingTurnRateDps <= 0) {
                                                ac.headingTurnRateDps = pickTurnRateDpsForAircraft(ac);
                                            }
                                        }
                                    }
                                }
                            }
                            } // end didStartRunwayRollout guard
                        }
                    } catch (e) {}
                }
            }

            // Remove aircraft that completed landing rollout (speed 0)
            if (ac._removeAfterRollout) {
                removeAircraftIds.add(ac.id);
            }

            // Host-only on joiners: do not derive label GS or Mode-S from local performance math between polls.
            if (!simulationJoinedSessionId) {
                try { applyAutoSpeedReadoutMode(ac); } catch (e) {}
                try {
                    const mcFeet = Number(ac.publishedModeCFeet ?? ac.modeCFeet);
                    const flNow = isFinite(mcFeet) ? Math.max(0, Math.min(500, Math.round(mcFeet / 100))) : null;
                    const hasSpeedCommand = !!(ac.speedSelectedType || ac.speedChangeStartSimSec != null);
                    const departureActive = !!ac.departureProfileActive;
                    if (hasSpeedCommand && ac.modeSTasKt != null && isFinite(ac.modeSTasKt)) {
                        state.labelGs = Math.round(ac.modeSTasKt);
                    } else if (departureActive && ac.modeSTasKt != null && isFinite(ac.modeSTasKt)) {
                        state.labelGs = Math.round(ac.modeSTasKt);
                    } else if (flNow != null) {
                        const gsLabel = computeGroundSpeedKt(ac.aircraftType, flNow);
                        if (gsLabel != null && isFinite(gsLabel)) {
                            state.labelGs = gsLabel;
                            ac.modeSTasKt = gsLabel;
                        }
                    }
                } catch (e) {}
            }
            if (ac.publishedLabelGsKt != null && isFinite(ac.publishedLabelGsKt)) {
                state.labelGs = Number(ac.publishedLabelGsKt);
            } else if (simulationJoinedSessionId && ac._displayGs != null && isFinite(ac._displayGs)) {
                state.labelGs = Math.round(Number(ac._displayGs));
            }

            // Probing Level (XLV) highlight/grey logic (active only while XLV picker is open/hovering)
            const probingMode = (simulationSettings?.probingLevelMode || SIM_SETTINGS_DEFAULTS.probingLevelMode || 'off').toString().toLowerCase();
            const probeHighlightColor = simulationSettings?.probingHighlightColor || SIM_SETTINGS_DEFAULTS.probingHighlightColor || aircraftTargetColor;
            const probeDimColor = simulationSettings?.probingDimColor || SIM_SETTINGS_DEFAULTS.probingDimColor || aircraftGreyColor;
            let probeActive = false;
            let isHighlighted = true;

            // Source aircraft is either the one that opened the XLV picker, or the one being middle-held on XLV
            const srcId = simulationXlvPickerAircraftId || (simulationXlvHoldProbeActive ? simulationXlvHoldProbeSourceId : null);
            // Probed level is either the hovered level in the XLV popup, or the held-aircraft's current XLV
            const probedFl = (simulationXlvPickerAircraftId && simulationXlvProbeActive && simulationXlvProbeHoveredFl != null)
                ? simulationXlvProbeHoveredFl
                : (simulationXlvHoldProbeActive ? simulationXlvHoldProbeFl : null);

            if ((probingMode === 'on' || probingMode === 'same_route' || probingMode === 'same_crossing_routes') && srcId && probedFl != null) {
                probeActive = true;
                const xlv = parseInt(ac.exitLevelFl ?? ac.rlv, 10);
                const matchLevel = Number.isFinite(xlv) && xlv === probedFl;

                if (probingMode === 'on') {
                    isHighlighted = matchLevel;
                } else if (probingMode === 'same_route') {
                    const src = (window.simulationData.aircraft || []).find(a => a && a.id === srcId);
                    const srcRoute = (src?.routeStr || '').toString();
                    const myRoute = (ac?.routeStr || '').toString();
                    isHighlighted = matchLevel && !!srcRoute && srcRoute === myRoute;
                } else if (probingMode === 'same_crossing_routes') {
                    const src = (window.simulationData.aircraft || []).find(a => a && a.id === srcId);
                    const srcWpSet = waypointNameSetFromAircraft(src);
                    const myWpSet = waypointNameSetFromAircraft(ac);
                    const hasCommon = srcWpSet.size > 0 && myWpSet.size > 0 && [...myWpSet].some(n => srcWpSet.has(n));
                    isHighlighted = matchLevel && hasCommon;
                }
            }

            // The aircraft we're actively editing/probing from always stays normal-colored
            const isSourceAircraft = (srcId && ac.id === srcId);
            let acColor = (isSourceAircraft || !probeActive) ? aircraftTargetColor : (isHighlighted ? probeHighlightColor : probeDimColor);
            let labelColor = (isSourceAircraft || !probeActive) ? labelBaseColor : (isHighlighted ? probeHighlightColor : probeDimColor);
            const baseModeSColor = simulationStyle?.modeS?.color || SIM_STYLE_DEFAULTS.modeS.color;
            let modeSColor = (isSourceAircraft || !probeActive) ? baseModeSColor : (isHighlighted ? probeHighlightColor : probeDimColor);
            let forceLabelColor = (!isSourceAircraft && probeActive && !isHighlighted);
            let flightStatusTintActive = false;
            let flightStatusTintPrimary = null;
            let flightStatusTintSecondary = null;
            if (!stcaConflictAircraftIds.has(ac.id)) {
                const uctx = getSimulationUserAtcSectorContext();
                if (uctx.mode === 'single') {
                    const fstTint = (key) => {
                        const fsc = simulationSettings?.flightStatusColors?.[key] || SIM_SETTINGS_DEFAULTS.flightStatusColors[key];
                        const dp = SIM_SETTINGS_DEFAULTS.flightStatusColors[key];
                        flightStatusTintActive = true;
                        flightStatusTintPrimary = (fsc && fsc.primary) ? fsc.primary : (dp?.primary || '#888888');
                        flightStatusTintSecondary = (fsc && fsc.secondary) ? fsc.secondary : (dp?.secondary || '#888888');
                        acColor = flightStatusTintSecondary;
                        labelColor = flightStatusTintSecondary;
                        modeSColor = flightStatusTintSecondary;
                        forceLabelColor = false;
                    };
                    const recvAsm = !!ac.transferReceiverAssumed;
                    if (recvAsm && ac.transferFromAtcSectorId && String(uctx.atcSectorId) === String(ac.transferFromAtcSectorId)) {
                        fstTint(aircraftIsInsideAtcSectorBoundaryById(ac, ac.transferFromAtcSectorId) ? 'COU' : 'UOU');
                    } else if (aircraftTransferInProgress(ac) && !recvAsm && ac.transferFromAtcSectorId && String(uctx.atcSectorId) === String(ac.transferFromAtcSectorId)) {
                        fstTint('TOU');
                    } else if (aircraftTransferInProgress(ac) && !recvAsm && ac.transferToSectorNameNorm && uctx.sectorNameNorm === ac.transferToSectorNameNorm) {
                        fstTint('TIN');
                    } else if (aircraftIsAsmActiveForCurrentUserContext(ac)) {
                        fstTint('ASM');
                    } else if (aircraftHasCinFlightStatus(ac)) {
                        fstTint('CIN');
                    } else {
                        fstTint(aircraftIsInsideAtcSectorBoundaryById(ac, uctx.atcSectorId) ? 'UIN' : 'UOU');
                    }
                }
            }
            if (stcaConflictAircraftIds.has(ac.id)) {
                acColor = '#dc2626';
                labelColor = '#dc2626';
                modeSColor = '#dc2626';
                forceLabelColor = true;
                flightStatusTintActive = false;
            }

            // Trail dots: host-sampled history on joiners; local route math on host/solo.
            if (trailDots > 0) {
                simulationCtx.fillStyle = hexToRgba(acColor, 0.35);
                for (let i = 1; i <= trailDots; i++) {
                    const tSec = simSec - i * radarSec;
                    if (tSec < (parseInt(ac.spawnTimeSec, 10) || 0)) continue;
                    const prev = simulationJoinedSessionId
                        ? getJoinerTrailDotAtOrBefore(ac, tSec)
                        : getAircraftPositionAtRadarUpdate(ac, tSec, radarSec);
                    if (!prev || !isFinite(prev.lat) || !isFinite(prev.lon)) continue;

                    let prLon = prev.lon;
                    let prLat = prev.lat;
                    if (simCentreWaypoint) {
                        prLon = prev.lon - simCentreWaypoint.longitude;
                        prLat = prev.lat - simCentreWaypoint.latitude;
                    }
                    const px = effectiveOriginX + prLon * simulationZoomLevel * simLonScale;
                    const py = effectiveOriginY - prLat * simulationZoomLevel;
                    if (!isFinite(px) || !isFinite(py)) continue;
                    simulationCtx.beginPath();
                    simulationCtx.arc(px, py, trailRPx, 0, Math.PI * 2);
                    simulationCtx.fill();
                }
                simulationCtx.fillStyle = acColor;
            }

            let relLon = state.lon;
            let relLat = state.lat;
            if (simCentreWaypoint) {
                relLon = state.lon - simCentreWaypoint.longitude;
                relLat = state.lat - simCentreWaypoint.latitude;
            }

            const x = effectiveOriginX + relLon * simulationZoomLevel * simLonScale;
            const y = effectiveOriginY - relLat * simulationZoomLevel;
            if (!isFinite(x) || !isFinite(y)) return;

            simulationAircraftScreenStates.push({
                aircraftId: ac.id,
                x,
                y,
                lat: state.lat,
                lon: state.lon,
                gs: (state?.labelGs != null && isFinite(state.labelGs)) ? state.labelGs : state.gs
            });

            // Speed vector (SPV): line showing distance traveled in N minutes
            if (spvEnabled && spvMinutes > 0) {
                const gsVec = (state?.labelGs != null && isFinite(state.labelGs)) ? Number(state.labelGs) : (isFinite(state.gs) ? Number(state.gs) : null);
                const extraNm = (gsVec != null && isFinite(gsVec)) ? (gsVec * spvMinutes) / 60 : null;

                // If we have a published heading (only changes on radar updates), draw SPV on that heading (so turns are visible only on sweeps).
                const hdgPub = (ac.publishedHeadingDeg != null && isFinite(ac.publishedHeadingDeg)) ? Number(ac.publishedHeadingDeg) : null;
                let target = null;
                if (hdgPub != null && extraNm != null) {
                    target = projectLatLonByNm(state.lat, state.lon, hdgPub, extraNm);
                } else if (extraNm != null && isFinite(state.traveledNm)) {
                    if (simulationJoinedSessionId && isJoinerAtmDisplayClient()) {
                        const acSeq = getAircraftForAtmTrajectorySequence(ac);
                        const dpts = acSeq && acSeq.points;
                        target = (Array.isArray(dpts) && dpts.length >= 2)
                            ? getAircraftPositionAlongTrackAtDistanceNmFromPoints(dpts, state.traveledNm + extraNm)
                            : getAircraftPositionAlongTrackAtDistanceNm(ac, state.traveledNm + extraNm);
                    } else {
                        target = getAircraftPositionAlongTrackAtDistanceNm(ac, state.traveledNm + extraNm);
                    }
                }

                if (target && isFinite(target.lat) && isFinite(target.lon)) {
                    let tvLon = target.lon;
                    let tvLat = target.lat;
                    if (simCentreWaypoint) {
                        tvLon = target.lon - simCentreWaypoint.longitude;
                        tvLat = target.lat - simCentreWaypoint.latitude;
                    }
                    const tx = effectiveOriginX + tvLon * simulationZoomLevel * simLonScale;
                    const ty = effectiveOriginY - tvLat * simulationZoomLevel;
                    if (isFinite(tx) && isFinite(ty)) {
                        simulationCtx.strokeStyle = hexToRgba(acColor, 0.85);
                        simulationCtx.lineWidth = 2;
                        simulationCtx.beginPath();
                        simulationCtx.moveTo(x, y);
                        simulationCtx.lineTo(tx, ty);
                        simulationCtx.stroke();
                        simulationCtx.strokeStyle = '#000000';
                        simulationCtx.lineWidth = 1;
                    }
                }
            }

            // Always draw aircraft symbol with fixed styles (avoid leaked canvas state)
            simulationCtx.fillStyle = acColor;
            simulationCtx.strokeStyle = '#000000';
            simulationCtx.lineWidth = 1;
            simulationCtx.beginPath();
            simulationCtx.arc(x, y, rPx, 0, Math.PI * 2);
            simulationCtx.fill();
            simulationCtx.stroke();

            if (simulationSelectedAircraftId != null && String(ac.id) === String(simulationSelectedAircraftId)) {
                const ringColor = simulationSettings?.selectedAircraftRingColor ?? SIM_SETTINGS_DEFAULTS.selectedAircraftRingColor;
                const thick = Math.max(1, Math.min(12, parseInt(simulationSettings?.selectedAircraftRingThicknessPx, 10) || SIM_SETTINGS_DEFAULTS.selectedAircraftRingThicknessPx));
                const gap = 2;
                const ringR = rPx + gap + thick / 2;
                simulationCtx.save();
                simulationCtx.beginPath();
                simulationCtx.arc(x, y, ringR, 0, Math.PI * 2);
                simulationCtx.strokeStyle = ringColor;
                simulationCtx.lineWidth = thick;
                simulationCtx.stroke();
                simulationCtx.restore();
            }

            // Trajectory + ETA estimates (toggled with middle-click on callsign)
            if (simulationTrajectoryAircraftIds && simulationTrajectoryOverlayHasAircraftId(ac.id)) {
                simulationCtx.save();
                const acForTrajDraw = getAircraftForAtmTrajectorySequence(ac);
                const pts = acForTrajDraw.points || [];

                // Local cache for this draw (ATM display route may differ from FMS ac.points; do not clobber ac._trackCache).
                let trajDrawCache = null;
                try {
                    const trajGeomSig = getAircraftPointsGeometrySignature(acForTrajDraw);
                    if (!ac._atmTrajDrawCache || ac._atmTrajDrawCache.geomSig !== trajGeomSig) {
                        const legsNm = [];
                        const cumNm = [0];
                        let sum = 0;
                        for (let i = 0; i < pts.length - 1; i++) {
                            const p0 = pts[i];
                            const p1 = pts[i + 1];
                            const d = calculateNauticalMiles(p0.lat, p0.lon, p1.lat, p1.lon);
                            const leg = (isFinite(d) && d > 0) ? d : 0;
                            legsNm.push(leg);
                            sum += leg;
                            cumNm.push(sum);
                        }
                        ac._atmTrajDrawCache = { n: pts.length, legsNm, cumNm, totalNm: sum, geomSig: trajGeomSig };
                    }
                    trajDrawCache = ac._atmTrajDrawCache;
                } catch (e) {}

                const cache = trajDrawCache;
                const cumNm = cache?.cumNm;
                const legsNm = cache?.legsNm;

                if (Array.isArray(pts) && pts.length >= 2 && Array.isArray(cumNm) && Array.isArray(legsNm)) {
                    const tNm = Math.max(0, Number(state.traveledNm) || 0);
                    // Determine current segment index:
                    // - Route-nav: time-based along planned track.
                    // - Heading-nav: position-based progression (only passes/abeam NEXT waypoint).
                    let segIdx = 0;
                    if (acForTrajDraw.navMode === 'heading') {
                        segIdx = Math.max(0, Math.min(pts.length - 2, parseInt(acForTrajDraw.routeProgressIdx, 10) || 0));
                    } else {
                        for (let i = 0; i < legsNm.length; i++) {
                            const s0 = cumNm[i];
                            const s1 = cumNm[i + 1];
                            if (tNm >= s0 && tNm <= s1) { segIdx = i; break; }
                        }
                    }

                    // Draw polyline from current position to remaining route points
                    const trajCol = (flightStatusTintActive && flightStatusTintSecondary)
                        ? flightStatusTintSecondary
                        : (simulationStyle?.trajectory?.color || SIM_STYLE_DEFAULTS.trajectory.color);
                    simulationCtx.strokeStyle = hexToRgba(trajCol, 0.75);
                    simulationCtx.lineWidth = 2;
                    const displayMode = (simulationSettings?.trajectoryDisplayMode || SIM_SETTINGS_DEFAULTS.trajectoryDisplayMode || 'point_to_point').toString().toLowerCase();

                    // Build list of points to draw, starting at current aircraft position.
                    const drawPts = [];
                    drawPts.push({ lat: state.lat, lon: state.lon, x, y });
                    for (let i = segIdx + 1; i < pts.length; i++) {
                        const p = pts[i];
                        if (!p || !isFinite(p.lat) || !isFinite(p.lon)) continue;
                        let rLon = p.lon;
                        let rLat = p.lat;
                        if (simCentreWaypoint) {
                            rLon = p.lon - simCentreWaypoint.longitude;
                            rLat = p.lat - simCentreWaypoint.latitude;
                        }
                        const px = effectiveOriginX + rLon * simulationZoomLevel * simLonScale;
                        const py = effectiveOriginY - rLat * simulationZoomLevel;
                        if (!isFinite(px) || !isFinite(py)) continue;
                        drawPts.push({ lat: p.lat, lon: p.lon, x: px, y: py });
                    }

                    simulationCtx.beginPath();
                    simulationCtx.moveTo(x, y);
                    if (drawPts.length >= 2 && displayMode === 'turn_radius') {
                        const gsKt = Number(state.gs);
                        const simWaypoints2 = window.simulationData?.waypoints || [];
                        const simCentreWaypoint2 = simWaypoints2.find(wp => isCenterWaypointName(wp?.name));
                        const refLatDeg = (simCentreWaypoint2 && isFinite(simCentreWaypoint2.latitude)) ? simCentreWaypoint2.latitude : Number(state.lat);

                        // Build a lat/lon list starting at current position then remaining waypoints.
                        const latLonList = [];
                        latLonList.push({ lat: Number(state.lat), lon: Number(state.lon) });
                        for (let i = segIdx + 1; i < pts.length; i++) {
                            const p = pts[i];
                            if (!p || !isFinite(p.lat) || !isFinite(p.lon)) continue;
                            latLonList.push({ lat: Number(p.lat), lon: Number(p.lon) });
                        }

                        const toCanvasXY = (lat, lon) => {
                            let rLon = lon;
                            let rLat = lat;
                            if (simCentreWaypoint) {
                                rLon = lon - simCentreWaypoint.longitude;
                                rLat = lat - simCentreWaypoint.latitude;
                            }
                            return {
                                x: effectiveOriginX + rLon * simulationZoomLevel * simLonScale,
                                y: effectiveOriginY - rLat * simulationZoomLevel
                            };
                        };

                        // Emit a path that uses true turn-radius geometry (tangents + arc) in lat/lon space.
                        let cur = latLonList[0];
                        const startXY = toCanvasXY(cur.lat, cur.lon);
                        simulationCtx.lineTo(startXY.x, startXY.y);

                        for (let i = 1; i < latLonList.length - 1; i++) {
                            const A = latLonList[i - 1];
                            const B = latLonList[i];
                            const C = latLonList[i + 1];
                            const arc = computeTurnArcPointsLocalXY(acForTrajDraw, gsKt, refLatDeg, A, B, C);
                            if (!arc) {
                                const bxy = toCanvasXY(B.lat, B.lon);
                                simulationCtx.lineTo(bxy.x, bxy.y);
                                cur = B;
                                continue;
                            }

                            // Line to inbound tangent
                            const t1ll = localXYToLatLon(arc.t1.x, arc.t1.y, refLatDeg);
                            const t1xy = toCanvasXY(t1ll.lat, t1ll.lon);
                            simulationCtx.lineTo(t1xy.x, t1xy.y);

                            // Arc samples (skip first point to avoid duplicate)
                            for (let k = 1; k < arc.arcPts.length; k++) {
                                const pll = localXYToLatLon(arc.arcPts[k].x, arc.arcPts[k].y, refLatDeg);
                                const pxy = toCanvasXY(pll.lat, pll.lon);
                                simulationCtx.lineTo(pxy.x, pxy.y);
                            }

                            // Continue from outbound tangent
                            const t2ll = localXYToLatLon(arc.t2.x, arc.t2.y, refLatDeg);
                            cur = { lat: t2ll.lat, lon: t2ll.lon };
                        }

                        // Line to final waypoint
                        const lastLL = latLonList[latLonList.length - 1];
                        const lastXY = toCanvasXY(lastLL.lat, lastLL.lon);
                        simulationCtx.lineTo(lastXY.x, lastXY.y);
                    } else {
                        for (let i = 1; i < drawPts.length; i++) {
                            const p = drawPts[i];
                            simulationCtx.lineTo(p.x, p.y);
                        }
                    }
                    simulationCtx.stroke();
                    simulationCtx.lineWidth = 1;

                    // ETA at each (named) waypoint from current position using constant current GS
                    const gs = Number(state.gs);
                    if (isFinite(gs) && gs > 0) {
                        const formatHHMM = (totalSeconds) => {
                            const s = Math.max(0, Math.floor(totalSeconds || 0)) % 86400;
                            const hh = String(Math.floor(s / 3600)).padStart(2, '0');
                            const mm = String(Math.floor((s % 3600) / 60)).padStart(2, '0');
                            return `${hh}:${mm}`;
                        };
                        const base = getSimulationClockSeconds();
                        simulationCtx.font = 'bold 12px Arial';
                        const trajCol = (flightStatusTintActive && flightStatusTintSecondary)
                            ? flightStatusTintSecondary
                            : (simulationStyle?.trajectory?.color || SIM_STYLE_DEFAULTS.trajectory.color);
                        simulationCtx.fillStyle = trajCol;
                        simulationCtx.textAlign = 'left';
                        simulationCtx.textBaseline = 'top';
                        const trajShowFl = ((simulationSettings?.trajectoryShowLabels || SIM_SETTINGS_DEFAULTS.trajectoryShowLabels) === 'estimates_and_fl');

                        // Remaining distance model:
                        // - Route-nav: remaining distance along planned track = cumNm[i] - tNm.
                        // - Heading-nav: remaining distance from CURRENT position to next waypoint + remaining legs beyond.
                        const dToNextNm = (acForTrajDraw.navMode === 'heading' && pts[segIdx + 1])
                            ? calculateNauticalMiles(state.lat, state.lon, pts[segIdx + 1].lat, pts[segIdx + 1].lon)
                            : null;
                        const baseAlongNm = (acForTrajDraw.navMode === 'heading') ? (cumNm[segIdx + 1] ?? null) : null;

                        for (let i = segIdx + 1; i < pts.length; i++) {
                            const p = pts[i];
                            const name = (p?.name || '').toString().trim();
                            if (!name) continue; // only show at named waypoints
                            const alongNm = cumNm[i];
                            if (!isFinite(alongNm)) continue;
                            let remainNm = alongNm - tNm;
                            if (acForTrajDraw.navMode === 'heading') {
                                if (!isFinite(dToNextNm) || dToNextNm < 0) continue;
                                const baseAl = Number(baseAlongNm);
                                if (!isFinite(baseAl)) continue;
                                // current->next + (next->i along route)
                                remainNm = dToNextNm + Math.max(0, alongNm - baseAl);
                            }
                            if (!isFinite(remainNm) || remainNm < 0) continue;
                            const etaSec = base + (remainNm / gs) * 3600;
                            const txt = formatHHMM(etaSec);
                            const dtSec = (remainNm / gs) * 3600;
                            const flFromWp = (p.fl != null && Number.isFinite(p.fl)) ? Math.round(p.fl) : null;
                            const flEst = flFromWp != null ? flFromWp : estimateFlAtTrajectoryEta(acForTrajDraw, dtSec);

                            let rLon = p.lon;
                            let rLat = p.lat;
                            if (simCentreWaypoint) {
                                rLon = p.lon - simCentreWaypoint.longitude;
                                rLat = p.lat - simCentreWaypoint.latitude;
                            }
                            const px = effectiveOriginX + rLon * simulationZoomLevel * simLonScale;
                            const py = effectiveOriginY - rLat * simulationZoomLevel;
                            if (!isFinite(px) || !isFinite(py)) continue;

                            const tx = px + 6;
                            const tyEta = py - 10;
                            if (trajShowFl) {
                                const flTxt = `FL${flEst}`;
                                const tyFl = py - 26;
                                simulationCtx.fillText(flTxt, tx, tyFl);
                                simulationCtx.fillText(txt, tx, tyEta);
                                const wFl = simulationCtx.measureText(flTxt).width;
                                const wEta = simulationCtx.measureText(txt).width;
                                const tw = Math.max(wFl, wEta);
                                simulationTrajectoryEstimateBounds.push({
                                    aircraftId: ac.id,
                                    x: tx,
                                    y: tyFl,
                                    w: tw,
                                    h: 30
                                });
                            } else {
                                simulationCtx.fillText(txt, tx, tyEta);
                                const wEta = simulationCtx.measureText(txt).width;
                                simulationTrajectoryEstimateBounds.push({
                                    aircraftId: ac.id,
                                    x: tx,
                                    y: tyEta,
                                    w: wEta,
                                    h: 14
                                });
                            }
                        }
                    }
                }
                simulationCtx.restore();
            }

            // Label with connecting line; label stays fixed offset from aircraft in screen pixels
            // Free text should only be visible while hovered/dragged (square indicates when it exists)
            if (ac.hideLabel) {
                return; // hide label + leaderline during landing rollout (but keep aircraft symbol + history visible)
            }
            const showFreeText = (simulationHoveredAircraftLabelId === ac.id) || (simulationIsDraggingAircraftLabel && simulationDraggingAircraftId === ac.id);
            const lines = getLabelLayoutLinesForAircraft(ac, state, { showFreeText });
            const segLines = getLabelLayoutSegmentsForAircraft(ac, state, { showFreeText });
            if (!lines.length) {
                // nothing to show, but still keep drag bounds empty
                return;
            }
            const labelFontSize = Math.min(24, Math.max(8, parseInt(simulationMap?.labelSize ?? SIM_MAP_DEFAULTS.labelSize, 10) || SIM_MAP_DEFAULTS.labelSize));
            const padX = 6, padY = 5, lineH = Math.round(labelFontSize + 2);
            simulationCtx.font = `bold ${labelFontSize}px Arial`;
            let w = Math.max(
                ...lines.map(t => simulationCtx.measureText(t || ' ').width)
            ) + padX * 2;
            // Reserve space for the clickable free-text square so it never touches the last token
            if (hasFreeTextField) w += 16;
            const h = padY * 2 + lineH * lines.length;

            // labelOffsetX/Y = vector aircraft → label center (screen px). Legacy: top-left offset until migrated once.
            let cxOff = Number.isFinite(ac.labelOffsetX) ? ac.labelOffsetX : 28;
            let cyOff = Number.isFinite(ac.labelOffsetY) ? ac.labelOffsetY : -28;
            if (!ac.labelLeaderOffsetToCenter) {
                cxOff += w / 2;
                cyOff += h / 2;
                ac.labelOffsetX = cxOff;
                ac.labelOffsetY = cyOff;
                ac.labelLeaderOffsetToCenter = true;
            }
            const labelMidX = x + cxOff;
            const labelMidY = y + cyOff;
            const lx = labelMidX - w / 2;
            const ly = labelMidY - h / 2;
            const alvFlNum = parseInt(ac.assignedFl ?? ac.alv, 10);
            labelItems.push({
                aircraftId: ac.id,
                lx, ly, w, h,
                labelMidX,
                labelMidY,
                acX: x, acY: y,
                lines,
                segLines,
                labelColor,
                modeSColor,
                forceLabelColor,
                flightStatusTintActive,
                flightStatusTintPrimary: flightStatusTintPrimary || '#C71585',
                flightStatusTintSecondary: flightStatusTintSecondary || '#FF00FF',
                alvModesMismatchFlash: alvModesMismatchFlashActive(ac),
                alvMismatchFl: Number.isFinite(alvFlNum) ? alvFlNum : null,
                fontSize: labelFontSize,
                padX, padY, lineH
            });
        });

        if (removeAircraftIds.size) {
            try {
                window.simulationData.aircraft = (window.simulationData.aircraft || []).filter(a => a && !removeAircraftIds.has(a.id));
            } catch (e) {}
            try {
                // Clean up runtime sets
                simulationTrajectoryAircraftIds = new Set(Array.from(simulationTrajectoryAircraftIds || []).filter((tid) => ![...removeAircraftIds].some((rid) => String(rid) === String(tid))));
            } catch (e) {}
            try {
                const sel = simulationSelectedAircraftId;
                if (sel != null && [...removeAircraftIds].some(rid => String(rid) === String(sel))) {
                    simulationSelectedAircraftId = null;
                    syncAdvancedLabelPanel();
                }
            } catch (e) {}
        }

        // Ensure z-order contains all active aircraft ids
        const activeIds = new Set(labelItems.map(it => it.aircraftId));
        simulationLabelZOrder = simulationLabelZOrder.filter(id => activeIds.has(id));
        labelItems.forEach(it => {
            if (!simulationLabelZOrder.includes(it.aircraftId)) simulationLabelZOrder.push(it.aircraftId);
        });

        const byId = new Map(labelItems.map(it => [it.aircraftId, it]));

        // Draw labels in z-order; background only for hovered or dragged label
        simulationLabelZOrder.forEach(id => {
            const it = byId.get(id);
            if (!it) return;
            const isDraggingThis = simulationIsDraggingAircraftLabel && simulationDraggingAircraftId === id;
            const isHoveredThis = simulationHoveredAircraftLabelId === id;
            const opaque = isHoveredThis || isDraggingThis;

            // Leader: aircraft → label center; only the segment outside the label box is drawn
            const lmx = it.labelMidX;
            const lmy = it.labelMidY;
            const leaderStroke = (it.flightStatusTintActive && it.flightStatusTintSecondary) ? it.flightStatusTintSecondary : (it.labelColor || (simulationStyle?.labels?.textColor || '#111827'));
            simulationCtx.strokeStyle = leaderStroke;
            simulationCtx.lineWidth = 1;
            const ax = it.acX;
            const ay = it.acY;
            const rx = it.lx;
            const ry = it.ly;
            const rw = it.w;
            const rh = it.h;
            const insideA = ax >= rx && ax <= rx + rw && ay >= ry && ay <= ry + rh;
            const insideB = lmx >= rx && lmx <= rx + rw && lmy >= ry && lmy <= ry + rh;
            simulationCtx.beginPath();
            let drewLeader = false;
            if (!insideA && insideB) {
                const tHit = segmentFirstBoundaryT(ax, ay, lmx, lmy, rx, ry, rw, rh);
                if (tHit != null && isFinite(tHit)) {
                    const ex = ax + tHit * (lmx - ax);
                    const ey = ay + tHit * (lmy - ay);
                    simulationCtx.moveTo(ax, ay);
                    simulationCtx.lineTo(ex, ey);
                    drewLeader = true;
                }
            } else if (!insideA && !insideB) {
                simulationCtx.moveTo(ax, ay);
                simulationCtx.lineTo(lmx, lmy);
                drewLeader = true;
            }
            if (drewLeader) simulationCtx.stroke();

            if (opaque) {
                simulationCtx.fillStyle = hexToRgba(simulationStyle?.labels?.backgroundColor || '#ffffff', 0.92);
                simulationCtx.strokeStyle = 'rgba(0,0,0,0.55)';
                simulationCtx.lineWidth = 1;
                simulationCtx.beginPath();
                simulationCtx.rect(it.lx, it.ly, it.w, it.h);
                simulationCtx.fill();
                simulationCtx.stroke();
            }

            // Text (draw by segments so ALV can be clicked)
            simulationCtx.textAlign = 'left';
            simulationCtx.textBaseline = 'top';
            let ty = it.ly + it.padY;
            const segLines = Array.isArray(it.segLines) ? it.segLines : [];
            for (let li = 0; li < it.lines.length; li++) {
                const fs = Math.min(24, Math.max(8, parseInt(it.fontSize, 10) || (simulationMap?.labelSize ?? SIM_MAP_DEFAULTS.labelSize) || 12));
                simulationCtx.font = (li === 0) ? `bold ${fs}px Arial` : `${fs}px Arial`;
                const segs = segLines[li];
                if (Array.isArray(segs) && segs.length) {
                    const spaceW = simulationCtx.measureText(' ').width || 4;
                    let cx = it.lx + it.padX;
                    segs.forEach((seg, si) => {
                        const txt = (seg?.text || '').toString();
                        if (!txt) return;
                        const segKind = (seg?.kind || '').toString();
                        let color = it.labelColor || (simulationStyle?.labels?.textColor || '#111827');
                        if (seg.field === 'ALV' && it.alvModesMismatchFlash) {
                            const flashOn = (Math.floor(performance.now() / 380) % 2) === 0;
                            color = flashOn ? '#dc2626' : '#991b1b';
                        } else if (it.flightStatusTintActive && it.flightStatusTintPrimary && it.flightStatusTintSecondary) {
                            color = (seg.field === 'CALLSIGN') ? it.flightStatusTintPrimary : it.flightStatusTintSecondary;
                        } else if (it.forceLabelColor) {
                            color = it.labelColor || color;
                        } else if (segKind === 'mode_s') {
                            color = it.modeSColor || (simulationStyle?.modeS?.color || SIM_STYLE_DEFAULTS.modeS.color);
                        } else if (segKind === 'selected_speed') {
                            color = seg?.color || '#F87171';
                        }
                        simulationCtx.fillStyle = color;
                        const w = simulationCtx.measureText(txt).width;
                        simulationCtx.fillText(txt, cx, ty);
                        if (seg.field === 'ALV') {
                            simulationAircraftAlvTextBounds.push({
                                aircraftId: id,
                                x: cx,
                                y: ty,
                                w,
                                h: it.lineH
                            });
                        }
                        if (seg.field === 'EXIT_LEVEL') {
                            simulationAircraftXlvTextBounds.push({
                                aircraftId: id,
                                x: cx,
                                y: ty,
                                w,
                                h: it.lineH
                            });
                        }
                        if (seg.field === 'CALLSIGN') {
                            simulationAircraftCallsignTextBounds.push({
                                aircraftId: id,
                                x: cx,
                                y: ty,
                                w,
                                h: it.lineH
                            });
                        }
                        if (seg.field === 'IAS' || seg.field === 'MACH') {
                            simulationAircraftSpeedTextBounds.push({
                                aircraftId: id,
                                x: cx,
                                y: ty,
                                w,
                                h: it.lineH
                            });
                        }
                        if (seg.field === 'RWY') {
                            simulationAircraftRwyTextBounds.push({
                                aircraftId: id,
                                x: cx,
                                y: ty,
                                w,
                                h: it.lineH
                            });
                        }
                        if (seg.field === 'HDG_DCT') {
                            simulationAircraftHdgDctTextBounds.push({
                                aircraftId: id,
                                x: cx,
                                y: ty,
                                w,
                                h: it.lineH
                            });
                        }
                        cx += w;
                        if (si < segs.length - 1) cx += spaceW;
                    });
                } else {
                    const rawLine = it.lines[li] || '';
                    let fillLine = it.labelColor || (simulationStyle?.labels?.textColor || '#111827');
                    if (it.alvModesMismatchFlash && it.alvMismatchFl != null) {
                        const trimmed = rawLine.trim();
                        if (/^\d{1,3}$/.test(trimmed) && parseInt(trimmed, 10) === it.alvMismatchFl) {
                            const flashOn = (Math.floor(performance.now() / 380) % 2) === 0;
                            fillLine = flashOn ? '#dc2626' : '#991b1b';
                        }
                    }
                    simulationCtx.fillStyle = fillLine;
                    simulationCtx.fillText(rawLine, it.lx + it.padX, ty);
                }
                ty += it.lineH;
            }

            const saved = (simulationAircraftFreeTextById?.[id] || '').toString().trim();
            // Free-text indicator square:
            // - If free text exists: show ALWAYS (yellow filled)
            // - If no free text: show ONLY while hovered/dragged (outline only)
            const showSquare = hasFreeTextField && it.lines.length && (saved || opaque);
            if (showSquare) {
                const textColor = it.labelColor || (simulationStyle?.labels?.textColor || '#111827');
                const lineIdx = Math.min(2, it.lines.length - 1);
                const fs = Math.min(24, Math.max(8, parseInt(it.fontSize, 10) || 12));
                const size = Math.min(16, Math.max(6, Math.round(fs * 0.7)));
                const lineText = (it.lines[lineIdx] || '').toString();
                // line 0 was bold; others are regular
                simulationCtx.font = (lineIdx === 0) ? `bold ${fs}px Arial` : `${fs}px Arial`;
                const tw = simulationCtx.measureText(lineText).width;
                const sw = simulationCtx.measureText(' ').width || 4; // ensure visible gap before square
                const gap = Math.max(3, Math.round(fs * 0.25));
                let sx = it.lx + it.padX + tw + sw + gap;
                const maxSx = it.lx + it.w - it.padX - size;
                if (sx > maxSx) sx = maxSx;
                const lift = Math.max(1, fs * 0.12);
                const sy = it.ly + it.padY + (lineIdx * it.lineH) + (it.lineH - size) / 2 - lift;

                simulationCtx.lineWidth = 1.5;
                simulationCtx.strokeStyle = saved ? '#FFEB3B' : textColor;
                if (saved) {
                    simulationCtx.fillStyle = '#FFEB3B'; // bright yellow
                    simulationCtx.fillRect(sx, sy, size, size);
                }
                simulationCtx.strokeRect(sx, sy, size, size);
                simulationCtx.lineWidth = 1;

                simulationAircraftFreeTextIconBounds.push({
                    aircraftId: id,
                    x: sx,
                    y: sy,
                    w: size,
                    h: size
                });
            }

            simulationAircraftLabelBounds.push({
                aircraftId: id,
                x: it.lx,
                y: it.ly,
                w: it.w,
                h: it.h,
                acX: it.acX,
                acY: it.acY
            });
        });
        
        // Draw measurements - draw after waypoints so they appear on top
        measurementTextBounds = []; // Reset bounds array

        const resolveEndpointLatLon = (ep) => {
            if (!ep || typeof ep !== 'object') return null;
            if (ep.type === 'coord') {
                if (!isFinite(ep.lat) || !isFinite(ep.lon)) return null;
                return { lat: ep.lat, lon: ep.lon };
            }
            if (ep.type === 'aircraft') {
                const id = ep.aircraftId;
                const a = simulationAircraftScreenStates.find(x => x && x.aircraftId === id);
                if (!a || !isFinite(a.lat) || !isFinite(a.lon)) return null;
                return { lat: a.lat, lon: a.lon };
            }
            return null;
        };

        measurements.forEach((measurement, index) => {
            if (!measurement || !measurement.start || !measurement.end) return;
            const measurementColor = measurement.color || MEASUREMENT_COLORS[index % MEASUREMENT_COLORS.length];

            const sLL = resolveEndpointLatLon(measurement.start);
            const eLL = resolveEndpointLatLon(measurement.end);
            if (!sLL || !eLL) return;

            const distance = calculateNauticalMiles(sLL.lat, sLL.lon, eLL.lat, eLL.lon);

            let startRelLon = sLL.lon;
            let startRelLat = sLL.lat;
            let endRelLon = eLL.lon;
            let endRelLat = eLL.lat;
            
            if (simCentreWaypoint) {
                startRelLon = sLL.lon - simCentreWaypoint.longitude;
                startRelLat = sLL.lat - simCentreWaypoint.latitude;
                endRelLon = eLL.lon - simCentreWaypoint.longitude;
                endRelLat = eLL.lat - simCentreWaypoint.latitude;
            }
            
            const startX = effectiveOriginX + startRelLon * simulationZoomLevel * simLonScale;
            const startY = effectiveOriginY - startRelLat * simulationZoomLevel;
            const endX = effectiveOriginX + endRelLon * simulationZoomLevel * simLonScale;
            const endY = effectiveOriginY - endRelLat * simulationZoomLevel;
            
            if (!isFinite(startX) || !isFinite(startY) || !isFinite(endX) || !isFinite(endY)) return;
            
            // Draw measurement line
            simulationCtx.strokeStyle = measurementColor;
            simulationCtx.lineWidth = 1;
            simulationCtx.beginPath();
            simulationCtx.moveTo(startX, startY);
            simulationCtx.lineTo(endX, endY);
            simulationCtx.stroke();
            
            // Draw distance text at end point
            if (distance !== undefined && isFinite(distance)) {
                simulationCtx.fillStyle = measurementColor;
                simulationCtx.font = 'bold 14px Arial';
                simulationCtx.textAlign = 'left';
                simulationCtx.textBaseline = 'top';
                const distanceText = `${distance.toFixed(1)}`;
                const bearing = heading0to359(calculateBearingDegrees(
                    sLL.lat, sLL.lon,
                    eLL.lat, eLL.lon
                ));
                const bearingBack = (bearing + 180) % 360;
                const directionText = `${formatHeadingFrom0to359(bearing)} ${formatHeadingFrom0to359(bearingBack)}`;

                // If measurement is exactly aircraft <-> coord, add minutes-to-go using that aircraft's GS
                let minutesText = null;
                try {
                    const sType = measurement.start?.type;
                    const eType = measurement.end?.type;
                    const isAircraftCoord = (sType === 'aircraft' && eType === 'coord') || (sType === 'coord' && eType === 'aircraft');
                    if (isAircraftCoord) {
                        const acId = (sType === 'aircraft') ? measurement.start.aircraftId : measurement.end.aircraftId;
                        const a = simulationAircraftScreenStates.find(x => x && x.aircraftId === acId);
                        const gs = Number(a?.gs);
                        if (isFinite(gs) && gs > 0 && isFinite(distance) && distance >= 0) {
                            const mins = (distance / gs) * 60;
                            minutesText = String(Math.max(0, Math.round(mins)));
                        }
                    }
                } catch (e) {}

                const distanceWidth = simulationCtx.measureText(distanceText).width;
                const directionWidth = simulationCtx.measureText(directionText).width;
                const minutesWidth = minutesText ? simulationCtx.measureText(minutesText).width : 0;
                const textWidth = Math.max(distanceWidth, directionWidth, minutesWidth);
                const lineHeight = 16;
                const blockHeight = lineHeight * (minutesText ? 3 : 2);
                
                const textX = endX + 5;
                const textY = endY - blockHeight / 2;
                const textRectWidth = textWidth + 8;
                const textRectHeight = blockHeight + 4;
                
                // Store text bounds for click detection
                measurementTextBounds.push({
                    index: index,
                    x: textX,
                    y: textY,
                    width: textRectWidth,
                    height: textRectHeight
                });
                
                // Draw text (no background rectangle)
                simulationCtx.fillStyle = measurementColor;
                simulationCtx.fillText(distanceText, textX + 4, textY + 2);
                simulationCtx.fillText(directionText, textX + 4, textY + 2 + lineHeight);
                if (minutesText) {
                    simulationCtx.fillText(minutesText, textX + 4, textY + 2 + lineHeight * 2);
                }
            }
        });
        
        // Draw active measurement (while measuring) - also on top
        if (isMeasuring && measureStartEndpoint && measureCurrentMousePos) {
            const sLL = resolveEndpointLatLon(measureStartEndpoint);
            if (!sLL) return;

            let startRelLon = sLL.lon;
            let startRelLat = sLL.lat;
            
            if (simCentreWaypoint) {
                startRelLon = sLL.lon - simCentreWaypoint.longitude;
                startRelLat = sLL.lat - simCentreWaypoint.latitude;
            }
            
            const startX = effectiveOriginX + startRelLon * simulationZoomLevel * simLonScale;
            const startY = effectiveOriginY - startRelLat * simulationZoomLevel;
            let endX = measureCurrentMousePos.x;
            let endY = measureCurrentMousePos.y;

            // If hovering an aircraft while measuring, hook end to that aircraft
            let endLat = null;
            let endLon = null;
            if (measureCurrentEndAircraftId) {
                const eLL = resolveEndpointLatLon({ type: 'aircraft', aircraftId: measureCurrentEndAircraftId });
                if (eLL) {
                    endLat = eLL.lat;
                    endLon = eLL.lon;
                    let endRelLon = eLL.lon;
                    let endRelLat = eLL.lat;
                    if (simCentreWaypoint) {
                        endRelLon = eLL.lon - simCentreWaypoint.longitude;
                        endRelLat = eLL.lat - simCentreWaypoint.latitude;
                    }
                    endX = effectiveOriginX + endRelLon * simulationZoomLevel * simLonScale;
                    endY = effectiveOriginY - endRelLat * simulationZoomLevel;
                }
            }
            
            if (isFinite(startX) && isFinite(startY) && isFinite(endX) && isFinite(endY)) {
                // Convert end screen coordinates to geographic coordinates (if not hooked to aircraft)
                if (endLat == null || endLon == null) {
                    const endRelLon = (endX - effectiveOriginX) / (simulationZoomLevel * simLonScale);
                    const endRelLat = -(endY - effectiveOriginY) / simulationZoomLevel;
                    endLat = endRelLat;
                    endLon = endRelLon;
                    if (simCentreWaypoint) {
                        endLat = endRelLat + simCentreWaypoint.latitude;
                        endLon = endRelLon + simCentreWaypoint.longitude;
                    }
                }
                
                // Calculate distance
                const distance = calculateNauticalMiles(sLL.lat, sLL.lon, endLat, endLon);
                const measurementColor = activeMeasurementColor || MEASUREMENT_COLORS[0];
                
                // Draw measurement line
                simulationCtx.strokeStyle = measurementColor;
                simulationCtx.lineWidth = 1;
                simulationCtx.beginPath();
                simulationCtx.moveTo(startX, startY);
                simulationCtx.lineTo(endX, endY);
                simulationCtx.stroke();
                
                // Draw distance text at cursor
                if (isFinite(distance)) {
                    simulationCtx.fillStyle = measurementColor;
                    simulationCtx.font = 'bold 14px Arial';
                    simulationCtx.textAlign = 'left';
                    simulationCtx.textBaseline = 'top';
                    const distanceText = `${distance.toFixed(1)}`;
                    const bearing = heading0to359(calculateBearingDegrees(
                        sLL.lat, sLL.lon,
                        endLat, endLon
                    ));
                    const bearingBack = (bearing + 180) % 360;
                    const directionText = `${formatHeadingFrom0to359(bearing)} ${formatHeadingFrom0to359(bearingBack)}`;
                    const lineHeight = 16;
                    
                    // While measuring: if it's aircraft <-> coord (mouse point, not hooked), show minutes-to-go live
                    let minutesText = null;
                    try {
                        const isStartAircraft = measureStartEndpoint?.type === 'aircraft';
                        const isEndAircraft = !!measureCurrentEndAircraftId; // hooked to aircraft while dragging
                        if (isStartAircraft && !isEndAircraft) {
                            const acId = measureStartEndpoint?.aircraftId;
                            const a = simulationAircraftScreenStates.find(x => x && x.aircraftId === acId);
                            const gs = Number(a?.gs);
                            if (isFinite(gs) && gs > 0) {
                                minutesText = String(Math.max(0, Math.round((distance / gs) * 60)));
                            }
                        }
                        // If end is hooked to aircraft (aircraft-aircraft) OR both are coords: no minutes line per spec
                    } catch (e) {}
                    
                    // Draw text (no background rectangle)
                    simulationCtx.fillStyle = measurementColor;
                    const textX = endX + 5;
                    const blockLines = minutesText ? 3 : 2;
                    const textY = endY - (lineHeight * (blockLines / 2)); // center-ish
                    simulationCtx.fillText(distanceText, textX, textY);
                    simulationCtx.fillText(directionText, textX, textY + lineHeight);
                    if (minutesText) {
                        simulationCtx.fillText(minutesText, textX, textY + lineHeight * 2);
                    }
                }
            }
        }

        // Heading selection elastic vector (DL mode)
        if (simulationIsSelectingHeading && simulationSelectingHeadingAircraftId && simulationHeadingSelectMouse) {
            const a = simulationAircraftScreenStates.find(s => s && s.aircraftId === simulationSelectingHeadingAircraftId);
            if (a && isFinite(a.x) && isFinite(a.y)) {
                const mx = simulationHeadingSelectMouse.x;
                const my = simulationHeadingSelectMouse.y;
                if (isFinite(mx) && isFinite(my)) {
                    // Compute bearing using lat/lon conversion
                    let hdg = 0;
                    try {
                        const simWaypoints = window.simulationData?.waypoints || [];
                        const simCentreWaypoint = simWaypoints.find(wp => isCenterWaypointName(wp?.name));
                        const simOriginX = simulationCanvas.width / 2;
                        const simOriginY = simulationCanvas.height / 2;
                        const effectiveOriginX = simOriginX + simulationPanX;
                        const effectiveOriginY = simOriginY + simulationPanY;
                        const relLon = (mx - effectiveOriginX) / (simulationZoomLevel * simLonScale);
                        const relLat = -(my - effectiveOriginY) / simulationZoomLevel;
                        let lat = relLat;
                        let lon = relLon;
                        if (simCentreWaypoint) {
                            lat = relLat + simCentreWaypoint.latitude;
                            lon = relLon + simCentreWaypoint.longitude;
                        }
                        hdg = heading0to359(calculateBearingDegrees(a.lat, a.lon, lat, lon));
                    } catch (e) {}
                    const inc = parseInt(simulationSettings?.headingSelectIncrement ?? SIM_SETTINGS_DEFAULTS.headingSelectIncrement, 10) || 1;
                    const hdgRounded = roundHeadingToIncrement(hdg, inc);
                    const hdgTxt = String(hdgRounded).padStart(3, '0');

                    simulationCtx.save();
                    simulationCtx.strokeStyle = simulationStyle?.labels?.textColor || '#111827';
                    simulationCtx.lineWidth = 2;
                    simulationCtx.beginPath();
                    simulationCtx.moveTo(a.x, a.y);
                    // Line follows mouse smoothly; only the readout is increment-rounded.
                    simulationCtx.lineTo(mx, my);
                    simulationCtx.stroke();
                    simulationCtx.lineWidth = 1;
                    simulationCtx.fillStyle = simulationStyle?.labels?.textColor || '#111827';
                    simulationCtx.font = 'bold 14px Arial';
                    simulationCtx.textAlign = 'left';
                    simulationCtx.textBaseline = 'top';
                    // Draw above pointer so cursor doesn't cover digits
                    simulationCtx.fillText(hdgTxt, mx + 6, my - 18);
                    simulationCtx.restore();
                }
            }
        }

        // DCT path drawing: existing trajectory (line + circles), user path (line + circles with names), line to mouse
        if (simulationDctPathDrawingAircraftId && window.simulationData) {
            const ac = (window.simulationData.aircraft || []).find(a => a && a.id === simulationDctPathDrawingAircraftId);
            const acSeq = ac ? getAircraftForDctTrajectoryUi(ac) : null;
            const aState = simulationAircraftScreenStates.find(s => s && s.aircraftId === simulationDctPathDrawingAircraftId);
            if (ac && acSeq && Array.isArray(acSeq.points) && aState && isFinite(aState.x) && isFinite(aState.y)) {
                const trajCol = simulationStyle?.trajectory?.color || SIM_STYLE_DEFAULTS.trajectory.color;
                const lineCol = hexToRgba(trajCol, 0.85);
                const circleRad = 8;
                simulationCtx.save();
                simulationCtx.strokeStyle = lineCol;
                simulationCtx.lineWidth = 2;
                simulationCtx.fillStyle = lineCol;
                // 1) Existing trajectory: only from aircraft position onward (no lines/circles for already-passed waypoints)
                const segIdx = Math.max(0, Math.min(acSeq.points.length - 2, parseInt(acSeq.routeProgressIdx, 10) || 0));
                simulationCtx.beginPath();
                simulationCtx.moveTo(aState.x, aState.y);
                for (let i = segIdx + 1; i < acSeq.points.length; i++) {
                    const p = acSeq.points[i];
                    if (!p || !isFinite(p.lat) || !isFinite(p.lon)) continue;
                    const sc = simulationLatLonToScreen(p.lat, p.lon);
                    if (sc && isFinite(sc.x) && isFinite(sc.y)) {
                        simulationCtx.lineTo(sc.x, sc.y);
                    }
                }
                simulationCtx.stroke();
                for (let i = segIdx + 1; i < acSeq.points.length; i++) {
                    const p = acSeq.points[i];
                    if (!p || !isFinite(p.lat) || !isFinite(p.lon)) continue;
                    const sc = simulationLatLonToScreen(p.lat, p.lon);
                    if (sc && isFinite(sc.x) && isFinite(sc.y)) {
                        simulationCtx.beginPath();
                        simulationCtx.arc(sc.x, sc.y, circleRad, 0, Math.PI * 2);
                        simulationCtx.fill();
                        simulationCtx.stroke();
                    }
                }
                // 2) User path: line from aircraft through each placed point, circles with optional name
                if (simulationDctPathPoints.length) {
                    simulationCtx.strokeStyle = hexToRgba('#22c55e', 0.9);
                    simulationCtx.lineWidth = 2.5;
                    simulationCtx.beginPath();
                    simulationCtx.moveTo(aState.x, aState.y);
                    for (const pt of simulationDctPathPoints) {
                        const sc = simulationLatLonToScreen(pt.lat, pt.lon);
                        if (sc && isFinite(sc.x) && isFinite(sc.y)) simulationCtx.lineTo(sc.x, sc.y);
                    }
                    simulationCtx.stroke();
                    simulationCtx.fillStyle = hexToRgba('#22c55e', 0.9);
                    for (const pt of simulationDctPathPoints) {
                        const sc = simulationLatLonToScreen(pt.lat, pt.lon);
                        if (sc && isFinite(sc.x) && isFinite(sc.y)) {
                            simulationCtx.beginPath();
                            simulationCtx.arc(sc.x, sc.y, circleRad, 0, Math.PI * 2);
                            simulationCtx.fill();
                            simulationCtx.stroke();
                            if (pt.name) {
                                simulationCtx.fillStyle = simulationStyle?.labels?.textColor || '#111827';
                                simulationCtx.font = 'bold 12px Arial';
                                simulationCtx.textAlign = 'center';
                                simulationCtx.textBaseline = 'bottom';
                                simulationCtx.fillText(pt.name, sc.x, sc.y - circleRad - 2);
                                simulationCtx.fillStyle = hexToRgba('#22c55e', 0.9);
                            }
                        }
                    }
                }
                // 3) Line from last origin (aircraft or last circle) to mouse - no label at end
                let lineStartX = aState.x;
                let lineStartY = aState.y;
                if (simulationDctPathPoints.length) {
                    const last = simulationDctPathPoints[simulationDctPathPoints.length - 1];
                    const sc = simulationLatLonToScreen(last.lat, last.lon);
                    if (sc && isFinite(sc.x) && isFinite(sc.y)) {
                        lineStartX = sc.x;
                        lineStartY = sc.y;
                    }
                }
                if (simulationDctPathMouse && isFinite(simulationDctPathMouse.x) && isFinite(simulationDctPathMouse.y)) {
                    simulationCtx.strokeStyle = simulationStyle?.labels?.textColor || '#111827';
                    simulationCtx.lineWidth = 2;
                    simulationCtx.beginPath();
                    simulationCtx.moveTo(lineStartX, lineStartY);
                    simulationCtx.lineTo(simulationDctPathMouse.x, simulationDctPathMouse.y);
                    simulationCtx.stroke();
                    // 4) Hover preview: when mouse is within 1 NM of a waypoint, show circle at waypoint with name; highlight if already in path
                    const mouseLl = simulationScreenToLatLon(simulationDctPathMouse.x, simulationDctPathMouse.y);
                    if (mouseLl && isFinite(mouseLl.lat) && isFinite(mouseLl.lon)) {
                        const HOVER_SNAP_NM = 1;
                        const candidates = [];
                        (window.simulationData.waypoints || []).forEach(wp => {
                            if (wp && isFinite(wp.latitude) && isFinite(wp.longitude)) {
                                candidates.push({ lat: wp.latitude, lon: wp.longitude, name: (wp.name || '').toString().trim().toUpperCase() || null });
                            }
                        });
                        for (let i = segIdx + 1; i < acSeq.points.length; i++) {
                            const p = acSeq.points[i];
                            if (p && isFinite(p.lat) && isFinite(p.lon)) {
                                const n = (p.name || '').toString().trim().toUpperCase() || null;
                                candidates.push({ lat: p.lat, lon: p.lon, name: n });
                            }
                        }
                        let best = null;
                        let bestD = HOVER_SNAP_NM;
                        for (const w of candidates) {
                            const d = calculateNauticalMiles(mouseLl.lat, mouseLl.lon, w.lat, w.lon);
                            if (isFinite(d) && d < bestD) {
                                bestD = d;
                                best = w;
                            }
                        }
                        if (best) {
                            const sc = simulationLatLonToScreen(best.lat, best.lon);
                            if (sc && isFinite(sc.x) && isFinite(sc.y)) {
                                const isInPath = simulationDctPathPoints.some(pt => {
                                    const d = calculateNauticalMiles(pt.lat, pt.lon, best.lat, best.lon);
                                    return isFinite(d) && d < 0.02;
                                });
                                simulationCtx.fillStyle = isInPath ? hexToRgba('#f59e0b', 0.95) : hexToRgba('#3b82f6', 0.9);
                                simulationCtx.strokeStyle = isInPath ? hexToRgba('#d97706', 1) : hexToRgba('#2563eb', 1);
                                simulationCtx.lineWidth = 2;
                                simulationCtx.beginPath();
                                simulationCtx.arc(sc.x, sc.y, circleRad, 0, Math.PI * 2);
                                simulationCtx.fill();
                                simulationCtx.stroke();
                                const label = (best.name && best.name.length > 0) ? best.name : null;
                                if (label) {
                                    simulationCtx.fillStyle = simulationStyle?.labels?.textColor || '#111827';
                                    simulationCtx.font = 'bold 12px Arial';
                                    simulationCtx.textAlign = 'center';
                                    simulationCtx.textBaseline = 'bottom';
                                    simulationCtx.fillText(label, sc.x, sc.y - circleRad - 2);
                                }
                            }
                        }
                    }
                }
                // 5) Route direction arrows: 3 NM long, thick, with arrowhead; all directions from all routes; hover highlight; clickable
                simulationDctRouteLookupSegments = [];
                simulationDctRouteLookupHoveredSegmentIndex = null;
                const ROUTE_ARROW_NM = 5;
                const ROUTE_ARROW_LINE_WIDTH = 6;
                const ROUTE_ARROW_HEAD_LEN = 14;
                const ROUTE_ARROW_HIT_PX = 14;
                const ROUTE_ARROW_NORMAL_COLOR = '#6d28d9';
                const ROUTE_ARROW_HOVER_COLOR = '#a78bfa';
                if (simulationDctRouteLookup && simulationDctRouteLookup.center && Array.isArray(simulationDctRouteLookup.segments)) {
                    const c = simulationDctRouteLookup.center;
                    const cSc = simulationLatLonToScreen(c.lat, c.lon);
                    if (cSc && isFinite(cSc.x) && isFinite(cSc.y)) {
                        simulationDctRouteLookup.segments.forEach((seg) => {
                            const t = seg.target;
                            if (!t || !isFinite(t.lat) || !isFinite(t.lon)) return;
                            const bearing = calculateBearingDegrees(c.lat, c.lon, t.lat, t.lon);
                            const endLl = destinationPointNm(c.lat, c.lon, bearing, ROUTE_ARROW_NM);
                            if (!endLl) return;
                            const endSc = simulationLatLonToScreen(endLl.lat, endLl.lon);
                            if (!endSc || !isFinite(endSc.x) || !isFinite(endSc.y)) return;
                            simulationDctRouteLookupSegments.push({ type: 'dir', x1: cSc.x, y1: cSc.y, x2: endSc.x, y2: endSc.y, routeKeys: seg.routeKeys || [] });
                        });
                        if (simulationDctPathMouse && isFinite(simulationDctPathMouse.x) && isFinite(simulationDctPathMouse.y)) {
                            let found = null;
                            for (let i = 0; i < simulationDctRouteLookupSegments.length; i++) {
                                const s = simulationDctRouteLookupSegments[i];
                                if (distanceToSegment(simulationDctPathMouse.x, simulationDctPathMouse.y, s.x1, s.y1, s.x2, s.y2) <= ROUTE_ARROW_HIT_PX) {
                                    found = i;
                                    break;
                                }
                            }
                            simulationDctRouteLookupHoveredSegmentIndex = found;
                        } else {
                            simulationDctRouteLookupHoveredSegmentIndex = null;
                        }
                        simulationDctRouteLookupSegments.forEach((s, segIdx) => {
                            const isHovered = simulationDctRouteLookupHoveredSegmentIndex === segIdx;
                            simulationCtx.strokeStyle = isHovered ? ROUTE_ARROW_HOVER_COLOR : ROUTE_ARROW_NORMAL_COLOR;
                            simulationCtx.fillStyle = isHovered ? ROUTE_ARROW_HOVER_COLOR : ROUTE_ARROW_NORMAL_COLOR;
                            simulationCtx.lineWidth = ROUTE_ARROW_LINE_WIDTH;
                            simulationCtx.lineCap = 'round';
                            simulationCtx.beginPath();
                            simulationCtx.moveTo(s.x1, s.y1);
                            simulationCtx.lineTo(s.x2, s.y2);
                            simulationCtx.stroke();
                            const dx = s.x2 - s.x1;
                            const dy = s.y2 - s.y1;
                            const len = Math.hypot(dx, dy);
                            if (len > 0) {
                                const ux = dx / len;
                                const uy = dy / len;
                                const ax = s.x2 - ux * ROUTE_ARROW_HEAD_LEN;
                                const ay = s.y2 - uy * ROUTE_ARROW_HEAD_LEN;
                                const perp = 0.4 * ROUTE_ARROW_HEAD_LEN;
                                const lx = ax + (-uy) * perp;
                                const ly = ay + ux * perp;
                                const rx = ax - (-uy) * perp;
                                const ry = ay - ux * perp;
                                simulationCtx.beginPath();
                                simulationCtx.moveTo(s.x2, s.y2);
                                simulationCtx.lineTo(lx, ly);
                                simulationCtx.lineTo(rx, ry);
                                simulationCtx.closePath();
                                simulationCtx.fill();
                                simulationCtx.stroke();
                            }
                        });
                    }
                }
                simulationCtx.restore();
            }
        }

        if (simulationSelectedAircraftId != null) {
            try { refreshAdvancedLabelPanelBody(); } catch (e) {}
        }
        
    } catch (error) {
        console.error('Error drawing simulation canvas:', error);
    }
}

// Update CENTRE waypoint reference
function updateCentreWaypoint() {
    centreWaypoint = waypoints.find(wp => isCenterWaypointName(wp?.name));
}

// Auto-fit zoom to show all waypoints
function autoFitZoom() {
    if (!canvas || !ctx) {
        return; // Canvas not initialized
    }
    
    // Filter out invalid waypoints
    const validWaypoints = waypoints.filter(wp => 
        wp && 
        typeof wp.latitude === 'number' && 
        typeof wp.longitude === 'number' &&
        !isNaN(wp.latitude) && 
        !isNaN(wp.longitude) &&
        isFinite(wp.latitude) && 
        isFinite(wp.longitude)
    );
    
    if (validWaypoints.length === 0) {
        zoomLevel = 1.0;
        panX = 0;
        panY = 0;
        return;
    }
    
    // Update CENTRE waypoint reference
    updateCentreWaypoint();
    
    // Calculate bounds relative to CENTRE waypoint
    let minRelLat = Infinity, maxRelLat = -Infinity;
    let minRelLon = Infinity, maxRelLon = -Infinity;
    
    validWaypoints.forEach(wp => {
        let relLat = wp.latitude;
        let relLon = wp.longitude;
        
        if (centreWaypoint && 
            typeof centreWaypoint.latitude === 'number' && 
            typeof centreWaypoint.longitude === 'number') {
            relLat = wp.latitude - centreWaypoint.latitude;
            relLon = wp.longitude - centreWaypoint.longitude;
        }
        
        if (isFinite(relLat) && isFinite(relLon)) {
            minRelLat = Math.min(minRelLat, relLat);
            maxRelLat = Math.max(maxRelLat, relLat);
            minRelLon = Math.min(minRelLon, relLon);
            maxRelLon = Math.max(maxRelLon, relLon);
        }
    });
    
    const latRange = maxRelLat - minRelLat;
    const lonRange = maxRelLon - minRelLon;
    
    // If only CENTRE waypoint exists or all waypoints are at same location
    if (latRange === 0 && lonRange === 0) {
        // Default zoom for single waypoint
        zoomLevel = 1000; // Reasonable default zoom
        panX = 0;
        panY = 0;
        return;
    }
    
    // Add padding (10% on each side)
    const paddedLatRange = latRange * 1.2 || 0.1;
    const paddedLonRange = lonRange * 1.2 || 0.1;
    
    // Validate ranges are finite
    if (!isFinite(paddedLatRange) || !isFinite(paddedLonRange) || paddedLatRange <= 0 || paddedLonRange <= 0) {
        zoomLevel = 1.0;
        panX = 0;
        panY = 0;
        return;
    }
    
    // Calculate zoom to fit
    const sectorLonScale = getSectorMapLonCosScale();
    const latZoom = (canvas.height * 0.8) / paddedLatRange;
    const lonZoom = (canvas.width * 0.8) / (paddedLonRange * sectorLonScale);
    zoomLevel = Math.min(latZoom, lonZoom);
    
    // Ensure minimum zoom level and validate
    if (!isFinite(zoomLevel) || zoomLevel < 0.1) zoomLevel = 0.1;
    if (zoomLevel > 10000) zoomLevel = 10000;
    
    // When CENTRE exists, pan should be 0 (CENTRE is at origin)
    // Otherwise, center on waypoint bounds
    if (centreWaypoint) {
        panX = 0;
        panY = 0;
    } else {
        const centerLat = (minRelLat + maxRelLat) / 2;
        const centerLon = (minRelLon + maxRelLon) / 2;
        
        if (isFinite(centerLat) && isFinite(centerLon)) {
            panX = -(centerLon * zoomLevel * sectorLonScale);
            panY = centerLat * zoomLevel;
        } else {
            panX = 0;
            panY = 0;
        }
    }
    
    // Ensure pan values are finite
    if (!isFinite(panX)) panX = 0;
    if (!isFinite(panY)) panY = 0;
}

function getNextSectorMapMeasurementColor() {
    const color = MEASUREMENT_COLORS[sectorMapMeasurementColorCounter % MEASUREMENT_COLORS.length];
    sectorMapMeasurementColorCounter += 1;
    return color;
}

function clearSectorMapMeasurements() {
    sectorMapIsMeasuring = false;
    sectorMapMeasureMiddleDown = false;
    sectorMapMeasureStartLatLon = null;
    sectorMapMeasureCurrentPx = null;
    sectorMapMeasurements = [];
    sectorMapMeasurementTextBounds = [];
    sectorMapActiveMeasurementColor = null;
    document.removeEventListener('mousemove', sectorMapMeasureDocMouseMove, true);
    document.removeEventListener('mouseup', sectorMapMeasureDocMouseUp, true);
}

function sectorMapMeasureDocMouseMove(e) {
    if (!sectorMapMeasureMiddleDown || !sectorMapIsMeasuring) return;
    const px = eventToSectorCanvasPixel(e);
    if (!px) return;
    sectorMapMeasureCurrentPx = { x: px.x, y: px.y };
    try { drawCanvas(); } catch (err) {}
}

function sectorMapMeasureDocMouseUp(e) {
    if (e.button !== 1) return;
    if (!sectorMapMeasureMiddleDown) return;
    sectorMapMeasureMiddleDown = false;
    document.removeEventListener('mousemove', sectorMapMeasureDocMouseMove, true);
    document.removeEventListener('mouseup', sectorMapMeasureDocMouseUp, true);

    if (!sectorMapIsMeasuring || !sectorMapMeasureStartLatLon || !sectorMapMeasureCurrentPx) {
        sectorMapIsMeasuring = false;
        sectorMapMeasureStartLatLon = null;
        sectorMapMeasureCurrentPx = null;
        sectorMapActiveMeasurementColor = null;
        try { drawCanvas(); } catch (err) {}
        return;
    }

    updateCentreWaypoint();
    const endLL = canvasPixelToSectorLatLon(sectorMapMeasureCurrentPx.x, sectorMapMeasureCurrentPx.y);
    const s = sectorMapMeasureStartLatLon;
    sectorMapIsMeasuring = false;
    sectorMapMeasureStartLatLon = null;
    sectorMapMeasureCurrentPx = null;
    const col = sectorMapActiveMeasurementColor || getNextSectorMapMeasurementColor();
    sectorMapActiveMeasurementColor = null;

    if (s && isFinite(s.lat) && isFinite(s.lon) && endLL && isFinite(endLL.latitude) && isFinite(endLL.longitude)) {
        sectorMapMeasurements.push({
            start: { type: 'coord', lat: s.lat, lon: s.lon },
            end: { type: 'coord', lat: endLL.latitude, lon: endLL.longitude },
            color: col
        });
    }
    try { drawCanvas(); } catch (err) {}
}

function sectorCanvasMeasurementLabelMousedownCapture(e) {
    if (e.button !== 0) return;
    if (!document.getElementById('editSectorModal')?.classList.contains('active')) return;
    const c = document.getElementById('sectorCanvas');
    if (!c || e.target !== c) return;
    if (!sectorMapMeasurementTextBounds.length) return;
    const px = eventToSectorCanvasPixel(e);
    if (!px) return;
    for (let i = sectorMapMeasurementTextBounds.length - 1; i >= 0; i--) {
        const b = sectorMapMeasurementTextBounds[i];
        if (px.x >= b.x && px.x <= b.x + b.width && px.y >= b.y && px.y <= b.y + b.height) {
            sectorMapMeasurements.splice(b.index, 1);
            e.preventDefault();
            e.stopImmediatePropagation();
            try { drawCanvas(); } catch (err) {}
            return;
        }
    }
}

// Setup canvas interactions (zoom and pan)
function setupCanvasInteractions() {
    if (!canvas) return;
    
    // Mouse wheel zoom - zoom around center of canvas
    canvas.addEventListener('wheel', function(e) {
        e.preventDefault();
        
        // Zoom factor
        const zoomFactor = e.deltaY > 0 ? 0.9 : 1.1;
        const newZoom = zoomLevel * zoomFactor;
        
        // Limit zoom
        if (newZoom >= 0.1 && newZoom <= 10000) {
            // Zoom around center of canvas (where CENTRE waypoint is)
            // When zooming, adjust pan to keep center point fixed
            const centerX = canvas.width / 2;
            const centerY = canvas.height / 2;
            
            // Calculate world coordinates at center before zoom
            const sectorLonScale = getSectorMapLonCosScale();
            const worldX = (centerX - originX - panX) / (zoomLevel * sectorLonScale);
            const worldY = -(centerY - originY - panY) / zoomLevel;
            
            // Apply new zoom
            zoomLevel = newZoom;
            
            // Adjust pan to keep center point fixed
            panX = centerX - originX - worldX * zoomLevel * sectorLonScale;
            panY = centerY - originY + worldY * zoomLevel;
            
            drawCanvas();
        }
    });

    canvas.addEventListener('auxclick', function(e) {
        if (e.button === 1) e.preventDefault();
    });
    
    // Mouse drag panning
    canvas.addEventListener('mousedown', function(e) {
        if (e.button === 1) {
            if (!document.getElementById('editSectorModal')?.classList.contains('active')) return;
            if (sectorMapWaypointPlacementActive || sectorMapWaypointDeleteActive || sectorMapWaypointEditActive) return;
            if (e.target !== canvas) return;
            const px = eventToSectorCanvasPixel(e);
            if (!px) return;
            e.preventDefault();
            updateCentreWaypoint();
            const ll = canvasPixelToSectorLatLon(px.x, px.y);
            if (!isFinite(ll.latitude) || !isFinite(ll.longitude)) return;
            sectorMapMeasureMiddleDown = true;
            sectorMapIsMeasuring = true;
            sectorMapMeasureStartLatLon = { lat: ll.latitude, lon: ll.longitude };
            sectorMapMeasureCurrentPx = { x: px.x, y: px.y };
            sectorMapActiveMeasurementColor = getNextSectorMapMeasurementColor();
            document.addEventListener('mousemove', sectorMapMeasureDocMouseMove, true);
            document.addEventListener('mouseup', sectorMapMeasureDocMouseUp, true);
            try { drawCanvas(); } catch (err) {}
            return;
        }
        if (e.button === 0) { // Left mouse button
            if (sectorMapWaypointPlacementActive || sectorMapWaypointDeleteActive || sectorMapWaypointEditActive) return;
            isDragging = true;
            dragStartX = e.clientX;
            dragStartY = e.clientY;
            dragStartPanX = panX;
            dragStartPanY = panY;
            canvas.style.cursor = 'grabbing';
        }
    });
    
    canvas.addEventListener('mousemove', function(e) {
        if (sectorMapWaypointPlacementActive || sectorMapWaypointDeleteActive || sectorMapWaypointEditActive) {
            canvas.style.cursor = 'crosshair';
            return;
        }
        if (isDragging) {
            const deltaX = e.clientX - dragStartX;
            const deltaY = e.clientY - dragStartY;
            
            panX = dragStartPanX + deltaX;
            panY = dragStartPanY + deltaY;
            
            drawCanvas();
        } else {
            canvas.style.cursor = 'grab';
        }
    });
    
    canvas.addEventListener('mouseup', function(e) {
        if (e.button === 0) {
            isDragging = false;
            if (sectorMapWaypointPlacementActive || sectorMapWaypointDeleteActive || sectorMapWaypointEditActive) {
                canvas.style.cursor = 'crosshair';
            } else {
                canvas.style.cursor = 'default';
            }
        }
    });
    
    canvas.addEventListener('mouseleave', function() {
        isDragging = false;
        if (sectorMapWaypointPlacementActive || sectorMapWaypointDeleteActive || sectorMapWaypointEditActive) {
            canvas.style.cursor = 'crosshair';
        } else {
            canvas.style.cursor = 'default';
        }
    });
}

// Draw canvas with cartesian system
function drawCanvas() {
    if (!ctx || !canvas) return;
    
    // Validate canvas dimensions
    if (canvas.width <= 0 || canvas.height <= 0) {
        return;
    }
    
    // Validate zoom and pan values
    if (!isFinite(zoomLevel) || zoomLevel <= 0) {
        zoomLevel = 1.0;
    }
    if (!isFinite(panX)) panX = 0;
    if (!isFinite(panY)) panY = 0;
    
    try {
        // Clear canvas with white background
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        
        // Update CENTRE waypoint
        updateCentreWaypoint();
        
        // Set origin to center of canvas
        originX = canvas.width / 2;
        originY = canvas.height / 2;
        
        // Apply pan offset
        const effectiveOriginX = originX + panX;
        const effectiveOriginY = originY + panY;
        
        // Validate effective origin
        if (!isFinite(effectiveOriginX) || !isFinite(effectiveOriginY)) {
            return; // Don't draw if coordinates are invalid
        }
    } catch (error) {
        console.error('Error initializing canvas drawing:', error);
        return;
    }
    
    const effectiveOriginX = originX + panX;
    const effectiveOriginY = originY + panY;
    const sectorLonScale = getSectorMapLonCosScale();
    
    // Draw grid if enabled (every 5 minutes = 0.0833 degrees)
    if (showGrid) {
        // 5 minutes in degrees = 5/60 = 0.083333...
        const gridIntervalDegrees = 5 / 60; // 5 minutes in degrees
        
        // Get the reference point (CENTRE waypoint or 0,0)
        let refLon = 0;
        let refLat = 0;
        if (centreWaypoint && 
            typeof centreWaypoint.longitude === 'number' && 
            typeof centreWaypoint.latitude === 'number' &&
            isFinite(centreWaypoint.longitude) && 
            isFinite(centreWaypoint.latitude)) {
            refLon = centreWaypoint.longitude;
            refLat = centreWaypoint.latitude;
        }
        
        // Calculate visible geographic bounds
        // Convert canvas corners to geographic coordinates
        const topLeftRelLon = (0 - effectiveOriginX) / (zoomLevel * sectorLonScale);
        const topLeftRelLat = -(0 - effectiveOriginY) / zoomLevel; // Negative because Y is flipped
        const bottomRightRelLon = (canvas.width - effectiveOriginX) / (zoomLevel * sectorLonScale);
        const bottomRightRelLat = -(canvas.height - effectiveOriginY) / zoomLevel;
        
        const lonMin = refLon + Math.min(topLeftRelLon, bottomRightRelLon);
        const lonMax = refLon + Math.max(topLeftRelLon, bottomRightRelLon);
        const latMin = refLat + Math.min(topLeftRelLat, bottomRightRelLat);
        const latMax = refLat + Math.max(topLeftRelLat, bottomRightRelLat);
        
        // Find the grid lines that fall within visible bounds
        // Round to nearest 5-minute interval
        const startLon = Math.floor(lonMin / gridIntervalDegrees) * gridIntervalDegrees;
        const endLon = Math.ceil(lonMax / gridIntervalDegrees) * gridIntervalDegrees;
        const startLat = Math.floor(latMin / gridIntervalDegrees) * gridIntervalDegrees;
        const endLat = Math.ceil(latMax / gridIntervalDegrees) * gridIntervalDegrees;
        
        // Draw grid in light grey
        ctx.strokeStyle = '#cccccc';
        ctx.lineWidth = 1;
        
        // Draw vertical lines (longitude) - every 5 minutes
        for (let lon = startLon; lon <= endLon; lon += gridIntervalDegrees) {
            const relLon = lon - refLon;
            const x = effectiveOriginX + relLon * zoomLevel * sectorLonScale;
            
            // Only draw if within canvas bounds
            if (x >= -10 && x <= canvas.width + 10) {
                ctx.beginPath();
                ctx.moveTo(x, 0);
                ctx.lineTo(x, canvas.height);
                ctx.stroke();
            }
        }
        
        // Draw horizontal lines (latitude) - every 5 minutes
        for (let lat = startLat; lat <= endLat; lat += gridIntervalDegrees) {
            const relLat = lat - refLat;
            const y = effectiveOriginY - relLat * zoomLevel; // Negative because Y is flipped
            
            // Only draw if within canvas bounds
            if (y >= -10 && y <= canvas.height + 10) {
                ctx.beginPath();
                ctx.moveTo(0, y);
                ctx.lineTo(canvas.width, y);
                ctx.stroke();
            }
        }
    }
    
    // Draw CENTER axes + labels only when grid is enabled (toggled by '#' button)
    if (showGrid) {
        // Draw axes in black
        ctx.strokeStyle = '#000000';
        ctx.lineWidth = 2;
        
        // X axis (Longitude) - through CENTRE waypoint or origin
        ctx.beginPath();
        ctx.moveTo(0, effectiveOriginY);
        ctx.lineTo(canvas.width, effectiveOriginY);
        ctx.stroke();
        
        // Y axis (Latitude) - through CENTRE waypoint or origin
        ctx.beginPath();
        ctx.moveTo(effectiveOriginX, 0);
        ctx.lineTo(effectiveOriginX, canvas.height);
        ctx.stroke();
        
        // Draw axis labels in black
        ctx.fillStyle = '#000000';
        ctx.font = '14px Arial';
        ctx.textAlign = 'center';
        
        // Longitude label (X axis)
        ctx.fillText('Longitude', canvas.width / 2, effectiveOriginY - 10);
        
        // Latitude label (Y axis)
        ctx.save();
        ctx.translate(effectiveOriginX - 30, canvas.height / 2);
        ctx.rotate(-Math.PI / 2);
        ctx.fillText('Latitude', 0, 0);
        ctx.restore();
    }
    
    // Draw routes (lines connecting waypoints) in black
    ctx.strokeStyle = '#000000';
    ctx.lineWidth = 2;
    
    routes.forEach(route => {
        if (!route || !route.waypointIds || route.waypointIds.length < 2) {
            return; // Skip invalid routes
        }
        
        // Validate all waypoints exist before drawing
        const validWaypoints = [];
        for (const waypointId of route.waypointIds) {
            const waypoint = waypoints.find(w => w && w.id === waypointId);
            if (waypoint && typeof waypoint.latitude === 'number' && typeof waypoint.longitude === 'number') {
                validWaypoints.push(waypoint);
            }
        }
        
        // Only draw if we have at least 2 valid waypoints
        if (validWaypoints.length < 2) {
            return; // Skip routes with invalid waypoints
        }
        
        ctx.beginPath();
        let firstPoint = true;
        
        validWaypoints.forEach(waypoint => {
            // Calculate relative to CENTRE waypoint
            let relLon = waypoint.longitude;
            let relLat = waypoint.latitude;
            
            if (centreWaypoint) {
                relLon = waypoint.longitude - centreWaypoint.longitude;
                relLat = waypoint.latitude - centreWaypoint.latitude;
            }
            
            const x = effectiveOriginX + relLon * zoomLevel * sectorLonScale;
            const y = effectiveOriginY - relLat * zoomLevel; // Flip Y axis
            
            // Validate coordinates are numbers
            if (isNaN(x) || isNaN(y) || !isFinite(x) || !isFinite(y)) {
                return; // Skip invalid coordinates
            }
            
            if (firstPoint) {
                ctx.moveTo(x, y);
                firstPoint = false;
            } else {
                ctx.lineTo(x, y);
            }
        });
        
        // Only stroke if we have valid points
        if (!firstPoint) {
            ctx.stroke();
        }
    });
    
    // Draw boundaries (closed polygons) in blue
    ctx.strokeStyle = '#0000ff'; // Blue color
    ctx.lineWidth = 2;
    
    boundaries.forEach(boundary => {
        if (!boundary || !boundary.points || boundary.points.length < 2) {
            return; // Skip invalid boundaries
        }
        
        // Validate all points
        const validPoints = boundary.points.filter(point => 
            point && 
            typeof point.latitude === 'number' && 
            typeof point.longitude === 'number' &&
            isFinite(point.latitude) && 
            isFinite(point.longitude)
        );
        
        // Only draw if we have at least 2 valid points
        if (validPoints.length < 2) {
            return; // Skip boundaries with invalid points
        }
        
        ctx.beginPath();
        let isFirstPoint = true;
        let hasValidPoints = false;
        
        validPoints.forEach(point => {
            // Calculate relative to CENTRE waypoint
            let relLon = point.longitude;
            let relLat = point.latitude;
            
            if (centreWaypoint) {
                relLon = point.longitude - centreWaypoint.longitude;
                relLat = point.latitude - centreWaypoint.latitude;
            }
            
            const x = effectiveOriginX + relLon * zoomLevel * sectorLonScale;
            const y = effectiveOriginY - relLat * zoomLevel; // Flip Y axis
            
            // Validate coordinates are numbers
            if (isNaN(x) || isNaN(y) || !isFinite(x) || !isFinite(y)) {
                return; // Skip invalid coordinates
            }
            
            if (isFirstPoint) {
                ctx.moveTo(x, y);
                isFirstPoint = false;
                hasValidPoints = true;
            } else {
                ctx.lineTo(x, y);
            }
        });
        
        // Close the boundary (connect last point to first point)
        if (hasValidPoints && validPoints.length >= 2) {
            const firstPointData = validPoints[0];
            let relLon = firstPointData.longitude;
            let relLat = firstPointData.latitude;
            
            if (centreWaypoint) {
                relLon = firstPointData.longitude - centreWaypoint.longitude;
                relLat = firstPointData.latitude - centreWaypoint.latitude;
            }
            
            const x = effectiveOriginX + relLon * zoomLevel * sectorLonScale;
            const y = effectiveOriginY - relLat * zoomLevel;
            
            if (isFinite(x) && isFinite(y)) {
                ctx.lineTo(x, y);
            }
            ctx.stroke();
        }
    });

    // Draw airports + runways (magenta)
    try {
        const MAGENTA = '#ff00ff';
        ctx.save();
        ctx.strokeStyle = MAGENTA;
        ctx.fillStyle = MAGENTA;
        ctx.lineWidth = 2;
        ctx.font = 'bold 12px Arial';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';

        const airports = Array.isArray(currentSectorAirports) ? currentSectorAirports : [];
        airports.forEach(ap => {
            if (!ap) return;
            const icao = normalizeAirportIcao(ap.icao);
            const arpLat = Number(ap.arpLat);
            const arpLon = Number(ap.arpLon);
            if (!isFinite(arpLat) || !isFinite(arpLon)) return;
            const p = sectorLatLonToCanvas(arpLat, arpLon, effectiveOriginX, effectiveOriginY);
            if (!p) return;

            // ARP square
            const s = 6;
            ctx.fillRect(p.x - s / 2, p.y - s / 2, s, s);
            // ICAO label
            if (icao) ctx.fillText(icao, p.x + 8, p.y - 8);

            // Runways
            const runways = Array.isArray(ap.runways) ? ap.runways : [];
            runways.forEach(rw => {
                const a = rw?.endA;
                const b = rw?.endB;
                const aLat = Number(a?.lat);
                const aLon = Number(a?.lon);
                const bLat = Number(b?.lat);
                const bLon = Number(b?.lon);
                if (![aLat, aLon, bLat, bLon].every(isFinite)) return;
                const pa = sectorLatLonToCanvas(aLat, aLon, effectiveOriginX, effectiveOriginY);
                const pb = sectorLatLonToCanvas(bLat, bLon, effectiveOriginX, effectiveOriginY);
                if (!pa || !pb) return;

                ctx.beginPath();
                ctx.moveTo(pa.x, pa.y);
                ctx.lineTo(pb.x, pb.y);
                ctx.stroke();

                const aName = normalizeRunwayDesignator(a?.name);
                const bName = normalizeRunwayDesignator(b?.name);
                if (aName) ctx.fillText(aName, pa.x + 6, pa.y - 10);
                if (bName) ctx.fillText(bName, pb.x + 6, pb.y - 10);
            });
        });

        ctx.restore();
    } catch (e) {
        try { ctx.restore(); } catch (e2) {}
    }
    
    // Draw waypoints (triangles)
    waypoints.forEach(waypoint => {
        // Validate waypoint data
        if (!waypoint || typeof waypoint.latitude !== 'number' || typeof waypoint.longitude !== 'number') {
            return; // Skip invalid waypoints
        }
        
        if (isNaN(waypoint.latitude) || isNaN(waypoint.longitude) || 
            !isFinite(waypoint.latitude) || !isFinite(waypoint.longitude)) {
            return; // Skip waypoints with invalid coordinates
        }
        
        // Calculate relative to CENTRE waypoint
        let relLon = waypoint.longitude;
        let relLat = waypoint.latitude;
        
        if (centreWaypoint && typeof centreWaypoint.latitude === 'number' && typeof centreWaypoint.longitude === 'number') {
            relLon = waypoint.longitude - centreWaypoint.longitude;
            relLat = waypoint.latitude - centreWaypoint.latitude;
        }
        
        const x = effectiveOriginX + relLon * zoomLevel * sectorLonScale;
        const y = effectiveOriginY - relLat * zoomLevel; // Flip Y axis
        
        // Validate coordinates are numbers
        if (isNaN(x) || isNaN(y) || !isFinite(x) || !isFinite(y)) {
            return; // Skip waypoints with invalid screen coordinates
        }

        const deleteHover = sectorMapWaypointDeleteActive && sectorMapDeleteHoverWaypointId && waypoint.id === sectorMapDeleteHoverWaypointId;
        const editHover = sectorMapWaypointEditActive && sectorMapEditHoverWaypointId && waypoint.id === sectorMapEditHoverWaypointId;
        
        // Draw triangle in black (highlight CENTER/CENTRE waypoint with thicker border)
        if (deleteHover) {
            ctx.fillStyle = '#fff59d';
            ctx.strokeStyle = '#c62828';
            ctx.lineWidth = isCenterWaypointName(waypoint.name) ? 3 : 2;
        } else if (editHover) {
            ctx.fillStyle = '#ffe0b2';
            ctx.strokeStyle = '#e65100';
            ctx.lineWidth = isCenterWaypointName(waypoint.name) ? 3 : 2;
        } else if (isCenterWaypointName(waypoint.name)) {
            ctx.fillStyle = '#000000'; // Black for CENTER/CENTRE
            ctx.strokeStyle = '#000000';
            ctx.lineWidth = 3; // Thicker border for CENTER/CENTRE
        } else {
            ctx.fillStyle = '#000000';
            ctx.strokeStyle = '#000000';
            ctx.lineWidth = 1;
        }
        
        ctx.beginPath();
        ctx.moveTo(x, y - 8);
        ctx.lineTo(x - 6, y + 6);
        ctx.lineTo(x + 6, y + 6);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        
        // Draw waypoint name in black
        if (waypoint.name) {
            ctx.fillStyle = deleteHover ? '#b71c1c' : (editHover ? '#e65100' : '#000000');
            ctx.font = (deleteHover || editHover) ? 'bold 12px Arial' : '12px Arial';
            ctx.textAlign = 'left';
            ctx.textBaseline = 'top';
            ctx.fillText(waypoint.name, x + 10, y - 10);
        }
    });

    // Distance measurements (middle-click drag; left-click label to remove)
    sectorMapMeasurementTextBounds = [];
    sectorMapMeasurements.forEach((measurement, index) => {
        if (!measurement?.start || !measurement?.end) return;
        if (measurement.start.type !== 'coord' || measurement.end.type !== 'coord') return;
        const sLL = { lat: measurement.start.lat, lon: measurement.start.lon };
        const eLL = { lat: measurement.end.lat, lon: measurement.end.lon };
        if (![sLL.lat, sLL.lon, eLL.lat, eLL.lon].every(isFinite)) return;

        const distance = calculateNauticalMiles(sLL.lat, sLL.lon, eLL.lat, eLL.lon);
        let startRelLon = sLL.lon;
        let startRelLat = sLL.lat;
        let endRelLon = eLL.lon;
        let endRelLat = eLL.lat;
        if (centreWaypoint && typeof centreWaypoint.latitude === 'number' && typeof centreWaypoint.longitude === 'number') {
            startRelLon = sLL.lon - centreWaypoint.longitude;
            startRelLat = sLL.lat - centreWaypoint.latitude;
            endRelLon = eLL.lon - centreWaypoint.longitude;
            endRelLat = eLL.lat - centreWaypoint.latitude;
        }
        const startX = effectiveOriginX + startRelLon * zoomLevel * sectorLonScale;
        const startY = effectiveOriginY - startRelLat * zoomLevel;
        const endX = effectiveOriginX + endRelLon * zoomLevel * sectorLonScale;
        const endY = effectiveOriginY - endRelLat * zoomLevel;
        if (!isFinite(startX) || !isFinite(startY) || !isFinite(endX) || !isFinite(endY)) return;

        const measurementColor = measurement.color || MEASUREMENT_COLORS[index % MEASUREMENT_COLORS.length];
        ctx.strokeStyle = measurementColor;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(startX, startY);
        ctx.lineTo(endX, endY);
        ctx.stroke();

        if (!isFinite(distance)) return;
        ctx.fillStyle = measurementColor;
        ctx.font = 'bold 14px Arial';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        const distanceText = `${distance.toFixed(1)}`;
        const bearing = heading0to359(calculateBearingDegrees(sLL.lat, sLL.lon, eLL.lat, eLL.lon));
        const bearingBack = (bearing + 180) % 360;
        const directionText = `${formatHeadingFrom0to359(bearing)} ${formatHeadingFrom0to359(bearingBack)}`;
        const lineHeight = 16;
        const distanceWidth = ctx.measureText(distanceText).width;
        const directionWidth = ctx.measureText(directionText).width;
        const textWidth = Math.max(distanceWidth, directionWidth);
        const blockHeight = lineHeight * 2;
        const textX = endX + 5;
        const textY = endY - blockHeight / 2;
        const textRectWidth = textWidth + 8;
        const textRectHeight = blockHeight + 4;
        sectorMapMeasurementTextBounds.push({
            index,
            x: textX,
            y: textY,
            width: textRectWidth,
            height: textRectHeight
        });
        ctx.fillText(distanceText, textX + 4, textY + 2);
        ctx.fillText(directionText, textX + 4, textY + 2 + lineHeight);
    });

    if (sectorMapIsMeasuring && sectorMapMeasureStartLatLon && sectorMapMeasureCurrentPx) {
        const sLL = sectorMapMeasureStartLatLon;
        let startRelLon = sLL.lon;
        let startRelLat = sLL.lat;
        if (centreWaypoint && typeof centreWaypoint.latitude === 'number' && typeof centreWaypoint.longitude === 'number') {
            startRelLon = sLL.lon - centreWaypoint.longitude;
            startRelLat = sLL.lat - centreWaypoint.latitude;
        }
        const startX = effectiveOriginX + startRelLon * zoomLevel * sectorLonScale;
        const startY = effectiveOriginY - startRelLat * zoomLevel;
        const endX = sectorMapMeasureCurrentPx.x;
        const endY = sectorMapMeasureCurrentPx.y;
        updateCentreWaypoint();
        const endLL = canvasPixelToSectorLatLon(endX, endY);
        if (isFinite(startX) && isFinite(startY) && isFinite(endX) && isFinite(endY) &&
            isFinite(endLL.latitude) && isFinite(endLL.longitude)) {
            const distance = calculateNauticalMiles(sLL.lat, sLL.lon, endLL.latitude, endLL.longitude);
            const measurementColor = sectorMapActiveMeasurementColor || MEASUREMENT_COLORS[0];
            ctx.strokeStyle = measurementColor;
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(startX, startY);
            ctx.lineTo(endX, endY);
            ctx.stroke();
            if (isFinite(distance)) {
                ctx.fillStyle = measurementColor;
                ctx.font = 'bold 14px Arial';
                ctx.textAlign = 'left';
                ctx.textBaseline = 'top';
                const distanceText = `${distance.toFixed(1)}`;
                const bearing = heading0to359(calculateBearingDegrees(
                    sLL.lat, sLL.lon, endLL.latitude, endLL.longitude
                ));
                const bearingBack = (bearing + 180) % 360;
                const directionText = `${formatHeadingFrom0to359(bearing)} ${formatHeadingFrom0to359(bearingBack)}`;
                const lineHeight = 16;
                const textX = endX + 5;
                const textY = endY - lineHeight;
                ctx.fillText(distanceText, textX, textY);
                ctx.fillText(directionText, textX, textY + lineHeight);
            }
        }
    }
}

// Convert canvas coordinates to world coordinates
function canvasToWorld(canvasX, canvasY) {
    return {
        x: canvasX - originX,
        y: originY - canvasY // Flip Y axis
    };
}

function getSectorCanvasEffectiveOriginPx() {
    if (!canvas) return { ox: 0, oy: 0 };
    const ox0 = canvas.width / 2;
    const oy0 = canvas.height / 2;
    return { ox: ox0 + panX, oy: oy0 + panY };
}

function pointInTriangle(px, py, x0, y0, x1, y1, x2, y2) {
    const sign = (ax, ay, bx, by, cx, cy) => (ax - cx) * (by - cy) - (bx - cx) * (ay - cy);
    const d1 = sign(px, py, x0, y0, x1, y1);
    const d2 = sign(px, py, x1, y1, x2, y2);
    const d3 = sign(px, py, x2, y2, x0, y0);
    const hasNeg = d1 < 0 || d2 < 0 || d3 < 0;
    const hasPos = d1 > 0 || d2 > 0 || d3 > 0;
    return !(hasNeg && hasPos);
}

/** Hit-test Edit Airspace map: triangle + label box (top-most waypoint wins). */
function findSectorWaypointAtCanvasPixel(canvasX, canvasY) {
    if (!canvas || !isFinite(canvasX) || !isFinite(canvasY)) return null;
    updateCentreWaypoint();
    const { ox: effectiveOriginX, oy: effectiveOriginY } = getSectorCanvasEffectiveOriginPx();
    if (!isFinite(zoomLevel) || zoomLevel <= 0) return null;
    const sectorLonScale = getSectorMapLonCosScale();

    const labelPad = 4;

    for (let i = waypoints.length - 1; i >= 0; i--) {
        const waypoint = waypoints[i];
        if (!waypoint || typeof waypoint.latitude !== 'number' || typeof waypoint.longitude !== 'number') continue;
        if (!isFinite(waypoint.latitude) || !isFinite(waypoint.longitude)) continue;

        let relLon = waypoint.longitude;
        let relLat = waypoint.latitude;
        if (centreWaypoint && isFinite(centreWaypoint.latitude) && isFinite(centreWaypoint.longitude)) {
            relLon = waypoint.longitude - centreWaypoint.longitude;
            relLat = waypoint.latitude - centreWaypoint.latitude;
        }

        const x = effectiveOriginX + relLon * zoomLevel * sectorLonScale;
        const y = effectiveOriginY - relLat * zoomLevel;
        if (!isFinite(x) || !isFinite(y)) continue;

        const x0 = x;
        const y0 = y - 8;
        const x1 = x - 6;
        const y1 = y + 6;
        const x2 = x + 6;
        const y2 = y + 6;
        if (pointInTriangle(canvasX, canvasY, x0, y0, x1, y1, x2, y2)) {
            return waypoint;
        }

        const name = waypoint.name ? String(waypoint.name) : '';
        if (name) {
            let tw = Math.max(8, name.length * 7);
            if (ctx) {
                ctx.save();
                ctx.font = '12px Arial';
                tw = ctx.measureText(name).width;
                ctx.restore();
            }
            const lx = x + 10;
            const ly = y - 10;
            if (canvasX >= lx - labelPad && canvasX <= lx + tw + labelPad &&
                canvasY >= ly - labelPad && canvasY <= ly + 14 + labelPad) {
                return waypoint;
            }
        }
    }

    return null;
}

function eventToSectorCanvasPixel(e) {
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    const sx = canvas.width / rect.width;
    const sy = canvas.height / rect.height;
    return {
        x: (e.clientX - rect.left) * sx,
        y: (e.clientY - rect.top) * sy
    };
}

function canvasPixelToSectorLatLon(canvasX, canvasY) {
    updateCentreWaypoint();
    const { ox, oy } = getSectorCanvasEffectiveOriginPx();
    const sectorLonScale = getSectorMapLonCosScale();
    const relLon = (canvasX - ox) / (zoomLevel * sectorLonScale);
    const relLat = (oy - canvasY) / zoomLevel;
    if (centreWaypoint && typeof centreWaypoint.latitude === 'number' && typeof centreWaypoint.longitude === 'number') {
        return {
            latitude: relLat + centreWaypoint.latitude,
            longitude: relLon + centreWaypoint.longitude
        };
    }
    return { latitude: relLat, longitude: relLon };
}

/** Add-waypoint map placement: DMS only + exit hint (no decimal line). */
function formatSectorMapWaypointPlacementHint(lat, lon) {
    if (!isFinite(lat) || !isFinite(lon)) return '—\nRight click to exit';
    const la = decimalToDMS(lat, true);
    const lo = decimalToDMS(lon, false);
    const dms = `${la.degrees}° ${la.minutes}' ${la.seconds}" ${la.direction}  ${lo.degrees}° ${lo.minutes}' ${lo.seconds}" ${lo.direction}`;
    return `${dms}\nRight click to exit`;
}

function populateAddWaypointDmsFromDecimal(latitude, longitude) {
    const latDMS = decimalToDMS(latitude, true);
    const lonDMS = decimalToDMS(longitude, false);
    document.getElementById('latDegrees').value = latDMS.degrees;
    document.getElementById('latMinutes').value = latDMS.minutes;
    document.getElementById('latSeconds').value = latDMS.seconds;
    document.getElementById('latDirection').value = latDMS.direction;
    document.getElementById('lonDegrees').value = lonDMS.degrees;
    document.getElementById('lonMinutes').value = lonDMS.minutes;
    document.getElementById('lonSeconds').value = lonDMS.seconds;
    document.getElementById('lonDirection').value = lonDMS.direction;
}

function hideSectorMapContextMenu() {
    const menu = document.getElementById('sectorMapContextMenu');
    if (menu) menu.style.display = 'none';
}

function showSectorMapContextMenu(clientX, clientY) {
    const menu = document.getElementById('sectorMapContextMenu');
    if (!menu) return;
    menu.style.display = 'block';
    const place = () => {
        const w = menu.offsetWidth || 160;
        const h = menu.offsetHeight || 48;
        menu.style.left = `${Math.max(8, Math.min(clientX, window.innerWidth - w - 8))}px`;
        menu.style.top = `${Math.max(8, Math.min(clientY, window.innerHeight - h - 8))}px`;
    };
    place();
    requestAnimationFrame(place);
}

function endSectorMapWaypointPlacement() {
    sectorMapWaypointPlacementActive = false;
    document.removeEventListener('mousemove', onSectorMapPlacementDocMouseMove, true);
    document.removeEventListener('keydown', onSectorMapPlacementKeydown, true);
    document.getElementById('editSectorModal')?.removeEventListener('contextmenu', onEditSectorContextMenuWhileWaypointPlacementMode, true);
    const hint = document.getElementById('sectorMapPlacementHint');
    if (hint) {
        hint.style.display = 'none';
        hint.textContent = '';
    }
    if (canvas && !sectorMapWaypointDeleteActive && !sectorMapWaypointEditActive) canvas.style.cursor = '';
}

function endSectorMapWaypointDeleteMode() {
    sectorMapWaypointDeleteActive = false;
    sectorMapDeleteHoverWaypointId = null;
    if (sectorMapDeleteHoverRaf != null) {
        cancelAnimationFrame(sectorMapDeleteHoverRaf);
        sectorMapDeleteHoverRaf = null;
    }
    document.removeEventListener('mousemove', onSectorMapDeleteModeDocMouseMove, true);
    document.removeEventListener('keydown', onSectorMapDeleteModeKeydown, true);
    document.getElementById('editSectorModal')?.removeEventListener('contextmenu', onEditSectorContextMenuWhileWaypointDeleteMode, true);
    const delHint = document.getElementById('sectorMapDeleteModeHint');
    if (delHint) {
        delHint.style.display = 'none';
        delHint.textContent = '';
    }
    if (canvas && !sectorMapWaypointPlacementActive && !sectorMapWaypointEditActive) canvas.style.cursor = '';
    try { drawCanvas(); } catch (e) {}
}

function endSectorMapWaypointEditMode() {
    sectorMapWaypointEditActive = false;
    sectorMapEditHoverWaypointId = null;
    if (sectorMapEditHoverRaf != null) {
        cancelAnimationFrame(sectorMapEditHoverRaf);
        sectorMapEditHoverRaf = null;
    }
    document.removeEventListener('mousemove', onSectorMapEditModeDocMouseMove, true);
    document.removeEventListener('keydown', onSectorMapEditModeKeydown, true);
    document.getElementById('editSectorModal')?.removeEventListener('contextmenu', onEditSectorContextMenuWhileWaypointEditMode, true);
    const editHint = document.getElementById('sectorMapEditModeHint');
    if (editHint) {
        editHint.style.display = 'none';
        editHint.textContent = '';
    }
    if (canvas && !sectorMapWaypointPlacementActive && !sectorMapWaypointDeleteActive) canvas.style.cursor = '';
    try { drawCanvas(); } catch (e) {}
}

function onSectorMapEditModeDocMouseMove(e) {
    if (!sectorMapWaypointEditActive || !canvas) return;
    const hint = document.getElementById('sectorMapEditModeHint');
    const addWpOpen = document.getElementById('addWaypointModal')?.classList.contains('active');
    if (hint) {
        if (addWpOpen) {
            hint.style.display = 'none';
        } else {
            hint.textContent = 'EDIT';
            hint.style.display = 'block';
            hint.style.left = `${e.clientX + 14}px`;
            hint.style.top = `${e.clientY + 14}px`;
        }
    }
    const px = eventToSectorCanvasPixel(e);
    const nextId = px ? (findSectorWaypointAtCanvasPixel(px.x, px.y)?.id ?? null) : null;
    if (nextId === sectorMapEditHoverWaypointId) return;
    sectorMapEditHoverWaypointId = nextId;
    if (sectorMapEditHoverRaf != null) return;
    sectorMapEditHoverRaf = requestAnimationFrame(() => {
        sectorMapEditHoverRaf = null;
        if (sectorMapWaypointEditActive) {
            try { drawCanvas(); } catch (err) {}
        }
    });
}

function onEditSectorContextMenuWhileWaypointEditMode(e) {
    if (!sectorMapWaypointEditActive) return;
    e.preventDefault();
    e.stopPropagation();
    endSectorMapWaypointEditMode();
}

function onSectorMapEditModeKeydown(e) {
    if (!sectorMapWaypointEditActive) return;
    if (e.key === 'Escape') {
        const addWp = document.getElementById('addWaypointModal');
        if (addWp && addWp.classList.contains('active')) return;
        e.preventDefault();
        endSectorMapWaypointEditMode();
    }
}

function startSectorMapWaypointEditMode() {
    hideSectorMapContextMenu();
    if (!currentSectorId) {
        alert('Please select an airspace first');
        return;
    }
    endSectorMapWaypointPlacement();
    endSectorMapWaypointDeleteMode();
    endSectorMapWaypointEditMode();
    sectorMapWaypointEditActive = true;
    document.addEventListener('mousemove', onSectorMapEditModeDocMouseMove, true);
    document.addEventListener('keydown', onSectorMapEditModeKeydown, true);
    document.getElementById('editSectorModal')?.addEventListener('contextmenu', onEditSectorContextMenuWhileWaypointEditMode, true);
    if (canvas) canvas.style.cursor = 'crosshair';
    try { drawCanvas(); } catch (e) {}
}

function sectorCanvasEditModeMouseDownCapture(e) {
    if (!sectorMapWaypointEditActive || e.button !== 0) return;
    if (!document.getElementById('editSectorModal')?.classList.contains('active')) {
        endSectorMapWaypointEditMode();
        return;
    }
    const c = document.getElementById('sectorCanvas');
    if (!c || e.target !== c) return;
    const px = eventToSectorCanvasPixel(e);
    if (!px) return;
    const wp = findSectorWaypointAtCanvasPixel(px.x, px.y);
    if (!wp) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    endSectorMapWaypointEditMode();
    editWaypoint(wp.id);
    setTimeout(() => document.getElementById('waypointName')?.focus(), 100);
}

function onSectorMapDeleteModeDocMouseMove(e) {
    if (!sectorMapWaypointDeleteActive || !canvas) return;
    const px = eventToSectorCanvasPixel(e);
    const hint = document.getElementById('sectorMapDeleteModeHint');
    const confirmOpen = document.getElementById('deleteWaypointConfirmModal')?.classList.contains('active');
    if (hint) {
        if (confirmOpen) {
            hint.style.display = 'none';
        } else {
            hint.textContent = 'Delete';
            hint.style.display = 'block';
            hint.style.left = `${e.clientX + 14}px`;
            hint.style.top = `${e.clientY + 14}px`;
        }
    }
    const nextId = px ? (findSectorWaypointAtCanvasPixel(px.x, px.y)?.id ?? null) : null;
    if (nextId === sectorMapDeleteHoverWaypointId) return;
    sectorMapDeleteHoverWaypointId = nextId;
    if (sectorMapDeleteHoverRaf != null) return;
    sectorMapDeleteHoverRaf = requestAnimationFrame(() => {
        sectorMapDeleteHoverRaf = null;
        if (sectorMapWaypointDeleteActive) {
            try { drawCanvas(); } catch (err) {}
        }
    });
}

function onEditSectorContextMenuWhileWaypointDeleteMode(e) {
    if (!sectorMapWaypointDeleteActive) return;
    e.preventDefault();
    e.stopPropagation();
    endSectorMapWaypointDeleteMode();
}

function onEditSectorContextMenuWhileWaypointPlacementMode(e) {
    if (!sectorMapWaypointPlacementActive) return;
    e.preventDefault();
    e.stopPropagation();
    endSectorMapWaypointPlacement();
}

function onSectorMapDeleteModeKeydown(e) {
    if (!sectorMapWaypointDeleteActive) return;
    if (e.key === 'Escape') {
        const confirmModal = document.getElementById('deleteWaypointConfirmModal');
        if (confirmModal && confirmModal.classList.contains('active')) {
            e.preventDefault();
            closeModal('deleteWaypointConfirmModal');
            return;
        }
        e.preventDefault();
        endSectorMapWaypointDeleteMode();
    }
}

function startSectorMapWaypointDeleteMode() {
    hideSectorMapContextMenu();
    if (!currentSectorId) {
        alert('Please select an airspace first');
        return;
    }
    endSectorMapWaypointPlacement();
    endSectorMapWaypointEditMode();
    endSectorMapWaypointDeleteMode();
    sectorMapWaypointDeleteActive = true;
    document.addEventListener('mousemove', onSectorMapDeleteModeDocMouseMove, true);
    document.addEventListener('keydown', onSectorMapDeleteModeKeydown, true);
    document.getElementById('editSectorModal')?.addEventListener('contextmenu', onEditSectorContextMenuWhileWaypointDeleteMode, true);
    if (canvas) canvas.style.cursor = 'crosshair';
    try { drawCanvas(); } catch (e) {}
}

function openDeleteWaypointConfirmModal(waypoint) {
    if (!waypoint || !waypoint.id) return;
    pendingDeleteWaypointId = waypoint.id;
    const name = waypoint.name ? String(waypoint.name) : '(unnamed)';
    const msg = document.getElementById('deleteWaypointConfirmMessage');
    if (msg) msg.textContent = `Do you want to delete waypoint ${name}?`;
    openModal('deleteWaypointConfirmModal');
}

function sectorCanvasDeleteModeMouseDownCapture(e) {
    if (!sectorMapWaypointDeleteActive || e.button !== 0) return;
    if (!document.getElementById('editSectorModal')?.classList.contains('active')) {
        endSectorMapWaypointDeleteMode();
        return;
    }
    const c = document.getElementById('sectorCanvas');
    if (!c || e.target !== c) return;
    const px = eventToSectorCanvasPixel(e);
    if (!px) return;
    const wp = findSectorWaypointAtCanvasPixel(px.x, px.y);
    if (!wp) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    openDeleteWaypointConfirmModal(wp);
}

function onSectorMapPlacementDocMouseMove(e) {
    if (!sectorMapWaypointPlacementActive || !canvas) return;
    const px = eventToSectorCanvasPixel(e);
    const hint = document.getElementById('sectorMapPlacementHint');
    if (!px || !hint) return;
    const { latitude, longitude } = canvasPixelToSectorLatLon(px.x, px.y);
    hint.textContent = formatSectorMapWaypointPlacementHint(latitude, longitude);
    hint.style.display = 'block';
    hint.style.left = `${e.clientX + 14}px`;
    hint.style.top = `${e.clientY + 14}px`;
    canvas.style.cursor = 'crosshair';
}

function onSectorMapPlacementKeydown(e) {
    if (!sectorMapWaypointPlacementActive) return;
    if (e.key === 'Escape') {
        e.preventDefault();
        endSectorMapWaypointPlacement();
    }
}

function startSectorMapWaypointPlacement() {
    hideSectorMapContextMenu();
    if (!currentSectorId) {
        alert('Please select an airspace first');
        return;
    }
    try { endSectorMapWaypointDeleteMode(); } catch (e) {}
    try { endSectorMapWaypointEditMode(); } catch (eE) {}
    endSectorMapWaypointPlacement();
    sectorMapWaypointPlacementActive = true;
    document.addEventListener('mousemove', onSectorMapPlacementDocMouseMove, true);
    document.addEventListener('keydown', onSectorMapPlacementKeydown, true);
    document.getElementById('editSectorModal')?.addEventListener('contextmenu', onEditSectorContextMenuWhileWaypointPlacementMode, true);
}

function sectorCanvasPlacementMouseDownCapture(e) {
    if (!sectorMapWaypointPlacementActive || e.button !== 0) return;
    if (!document.getElementById('editSectorModal')?.classList.contains('active')) {
        endSectorMapWaypointPlacement();
        return;
    }
    const c = document.getElementById('sectorCanvas');
    if (!c || e.target !== c) return;
    const px = eventToSectorCanvasPixel(e);
    if (!px) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    const { latitude, longitude } = canvasPixelToSectorLatLon(px.x, px.y);
    if (!isFinite(latitude) || !isFinite(longitude)) {
        alert('Could not read coordinates at this position.');
        endSectorMapWaypointPlacement();
        return;
    }
    endSectorMapWaypointPlacement();
    document.getElementById('waypointName').value = '';
    populateAddWaypointDmsFromDecimal(latitude, longitude);
    delete document.getElementById('addWaypointForm').dataset.editingWaypointId;
    document.getElementById('addWaypointTitle').textContent = 'Add Waypoint';
    openModal('addWaypointModal');
    setTimeout(() => document.getElementById('waypointName')?.focus(), 100);
}

function ensureSectorMapCanvasExtras() {
    const c = document.getElementById('sectorCanvas');
    if (!c || c.dataset.sectorMapExtrasBound === '1') return;
    c.dataset.sectorMapExtrasBound = '1';
    c.addEventListener('mousedown', sectorCanvasMeasurementLabelMousedownCapture, true);
    c.addEventListener('mousedown', sectorCanvasDeleteModeMouseDownCapture, true);
    c.addEventListener('mousedown', sectorCanvasEditModeMouseDownCapture, true);
    c.addEventListener('mousedown', sectorCanvasPlacementMouseDownCapture, true);
}

function ensureVisualizationCanvasContextMenu() {
    const vc = document.getElementById('visualizationCanvas');
    if (!vc || vc.dataset.sectorMapVizContextBound === '1') return;
    vc.dataset.sectorMapVizContextBound = '1';
    vc.addEventListener('contextmenu', function(e) {
        if (!document.getElementById('editSectorModal')?.classList.contains('active')) return;
        if (sectorMapWaypointDeleteActive || sectorMapWaypointPlacementActive || sectorMapWaypointEditActive) return;
        e.preventDefault();
        hideSectorMapContextMenu();
        showSectorMapContextMenu(e.clientX, e.clientY);
    });
}

// Clean up invalid routes (remove routes with missing waypoints)
function cleanupInvalidRoutes() {
    const validWaypointIds = new Set(waypoints.map(wp => wp && wp.id).filter(id => id));
    
    routes = routes.filter(route => {
        if (!route || !route.waypointIds || !Array.isArray(route.waypointIds)) {
            return false; // Remove invalid route objects
        }
        
        // Filter out invalid waypoint IDs
        route.waypointIds = route.waypointIds.filter(id => validWaypointIds.has(id));
        
        // Keep route only if it has at least 2 valid waypoints
        return route.waypointIds.length >= 2;
    });
}

function syncBoundariesFromAtcSectors() {
    boundaries = [];
    atcSectors.forEach(s => {
        if (!s || !s.boundary || !s.boundary.points || s.boundary.points.length < 2) return;
        boundaries.push(s.boundary);
    });
}

function migrateLegacySectorToAtcSectors(sector) {
    const arr = [];
    const bs = Array.isArray(sector.boundaries) ? sector.boundaries : [];
    const vlRaw = sector.verticalLimits && typeof sector.verticalLimits === 'object' ? sector.verticalLimits : null;
    const vl = vlRaw ? {
        topFl: parseInt(vlRaw.topFl, 10),
        bottomFl: parseInt(vlRaw.bottomFl, 10),
        transitionFl: parseInt(vlRaw.transitionFl, 10)
    } : null;
    const defaultVl = { topFl: 450, bottomFl: 0, transitionFl: 60 };
    const effectiveVl = (vl && Number.isFinite(vl.topFl) && Number.isFinite(vl.bottomFl) && Number.isFinite(vl.transitionFl))
        ? vl
        : defaultVl;
    if (bs.length) {
        bs.forEach((b, i) => {
            if (!b || !b.points || !Array.isArray(b.points) || b.points.length < 2) return;
            const bid = b.id || (Date.now().toString() + '_b_' + i);
            arr.push({
                id: Date.now().toString() + '_atc_' + i + '_' + Math.random().toString(36).slice(2, 9),
                name: `ATC Sector ${i + 1}`,
                boundary: { id: bid, points: JSON.parse(JSON.stringify(b.points)) },
                verticalLimits: { topFl: effectiveVl.topFl, bottomFl: effectiveVl.bottomFl, transitionFl: effectiveVl.transitionFl }
            });
        });
    }
    return arr;
}

function getBoundariesFromSectorForSimulation(sector) {
    if (!sector) return [];
    if (Array.isArray(sector.atcSectors) && sector.atcSectors.length) {
        const out = [];
        sector.atcSectors.forEach(s => {
            if (!s || !s.boundary || !s.boundary.points || s.boundary.points.length < 2) return;
            out.push(s.boundary);
        });
        return out;
    }
    return sector.boundaries || [];
}

function parseBoundaryTextToPoints(boundaryText) {
    const lines = (boundaryText || '').trim().split('\n').filter(line => line.trim());
    const points = [];
    const errors = [];
    if (lines.length < 2) {
        errors.push('Boundary must have at least 2 points');
        return { points, errors };
    }
    lines.forEach((line, index) => {
        const parsed = parseBoundaryPointLine(line);
        if (parsed.error) {
            errors.push(`Line ${index + 1}: ${parsed.error}`);
            return;
        }
        if (typeof parsed.latitude !== 'number' || typeof parsed.longitude !== 'number' ||
            isNaN(parsed.latitude) || isNaN(parsed.longitude) ||
            !isFinite(parsed.latitude) || !isFinite(parsed.longitude)) {
            errors.push(`Line ${index + 1}: Invalid coordinates for "${parsed.name}"`);
            return;
        }
        points.push({ name: parsed.name, latitude: parsed.latitude, longitude: parsed.longitude });
    });
    if (points.length < 2) errors.push('Boundary must have at least 2 valid points');
    return { points, errors };
}

// Load sector data
function loadSectorData(sectorId) {
    const sectors = getSectors();
    const sector = sectors.find(s => s.id === sectorId);
    
    if (sector) {
        // Load waypoints and routes
        waypoints = (sector.waypoints || []).filter(wp => 
            wp && 
            typeof wp.latitude === 'number' && 
            typeof wp.longitude === 'number' &&
            !isNaN(wp.latitude) && 
            !isNaN(wp.longitude) &&
            isFinite(wp.latitude) && 
            isFinite(wp.longitude)
        );
        routes = sector.routes || [];
        if (Array.isArray(sector.atcSectors) && sector.atcSectors.length) {
            atcSectors = JSON.parse(JSON.stringify(sector.atcSectors));
        } else {
            atcSectors = migrateLegacySectorToAtcSectors(sector);
        }
        syncBoundariesFromAtcSectors();
        currentSectorId = sectorId;
        const firstVl = atcSectors[0] && atcSectors[0].verticalLimits;
        currentSectorVerticalLimits = (firstVl && Number.isFinite(firstVl.topFl))
            ? {
                topFl: parseInt(firstVl.topFl, 10),
                bottomFl: parseInt(firstVl.bottomFl, 10),
                transitionFl: parseInt(firstVl.transitionFl, 10)
            }
            : ((sector.verticalLimits && typeof sector.verticalLimits === 'object')
                ? {
                    topFl: parseInt(sector.verticalLimits.topFl, 10),
                    bottomFl: parseInt(sector.verticalLimits.bottomFl, 10),
                    transitionFl: parseInt(sector.verticalLimits.transitionFl, 10)
                }
                : null);
        currentSectorAirports = Array.isArray(sector.airports) ? JSON.parse(JSON.stringify(sector.airports)) : [];
        // Backfill parsed airport/runway coordinates (for older saves)
        if (Array.isArray(currentSectorAirports) && currentSectorAirports.length) {
            currentSectorAirports.forEach(ap => {
                if (!ap) return;
                if ((!isFinite(ap.arpLat) || !isFinite(ap.arpLon)) && ap.arpCoord) {
                    const parsed = parseCoordinateSegment(normalizeCoordSeg(ap.arpCoord));
                    if (parsed) { ap.arpLat = parsed.latitude; ap.arpLon = parsed.longitude; ap.arpCoord = normalizeCoordSeg(ap.arpCoord); }
                }
                const runways = Array.isArray(ap.runways) ? ap.runways : [];
                runways.forEach(rw => {
                    if (!rw) return;
                    const a = rw.endA;
                    const b = rw.endB;
                    if (a && (!isFinite(a.lat) || !isFinite(a.lon)) && a.coord) {
                        const pa = parseCoordinateSegment(normalizeCoordSeg(a.coord));
                        if (pa) { a.lat = pa.latitude; a.lon = pa.longitude; a.coord = normalizeCoordSeg(a.coord); }
                    }
                    if (b && (!isFinite(b.lat) || !isFinite(b.lon)) && b.coord) {
                        const pb = parseCoordinateSegment(normalizeCoordSeg(b.coord));
                        if (pb) { b.lat = pb.latitude; b.lon = pb.longitude; b.coord = normalizeCoordSeg(b.coord); }
                    }
                });
            });
        }
        expandedSectorAirportIds = new Set();
        
        // Clean up invalid routes
        cleanupInvalidRoutes();

        try { clearSectorMapMeasurements(); } catch (eClr) {}
        
        document.getElementById('editSectorTitle').textContent = `Edit Airspace: ${sector.name}`;
        
        updateCentreWaypoint();
        renderWaypointsList();
        renderRoutesList();
        renderBoundariesList();

        // Preserve user pan/zoom when switching airspace; use Center to fit.
        try {
            drawCanvas();
        } catch (error) {
            console.error('Error loading sector data:', error);
            zoomLevel = 1.0;
            panX = 0;
            panY = 0;
            drawCanvas();
        }
        refreshEditSectorBaseline();
    }
}

// Render waypoints list
function renderWaypointsList(filter = null) {
    const container = document.getElementById('waypointsContainer');
    
    // Get filter from input if not provided
    if (filter === null) {
        const searchInput = document.getElementById('waypointSearch');
        filter = searchInput ? searchInput.value.trim() : '';
    }
    
    // Filter waypoints based on search term
    const filteredWaypoints = waypoints.filter(waypoint => {
        if (!filter) return true;
        const searchLower = filter.toLowerCase();
        return waypoint.name && waypoint.name.toLowerCase().includes(searchLower);
    });
    
    if (filteredWaypoints.length === 0) {
        container.innerHTML = '<div style="color: rgba(245, 247, 250, 0.5); font-size: 0.8rem;">No waypoints' + (filter ? ' matching "' + filter + '"' : '') + '</div>';
        return;
    }
    
    container.innerHTML = filteredWaypoints.map(waypoint => {
        const latDMS = decimalToDMS(waypoint.latitude, true);
        const lonDMS = decimalToDMS(waypoint.longitude, false);
        const latStr = formatDMS(latDMS, true);
        const lonStr = formatDMS(lonDMS, false);
        
        return `
            <div class="waypoint-item">
                <div class="waypoint-info">
                    <span class="waypoint-name">${waypoint.name}</span>
                    <span class="waypoint-coords">${latStr} ${lonStr}</span>
                </div>
                <div class="waypoint-actions">
                    <button class="edit-waypoint-btn" data-waypoint-id="${waypoint.id}">Edit</button>
                    <button class="delete-waypoint-btn" data-waypoint-id="${waypoint.id}">Delete</button>
                </div>
            </div>
        `;
    }).join('');
    
    // Add edit handlers
    document.querySelectorAll('.edit-waypoint-btn').forEach(btn => {
        btn.addEventListener('click', function() {
            const waypointId = this.dataset.waypointId;
            editWaypoint(waypointId);
        });
    });
    
    // Add delete handlers
    document.querySelectorAll('.delete-waypoint-btn').forEach(btn => {
        btn.addEventListener('click', function() {
            const waypointId = this.dataset.waypointId;
            if (confirm('Delete this waypoint? Routes using it will be affected.')) {
                deleteWaypoint(waypointId);
            }
        });
    });
}

// Render routes list
function renderRoutesList(filter = null) {
    const container = document.getElementById('routesContainer');
    
    // Get filter from input if not provided
    if (filter === null) {
        const searchInput = document.getElementById('routeSearch');
        filter = searchInput ? searchInput.value.trim() : '';
    }
    
    // Filter out invalid routes
    let validRoutes = routes.filter(route => 
        route && 
        route.name && 
        Array.isArray(route.waypointIds) &&
        route.waypointIds.length >= 2
    );
    
    // Filter routes based on search term
    if (filter) {
        const searchLower = filter.toLowerCase();
        validRoutes = validRoutes.filter(route => {
            // Check route name
            if (route.name && route.name.toLowerCase().includes(searchLower)) {
                return true;
            }
            // Check waypoint names in route
            const waypointNames = route.waypointIds.map(id => {
                const wp = waypoints.find(w => w && w.id === id);
                return wp && wp.name ? wp.name.toLowerCase() : '';
            }).join(' ');
            return waypointNames.includes(searchLower);
        });
    }
    
    if (validRoutes.length === 0) {
        container.innerHTML = '<div style="color: rgba(245, 247, 250, 0.5); font-size: 0.8rem;">No routes' + (filter ? ' matching "' + filter + '"' : '') + '</div>';
        return;
    }
    
    container.innerHTML = validRoutes.map(route => {
        const waypointNames = route.waypointIds.map(id => {
            const wp = waypoints.find(w => w && w.id === id);
            return wp && wp.name ? wp.name : '?';
        }).filter(name => name !== '?').join(' → ');
        
        // Skip routes with all invalid waypoints
        if (!waypointNames || waypointNames.split(' → ').length < 2) {
            return '';
        }
        
        return `
            <div class="route-item">
                <div class="route-info">
                    <span class="route-name">${route.name || 'Unnamed'}</span>
                    <span class="route-waypoints">${waypointNames}</span>
                </div>
                <div class="route-actions">
                    <button class="edit-route-btn" data-route-id="${route.id}">Edit</button>
                    <button class="delete-route-btn" data-route-id="${route.id}">Delete</button>
                </div>
            </div>
        `;
    }).filter(html => html).join(''); // Filter out empty strings
    
    // Add edit handlers
    document.querySelectorAll('.edit-route-btn').forEach(btn => {
        btn.addEventListener('click', function() {
            const routeId = this.dataset.routeId;
            editRoute(routeId);
        });
    });
    
    // Add delete handlers
    document.querySelectorAll('.delete-route-btn').forEach(btn => {
        btn.addEventListener('click', function() {
            const routeId = this.dataset.routeId;
            if (confirm('Delete this route?')) {
                deleteRoute(routeId);
            }
        });
    });
}

// Render ATC sectors list (main editor bottom panel)
function renderBoundariesList(filter = null) {
    const container = document.getElementById('boundariesContainer');
    if (!container) return;
    if (filter === null) {
        const searchInput = document.getElementById('boundarySearch');
        filter = searchInput ? searchInput.value.trim() : '';
    }
    let list = (atcSectors || []).filter(s => s && s.name);
    if (filter) {
        const searchLower = filter.toLowerCase();
        list = list.filter(s => (s.name || '').toLowerCase().includes(searchLower));
    }
    if (list.length === 0) {
        container.innerHTML = '<div style="color: rgba(245, 247, 250, 0.5); font-size: 0.8rem;">No ATC sectors' + (filter ? ' matching "' + filter + '"' : '') + '. Use <b>ATC Sectors</b> to add one.</div>';
        return;
    }
    container.innerHTML = list.map(s => {
        const vl = s.verticalLimits || {};
        const flTxt = (Number.isFinite(vl.topFl) && Number.isFinite(vl.bottomFl))
            ? `FL ${String(vl.bottomFl).padStart(3, '0')}–${String(vl.topFl).padStart(3, '0')}`
            : '—';
        const nPts = (s.boundary && s.boundary.points) ? s.boundary.points.length : 0;
        return `
            <div class="boundary-item">
                <div class="boundary-info">
                    <span class="boundary-points">${escapeHtml(s.name)}</span>
                    <span class="boundary-count" style="font-size: 0.75rem; color: rgba(245, 247, 250, 0.6);">${flTxt} · ${nPts} pts</span>
                </div>
                <div class="boundary-actions">
                    <button type="button" class="edit-atc-sector-btn" data-atc-sector-id="${escapeHtml(s.id)}">Edit</button>
                    <button type="button" class="delete-atc-sector-btn" data-atc-sector-id="${escapeHtml(s.id)}">Delete</button>
                </div>
            </div>
        `;
    }).join('');
    document.querySelectorAll('.edit-atc-sector-btn').forEach(btn => {
        btn.addEventListener('click', function() {
            openAtcSectorsModalForEdit(this.dataset.atcSectorId);
        });
    });
    document.querySelectorAll('.delete-atc-sector-btn').forEach(btn => {
        btn.addEventListener('click', function() {
            const id = this.dataset.atcSectorId;
            if (confirm('Delete this ATC sector?')) deleteAtcSectorById(id);
        });
    });
}

// Edit waypoint
function editWaypoint(waypointId) {
    const waypoint = waypoints.find(w => w.id === waypointId);
    if (!waypoint) return;
    
    // Populate form with waypoint data
    document.getElementById('waypointName').value = waypoint.name;
    populateAddWaypointDmsFromDecimal(waypoint.latitude, waypoint.longitude);
    
    // Store waypoint ID for editing
    document.getElementById('addWaypointForm').dataset.editingWaypointId = waypointId;
    document.getElementById('addWaypointTitle').textContent = 'Edit Waypoint';
    
    openModal('addWaypointModal');
}

// Reset route form to initial state
function resetRouteForm() {
    const container = document.getElementById('routeWaypointsContainer');
    container.innerHTML = `
        <div class="waypoint-input-group">
            <input type="text" class="route-waypoint-input form-input" placeholder="Type waypoint name..." autocomplete="off">
            <div class="autocomplete-suggestions" style="display: none;"></div>
            <div class="waypoint-error" style="display: none; color: #ff4444; font-size: 0.8rem; margin-top: 0.25rem;">No match</div>
        </div>
    `;
    document.getElementById('routeName').value = '';
    delete document.getElementById('addRouteForm').dataset.editingRouteId;
    const modalTitle = document.querySelector('#addRouteModal .modal-header h2');
    if (modalTitle) {
        modalTitle.textContent = 'Add Route';
    }
    setupRouteWaypointInputs();
}

// Setup autocomplete for route waypoint inputs
function setupRouteWaypointInputs() {
    const inputs = document.querySelectorAll('.route-waypoint-input');
    inputs.forEach(input => {
        // Check if already set up
        if (input.dataset.autocompleteSetup === 'true') {
            return;
        }
        setupAutocomplete(input);
        input.dataset.autocompleteSetup = 'true';
    });
}

// Setup autocomplete for a single input
function setupAutocomplete(input) {
    let selectedIndex = -1;
    let suggestions = [];
    
    input.addEventListener('input', function() {
        const value = this.value.trim();
        const suggestionsDiv = this.parentElement.querySelector('.autocomplete-suggestions');
        const errorDiv = this.parentElement.querySelector('.waypoint-error');
        
        if (!value) {
            suggestionsDiv.style.display = 'none';
            errorDiv.style.display = 'none';
            this.dataset.waypointId = '';
            return;
        }
        
        // Filter waypoints by name
        suggestions = waypoints.filter(wp => 
            wp && wp.name && wp.name.toLowerCase().includes(value.toLowerCase())
        );
        
        if (suggestions.length === 0) {
            suggestionsDiv.style.display = 'none';
            errorDiv.style.display = 'block';
            this.dataset.waypointId = '';
            return;
        }
        
        errorDiv.style.display = 'none';
        
        // Show suggestions
        suggestionsDiv.innerHTML = suggestions.map((wp, index) => 
            `<div class="autocomplete-suggestion" data-index="${index}" data-waypoint-id="${wp.id}">${wp.name}</div>`
        ).join('');
        suggestionsDiv.style.display = 'block';
        selectedIndex = -1;
    });
    
    input.addEventListener('keydown', function(e) {
        const suggestionsDiv = this.parentElement.querySelector('.autocomplete-suggestions');
        const suggestions = suggestionsDiv.querySelectorAll('.autocomplete-suggestion');
        
        if (e.key === 'ArrowDown') {
            e.preventDefault();
            selectedIndex = Math.min(selectedIndex + 1, suggestions.length - 1);
            suggestions.forEach((s, i) => {
                s.classList.toggle('selected', i === selectedIndex);
            });
        } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            selectedIndex = Math.max(selectedIndex - 1, -1);
            suggestions.forEach((s, i) => {
                s.classList.toggle('selected', i === selectedIndex);
            });
        } else if (e.key === 'Enter') {
            e.preventDefault();
            if (selectedIndex >= 0 && suggestions[selectedIndex]) {
                selectWaypoint(this, suggestions[selectedIndex].dataset.waypointId, suggestions[selectedIndex].textContent);
            } else if (suggestions.length === 1) {
                selectWaypoint(this, suggestions[0].dataset.waypointId, suggestions[0].textContent);
            }
        } else if (e.key === 'Escape') {
            suggestionsDiv.style.display = 'none';
        }
    });
    
    // Click on suggestion
    input.addEventListener('focus', function() {
        const value = this.value.trim();
        if (value && this.parentElement.querySelector('.autocomplete-suggestions').children.length > 0) {
            this.parentElement.querySelector('.autocomplete-suggestions').style.display = 'block';
        }
    });
    
    // Close suggestions when clicking outside
    document.addEventListener('click', function(e) {
        if (!input.contains(e.target) && !input.parentElement.querySelector('.autocomplete-suggestions').contains(e.target)) {
            input.parentElement.querySelector('.autocomplete-suggestions').style.display = 'none';
        }
    });
    
    // Handle suggestion clicks
    input.parentElement.addEventListener('click', function(e) {
        if (e.target.classList.contains('autocomplete-suggestion')) {
            selectWaypoint(input, e.target.dataset.waypointId, e.target.textContent);
        }
    });
}

function selectWaypoint(input, waypointId, waypointName) {
    input.value = waypointName;
    input.dataset.waypointId = waypointId;
    input.parentElement.querySelector('.autocomplete-suggestions').style.display = 'none';
    input.parentElement.querySelector('.waypoint-error').style.display = 'none';
}

// Add new waypoint input field
function addWaypointInputField() {
    const container = document.getElementById('routeWaypointsContainer');
    const newGroup = document.createElement('div');
    newGroup.className = 'waypoint-input-group';
    newGroup.innerHTML = `
        <input type="text" class="route-waypoint-input form-input" placeholder="Type waypoint name..." autocomplete="off">
        <div class="autocomplete-suggestions" style="display: none;"></div>
        <div class="waypoint-error" style="display: none; color: #ff4444; font-size: 0.8rem; margin-top: 0.25rem;">No match</div>
    `;
    container.appendChild(newGroup);
    setupAutocomplete(newGroup.querySelector('.route-waypoint-input'));
}

// Edit route
function editRoute(routeId) {
    const route = routes.find(r => r && r.id === routeId);
    if (!route) return;
    
    // Reset form first
    resetRouteForm();
    
    // Populate route name
    document.getElementById('routeName').value = route.name || '';
    
    // Populate waypoint inputs
    const container = document.getElementById('routeWaypointsContainer');
    container.innerHTML = '';
    
    route.waypointIds.forEach((waypointId, index) => {
        const waypoint = waypoints.find(w => w && w.id === waypointId);
        if (waypoint) {
            const newGroup = document.createElement('div');
            newGroup.className = 'waypoint-input-group';
            newGroup.innerHTML = `
                <input type="text" class="route-waypoint-input form-input" placeholder="Type waypoint name..." autocomplete="off" value="${waypoint.name}" data-waypoint-id="${waypoint.id}">
                <div class="autocomplete-suggestions" style="display: none;"></div>
                <div class="waypoint-error" style="display: none; color: #ff4444; font-size: 0.8rem; margin-top: 0.25rem;">No match</div>
            `;
            container.appendChild(newGroup);
            setupAutocomplete(newGroup.querySelector('.route-waypoint-input'));
        }
    });
    
    // Add one empty field if route has waypoints
    if (route.waypointIds.length > 0) {
        addWaypointInputField();
    }
    
    // Store route ID for editing
    document.getElementById('addRouteForm').dataset.editingRouteId = routeId;
    const modalTitle = document.querySelector('#addRouteModal .modal-header h2');
    if (modalTitle) {
        modalTitle.textContent = 'Edit Route';
    }
    
    openModal('addRouteModal');
}

// Delete waypoint
function deleteWaypoint(waypointId) {
    const waypoint = waypoints.find(w => w && w.id === waypointId);
    const wasCentre = waypoint && isCenterWaypointName(waypoint.name);
    
    waypoints = waypoints.filter(w => w && w.id !== waypointId);
    
    // Clean up routes that reference this waypoint
    cleanupInvalidRoutes();
    
    // Update CENTRE waypoint if it was deleted
    if (wasCentre) {
        updateCentreWaypoint();
    }
    
    renderWaypointsList();
    renderRoutesList();
    renderBoundariesList();

    try {
        drawCanvas();
    } catch (error) {
        console.error('Error deleting waypoint:', error);
        drawCanvas();
    }
}

// Delete route
function deleteRoute(routeId) {
    routes = routes.filter(r => r && r.id !== routeId);
    renderRoutesList();
    
    // Safe canvas redraw
    try {
        drawCanvas();
    } catch (error) {
        console.error('Error deleting route:', error);
        drawCanvas();
    }
}

function clearAtcSectorForm(options = {}) {
    const keepFeedback = !!(options && options.keepFeedback);
    const eid = document.getElementById('atcSectorEditingId');
    if (eid) eid.value = '';
    const n = document.getElementById('atcSectorNameInput');
    if (n) n.value = '';
    const t = document.getElementById('atcBoundaryText');
    if (t) t.value = '';
    ['atcSectorVerticalTopFl', 'atcSectorVerticalBottomFl', 'atcSectorVerticalTransitionFl'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.value = '';
    });
    if (!keepFeedback) {
        const res = document.getElementById('atcSectorFormResults');
        if (res) res.style.display = 'none';
    }
    const title = document.getElementById('atcSectorsModalTitle');
    if (title) title.textContent = 'ATC Sectors';
}

function renderAtcSectorsExistingInModal() {
    const el = document.getElementById('atcSectorsExistingList');
    if (!el) return;
    if (!atcSectors.length) {
        el.innerHTML = '<div class="hint-text">None yet. Fill the form above and click Save ATC Sector.</div>';
        return;
    }
    el.innerHTML = atcSectors.map(s => {
        const vl = s.verticalLimits || {};
        const fl = (Number.isFinite(vl.topFl) && Number.isFinite(vl.bottomFl))
            ? `TOP ${String(vl.topFl).padStart(3, '0')} BOTTOM ${String(vl.bottomFl).padStart(3, '0')} TR ${String(vl.transitionFl || 0).padStart(3, '0')}`
            : '';
        const nPts = (s.boundary && s.boundary.points) ? s.boundary.points.length : 0;
        return `
            <div class="boundary-item" style="margin-bottom: 0.5rem;">
                <div class="boundary-info">
                    <span class="boundary-points">${escapeHtml(s.name)}</span>
                    <span class="boundary-count" style="font-size: 0.75rem; color: rgba(245, 247, 250, 0.6);">${fl} · ${nPts} pts</span>
                </div>
                <div class="boundary-actions">
                    <button type="button" class="btn btn-tertiary atc-existing-edit" data-atc-sector-id="${escapeHtml(s.id)}">Edit</button>
                    <button type="button" class="btn btn-tertiary atc-existing-delete" data-atc-sector-id="${escapeHtml(s.id)}">Delete</button>
                </div>
            </div>
        `;
    }).join('');
    el.querySelectorAll('.atc-existing-edit').forEach(b => {
        b.addEventListener('click', () => openAtcSectorsModalForEdit(b.dataset.atcSectorId));
    });
    el.querySelectorAll('.atc-existing-delete').forEach(b => {
        b.addEventListener('click', () => {
            if (confirm('Delete this ATC sector?')) deleteAtcSectorById(b.dataset.atcSectorId);
        });
    });
}

function openAtcSectorsModal() {
    if (!currentSectorId) {
        alert('Please select an airspace first');
        return;
    }
    clearAtcSectorForm();
    renderAtcSectorsExistingInModal();
    openModal('atcSectorsModal');
}

function openAtcSectorsModalForEdit(atcSectorId) {
    const s = atcSectors.find(x => x && x.id === atcSectorId);
    if (!s) return;
    const eid = document.getElementById('atcSectorEditingId');
    if (eid) eid.value = s.id;
    const n = document.getElementById('atcSectorNameInput');
    if (n) n.value = s.name || '';
    const ta = document.getElementById('atcBoundaryText');
    if (ta) {
        if (s.boundary && s.boundary.points && s.boundary.points.length) {
            ta.value = s.boundary.points.map(point => {
                const latDMS = decimalToDMS(point.latitude, true);
                const lonDMS = decimalToDMS(point.longitude, false);
                const latStr = formatDMS(latDMS, true).replace(/\s/g, '');
                const lonStr = formatDMS(lonDMS, false).replace(/\s/g, '');
                return `${point.name || 'WP'} ${latStr} ${lonStr}`;
            }).join('\n');
        } else {
            ta.value = '';
        }
    }
    const vl = s.verticalLimits || {};
    const topEl = document.getElementById('atcSectorVerticalTopFl');
    const botEl = document.getElementById('atcSectorVerticalBottomFl');
    const trEl = document.getElementById('atcSectorVerticalTransitionFl');
    if (topEl) topEl.value = Number.isFinite(vl.topFl) ? String(vl.topFl).padStart(3, '0') : '';
    if (botEl) botEl.value = Number.isFinite(vl.bottomFl) ? String(vl.bottomFl).padStart(3, '0') : '';
    if (trEl) trEl.value = Number.isFinite(vl.transitionFl) ? String(vl.transitionFl).padStart(3, '0') : '';
    const title = document.getElementById('atcSectorsModalTitle');
    if (title) title.textContent = 'Edit ATC Sector';
    const res = document.getElementById('atcSectorFormResults');
    if (res) res.style.display = 'none';
    renderAtcSectorsExistingInModal();
    openModal('atcSectorsModal');
}

function deleteAtcSectorById(id) {
    atcSectors = atcSectors.filter(s => s && s.id !== id);
    syncBoundariesFromAtcSectors();
    const firstVl = atcSectors[0] && atcSectors[0].verticalLimits;
    currentSectorVerticalLimits = (firstVl && Number.isFinite(firstVl.topFl))
        ? { topFl: firstVl.topFl, bottomFl: firstVl.bottomFl, transitionFl: firstVl.transitionFl }
        : null;
    renderBoundariesList();
    renderAtcSectorsExistingInModal();
    try { drawCanvas(); } catch (e) {}
}

/** Parse form, validate, create/update atcSectors entry; refresh map and lists. */
function saveAtcSectorFromForm() {
    const name = (document.getElementById('atcSectorNameInput')?.value || '').trim();
    const boundaryText = (document.getElementById('atcBoundaryText')?.value || '').trim();
    const editingId = (document.getElementById('atcSectorEditingId')?.value || '').trim();
    const top = parseFl3(document.getElementById('atcSectorVerticalTopFl')?.value);
    const bottom = parseFl3(document.getElementById('atcSectorVerticalBottomFl')?.value);
    const transition = parseFl3(document.getElementById('atcSectorVerticalTransitionFl')?.value);

    const res = document.getElementById('atcSectorFormResults');
    const okEl = document.getElementById('atcSectorFormSuccess');
    const errEl = document.getElementById('atcSectorFormErrors');

    if (!name) {
        alert('Please enter an ATC sector name.');
        return false;
    }
    if (top == null || bottom == null || transition == null) {
        alert('Please enter TOP, BOTTOM and TRANSITION FL as 1–3 digit numbers (e.g. 450, 000, 060).');
        return false;
    }
    if (top < bottom) {
        alert('TOP must be greater than or equal to BOTTOM.');
        return false;
    }

    const { points, errors } = parseBoundaryTextToPoints(boundaryText);
    if (errors.length) {
        if (res) res.style.display = 'block';
        if (okEl) okEl.textContent = '';
        if (errEl) errEl.innerHTML = errors.map(e => escapeHtml(e)).join('<br>');
        return false;
    }

    const verticalLimits = { topFl: top, bottomFl: bottom, transitionFl: transition };
    if (editingId) {
        const idx = atcSectors.findIndex(s => s && s.id === editingId);
        if (idx === -1) {
            alert('ATC sector not found.');
            return false;
        }
        const prev = atcSectors[idx];
        atcSectors[idx] = {
            ...prev,
            name,
            boundary: {
                id: (prev.boundary && prev.boundary.id) ? prev.boundary.id : newSectorEntityId('bd'),
                points
            },
            verticalLimits
        };
    } else {
        atcSectors.push({
            id: newSectorEntityId('atc'),
            name,
            boundary: { id: newSectorEntityId('bd'), points },
            verticalLimits
        });
    }

    syncBoundariesFromAtcSectors();
    const firstVl = atcSectors[0] && atcSectors[0].verticalLimits;
    if (firstVl && Number.isFinite(firstVl.topFl)) {
        currentSectorVerticalLimits = {
            topFl: firstVl.topFl,
            bottomFl: firstVl.bottomFl,
            transitionFl: firstVl.transitionFl
        };
    }

    renderBoundariesList();
    renderAtcSectorsExistingInModal();
    try { drawCanvas(); } catch (e) {}

    if (res) res.style.display = 'block';
    if (okEl) okEl.textContent = editingId ? 'ATC sector updated.' : 'ATC sector saved.';
    if (errEl) errEl.textContent = '';
    clearAtcSectorForm({ keepFeedback: true });
    renderAtcSectorsExistingInModal();
    return true;
}

// Legacy: boundary id referred to nested boundary inside an ATC sector
function editBoundary(boundaryId) {
    const s = atcSectors.find(x => x.boundary && x.boundary.id === boundaryId);
    if (s) openAtcSectorsModalForEdit(s.id);
}

function deleteBoundary(boundaryId) {
    const s = atcSectors.find(x => x.boundary && x.boundary.id === boundaryId);
    if (s && confirm('Delete this ATC sector?')) deleteAtcSectorById(s.id);
}

function refreshEditSectorBaseline() {
    if (!currentSectorId) {
        editSectorBaselineJson = null;
        return;
    }
    const sectors = getSectors();
    const sectorMeta = sectors.find(s => s && String(s.id) === String(currentSectorId));
    const name = sectorMeta ? String(sectorMeta.name || '') : '';
    const description = sectorMeta ? String(sectorMeta.description != null ? sectorMeta.description : '') : '';
    try {
        editSectorBaselineJson = JSON.stringify({
            id: String(currentSectorId),
            name,
            description,
            waypoints: JSON.parse(JSON.stringify(waypoints)),
            routes: JSON.parse(JSON.stringify(routes)),
            atcSectors: JSON.parse(JSON.stringify(atcSectors)),
            airports: JSON.parse(JSON.stringify(currentSectorAirports || []))
        });
    } catch (e) {
        editSectorBaselineJson = null;
    }
}

function isEditSectorDirty() {
    if (!currentSectorId || editSectorBaselineJson == null) return false;
    const sectors = getSectors();
    const sectorMeta = sectors.find(s => s && String(s.id) === String(currentSectorId));
    const name = sectorMeta ? String(sectorMeta.name || '') : '';
    const description = sectorMeta ? String(sectorMeta.description != null ? sectorMeta.description : '') : '';
    let cur;
    try {
        cur = JSON.stringify({
            id: String(currentSectorId),
            name,
            description,
            waypoints: JSON.parse(JSON.stringify(waypoints)),
            routes: JSON.parse(JSON.stringify(routes)),
            atcSectors: JSON.parse(JSON.stringify(atcSectors)),
            airports: JSON.parse(JSON.stringify(currentSectorAirports || []))
        });
    } catch (e) {
        return true;
    }
    return cur !== editSectorBaselineJson;
}

function tryCloseEditSectorModal() {
    if (!isEditSectorDirty()) {
        closeModal('editSectorModal');
        editSectorBaselineJson = null;
        return;
    }
    openModal('editSectorUnsavedChangesModal');
}

// Save sector data
function saveSectorData(options) {
    const opts = options && typeof options === 'object' ? options : {};
    const suppressSuccessAlert = !!opts.suppressSuccessAlert;
    if (!currentSectorId) {
        alert('Please select a sector first');
        return false;
    }

    // Clean up invalid routes before saving
    cleanupInvalidRoutes();

    // Filter out invalid waypoints before saving
    const validWaypoints = waypoints.filter(wp =>
        wp &&
        typeof wp.latitude === 'number' &&
        typeof wp.longitude === 'number' &&
        !isNaN(wp.latitude) &&
        !isNaN(wp.longitude) &&
        isFinite(wp.latitude) &&
        isFinite(wp.longitude) &&
        wp.name &&
        typeof wp.name === 'string'
    );

    // Filter out invalid routes before saving
    const validRoutes = routes.filter(route =>
        route &&
        route.name &&
        Array.isArray(route.waypointIds) &&
        route.waypointIds.length >= 2
    );

    const sectors = getSectors();
    const sectorIndex = sectors.findIndex(s => s.id === currentSectorId);

    if (sectorIndex === -1) {
        alert('Could not find airspace to save.');
        return false;
    }

    const validAtcSectors = atcSectors.filter(s =>
        s &&
        (s.name || '').toString().trim() &&
        s.boundary &&
        Array.isArray(s.boundary.points) &&
        s.boundary.points.length >= 2 &&
        s.boundary.points.every(point =>
            point &&
            typeof point.latitude === 'number' &&
            typeof point.longitude === 'number' &&
            isFinite(point.latitude) &&
            isFinite(point.longitude)
        ) &&
        s.verticalLimits &&
        Number.isFinite(s.verticalLimits.topFl) &&
        Number.isFinite(s.verticalLimits.bottomFl) &&
        Number.isFinite(s.verticalLimits.transitionFl)
    ).map(s => ({
        id: s.id,
        name: (s.name || '').toString().trim(),
        boundary: {
            id: s.boundary.id || newSectorEntityId('bd'),
            points: JSON.parse(JSON.stringify(s.boundary.points))
        },
        verticalLimits: {
            topFl: s.verticalLimits.topFl,
            bottomFl: s.verticalLimits.bottomFl,
            transitionFl: s.verticalLimits.transitionFl
        }
    }));

    sectors[sectorIndex].waypoints = JSON.parse(JSON.stringify(validWaypoints));
    sectors[sectorIndex].routes = JSON.parse(JSON.stringify(validRoutes));
    sectors[sectorIndex].atcSectors = JSON.parse(JSON.stringify(validAtcSectors));
    delete sectors[sectorIndex].boundaries;
    delete sectors[sectorIndex].verticalLimits;
    if (validAtcSectors[0] && validAtcSectors[0].verticalLimits) {
        currentSectorVerticalLimits = { ...validAtcSectors[0].verticalLimits };
    } else {
        currentSectorVerticalLimits = null;
    }
    if (Array.isArray(currentSectorAirports) && currentSectorAirports.length) {
        sectors[sectorIndex].airports = JSON.parse(JSON.stringify(currentSectorAirports));
    } else {
        delete sectors[sectorIndex].airports;
    }
    saveSectors(sectors);

    waypoints = validWaypoints;
    routes = validRoutes;
    atcSectors = JSON.parse(JSON.stringify(validAtcSectors));
    syncBoundariesFromAtcSectors();

    if (!suppressSuccessAlert) {
        alert(`Airspace "${sectors[sectorIndex].name}" data saved successfully!\n\nWaypoints: ${validWaypoints.length}\nRoutes: ${validRoutes.length}\nATC Sectors: ${validAtcSectors.length}`);
    }

    renderWaypointsList();
    renderRoutesList();
    renderBoundariesList();
    try { drawCanvas(); } catch (e) {}

    refreshEditSectorBaseline();
    return true;
}

function sectorLatLonToCanvas(lat, lon, effectiveOriginX, effectiveOriginY) {
    if (!isFinite(lat) || !isFinite(lon) || !isFinite(effectiveOriginX) || !isFinite(effectiveOriginY) || !isFinite(zoomLevel)) return null;
    let relLon = lon;
    let relLat = lat;
    if (centreWaypoint && isFinite(centreWaypoint.longitude) && isFinite(centreWaypoint.latitude)) {
        relLon = lon - centreWaypoint.longitude;
        relLat = lat - centreWaypoint.latitude;
    }
    const sectorLonScale = getSectorMapLonCosScale();
    const x = effectiveOriginX + relLon * zoomLevel * sectorLonScale;
    const y = effectiveOriginY - relLat * zoomLevel;
    if (!isFinite(x) || !isFinite(y)) return null;
    return { x, y };
}

function parseFl3(raw) {
    const s = (raw || '').toString().trim();
    if (!/^\d{1,3}$/.test(s)) return null;
    const n = parseInt(s, 10);
    if (!Number.isFinite(n)) return null;
    return Math.max(0, Math.min(500, n));
}

function syncVerticalLimitsModalFromState() {
    const topEl = document.getElementById('sectorVerticalTopFl');
    const botEl = document.getElementById('sectorVerticalBottomFl');
    const trEl = document.getElementById('sectorTransitionFl');
    const readoutEl = document.getElementById('verticalLimitsCurrentReadout');
    const v = currentSectorVerticalLimits;
    if (topEl) topEl.value = (v && Number.isFinite(v.topFl)) ? String(v.topFl).padStart(3, '0') : '';
    if (botEl) botEl.value = (v && Number.isFinite(v.bottomFl)) ? String(v.bottomFl).padStart(3, '0') : '';
    if (trEl) trEl.value = (v && Number.isFinite(v.transitionFl)) ? String(v.transitionFl).padStart(3, '0') : '';
    if (readoutEl) {
        if (v && Number.isFinite(v.topFl) && Number.isFinite(v.bottomFl) && Number.isFinite(v.transitionFl)) {
            readoutEl.innerHTML = `Current limits: <b>TOP</b> ${String(v.topFl).padStart(3, '0')} &nbsp; <b>BOTTOM</b> ${String(v.bottomFl).padStart(3, '0')} &nbsp; <b>TRANSITION</b> ${String(v.transitionFl).padStart(3, '0')}`;
        } else {
            readoutEl.textContent = 'Current limits: None';
        }
    }
}

function applyVerticalLimitsFromModal() {
    const top = parseFl3(document.getElementById('sectorVerticalTopFl')?.value);
    const bottom = parseFl3(document.getElementById('sectorVerticalBottomFl')?.value);
    const transition = parseFl3(document.getElementById('sectorTransitionFl')?.value);
    if (top == null || bottom == null || transition == null) {
        alert('Please enter TOP, BOTTOM and TRANSITION FL as 3-digit numbers.');
        return false;
    }
    if (top < bottom) {
        alert('TOP must be greater than or equal to BOTTOM.');
        return false;
    }
    currentSectorVerticalLimits = { topFl: top, bottomFl: bottom, transitionFl: transition };
    return true;
}

function normalizeAirportIcao(raw) {
    return (raw || '').toString().trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4);
}

function normalizePhraseology(raw) {
    return (raw || '').toString().trim().replace(/\s+/g, ' ').slice(0, 40);
}

function normalizeRunwayDesignator(raw) {
    return (raw || '').toString().trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4);
}

function normalizeCoordSeg(raw) {
    return (raw || '').toString().trim().toUpperCase().replace(/\s+/g, '');
}

function normalizeApproachName(raw) {
    return (raw || '')
        .toString()
        .trim()
        .toUpperCase()
        .replace(/[^A-Z0-9._-]/g, '')
        .slice(0, 16);
}

function normalizeWaypointToken(raw) {
    return (raw || '').toString().trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 10);
}

function parseApproachSequenceRaw(raw) {
    const s = (raw || '').toString().trim().toUpperCase().replace(/\s+/g, ' ');
    if (!s) return { legs: [], normalizedRaw: '' };
    const tokens = s.split(' ').map(t => t.trim()).filter(Boolean);

    const wpByName = new Map();
    (Array.isArray(waypoints) ? waypoints : []).forEach(wp => {
        const nm = (wp?.name || '').toString().trim().toUpperCase();
        if (nm) wpByName.set(nm, wp);
    });

    const transition = (currentSectorVerticalLimits && Number.isFinite(currentSectorVerticalLimits.transitionFl))
        ? Number(currentSectorVerticalLimits.transitionFl)
        : null;

    const legs = [];
    for (const tok of tokens) {
        const parts = tok.split('/');
        const wpName = normalizeWaypointToken(parts[0]);
        if (!wpName) return { error: `Invalid token "${tok}".` };
        if (!wpByName.has(wpName)) return { error: `Unknown waypoint "${wpName}". Add it to the sector waypoints first.` };

        let constraint = null;
        if (parts.length > 1) {
            const lvlRaw = (parts[1] || '').toString().trim();
            if (!/^\d{1,4}$/.test(lvlRaw)) return { error: `Invalid altitude/FL in "${tok}". Use digits only.` };
            const n = parseInt(lvlRaw, 10);
            if (!Number.isFinite(n) || n < 0) return { error: `Invalid altitude/FL in "${tok}".` };

            if (transition != null && Number.isFinite(transition)) {
                if (n >= transition) constraint = { kind: 'FL', fl: Math.max(0, Math.min(500, n)), raw: n };
                else constraint = { kind: 'ALT_FT', feet: n * 100, raw: n };
            } else {
                // If no transition level is set, keep a reasonable default:
                // - <=500 treat as FL, otherwise treat as feet.
                if (n <= 500) constraint = { kind: 'FL', fl: n, raw: n };
                else constraint = { kind: 'ALT_FT', feet: n, raw: n };
            }
        }

        legs.push({ wp: wpName, constraint });
    }
    return { legs, normalizedRaw: tokens.join(' ') };
}

function newSectorEntityId(prefix) {
    return `${prefix || 'id'}_${Date.now().toString()}_${Math.random().toString(16).slice(2)}`;
}

/** Snapshot for duplicate: persisted sector metadata + current editor state (includes unsaved changes). */
function buildSectorSnapshotFromEditor() {
    const sectors = getSectors();
    const src = sectors.find(s => s && s.id === currentSectorId);
    if (!src) return null;
    const snap = JSON.parse(JSON.stringify(src));
    snap.waypoints = JSON.parse(JSON.stringify(waypoints || []));
    snap.routes = JSON.parse(JSON.stringify(routes || []));
    snap.atcSectors = JSON.parse(JSON.stringify(atcSectors || []));
    delete snap.boundaries;
    delete snap.verticalLimits;
    if (Array.isArray(currentSectorAirports) && currentSectorAirports.length) {
        snap.airports = JSON.parse(JSON.stringify(currentSectorAirports));
    } else {
        delete snap.airports;
    }
    return snap;
}

function deepCloneAirspaceWithNewIds(sourceSector, newDisplayName) {
    const sector = JSON.parse(JSON.stringify(sourceSector));
    sector.id = `sec_${Date.now().toString()}_${Math.random().toString(16).slice(2, 10)}`;
    sector.name = newDisplayName;
    sector.createdAt = new Date().toISOString();

    const wpMap = {};
    sector.waypoints = (Array.isArray(sector.waypoints) ? sector.waypoints : []).filter(Boolean).map(wp => {
        const oid = wp.id;
        const nid = newSectorEntityId('wp');
        if (oid) wpMap[String(oid)] = nid;
        return { ...wp, id: nid };
    });

    sector.routes = (Array.isArray(sector.routes) ? sector.routes : []).filter(Boolean).map(r => ({
        ...r,
        id: newSectorEntityId('rt'),
        waypointIds: (Array.isArray(r.waypointIds) ? r.waypointIds : []).map(oid => {
            const k = oid != null ? String(oid) : '';
            return k && wpMap[k] != null ? wpMap[k] : oid;
        })
    }));

    sector.atcSectors = (Array.isArray(sector.atcSectors) ? sector.atcSectors : []).filter(Boolean).map(s => ({
        ...s,
        id: newSectorEntityId('atc'),
        boundary: s.boundary && Array.isArray(s.boundary.points)
            ? {
                ...s.boundary,
                id: newSectorEntityId('bd'),
                points: JSON.parse(JSON.stringify(s.boundary.points))
            }
            : s.boundary
    }));

    if (Array.isArray(sector.boundaries) && sector.boundaries.length) {
        sector.boundaries = sector.boundaries.map(b => ({
            ...b,
            id: newSectorEntityId('bd'),
            points: JSON.parse(JSON.stringify(b.points || []))
        }));
    } else {
        delete sector.boundaries;
    }
    delete sector.verticalLimits;

    sector.airports = (Array.isArray(sector.airports) ? sector.airports : []).filter(Boolean).map(ap => {
        const newApId = newSectorEntityId('apt');
        const runways = Array.isArray(ap.runways) ? ap.runways.filter(Boolean).map(rw => {
            const nrw = newSectorEntityId('rwy');
            const approaches = Array.isArray(rw.approaches) ? rw.approaches.filter(Boolean).map(app => ({
                ...app,
                id: newSectorEntityId('app'),
                runwayId: nrw,
                airportIcao: ap.icao
            })) : [];
            return { ...rw, id: nrw, approaches };
        }) : [];
        return { ...ap, id: newApId, runways };
    });

    return sector;
}

function airspaceNameAlreadyExists(name, sectors) {
    const t = (name || '').trim().toLowerCase();
    if (!t) return true;
    return sectors.some(s => s && (s.name || '').toString().trim().toLowerCase() === t);
}

function openDuplicateAirspaceModal() {
    if (!currentSectorId) {
        alert('Please select an airspace first');
        return;
    }
    const inp = document.getElementById('duplicateAirspaceNameInput');
    const sectors = getSectors();
    const cur = sectors.find(s => s && s.id === currentSectorId);
    if (inp) {
        const base = cur ? (cur.name || 'Airspace').toString().trim() : 'Airspace';
        inp.value = `${base} (copy)`;
    }
    openModal('duplicateAirspaceModal');
    setTimeout(() => {
        inp?.focus();
        inp?.select();
    }, 100);
}

function confirmDuplicateAirspaceCreate() {
    const inp = document.getElementById('duplicateAirspaceNameInput');
    const newName = (inp?.value || '').trim();
    if (!newName) {
        alert('Please enter a name for the new airspace.');
        return;
    }
    const sectors = getSectors();
    if (airspaceNameAlreadyExists(newName, sectors)) {
        alert('An airspace with this name already exists. Choose a different name.');
        return;
    }
    const snapshot = buildSectorSnapshotFromEditor();
    if (!snapshot) {
        alert('Could not read the current airspace.');
        return;
    }
    const duplicate = deepCloneAirspaceWithNewIds(snapshot, newName);
    sectors.push(duplicate);
    saveSectors(sectors);
    populateSectorSelectForEdit();
    const sel = document.getElementById('sectorSelectForEdit');
    if (sel) sel.value = duplicate.id;
    loadSectorData(duplicate.id);
    closeModal('duplicateAirspaceModal');
    alert(`Airspace "${newName}" was created as a duplicate.`);
}

function renderSectorAirportsList() {
    const wrap = document.getElementById('airportsList');
    if (!wrap) return;
    const airports = Array.isArray(currentSectorAirports) ? currentSectorAirports : [];
    if (!airports.length) {
        wrap.innerHTML = `<div class="hint-text">No airports added yet.</div>`;
        return;
    }

    wrap.innerHTML = '';
    airports.forEach(ap => {
        if (!ap) return;
        const id = ap.id;
        const icao = normalizeAirportIcao(ap.icao);
        const phr = normalizePhraseology(ap.phraseology);
        const elev = (ap.elevationFt != null && isFinite(ap.elevationFt)) ? Math.round(Number(ap.elevationFt)) : '';
        const expanded = expandedSectorAirportIds.has(id);

        const item = document.createElement('div');
        item.className = 'airport-item' + (expanded ? ' expanded' : '');

        const header = document.createElement('div');
        header.className = 'airport-item-header';
        header.innerHTML = `
            <div style="min-width:0;">
                <div class="airport-item-title">${icao || '(ICAO)'} ${phr ? '— ' + phr : ''}</div>
                <div class="airport-item-subtitle">${elev !== '' ? `Elevation: ${elev} ft` : 'Elevation: -'}</div>
            </div>
            <div style="font-weight:900; color: rgba(245,247,250,0.75);">${expanded ? '−' : '+'}</div>
        `;
        header.addEventListener('click', () => {
            if (expandedSectorAirportIds.has(id)) expandedSectorAirportIds.delete(id);
            else expandedSectorAirportIds.add(id);
            renderSectorAirportsList();
        });
        item.appendChild(header);

        const body = document.createElement('div');
        body.className = 'airport-item-body';
        body.innerHTML = `
            <div class="airport-fields-grid">
                <div class="form-group" style="margin:0;">
                    <label class="form-label">ICAO</label>
                    <input class="form-input" data-airport-field="icao" data-airport-id="${id}" value="${icao}" maxlength="4" />
                </div>
                <div class="form-group" style="margin:0;">
                    <label class="form-label">Phraseology</label>
                    <input class="form-input" data-airport-field="phraseology" data-airport-id="${id}" value="${phr}" />
                </div>
                <div class="form-group" style="margin:0;">
                    <label class="form-label">Elevation (ft)</label>
                    <input class="form-input" type="number" step="1" data-airport-field="elevationFt" data-airport-id="${id}" value="${elev}" />
                </div>
                <div class="form-group" style="margin:0;">
                    <label class="form-label">ARP</label>
                    <input class="form-input" data-airport-field="arpCoord" data-airport-id="${id}" value="${normalizeCoordSeg(ap.arpCoord || '')}" maxlength="16" placeholder="232545N/0754255E" />
                </div>
            </div>

            <div class="runways-header">
                <div class="runways-title">Runways</div>
                <button class="btn btn-secondary" data-add-runway-airport-id="${id}">Add runway</button>
            </div>
            <div data-runways-wrap="${id}"></div>
        `;
        item.appendChild(body);

        wrap.appendChild(item);

        const runwaysWrap = body.querySelector(`[data-runways-wrap="${id}"]`);
        const runways = Array.isArray(ap.runways) ? ap.runways : [];
        if (!runwaysWrap) return;
        if (!runways.length) {
            runwaysWrap.innerHTML = `<div class="hint-text">No runways added.</div>`;
        } else {
            runwaysWrap.innerHTML = '';
            runways.forEach(rw => {
                if (!rw) return;
                const rid = rw.id;
                const a = rw.endA || {};
                const b = rw.endB || {};
                const aName = normalizeRunwayDesignator(a.name);
                const bName = normalizeRunwayDesignator(b.name);
                const aCoord = normalizeCoordSeg(a.coord);
                const bCoord = normalizeCoordSeg(b.coord);
                const apps = Array.isArray(rw.approaches) ? rw.approaches : [];
                const row = document.createElement('div');
                row.className = 'runway-item';
                const appsWrapKey = `${id}__${rid}`;
                row.innerHTML = `
                    <div class="runway-grid">
                        <div class="form-group" style="margin:0;">
                            <label class="form-label">End A</label>
                            <input class="form-input" data-rw-field="endA.name" data-airport-id="${id}" data-rw-id="${rid}" value="${aName}" maxlength="4" />
                        </div>
                        <div class="form-group" style="margin:0;">
                            <label class="form-label">Coord A</label>
                            <input class="form-input" data-rw-field="endA.coord" data-airport-id="${id}" data-rw-id="${rid}" value="${aCoord}" maxlength="16" />
                        </div>
                        <div class="form-group" style="margin:0;">
                            <label class="form-label">End B</label>
                            <input class="form-input" data-rw-field="endB.name" data-airport-id="${id}" data-rw-id="${rid}" value="${bName}" maxlength="4" />
                        </div>
                        <div class="form-group" style="margin:0;">
                            <label class="form-label">Coord B</label>
                            <input class="form-input" data-rw-field="endB.coord" data-airport-id="${id}" data-rw-id="${rid}" value="${bCoord}" maxlength="16" />
                        </div>
                    </div>
                    <div class="hint-text" style="margin-top:0.4rem;">Coords must be <code>DDMMSSN/DDDMMSSW</code> (e.g. <code>232545N/0754255E</code>)</div>
                    <div class="approaches-header">
                        <div class="approaches-title">Approaches</div>
                        <button class="btn btn-secondary" data-add-approach-airport-id="${id}" data-add-approach-rw-id="${rid}">Add Approach</button>
                    </div>
                    <div class="approaches-list" data-approaches-wrap="${appsWrapKey}">
                        ${apps.length ? apps.map(ap => {
                            const appId = (ap?.id != null) ? String(ap.id) : '';
                            const nm = normalizeApproachName(ap?.name || '');
                            const seq = (ap?.sequenceRaw || '').toString().trim().slice(0, 160);
                            const seqSafe = seq.replace(/</g, '&lt;').replace(/>/g, '&gt;');
                            const gp = Number(ap?.gpAngleDeg);
                            const gpTxt = (isFinite(gp) && gp > 0) ? `GP ${gp.toFixed(1)}°` : '';
                            return `
                                <div class="approach-item" data-approach-id="${appId}">
                                    <div class="approach-row">
                                        <div>
                                            <div class="approach-name">${nm}</div>
                                            ${gpTxt ? `<div class="approach-meta">${gpTxt}</div>` : ``}
                                        </div>
                                        <div class="approach-actions">
                                            <button class="btn btn-secondary" data-edit-approach-airport-id="${id}" data-edit-approach-rw-id="${rid}" data-edit-approach-id="${appId}">Edit</button>
                                            <button class="btn btn-danger" data-delete-approach-airport-id="${id}" data-delete-approach-rw-id="${rid}" data-delete-approach-id="${appId}">Delete</button>
                                        </div>
                                    </div>
                                    <div class="approach-seq">${seqSafe}</div>
                                </div>
                            `;
                        }).join('') : `<div class="hint-text">No approaches added.</div>`}
                    </div>
                `;
                runwaysWrap.appendChild(row);
            });
        }
    });

    // bind inline edits
    wrap.querySelectorAll('input[data-airport-field]').forEach(inp => {
        inp.addEventListener('input', function() {
            const id = this.dataset.airportId;
            const field = this.dataset.airportField;
            const ap = currentSectorAirports.find(a => a && a.id === id);
            if (!ap) return;
            if (field === 'icao') ap.icao = normalizeAirportIcao(this.value);
            else if (field === 'phraseology') ap.phraseology = normalizePhraseology(this.value);
            else if (field === 'elevationFt') ap.elevationFt = parseInt(this.value, 10) || 0;
            else if (field === 'arpCoord') ap.arpCoord = normalizeCoordSeg(this.value);
        });
        inp.addEventListener('blur', function() {
            const id = this.dataset.airportId;
            const field = this.dataset.airportField;
            const ap = currentSectorAirports.find(a => a && a.id === id);
            if (ap && field === 'arpCoord') {
                const parsed = parseCoordinateSegment(ap.arpCoord);
                if (parsed) { ap.arpLat = parsed.latitude; ap.arpLon = parsed.longitude; }
            }
            renderSectorAirportsList();
        });
    });

    wrap.querySelectorAll('button[data-add-runway-airport-id]').forEach(btn => {
        btn.addEventListener('click', function(e) {
            e.preventDefault();
            e.stopPropagation();
            pendingRunwayAirportId = this.dataset.addRunwayAirportId || null;
            // reset runway modal fields
            ['runwayEnd1Name','runwayEnd1Coord','runwayEnd2Name','runwayEnd2Coord'].forEach(id => {
                const el = document.getElementById(id);
                if (el) el.value = '';
            });
            openModal('addRunwayModal');
            setTimeout(() => document.getElementById('runwayEnd1Name')?.focus(), 50);
        });
    });

    wrap.querySelectorAll('button[data-add-approach-airport-id]').forEach(btn => {
        btn.addEventListener('click', function(e) {
            e.preventDefault();
            e.stopPropagation();
            pendingApproachAirportId = this.dataset.addApproachAirportId || null;
            pendingApproachRunwayId = this.dataset.addApproachRwId || null;
            pendingApproachEditId = null;
            const nameEl = document.getElementById('approachNameInput');
            const seqEl = document.getElementById('approachSequenceInput');
            const gpEl = document.getElementById('approachGpAngleInput');
            if (nameEl) nameEl.value = '';
            if (seqEl) seqEl.value = '';
            if (gpEl) gpEl.value = '';
            const titleEl = document.querySelector('#addApproachModal .modal-header h2');
            const saveBtn = document.getElementById('saveApproachBtn');
            if (titleEl) titleEl.textContent = 'Add Approach';
            if (saveBtn) saveBtn.textContent = 'ADD';
            openModal('addApproachModal');
            setTimeout(() => nameEl?.focus(), 50);
        });
    });

    // Approach edit/delete buttons
    wrap.querySelectorAll('button[data-edit-approach-id]').forEach(btn => {
        btn.addEventListener('click', function(e) {
            e.preventDefault();
            e.stopPropagation();
            const apId = this.dataset.editApproachAirportId || null;
            const rwId = this.dataset.editApproachRwId || null;
            const appId = this.dataset.editApproachId || null;
            const ap = apId ? currentSectorAirports.find(a => a && a.id === apId) : null;
            const rw = (ap && Array.isArray(ap.runways)) ? ap.runways.find(r => r && r.id === rwId) : null;
            const app = (rw && Array.isArray(rw.approaches)) ? rw.approaches.find(a => a && String(a.id) === String(appId)) : null;
            if (!ap || !rw || !app) return;

            pendingApproachAirportId = apId;
            pendingApproachRunwayId = rwId;
            pendingApproachEditId = String(app.id);

            const nameEl = document.getElementById('approachNameInput');
            const seqEl = document.getElementById('approachSequenceInput');
            const gpEl = document.getElementById('approachGpAngleInput');
            if (nameEl) nameEl.value = normalizeApproachName(app.name || '');
            if (seqEl) seqEl.value = (app.sequenceRaw || '').toString();
            if (gpEl) gpEl.value = (app.gpAngleDeg != null && isFinite(app.gpAngleDeg)) ? String(Number(app.gpAngleDeg)) : '';
            const titleEl = document.querySelector('#addApproachModal .modal-header h2');
            const saveBtn = document.getElementById('saveApproachBtn');
            if (titleEl) titleEl.textContent = 'Edit Approach';
            if (saveBtn) saveBtn.textContent = 'SAVE';
            openModal('addApproachModal');
            setTimeout(() => nameEl?.focus(), 50);
        });
    });

    wrap.querySelectorAll('button[data-delete-approach-id]').forEach(btn => {
        btn.addEventListener('click', function(e) {
            e.preventDefault();
            e.stopPropagation();
            const apId = this.dataset.deleteApproachAirportId || null;
            const rwId = this.dataset.deleteApproachRwId || null;
            const appId = this.dataset.deleteApproachId || null;
            const ap = apId ? currentSectorAirports.find(a => a && a.id === apId) : null;
            const rw = (ap && Array.isArray(ap.runways)) ? ap.runways.find(r => r && r.id === rwId) : null;
            if (!ap || !rw || !Array.isArray(rw.approaches)) return;
            const app = rw.approaches.find(a => a && String(a.id) === String(appId));
            const nm = normalizeApproachName(app?.name || '') || 'this approach';

            if (!confirm(`Delete approach ${nm}?`)) return;
            if (!confirm(`This cannot be undone. Confirm delete of ${nm}?`)) return;

            rw.approaches = rw.approaches.filter(a => a && String(a.id) !== String(appId));
            renderSectorAirportsList();
        });
    });

    // bind runway edits
    wrap.querySelectorAll('input[data-rw-field]').forEach(inp => {
        inp.addEventListener('input', function() {
            const apId = this.dataset.airportId;
            const rwId = this.dataset.rwId;
            const field = this.dataset.rwField;
            const ap = currentSectorAirports.find(a => a && a.id === apId);
            if (!ap) return;
            const rw = (ap.runways || []).find(r => r && r.id === rwId);
            if (!rw) return;
            if (!rw.endA) rw.endA = {};
            if (!rw.endB) rw.endB = {};
            if (field === 'endA.name') rw.endA.name = normalizeRunwayDesignator(this.value);
            if (field === 'endB.name') rw.endB.name = normalizeRunwayDesignator(this.value);
            if (field === 'endA.coord') rw.endA.coord = normalizeCoordSeg(this.value);
            if (field === 'endB.coord') rw.endB.coord = normalizeCoordSeg(this.value);
        });
        inp.addEventListener('blur', function() {
            // validate coords on blur and update parsed lat/lon if valid
            const apId = this.dataset.airportId;
            const rwId = this.dataset.rwId;
            const field = this.dataset.rwField;
            if (field !== 'endA.coord' && field !== 'endB.coord') return;
            const ap = currentSectorAirports.find(a => a && a.id === apId);
            const rw = ap ? (ap.runways || []).find(r => r && r.id === rwId) : null;
            if (!rw) return;
            const coord = (field === 'endA.coord') ? rw.endA?.coord : rw.endB?.coord;
            const parsed = parseCoordinateSegment(coord);
            if (!parsed) return;
            if (field === 'endA.coord') { rw.endA.lat = parsed.latitude; rw.endA.lon = parsed.longitude; }
            else { rw.endB.lat = parsed.latitude; rw.endB.lon = parsed.longitude; }
        });
    });
}

document.addEventListener('DOMContentLoaded', async function() {
    installHostSessionAbandonHandlers();
    installHostAutoPauseWhenTabHidden();
    try {
        installAdvancedLabelPanelDrag();
        installAdvancedLabelPanelResizeClamp();
    } catch (e) {}
    // Load shared data from server (available to all computers)
    await Promise.all([
        loadSectorsFromServer(),
        loadExercisesFromServer(),
        loadAircraftDbOverridesFromServer(),
        loadTurnRateBandsFromServer()
    ]);
    rebuildAircraftDatabase();
    loadTurnRateBands();

    // Initialize storage (legacy fallback)
    initStorage();

    // Ensure label field dropdowns have options
    renderLabelFieldSelectOptions();

    // Main button references
    const settingsBtn = document.getElementById('settingsBtn');
    const startSimulationBtn = document.getElementById('startSimulationBtn');
    const userManualDemoBtn = document.getElementById('userManualDemoBtn');

    // Modal references
    const settingsModal = document.getElementById('settingsModal');
    const selectExerciseModal = document.getElementById('selectExerciseModal');
    const createExercisePopup = document.getElementById('createExercisePopup');
    const createSectorPopup = document.getElementById('createSectorPopup');

    // Start Simulation button handler - opens exercise selection
    if (startSimulationBtn) {
        startSimulationBtn.addEventListener('click', function() {
            // Reset to step 1
            document.getElementById('sectorSelectionStep').style.display = 'flex';
            document.getElementById('exerciseSelectionStep').style.display = 'none';
            // Clear any selected exercises and hide RUN buttons
            document.querySelectorAll('.exercise-card').forEach(c => {
                c.classList.remove('selected');
                const actionDiv = c.querySelector('.exercise-card-action');
                if (actionDiv) {
                    actionDiv.style.display = 'none';
                }
            });
            renderSectorsForSelection();
            // Update modal title
            document.getElementById('selectExerciseTitle').textContent = 'Start Simulation';
            openModal('selectExerciseModal');
        });
    }

    // Back to sectors button handler
    document.getElementById('backToSectorsBtn')?.addEventListener('click', function() {
        backToSectorSelection();
    });


    // Settings password constant
    const SETTINGS_PASSWORD = 'Alexia2014';

    // Settings button handler - show password modal first
    if (settingsBtn) {
        settingsBtn.addEventListener('click', function() {
            // Clear password field and error
            const passwordInput = document.getElementById('settingsPassword');
            passwordInput.value = '';
            document.getElementById('passwordError').style.display = 'none';
            openModal('settingsPasswordModal');
            // Focus password field after modal opens
            setTimeout(() => {
                passwordInput.focus();
            }, 100);
        });
    }

    if (userManualDemoBtn) {
        userManualDemoBtn.addEventListener('click', function() {
            const url = new URL('/manual', window.location.origin).href;
            window.open(url, '_blank', 'noopener,noreferrer');
        });
    }

    // Settings password form handler
    document.getElementById('settingsPasswordForm')?.addEventListener('submit', function(e) {
        e.preventDefault();
        
        const enteredPassword = document.getElementById('settingsPassword').value;
        const errorDiv = document.getElementById('passwordError');
        
        if (enteredPassword === SETTINGS_PASSWORD) {
            // Correct password - close password modal and open settings
            closeModal('settingsPasswordModal');
            openModal('settingsModal');
            errorDiv.style.display = 'none';
        } else {
            // Incorrect password - show error
            errorDiv.style.display = 'block';
            document.getElementById('settingsPassword').value = '';
            document.getElementById('settingsPassword').focus();
        }
    });


    // Close modal handlers
    document.getElementById('closeSettingsBtn')?.addEventListener('click', () => closeModal('settingsModal'));
    document.getElementById('closeSettingsPasswordBtn')?.addEventListener('click', () => closeModal('settingsPasswordModal'));
    document.getElementById('cancelSettingsPasswordBtn')?.addEventListener('click', () => closeModal('settingsPasswordModal'));
    document.getElementById('closeSelectExerciseBtn')?.addEventListener('click', () => closeModal('selectExerciseModal'));
    document.getElementById('closeRunTypeBtn')?.addEventListener('click', () => closeModal('runTypeModal'));
    document.getElementById('closeCreateExerciseBtn')?.addEventListener('click', () => closeModal('createExercisePopup'));
    document.getElementById('closeCreateSectorBtn')?.addEventListener('click', () => closeModal('createSectorPopup'));
    document.getElementById('closeDeleteExercisesBtn')?.addEventListener('click', () => closeModal('deleteExercisesModal'));
    document.getElementById('closeDeleteSectorsBtn')?.addEventListener('click', () => closeModal('deleteSectorsModal'));
    document.getElementById('closeEditSectorBtn')?.addEventListener('click', () => tryCloseEditSectorModal());
    document.getElementById('closeEditSectorUnsavedChangesBtn')?.addEventListener('click', () => closeModal('editSectorUnsavedChangesModal'));
    document.getElementById('editSectorUnsavedSaveBtn')?.addEventListener('click', () => {
        if (saveSectorData({ suppressSuccessAlert: false })) {
            closeModal('editSectorUnsavedChangesModal');
            closeModal('editSectorModal');
            editSectorBaselineJson = null;
        }
    });
    document.getElementById('editSectorUnsavedDiscardBtn')?.addEventListener('click', () => {
        closeModal('editSectorUnsavedChangesModal');
        closeModal('editSectorModal');
        editSectorBaselineJson = null;
    });
    document.getElementById('closeEditExerciseBtn')?.addEventListener('click', () => closeModal('editExerciseModal'));
    document.getElementById('closeAddFlightBtn')?.addEventListener('click', () => closeModal('addFlightModal'));
    document.getElementById('closeAddMultipleFlightsBtn')?.addEventListener('click', () => closeModal('addMultipleFlightsModal'));
    document.getElementById('closeEditAircraftDbBtn')?.addEventListener('click', () => closeModal('editAircraftDbModal'));
    document.getElementById('closeStopSimulationConfirmBtn')?.addEventListener('click', () => closeModal('stopSimulationConfirmModal'));
    document.getElementById('closeSimulationSettingsBtn')?.addEventListener('click', () => closeModal('simulationSettingsModal'));
    document.getElementById('closeSimulationLabelEditorBtn')?.addEventListener('click', () => closeModal('simulationLabelEditorModal'));
    document.getElementById('closeSimulationLabelAuthBtn')?.addEventListener('click', () => closeModal('simulationLabelAuthModal'));
    document.getElementById('closeAddWaypointBtn')?.addEventListener('click', () => closeModal('addWaypointModal'));
    document.getElementById('closeAirportsBtn')?.addEventListener('click', () => closeModal('airportsModal'));
    document.getElementById('closeAirportsFooterBtn')?.addEventListener('click', () => closeModal('airportsModal'));
    document.getElementById('closeAddRunwayBtn')?.addEventListener('click', () => closeModal('addRunwayModal'));
    document.getElementById('closeAddApproachBtn')?.addEventListener('click', () => closeModal('addApproachModal'));
    document.getElementById('closeAddRouteBtn')?.addEventListener('click', () => {
        resetRouteForm();
        closeModal('addRouteModal');
    });
    document.getElementById('closeAddMultipleWaypointsBtn')?.addEventListener('click', () => closeModal('addMultipleWaypointsModal'));
    document.getElementById('closeAddMultipleRoutesBtn')?.addEventListener('click', () => closeModal('addMultipleRoutesModal'));
    document.getElementById('closeAtcSectorsBtn')?.addEventListener('click', () => closeModal('atcSectorsModal'));
    document.getElementById('closeAtcSectorsFooterBtn')?.addEventListener('click', () => closeModal('atcSectorsModal'));
    document.getElementById('closeDuplicateAirspaceBtn')?.addEventListener('click', () => closeModal('duplicateAirspaceModal'));
    document.getElementById('duplicateAirspaceCancelBtn')?.addEventListener('click', () => closeModal('duplicateAirspaceModal'));
    document.getElementById('closeVerticalLimitsBtn')?.addEventListener('click', () => closeModal('verticalLimitsModal'));
    document.getElementById('cancelAddWaypointBtn')?.addEventListener('click', () => closeModal('addWaypointModal'));
    document.getElementById('cancelAddRouteBtn')?.addEventListener('click', () => {
        resetRouteForm();
        closeModal('addRouteModal');
    });
    document.getElementById('cancelAddMultipleWaypointsBtn')?.addEventListener('click', () => closeModal('addMultipleWaypointsModal'));
    document.getElementById('cancelAddMultipleRoutesBtn')?.addEventListener('click', () => closeModal('addMultipleRoutesModal'));
    document.getElementById('cancelVerticalLimitsBtn')?.addEventListener('click', () => closeModal('verticalLimitsModal'));
    document.getElementById('cancelAddRunwayBtn')?.addEventListener('click', () => closeModal('addRunwayModal'));
    document.getElementById('cancelAddApproachBtn')?.addEventListener('click', () => closeModal('addApproachModal'));
    document.getElementById('cancelCreateExerciseBtn')?.addEventListener('click', () => closeModal('createExercisePopup'));
    document.getElementById('cancelCreateSectorBtn')?.addEventListener('click', () => closeModal('createSectorPopup'));
    document.getElementById('cancelAddFlightBtn')?.addEventListener('click', () => closeModal('addFlightModal'));
    document.getElementById('cancelAddMultipleFlightsBtn')?.addEventListener('click', () => closeModal('addMultipleFlightsModal'));
    document.getElementById('cancelEditAircraftDbBtn')?.addEventListener('click', () => closeModal('editAircraftDbModal'));
    document.getElementById('cancelStopSimulationBtn')?.addEventListener('click', () => closeModal('stopSimulationConfirmModal'));
    document.getElementById('confirmStopSimulationBtn')?.addEventListener('click', () => stopSimulation());
    document.getElementById('cancelSimulationLabelAuthBtn')?.addEventListener('click', () => closeModal('simulationLabelAuthModal'));

    // Settings: Edit Aircraft database
    document.getElementById('editAircraftDbBtn')?.addEventListener('click', function() {
        openEditAircraftDbModal();
        setTimeout(() => updateAircraftDbEditorForSelectedType(), 0);
    });

    // Turn Radius (turn rate bands) editor inside Aircraft DB modal
    loadTurnRateBands();
    document.getElementById('editTurnRadiusBtn')?.addEventListener('click', function() {
        const el = document.getElementById('turnRadiusEditor');
        const open = !!(el && el.style.display !== 'none');
        if (open) closeTurnRadiusEditor();
        else openTurnRadiusEditor();
    });
    document.getElementById('turnRadiusCloseBtn')?.addEventListener('click', function() {
        closeTurnRadiusEditor();
    });
    document.getElementById('turnRadiusDefaultBtn')?.addEventListener('click', function() {
        TURN_RATE_BANDS = JSON.parse(JSON.stringify(TURN_RATE_BANDS_DEFAULT));
        saveTurnRateBands();
        renderTurnRadiusEditor();
    });
    document.getElementById('turnRadiusSaveBtn')?.addEventListener('click', function() {
        const grid = document.getElementById('turnRadiusGrid');
        if (!grid) return;
        const inputs = Array.from(grid.querySelectorAll('input[data-idx][data-field]'));
        const draft = JSON.parse(JSON.stringify(TURN_RATE_BANDS));
        inputs.forEach(inp => {
            const idx = parseInt(inp.dataset.idx, 10);
            const field = (inp.dataset.field || '').toString();
            if (!Number.isFinite(idx) || !draft[idx] || !field) return;
            const raw = (inp.value || '').toString().trim();
            if (field === 'maxFl') {
                draft[idx][field] = raw === '' ? null : parseInt(raw, 10);
                return;
            }
            if (field === 'minFl') draft[idx][field] = parseInt(raw, 10);
            else if (field === 'minDps' || field === 'maxDps') draft[idx][field] = parseFloat(raw);
        });
        TURN_RATE_BANDS = sanitizeTurnRateBands(draft);
        saveTurnRateBands();
        renderTurnRadiusEditor();
    });

    document.getElementById('saveAircraftDbOverridesBtn')?.addEventListener('click', function() {
        const raw = document.getElementById('aircraftDbOverridesText')?.value || '';
        const { errors } = parseAircraftDatabaseStrict(raw);
        if (errors.length) {
            alert(`Aircraft DB overrides not saved.\n\n${errors.slice(0, 12).join('\n')}${errors.length > 12 ? '\n...' : ''}`);
            return;
        }
        saveAircraftDbOverridesRaw(raw);
        rebuildAircraftDatabase();
        closeModal('editAircraftDbModal');
        alert('Aircraft database overrides saved.');
    });

    document.getElementById('aircraftDbTypeSelect')?.addEventListener('change', function() {
        updateAircraftDbEditorForSelectedType();
    });

    document.getElementById('updateSelectedAircraftOverrideBtn')?.addEventListener('click', function() {
        const type = document.getElementById('aircraftDbTypeSelect')?.value?.trim()?.toUpperCase() || '';
        if (!type) return;
        const rec = readAircraftDbFormValues(type);
        const line = aircraftDbRecordToLine(rec);
        const { errors } = parseAircraftDatabaseStrict(line);
        if (errors.length) {
            alert(`Invalid values. Please check all fields.\n\n${errors.join('\n')}`);
            return;
        }
        const textEl = document.getElementById('aircraftDbOverridesText');
        const currentRaw = textEl?.value || '';
        const nextRaw = upsertOverrideLineRaw(currentRaw, type, rec);
        if (textEl) textEl.value = nextRaw;
        const { errors: allErrors } = parseAircraftDatabaseStrict(nextRaw);
        if (allErrors.length) {
            alert(`Overrides text now contains errors.\n\n${allErrors.slice(0, 12).join('\n')}${allErrors.length > 12 ? '\n...' : ''}`);
            return;
        }
        // Refresh summary + editor source indicator without persisting yet
        const parsed = parseAircraftDatabase(nextRaw);
        const summary = document.getElementById('aircraftDbOverridesSummary');
        if (summary) {
            const n = Object.keys(parsed || {}).length;
            summary.textContent = n ? `Active overrides: ${n} aircraft type(s).` : 'Active overrides: none (using defaults).';
        }
        AIRCRAFT_DB_OVERRIDES = parsed;
        AIRCRAFT_DB = { ...AIRCRAFT_DB_DEFAULT, ...AIRCRAFT_DB_OVERRIDES };
        AIRCRAFT_TYPES = Object.keys(AIRCRAFT_DB).sort();
        updateAircraftDbEditorForSelectedType();
    });

    document.getElementById('removeSelectedAircraftOverrideBtn')?.addEventListener('click', function() {
        const type = document.getElementById('aircraftDbTypeSelect')?.value?.trim()?.toUpperCase() || '';
        if (!type) return;
        if (!confirm(`Remove override for ${type}? (Reverts to default values)`)) return;
        const textEl = document.getElementById('aircraftDbOverridesText');
        const currentRaw = textEl?.value || '';
        const nextRaw = removeOverrideLineRaw(currentRaw, type);
        if (textEl) textEl.value = nextRaw;

        const parsed = parseAircraftDatabase(nextRaw);
        const summary = document.getElementById('aircraftDbOverridesSummary');
        if (summary) {
            const n = Object.keys(parsed || {}).length;
            summary.textContent = n ? `Active overrides: ${n} aircraft type(s).` : 'Active overrides: none (using defaults).';
        }
        AIRCRAFT_DB_OVERRIDES = parsed;
        AIRCRAFT_DB = { ...AIRCRAFT_DB_DEFAULT, ...AIRCRAFT_DB_OVERRIDES };
        AIRCRAFT_TYPES = Object.keys(AIRCRAFT_DB).sort();
        updateAircraftDbEditorForSelectedType();
    });

    document.getElementById('restoreAircraftDbDefaultsBtn')?.addEventListener('click', function() {
        if (!confirm('Restore default aircraft database? This will remove all overrides.')) return;
        saveAircraftDbOverridesRaw('');
        rebuildAircraftDatabase();
        const text = document.getElementById('aircraftDbOverridesText');
        const summary = document.getElementById('aircraftDbOverridesSummary');
        if (text) text.value = '';
        if (summary) summary.textContent = 'Active overrides: none (using defaults).';
        const typeSelect = document.getElementById('aircraftDbTypeSelect');
        if (typeSelect) {
            typeSelect.value = '';
            typeSelect.innerHTML = '<option value="">-- Select Type --</option>' + AIRCRAFT_TYPES.map(t => `<option value="${t}">${t}</option>`).join('');
        }
        updateAircraftDbEditorForSelectedType();
        alert('Restored default aircraft database.');
    });

    // Close modals when clicking outside
    const settingsPasswordModal = document.getElementById('settingsPasswordModal');
    const deleteExercisesModal = document.getElementById('deleteExercisesModal');
    const deleteSectorsModal = document.getElementById('deleteSectorsModal');
    const editExerciseModal = document.getElementById('editExerciseModal');
    const editAircraftDbModal = document.getElementById('editAircraftDbModal');
    const verticalLimitsModal = document.getElementById('verticalLimitsModal');
    const airportsModal = document.getElementById('airportsModal');
    const addRunwayModal = document.getElementById('addRunwayModal');
    const addApproachModal = document.getElementById('addApproachModal');
    const addFlightModal = document.getElementById('addFlightModal');
    const addMultipleFlightsModal = document.getElementById('addMultipleFlightsModal');
    const addWaypointModal = document.getElementById('addWaypointModal');
    const addRouteModal = document.getElementById('addRouteModal');
    const addMultipleWaypointsModal = document.getElementById('addMultipleWaypointsModal');
    const addMultipleRoutesModal = document.getElementById('addMultipleRoutesModal');
    const atcSectorsModal = document.getElementById('atcSectorsModal');
    const duplicateAirspaceModal = document.getElementById('duplicateAirspaceModal');
    const joinSessionAssignModal = document.getElementById('joinSessionAssignModal');
    const simulationModal = document.getElementById('simulationModal');
    const simulationSettingsModal = document.getElementById('simulationSettingsModal');
    const simulationDebugLogModal = document.getElementById('simulationDebugLogModal');
    const stopSimulationConfirmModal = document.getElementById('stopSimulationConfirmModal');
    const simulationLabelEditorModal = document.getElementById('simulationLabelEditorModal');
    const simulationLabelAuthModal = document.getElementById('simulationLabelAuthModal');
    const loadSimSettingsPresetsModal = document.getElementById('loadSimSettingsPresetsModal');
    const saveSimSettingsPresetModal = document.getElementById('saveSimSettingsPresetModal');
    const stcaParametersModal = document.getElementById('stcaParametersModal');
    const flightStatusColorsModal = document.getElementById('flightStatusColorsModal');
    const runTypeModal = document.getElementById('runTypeModal');
    // Click outside to close (exclude simulationModal so running simulation does not close on backdrop click)
    // editSectorModal excluded: close only via X (with unsaved prompt when dirty)
    const modalsWithBackdropClose = [settingsModal, settingsPasswordModal, selectExerciseModal, createExercisePopup, createSectorPopup, deleteExercisesModal, deleteSectorsModal, editExerciseModal, editAircraftDbModal, verticalLimitsModal, airportsModal, addRunwayModal, addApproachModal, addFlightModal, addMultipleFlightsModal, addWaypointModal, addRouteModal, addMultipleWaypointsModal, addMultipleRoutesModal, atcSectorsModal, duplicateAirspaceModal, joinSessionAssignModal, simulationSettingsModal, simulationDebugLogModal, stopSimulationConfirmModal, simulationLabelEditorModal, simulationLabelAuthModal, loadSimSettingsPresetsModal, saveSimSettingsPresetModal, stcaParametersModal, flightStatusColorsModal, runTypeModal];
    modalsWithBackdropClose.forEach(modal => {
        if (modal) {
            modal.addEventListener('click', function(e) {
                if (e.target === modal) {
                    closeModal(modal.id);
                }
            });
        }
    });

    // Run Type modal: Host / Join / Single User
    document.querySelectorAll('.run-type-option-btn').forEach(btn => {
        btn.addEventListener('click', function() {
            const runType = this.dataset.runType;
            if (runType === 'host') showRunTypeStep('runTypeStepHost');
            else if (runType === 'join') showRunTypeStep('runTypeStepJoin');
            else if (runType === 'single') showRunTypeStep('runTypeStepSingle');
        });
    });
    document.getElementById('runTypeHostBackBtn')?.addEventListener('click', () => showRunTypeStep('runTypeStepChoice'));
    document.getElementById('runTypeJoinBackBtn')?.addEventListener('click', () => showRunTypeStep('runTypeStepChoice'));
    document.getElementById('runTypeSingleBackBtn')?.addEventListener('click', () => showRunTypeStep('runTypeStepChoice'));
    document.getElementById('runTypeJoinRefreshBtn')?.addEventListener('click', () => runTypeFetchSessions());
    document.getElementById('runTypeHostStartBtn')?.addEventListener('click', function() {
        const name = (document.getElementById('runTypeSessionName').value || '').trim();
        const errEl = document.getElementById('runTypeSessionNameError');
        const okEl = document.getElementById('runTypeSessionNameOk');
        if (errEl) errEl.style.display = 'none';
        if (okEl) okEl.style.display = 'none';
        if (!name) {
            if (errEl) { errEl.textContent = 'Please enter a session name.'; errEl.style.display = 'block'; }
            return;
        }
        const exercise = pendingRunExercise;
        if (!exercise) return;
        const sectors = getSectors();
        const sector = sectors.find(s => s.id === exercise.sectorId);
        const payload = {
            name: name,
            mode: 'DL',
            exerciseId: exercise.id,
            sectorId: exercise.sectorId || '',
            exerciseName: exercise.name || '',
            sectorName: (sector && sector.name) || ''
        };
        fetch('/api/sessions', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) })
            .then(r => r.json().then(data => ({ ok: r.ok, status: r.status, data })))
            .then(({ ok, status, data }) => {
                if (!ok && status === 409) {
                    if (errEl) { errEl.textContent = 'Session name already in use.'; errEl.style.display = 'block'; }
                    return;
                }
                if (!ok) {
                    if (errEl) { errEl.textContent = data.error || 'Failed to create session'; errEl.style.display = 'block'; }
                    return;
                }
                simulationSessionId = data.sessionId;
                window._runTypePresetMode = 'DL';
                startSimulation(exercise);
                closeModal('runTypeModal');
                startHostPpLateralPoll();
                startHostSessionStatePushInterval();
            })
            .catch(() => { if (errEl) { errEl.textContent = 'Network error.'; errEl.style.display = 'block'; } });
    });
    document.getElementById('runTypeSingleStartBtn')?.addEventListener('click', function() {
        const exercise = pendingRunExercise;
        if (!exercise) return;
        window._runTypePresetMode = runTypeSingleSelectedMode;
        startSimulation(exercise);
        closeModal('runTypeModal');
    });
    document.getElementById('runTypeJoinJoinBtn')?.addEventListener('click', function() {
        if (!runTypeJoinSelectedId) return;
        const sessionId = runTypeJoinSelectedId;
        closeModal('runTypeModal');
        openJoinSessionAssignModal(sessionId);
    });

    document.getElementById('closeJoinSessionAssignBtn')?.addEventListener('click', () => {
        stopJoinAssignModalPolling();
        closeModal('joinSessionAssignModal');
    });
    document.getElementById('joinSessionAssignCancelBtn')?.addEventListener('click', () => {
        stopJoinAssignModalPolling();
        closeModal('joinSessionAssignModal');
    });
    document.getElementById('joinSessionAssignConfirmBtn')?.addEventListener('click', () => confirmJoinSessionAssign());
    document.getElementById('joinSessionAssignRefreshBtn')?.addEventListener('click', () => refreshJoinSessionAssignSlots());

    // Create Airspace button handler (in Settings modal)
    document.getElementById('createSectorBtn')?.addEventListener('click', function() {
        openModal('createSectorPopup');
    });

    // Create Airspace form handler
    document.getElementById('createSectorForm')?.addEventListener('submit', function(e) {
        e.preventDefault();
        
        const name = document.getElementById('sectorName').value.trim();
        const description = document.getElementById('sectorDescription').value.trim();
        
        if (!name) {
            alert('Please enter an airspace name');
            return;
        }

        const sectors = getSectors();
        const newSector = {
            id: Date.now().toString(),
            name: name,
            description: description,
            waypoints: [],
            routes: [],
            createdAt: new Date().toISOString()
        };

        sectors.push(newSector);
        saveSectors(sectors);

        document.getElementById('createSectorForm').reset();
        closeModal('createSectorPopup');

        waypoints = [];
        routes = [];
        boundaries = [];
        currentSectorId = null;
        populateSectorSelectForEdit();
        openModal('editSectorModal');
        setTimeout(() => {
            initCanvas();
            const sel = document.getElementById('sectorSelectForEdit');
            if (sel && newSector.id) {
                sel.value = newSector.id;
                sel.dispatchEvent(new Event('change'));
            }
        }, 100);
    });

    // Create Exercise button handler (in Settings modal)
    document.getElementById('createExerciseBtn')?.addEventListener('click', function() {
        populateSectorSelect();
        openModal('createExercisePopup');
    });

    // Delete Exercises button handler (in Settings modal)
    document.getElementById('deleteExercisesBtn')?.addEventListener('click', function() {
        renderDeleteExercisesList();
        openModal('deleteExercisesModal');
    });

    // Delete Sector button handler (in Settings modal)
    document.getElementById('deleteSectorBtn')?.addEventListener('click', function() {
        renderDeleteSectorsList();
        openModal('deleteSectorsModal');
    });

    // Edit Exercise button handler
    document.getElementById('editExerciseBtn')?.addEventListener('click', function() {
        openEditExerciseModal();
    });

    // Edit Exercise - selectors
    document.getElementById('editExerciseSectorSelect')?.addEventListener('change', function() {
        const sectorId = this.value;
        currentEditingSectorId = sectorId || null;
        currentEditingExerciseId = null;
        currentEditingFlights = [];
        currentEditingSector = null;
        setEditExerciseButtonsEnabled(false);
        populateEditExerciseSelect(sectorId);
        renderExerciseFlightsList();
        initExerciseEditorCanvas();
        drawExerciseEditorCanvas();
    });

    document.getElementById('editExerciseSelect')?.addEventListener('change', function() {
        const exId = this.value;
        if (!exId) return;
        loadExerciseForEditing(exId);
    });

    // Edit Exercise - buttons
    document.getElementById('addFlightBtn')?.addEventListener('click', function() {
        openAddFlightModal(null);
    });

    document.getElementById('addMultipleFlightsBtn')?.addEventListener('click', function() {
        document.getElementById('bulkFlightsText').value = '';
        openModal('addMultipleFlightsModal');
    });

    document.getElementById('saveExerciseBtn')?.addEventListener('click', function() {
        saveCurrentExercise();
    });

    // Add Flight form
    setupAircraftTypeAutocomplete();
    setupRouteAutocomplete();

    document.getElementById('addFlightForm')?.addEventListener('submit', function(e) {
        e.preventDefault();
        if (!currentEditingExerciseId) return;

        const form = this;
        const editingFlightId = form.dataset.editingFlightId || null;

        const callsign = document.getElementById('flightCallsign').value;
        const aircraftType = document.getElementById('flightAircraftType').value;
        const departure = document.getElementById('flightDeparture').value;
        const destination = document.getElementById('flightDestination').value;
        const route = document.getElementById('flightRoute').value;
        const spawnTime = document.getElementById('flightSpawnTime').value;
        const pel = document.getElementById('flightPEL').value;
        const alv = document.getElementById('flightALV').value;
        const rlv = document.getElementById('flightRLV').value;

        const errorMsg = validateFlightInputs({ callsign, aircraftType, departure, destination, route, spawnTime, pel, alv, rlv }, editingFlightId);
        if (errorMsg) {
            alert(errorMsg);
            return;
        }

        const flightObj = {
            id: editingFlightId || (Date.now().toString() + Math.random().toString(16).slice(2)),
            callsign: normalizeCallsign(callsign),
            aircraftType: (aircraftType || '').trim().toUpperCase(),
            departure: (departure || '').trim().toUpperCase(),
            destination: (destination || '').trim().toUpperCase(),
            route: (route || '').trim(),
            spawnTime: parseInt(spawnTime, 10),
            pel: parseInt(pel, 10),
            alv: parseInt(alv, 10),
            rlv: parseInt(rlv, 10),
            departureProfile: !!document.getElementById('flightDepartureProfile')?.checked
        };

        if (editingFlightId) {
            const idx = currentEditingFlights.findIndex(f => f && f.id === editingFlightId);
            if (idx !== -1) currentEditingFlights[idx] = flightObj;
        } else {
            currentEditingFlights.push(flightObj);
        }

        initNewCallsignCounter();
        renderExerciseFlightsList();
        closeModal('addFlightModal');
    });

    // Add Multiple Flights form
    document.getElementById('addMultipleFlightsForm')?.addEventListener('submit', function(e) {
        e.preventDefault();
        if (!currentEditingExerciseId) return;
        const text = document.getElementById('bulkFlightsText').value || '';
        const lines = text.split('\n').map(l => l.trim()).filter(Boolean);
        if (!lines.length) return;

        const errors = [];
        let added = 0;

        lines.forEach((line, idx) => {
            const parts = line.split(/\s+/);
            if (parts.length < 9) {
                errors.push(`Line ${idx + 1}: Expected 9+ fields`);
                return;
            }
            const callsign = parts[0];
            const aircraftType = parts[1];
            const departure = parts[2];
            const destination = parts[3];
            const spawnTime = parts[parts.length - 4];
            const pel = parts[parts.length - 3];
            const alv = parts[parts.length - 2];
            const rlv = parts[parts.length - 1];
            const route = parts.slice(4, parts.length - 4).join(' ');

            const errorMsg = validateFlightInputs({ callsign, aircraftType, departure, destination, route, spawnTime, pel, alv, rlv }, null);
            if (errorMsg) {
                errors.push(`Line ${idx + 1}: ${errorMsg}`);
                return;
            }

            currentEditingFlights.push({
                id: Date.now().toString() + Math.random().toString(16).slice(2),
                callsign: normalizeCallsign(callsign),
                aircraftType: aircraftType.trim().toUpperCase(),
                departure: departure.trim().toUpperCase(),
                destination: destination.trim().toUpperCase(),
                route: route.trim(),
                spawnTime: parseInt(spawnTime, 10),
                pel: parseInt(pel, 10),
                alv: parseInt(alv, 10),
                rlv: parseInt(rlv, 10)
            });
            added += 1;
        });

        initNewCallsignCounter();
        renderExerciseFlightsList();
        closeModal('addMultipleFlightsModal');
        if (errors.length) {
            alert(`Imported ${added} flight(s).\n\nErrors:\n${errors.slice(0, 12).join('\n')}${errors.length > 12 ? '\n…' : ''}`);
        } else {
            alert(`Imported ${added} flight(s).`);
        }
    });

    // Edit Airspace button handler (in Settings modal)
    document.getElementById('editSectorBtn')?.addEventListener('click', function() {
        populateSectorSelectForEdit();
        waypoints = [];
        routes = [];
        boundaries = [];
        currentSectorId = null;
        openModal('editSectorModal');
        
        // Initialize canvas after modal opens
        setTimeout(() => {
            initCanvas();
        }, 100);
    });

    // Scroll to waypoints/routes section handler
    document.getElementById('scrollToWaypointsRoutes')?.addEventListener('click', function() {
        const targetSection = document.getElementById('waypointsRoutesSection');
        if (targetSection) {
            targetSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
    });

    // Waypoint search handler
    document.getElementById('waypointSearch')?.addEventListener('input', function() {
        const filter = this.value.trim();
        renderWaypointsList(filter);
    });

    // Route search handler
    document.getElementById('routeSearch')?.addEventListener('input', function() {
        const filter = this.value.trim();
        renderRoutesList(filter);
    });

    // Boundary search handler
    document.getElementById('boundarySearch')?.addEventListener('input', function() {
        const filter = this.value.trim();
        renderBoundariesList(filter);
    });

    // Sector select change handler
    document.getElementById('sectorSelectForEdit')?.addEventListener('change', function() {
        const sectorId = this.value;
        // Clear search filters when sector changes
        const waypointSearch = document.getElementById('waypointSearch');
        const routeSearch = document.getElementById('routeSearch');
        if (waypointSearch) waypointSearch.value = '';
        if (routeSearch) routeSearch.value = '';
        
        if (sectorId) {
            loadSectorData(sectorId);
        } else {
            waypoints = [];
            routes = [];
            boundaries = [];
            currentSectorId = null;
            editSectorBaselineJson = null;
            currentSectorVerticalLimits = null;
            currentSectorAirports = [];
            expandedSectorAirportIds = new Set();
            renderWaypointsList();
            renderRoutesList();
            renderBoundariesList();
            drawCanvas();
        }
    });

    // Add Waypoint button handler
    document.getElementById('addWaypointBtn')?.addEventListener('click', function() {
        if (!currentSectorId) {
            alert('Please select a sector first');
            return;
        }
        try { endSectorMapWaypointPlacement(); } catch (e) {}
        try { endSectorMapWaypointDeleteMode(); } catch (e2) {}
        try { endSectorMapWaypointEditMode(); } catch (e3) {}
        hideSectorMapContextMenu();

        // Reset form and clear editing flag
        document.getElementById('addWaypointForm').reset();
        delete document.getElementById('addWaypointForm').dataset.editingWaypointId;
        document.getElementById('addWaypointTitle').textContent = 'Add Waypoint';
        openModal('addWaypointModal');
    });

    document.getElementById('sectorMapContextAddWaypointBtn')?.addEventListener('click', function(e) {
        e.stopPropagation();
        startSectorMapWaypointPlacement();
    });
    document.getElementById('sectorMapContextDeleteWaypointBtn')?.addEventListener('click', function(e) {
        e.stopPropagation();
        startSectorMapWaypointDeleteMode();
    });
    document.getElementById('sectorMapContextEditWaypointBtn')?.addEventListener('click', function(e) {
        e.stopPropagation();
        startSectorMapWaypointEditMode();
    });

    document.getElementById('deleteWaypointConfirmDeleteBtn')?.addEventListener('click', function() {
        const id = pendingDeleteWaypointId;
        if (id) deleteWaypoint(id);
        sectorMapDeleteHoverWaypointId = null;
        closeModal('deleteWaypointConfirmModal');
    });
    document.getElementById('deleteWaypointConfirmCancelBtn')?.addEventListener('click', function() {
        closeModal('deleteWaypointConfirmModal');
    });
    document.getElementById('closeDeleteWaypointConfirmBtn')?.addEventListener('click', function() {
        closeModal('deleteWaypointConfirmModal');
    });

    document.addEventListener('click', function(e) {
        const menu = document.getElementById('sectorMapContextMenu');
        if (!menu || menu.style.display === 'none') return;
        if (menu.contains(e.target)) return;
        hideSectorMapContextMenu();
    });

    // Add Multiple Waypoints button handler
    document.getElementById('addMultipleWaypointsBtn')?.addEventListener('click', function() {
        if (!currentSectorId) {
            alert('Please select a sector first');
            return;
        }
        
        // Clear form and results
        document.getElementById('bulkWaypointsText').value = '';
        document.getElementById('bulkImportResults').style.display = 'none';
        openModal('addMultipleWaypointsModal');
    });

    // Add Multiple Waypoints form handler
    document.getElementById('addMultipleWaypointsForm')?.addEventListener('submit', function(e) {
        e.preventDefault();
        
        const bulkText = document.getElementById('bulkWaypointsText').value.trim();
        
        if (!bulkText) {
            alert('Please enter waypoint data');
            return;
        }
        
        // Split into lines
        const lines = bulkText.split('\n').filter(line => line.trim());
        
        if (lines.length === 0) {
            alert('No waypoint data found');
            return;
        }
        
        const results = {
            success: [],
            errors: []
        };
        
        // Parse each line - validate before adding
        const waypointsToAdd = [];
        
        lines.forEach((line, index) => {
            const parsed = parseBulkWaypointLine(line);
            
            if (parsed.error) {
                results.errors.push(`Line ${index + 1}: ${parsed.error}`);
                return; // Don't add this waypoint
            }
            
            // Check for duplicate name (both existing and in batch)
            if (waypoints.find(w => w && w.name === parsed.name) ||
                waypointsToAdd.find(w => w.name === parsed.name)) {
                results.errors.push(`Line ${index + 1}: Waypoint "${parsed.name}" already exists`);
                return; // Don't add this waypoint
            }
            
            // Validate coordinates are valid numbers
            if (typeof parsed.latitude !== 'number' || typeof parsed.longitude !== 'number' ||
                isNaN(parsed.latitude) || isNaN(parsed.longitude) ||
                !isFinite(parsed.latitude) || !isFinite(parsed.longitude)) {
                results.errors.push(`Line ${index + 1}: Invalid coordinates for "${parsed.name}"`);
                return; // Don't add this waypoint
            }
            
            // Store waypoint to add (only if all validations pass)
            waypointsToAdd.push({
                id: Date.now().toString() + '_' + index,
                name: parsed.name,
                latitude: parsed.latitude,
                longitude: parsed.longitude
            });
            results.success.push(parsed.name);
        });
        
        // Only add waypoints if validation passed
        waypointsToAdd.forEach(waypoint => {
            waypoints.push(waypoint);
        });
        
        // Update CENTRE waypoint if any added waypoint is CENTRE
        if (waypointsToAdd.some(wp => isCenterWaypointName(wp?.name))) {
            updateCentreWaypoint();
        }
        
        // Show results
        const resultsDiv = document.getElementById('bulkImportResults');
        const successDiv = document.getElementById('bulkImportSuccess');
        const errorsDiv = document.getElementById('bulkImportErrors');
        
        if (results.success.length > 0 || results.errors.length > 0) {
            resultsDiv.style.display = 'block';
            
            if (results.success.length > 0) {
                successDiv.textContent = `✓ Successfully imported ${results.success.length} waypoint(s): ${results.success.join(', ')}`;
            } else {
                successDiv.textContent = '';
            }
            
            if (results.errors.length > 0) {
                errorsDiv.innerHTML = `✗ Errors (${results.errors.length}):<br>` + results.errors.join('<br>');
            } else {
                errorsDiv.textContent = '';
            }
            
            // Refresh display only if we have valid waypoints
            if (waypointsToAdd.length > 0) {
                renderWaypointsList();
                try {
                    drawCanvas();
                } catch (error) {
                    console.error('Error updating map:', error);
                    drawCanvas();
                }
            }
            
            // Clear textarea if all successful
            if (results.errors.length === 0 && results.success.length > 0) {
                document.getElementById('bulkWaypointsText').value = '';
            }
        }
    });

    // Add/Edit Waypoint form handler
    document.getElementById('addWaypointForm')?.addEventListener('submit', function(e) {
        e.preventDefault();
        
        const name = document.getElementById('waypointName').value.trim();
        const editingWaypointId = this.dataset.editingWaypointId;
        const isEditing = !!editingWaypointId;
        
        // Get latitude DMS
        const latDegrees = parseInt(document.getElementById('latDegrees').value);
        const latMinutes = parseInt(document.getElementById('latMinutes').value);
        const latSeconds = parseInt(document.getElementById('latSeconds').value);
        const latDirection = document.getElementById('latDirection').value;
        
        // Get longitude DMS
        const lonDegrees = parseInt(document.getElementById('lonDegrees').value);
        const lonMinutes = parseInt(document.getElementById('lonMinutes').value);
        const lonSeconds = parseInt(document.getElementById('lonSeconds').value);
        const lonDirection = document.getElementById('lonDirection').value;
        
        if (!name) {
            alert('Please enter a waypoint name');
            return;
        }
        
        // Validate latitude
        if (isNaN(latDegrees) || latDegrees < 0 || latDegrees > 89) {
            alert('Latitude degrees must be between 0 and 89');
            return;
        }
        if (isNaN(latMinutes) || latMinutes < 0 || latMinutes > 59) {
            alert('Latitude minutes must be between 0 and 59');
            return;
        }
        if (isNaN(latSeconds) || latSeconds < 0 || latSeconds > 59) {
            alert('Latitude seconds must be between 0 and 59');
            return;
        }
        
        // Validate longitude
        if (isNaN(lonDegrees) || lonDegrees < 0 || lonDegrees > 179) {
            alert('Longitude degrees must be between 0 and 179');
            return;
        }
        if (isNaN(lonMinutes) || lonMinutes < 0 || lonMinutes > 59) {
            alert('Longitude minutes must be between 0 and 59');
            return;
        }
        if (isNaN(lonSeconds) || lonSeconds < 0 || lonSeconds > 59) {
            alert('Longitude seconds must be between 0 and 59');
            return;
        }
        
        // Check for duplicate name (skip if editing the same waypoint)
        const existingWaypoint = waypoints.find(w => w.name === name);
        if (existingWaypoint && (!isEditing || existingWaypoint.id !== editingWaypointId)) {
            alert('A waypoint with this name already exists');
            return;
        }
        
        // Convert DMS to decimal degrees
        const latitude = DMSToDecimal(latDegrees, latMinutes, latSeconds, latDirection);
        const longitude = DMSToDecimal(lonDegrees, lonMinutes, lonSeconds, lonDirection);
        
        if (isEditing) {
            // Update existing waypoint
            const waypointIndex = waypoints.findIndex(w => w.id === editingWaypointId);
            if (waypointIndex !== -1) {
                const oldWaypoint = waypoints[waypointIndex];
                const wasCentre = isCenterWaypointName(oldWaypoint.name);
                const isNowCentre = isCenterWaypointName(name);
                
                waypoints[waypointIndex] = {
                    id: editingWaypointId,
                    name: name,
                    latitude: latitude,
                    longitude: longitude
                };
                
                // Update CENTRE waypoint reference if needed
                if (wasCentre || isNowCentre) {
                    updateCentreWaypoint();
                }
            }
        } else {
            // Add new waypoint
            const newWaypoint = {
                id: Date.now().toString(),
                name: name,
                latitude: latitude,
                longitude: longitude
            };
            
            waypoints.push(newWaypoint);
            
            // Check if this is CENTRE waypoint
            if (isCenterWaypointName(newWaypoint.name)) {
                updateCentreWaypoint();
            }
        }
        
        renderWaypointsList();
        drawCanvas();

        document.getElementById('addWaypointForm').reset();
        delete document.getElementById('addWaypointForm').dataset.editingWaypointId;
        document.getElementById('addWaypointTitle').textContent = 'Add Waypoint';
        closeModal('addWaypointModal');
    });

    // Add Route button handler
    document.getElementById('addRouteBtn')?.addEventListener('click', function() {
        if (!currentSectorId) {
            alert('Please select a sector first');
            return;
        }
        
        if (waypoints.length < 2) {
            alert('You need at least 2 waypoints to create a route');
            return;
        }
        
        // Reset form and clear editing flag
        resetRouteForm();
        // Setup autocomplete for the initial input field
        setTimeout(() => {
            setupRouteWaypointInputs();
        }, 100);
        openModal('addRouteModal');
    });

    // Add Multiple Routes button handler
    document.getElementById('addMultipleRoutesBtn')?.addEventListener('click', function() {
        if (!currentSectorId) {
            alert('Please select a sector first');
            return;
        }
        
        if (waypoints.length < 2) {
            alert('You need at least 2 waypoints to create routes');
            return;
        }
        
        // Clear form and results
        document.getElementById('bulkRoutesText').value = '';
        document.getElementById('bulkRoutesImportResults').style.display = 'none';
        openModal('addMultipleRoutesModal');
    });

    // Add Multiple Routes form handler
    document.getElementById('addMultipleRoutesForm')?.addEventListener('submit', function(e) {
        e.preventDefault();
        
        const bulkText = document.getElementById('bulkRoutesText').value.trim();
        
        if (!bulkText) {
            alert('Please enter route data');
            return;
        }
        
        // Split into lines
        const lines = bulkText.split('\n').filter(line => line.trim());
        
        if (lines.length === 0) {
            alert('No route data found');
            return;
        }
        
        const results = {
            success: [],
            errors: []
        };
        
        // Parse each line - don't add routes until all are validated
        const routesToAdd = [];
        
        lines.forEach((line, index) => {
            const parsed = parseBulkRouteLine(line);
            
            if (parsed.error) {
                results.errors.push(`Line ${index + 1}: ${parsed.error}`);
                return;
            }
            
            // Check for duplicate route name (both existing and in batch)
            if (routes.find(r => r.name === parsed.name) || 
                routesToAdd.find(r => r.name === parsed.name)) {
                results.errors.push(`Line ${index + 1}: Route "${parsed.name}" already exists`);
                return;
            }
            
            // Find waypoint IDs by name
            const waypointIds = [];
            const missingWaypoints = [];
            
            parsed.waypointNames.forEach(waypointName => {
                const waypoint = waypoints.find(w => w && w.name === waypointName);
                if (waypoint && waypoint.id) {
                    waypointIds.push(waypoint.id);
                } else {
                    missingWaypoints.push(waypointName);
                }
            });
            
            if (missingWaypoints.length > 0) {
                results.errors.push(`Line ${index + 1}: Route "${parsed.name}" - Waypoints not found: ${missingWaypoints.join(', ')}`);
                return; // Don't add this route
            }
            
            if (waypointIds.length < 2) {
                results.errors.push(`Line ${index + 1}: Route "${parsed.name}" must have at least 2 valid waypoints`);
                return; // Don't add this route
            }
            
            // Store route to add (only if all validations pass)
            routesToAdd.push({
                id: Date.now().toString() + '_' + index,
                name: parsed.name,
                waypointIds: waypointIds
            });
            results.success.push(parsed.name);
        });
        
        // Only add routes if validation passed (even if some failed, add the valid ones)
        routesToAdd.forEach(route => {
            routes.push(route);
        });
        
        // Show results
        const resultsDiv = document.getElementById('bulkRoutesImportResults');
        const successDiv = document.getElementById('bulkRoutesImportSuccess');
        const errorsDiv = document.getElementById('bulkRoutesImportErrors');
        
        if (results.success.length > 0 || results.errors.length > 0) {
            resultsDiv.style.display = 'block';
            
            if (results.success.length > 0) {
                successDiv.textContent = `✓ Successfully imported ${results.success.length} route(s): ${results.success.join(', ')}`;
            } else {
                successDiv.textContent = '';
            }
            
            if (results.errors.length > 0) {
                errorsDiv.innerHTML = `✗ Errors (${results.errors.length}):<br>` + results.errors.join('<br>');
            } else {
                errorsDiv.textContent = '';
            }
            
            // Refresh display only if we have valid routes
            if (routesToAdd.length > 0) {
                renderRoutesList();
                // Safe canvas redraw - don't call autoFitZoom for routes
                try {
                    drawCanvas();
                } catch (error) {
                    console.error('Error drawing canvas:', error);
                    // Reset to safe state without changing zoom
                    drawCanvas();
                }
            }
            
            // Clear textarea if all successful
            if (results.errors.length === 0 && results.success.length > 0) {
                document.getElementById('bulkRoutesText').value = '';
            }
        }
    });

    // Add Route form handler
    // Add waypoint field button handler
    document.getElementById('addWaypointFieldBtn')?.addEventListener('click', function() {
        addWaypointInputField();
    });
    
    document.getElementById('addRouteForm')?.addEventListener('submit', function(e) {
        e.preventDefault();
        
        const name = document.getElementById('routeName').value.trim();
        const waypointInputs = document.querySelectorAll('.route-waypoint-input');
        const waypointIds = [];
        
        // Collect waypoint IDs from inputs that have valid waypoint IDs
        waypointInputs.forEach(input => {
            const waypointId = input.dataset.waypointId;
            const value = input.value.trim();
            if (waypointId && value) {
                waypointIds.push(waypointId);
            } else if (value) {
                // Has value but no valid waypoint ID - show error
                const errorDiv = input.parentElement.querySelector('.waypoint-error');
                if (errorDiv) {
                    errorDiv.style.display = 'block';
                }
            }
        });
        
        // Check for invalid waypoints
        const invalidInputs = Array.from(waypointInputs).filter(input => {
            const value = input.value.trim();
            return value && !input.dataset.waypointId;
        });
        
        if (invalidInputs.length > 0) {
            alert('Please select valid waypoints for all entered waypoint names');
            return;
        }
        
        if (!name) {
            alert('Please enter a route name');
            return;
        }
        
        if (waypointIds.length < 2) {
            alert('Please add at least 2 waypoints');
            return;
        }
        
        // Validate all waypoint IDs exist
        const invalidWaypoints = waypointIds.filter(id => !waypoints.find(w => w && w.id === id));
        if (invalidWaypoints.length > 0) {
            alert(`Some selected waypoints are invalid. Please try again.`);
            return;
        }
        
        // Check if we're editing an existing route
        const editingRouteId = this.dataset.editingRouteId;
        if (editingRouteId) {
            // Editing existing route
            const routeIndex = routes.findIndex(r => r && r.id === editingRouteId);
            if (routeIndex === -1) {
                alert('Route not found');
                return;
            }
            
            // Check for duplicate name (excluding current route)
            const duplicateRoute = routes.find(r => r && r.id !== editingRouteId && r.name === name);
            if (duplicateRoute) {
                alert('A route with this name already exists');
                return;
            }
            
            // Update route
            routes[routeIndex].name = name;
            routes[routeIndex].waypointIds = waypointIds;
            
            try {
                renderRoutesList();
                drawCanvas();
            } catch (error) {
                console.error('Error updating route:', error);
                alert('Error updating route. Please try again.');
                return;
            }
            
            // Clear editing flag
            delete this.dataset.editingRouteId;
        } else {
            // Adding new route
            // Check for duplicate name
            if (routes.find(r => r && r.name === name)) {
                alert('A route with this name already exists');
                return;
            }
            
            const newRoute = {
                id: Date.now().toString(),
                name: name,
                waypointIds: waypointIds
            };
            
            routes.push(newRoute);
            
            try {
                renderRoutesList();
                drawCanvas();
            } catch (error) {
                console.error('Error adding route:', error);
                // Remove the route if drawing fails
                routes.pop();
                alert('Error adding route. Please try again.');
                return;
            }
        }
        
        resetRouteForm();
        closeModal('addRouteModal');
    });

    document.getElementById('atcSectorsBtn')?.addEventListener('click', function() {
        openAtcSectorsModal();
    });

    document.getElementById('atcSectorForm')?.addEventListener('submit', function(e) {
        e.preventDefault();
        saveAtcSectorFromForm();
    });

    document.getElementById('atcSectorFormClearBtn')?.addEventListener('click', function() {
        clearAtcSectorForm();
        renderAtcSectorsExistingInModal();
    });

    // Add Airports button handler
    document.getElementById('addAirportsBtn')?.addEventListener('click', function() {
        if (!currentSectorId) {
            alert('Please select a sector first');
            return;
        }
        // clear add form fields
        const icao = document.getElementById('airportIcaoInput');
        const phr = document.getElementById('airportPhraseologyInput');
        const elev = document.getElementById('airportElevationFtInput');
        const arp = document.getElementById('airportArpCoordInput');
        if (icao) icao.value = '';
        if (phr) phr.value = '';
        if (elev) elev.value = '';
        if (arp) arp.value = '';
        renderSectorAirportsList();
        openModal('airportsModal');
        setTimeout(() => icao?.focus(), 50);
    });

    // Airports add handler
    document.getElementById('addAirportBtn')?.addEventListener('click', function(e) {
        e.preventDefault();
        if (!currentSectorId) return;
        const icao = normalizeAirportIcao(document.getElementById('airportIcaoInput')?.value);
        const phr = normalizePhraseology(document.getElementById('airportPhraseologyInput')?.value);
        const elev = parseInt(document.getElementById('airportElevationFtInput')?.value, 10);
        const arpCoord = normalizeCoordSeg(document.getElementById('airportArpCoordInput')?.value);
        if (!icao || icao.length !== 4) {
            alert('Please enter a valid 4-letter ICAO code.');
            return;
        }
        if (!phr) {
            alert('Please enter a Phraseology Name.');
            return;
        }
        const arpParsed = parseCoordinateSegment(arpCoord);
        if (!arpParsed) {
            alert('Please enter a valid ARP coordinate (DDMMSSN/DDDMMSSW).');
            return;
        }
        const elevationFt = Number.isFinite(elev) ? elev : 0;
        const exists = currentSectorAirports.some(a => a && normalizeAirportIcao(a.icao) === icao);
        if (exists) {
            alert(`Airport ${icao} already exists in this sector.`);
            return;
        }
        const ap = {
            id: newSectorEntityId('apt'),
            icao,
            phraseology: phr,
            elevationFt,
            arpCoord,
            arpLat: arpParsed.latitude,
            arpLon: arpParsed.longitude,
            runways: []
        };
        currentSectorAirports.push(ap);
        expandedSectorAirportIds.add(ap.id);
        renderSectorAirportsList();
        // keep form for next add
        const i = document.getElementById('airportIcaoInput');
        if (i) i.value = '';
        const a = document.getElementById('airportArpCoordInput');
        if (a) a.value = '';
        setTimeout(() => i?.focus(), 0);
    });

    // Runway add handler
    document.getElementById('saveRunwayBtn')?.addEventListener('click', function(e) {
        e.preventDefault();
        const apId = pendingRunwayAirportId;
        const ap = apId ? currentSectorAirports.find(a => a && a.id === apId) : null;
        if (!ap) { closeModal('addRunwayModal'); return; }
        const aName = normalizeRunwayDesignator(document.getElementById('runwayEnd1Name')?.value);
        const aCoord = normalizeCoordSeg(document.getElementById('runwayEnd1Coord')?.value);
        const bName = normalizeRunwayDesignator(document.getElementById('runwayEnd2Name')?.value);
        const bCoord = normalizeCoordSeg(document.getElementById('runwayEnd2Coord')?.value);
        if (!aName || !bName) {
            alert('Please enter both runway end designators (e.g. 09 and 27).');
            return;
        }
        const aParsed = parseCoordinateSegment(aCoord);
        const bParsed = parseCoordinateSegment(bCoord);
        if (!aParsed || !bParsed) {
            alert('Please enter valid threshold coordinates for both runway ends (DDMMSSN/DDDMMSSW).');
            return;
        }
        const rw = {
            id: newSectorEntityId('rwy'),
            endA: { name: aName, coord: aCoord, lat: aParsed.latitude, lon: aParsed.longitude },
            endB: { name: bName, coord: bCoord, lat: bParsed.latitude, lon: bParsed.longitude }
        };
        if (!Array.isArray(ap.runways)) ap.runways = [];
        ap.runways.push(rw);
        pendingRunwayAirportId = null;
        closeModal('addRunwayModal');
        renderSectorAirportsList();
    });

    // Approach add handler
    document.getElementById('saveApproachBtn')?.addEventListener('click', function(e) {
        e.preventDefault();
        const apId = pendingApproachAirportId;
        const rwId = pendingApproachRunwayId;
        const editId = pendingApproachEditId;
        const ap = apId ? currentSectorAirports.find(a => a && a.id === apId) : null;
        const rw = (ap && Array.isArray(ap.runways)) ? ap.runways.find(r => r && r.id === rwId) : null;
        if (!ap || !rw) { closeModal('addApproachModal'); return; }

        const icao = normalizeAirportIcao(ap.icao);
        const name = normalizeApproachName(document.getElementById('approachNameInput')?.value);
        const seqRaw = (document.getElementById('approachSequenceInput')?.value || '').toString();
        const gpRaw = (document.getElementById('approachGpAngleInput')?.value || '').toString().trim();
        const gpVal = gpRaw ? Number(parseFloat(gpRaw)) : null;
        if (gpVal != null && (!isFinite(gpVal) || gpVal < 0 || gpVal > 10)) {
            alert('Please enter a valid GP angle in degrees (0–10).');
            return;
        }
        if (!name) {
            alert('Please enter a valid approach name (letters/numbers, e.g. ILS34R).');
            return;
        }

        const parsed = parseApproachSequenceRaw(seqRaw);
        if (parsed?.error) {
            alert(parsed.error);
            return;
        }
        const legs = parsed?.legs || [];
        if (!legs.length) {
            alert('Please enter at least one waypoint in the sequence.');
            return;
        }

        if (!Array.isArray(rw.approaches)) rw.approaches = [];
        const exists = rw.approaches.some(a => a && normalizeApproachName(a.name) === name && (!editId || String(a.id) !== String(editId)));
        if (exists) {
            alert(`Approach ${name} already exists for this runway.`);
            return;
        }

        if (editId) {
            const idx = rw.approaches.findIndex(a => a && String(a.id) === String(editId));
            if (idx < 0) { closeModal('addApproachModal'); return; }
            rw.approaches[idx] = {
                ...rw.approaches[idx],
                airportIcao: icao,
                runwayId: rw.id,
                name,
                gpAngleDeg: (gpVal != null && isFinite(gpVal)) ? gpVal : null,
                sequenceRaw: parsed.normalizedRaw,
                legs
            };
        } else {
            rw.approaches.push({
                id: newSectorEntityId('app'),
                airportIcao: icao,
                runwayId: rw.id,
                name,
                gpAngleDeg: (gpVal != null && isFinite(gpVal)) ? gpVal : null,
                sequenceRaw: parsed.normalizedRaw,
                legs
            });
        }

        pendingApproachAirportId = null;
        pendingApproachRunwayId = null;
        pendingApproachEditId = null;
        closeModal('addApproachModal');
        renderSectorAirportsList();
    });

    // Clamp vertical limit inputs to digits only / max 3 chars
    ['sectorVerticalTopFl', 'sectorVerticalBottomFl', 'sectorTransitionFl', 'atcSectorVerticalTopFl', 'atcSectorVerticalBottomFl', 'atcSectorVerticalTransitionFl'].forEach(id => {
        document.getElementById(id)?.addEventListener('input', function() {
            this.value = (this.value || '').toString().replace(/[^\d]/g, '').slice(0, 3);
        });
    });

    document.getElementById('defaultVerticalLimitsBtn')?.addEventListener('click', function() {
        currentSectorVerticalLimits = null;
        syncVerticalLimitsModalFromState();
        closeModal('verticalLimitsModal');
    });
    document.getElementById('saveVerticalLimitsBtn')?.addEventListener('click', function() {
        if (!applyVerticalLimitsFromModal()) return;
        closeModal('verticalLimitsModal');
    });

    // Save Airspace button handler
    document.getElementById('saveSectorBtn')?.addEventListener('click', function() {
        saveSectorData();
    });

    document.getElementById('duplicateAirspaceBtn')?.addEventListener('click', function() {
        openDuplicateAirspaceModal();
    });

    document.getElementById('duplicateAirspaceCreateBtn')?.addEventListener('click', function() {
        confirmDuplicateAirspaceCreate();
    });

    document.getElementById('duplicateAirspaceNameInput')?.addEventListener('keydown', function(e) {
        if (e.key === 'Enter') {
            e.preventDefault();
            confirmDuplicateAirspaceCreate();
        }
    });

    // Zoom controls - zoom around center
    document.getElementById('zoomInBtn')?.addEventListener('click', function() {
        const centerX = canvas.width / 2;
        const centerY = canvas.height / 2;
        
        // Calculate world coordinates at center before zoom
        const sectorLonScale = getSectorMapLonCosScale();
        const worldX = (centerX - originX - panX) / (zoomLevel * sectorLonScale);
        const worldY = -(centerY - originY - panY) / zoomLevel;
        
        zoomLevel *= 1.2;
        if (zoomLevel > 10000) zoomLevel = 10000;
        
        // Adjust pan to keep center point fixed
        panX = centerX - originX - worldX * zoomLevel * sectorLonScale;
        panY = centerY - originY + worldY * zoomLevel;
        
        drawCanvas();
    });
    
    document.getElementById('zoomOutBtn')?.addEventListener('click', function() {
        const centerX = canvas.width / 2;
        const centerY = canvas.height / 2;
        
        // Calculate world coordinates at center before zoom
        const sectorLonScale = getSectorMapLonCosScale();
        const worldX = (centerX - originX - panX) / (zoomLevel * sectorLonScale);
        const worldY = -(centerY - originY - panY) / zoomLevel;
        
        zoomLevel /= 1.2;
        if (zoomLevel < 0.1) zoomLevel = 0.1;
        
        // Adjust pan to keep center point fixed
        panX = centerX - originX - worldX * zoomLevel * sectorLonScale;
        panY = centerY - originY + worldY * zoomLevel;
        
        drawCanvas();
    });
    
    document.getElementById('resetZoomBtn')?.addEventListener('click', function() {
        autoFitZoom();
        drawCanvas();
    });
    
    // Toggle grid button handler
    document.getElementById('toggleGridBtn')?.addEventListener('click', function() {
        showGrid = !showGrid;
        this.style.background = showGrid ? 'rgba(44, 62, 80, 0.8)' : 'rgba(74, 144, 226, 0.5)';
        this.style.borderColor = showGrid ? 'rgba(74, 144, 226, 0.4)' : 'rgba(74, 144, 226, 0.8)';
        drawCanvas();
    });
    
    // Window resize handler for canvas
    window.addEventListener('resize', function() {
        if (document.getElementById('editSectorModal')?.classList.contains('active')) {
            setTimeout(() => {
                const container = document.getElementById('visualizationCanvas');
                if (container && canvas) {
                    canvas.width = container.clientWidth;
                    canvas.height = container.clientHeight;
                    drawCanvas();
                }
            }, 100);
        }
    });

    // Create Exercise form handler
    document.getElementById('createExerciseForm')?.addEventListener('submit', function(e) {
        e.preventDefault();
        
        const sectorId = document.getElementById('exerciseSectorSelect').value;
        const name = document.getElementById('exerciseName').value.trim();
        const description = document.getElementById('exerciseDescription').value.trim();
        const difficulty = document.getElementById('exerciseDifficulty').value;
        const duration = document.getElementById('exerciseDuration').value.trim();
        const aircraftCount = document.getElementById('exerciseAircraftCount').value ? 
            parseInt(document.getElementById('exerciseAircraftCount').value) : null;
        
        if (!sectorId) {
            alert('Please select a sector');
            return;
        }

        if (!name) {
            alert('Please enter an exercise name');
            return;
        }

        const exercises = getExercises();
        const newExercise = {
            id: Date.now().toString(),
            sectorId: sectorId,
            name: name,
            description: description || null,
            difficulty: difficulty || null,
            duration: duration || null,
            aircraftCount: aircraftCount || null,
            createdAt: new Date().toISOString()
        };

        exercises.push(newExercise);
        saveExercises(exercises);

        // Reset form
        document.getElementById('createExerciseForm').reset();
        closeModal('createExercisePopup');
        
        // If we're currently viewing exercises for this sector, refresh the list
        const exerciseSelectionStep = document.getElementById('exerciseSelectionStep');
        if (exerciseSelectionStep.style.display !== 'none') {
            // Find which sector we're viewing
            const selectedSectorTitle = document.getElementById('selectedSectorTitle').textContent;
            const sectors = getSectors();
            const currentSector = sectors.find(s => selectedSectorTitle.includes(s.name));
            if (currentSector && currentSector.id === sectorId) {
                renderExercisesForSector(sectorId);
            }
        }
        
        alert(`Exercise "${name}" created successfully!`);
    });

    // Simulation control buttons
    // Simulation COLORS modal controls
    loadSimulationStyle();
    syncSimulationStyleControlsFromState();
    loadSimulationMap();
    loadSimulationSettings();
    const finishSimUiAfterStorage = () => {
        syncSimulationSettingsControlsFromState();
        syncSimulationStyleControlsFromState();
        updateSpvUi();
        updateSimulationTtsUi();
    };
    if (!hasAnyLocalSimSettingsStorage()) {
        tryApplyDefaultSimSettingsPresetFromServer().finally(() => finishSimUiAfterStorage());
    } else {
        finishSimUiAfterStorage();
    }

    // Free text modal
    document.getElementById('closeSimulationFreeTextBtn')?.addEventListener('click', function() {
        pendingSimulationFreeTextAircraftId = null;
        closeModal('simulationFreeTextModal');
    });
    document.getElementById('simulationFreeTextInput')?.addEventListener('input', function() {
        // hard clamp to 18 chars
        this.value = (this.value || '').toString().slice(0, 18);
    });
    document.getElementById('simulationFreeTextInput')?.addEventListener('keydown', function(e) {
        if (e.key !== 'Enter') return;
        e.preventDefault();
        const id = pendingSimulationFreeTextAircraftId;
        const raw = (this.value || '').toString().trim().slice(0, 18);
        if (id) {
            if (raw) simulationAircraftFreeTextById[id] = raw;
            else delete simulationAircraftFreeTextById[id];
        }
        pendingSimulationFreeTextAircraftId = null;
        closeModal('simulationFreeTextModal');
        if (document.getElementById('simulationModal')?.classList.contains('active')) drawSimulationCanvas();
    });

    document.getElementById('spvMinusBtn')?.addEventListener('click', function() {
        const cur = Math.max(0, parseInt(simulationSettings?.spvMinutes, 10) || 0);
        simulationSettings.spvMinutes = Math.max(0, cur - 1);
        saveSimulationSettings();
        updateSpvUi();
        if (document.getElementById('simulationModal')?.classList.contains('active')) drawSimulationCanvas();
    });
    document.getElementById('spvPlusBtn')?.addEventListener('click', function() {
        const cur = Math.max(0, parseInt(simulationSettings?.spvMinutes, 10) || 0);
        simulationSettings.spvMinutes = Math.min(60, cur + 1);
        saveSimulationSettings();
        updateSpvUi();
        if (document.getElementById('simulationModal')?.classList.contains('active')) drawSimulationCanvas();
    });
    document.getElementById('spvToggleBtn')?.addEventListener('click', function() {
        const enabled = !!simulationSettings?.spvEnabled;
        if (enabled) {
            simulationSettings.spvEnabled = false;
        } else {
            simulationSettings.spvEnabled = true;
            // Per spec: coming back from OFF should be SPV 1
            const cur = Math.max(0, parseInt(simulationSettings?.spvMinutes, 10) || 0);
            simulationSettings.spvMinutes = Math.max(1, cur);
        }
        saveSimulationSettings();
        updateSpvUi();
        if (document.getElementById('simulationModal')?.classList.contains('active')) drawSimulationCanvas();
    });

    // Fullscreen toggle: same button switches between full screen and windowed
    function updateSimulationFullscreenLabel() {
        const labelEl = document.getElementById('simulationFullscreenLabel');
        const btn = document.getElementById('simulationFullscreenBtn');
        if (!labelEl || !btn) return;
        const el = document.fullscreenElement || document.webkitFullscreenElement;
        const isFull = (el && el.id === 'simulationModal');
        labelEl.textContent = isFull ? 'Window' : 'Full Screen';
        btn.title = isFull ? 'Exit full screen (windowed)' : 'Full screen';
    }
    document.getElementById('simulationFullscreenBtn')?.addEventListener('click', function() {
        const modal = document.getElementById('simulationModal');
        if (!modal) return;
        const el = document.fullscreenElement || document.webkitFullscreenElement;
        const isFull = (el && el.id === 'simulationModal');
        if (isFull) {
            const exit = document.exitFullscreen || document.webkitExitFullscreen;
            if (exit) exit.call(document);
        } else {
            const req = modal.requestFullscreen || modal.webkitRequestFullscreen;
            if (req) req.call(modal);
        }
    });
    document.addEventListener('fullscreenchange', updateSimulationFullscreenLabel);
    document.addEventListener('webkitfullscreenchange', updateSimulationFullscreenLabel);

    document.getElementById('simulationTtsToggleBtn')?.addEventListener('click', function() {
        if (simulationOperationModeId !== 'DL' || simulationIsMonitorOnly) return;
        if (!isSimulationTtsSupported()) return;
        const next = !simulationSettings?.ttsEnabled;
        simulationSettings.ttsEnabled = next;
        saveSimulationSettings();
        updateSimulationTtsUi();
        if (next) {
            simulationSpeakNow('Aircraft response with text-to-speech is on');
        } else {
            try { window.speechSynthesis.cancel(); } catch (e) {}
            simulationTtsIsSpeaking = false;
            try {
                (window.simulationData?.aircraft || []).forEach(ac => clearSimulationAircraftTtsQueue(ac));
            } catch (e) {}
        }
    });

    document.getElementById('simulationColorsBtn')?.addEventListener('click', function() {
        syncSimulationStyleControlsFromState();
        openModal('simulationColorsModal');
    });

    updateSimulationOperationModeUi();

    const closeSimColors = () => closeModal('simulationColorsModal');
    document.getElementById('closeSimulationColorsBtn')?.addEventListener('click', closeSimColors);
    document.getElementById('saveSimulationColorsBtn')?.addEventListener('click', closeSimColors);

    document.getElementById('resetSimulationColorsBtn')?.addEventListener('click', function() {
        simulationStyle = JSON.parse(JSON.stringify(SIM_STYLE_DEFAULTS));
        saveSimulationStyle();
        syncSimulationStyleControlsFromState();
        if (document.getElementById('simulationModal')?.classList.contains('active')) {
            drawSimulationCanvas();
        }
    });

    [
        'simWaypointColor', 'simWaypointAlpha',
        'simRouteColor', 'simRouteAlpha', 'simRouteWidth',
        'simBoundaryColor', 'simBoundaryAlpha', 'simBoundaryWidth',
        'simBackgroundColor',
        'simLabelTextColor',
        'simLabelBackgroundColor',
        'simModeSColor',
        'simAircraftTargetColor',
        'simTrajectoryColor'
    ].forEach(id => {
        const el = document.getElementById(id);
        if (!el) return;
        el.addEventListener('input', applySimulationStyleFromControls);
        el.addEventListener('change', applySimulationStyleFromControls);
    });

    // Simulation MAP modal controls
    document.getElementById('simulationMapBtn')?.addEventListener('click', function() {
        loadSimulationMap();
        syncSimulationMapControlsFromState();
        openModal('simulationMapModal');
    });

    // Simulation Settings modal controls
    document.getElementById('simulationSettingsBtn')?.addEventListener('click', function(e) {
        if (e && e.shiftKey) {
            openSimulationDebugLogModal();
            return;
        }
        loadSimulationSettings();
        syncSimulationSettingsControlsFromState();
        openModal('simulationSettingsModal');
    });

    document.getElementById('simulationHostAtcScopeSelect')?.addEventListener('change', function() {
        simulationHostAtcScope = (this.value === 'all') ? 'all' : String(this.value);
        try { localStorage.setItem('simulationHostAtcScope', simulationHostAtcScope); } catch (e) {}
        if (document.getElementById('simulationModal')?.classList.contains('active')) {
            drawSimulationCanvas();
        }
    });

    const closeSimSettings = () => closeModal('simulationSettingsModal');
    document.getElementById('closeSimulationSettingsBtn')?.addEventListener('click', closeSimSettings);
    document.getElementById('saveSimulationSettingsBtn')?.addEventListener('click', function() {
        applySimulationSettingsFromControls();
        saveSimulationSettings();
        closeSimSettings();
        if (document.getElementById('simulationModal')?.classList.contains('active')) {
            drawSimulationCanvas();
        }
    });
    document.getElementById('resetSimulationSettingsBtn')?.addEventListener('click', function() {
        simulationSettings = JSON.parse(JSON.stringify(SIM_SETTINGS_DEFAULTS));
        saveSimulationSettings();
        syncSimulationSettingsControlsFromState();
        updateSpvUi();
        if (document.getElementById('simulationModal')?.classList.contains('active')) {
            drawSimulationCanvas();
        }
    });

    document.getElementById('loadAllSimSettingsBtn')?.addEventListener('click', function() {
        openLoadSimSettingsPresetsModal();
    });
    document.getElementById('saveAllSimSettingsBtn')?.addEventListener('click', function() {
        openSaveSimSettingsPresetModal();
    });
    document.getElementById('closeLoadSimSettingsPresetsBtn')?.addEventListener('click', () => closeModal('loadSimSettingsPresetsModal'));
    document.getElementById('closeSaveSimSettingsPresetBtn')?.addEventListener('click', () => closeModal('saveSimSettingsPresetModal'));
    document.getElementById('cancelSaveSimSettingsPresetBtn')?.addEventListener('click', () => closeModal('saveSimSettingsPresetModal'));
    document.getElementById('confirmSaveSimSettingsPresetBtn')?.addEventListener('click', function() {
        const nameEl = document.getElementById('saveSimSettingsPresetName');
        const name = (nameEl?.value || '').trim();
        if (!name) { alert('Please enter a preset name.'); return; }
        const settings = collectCurrentSimPreset();
        fetch('/api/sim-settings-presets', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name, settings })
        })
            .then(r => r.json())
            .then(data => {
                if (data && data.ok) {
                    closeModal('saveSimSettingsPresetModal');
                } else {
                    alert(data?.error || 'Failed to save preset.');
                }
            })
            .catch(() => alert('Failed to save preset to server.'));
    });

    // Simulation Debug Log modal controls
    document.getElementById('closeSimulationDebugLogBtn')?.addEventListener('click', closeSimulationDebugLogModal);
    document.getElementById('simulationDebugLogRefreshBtn')?.addEventListener('click', () => renderSimulationDebugLogToTextarea(true));
    document.getElementById('simulationDebugLogClearBtn')?.addEventListener('click', () => {
        simulationDebugLogEntries = [];
        renderSimulationDebugLogToTextarea(false);
        pushSimulationDebugLog('LOG', null, 'Debug log cleared');
    });
    document.getElementById('simulationDebugLogCopyBtn')?.addEventListener('click', () => {
        copySimulationDebugLogToClipboard();
    });

    document.getElementById('openSimulationLabelEditorBtn')?.addEventListener('click', function() {
        // Keep SIM Settings open; just open the editor on top
        loadSimulationSettings();
        syncSimulationLabelEditorControlsFromState();
        openModal('simulationLabelEditorModal');
    });

    // STCA Parameters modal (opened from Sim Settings)
    document.getElementById('openStcaParametersBtn')?.addEventListener('click', function() {
        loadSimulationSettings();
        syncStcaParametersControlsFromState();
        openModal('stcaParametersModal');
    });
    document.getElementById('closeStcaParametersBtn')?.addEventListener('click', () => closeModal('stcaParametersModal'));
    document.getElementById('closeStcaParametersFooterBtn')?.addEventListener('click', () => closeModal('stcaParametersModal'));
    document.getElementById('saveStcaParametersBtn')?.addEventListener('click', function() {
        saveStcaParametersFromControls();
        closeModal('stcaParametersModal');
    });
    document.getElementById('openFlightStatusColorsBtn')?.addEventListener('click', function() {
        loadSimulationSettings();
        syncFlightStatusColorsModalFromState();
        openModal('flightStatusColorsModal');
    });
    document.getElementById('closeFlightStatusColorsBtn')?.addEventListener('click', () => closeModal('flightStatusColorsModal'));
    document.getElementById('closeFlightStatusColorsFooterBtn')?.addEventListener('click', () => closeModal('flightStatusColorsModal'));
    document.getElementById('resetFlightStatusColorsBtn')?.addEventListener('click', function() {
        simulationSettings.flightStatusColors = JSON.parse(JSON.stringify(SIM_SETTINGS_DEFAULTS.flightStatusColors));
        saveSimulationSettings();
        syncFlightStatusColorsModalFromState();
    });
    document.getElementById('saveFlightStatusColorsBtn')?.addEventListener('click', function() {
        saveFlightStatusColorsFromControls();
        closeModal('flightStatusColorsModal');
        if (document.getElementById('simulationModal')?.classList.contains('active')) {
            drawSimulationCanvas();
        }
    });
    document.getElementById('stcaCustomAreasBtn')?.addEventListener('click', function() {
        alert('Feature to be implemented.');
    });

    // Simulation Debug Log modal controls (Shift+click SIM Settings)
    document.getElementById('closeSimulationDebugLogBtn')?.addEventListener('click', closeSimulationDebugLogModal);
    document.getElementById('simulationDebugLogRefreshBtn')?.addEventListener('click', () => renderSimulationDebugLogToTextarea(true));
    document.getElementById('simulationDebugLogClearBtn')?.addEventListener('click', () => {
        simulationDebugLogEntries = [];
        renderSimulationDebugLogToTextarea(true);
        pushSimulationDebugLog('LOG', null, 'Debug log cleared');
    });
    document.getElementById('simulationDebugLogCopyBtn')?.addEventListener('click', async () => {
        try {
            const txt = buildSimulationDebugLogText();
            if (navigator?.clipboard?.writeText) {
                await navigator.clipboard.writeText(txt);
                pushSimulationDebugLog('LOG', null, 'Copied debug log to clipboard');
            } else {
                prompt('Copy debug log:', txt);
            }
        } catch (e) {
            try { prompt('Copy debug log:', buildSimulationDebugLogText()); } catch (e2) {}
        }
    });

    // Label editor interactions (live preview)
    document.querySelectorAll('.sim-label-cell-select').forEach(sel => {
        sel.addEventListener('change', () => {
            applySimulationLabelEditorControlsToState();
            syncSimulationLabelEditorControlsFromState();
            if (document.getElementById('simulationModal')?.classList.contains('active')) drawSimulationCanvas();
        });
    });
    document.querySelectorAll('.sim-label-cell-free-text').forEach(inp => {
        inp.addEventListener('input', () => {
            applySimulationLabelEditorControlsToState();
            if (document.getElementById('simulationModal')?.classList.contains('active')) drawSimulationCanvas();
        });
    });

    document.getElementById('labelSetupSelect')?.addEventListener('change', function() {
        const id = (this.value || '').toString();
        const setups = loadLabelSetups();
        const setup = setups.find(s => s && s.id === id);
        if (!setup) {
            simulationSettings.labelSetupId = '';
            simulationLoadedLabelSetupId = '';
            simulationLoadedLabelSetupName = '';
            // keep current layout
        } else {
            simulationSettings.labelSetupId = setup.id;
            simulationLoadedLabelSetupId = setup.id;
            simulationLoadedLabelSetupName = (setup.name || '').toString();
            // IMPORTANT: layout is 5x5, so preserve its shape
            simulationSettings.labelLayout = (Array.isArray(setup.layout) ? setup.layout : []).map(row =>
                (Array.isArray(row) ? row : []).map(cell => ({
                    field: (cell?.field || '').toString(),
                    freeText: (cell?.freeText || '').toString()
                }))
            );
            const nameEl = document.getElementById('labelSetupName');
            if (nameEl) nameEl.value = setup.name || '';
        }
        syncSimulationLabelEditorControlsFromState();
        if (document.getElementById('simulationModal')?.classList.contains('active')) drawSimulationCanvas();
    });

    document.getElementById('saveLabelSetupBtn')?.addEventListener('click', function() {
        const nameEl = document.getElementById('labelSetupName');
        const name = (nameEl?.value || '').trim();
        if (!name) {
            alert('Please enter a name for this label setup.');
            return;
        }
        openSimulationLabelAuthModal('Save label setup', () => {
            const pw = document.getElementById('simulationLabelAuthPassword')?.value || '';
            const err = document.getElementById('simulationLabelAuthError');
            if (pw !== LABEL_SETUP_PASSWORD) {
                if (err) err.style.display = 'block';
                return;
            }
            if (err) err.style.display = 'none';

            applySimulationLabelEditorControlsToState();
            const setups = loadLabelSetups();
            const curId = (simulationSettings.labelSetupId || '').toString();
            const loadedId = (simulationLoadedLabelSetupId || '').toString();
            const loadedName = (simulationLoadedLabelSetupName || '').toString();
            let setup = curId ? (setups.find(s => s && s.id === curId) || null) : null;

            // Rule:
            // - If a saved setup was loaded and name is unchanged => OVERWRITE that setup.
            // - If name is changed => CREATE NEW (do not affect original).
            const shouldCreateNew = !setup || !loadedId || curId !== loadedId || (name !== loadedName);

            if (shouldCreateNew) {
                const id = `lbl_${Date.now()}_${Math.random().toString(16).slice(2)}`;
                setups.push({
                    id,
                    name,
                    layout: JSON.parse(JSON.stringify(simulationSettings.labelLayout)),
                    createdAt: new Date().toISOString()
                });
                simulationSettings.labelSetupId = id;
                simulationLoadedLabelSetupId = id;
                simulationLoadedLabelSetupName = name;
            } else {
                setup.name = name;
                setup.layout = JSON.parse(JSON.stringify(simulationSettings.labelLayout));
                setup.updatedAt = new Date().toISOString();
                simulationLoadedLabelSetupId = setup.id;
                simulationLoadedLabelSetupName = setup.name;
            }
            saveLabelSetups(setups);
            saveSimulationSettings();
            closeModal('simulationLabelAuthModal');
            syncSimulationLabelEditorControlsFromState();
            alert('Label setup saved.');
        });
    });

    document.getElementById('deleteLabelSetupBtn')?.addEventListener('click', function() {
        if (!simulationSettings.labelSetupId) return;
        const setups = loadLabelSetups();
        const setup = setups.find(s => s.id === simulationSettings.labelSetupId);
        if (!setup) return;
        if (!confirm(`Delete label setup "${setup.name}"?`)) return;

        openSimulationLabelAuthModal('Delete label setup', () => {
            const pw = document.getElementById('simulationLabelAuthPassword')?.value || '';
            const err = document.getElementById('simulationLabelAuthError');
            if (pw !== LABEL_SETUP_PASSWORD) {
                if (err) err.style.display = 'block';
                return;
            }
            if (err) err.style.display = 'none';

            const next = loadLabelSetups().filter(s => s && s.id !== simulationSettings.labelSetupId);
            saveLabelSetups(next);
            simulationSettings.labelSetupId = '';
            simulationLoadedLabelSetupId = '';
            simulationLoadedLabelSetupName = '';
            saveSimulationSettings();
            closeModal('simulationLabelAuthModal');
            syncSimulationLabelEditorControlsFromState();
            alert('Label setup deleted.');
        });
    });

    document.getElementById('confirmSimulationLabelAuthBtn')?.addEventListener('click', function() {
        if (typeof pendingSimulationLabelAuthAction === 'function') {
            pendingSimulationLabelAuthAction();
        }
    });

    const closeSimMap = () => closeModal('simulationMapModal');
    document.getElementById('closeSimulationMapBtn')?.addEventListener('click', closeSimMap);
    document.getElementById('saveSimulationMapBtn')?.addEventListener('click', closeSimMap);

    document.getElementById('resetSimulationMapBtn')?.addEventListener('click', function() {
        simulationMap = JSON.parse(JSON.stringify(SIM_MAP_DEFAULTS));
        saveSimulationMap();
        syncSimulationMapControlsFromState();
        if (document.getElementById('simulationModal')?.classList.contains('active')) {
            drawSimulationCanvas();
        }
    });

    [
        'simWpNamesEnabled', 'simWpNameSize',
        'simWpTriangleEnabled', 'simWpTriangleSize',
        'simRoutesEnabled', 'simBoundariesEnabled',
        'simLatLonLinesEnabled', 'simCenterWpEnabled',
        'simAirportsEnabled', 'simRunwaysEnabled',
        'simLabelSize'
    ].forEach(id => {
        const el = document.getElementById(id);
        if (!el) return;
        el.addEventListener('input', applySimulationMapFromControls);
        el.addEventListener('change', applySimulationMapFromControls);
    });

    document.getElementById('simSelectRoutesBtn')?.addEventListener('click', function() {
        const panel = document.getElementById('simRoutesSelectPanel');
        if (!panel) return;
        const isOpen = panel.style.display !== 'none';
        panel.style.display = isOpen ? 'none' : 'block';
        if (!isOpen) {
            renderSimulationRoutesCheckboxes();
        }
    });

    document.getElementById('simRoutesSelectAllBtn')?.addEventListener('click', function() {
        simulationMap.routes.selectedKeys = null; // all routes
        saveSimulationMap();
        renderSimulationRoutesCheckboxes();
        updateSimulationMapSummary();
        drawSimulationCanvas();
    });

    document.getElementById('simRoutesSelectNoneBtn')?.addEventListener('click', function() {
        simulationMap.routes.selectedKeys = []; // none
        saveSimulationMap();
        renderSimulationRoutesCheckboxes();
        updateSimulationMapSummary();
        drawSimulationCanvas();
    });

    document.getElementById('simSelectAirportsBtn')?.addEventListener('click', function() {
        const panel = document.getElementById('simAirportsSelectPanel');
        if (!panel) return;
        const isOpen = panel.style.display !== 'none';
        panel.style.display = isOpen ? 'none' : 'block';
        if (!isOpen) renderSimulationAirportsCheckboxes();
    });
    document.getElementById('simAirportsSelectAllBtn')?.addEventListener('click', function() {
        simulationMap.airports.selectedIcaos = null; // all
        saveSimulationMap();
        renderSimulationAirportsCheckboxes();
        updateSimulationAirportsSummary();
        drawSimulationCanvas();
    });
    document.getElementById('simAirportsSelectNoneBtn')?.addEventListener('click', function() {
        simulationMap.airports.selectedIcaos = []; // none
        saveSimulationMap();
        renderSimulationAirportsCheckboxes();
        updateSimulationAirportsSummary();
        drawSimulationCanvas();
    });

    document.getElementById('simSelectRunwaysBtn')?.addEventListener('click', function() {
        const panel = document.getElementById('simRunwaysSelectPanel');
        if (!panel) return;
        const isOpen = panel.style.display !== 'none';
        panel.style.display = isOpen ? 'none' : 'block';
        if (!isOpen) renderSimulationRunwaysCheckboxes();
    });
    document.getElementById('simRunwaysSelectAllBtn')?.addEventListener('click', function() {
        simulationMap.runways.selectedKeys = null; // all
        saveSimulationMap();
        renderSimulationRunwaysCheckboxes();
        updateSimulationRunwaysSummary();
        drawSimulationCanvas();
    });
    document.getElementById('simRunwaysSelectNoneBtn')?.addEventListener('click', function() {
        simulationMap.runways.selectedKeys = []; // none
        saveSimulationMap();
        renderSimulationRunwaysCheckboxes();
        updateSimulationRunwaysSummary();
        drawSimulationCanvas();
    });

    document.getElementById('pauseSimulationBtn')?.addEventListener('click', function() {
        // If in speed/rewind mode: return to normal x1
        if (simulationRate !== 1) {
            setSimulationRate(1);
            updateSimulationSpeedStatusUI();
            updatePauseButtonUI();
            return;
        }
        // Otherwise: Pause/Play toggle
        setSimulationPaused(!simulationIsPaused);
    });

    document.getElementById('fastForwardSimulationBtn')?.addEventListener('click', function() {
        // Forward speed: x2 -> x4 -> x8 -> x16 (max)
        if (simulationRate < 0) {
            setSimulationRate(2);
            return;
        }
        if (simulationRate === 1) setSimulationRate(2);
        else setSimulationRate(Math.min(16, simulationRate * 2));
    });

    document.getElementById('rewindSimulationBtn')?.addEventListener('click', function() {
        // Rewind speed: x2 -> x4 -> x8 -> x16 (max), but negative
        if (simulationRate > 0) {
            setSimulationRate(-2);
            return;
        }
        const mag = Math.min(16, Math.abs(simulationRate) * 2);
        setSimulationRate(-mag);
    });

    document.getElementById('stopSimulationBtn')?.addEventListener('click', function() {
        openModal('stopSimulationConfirmModal');
    });

    // Resize: keep exercise editor canvas fitted
    window.addEventListener('resize', function() {
        if (!document.getElementById('editExerciseModal')?.classList.contains('active')) return;
        initExerciseEditorCanvas();
        autoFitExerciseEditorZoom();
        drawExerciseEditorCanvas();
    });
});
