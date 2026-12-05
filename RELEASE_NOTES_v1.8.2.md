# v1.8.2 — Zero Flash Launcher (ứng viên khảo sát)
Bổ sung công cụ đánh giá tuyến thay thế HOME và ma trận đo bốn tình huống theo báo cáo chủ TV ngày 05/12/2026. Giữ nguyên runtime V9.1 và toàn bộ chức năng giao diện v1.8.1. Không mount Home thật, không sửa KeyFilters, không inject và không bật hook mới. Chưa sửa triệt để hiện tượng nháy, chưa nghiệm thu phần cứng. CI phải chạy trước khi hợp nhất; không phát hành ổn định. [Quy trình](docs/zero-flash.vi.md). Giữ bộ cài v1.8.1 để quay lui.

Bổ sung bằng chứng chủ TV 05/12/2026: 9/9 render ACK, trung bình 1,722s, 6 repeat và 3 foreground recovery đều close/relaunch. Đây là baseline v1.8.1, không phải số đo flash hoặc nghiệm thu v1.8.2. Xem docs/zero-flash.vi.md.
