# v1.8.15 — Duy trì Home vĩnh viễn và Trung tâm tùy chọn (bản thử nghiệm)

- Supervisor giữ phiên boot và chỉ tạo Guardian mới sau khi đã rollback, nhận đúng mã 43/44, render mới được xác nhận, đọc lại Configd false, Wi-Fi kết nối, nguồn Active và kiểm tra ổn định. Không tự tạo lại quyền bị thu hồi; tối đa 3 lần/10 phút, 8 lần/boot. Giữ watchdog 12/15 giây, phục hồi khẩn cấp. Permanent Wake mặc định tắt, không đồng thời với Persistent.
- Giao diện tiếng Việt, số phiên bản đồng bộ metadata, công tắc có trạng thái thật, hướng dẫn cạnh từng mục, mã phiên SSH giới hạn 10 phút; không mở điều khiển root qua LAN. Ẩn bốn chế độ Home cũ, giữ đường phục hồi.
- Sao lưu/phục hồi cấu hình gốc và ảnh nền JPEG có SHA256; cứu hộ, tắt dịch vụ nền, cập nhật tự động bản ổn định IPK riêng. Không sao lưu toàn bộ hệ thống hoặc tự cập nhật Root Tools. Không tự cài hay reboot TV.
- Kiểm thử mô phỏng thực thi Supervisor nhiều thế hệ, chặn lỗi mạng, hủy, thiếu render, treo Luna; giao diện và kiểm thử Node 0.12.2, hồi quy, ARM lab và đóng gói. CI của đúng commit phát hành là gate; chưa nghiệm thu TV v1.8.15. Không gọi là Stable.
- [Hướng dẫn](docs/home-options-v1.8.15.vi.md) · [Bằng chứng v1.8.14](docs/hardware-acceptance-v1.8.14.vi.md). Phát hành Pre-release từ main khi toàn bộ CI đạt; không ghi đè tag.
