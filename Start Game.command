#!/bin/bash
cd "$(dirname "$0")"

if ! command -v node >/dev/null 2>&1; then
  echo "============================================================"
  echo "  Node.js is not installed on this Mac yet."
  echo "  Please install Node.js LTS from https://nodejs.org"
  echo "  and then double-click Start Game.command again."
  echo "============================================================"
  read -p "Press Enter to close..."
  exit 1
fi

if [ ! -d "node_modules" ]; then
  echo "Installing game dependencies (first-time setup)..."
  npm install
fi

if [ ! -d "dist" ]; then
  echo "Building Trivia Murder Party — Classroom Edition..."
  npm run build
fi

echo "Starting offline classroom server on port 3456..."
(sleep 1.5 && PORT=$(cat /tmp/trivia-murder-party.port 2>/dev/null || echo 3456) && open "http://localhost:${PORT}") &
node server/index.js
