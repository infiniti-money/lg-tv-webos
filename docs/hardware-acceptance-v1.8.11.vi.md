# Nghiệm thu LG UH850T — v1.8.11 (07/12/2026)
Nguồn: log SSH và Persistent Boot Audit người dùng cung cấp; không truy cập TV từ CI. Boot ID 0244ab72-1b7b-4ee3-bfba-0ef632a3e7c4. SHA256 Supervisor khớp tag: 0c8ea0443e8a456453d0e1f4630b041c84326af77da8fd4d2cacb1df8699169f.
| UTC | Bằng chứng |
|---|---|
| 14:45:25.811 | HOOK_ENTER |
| 14:45:25.852 | CAPTURE_VERIFIED HOMEBREW_SERVICE |
| 14:45:25.870 | WORKER_SPAWNED PID 3484 |
| 14:45:26.501 | normal Homebrew startup verified |
| 14:45:36.859 / 37.960 | readiness 1/2, 2/2 |
| 14:45:37.967 | GUARDIAN_LAUNCH |
| 14:45:38.487 | GUARDIAN_START PID 3586 |
| 14:45:42.812 | LEASE_ACTIVE permanent=true powered=true connected=true |
Guardian: BOOT READY after 0.7s; RENDER OK 7 tiles 2.3s; disableHome=true, journal=true, active=true, permanent=true. Hook đến lease: 17.001s, không phải thời gian từ bật nguồn.
Wi-Fi trước/sau: Powered/Connected True, 702/780 Mbps link rate, RSSI -51/-52 dBm, noise -91/-91 dBm, 80 MHz. Không có monitor liên tục vì PowerShell chạy nhầm trong SSH; không chứng minh Wi-Fi không gián đoạn hoặc nguyên nhân gốc đã sửa.
Hai trial trước boot: 10 render OK; 5 lần SYSTEM_UI_PROTECTED Miracast; 2 rollback OK (observer exit và Ctrl+C), chưa thử tự hết hạn. Trial đầu: bốn render OK rồi ba lần bảo vệ Miracast (status=256) làm observer tự dừng. Trial thứ hai: sáu render OK, hai bảo vệ Miracast, rollback Ctrl+C.
Kết luận: một boot thật PASS đến LEASE_ACTIVE, chưa nghiệm thu standby/wake, nhiều boot, 30 phút hoặc 24/7. Không lưu SSID, MAC, mật khẩu, dữ liệu Luna thô. Không thay đổi release/tag cũ.
