#!/usr/bin/env bash
set -euo pipefail

origin=${1:?Pass the deployed Worker origin}
: "${SYNC_TOKEN:?A deployment sync credential is required}"

call() {
  local path=$1
  shift
  curl --silent --show-error --fail-with-body --connect-timeout 15 --max-time 100 \
    --retry 3 --retry-delay 3 --retry-all-errors \
    -H "Authorization: Bearer $SYNC_TOKEN" "$@" "$origin/api/admin/$path"
}

for ((batch=1; batch<=160; batch++)); do
  result=$(call sync --data 'limit=5&deferAnalysis=true')
  jq -ce '{status, processed, imported, duplicates, failures, remaining}' <<< "$result"
  remaining=$(jq -er '.remaining | numbers' <<< "$result")
  if (( remaining == 0 )); then break; fi
done
test "$remaining" -eq 0

for ((batch=1; batch<=240; batch++)); do
  result=$(call full-prize-backfill --data 'limit=5')
  jq -ce '.run | {processed, completed, failed, full, summary}' <<< "$result"
  processed=$(jq -er '.run.processed | numbers' <<< "$result")
  if (( processed == 0 )); then break; fi
done
test "$processed" -eq 0

call analyze -X POST | jq -ce '{status, sampleSize, predictionTarget} | select(.status == "ready")'
coverage=$(curl --silent --show-error --fail --max-time 40 "$origin/api/dashboard")
jq -ce '.coverage | select(.verifiedDraws >= 100)' <<< "$coverage"
