#!/bin/bash
# Announces "movienest.local" on the home Wi-Fi (Bonjour), pointing at this Mac,
# so phones and laptops can open http://movienest.local. The Mac keeps its own
# name. Run by launchd while at home; restarted by the watcher if the address changes.
source "$(dirname "$0")/common.sh"
name="$(grep -E '^LOCAL_NAME=' "$APP_DIR/backend/.env" | cut -d= -f2- | tr -d '[:space:]')"
port="$(grep -E '^WEB_PORT=' "$APP_DIR/backend/.env" | cut -d= -f2- | tr -d '[:space:]')"
ip="$(lan_ip)"
[ -n "$ip" ] || { log "no network address yet"; sleep 10; exit 1; }
echo "$ip" > "$LOG_DIR/name.ip"
log "announcing ${name:-movienest}.local at $ip"
exec dns-sd -P "MovieNest" _http._tcp local "${port:-80}" "${name:-movienest}.local" "$ip"
