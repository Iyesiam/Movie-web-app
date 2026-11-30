#!/bin/bash
# Run by launchd every minute and whenever the network changes: MovieNest runs
# while this Mac is on the home Wi-Fi (its router's MAC is HOME_ROUTER_MAC in
# backend/.env) and stops when it leaves. MySQL is started at home but never
# stopped (other projects use it).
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

if [ -n "$home_mac" ] && [ -n "$current" ] && [ "$(pad "$current")" = "$(pad "$home_mac")" ]; then
  if ! mysqladmin ping >/dev/null 2>&1; then
    log "home Wi-Fi: starting MySQL"
    mysql.server start >/dev/null 2>&1
  fi
  for label in "$API_LABEL" "$WEB_LABEL"; do
    if ! running "$label"; then
      log "home Wi-Fi: starting $label"
      launchctl bootstrap "$DOMAIN" "$AGENTS/$label.plist"
    fi
  done
else
  for label in "$API_LABEL" "$WEB_LABEL"; do
    if running "$label"; then
      log "not on the home Wi-Fi (router ${current:-none}): stopping $label"
      launchctl bootout "$DOMAIN/$label"
    fi
  done
fi
