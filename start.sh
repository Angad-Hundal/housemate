#!/usr/bin/env bash

set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PID_FILE="$ROOT_DIR/.housemate.pid"
LOG_FILE="$ROOT_DIR/.housemate.log"
MODE="${1:-native}"

cd "$ROOT_DIR"

if [[ -f "$PID_FILE" ]]; then
  PID="$(cat "$PID_FILE")"
  if [[ "$PID" =~ ^[0-9]+$ ]] && kill -0 "$PID" 2>/dev/null; then
    echo "Housemate Expo is already running (PID $PID)."
    exit 0
  fi
  rm -f "$PID_FILE"
fi

case "$MODE" in
  native)
    npm start >"$LOG_FILE" 2>&1 &
    ;;
  web)
    npm run web -- --port 8081 >"$LOG_FILE" 2>&1 &
    ;;
  *)
    echo "Usage: ./start.sh [native|web]"
    exit 2
    ;;
esac
PID=$!
echo "$PID" >"$PID_FILE"

echo "Starting Housemate Expo ($MODE mode, PID $PID)..."

for _ in {1..30}; do
  if ! kill -0 "$PID" 2>/dev/null; then
    echo "Housemate Expo exited unexpectedly."
    tail -n 20 "$LOG_FILE"
    rm -f "$PID_FILE"
    exit 1
  fi
  if grep -q "Waiting on http://localhost:8081" "$LOG_FILE" 2>/dev/null; then
    echo "Housemate Expo is ready at http://localhost:8081"
    exit 0
  fi
  sleep 1
done

echo "Housemate Expo started, but the ready message was not detected."
echo "Log: $LOG_FILE"
