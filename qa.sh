#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
case "${1:---list}" in
 --list) cat qa/QA-SEQUENCE.md ;;
 --collect)
  host="${2:-}"
  [[ "$host" =~ ^[0-9]{1,3}(\.[0-9]{1,3}){3}$ ]] || exit 2
  umask 077
  mkdir -p qa-local
  report="qa-local/$(date +%Y%m%d-%H%M%S)-$$.txt"
  ssh -o BatchMode=yes -o ConnectTimeout=10 -o ServerAliveInterval=5 -o ServerAliveCountMax=2 -o StrictHostKeyChecking=yes "root@$host" ' 
    check() {
      name="$1"; shift
      printf "QA_BEGIN %s\n" "$name"
      if "$@"; then printf "QA_RESULT %s PASS\n" "$name"; else printf "QA_RESULT %s FAIL\n" "$name"; fi
    }
    check VERSION_READ cat /media/developer/apps/usr/palm/applications/com.infinitimoney.tvhome/appinfo.json
    check CONFIGD_READ sh /home/root/lg-tv-vibehack/legacy-home.sh configd-status
    check HOME_READ sh /home/root/lg-tv-vibehack/legacy-home.sh status
    check NETWORK_ONLINE sh -c "connmanctl state | grep -E \"State = online[[:space:]]*\$\""
    check RAM_READ grep MemAvailable /proc/meminfo
    check BOOT_READ cat /proc/sys/kernel/random/boot_id
  ' 2>&1 | tee "$report"
  echo "Bằng chứng: $report"
  if grep -q '^QA_RESULT .* FAIL$' "$report"; then exit 1; fi
  for id in VERSION_READ CONFIGD_READ HOME_READ NETWORK_ONLINE RAM_READ BOOT_READ; do
    grep -qx "QA_RESULT $id PASS" "$report" || exit 1
  done
 ;;
 *) echo 'Dùng --list hoặc --collect IP'; exit 2 ;;
esac
