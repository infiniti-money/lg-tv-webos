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
