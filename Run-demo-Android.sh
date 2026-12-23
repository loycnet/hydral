#!/usr/bin/env bash
# Starts the React Native demo on Android (npm run android), starting an emulator if no device is
# connected. Arguments go to the script, e.g. ./Run-demo-Android.sh --release (see
# @loyc/hydral-native/demo/scripts/android.mts). If it fails in a terminal, it waits for Enter so a
# window opened for it stays open long enough to read the error.
cd "$(dirname "$0")" || exit
npm run android -- "$@" || { status=$?; [ -t 0 ] && read -rp "Press Enter to close"; exit $status; }
