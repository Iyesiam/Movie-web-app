#!/bin/bash
# The API, as launchd runs it (restarted if it stops).
source "$(dirname "$0")/common.sh"
cd "$APP_DIR/backend" || exit 1
until mysqladmin ping >/dev/null 2>&1; do sleep 2; done
exec "$NODE" src/server.js
