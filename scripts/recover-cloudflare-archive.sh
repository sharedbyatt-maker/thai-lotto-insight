#!/usr/bin/env bash
set -euo pipefail

origin=${1:?Pass the deployed Worker origin}
: "${SYNC_TOKEN:?A deployment sync credential is required}"

call() {
  local path=$1 response
  shift
  if ! response=$(curl --silent --show-error --fail-with-body --connect-timeout 15 --max-time 100 \
    --retry 3 --retry-delay 3 --retry-all-errors \
    -H "X-Sync-Token: $SYNC_TOKEN" "$@" "$origin/api/admin/$path"); then
    printf '::error::Archive recovery endpoint %s failed. Response: %s\n' "$path" "$response" >&2
    return 1
  fi
  printf '%s' "$response"
}

if ! coverage=$(curl --silent --show-error --fail --max-time 40 "$origin/api/dashboard"); then
  echo "::error::Unable to read public archive coverage before backfill."
  exit 1
fi
verified=$(jq -er '.coverage.verifiedDraws | numbers' <<< "$coverage")

# Existing verified summary rows are enough to seed full-prize backfill.
# Only import historical summaries when the archive is genuinely underfilled.
if (( verified < 100 )); then
  for ((batch=1; batch<=160; batch++)); do
    result=$(call sync --data 'limit=5&deferAnalysis=true')
    jq -ce '{status, processed, imported, duplicates, failures, remaining}' <<< "$result"
    remaining=$(jq -er '.remaining | numbers' <<< "$result")
    if (( remaining == 0 )); then break; fi
  done
  test "$remaining" -eq 0
fi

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
