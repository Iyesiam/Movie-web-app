# Shared by the ops scripts. Paths are worked out from where this folder is.
OPS_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
APP_DIR="$(cd "$OPS_DIR/.." && pwd)"
LOG_DIR="$HOME/Library/Logs/MovieNest"
AGENTS="$HOME/Library/LaunchAgents"
DOMAIN="gui/$(id -u)"
WATCH_LABEL="com.movienest.watch"
API_LABEL="com.movienest.api"
WEB_LABEL="com.movienest.web"
NAME_LABEL="com.movienest.name"
HERE_LABEL="com.movienest.name-here"
AWAKE_LABEL="com.movienest.awake"
export PATH="/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin:$PATH"
mkdir -p "$LOG_DIR"

log() { echo "$(date '+%Y-%m-%d %H:%M:%S') $*"; }

# This Mac's address on the network it is on (Wi-Fi first, then Ethernet)
lan_ip() { ipconfig getifaddr en0 2>/dev/null || ipconfig getifaddr en1 2>/dev/null; }
