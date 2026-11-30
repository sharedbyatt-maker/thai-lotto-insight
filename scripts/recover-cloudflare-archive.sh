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
  failed=$(jq -er '.run.failed | numbers' <<< "$result")
  if (( failed > 0 )); then
    echo "::error::Full-prize backfill reported $failed failed draw(s); archive recovery is not complete."
    exit 1
  fi
  processed=$(jq -er '.run.processed | numbers' <<< "$result")
  if (( processed == 0 )); then break; fi
done
test "$processed" -eq 0

coverage=$(curl --silent --show-error --fail --max-time 40 "$origin/api/dashboard")
jq -ce '.coverage | select(.verifiedDraws >= 100 and .fullPrizeDraws == .verifiedDraws)' <<< "$coverage"
