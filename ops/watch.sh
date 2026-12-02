#!/bin/bash
# Run by launchd every minute and whenever the network changes. MovieNest runs
# wherever this Mac is (for its owner, on this Mac); other devices get in only
# while it is on the home Wi-Fi (its router's MAC is HOME_ROUTER_MAC in
# backend/.env), and only then is movienest.local announced to the network
# (elsewhere the name works on this Mac alone).
source "$(dirname "$0")/common.sh"

home_mac="${MOVIENEST_TEST_HOME_MAC:-$(grep -E '^HOME_ROUTER_MAC=' "$APP_DIR/backend/.env" | cut -d= -f2- | tr 'A-Z' 'a-z' | tr -d '[:space:]')}"
gateway="$(route -n get default 2>/dev/null | awk '/gateway:/{print $2}')"
current=""
if [ -n "$gateway" ]; then
  ping -c 1 -t 1 "$gateway" >/dev/null 2>&1 # so the router is in the arp table
  current="$(arp -n "$gateway" 2>/dev/null | awk '{print $4}' | tr 'A-Z' 'a-z')"
fi
# macOS writes "dc:51:93:9:5e:2" style addresses: pad each part to two digits
pad() { echo "$1" | awk -F: '{for(i=1;i<=NF;i++) printf "%s%02s", (i>1?":":""), $i; print ""}' | tr ' ' '0'; }

running() { launchctl print "$DOMAIN/$1" >/dev/null 2>&1; }

# The API and the website run everywhere: this Mac can always use them, and they
# refuse other devices unless this Mac is at home (backend homeOnly, frontend server.mjs)
for label in "$API_LABEL" "$WEB_LABEL"; do
  running "$label" || { log "starting $label"; launchctl bootstrap "$DOMAIN" "$AGENTS/$label.plist"; }
done
if ! mysqladmin ping >/dev/null 2>&1; then
  log "starting MySQL"
  mysql.server start >/dev/null 2>&1
fi

# movienest.local: at home it is announced to the household (run-name.sh);
# anywhere else it is registered on this Mac only, never on that network (run-name-here.sh)
if [ -n "$home_mac" ] && [ -n "$current" ] && [ "$(pad "$current")" = "$(pad "$home_mac")" ]; then
  running "$HERE_LABEL" && launchctl bootout "$DOMAIN/$HERE_LABEL"
  # Awake at home, plugged in or not, so roommates can watch
  running "$AWAKE_LABEL" || { log "home Wi-Fi: keeping this Mac awake"; launchctl bootstrap "$DOMAIN" "$AGENTS/$AWAKE_LABEL.plist"; }
  if ! running "$NAME_LABEL"; then
    log "home Wi-Fi: announcing movienest.local"
    launchctl bootstrap "$DOMAIN" "$AGENTS/$NAME_LABEL.plist"
  elif [ "$(cat "$LOG_DIR/name.ip" 2>/dev/null)" != "$(lan_ip)" ]; then
    log "home Wi-Fi: this Mac's address changed, announcing it again"
    launchctl kickstart -k "$DOMAIN/$NAME_LABEL"
  fi
else
  if running "$NAME_LABEL"; then
    log "not on the home Wi-Fi (router ${current:-none}): no longer announcing movienest.local"
    launchctl bootout "$DOMAIN/$NAME_LABEL"
  fi
  if running "$AWAKE_LABEL"; then
    log "away from home: letting this Mac sleep again"
    launchctl bootout "$DOMAIN/$AWAKE_LABEL"
  fi
  running "$HERE_LABEL" || launchctl bootstrap "$DOMAIN" "$AGENTS/$HERE_LABEL.plist"
fi
