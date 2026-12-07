# v1.8.9 Network Safe Boot — Pre-release
- Kế thừa Adaptive Boot Provenance và PR #58 (Luna child cleanup, Guardian progress, Configd polling 5s).
- Bảo vệ các foreground đã biết: Connection Wizard, Miracast, Settings và trạng thái không xác minh được ở chế độ watch; kiểm tra lại ngay trước close và launch. Không bảo đảm nhận diện mọi overlay LG.
- Network Readiness đọc trạng thái ConnMan hiện có, không quét SSID, không yêu cầu Internet. Guardian hoàn nguyên Configd thuộc sở hữu khi hai mẫu mạng suy giảm/lỗi liên tiếp hoặc nhận diện giao diện được bảo vệ. Thay đổi mạng có chủ ý cũng có thể khiến Permanent Boot tự ngắt.
- Tắt Wake mặc định; giữ FD200, FAILSAFE, journal, timeout 90 giây và Node 0.12.2. Không sửa firmware/Homebrew.
- Chỉ nghiệm thu offline/CI khi workflow hoàn thành; nguyên nhân Wi-Fi và khả năng phục hồi thực tế trên TV chưa xác nhận. Giữ Permanent Boot tắt cho đến khi có nghiệm thu thiết bị riêng.
- Phục hồi: dùng quy trình permanent-off / configd-recover sẵn có theo tài liệu, không khởi động lại ConnMan hoặc thay đổi Wi-Fi tự động. Xem docs/network-safe-boot.vi.md và docs/runtime-stability-investigation.vi.md.
