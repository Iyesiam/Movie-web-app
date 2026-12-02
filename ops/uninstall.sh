#!/bin/bash
# Stops MovieNest running by itself (it can still be started by hand).
source "$(dirname "$0")/common.sh"
for label in "$WATCH_LABEL" "$API_LABEL" "$WEB_LABEL" "$NAME_LABEL" "$HERE_LABEL" "$AWAKE_LABEL"; do
  launchctl bootout "$DOMAIN/$label" 2>/dev/null
  rm -f "$AGENTS/$label.plist"
done
echo "Removed: MovieNest no longer starts by itself. Logs are kept in $LOG_DIR"
