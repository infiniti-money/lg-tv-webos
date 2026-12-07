# Nghiên cứu v1.8.13 — Permanent Wake an toàn

Trạng thái: thiết kế và gate nghiên cứu; chưa thay đổi runtime, chưa bump version, chưa cho phép phát hành v1.8.13. Cần bằng chứng standby/wake thực tế v1.8.12 trước khi chọn triển khai.

## Kết quả rà mã v1.8.12
- legacy-home.sh wake-on yêu cầu legacy-v8-enabled; permanent-arm cấm cờ đó. Không dùng touch để vượt gate. wake-off vẫn xóa cờ wake.
- Observer hiện đã có nhánh permanent + wake flag + active; polling power mỗi 2s khi queue rảnh. Node power trả 0 Active, 3 cho Standby/Active Standby/Suspend/Screen Off. Gộp Screen Off với standby có thể gây nhầm wake; unknown hiện không xóa prev; Home intent có thể chiếm hàng đợi và bỏ wake. Không coi gap thời gian hoặc SSH reconnect là transition.
- legacy-luna.js wake-watch kiểm tra mode/flag/active và sampleReady, renderSession watch bảo vệ foreground trước launch. Tuy vậy flag/lease/power có thể đổi giữa readiness và launch; active file một mình chưa chứng minh guardian sống, journal cùng Boot ID và heartbeat tươi.
- Guardian kiểm tra heartbeat, supervisor, Configd readback, Wi-Fi và foreground; suspend thật có thể ngừng pulse/heartbeat, làm rollback/disarm. Không được tăng timeout hay bỏ watchdog chỉ để wake sống qua suspend. Stale journal trên boot mới phục hồi false và disarm; không tự re-arm.
- v1.8.12 chỉ loại bỏ đếm lỗi observer với known SYSTEM_UI_PROTECTED; Guardian độc lập vẫn có thể rollback khi protected foreground/network degradation. Giữ nguyên.

## Thiết kế đề xuất (chưa triển khai)
Cờ opt-in riêng cho Permanent Wake, mặc định OFF, chỉ controller có quyền arm sau proof lease đang active, guardian/supervisor identity, boot ID, journal hợp lệ, không conflict. Tắt hoặc disarm vô hiệu intent ngay; không dùng cờ legacy enabled, không bật TV từ standby qua API/CEC/WOL. Không thay cấu hình Wi-Fi, firmware, Homebrew hay hệ thống.
State machine: UNKNOWN -> ACTIVE_BASELINE -> CONFIRMED_STANDBY -> ACTIVE_CANDIDATE -> READY -> SINGLE_LAUNCH hoặc CANCEL. Standby thực tế và Active cần hai mẫu liên tiếp, có tuổi hữu hạn, cùng boot/lease, reset khi unknown/clock gap/flag off/lease loss; Screen Off riêng, chưa coi là standby. Không queue wake khi Home đang chờ; intent tối đa một lần, không retry tự động, không close app. Recheck power active, protected/unknown foreground, live lease, heartbeat, journal, owner, network trước IPC; không giả định IPC nguyên tử. Nếu suspend làm disarm thì chỉ ghi nhận, không tự re-arm.
Nếu hardware cho thấy suspend mất lease, ưu tiên nhánh rollback an toàn + remote native Home; thiết kế recovery/re-entry phải có review riêng, không sửa watchdog trong PR tài liệu này.

## Gate trước khi có ứng viên 1.8.13
- Wake OFF trên TV thật: standby 30s/1m/5m/30m, boot ID trước/sau, state, screen, Wi-Fi, SSH, audit, journal; ghi riêng lease retained vs safe rollback. Không giả lập thành nghiệm thu.
- Offline fixture: standby->active 2/2; Active->Active no launch; unknown/error/gap reset; Screen Off không wake; Home race; flag off/disarm giữa poll và IPC; stale journal, PID reuse, boot change, missing heartbeat, protected UI, Wi-Fi loss; child timeout; no retry/close; unchanged FD200, journal, watchdog, rollback. Node 0.12.2 và Python 2.7 target.
- Review controller và tests, required CI trên SHA chính xác, trước merge/release. Chỉ Pre-release sau khi chủ dự án duyệt phạm vi runtime. Không tự cài, reboot, bật Wake, sửa firmware/Homebrew.
