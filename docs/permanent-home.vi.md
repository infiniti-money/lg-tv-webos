# v1.8.5 Permanent Home Professional — ứng viên
## Bằng chứng v1.8.4 (người dùng báo cáo)
- 05/12/2026 21:35:36–21:36:13: 61 HOME input, 44 coalesced, 17/17 RENDER OK; 16 no-close, 1 Live TV fallback 1.7s sau timeout; 13 lần foreground resident 0.1–0.2s; Homebrew 0.5s, TV360 0.6s, YouTube 0.6s. 4 tiles. Không có V9 ribbon shown trong đoạn log.
- 6/7 nghiệm thu HOME: LG Ribbon không xuất hiện, HOME liên tục không nháy đen, không mở lại liên tục, YouTube không nháy đen, Live TV không nháy đen, rollback 180s PASS; TV360 hình ảnh chưa thử (log render không thay thế quan sát).
- 21:43:01 boot ID cc41e02f-bd58-48aa-9f0e-091bd65cc792; Luna ready 10.2s, ACK 4 tiles, render 1.5s, proof foreground and render confirmed.
- Người dùng báo 12/12 PASS: P01 backup/baseline; CB01 3 cold boot, CB02 không vòng lặp; ST01 30s, ST02 1 phút, ST03 5 phút, ST04 30 phút, ST05 qua đêm; GD01 mất SSH, GD02 hết 180s; PW01 ngắt nguồn sau tắt an toàn; ER01 emergency recovery. Tổng 18/19. Không có log riêng từng ca, không có video độc lập. Không suy ra đã thử mất điện khi Configd active; các ca boot/wake dùng V9.1 không Configd.
## Cơ chế mới
Mặc định không tạo hook hoặc bật permanent. Sau sao lưu và configd-status false/false/false, disarm V9.1, tắt auto-update, chọn ribbon-on/fast-on, chạy permanent-arm. Chỉ kích hoạt ở boot tiếp theo; không reboot nếu journal tồn tại. Supervisor Homebrew độc lập với guardian, chờ Configd sẵn sàng, đọc journal và boot ID. Guardian đợi boot render proof và observer có input/heartbeat rồi ghi volatile true. Journal fsync trước ghi, watchdog kiểm tra heartbeat guardian, rollback khi chết hoặc mất observer; không tự restart nhiều lần. Nếu boot gặp journal cũ: rollback, xác minh false, disarm; không tự tái kích hoạt sau mất điện. Nếu journal hỏng, fail closed không ghi mù. Cần SSH phục hồi nếu Luna/Homebrew không chạy. Không bảo đảm khi cả hai process bị kill hoặc filesystem hỏng.
- Standby: power polling trong watch permanent; chỉ wake khi thấy chuyển Standby→Active và kiểm tra power/foreground; nếu suspend làm watchdog mất heartbeat có thể disarm/rollback, chưa kiểm thử TV. Không gửi lệnh bật nguồn.
- Live TV: tăng deadline riêng 4.5s, ứng dụng khác 2.5s, ACK và foreground vẫn bắt buộc.
- permanent-off hoặc disable: xóa opt-in trước, yêu cầu rollback; nếu đang dừng kiểm tra lại rồi retry. safe-recovery giữ hook phục hồi nếu journal còn. Không xóa journal thủ công. Chỉ reboot sau khi false, journal false, active false, permanent false. Không chỉnh firmware, không grab, không mount.
## Gate phần cứng
Trước permanent-arm: v1.8.5 configd-trial, backup, xác nhận SSH và remote. Thử lần boot đầu, standby, mất SSH (permanent phải tiếp tục), permanent-off, emergency recovery. Mô phỏng mất guardian và stale journal trong CI là policy fixtures, chưa phải power loss vật lý. Sau khi có phương tiện cứu hộ và kiểm thử an toàn mới cân nhắc mất nguồn active. Không thử khi ghi IPK. Không chứng nhận 24/7 hoặc Zero Flash boot trước thử thực tế.

- Supervisor pulse ghi vào /tmp, log guardian tối đa 4 MiB mỗi phiên thường trực; chạm giới hạn thì disarm an toàn để tránh làm đầy lưu trữ. Chưa có xoay log liên tục. Boot readiness chờ tối đa 90s, observer activation tối đa 125s. Không bảo đảm phục hồi nếu cả hai tiến trình chết, Luna lỗi kéo dài hoặc Homebrew không chạy.

- Mutex phục hồi /tmp ngăn hai tiến trình cùng rollback journal cũ. Stale mutex cùng boot cần kiểm tra thủ công; không xóa lock mù. Sau một lần boot có journal chưa hoàn tất (kể cả reboot bình thường nếu chưa permanent-off), supervisor chỉ phục hồi và disarm; không tự tái bật. Đây là giới hạn an toàn của ứng viên, không phải chứng nhận luôn tự bật qua mọi lần reboot.

## Nghiệm thu 1.8.5 và sửa lỗi boot
Xem [Adaptive Permanent Home](adaptive-permanent.vi.md). 14/14 trial PASS, permanent boot FAIL, supervisor disarm PASS.
