# Quy Tắc Phát Triển Mobile (`FE-Mobile-HSMIBot`)

> **QUY TẮC BẮT BUỘC SAU MỖI LẦN CHẠY / SỬA CODE:**
> Đọc lại thư mục `specs/` trước khi chỉnh sửa và **cập nhật `specs/PROGRESS.md` (cùng `PRD.md` / `ARCHITECTURE.md` nếu đổi luồng hoặc API)** ngay sau khi hoàn tất mỗi lần chạy và kiểm tra.

## 1. Ngôn ngữ & Trải nghiệm Khách hàng (Customer-Friendly UI)
- **Không dùng từ ngữ chuyên ngành:** Giao diện dành cho khách hàng phổ thông (gia chủ / thành viên gia đình), **tuyệt đối không** hiển thị từ kỹ thuật như `RS256 JWT`, `MQTT`, `ROS2`, `NAV2`, `IDLE`, `ADC`, `MQ-2`, `MQ-135`, `schemaVersion`, hoặc chuỗi JSON thô.
- **Không hiển thị ID kỹ thuật ở màn hình chi tiết:** Không hiện `#1072`, `accountId`, `robotId`, `workflowId`, `mediaId` lên giao diện khách hàng.
- **Song ngữ đầy đủ (`vi` & `en`):** Mọi màn hình, modal, bộ lọc, nhãn trạng thái, và thông báo đều phải hỗ trợ đầy đủ cả Tiếng Việt (`vi`) và Tiếng Anh (`en`).

## 2. Thời gian & Múi giờ
- Backend trả về `LocalDateTime` theo chuẩn **UTC** không có hậu tố `'Z'`.
- Mọi nơi hiển thị ngày/giờ trên Mobile **bắt buộc** dùng `formatDateTime` / `formatTimeOnly` trong `src/utils/dateTime.ts` để ép chuẩn UTC và chuyển sang giờ Việt Nam (`Asia/Ho_Chi_Minh`, UTC+7). Không dùng trực tiếp `new Date(str).toLocaleString(...)`.

## 3. Thông báo đồng bộ (Toast & Live Alert)
- Mọi thao tác **thêm / sửa / xóa / chạy / hủy / đánh dấu đọc / cài đặt** đều dùng duy nhất hệ thống **Toast góc dưới bên phải** (`src/components/common/ToastHost.tsx`), không dùng `Alert.alert` cho thông báo kết quả (chỉ giữ hộp thoại xác nhận trước các hành động nguy hiểm như Xóa thành viên, Rời nhà, Đăng xuất).
- Khi Robot gửi cảnh báo mới theo thời gian thực, hiển thị banner thông báo nổi trượt từ trên xuống (kiểu YouTube/Facebook).

## 4. Header & Màn hình Chi tiết
- Thanh header chính (`HSMIBot` + trạng thái kết nối Robot) tự động **ẩn đi** khi người dùng đi vào bất kỳ màn hình chi tiết nào (Chi tiết Quy trình, Chi tiết Nhiệm vụ, Chi tiết Cảnh báo).
