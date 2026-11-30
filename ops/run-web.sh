#!/bin/bash
# The website, as launchd runs it (restarted if it stops). Builds first when
# there is no build yet, or the code changed since the last one.
source "$(dirname "$0")/common.sh"
cd "$APP_DIR/frontend" || exit 1
if [ ! -f .next/BUILD_ID ] || [ -n "$(find src next.config.ts package.json -newer .next/BUILD_ID -print -quit 2>/dev/null)" ]; then
  log "building the website"
  "$NPM" run build || exit 1
fi
export NODE_ENV=production
exec "$NODE" server.mjs
