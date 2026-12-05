# Zero Flash — khảo sát HOME tầng hệ thống
Phản hồi chủ TV ngày 05/12/2026: v1.8.1 hoạt động tốt; LG Home xuất hiện khoảng 1,5 giây ở cold boot, standby, HOME và thoát ứng dụng. Đây là báo cáo người dùng, chưa có trace/video đo độc lập.
V9.1 quan sát evdev không độc quyền và NL_HOME_SHOWN; nó không chặn render. Home Chooser chỉ hỗ trợ webOS 4–12 ([README](https://github.com/webosbrew/home-chooser)); không áp dụng trực tiếp cho webOS 3.4.3. Xem nghiên cứu v1.8.1 tại mount-legacy-research.vi.md. Không đăng ký EIM, không sửa firmware, không kill compositor, không inject vật lý.
## Thu bằng chứng không thay đổi TV
Từ máy đã kết nối SSH tin cậy, dùng script discovery của v1.8.1 đang có, lưu JSON trên máy tính (không gửi log thô công khai):
```sh
ssh root@TV_IP '/usr/bin/node /home/root/lg-tv-vibehack/home-discovery.js' > discovery.json
node tv/zero-flash-assess.js discovery.json
```
Thay TV_IP bằng IP thật, dùng đúng cấu hình SSH đang hoạt động. Không thay đổi watcher/flags đang chạy.
Nếu có QML: xác minh hash, controller, namespace, đường rollback. Nếu có keyFilters: xác minh chuỗi active và điểm gọi goHome thực tế, không dùng danh sách base làm bằng chứng. Nếu có executable: xác minh SAM và đường khôi phục. Nếu không có đích: giữ V9.1, chưa chọn takeover. Các marker hiện có cần rà thủ công trước bất kỳ thử nghiệm xung đột.
## Nghiệm thu
Quay video tối thiểu 60fps, 3 lần mỗi tình huống cold-boot, standby, home, app-exit; đếm số frame có LG ribbon (không tính logo LG), ghi launcherReady và blackScreen; dùng ID riêng mỗi lần. Ví dụ schema (không phải kết quả thật):
```json
[{"id":"home-1","scenario":"home","fps":120,"ribbonFrames":180,"launcherReady":true,"blackScreen":false}]
```
Lưu trials.json, chạy node tv/zero-flash-assess.js discovery.json trials.json. Không có frame ghi nhận không đồng nghĩa tuyệt đối 0 ms; kết quả chỉ là bằng chứng thủ công. Kiểm tra thêm HOME dài/ngắn, Back, Live TV, mở app, standby, cài đặt, wallpaper và rollback. Không bật takeover cho tới khi có bằng chứng firmware/đích thật và thử phục hồi. Giữ IPK/Root Tools v1.8.1.


## Bằng chứng thực tế v1.8.1 — 05/12/2026 (giờ hiển thị trong log)

Log do chủ TV cung cấp, cửa sổ 20:17:47–20:25:02. Không có video đồng bộ, không có dòng NL_HOME_SHOWN/HIDDEN, chưa biết firmware/flags thực tế từ discovery. Không suy diễn từ foreground ID rằng LG ribbon đã ẩn.

| Dispatch | Kết thúc | Nhánh recovery | Render (s) | Exit status | Tiles |
|---|---|---|---:|---:|---:|
| #5 | 20:17:50 | repeat close/relaunch | 1.8 | 0 | 6 |
| #6 | 20:17:52 | repeat close/relaunch | 1.7 | 0 | 6 |
| #7 | 20:17:55 | repeat close/relaunch | 1.8 | 0 | 6 |
| #8 | 20:17:58 | already Tân Dev close/relaunch | 1.7 | 0 | 6 |
| #9 | 20:24:52 | already Tân Dev close/relaunch | 1.7 | 0 | 6 |
| #10 | 20:24:54 | repeat close/relaunch | 1.7 | 0 | 6 |
| #11 | 20:24:57 | repeat close/relaunch | 1.7 | 0 | 6 |
| #12 | 20:24:59 | repeat close/relaunch | 1.7 | 0 | 6 |
| #13 | 20:25:02 | already Tân Dev close/relaunch | 1.7 | 0 | 6 |

- 9/9 phiên có render ACK, foreground com.infinitimoney.tvhome và status=0. Completion #4 status=0 xuất hiện đầu đoạn nhưng không có render duration, loại khỏi thống kê.
- 7 mẫu 1.7s, 2 mẫu 1.8s; trung bình 15.5/9 = 1.722s, median 1.7s. 6/9 repeat recovery, 3/9 foreground recovery khi đã ở Tân Dev; tất cả 9 phiên gọi close/relaunch.
- Home input #13–#22: 10 sự kiện trong đoạn; coalesced tích lũy từ 7 ở dòng đầu có input đến 9 cuối đoạn, không phải 9 lỗi hay 9 sự kiện mất. Không có đủ dữ liệu toàn phiên để tính tỷ lệ.
- Đây là thời gian renderSession từ process.uptime đến đủ launchOK + render ACK + foreground; không phải thời gian LG ribbon hiện trên màn hình. Không có bằng chứng cold boot, standby hoặc app-exit riêng trong log này.

### Đối chiếu mã nguồn / ưu tiên tiếp theo
`tv/legacy-luna.js`: redirect-repeat gọi renderSession(..., true); redirectFromForeground cũng chọn closeFirst=true khi đã là APP, unknown hoặc thiếu appId. renderSession gọi closeByAppId rồi trì hoãn 50 ms nếu cả ribbon và fast đang bật và close thành công, nếu không 150 ms; timeout close 1500 ms. Không thể suy ra thời gian close riêng từ log hiện có.
`tv/legacy-home-v8.py`: HomeQueue đánh dấu repeat khi hai lần press cách nhau 0–3s, gộp một pending intent và có nhánh tương quan NL_HOME_SHOWN. Đây là đường phục hồi đã biết hoạt động; không bỏ closeFirst hoặc thay repeat bằng no-close mặc định vì foreground/render ACK không chứng minh native ribbon đã ẩn.
Bước nghiên cứu: đo riêng input → dispatch → close → launch → ACK → foreground; đối chiếu NL_HOME_SHOWN/HIDDEN (nếu firmware ghi) với video. Thử A/B no-close chỉ sau khi xác minh cơ chế ẩn/chặn ribbon và có rollback; giữ V9.1 mặc định. Không tuyên bố zero flash chỉ từ ACK. Chưa chỉnh runtime trong PR này.
