#!/usr/bin/env bash
# Builds, tests and publishes dist/ to the gh-pages branch (one commit, replaced each time).
set -euo pipefail
cd "$(dirname "$0")/.."; npm run build; npm test
url="$(git remote get-url origin)"; name="$(git config user.name)"; mail="$(git config user.email)"; rev="$(git rev-parse --short HEAD)"
tmp="$(mktemp -d)"; trap 'rm -rf "$tmp"' EXIT; cp -r dist/. "$tmp/"; cd "$tmp"
git init -q -b gh-pages; git config user.name "$name"; git config user.email "$mail"; git add -A; git commit -qm "Site built from $rev"; git push -qf "$url" gh-pages; echo "published $rev"
