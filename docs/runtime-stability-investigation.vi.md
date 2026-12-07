# Nghiên cứu và bản vá Luna / Guardian — 07/12/2026

Trạng thái: bản vá phát triển để review, chưa triển khai TV, chưa phát hành.
Nền: main f24989450f454daa99d4bf3bf6206083bc3f5043 (v1.8.8, PR #57).
PR #56 / v1.8.7 là bối cảnh sự cố; không ghi đè bản phát hành đó.

## Kết quả nghiên cứu

Hai tệp log đã đọc chứng minh Wi-Fi hoạt động ở thời điểm lấy mẫu, có
Boot ID 7d5c25a4-9ae9-4799-9399-966f64c64d40 trong bản dán bổ sung,
disableHome=false, CPU idle 92,5%, và FD200 được tìm thấy thuộc socket của
tvservice. Các log Configd ngày 05/12 là trial 180 giây. Chưa có log mạng
đồng thời với phiên Permanent Boot bị lỗi để xác định nguyên nhân Wi-Fi.

Đọc lại mã hiện tại xác nhận các điểm yếu sau vẫn còn trên nền v1.8.8:

1. tv/legacy-luna.js: finish() gửi tín hiệu kết thúc luna-send rồi callback
   ngay. Bước tiếp theo có thể chạy trước khi tiến trình và pipe cũ đóng.
2. tv/configd-home.js: pulse của Guardian được cập nhật trước kiểm tra busy.
   Nếu callback Luna bị kẹt, supervisor vẫn có thể thấy heartbeat mới.
3. Guardian kiểm tra mỗi 500 ms và mỗi lượt rảnh lại tạo một yêu cầu Configd.
   Đây là tần suất từ mã nguồn, không phải phép đo CPU hoặc rò tiến trình.

## Thay đổi trong bản vá

- Helper giữ kết quả JSON/lỗi nhưng chỉ callback đúng một lần sau sự kiện
  close. Giữ stdin mở trước phản hồi để tương thích luna-send đời cũ.
- SIGTERM cho đúng child do helper tạo; sau 250 ms dùng SIGKILL nếu child
  chưa exit/close. Khi child đã exit thì không tiếp tục gửi kill.
- Không cập nhật pulse khi yêu cầu Luna chưa hoàn tất. Supervisor độc lập
  có thể phát hiện pulse quá hạn theo chính sách hiện hữu.
- Tick kiểm tra an toàn mỗi 1 giây; đọc Configd khi lease đang active tối đa
  một lần mỗi 5 giây. Theo lý thuyết, số lượt đọc định kỳ tối đa giảm từ
  khoảng 7.200 xuống 720 mỗi giờ; chưa đo mức giảm tải trên TV.
- Thêm hai kiểm thử và tích hợp vào workflow cùng bộ kiểm thử Node 0.12.2.

## Giới hạn và đánh đổi

- Bản vá xử lý các điểm yếu vòng đời tiến trình và watchdog đã xác nhận từ
  mã; chưa thể gọi đây là bản sửa nguyên nhân mất Wi-Fi.
- Phát hiện mất giá trị Configd qua readback định kỳ có thể chậm tới khoảng
  5 giây cộng thời gian yêu cầu Luna. Các kiểm tra cờ, parent và observer
  vẫn chạy ở mỗi tick khi không có yêu cầu đang chờ.
- Nếu hệ điều hành không bao giờ phát close dù đã gửi SIGKILL, helper giữ
  callback thay vì cho phép chuỗi yêu cầu tiến lên. Guardian thường trực
  ngừng pulse để supervisor xử lý; lời gọi helper độc lập có thể còn chờ.
- Chưa sửa cơ chế chuyển foreground sau nút Home: bốn sự kiện trong log
  đều có Home input/trigger, chưa chứng minh đó là hành vi sai. Chưa tự
  thay đổi disableHome khi mở Settings vì thiếu bằng chứng về hợp đồng API.
- Không sửa firmware, ConnMan, WPA, cấu hình Wi-Fi, Homebrew hoặc FD200.
- Không SSH hoặc chạy bất kỳ script cài đặt/khôi phục nào trên TV.

## Kiểm chứng đã hoàn tất

- Windows Node v26.13.0: hai kiểm thử mới và các fixture Configd, permanent
  policy/recovery, Homebrew boot sync và boot provenance đều qua.
- Windows Node v0.12.2 thực tế, tải từ nodejs.org và đối chiếu SHA-256 với
  SHASUMS256.txt chính thức: hai kiểm thử mới và năm fixture kể trên đều qua.
- Toàn bộ JavaScript trong tv/ biên dịch được bằng Node v0.12.2 thực tế.
- Kiểm tra ES5/Chromium 38 và git diff --check đều qua.
- Hai kiểm thử mới thất bại bằng AssertionError khi chạy với mã gốc.
- Kiểm thử child thực: JSON hợp lệ, từ chối, thiếu JSON, timeout, lỗi spawn;
  chỉ bắt đầu child tiếp theo sau close. Mô phỏng thêm SIGKILL escalation,
  output quá lớn, callback lặp và tiến trình đã exit nhưng pipe chưa đóng.
- Fixture Guardian thực thi hàm guardian với filesystem/Luna giả lập:
  đọc cách 5 giây, ngừng pulse khi callback bị giữ, watchdog quá hạn và
  rollback về false sau yêu cầu dừng đều qua.

Chưa chạy đầy đủ suite Linux, kiểm thử SIGKILL thật trên POSIX hoặc thử
phần cứng ARM/webOS. Docker Linux engine trên máy không hoạt động; không
tự khởi động hay cài thêm môi trường. Workflow đã bổ sung hai kiểm thử;
kết quả GitHub Actions cần đối chiếu trên đúng commit của nhánh/PR.

## Dùng gói mã nguồn

Gói ZIP chứa toàn bộ checkout đã vá và báo cáo này. Tệp PATCH có thể dùng
để review hoặc áp vào nền commit nêu trên bằng git apply --check trước.
Không tự đổi version ứng dụng, tạo release hoặc cài vào TV.

Kiểm thử bổ sung trên máy phát triển, chạy tại thư mục gốc dự án:

    node scripts/test-luna-lifecycle.js
    node scripts/test-guardian-progress.js

## Nguồn đối chiếu

- https://github.com/infiniti-money/lg-tv-webos/commit/f24989450f454daa99d4bf3bf6206083bc3f5043
- https://nodejs.org/download/release/v0.12.2/docs/api/child_process.html
  (close được phát sau khi các stream stdio của child kết thúc).
- https://nodejs.org/dist/v0.12.2/SHASUMS256.txt
