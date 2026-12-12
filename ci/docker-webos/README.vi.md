# Docker Runner riêng — LG TV webOS

Phạm vi duy nhất: LG TV webOS. Không sửa workflow hiện hữu, gate, nhánh main, XSMB, Windows QA, thiết bị TV hay firmware. Không dùng Docker socket, bind mount, volume chung, privileged, SSH key, secret sản xuất hoặc mạng host. Runner dùng một lần, giới hạn mặc định 2 CPU / 3 GiB RAM / 256 PID; điều chỉnh sau đo tải. Không tự khởi động lại bằng token cũ.

## P0 — Kiểm tra Docker trên máy Windows/Linux
Chạy trong Bash/WSL2 hoặc Git Bash UCRT64 có Docker Compose và Docker Linux amd64. Python chỉ chạy trong container; không cần cài Python trên Windows. Phiên bản và SHA256 đã ghim tại runner.env; khi cập nhật, đối chiếu trang Settings > Actions > Runners > New self-hosted runner hoặc release chính thức https://github.com/actions/runner/releases. Không lưu token vào tệp.

Từ thư mục ci/docker-webos:
```bash
bash verify.sh
```
Build cần mạng để tải gói và xác minh SHA256; các container kiểm tra cấu hình và selftest không có mạng, không đăng ký runner và không chứng minh CI/IPK đã đạt.

## P1 — Đăng ký có kiểm soát (chưa bật)
Repo lg-tv-webos hiện public. GitHub khuyến cáo không gắn self-hosted runner trực tiếp vào repo public. Container riêng không phải ranh giới bảo mật tuyệt đối. Tham khảo https://docs.github.com/en/actions/reference/security/secure-use.

Giữ nguyên CI GitHub-hosted công khai. Nếu chủ repo phê duyệt, tạo kho CI private riêng infiniti-money/lg-tv-webos-ci, chỉ đưa commit tin cậy vào đó. Không tự đổi visibility của kho public. Chủ repo đã chọn phương án tạo kho private; thực thi `bash prepare-private.sh --create-private` bằng GitHub CLI đăng nhập đúng tài khoản. Chạy trong VM chuyên dụng dùng một lần, có firewall ngăn LAN/TV/host và không có credential khác; không kích hoạt trên Docker Engine dùng chung KHOVATTU nếu chưa kiểm chứng cách ly. Kiểm tra quyền GitHub CLI, không cấp token quá mức cần thiết. Khi đã đủ điều kiện, chạy `bash start-private.sh --isolated-vm-confirmed` trong môi trường đó. Script xác minh visibility private rồi cấp token đăng ký một lần. Workflow kiểm thử Docker trên GitHub-hosted được bổ sung độc lập, không thay thế gate. Kho private đã được tạo và workflow `.github/workflows/webos-smoke.yml` đã được commit. Chỉ kích hoạt thủ công sau khi kiểm tra quyền truy cập và xác minh VM/firewall. Dùng `bash status.sh` để xem trạng thái. Nếu phiên chạy lỗi, giữ log, kiểm tra đăng ký còn sót rồi mới chạy lại; không tự cấp token vô hạn. Chỉ job trong kho CI private có nhãn self-hosted, linux, x64, webos mới phù hợp. Không chạy mã PR không tin cậy.

## Nghiệm thu / quay lui
1. Xác minh build image, SHA256, selftest, giới hạn tài nguyên và mạng.
2. Sau khi phê duyệt kho CI private: xác minh runner Online, chạy job smoke với quyền tối thiểu, runner tự hủy đăng ký sau một job và container tự xóa.
3. Kiểm tra build IPK/QA phần mềm với commit tin cậy, không kết nối TV. Windows QA và kiểm thử thiết bị thật không chuyển sang Linux.
4. Quay lui: dừng runner của project này, xóa đăng ký còn sót ở kho CI nếu có; không dùng docker system prune, không ảnh hưởng dự án khác.
5. Ghi lại run ID và kết quả thật. Không đánh dấu PASS nếu chưa có bằng chứng.

Trạng thái: Docker Compose v5.6.1 đã được báo cáo trên INFINITI-SELLER; lỗi thiếu Python Windows được sửa bằng Python trong container; chưa có kết quả build/selftest sau sửa, chưa đăng ký runner. CI GitHub-hosted chỉ là kiểm thử độc lập, không chứng minh cách ly mạng thực tế trên KHOVATTU.

## P2 — Sửa CRLF và vận hành giám sát
Log INFINITI-SELLER: build 208,3 giây, PASS cấu hình Compose; selftest lỗi bash\\r do CRLF. Dockerfile chuẩn hóa LF ngay trong image, .gitattributes chỉ áp dụng thư mục runner. Chạy git pull --ff-only rồi bash verify.sh; không cần xóa cache. Workflow mới mô phỏng CRLF trước build để kiểm tra hồi quy.

Sau khi selftest đạt, VM riêng và firewall đã được xác minh thực tế, quyền kho private đã kiểm tra: chạy bash supervise.sh --isolated-vm-confirmed. Script khóa phiên cục bộ, kiểm tra đăng ký trùng, cấp token mới theo từng lần thử, tối đa 3 lần khi phiên lỗi; dừng nếu còn đăng ký cũ. Không tự xóa runner, không lặp vô hạn và không tự chạy sau khi job kết thúc. Đây chưa phải dịch vụ tự khởi động theo Windows. Tại cửa sổ khác dùng bash status.sh; chỉ khi runner Online, chạy workflow thủ công bằng gh workflow run webos-smoke.yml -R infiniti-money/lg-tv-webos-ci. Kiểm tra kết quả run trên Actions; không xem exit code runner là bằng chứng job PASS.
