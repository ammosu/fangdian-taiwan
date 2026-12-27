#!/usr/bin/env bash
# Redeploy the latest remote main revision, never local changes.
set -euo pipefail
cd "$(dirname "$0")/.."
gh workflow run pages.yml --ref main
