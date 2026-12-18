#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
test -f js/sidebar.js
stage="$(mktemp -d)"
trap 'rm -rf "$stage"' EXIT
app="$stage/cad_sidebar_preview"
mkdir -p "$app/LICENSES" dist
cp -r appinfo lib js src "$app/"
cp LICENSE README.md README.es.md package.json package-lock.json vite.config.js "$app/"
cp -r scripts tests "$app/"
# Keep notices for all installed dependencies (including build dependencies).
find node_modules -type f \( -iname 'license' -o -iname 'license.*' -o -iname 'licence*' -o -iname 'notice*' -o -iname 'copying*' \) -print0 |
while IFS= read -r -d '' f; do
  rel="${f#node_modules/}"
  cp "$f" "$app/LICENSES/${rel//\//__}"
done
tar -czf dist/cad_sidebar_preview.tar.gz -C "$stage" cad_sidebar_preview
echo "Built dist/cad_sidebar_preview.tar.gz"
