#!/usr/bin/env bash
set -euo pipefail
cd -- "$(dirname -- "${BASH_SOURCE[0]}")"
# Không kích hoạt repo công khai lg-tv-webos. Mirror private phải được duyệt trước.
target=infiniti-money/lg-tv-webos-ci
visibility=$(gh api "repos/$target" --jq '.visibility')
if [[ "$visibility" != private ]]; then
  echo 'Từ chối đăng ký: kho CI chưa được xác minh private.' >&2
  exit 1
fi
docker compose build runner
gh api --method POST "repos/$target/actions/runners/registration-token" --jq '.token' |
  docker compose --profile private-ci run --rm -T runner
