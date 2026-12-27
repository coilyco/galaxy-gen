#!/usr/bin/env bash
# Stage the served site tree into site-artifact/site/ for coilyco/deploy to publish.
# The tree is the image's own web root, so what ships is what the image served.
set -euo pipefail

cd "$(dirname "$0")/.."

tag="site-build:local"
docker build --platform linux/amd64 --build-arg SENTRY_DSN="${SENTRY_DSN:-}" --tag "${tag}" .
container="$(docker create "${tag}")"
trap 'docker rm -f "${container}" >/dev/null' EXIT

rm -rf site-artifact
mkdir -p site-artifact/site
docker cp "${container}:/usr/share/nginx/html/." site-artifact/site/
[ -s site-artifact/site/index.html ] || {
  echo "stage-site-artifact: the image has no index.html." >&2
  exit 1
}
