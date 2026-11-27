# Tiến Độ & Nhật Ký Kiểm Tra (`FE-Mobile-HSMIBot`)

Cập nhật lần cuối: **2026-11-27** (Asia/Ho_Chi_Minh).

## Trạng thái Hiện tại
- **5 màn hình chính** (`Tổng quan`, `Stream`, `Workflow`, `Cảnh báo`, `Cài đặt`) đã nối API thật với Backend `https://hsmibot.io.vn`.
- **Tổng quan (`OverviewPanel.tsx`):** Giao diện trắng sáng, đã bỏ chip `HSMIBot Lab · OWNER`, hiển thị cảm biến môi trường LIVE trực tiếp từ `status.environment` (`temperatureC`, `mq2RawAdc`, `humidityPct`, `mq135RawAdc`).
- **Stream (`StreamPanel.tsx`):** Đã bỏ bộ lọc `Tất cả / Người lạ` và nút tròn làm mới; chạm vào thẻ **Người lạ** tự khớp đúng cảnh báo `UNKNOWN_PERSON` theo thời gian `capturedAt` và mở thẳng màn hình Chi tiết Cảnh báo.
- **Quy trình & Nhiệm vụ (`MissionWorkspace.tsx`):** Tab Quy trình hiển thị tên & màn hình chi tiết từng bước thân thiện (bật/tắt `Xem trước lộ trình` / `Ẩn lộ trình`); tab Nhiệm vụ có modal tạo mới, Bộ lọc thông minh nổi mờ theo trạng thái, tải 10 mục/lượt với nút `Xem thêm nhiệm vụ trước đó` (bấm 1 lần để ẩn nút và bật tự động tải khi kéo cuối trang).
- **Cảnh báo (`AlertsPanel.tsx`):** Header riêng có nút Đọc tất cả (`PUT /api/alerts/read-all` + fallback theo lô), Bộ lọc thông minh nổi mờ (khớp `FIRE_DETECTED`, `UNKNOWN_PERSON`, `PATROL_NAVIGATION_NOT_READY`), nút `Xem thêm cảnh báo trước đó` (20 mục/lượt), tự động đánh dấu đã đọc khi mở chi tiết, hiển thị ảnh bằng chứng từ `evidence`, và thông báo nổi 3.5s trong app + thông báo hệ thống ngoài màn hình (`expo-notifications`).
- **Thời gian & Ngôn ngữ:** Chuẩn hóa toàn bộ thời gian UTC -> `Asia/Ho_Chi_Minh` qua `src/utils/dateTime.ts`; loại bỏ `#ID` và thuật ngữ kỹ thuật; đồng bộ Toast góc dưới bên phải và nút Google 4 màu.

## Kết quả Kiểm tra Gần nhất
- `FE-Mobile-HSMIBot`: `npm run lint` (**0 lỗi**), `npm test` (**23/23 PASS**).
- `BE-HSMIBot`: `mvn -q test-compile` (**0 lỗi**).
- Android emulator (`emulator-5554`): Đã kiểm tra thực tế Overview (cảm biến LIVE), Stream -> chạm Người lạ mở đúng chi tiết `Phát hiện người lạ` (`10:50:48 27/11/2026`), Workflow Detail, Smart Filter, và Alert Detail có ảnh bằng chứng.
