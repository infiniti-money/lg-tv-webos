# Nghiệm thu v1.8.13 — 07/12/2026
Nguồn: log SSH LG UH850T do chủ dự án cung cấp. Tag v1.8.13: 0a0e3d6ff88b57fac247df28203d98f6c0bfddf2.
Boot 21d18591-8074-43b5-849b-fdae9bf24a13. UTC: HOOK_ENTER 16:05:45.717; GUARDIAN_LAUNCH 16:05:57.832; LEASE_ACTIVE 16:06:01.699 (15.982s); render 7 tiles 1.5s. GUARDIAN_STOP SYSTEM_UI_PROTECTED 16:06:17.731; DISARM_REQUEST GUARDIAN_HEARTBEAT_OR_FLAG_LOST 16:06:17.874 (143ms sau stop); DISARMED 16:06:17.881; ROLLBACK_RESULT success 16:06:18.064; GUARDIAN_EXIT code 0 16:06:18.073. Supervisor baseline false; disarmed 16:06:22.110. Readback cả bốn false. Smart Return ON, Wake và Permanent Wake OFF. Wi-Fi powered/connected true tại kiểm tra sau rollback, 866 Mbps link rate, RSSI -51, noise -92, SNR 41dB. Không suy ra kết nối liên tục.
Kết luận: một boot và rollback PASS; Smart Return chưa handoff. Không có appId tại stop nên chưa chứng minh candidate 43/44. Code v1.8.13 xóa pulse trước khi observer cleanup; watchdog xem pulse mất sau startup 15s là lỗi, disarm trước khi Guardian có thể trả 43/44. Sửa quyền sở hữu pulse: Supervisor chỉ xóa sau child exit, Guardian không refresh trong rollback, giữ timeout 12s/15s, kiểm thử race 143ms, signal/disarm, baseline/journal và cả hai app. Nếu rollback chậm quá watchdog vẫn dừng an toàn. Không tái arm tự động. Bản sửa chưa nghiệm thu TV và không sửa tag đã phát hành. Permanent Wake chưa nghiệm thu.

## Connection Wizard — trace chỉ đọc, 07/12/2026 (ICT UTC+7)
Nguồn: log SSH do chủ dự án cung cấp, foreground probe returnValue=true, windowId/processId rỗng. Không ghi IP hoặc thông tin kết nối riêng tư.
| Giờ ICT | appId |
|---|---|
| 23:14:12 | com.webos.app.connectionwizard |
| 23:14:14 | com.webos.app.connectionwizard |
| 23:14:15 | com.webos.app.connectionwizard |
| 23:14:17 | com.webos.app.connectionwizard |
| 23:14:19 | com.webos.app.connectionwizard |
| 23:14:20 | com.webos.app.connectionwizard |
| 23:14:22 | com.webos.app.connectionwizard |
| 23:14:23 | com.webos.app.connectionwizard |
| 23:14:25 | com.webos.app.connectionwizard |
| 23:14:26 | com.webos.app.connectionwizard |
| 23:14:28 | rỗng |
| 23:14:30 | com.webos.app.livetv |
| 23:14:31 | com.webos.app.livetv |
| 23:14:33 | com.webos.app.livetv |

10 mẫu Wizard, một mẫu rỗng, ba mẫu Live TV; cùng kiểu chuỗi với Miracast. Chỉ xác nhận foreground, không chứng minh nút X riêng biệt, lease còn active, Wi-Fi liên tục hoặc Launcher tự mở. PR #65 exact head c6b65c0797f1479850f7da43fffb9ce61075f437, push 47863766078 và PR 47863785657 success, merge ab31e372bde466aa055578b48f5a1059539582e4. Main CI của merge đang được kiểm tra tại thời điểm ghi. Bản sửa chưa nghiệm thu TV.
