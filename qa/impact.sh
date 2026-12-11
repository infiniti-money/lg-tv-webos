#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
base="${1:?Cần commit nghiệm thu gốc}"
head="$(git rev-parse HEAD)"
base="$(git rev-parse --verify "$base^{commit}")"
git merge-base --is-ancestor "$base" "$head" || { echo 'Không cùng lịch sử; nghiệm thu lại'; exit 2; }
echo "BASE=$base"
echo "HEAD=$head"
git diff --name-status "$base" "$head"
if [[ -n "$(git status --porcelain)" ]]; then
 echo 'RETEST_ALL: cây làm việc có thay đổi'
elif git diff --quiet "$base" "$head"; then
 echo 'REVIEW_BASELINE: mã nguồn không đổi; vẫn phải xác minh bằng chứng và thiết bị'
else
 echo 'RETEST_ALL: chưa có bản đồ phụ thuộc đã xác minh'
fi
