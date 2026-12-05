# v1.8.5 — Permanent Home Professional (Pre-release)
- Opt-in permanent-arm, boot supervisor, guardian heartbeat độc lập, journal boot ID, phục hồi/disarm khi giao dịch cũ hoặc lỗi; không tự kích hoạt sau cài đặt. Không sửa firmware.
- Giữ v1.8.4 Resident/Smart HOME, trial 180s, rollback, V9.1; boot/wake mới thử nghiệm. Live TV deadline riêng.
- CI Node 0.12.2 thực tế và policy fault fixtures. Chưa nghiệm thu permanent, cold boot Configd, standby Configd hay mất điện active trên TV.
- Bằng chứng v1.8.4: 18/19 báo cáo, 61 HOME input, 17/17 RENDER OK; 12/12 cold boot/standby/guardian/ngắt nguồn an toàn. Chi tiết [tài liệu](docs/permanent-home.vi.md).
- Khi lỗi hoặc stale journal, ưu tiên LG baseline và disarm; phải xác minh rollback. Không ghi đè release cũ.
