#!/usr/bin/env bash
# End-to-end smoke tests on the web build (needs Playwright + Chromium installed globally).
set -e
cd "$(dirname "$0")/.."
export WEB_DIR=${WEB_DIR:-/tmp/doomscroll-web}
npx expo export -p web --output-dir "$WEB_DIR" > /dev/null
npx tsx e2e/make-save.ts > /tmp/e2e-save.json
for f in e2e/*.smoke.js; do echo "▶ $f"; node "$f"; done
