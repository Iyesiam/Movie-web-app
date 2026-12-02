#!/bin/bash
# Away from home: movienest.local still opens MovieNest on this Mac, and only on it.
# The name is registered on the Mac's own loopback ("-lo": never sent to the
# network it is on), for IPv4 and IPv6 so browsers don't wait on a lookup.
# Run by launchd while away; the watcher swaps it for run-name.sh at home.
source "$(dirname "$0")/common.sh"
name="$(grep -E '^LOCAL_NAME=' "$APP_DIR/backend/.env" | cut -d= -f2- | tr -d '[:space:]')"
port="$(grep -E '^WEB_PORT=' "$APP_DIR/backend/.env" | cut -d= -f2- | tr -d '[:space:]')"
log "away from home: ${name:-movienest}.local opens MovieNest on this Mac only"
dns-sd -lo -P "MovieNest (IPv6)" _http._tcp local "${port:-80}" "${name:-movienest}.local" ::1 &
exec dns-sd -lo -P "MovieNest" _http._tcp local "${port:-80}" "${name:-movienest}.local" 127.0.0.1
