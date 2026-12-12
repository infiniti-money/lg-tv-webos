#!/usr/bin/env bash
set -euo pipefail
cd -- "$(dirname -- "${BASH_SOURCE[0]}")"
# Không kích hoạt repo công khai lg-tv-webos.
[[ "${1:-}" == --isolated-vm-confirmed ]] || { echo "Cần xác minh VM riêng và firewall chặn LAN/TV/host trước khi chạy." >&2; exit 64; }
unset RUNNER_VERSION RUNNER_SHA256
[[ "$(gh api user --jq .login)" == infiniti-money ]] || exit 1
target=infiniti-money/lg-tv-webos-ci
visibility=$(gh api "repos/$target" --jq '.visibility')
if [[ "$visibility" != private ]]; then
  echo 'Từ chối đăng ký: kho CI chưa được xác minh private.' >&2
  exit 1
fi
docker compose --env-file runner.env --profile private-ci build runner
gh api --method POST "repos/$target/actions/runners/registration-token" --jq '.token' |
  docker compose --env-file runner.env --profile private-ci run --rm -T runner
