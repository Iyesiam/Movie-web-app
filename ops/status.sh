#!/bin/bash
# What is running, and what the watcher did last.
source "$(dirname "$0")/common.sh"
for label in "$WATCH_LABEL" "$API_LABEL" "$WEB_LABEL" "$NAME_LABEL" "$HERE_LABEL" "$AWAKE_LABEL"; do
  if launchctl print "$DOMAIN/$label" >/dev/null 2>&1; then
    pid="$(launchctl print "$DOMAIN/$label" | awk '/^\tpid =/{print $3}')"
    echo "$label: loaded${pid:+, running (pid $pid)}"
  else
    echo "$label: not loaded"
  fi
done
echo "--- last watcher lines:"; tail -n 5 "$LOG_DIR/watch.log" 2>/dev/null
