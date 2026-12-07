# v1.8.14 — Smart Return Handoff Fix (ứng viên)

Sửa race condition Guardian/Supervisor quan sát trên LG UH850T: Guardian không xóa pulse của chính mình trong rollback; Supervisor xóa sau child exit. Không refresh pulse trong rollback, giữ timeout watchdog 12s/15s và SIGKILL escalation. Tín hiệu dừng hủy handoff; chỉ chấp nhận exit 43/44 khi cờ Permanent và Smart Return còn hợp lệ, không có journal, không dừng và không signal. Đọc lại Configd false trước quan sát hậu rollback. Thêm log phân loại allowlist MIRACAST/CONNECTION_WIZARD/OTHER_OR_UNKNOWN và mã handoff. Không re-arm tự động.

Bằng chứng v1.8.13: boot 15.982s, render 1.5s; rollback PASS, handoff FAIL, disarm 143ms sau GUARDIAN_STOP; chưa biết appId chính xác tại stop. Log Connection Wizard 23:14:12–33 xác nhận 10 mẫu Wizard -> rỗng -> 3 mẫu Live TV, tương tự Miracast. [Hồ sơ](docs/hardware-acceptance-v1.8.13.vi.md).

PR #65 đã qua cả push và pull_request CI. Bản v1.8.14 chỉ là ứng viên, cần CI riêng và nghiệm thu TV. Smart Return vẫn suy luận foreground, không phân biệt chắc chắn X/Back/chuyển nguồn, bỏ qua nếu không quan sát lại app sau rollback; tối đa 120s, một lần no-close, Wi-Fi/power/foreground/Configd gates. Permanent Wake mặc định OFF, chỉ hoạt động khi lease hợp lệ. Không thay hệ thống LG, không tự cài hoặc reboot.

Chủ dự án đã duyệt phát hành một lần v1.8.14: tự động trên push vào main sau toàn bộ kiểm thử và upload artifact, hoặc workflow_dispatch publish_release=true; Pre-release, không ghi đè tag, đủ IPK/ZIP/ARM probe và SHA256. Không công nhận Stable trước nghiệm thu thực tế.
