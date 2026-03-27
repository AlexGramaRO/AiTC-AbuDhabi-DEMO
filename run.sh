#!/bin/bash

# run.sh - Run script for web application
# Activates virtual environment, runs the server, and opens browser

set -e  # Exit on error

# Get the directory where this script is located
SCRIPT_DIR="$( cd "$( dirname "${BASH_SOURCE[0]}" )" && pwd )"

# Change to the script's directory
cd "$SCRIPT_DIR"

# Colors for output
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m' # No Color

# Function to check if a port is available
check_port() {
    local port=$1
    if lsof -Pi :$port -sTCP:LISTEN -t >/dev/null 2>&1 ; then
        return 1  # Port is in use
    else
        return 0  # Port is available
    fi
}

# Function to find an available port
find_available_port() {
    local start_port=$1
    local port=$start_port
    local max_attempts=10
    
    for i in $(seq 0 $max_attempts); do
        if check_port $port; then
            echo $port
            return 0
        fi
        port=$((start_port + i))
    done
    
    return 1
}

echo "🚀 Starting web application..."
echo "📁 Working directory: $(pwd)"

# Check if virtual environment exists
if [ ! -d "venv" ]; then
    echo "❌ Error: Virtual environment not found. Please run ./setup.sh first."
    exit 1
fi

# Activate virtual environment
echo "🔌 Activating virtual environment..."
source venv/bin/activate

# Detect the main server file
SERVER_FILE=""
HOST="0.0.0.0"  # Listen on all interfaces for network access
PORT=5000  # Default port for Flask

# Check for common server files
if [ -f "app.py" ]; then
    SERVER_FILE="app.py"
elif [ -f "main.py" ]; then
    SERVER_FILE="main.py"
elif [ -f "server.py" ]; then
    SERVER_FILE="server.py"
elif [ -f "manage.py" ]; then
    SERVER_FILE="manage.py"
elif [ -f "run.py" ]; then
    SERVER_FILE="run.py"
else
    echo "⚠️  Warning: Could not detect server file (app.py, main.py, server.py, manage.py, or run.py)"
    echo "   Please specify your server file manually or create one of the above."
    exit 1
fi

echo "📄 Found server file: $SERVER_FILE"

# Detect framework and run accordingly
if grep -q "from flask import\|import flask\|Flask" "$SERVER_FILE" 2>/dev/null; then
    echo "🔍 Detected Flask application"
    DEFAULT_PORT=5000
    
    # Check if default port is available, if not find an alternative
    if ! check_port $DEFAULT_PORT; then
        echo "⚠️  Port $DEFAULT_PORT is already in use (possibly AirPlay Receiver on macOS)"
        echo "🔍 Looking for an available port..."
        PORT=$(find_available_port $DEFAULT_PORT)
        if [ $? -ne 0 ]; then
            echo "${RED}❌ Error: Could not find an available port${NC}"
            exit 1
        fi
        echo "✅ Found available port: $PORT"
    else
        PORT=$DEFAULT_PORT
    fi
    
    echo "🌐 Starting Flask server on $HOST:$PORT..."
    python "$SERVER_FILE" --host="$HOST" --port="$PORT" > /tmp/flask_server.log 2>&1 &
    SERVER_PID=$!
    echo "📝 Server PID: $SERVER_PID"
elif grep -q "from fastapi import\|import fastapi\|FastAPI\|uvicorn" "$SERVER_FILE" 2>/dev/null || ([ -f "requirements.txt" ] && grep -q "fastapi\|uvicorn" requirements.txt 2>/dev/null); then
    echo "🔍 Detected FastAPI application"
    PORT=8000  # FastAPI default port
    echo "🌐 Starting FastAPI server on $HOST:$PORT..."
    uvicorn "$(basename $SERVER_FILE .py):app" --host="$HOST" --port="$PORT" &
    SERVER_PID=$!
elif [ "$SERVER_FILE" = "manage.py" ]; then
    echo "🔍 Detected Django application"
    PORT=8000  # Django default port
    echo "🌐 Starting Django server on $HOST:$PORT..."
    python manage.py runserver "$HOST:$PORT" &
    SERVER_PID=$!
else
    # Generic Python server - try to run it directly
    echo "🔍 Running generic Python server"
    PORT=8000  # Generic default port
    echo "🌐 Starting server on $HOST:$PORT..."
    python "$SERVER_FILE" --host="$HOST" --port="$PORT" &
    SERVER_PID=$!
fi

# Wait a moment for server to start and verify it's running
echo "⏳ Waiting for server to start..."
sleep 2

# Verify server started successfully by checking if process is still running
if ! ps -p $SERVER_PID > /dev/null 2>&1; then
    echo "${RED}❌ Error: Server process exited immediately.${NC}"
    echo "📋 Server logs:"
    cat /tmp/flask_server.log 2>/dev/null || echo "No logs available"
    exit 1
fi

# Wait a bit more for server to fully start and bind to port
sleep 2

# Verify server is still running
if ! ps -p $SERVER_PID > /dev/null 2>&1; then
    echo "${RED}❌ Error: Server process died. Check logs:${NC}"
    cat /tmp/flask_server.log 2>/dev/null || echo "No logs available"
    exit 1
fi

echo "✅ Server is running and listening on port $PORT"

# Get local IP address (macOS specific)
LOCAL_IP=$(ipconfig getifaddr en0 2>/dev/null || ipconfig getifaddr en1 2>/dev/null || ifconfig | grep "inet " | grep -v 127.0.0.1 | awk '{print $2}' | head -1 || echo "localhost")

# Check if server is running
if ps -p $SERVER_PID > /dev/null 2>&1; then
    echo ""
    echo "${GREEN}✅ Server is running!${NC}"
    echo ""
    echo "📍 Access your application at:"
    echo "   Local:   http://localhost:$PORT"
    echo "   Network: http://$LOCAL_IP:$PORT"
    echo ""
    
    # Open browser automatically
    echo "🌐 Opening browser..."
    sleep 1
    if [[ "$OSTYPE" == "darwin"* ]]; then
        # macOS - open browser
        open "http://localhost:$PORT" 2>/dev/null &
    elif [[ "$OSTYPE" == "linux-gnu"* ]]; then
        # Linux
        xdg-open "http://localhost:$PORT" 2>/dev/null || sensible-browser "http://localhost:$PORT" 2>/dev/null &
    elif [[ "$OSTYPE" == "msys" || "$OSTYPE" == "cygwin" ]]; then
        # Windows
        start "http://localhost:$PORT" 2>/dev/null &
    fi
    echo "✅ Browser opened at http://localhost:$PORT"
    
    echo ""
    echo "${YELLOW}Press Ctrl+C to stop the server${NC}"
    
    # Trap Ctrl+C and kill server process
    trap "echo ''; echo '🛑 Stopping server...'; kill $SERVER_PID 2>/dev/null; exit 0" INT TERM
    
    # Wait for server process
    wait $SERVER_PID
else
    echo "❌ Error: Server failed to start. Please check the logs above."
    exit 1
fi
