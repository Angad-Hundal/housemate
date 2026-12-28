#!/usr/bin/env bash

set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PID_FILE="$ROOT_DIR/.housemate.pid"

if [[ ! -f "$PID_FILE" ]]; then
  echo "Housemate Expo is not running."
  exit 0
fi

PID="$(cat "$PID_FILE")"
if [[ ! "$PID" =~ ^[0-9]+$ ]]; then
  rm -f "$PID_FILE"
  echo "Removed invalid PID file."
  exit 1
fi

if kill -0 "$PID" 2>/dev/null; then
  CHILDREN="$(ps -axo pid=,ppid= | awk -v pid="$PID" '$2 == pid { print $1 }')"
  for CHILD in $CHILDREN; do
    kill "$CHILD" 2>/dev/null || true
  done
  kill "$PID" 2>/dev/null || true
  echo "Stopped Housemate Expo (PID $PID)."
else
  echo "Housemate Expo was not running."
fi

rm -f "$PID_FILE"
