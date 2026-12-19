#!/usr/bin/env bash
# Starts the HTML demo (npm run demo). Arguments go to Vite, e.g. ./Run-demo.sh --port 5174
# If it fails in a terminal, it waits for Enter so a window opened for it stays open long enough
# to read the error.
cd "$(dirname "$0")" || exit
npm run demo -- "$@" || { status=$?; [ -t 0 ] && read -rp "Press Enter to close"; exit $status; }
