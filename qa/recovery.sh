#!/usr/bin/env bash
set -euo pipefail
host="${1:-}"; action="${2:-}"
[[ "$host" =~ ^[0-9]{1,3}(\.[0-9]{1,3}){3}$ ]] || exit 2
case "$action" in
 backup) command='personal-backup';;
 restore) command='personal-restore';;
 rescue) command='rescue';;
 *) echo 'Chọn backup, restore hoặc rescue'; exit 2;;
esac
printf 'Thao tác %s trên TV %s. Không tự reboot. Nhập XACNHAN: ' "$action" "$host"
read -r answer
[[ "$answer" == XACNHAN ]] || exit 2
ssh -o BatchMode=yes -o StrictHostKeyChecking=yes -o ConnectTimeout=10 "root@$host" "sh /home/root/lg-tv-vibehack/legacy-home.sh $command"
echo 'Đã kết thúc lệnh; cần xác minh trạng thái và bằng chứng trước khi kết luận PASS.'
