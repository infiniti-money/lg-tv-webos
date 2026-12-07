#!/usr/bin/env bash
# Run on the host (Git Bash/MSYS/Linux), never inside SSH. No TV installation.
set -euo pipefail
umask 077
target=${1:-}
if [[ ! "$target" =~ ^root@[0-9]{1,3}(\.[0-9]{1,3}){3}$ ]]; then
  echo "Usage: bash scripts/permanent-monitor.sh root@TV_IPV4" >&2; exit 2
fi
dir=$(cd "$(dirname "$0")" && pwd)
out=$(mktemp "./infiniti-permanent-monitor.XXXXXX")
echo "Local report: $out"
# One SSH session, existing credentials; no automatic reconnect or password logging.
# The remote command reads the JS from stdin and executes only in memory.
if ssh -T -o ServerAliveInterval=10 -o ServerAliveCountMax=3 "$target" '/usr/bin/node -e "$(cat)"' < "$dir/permanent-monitor-sample.js" | tee "$out"; then
  echo "Completed: $out"
else
  echo "Incomplete or unhealthy samples: $out" >&2
  exit 1
fi
