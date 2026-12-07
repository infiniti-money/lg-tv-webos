# Kế hoạch kiểm thử Standby/Wake — LG UH850T
Chỉ chuẩn bị; không tự reboot, không tự cài, không tự bật Wake. Giữ TV trong tầm quan sát, remote hoạt động, SSH và phương án phục hồi có sẵn. Không thử khi đang cài đặt hoặc rollback.
1. Trước thử, lấy boot ID, configd-status, legacy status, ConnMan technologies, Supervisor log, audit của boot hiện tại; xác minh Wi-Fi Connected, lease và Wake OFF. Nếu có lỗi, không thử.
2. Với Wake OFF, dùng remote đưa TV standby 30 giây rồi đánh thức thủ công. Ghi thời gian, màn hình, LG Home/Infiniti, mạng, boot ID và trạng thái Configd. Tiếp theo mới cân nhắc 1 phút, 5 phút, 30 phút; mỗi lần phải đạt trước lần sau. Không tự bật lại khi Guardian disarm.
3. Thu audit và Guardian log sau mỗi lần; kiểm tra không xuất hiện auto-launch khi Wake OFF, không ép UI, không mất mạng kéo dài. Nếu suspend làm watchdog hết hạn hoặc mạng suy giảm, rollback/disarm là hành vi an toàn; không đánh dấu PASS về duy trì lease. Đổi Boot ID nghĩa là boot mới, không phải wake đơn thuần.
4. Wake ON cho Permanent chưa được hỗ trợ qua controller v1.8.11/1.8.12: wake-on đòi legacy-v8-enabled, mâu thuẫn với permanent. Không tạo cờ thủ công; cần thiết kế/gate riêng trước khi thử auto-wake.
Lệnh chỉ đọc trên SSH TV, chạy từng lệnh:
    D=/home/root/lg-tv-vibehack
    cat /proc/sys/kernel/random/boot_id
    sh "$D/legacy-home.sh" status
    sh "$D/legacy-home.sh" configd-status
    connmanctl technologies
    tail -n 60 /tmp/infiniti-configd-supervisor.log
    cat "$D/boot-audit/$(cat /proc/sys/kernel/random/boot_id)/"*.jsonl
Nếu màn hình đen, mất Wi-Fi hoặc lease bất thường: dừng thử; khi SSH còn truy cập, sh "$D/legacy-home.sh" permanent-off, xác minh bốn giá trị false. Không xóa journal/FAILSAFE/lock thủ công; không reboot thêm nếu chưa phục hồi. Nếu SSH mất, dùng remote và phương án phục hồi đã có, không ngắt nguồn khi đang ghi dữ liệu.

## Bổ sung sau nghiệm thu v1.8.12
Chạy [monitor 30 phút](permanent-monitor.vi.md) trước, kết thúc monitor rồi mới dùng remote. Trước và sau từng ca, chụp status, boot ID, Wi-Fi, audit; dùng giờ thực tế và ghi màn hình. Nếu SSH từ chối, ghi riêng thời điểm thử và thời điểm kết nối lại; không kết luận Wi-Fi rớt từ riêng cổng 22. Nếu lease disarm nhưng LG Home phục hồi: PASS an toàn, FAIL duy trì lease; không re-arm tự động. Kế hoạch v1.8.13 xem [nghiên cứu](permanent-wake-v1.8.13-research.vi.md).
