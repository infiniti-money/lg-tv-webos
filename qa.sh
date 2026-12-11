#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
case "${1:---list}" in
 --list) cat qa/QA-SEQUENCE.md ;;
 --collect)
  host="${2:-}"
  [[ "$host" =~ ^[0-9]{1,3}(\.[0-9]{1,3}){3}$ ]] || { echo 'IP không hợp lệ'; exit 2; }
  mkdir -p qa-local
  report="qa-local/$(date +%Y%m%d-%H%M%S)-$$.txt"
  ssh -o BatchMode=yes -o ConnectTimeout=10 -o StrictHostKeyChecking=yes "root@$host" 'echo "=== VERSION ==="; cat /media/developer/apps/usr/palm/applications/com.infinitimoney.tvhome/appinfo.json; echo "=== CONFIGD ==="; sh /home/root/lg-tv-vibehack/legacy-home.sh configd-status; echo "=== HOME ==="; sh /home/root/lg-tv-vibehack/legacy-home.sh status; echo "=== NETWORK ==="; connmanctl state; echo "=== RAM ==="; grep MemAvailable /proc/meminfo; cat /proc/loadavg; echo "=== BOOT ==="; cat /proc/sys/kernel/random/boot_id' | tee "$report"
  echo "Đã thu thập bằng chứng: $report; chưa kết luận PASS."
 ;;
 *) echo 'Dùng --list hoặc --collect IP'; exit 2 ;;
esac
