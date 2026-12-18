#!/usr/bin/env bash
# Install a new copy into the official Nextcloud Docker image; pilot defaults to admin.
set -euo pipefail
cd "$(dirname "$0")/.."
container="${1:?Usage: scripts/install-docker.sh CONTAINER [GROUP]}"
group="${2:-admin}"
archive="dist/cad_sidebar_preview.tar.gz"
test -f "$archive" || { echo 'Run npm ci && npm run package first.' >&2; exit 1; }
root=/var/www/html/custom_apps
app="$root/cad_sidebar_preview"
docker exec "$container" test -d "$root"
if docker exec "$container" test -e "$app"; then
  echo "App already installed. Back it up and follow the documented update procedure." >&2
  exit 1
fi
remote="$(docker exec "$container" mktemp /tmp/cad-sidebar.XXXXXX)"
trap 'docker exec "$container" rm -f "$remote" >/dev/null 2>&1 || true' EXIT
docker cp "$archive" "$container:$remote"
docker exec "$container" tar -xzf "$remote" -C "$root"
docker exec "$container" chown -R www-data:www-data "$app"
docker exec "$container" php -l "$app/lib/AppInfo/Application.php"
docker exec "$container" php -l "$app/lib/Listener/LoadScripts.php"
docker exec -u www-data -w /var/www/html "$container" php occ app:enable --groups="$group" cad_sidebar_preview
echo "Installed for group $group. Refresh Files; test with a copy of a drawing."
