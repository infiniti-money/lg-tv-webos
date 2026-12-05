# v1.8.6 Adaptive Permanent Home — ứng viên
## Bằng chứng v1.8.5 ngày 05/12/2026 (UTC+7)
- Cài đúng 1.8.5, LOAD OK Node 0.12.2, supervisor có mặt; người dùng xác nhận 14/14 PASS gồm sao lưu, SHA256 3 gói, hình ảnh HOME/YouTube/TV360/Homebrew/Live TV, rollback 180s và baseline false.
- 22:11:51–22:12:53: 32 HOME input, 13 coalesced, 19/19 RENDER OK, 19 no-close, 0 fallback, 7 tiles. Live TV 1.6s, TV360 0.5s hai lần, Vieplay 0.5s, Miracast 0.7s, YouTube 0.8s; resident 0.1–0.4s. Không có bằng chứng video độc lập.
- 22:16:04 supervisor boot plan activate; 22:16:05 guardian exited 1; 22:16:09 baseline false; disarmed. Guardian log 61 byte: Stop existing Home modes; select ribbon-on and fast-on first. Permanent Boot FAIL, fail-safe PASS; all four Configd status false.
- Sau boot: ribbon/fast ON, 6 flags OFF, không khóa /tmp; 7/7 conflict CLEAR (FAILSAFE, Input Hook runtime/boot, 97-homekey, update lock, home-enabled, auto-update-enabled). Không tìm thấy log liên quan trong /var/log/messages. PID tự kiểm tra 3794/start 37718/live true, boot ID hợp lệ. Không chứng minh điều kiện tại thời điểm boot; chưa biết nguyên nhân cụ thể.
## Sửa lỗi
- Supervisor kiểm tra readiness 2 mẫu liên tiếp trong 90 giây monotonic, chờ lỗi tạm thời (app path, system log, update lock, boot ID, Configd read, power/foreground), từ chối ngay xung đột thật (FAILSAFE, hook, journal, legacy mode, thiếu opt-in, auto-update). Không xóa khóa, không tự sửa baseline true.
- Guardian kiểm tra lại tất cả điều kiện trước và sau Configd read; log mã lý do riêng, xác minh parent PID/start/boot ID từ /proc (không dùng process.ppid trên Node cũ), xác minh tiến trình cha thật. Còn race hẹp giữa check và IO; journal vẫn ghi trước Configd write.
- configd-diagnose chỉ đọc và hiện lý do hiện tại; PERMANENT_NOT_ARMED là bình thường khi chưa arm. Không thay firmware, không tự bật.
- Mốc 90s dành cho readiness supervisor, không gồm boot render/rollback; API có timeout riêng. Guardian giữ readiness 125s, watchdog và trial 180s như cũ. Sau stale journal, recovery-disarm; không tự tái kích hoạt. Không chứng nhận Power Loss active trên TV.
- CI kiểm thử policy thời gian, hard conflict, reset streak, timeout và child PID/start/boot thật trên Linux Node 0.12.2. Chưa xác nhận v1.8.6 hoạt động trên TV.

- Bổ sung deadline độc lập 90s trong supervisor, không kích hoạt nếu callback Luna đến muộn. Thử actual preflight/guardianCheck qua VM giả lập filesystem/proc: FAILSAFE, Input Hook, update lock, system log, sai PID/start/boot. Giữ CI cross-process thực tế.
