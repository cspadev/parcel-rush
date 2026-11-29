#!/usr/bin/env bash
# Downloads the Lovable-hosted assets referenced by src/assets/**/*.asset.json
# into public/__l5e/assets-v1/... so the same URLs work on Vercel.
# Usage: ./fetch-assets.sh https://<your-project>.lovable.app
set -e
HOST="${1:?Lovable published URL, e.g. https://rush-hour-rider.lovable.app}"
HOST="${HOST%/}"
n=0
find src/assets -name '*.asset.json' | while read -r f; do
  url=$(python3 -c "import json,sys;print(json.load(open(sys.argv[1]))['url'])" "$f")
  mkdir -p "public$(dirname "$url")"
  echo "$url"
  curl -sSfL "$HOST$url" -o "public$url"
done
echo "done: $(find public/__l5e -type f | wc -l) files downloaded"
