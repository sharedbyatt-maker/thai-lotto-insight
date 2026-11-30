#!/usr/bin/env bash
set -euo pipefail

origin=${1:?Pass the deployed Worker origin}
: "${SYNC_TOKEN:?A deployment sync credential is required}"

call() {
  local path=$1 response status body attempt
  shift
  for attempt in 1 2 3 4; do
    response=$(curl --silent --show-error --connect-timeout 15 --max-time 100 \
      -w '\n__HTTP_STATUS__:%{http_code}' \
      -H "X-Sync-Token: $SYNC_TOKEN" "$@" "$origin/api/admin/$path") || response=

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
\n__HTTP_STATUS__:000'
    status=${response##*__HTTP_STATUS__:}
    body=${response%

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
\n'__HTTP_STATUS__:*}
    if [[ "$status" =~ ^2[0-9][0-9]$ ]]; then
      printf '%s' "$body"
      return 0
    fi
    if (( attempt < 4 )); then sleep 3; fi
  done
  printf '::error::Archive recovery endpoint %s returned HTTP %s. Response: %s\n' "$path" "$status" "$body" >&2
  return 1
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
