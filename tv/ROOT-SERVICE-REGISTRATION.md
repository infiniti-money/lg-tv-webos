# P1 — Đăng ký Root Service trên webOS 3.x

Tên dịch vụ dự kiến: `com.infinitimoney.tvhome.root.service`.

Bản thử chỉ đăng ký endpoint control từ chối mọi yêu cầu. Không mở TCP, không tự cài hook, không sửa ACL hệ thống. Không thay thế phiên mã hiện hữu.

## Gate thiết bị

- Kiểm kê binding webos-service, phiên bản LS2 và cơ chế đăng ký service trên đúng firmware.
- Xác minh UID 0, quyền sở hữu file và ACL chỉ cho ứng dụng Infiniti Home.
- Xác minh metadata caller từ bus bằng thử nghiệm ứng dụng hợp lệ và ứng dụng khác.
- Chỉ thử đăng ký sau khi người vận hành xác nhận; nếu lỗi, dừng tiến trình thử. Không tự khởi động lại TV.
- Chưa tạo manifest/role đặc quyền vì chưa có bằng chứng định dạng và chính sách firmware tương thích.
- Chỉ nối dispatcher đặc quyền sau khi toàn bộ gate trên đạt.

Kiểm thử giả lập: node scripts/test-root-service-registration.js. Kết quả giả lập không chứng minh đăng ký thật.
