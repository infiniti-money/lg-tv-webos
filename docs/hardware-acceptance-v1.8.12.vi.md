# Nghiệm thu LG UH850T — v1.8.12 (07/12/2026)

Nguồn: log SSH và Persistent Boot Audit do người dùng cung cấp; không truy cập TV từ CI. Tag v1.8.12 trỏ merge 3e7b45e5ac7df5865fd581509ac99ebe505514a2; main CI 47852939215 success, Pre-release.

## Cài đặt và trial
Manifest 1.8.12; observer SYSTEM_UI_SKIP_EXIT=42 có mặt; baseline bốn giá trị Configd false. Wi-Fi powered/connected true, 780 Mbps link rate, RSSI -54 dBm. Chưa đối chiếu SHA256 toàn bộ root tools.

Trial 22:30:14–31 UTC+7: 1 render OK 1.7s, 2 protected skips (10752); rollback OK được báo, không có lý do kết thúc.
Trial 22:32:13–22:33:01: 23 Home inputs, 4 coalesced, 19 dispatch/completion, 11 render OK (7 tiles), 8 lần Miracast liên tiếp (#11–18, status=10752, failures=0). Sau thoát Miracast: Live TV -> Infiniti, #19 render OK 0.5s. Render 0.5, 0.1 x8, 0.2, 0.5 giây; trung bình 2.0/11 = 0.182 giây. Sau đó Ctrl+C -> SIGTERM -> ROLLBACK OK; cả bốn giá trị false trước permanent-arm. Chưa xác nhận tự hết hạn 180s.

## Permanent Boot
Boot ID 52344a9b-d17a-47aa-aa10-c4153b924df3 (trước reboot: ce89856b-aa7e-451b-af65-52edd1146215).
| UTC | Bằng chứng |
|---|---|
| 15:35:55.619 | HOOK_ENTER |
| 15:35:55.661 | CAPTURE_VERIFIED HOMEBREW_SERVICE PID 3432 |
| 15:35:55.678 | WORKER_SPAWNED PID 3507 |
| 15:35:56.257 | normal Homebrew startup verified |
| 15:36:06.612 / 07.717 | readiness 1/2, 2/2 |
| 15:36:07.723 | GUARDIAN_LAUNCH |
| 15:36:08.235 | GUARDIAN_START PID 3593 |
| 15:36:11.585 | LEASE_ACTIVE permanent=true powered=true connected=true |

Guardian log: BOOT READY 0.7s; render 7 tiles, RENDER OK 1.5s; observer READY và bốn input devices; Configd permanent lease active. Readback sau kích hoạt: disableHome=true, journal=true, active=true, permanent=true. Readback sớm trước kích hoạt là false,false,false,true, không phải lỗi. Hook đến lease 15.966s; v1.8.11 17.001s; chênh 1.035s (~6.09%), chỉ hai mẫu, không phải benchmark từ lúc bật nguồn.

Wi-Fi sau boot Powered/Connected true, 780 Mbps link rate, RSSI -53 dBm, noise -91 dBm, SNR 38 dB. Hai lần SSH Connection refused trước khi đăng nhập thành công; không có timestamp từng lần, ping/TCP monitor đồng thời hay bằng chứng mất Wi-Fi. Không suy ra độ dài, nguyên nhân hoặc không gián đoạn. Thiết bị báo mật khẩu mặc định: đổi sang xác thực khóa theo tài liệu Homebrew trong phiên bảo trì riêng; không ghi thông tin xác thực.

Kết luận: regression Miracast và một boot thật PASS. Chưa chứng nhận Stable, uptime 30 phút, standby/wake, nhiều boot, tự hết hạn 180s hoặc 24/7. Không lưu SSID/MAC/mật khẩu/IP mạng riêng; không sửa tag/release đã phát hành.
