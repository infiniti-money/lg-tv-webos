# Hướng dẫn Tùy chọn Home và hệ thống — v1.8.15

Chỉ dùng sau khi cài IPK và Root Tools đồng bộ v1.8.15. Bản thử nghiệm; không tự cài, không tự khởi động lại.

1. SSH bằng quyền root, chạy `sh /home/root/lg-tv-vibehack/legacy-home.sh options-session`. Giữ phiên mở, không chia sẻ mã 24 ký tự. Chỉ localhost, hết hạn 10 phút, tối đa 5 lần nhập sai. Tùy chọn → Home & hệ thống → nhập mã → Đọc trạng thái. Nhấn OK hai lần trong 10 giây để thay đổi. Rời trang sẽ xóa mã.
2. Bật dải Home (`ribbon-on`), phục hồi nhanh (`fast-on`) bằng SSH trước lần arm đầu. Bật Khởi động vĩnh viễn, Tự quay về Home, Duy trì Home vĩnh viễn theo thứ tự. Giữ thức dậy Tắt. Lần đầu cần khởi động lại thủ công sau khi preflight đạt. Các lần phục hồi kế tiếp không cần reboot nếu đầy đủ gate.
3. Bộ giới hạn: 3 lần/10 phút, 8 lần/boot, tối đa 150 giây handoff, kiểm tra mạng/nguồn/foreground và Configd false, 3 mẫu ổn định tối thiểu 5 giây. Lỗi sẽ ngắt quyền; không tự arm lại.
4. Sao lưu chỉ settings.json và wallpaper.jpg, kiểm SHA256, giữ latest.json và before-restore.json trong personal-backups; không bao gồm localStorage, album, ứng dụng, firmware, bí mật, hook hoặc root. Tắt Home, cập nhật, hình nền và dịch vụ nền; đợi trạng thái sạch. Phục hồi có lưu bản trước khi ghi, nhưng mất điện giữa các tệp vẫn có thể cần phục hồi thủ công. Không xóa khóa tùy tiện.
5. Cứu hộ dùng safe-recovery.sh; không gỡ ứng dụng, Homebrew hay firmware. Nếu không vào được giao diện, chạy `sh /home/root/lg-tv-vibehack/legacy-home.sh rescue` qua SSH. Xem `configd-status`; chưa false đầy đủ thì không reboot. Không ngắt cài đặt đang thực thi.
6. Cập nhật tự động mặc định tắt, chỉ bản ổn định, IPK riêng, SHA256, không nhận Pre-release, kiểm tra sau 20 phút rồi mỗi 12 giờ; không chạy khi Home vĩnh viễn được cấp quyền hoặc đang phục hồi. Nâng đồng bộ Root Tools phải làm thủ công. Không coi IPK tự cập nhật là cập nhật firmware.
7. Bốn cờ chế độ cũ armed/trial/enabled/wake không còn trên giao diện; giữ chức năng phục hồi tương thích. Bảo vệ mạng, watchdog và phục hồi khẩn cấp không có công tắc tắt.
