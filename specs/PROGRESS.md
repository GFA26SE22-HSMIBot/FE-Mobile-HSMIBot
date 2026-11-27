# Tiến Độ & Nhật Ký Kiểm Tra (`FE-Mobile-HSMIBot`)

Cập nhật lần cuối: **2026-11-27** (Asia/Ho_Chi_Minh).

## Trạng thái Hiện tại
- **5 màn hình chính** (`Tổng quan`, `Camera`, `Nhiệm vụ`, `Cảnh báo`, `Cài đặt`) đã nối API thật với Backend `https://hsmibot.io.vn`; tên tab dưới đã Việt hóa đầy đủ (`src/locales/vi/common.json`).
- **Skeleton Loading (`src/components/common/Skeleton.tsx`):** Dùng chung 1 component `Skeleton` (hiệu ứng nhấp nháy mờ kiểu YouTube) cùng 6 layout khung riêng cho `OverviewPanel`, `StreamPanel`, `AlertsPanel`, `MissionWorkspace` (danh sách & chi tiết) và `HouseMembersModal`.
- **Tổng quan (`OverviewPanel.tsx`):** Giao diện trắng sáng, đã bỏ chip `HSMIBot Lab · OWNER`, hiển thị cảm biến môi trường LIVE trực tiếp từ `status.environment` (`temperatureC`, `mq2RawAdc`, `humidityPct`, `mq135RawAdc`).
- **Camera (`StreamPanel.tsx`):**
  - Sửa kiểm tra trạng thái camera khớp DTO Backend (`streamAvailable` / `cameraConnected` / `status` thay vì `available`).
  - Parse luồng MJPEG theo `Content-Length` + kiểm tra `SOI`/`EOI`, kết hợp 2 lớp `<Image>` cố định (`settledUri` + `liveUri` với `fadeDuration={0}`) để giảm nhiễu/nhấp nháy.
  - Thêm nút phóng to toàn màn hình (icon 4 góc vuông `Maximize2` / `Minimize2`) mở Modal xoay ngang 90° kiểu YouTube.
  - Bỏ hiển thị `%` độ tương đồng khó hiểu; hiển thị ảnh chứng cứ phía dưới từng thẻ nhận diện khuôn mặt khi có `hasEvidence`; chạm **Người lạ** mở thẳng Chi tiết Cảnh báo tương ứng.
- **Quy trình & Nhiệm vụ (`MissionWorkspace.tsx`):** Tab Quy trình hiển thị tên & màn hình chi tiết từng bước thân thiện (bật/tắt `Xem trước lộ trình` / `Ẩn lộ trình`); tab Nhiệm vụ có modal tạo mới, Bộ lọc thông minh nổi mờ theo trạng thái, tải 10 mục/lượt với nút `Xem thêm nhiệm vụ trước đó`.
- **Cảnh báo (`AlertsPanel.tsx` & `alertApi.ts`):** Header riêng có nút Đọc tất cả (`PUT /api/alerts/read-all` + fallback theo lô), Bộ lọc thông minh nổi mờ, nút `Xem thêm cảnh báo trước đó`, tự động đánh dấu đã đọc khi mở chi tiết, hiển thị ảnh bằng chứng ngay dưới từng thẻ danh sách và trong màn chi tiết (hỗ trợ `/content`, `/thumbnail`, và `/download-url`), cùng thông báo nổi 3.5s + thông báo hệ thống (`expo-notifications`).
- **Thời gian & Ngôn ngữ:** Chuẩn hóa toàn bộ thời gian UTC -> `Asia/Ho_Chi_Minh` qua `src/utils/dateTime.ts`; loại bỏ `#ID` và thuật ngữ kỹ thuật; đồng bộ Toast góc dưới bên phải và nút Google 4 màu.

## Kết quả Kiểm tra Gần nhất
- `FE-Mobile-HSMIBot`: `npx tsc --noEmit` (**0 lỗi**), `npm test` (**23/23 PASS**).
- Android emulator (`emulator-5554`): Đã kiểm tra thực tế Camera stream mượt hơn (hết lỗi rách hình), nút phóng to toàn màn hình ngang, Skeleton loading ở Cảnh báo, và bộ lọc/cảm biến LIVE.
