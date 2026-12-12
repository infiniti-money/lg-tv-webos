#!/usr/bin/env bash
set -euo pipefail
cd /home/runner/actions-runner
case "${1:-selftest}" in
  selftest)
    test "$(id -u)" = 10001
    test ! -S /var/run/docker.sock
    test ! -e /home/runner/.ssh
    test ! -e .runner
    git --version
    python3 --version
    shellcheck --version
    ./bin/Runner.Listener --version
    printf '%s\n' 'PASS: môi trường runner webOS, chưa đăng ký GitHub.'
    ;;
  run-private)
    # Chỉ nhận token đăng ký ngắn hạn qua stdin, không lưu vào env/volume.
    IFS= read -r token
    test -n "$token"
    ./config.sh --unattended --ephemeral --url https://github.com/infiniti-money/lg-tv-webos-ci \
      --token "$token" --name "webos-$(hostname)" --labels webos --work _work
    unset token
    exec ./run.sh
    ;;
  *) echo 'Chế độ không hợp lệ' >&2; exit 64 ;;
esac
