#!/bin/bash
# Sets MovieNest to run by itself while this Mac is on the home Wi-Fi.
# Run once: bash ops/install.sh   (again after moving the project or changing Node)
set -e
source "$(dirname "$0")/common.sh"
NODE="$(command -v node)"
NPM="$(command -v npm)"
[ -x "$NODE" ] || { echo "Node not found: open a terminal where 'node -v' works and run this again."; exit 1; }
grep -qE '^HOME_ROUTER_MAC=..' "$APP_DIR/backend/.env" || { echo "Set HOME_ROUTER_MAC in backend/.env first (see .env.example)."; exit 1; }
chmod +x "$OPS_DIR"/*.sh
mkdir -p "$AGENTS"

launchctl bootout "$DOMAIN/$HERE_LABEL" 2>/dev/null || true
# One launchd job description: label, script, and whether launchd keeps it alive
plist() {
  local label="$1" script="$2" extra="$3"
  cat > "$AGENTS/$label.plist" <<PLIST
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key><string>$label</string>
  <key>ProgramArguments</key><array><string>/bin/bash</string><string>$OPS_DIR/$script</string></array>
  <key>EnvironmentVariables</key><dict>
    <key>NODE</key><string>$NODE</string>
    <key>NPM</key><string>$NPM</string>
    <key>PATH</key><string>$(dirname "$NODE"):/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin</string>
  </dict>
  <key>StandardOutPath</key><string>$LOG_DIR/${label#com.movienest.}.log</string>
  <key>StandardErrorPath</key><string>$LOG_DIR/${label#com.movienest.}.log</string>
$extra
</dict>
</plist>
PLIST
}

launchctl bootout "$DOMAIN/$HERE_LABEL" 2>/dev/null || true
# The API and the website: kept running while loaded (the watcher loads and unloads them)
plist "$API_LABEL" run-api.sh "  <key>KeepAlive</key><true/><key>ThrottleInterval</key><integer>10</integer>"
plist "$WEB_LABEL" run-web.sh "  <key>KeepAlive</key><true/><key>ThrottleInterval</key><integer>10</integer>"
# The movienest.local name: kept announced while loaded (the watcher loads it at home)
plist "$NAME_LABEL" run-name.sh "  <key>KeepAlive</key><true/><key>ThrottleInterval</key><integer>10</integer>"
# Away from home, the same name on this Mac only (the watcher loads it when not at home)
plist "$HERE_LABEL" run-name-here.sh "  <key>KeepAlive</key><true/><key>ThrottleInterval</key><integer>10</integer>"
# Keeping the Mac awake: kept running while loaded (the watcher loads it at home)
plist "$AWAKE_LABEL" run-awake.sh "  <key>KeepAlive</key><true/><key>ThrottleInterval</key><integer>10</integer>"
# The watcher: at login, every minute, and when the network changes
plist "$WATCH_LABEL" watch.sh "  <key>RunAtLoad</key><true/>
  <key>StartInterval</key><integer>60</integer>
  <key>WatchPaths</key><array><string>/Library/Preferences/SystemConfiguration</string></array>"

launchctl bootout "$DOMAIN/$HERE_LABEL" 2>/dev/null || true
# Anything started by hand earlier (npm run dev / npm start) makes way
for port in 5080 3020 80; do
  pid="$(lsof -tiTCP:$port -sTCP:LISTEN 2>/dev/null || true)"
  [ -n "$pid" ] && kill $pid && echo "stopped what was running on port $port"
done
sleep 1

launchctl bootout "$DOMAIN/$HERE_LABEL" 2>/dev/null || true
launchctl bootout "$DOMAIN/$WATCH_LABEL" 2>/dev/null || true
launchctl bootout "$DOMAIN/$API_LABEL" 2>/dev/null || true
launchctl bootout "$DOMAIN/$WEB_LABEL" 2>/dev/null || true
launchctl bootout "$DOMAIN/$NAME_LABEL" 2>/dev/null || true
launchctl bootout "$DOMAIN/$HERE_LABEL" 2>/dev/null || true
launchctl bootout "$DOMAIN/$AWAKE_LABEL" 2>/dev/null || true
launchctl bootstrap "$DOMAIN" "$AGENTS/$WATCH_LABEL.plist"
echo "Installed. MovieNest runs by itself: at http://movienest.local, on this Mac anywhere and for the household on the home Wi-Fi. Logs: $LOG_DIR"
