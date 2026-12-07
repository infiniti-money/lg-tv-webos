# v1.8.12 — System UI Protection Refinement (Pre-release)
- Replay log LG UH850T: ba Home bị bảo vệ Miracast đã làm observer dừng. Home/Wake watch bị chặn bởi foreground hệ thống nhận diện chắc chắn trả exit 42; observer không tăng hoặc xóa bộ đếm lỗi. Không launch/close khi bảo vệ. Unknown/Luna lỗi/render timeout/cancel vẫn là lỗi thật, ba lỗi vẫn dừng; boot không nhận skip. Network Guardian và rollback không thay đổi, vẫn có quyền dừng lease khi UI hệ thống hoặc mạng không an toàn.
- Bảo toàn FD200, Homebrew proof, journal, watchdog, 90s, Node 0.12.2/Python 2.7; CI fixture kiểm thử code và wait status. Chưa nghiệm thu v1.8.12 trên TV.
- Lưu bằng chứng [v1.8.11](docs/hardware-acceptance-v1.8.11.vi.md) và [Standby/Wake](docs/standby-wake-test.vi.md). Wake ON Permanent chưa hỗ trợ bởi controller; không tự tạo cờ.
- Không tự triển khai TV, bật Wake, reboot hoặc sửa Homebrew/firmware. Không ghi đè tag cũ.
