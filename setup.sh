#!/usr/bin/env bash
set -euo pipefail

if ! command -v pi >/dev/null 2>&1; then
  echo "error: pi command not found" >&2
  exit 1
fi

if [[ -f settings.json ]]; then
  pi install || true
fi

find extensions -mindepth 2 -maxdepth 2 -name package.json -print0 2>/dev/null | while IFS= read -r -d '' package_json; do
  dir="$(dirname "$package_json")"
  echo "installing extension deps: $dir"
  if [[ -f "$dir/package-lock.json" ]]; then
    (cd "$dir" && npm ci)
  else
    (cd "$dir" && npm install)
  fi
done
