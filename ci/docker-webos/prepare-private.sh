#!/usr/bin/env bash
set -euo pipefail
cd -- "$(dirname -- "${BASH_SOURCE[0]}")"
target=infiniti-money/lg-tv-webos-ci
[[ "${1:-}" == --create-private ]] || { echo 'Dùng --create-private để xác nhận tạo kho riêng.' >&2; exit 64; }
[[ "$(gh api user --jq .login)" == infiniti-money ]] || { echo 'Sai tài khoản GitHub.' >&2; exit 1; }
if gh repo view "$target" --json visibility >/dev/null 2>&1; then
  [[ "$(gh api "repos/$target" --jq .visibility)" == private ]] || exit 1
  echo 'Kho private đã tồn tại; không ghi đè.'
else
  gh repo create "$target" --private --add-readme --description 'CI nội bộ riêng cho LG TV webOS'
fi
[[ "$(gh api "repos/$target" --jq .visibility)" == private ]]
# Không sao chép secret, mã nguồn, collaborator hoặc thay đổi repo public.
echo 'Đã xác minh kho private. Cài workflow smoke riêng sau khi kiểm tra quyền truy cập.'
