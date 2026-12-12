#!/usr/bin/env bash
set -euo pipefail
cd -- "$(dirname -- "${BASH_SOURCE[0]}")"
unset RUNNER_VERSION RUNNER_SHA256
# Git Bash/MSYS2: không chuyển đối số đường dẫn Linux sang Windows.
export MSYS2_ARG_CONV_EXCL='*'
docker info --format '{{.OSType}}/{{.Architecture}}' | grep -Eq '^linux/(x86_64|amd64)$'
docker compose version
sed 's/\r$//' entrypoint.sh | bash -n
for script in start-private.sh verify.sh status.sh prepare-private.sh supervise.sh; do
  bash -n "$script"
done
docker compose --env-file runner.env --profile private-ci config --quiet
docker compose --env-file runner.env build selftest
# Python nằm trong image, không cần cài Python trên Windows.
docker compose --env-file runner.env --profile private-ci config --format json | \
  docker compose --env-file runner.env run --rm -T --entrypoint python3 selftest -c '
import json,sys
c=json.load(sys.stdin)
assert c["name"]=="lg-tv-webos-runner"
assert set(c["services"]) == {"selftest", "runner"}
for name,s in c["services"].items():
    assert s["user"]=="10001:10001"
    assert s["cap_drop"]==["ALL"]
    assert any(x in s["security_opt"] for x in ("no-new-privileges:true", "no-new-privileges=true"))
    assert not s.get("privileged") and not s.get("volumes")
    assert not s.get("ports") and s.get("network_mode")!="host"
    assert s["pids_limit"]==256
assert c["services"]["selftest"]["network_mode"]=="none"
assert c["services"]["selftest"]["read_only"]
assert set(c["services"]["runner"]["networks"]) == {"webos-ci"}
print("PASS: cấu hình cách ly Compose")
'
docker compose --env-file runner.env run --rm -T selftest
docker image inspect lg-tv-webos-runner:local --format 'Image ID: {{.Id}}'
printf '%s\n' 'PASS: build và selftest Docker. Chưa đăng ký GitHub.'
