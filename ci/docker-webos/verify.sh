#!/usr/bin/env bash
set -euo pipefail
cd -- "$(dirname -- "${BASH_SOURCE[0]}")"
docker info --format '{{.OSType}}/{{.Architecture}}' | grep -Eq '^linux/(x86_64|amd64)$'
docker compose version
bash -n entrypoint.sh start-private.sh verify.sh status.sh prepare-private.sh
docker compose --env-file runner.env config --format json | python3 -c '
import json,sys
c=json.load(sys.stdin)
assert c["name"]=="lg-tv-webos-runner"
for name,s in c["services"].items():
    assert s["user"]=="10001:10001"
    assert s["cap_drop"]==["ALL"]
    assert "no-new-privileges:true" in s["security_opt"]
    assert not s.get("privileged") and not s.get("volumes")
    assert not s.get("ports") and s.get("network_mode")!="host"
    assert s["pids_limit"]==256
assert c["services"]["selftest"]["network_mode"]=="none"
assert c["services"]["selftest"]["read_only"]
print("PASS: cấu hình cách ly Compose")
'
docker compose --env-file runner.env build selftest
docker compose --env-file runner.env run --rm -T selftest
docker image inspect lg-tv-webos-runner:local --format 'Image ID: {{.Id}}'
printf '%s\n' 'PASS: build và selftest Docker. Chưa đăng ký GitHub.'
