#!/usr/bin/env bash
#
# Tells the IndexNow engines (Bing, Yandex, Seznam, Naver, Yep and the
# Internet Archive) the addresses of continuous-improvement.dev, read from
# docs/landing/sitemap.xml. Google does not take part.
#
# The key is public by design: it is the name and the content of
# docs/landing/<key>.txt, which an engine fetches from the site, in its own
# time, to check the request. The script does not fetch the site itself: a
# GitHub runner is not a place the site can be read from reliably.
#
# Run from the repository root, in the release workflow or on any checkout:
#   bash .github/scripts/indexnow.sh             send the request
#   DRY_RUN=1 bash .github/scripts/indexnow.sh   print the request body and send nothing
#
# It ends with a failure only when docs/landing does not hold exactly one key
# file. An engine that is down, slow or says no gets a warning and exit 0,
# because a search engine must never fail a release.

set -u

host="continuous-improvement.dev"

keys=()
for file in docs/landing/*.txt; do
  name="${file##*/}"
  if [[ "$name" =~ ^[0-9a-f]{32}\.txt$ ]]; then
    keys+=("${name%.txt}")
  fi
done
if [ "${#keys[@]}" -ne 1 ]; then
  echo "::warning::IndexNow needs exactly one key file, named with 32 hex characters and .txt, in docs/landing, and found ${#keys[@]}. Nothing was sent."
  exit 1
fi
key="${keys[0]}"
key_url="https://$host/$key.txt"

urls=$(grep -o '<loc>[^<]*</loc>' docs/landing/sitemap.xml | sed -e 's/<loc>//' -e 's/<\/loc>//' -e 's/.*/"&"/' | paste -sd, -)
body="{\"host\":\"$host\",\"key\":\"$key\",\"keyLocation\":\"$key_url\",\"urlList\":[$urls]}"

if [ "${DRY_RUN:-}" = "1" ]; then
  echo "$body"
  exit 0
fi

status=$(curl -sS --max-time 20 -o /dev/null -w '%{http_code}' -X POST 'https://api.indexnow.org/indexnow' -H 'Content-Type: application/json; charset=utf-8' -d "$body" || true)
echo "IndexNow status: ${status:-none}"
if [ "$status" = "202" ]; then
  echo "::notice::IndexNow received the addresses and has not yet checked the key file (202). A later submission should return 200."
fi
if [ "$status" != "200" ] && [ "$status" != "202" ]; then
  echo "::warning::IndexNow did not accept the submission (status ${status:-none}), so Bing-side engines were not told the site changed. Check that $key_url is live and holds the key, then run this script again from a checkout."
fi
exit 0
