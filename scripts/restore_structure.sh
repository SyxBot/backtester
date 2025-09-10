#!/bin/bash
# Idempotent restoration script: extract SolanaBacktester.zip and organize into target structure

set -e

ZIPFILE="attached_assets/SolanaBacktester_1757531053394.zip"
TEMPDIR="/tmp/solana_extract_$$"
MANIFEST="MANIFEST_REBUILD.md"

# Check if ZIP exists
if [ ! -f "$ZIPFILE" ]; then
    echo "ERROR: ZIP file not found: $ZIPFILE"
    exit 1
fi

echo "Starting restoration from $ZIPFILE..."

# Clean temp directory and extract
rm -rf "$TEMPDIR"
mkdir -p "$TEMPDIR"
unzip -q "$ZIPFILE" -d "$TEMPDIR"

# Initialize manifest
cat > "$MANIFEST" << EOF
# Project Restoration Manifest
Generated on: $(date)
Source: $ZIPFILE

## Files Moved:
EOF

# Function to safely copy files/directories
safe_copy() {
    local src="$1"
    local dst="$2"
    
    if [ -e "$src" ]; then
        if [ -e "$dst" ]; then
            echo "SKIPPED: $dst (already exists)" >> "$MANIFEST"
            echo "  → Skipped $dst (already exists)"
        else
            mkdir -p "$(dirname "$dst")"
            cp -r "$src" "$dst"
            echo "MOVED: $src → $dst" >> "$MANIFEST"
            echo "  → Moved $src to $dst"
        fi
    else
        echo "MISSING: $src (not found in ZIP)" >> "$MANIFEST"
    fi
}

# Extract and organize files from SolanaBacktester folder
SRCROOT="$TEMPDIR/SolanaBacktester"

if [ ! -d "$SRCROOT" ]; then
    echo "ERROR: SolanaBacktester folder not found in ZIP"
    exit 1
fi

echo "Organizing project structure..."

# Core files at root
safe_copy "$SRCROOT/main.js" "./main.js"
safe_copy "$SRCROOT/config.json" "./config.json"
safe_copy "$SRCROOT/package.json" "./package.json"
safe_copy "$SRCROOT/package-lock.json" "./package-lock.json"
safe_copy "$SRCROOT/utils.js" "./utils.js"
safe_copy "$SRCROOT/indicators.js" "./indicators.js"
safe_copy "$SRCROOT/log_integration.js" "./log_integration.js"
safe_copy "$SRCROOT/trades.csv" "./trades.csv"

# Directories
safe_copy "$SRCROOT/strategies" "./strategies"
safe_copy "$SRCROOT/engine" "./engine"
safe_copy "$SRCROOT/data" "./data"
safe_copy "$SRCROOT/ui" "./ui"

# Preserve existing replit.md, but note original
if [ -f "$SRCROOT/replit.md" ] && [ ! -f "./replit.md" ]; then
    safe_copy "$SRCROOT/replit.md" "./replit.md"
fi

echo "" >> "$MANIFEST"
echo "## Project Structure Created:" >> "$MANIFEST"
echo "- main.js (entrypoint)" >> "$MANIFEST"
echo "- config.json (configuration)" >> "$MANIFEST"
echo "- strategies/ (trading strategies)" >> "$MANIFEST"
echo "- engine/ (backtesting engine)" >> "$MANIFEST"
echo "- data/ (data sources)" >> "$MANIFEST"
echo "- ui/ (web interface)" >> "$MANIFEST"

# Clean up temp directory
rm -rf "$TEMPDIR"

echo "Restoration complete! Check $MANIFEST for details."
echo "Next: Install dependencies with 'npm install' and run 'bash scripts/run_backtest.sh'"