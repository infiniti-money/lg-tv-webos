#!/usr/bin/env bash
set -euo pipefail
cd -- "$(dirname -- "${BASH_SOURCE[0]}")"
[[ "${1:-}" == --isolated-vm-confirmed ]] || { echo 'Chỉ chạy sau khi xác minh VM/firewall riêng.' >&2; exit 64; }
target=infiniti-money/lg-tv-webos-ci
unset RUNNER_VERSION RUNNER_SHA256
export MSYS2_ARG_CONV_EXCL='*'
lock=".webos-supervisor.lock"
mkdir "$lock" || { echo 'Đã có phiên giám sát hoặc khóa cũ; kiểm tra thủ công.' >&2; exit 1; }
trap 'rmdir "$lock"' EXIT
trap 'exit 130' INT
trap 'exit 143' TERM
bash verify.sh
for attempt in 1 2 3; do
  [[ "$(gh api "repos/$target" --jq .visibility)" == private ]] || exit 1
  # Không tạo runner trùng, không tự xóa đăng ký còn sót.
  existing=$(gh api --paginate "repos/$target/actions/runners?per_page=100" --jq '.runners[] | select(any(.labels[]; .name=="webos")) | .name')
  [[ -z "$existing" ]] || { echo 'Còn runner webos; kiểm tra status.sh trước khi tiếp tục.' >&2; exit 1; }
  printf '[%s] Phiên runner %s/3\n' "$(date -u +%FT%TZ)" "$attempt"
  if bash start-private.sh --isolated-vm-confirmed; then
    echo 'Phiên runner kết thúc; kiểm tra kết luận job trên GitHub Actions. Không tự tạo lại sau job.'
    exit 0
  fi
  (( attempt < 3 )) || break
  echo 'Phiên lỗi; kiểm tra lại đăng ký trước lần thử mới.'
  sleep "$((30 * attempt))"
done
echo 'Đã hết số lần thử; dừng an toàn.' >&2
exit 1
