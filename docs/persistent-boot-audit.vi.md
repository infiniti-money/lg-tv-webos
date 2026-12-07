# Nhật ký bền vững cho Permanent Boot

Bản vá khắc phục việc thiếu dấu vết khi cờ kích hoạt mất hoặc TV reboot.
Chưa xác định được nguyên nhân gốc lỗi Wi-Fi quan sát trên thiết bị và
chưa thể tuyên bố thay đổi nhật ký này sửa được kết nối Wi-Fi.

## Hành vi

- Hook luôn gọi capture-hook để ghi HOOK_ENTER trước kiểm tra cờ/journal.
  Nếu không được arm, nó ghi HOOK_IDLE rồi thoát; không tạo lease.
- Supervisor ghi kết quả xác minh nguồn khởi động, chờ readiness, kế hoạch
  boot, khởi chạy/thoát Guardian và lý do trước/sau mỗi lần tự disarm.
- Guardian ghi lúc bắt đầu, xác minh lease active, nguyên nhân dừng và
  kết quả rollback. Không ghi heartbeat hoặc từng lần polling vào flash.
- Các lệnh arm/off/disable/recover ghi ý định và trạng thái hoàn thành.
- Mỗi dòng JSON có Boot ID, thời gian UTC, PID và mã sự kiện. Chỉ các cờ
  boolean, PID/mã số và reason/method dạng mã được chấp nhận. Không ghi
  mật khẩu, SSID, MAC, payload Luna, argv hay thông báo lỗi tùy ý.

## Lưu trữ và giới hạn

Thư mục trên TV: /home/root/lg-tv-vibehack/boot-audit/<Boot-ID>/

Giữ tối đa bốn thư mục boot. Mỗi boot có 16 slot, mỗi slot do một tiến
trình chiếm bằng tạo độc quyền, không chia sẻ dòng ghi với tiến trình khác.
Mỗi slot tối đa 32 KiB, tổng dữ liệu tối đa khoảng 2 MiB cộng metadata thư
mục. Việc ghi dùng fsync; thư mục được đồng bộ trên Linux. Tệp quyền 600,
thư mục mới quyền 700. Boot ID chưa đọc được được ghi rõ là unknown.

Khi slot đầy, hết 16 slot trong boot, hết dung lượng hoặc lỗi I/O, logger
báo BOOT_AUDIT_UNAVAILABLE và trả về thất bại. Nó không chặn disarm hay
rollback và không ghi đè bằng chứng cũ của cùng boot. Vì vậy đây là nhật
ký hỗ trợ chẩn đoán có giới hạn, không phải bảo đảm ghi được mọi sự kiện.
Ghi ý định mà thiếu kết quả chỉ chứng minh đã bắt đầu bước đó.

Nếu Homebrew bỏ qua toàn bộ hook trong nhánh FAILSAFE, hook không thể ghi
HOOK_ENTER. Thiếu sự kiện không tự chứng minh một nhánh cụ thể đã chạy.
Không sửa startup.sh của Homebrew hoặc tự xóa FAILSAFE để lấy thêm log.
Không nới điều kiện Boot ID, ancestry, FD200, network/foreground hay journal.

## Kiểm chứng

Kiểm thử dùng thư mục tạm và các filesystem/Luna giả lập, không liên hệ TV:

    node scripts/test-boot-audit.js
    node scripts/test-boot-audit-flow.js
    node scripts/test-guardian-progress.js

Bao gồm giữ bằng chứng qua đổi Boot ID, giới hạn dung lượng/slot, sáu tiến
trình ghi đồng thời, lọc trường nhạy cảm, đường dẫn lỗi/hết dung lượng,
HOOK_IDLE khi cờ mất, lý do reject trước khi xóa cờ và rollback vẫn chạy
khi mọi lần ghi audit đều thất bại. Cả hai kiểm thử mới nằm trong cổng
Node 0.12.2 thực tế và CI Linux. Chưa nghiệm thu audit trên TV.

Không tự cài bản vá lên thiết bị, bật Permanent Boot, reboot hoặc phát
hành phiên bản mới trong thay đổi này.
