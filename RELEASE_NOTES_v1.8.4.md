# v1.8.4 — True Zero Flash Professional (ứng viên thử nghiệm)

- Sửa lỗi strict-mode Node 0.12.2 trên TV; CI thêm runtime Node 0.12.2 x64 thật, kiểm tra cú pháp TV JS và fixture Configd/Resident.
- HOME liên tiếp trong lease Configd ưu tiên no-close, giữ DOM và focus nếu Tân Dev đang foreground; giữ fallback khi SHOWN hoặc lỗi ACK. Không suy diễn im lặng thành bằng chứng Ribbon ẩn.
- Guardian, journal, rollback, 180 giây, V9.1 boot/wake và các tính năng v1.8.3 giữ nguyên. Chưa bật Configd boot/standby, chưa xác nhận hết nháy đen hay rollback hết hạn trên phần cứng.
- Bằng chứng TV 05/12/2026: 13/13 render, 6 no-close 0.4–0.6s, 7 close 1.6s; người dùng xác nhận LG Home mất nhưng nháy đen khi HOME lặp. Xem [chi tiết](docs/configd-zero-flash.vi.md).
- Chưa nghiệm thu v1.8.4 trên TV. Phát hành chỉ khi có yêu cầu riêng, không ghi đè tag cũ.
