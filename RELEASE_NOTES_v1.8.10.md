# v1.8.10 — Persistent Boot Audit (Pre-release)
- Kế thừa v1.8.9 Network Safe Boot và PR #58; thêm nhật ký bền vững theo PR #60 nhằm phân biệt hook không hoạt động, hook bị từ chối, mất cờ arm, Guardian dừng hoặc rollback.
- Ghi sự kiện theo Boot ID, PID và mã lý do ở /home/root/lg-tv-vibehack/boot-audit/; lưu tối đa bốn boot, 16 slot độc quyền mỗi boot, 32 KiB/slot (khoảng 2 MiB dữ liệu), quyền tệp 600. Không ghi mật khẩu, SSID, MAC hay raw Luna payload.
- Logger chỉ ghi chuyển trạng thái, không ghi heartbeat/polling liên tục. Lỗi lưu nhật ký không chặn disarm hoặc rollback. Nếu Homebrew bỏ qua toàn bộ hook, không thể thu HOOK_ENTER; hết slot hoặc lỗi I/O có thể thiếu bằng chứng.
- Không nới gate FD200, Boot ID, FAILSAFE, readiness 90 giây, foreground, network, journal hoặc Node 0.12.2. Giữ nguyên v1.8.9 và tag lịch sử.
- CI thực thi kiểm thử lưu trữ, giới hạn, concurrent writers, hook idle/reject, rollback khi audit thất bại, Node 0.12.2, ES5, ARM lab và kiểm tra bộ cài. Kết quả xác nhận theo GitHub Actions của commit phát hành.
- Chưa nghiệm thu audit trên TV, chưa chứng minh nguyên nhân Wi-Fi. Không cài đặt, reboot, bật Permanent Boot hoặc sửa firmware/Homebrew trong lượt phát hành. Tiếp tục giữ Permanent Boot tắt cho tới nghiệm thu riêng.
- Phục hồi theo hướng dẫn hiện hữu permanent-off/configd-recover. Chi tiết: [Persistent Boot Audit](docs/persistent-boot-audit.vi.md), [Network Safe Boot](docs/network-safe-boot.vi.md).
