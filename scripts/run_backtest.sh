#!/bin/bash
# Run script: loads environment and executes backtest with optional config

set -e

# Load .env if present
if [ -f ".env" ]; then
    echo "Loading environment from .env..."
    export $(grep -v '^#' .env | xargs)
fi

# Default config file
CONFIG_FILE="config.json"

# Parse command line arguments
while [[ $# -gt 0 ]]; do
    case $1 in
        --config)
            CONFIG_FILE="$2"
            shift 2
            ;;
        --ui)
            echo "Starting UI server..."
            exec node ui/server.js
            ;;
        --help)
            echo "Usage: $0 [--config <config_file>] [--ui]"
            echo "  --config <file>   Use specific config file (default: config.json)"
            echo "  --ui              Start the web UI server instead of CLI backtest"
            echo "  --help            Show this help"
            exit 0
            ;;
        *)
            echo "Unknown option: $1"
            echo "Use --help for usage information"
            exit 1
            ;;
    esac
done

# Check if required files exist
if [ ! -f "main.js" ]; then
    echo "ERROR: main.js not found. Run 'bash scripts/restore_structure.sh' first."
    exit 1
fi

if [ ! -f "$CONFIG_FILE" ]; then
    echo "ERROR: Config file not found: $CONFIG_FILE"
    echo "Available configs:"
    find . -name "*.json" -type f | grep -E "(config|cfg)" || echo "  No config files found"
    exit 1
fi

if [ ! -f "package.json" ]; then
    echo "ERROR: package.json not found. Run 'bash scripts/restore_structure.sh' first."
    exit 1
fi

# Check if dependencies are installed, auto-install if missing
if [ ! -d "node_modules" ]; then
    echo "Dependencies not found. Installing automatically..."
    if command -v npm >/dev/null 2>&1; then
        npm ci 2>/dev/null || npm install
    else
        echo "ERROR: npm not found. Please install Node.js first."
        exit 1
    fi
fi

echo "Starting backtest with config: $CONFIG_FILE"
exec node main.js --config "$CONFIG_FILE"