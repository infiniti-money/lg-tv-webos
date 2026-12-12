#!/usr/bin/env bash
set -euo pipefail
cd -- "$(dirname -- "${BASH_SOURCE[0]}")"
unset RUNNER_VERSION RUNNER_SHA256
docker compose --env-file runner.env --profile private-ci ps -a
target=infiniti-money/lg-tv-webos-ci
if ! command -v gh >/dev/null; then echo 'Thiếu GitHub CLI' >&2; exit 2; fi
[[ "$(gh api "repos/$target" --jq .visibility)" == private ]] || exit 3
gh api --paginate "repos/$target/actions/runners?per_page=100" --jq '.runners[] | {name,status,busy,labels:[.labels[].name]}'
