#!/usr/bin/env bash
# CeneBOARD - local launcher for macOS and Linux.
# Builds and serves the dashboard at http://localhost:5173. Press Ctrl+C to stop.
set -euo pipefail

cd "$(dirname "$0")/.."

if ! command -v node >/dev/null 2>&1; then
  echo "Node.js was not found. Install Node.js 18.18 or newer from https://nodejs.org and try again."
  exit 1
fi

if [ ! -d node_modules ]; then
  echo "Installing project dependencies - first run only..."
  npm ci
fi

echo "Building CeneBOARD..."
npm run build

echo ""
echo "Starting CeneBOARD at http://localhost:5173"
echo "Use the same browser profile and this exact address each time, or your data will not appear."
echo "Press Ctrl+C to stop."
echo ""

(
  sleep 2
  if command -v open >/dev/null 2>&1; then
    open "http://localhost:5173"
  elif command -v xdg-open >/dev/null 2>&1; then
    xdg-open "http://localhost:5173" >/dev/null 2>&1 || true
  fi
) &

npm run preview
