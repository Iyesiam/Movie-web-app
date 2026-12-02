#!/bin/bash
# Keeps this Mac from going to sleep by itself, so the household can watch.
# Loaded by the watcher while the Mac is on the home Wi-Fi (on battery too);
# unloading it lets the Mac sleep as usual. A closed lid still sleeps the Mac.
source "$(dirname "$0")/common.sh"
log "keeping this Mac awake (home Wi-Fi)"
# -i: no sleeping when idle, plugged in or on battery. The screen still turns off.
exec caffeinate -i
