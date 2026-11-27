# Kiến Trúc Mobile (`FE-Mobile-HSMIBot`)

## Cấu trúc Thư mục Chính
- `App.tsx`: Entry point, Auth Gate, Google OAuth (`expo-auth-session`), Header kết nối Robot, Live Incoming Alert Banner (poll mỗi 6s), điều hướng 5 tab mượt với `Animated`, và Settings.
- `src/components/overview/OverviewPanel.tsx`: Màn hình Tổng quan.
- `src/components/stream/StreamPanel.tsx`: MJPEG stream client + Live Face Recognition (5 sự kiện mới nhất).
- `src/components/missions/MissionWorkspace.tsx`: Danh sách & màn hình chi tiết Quy trình / Nhiệm vụ + Modal tạo nhiệm vụ.
- `src/components/alerts/AlertsPanel.tsx`: Danh sách cuộn vô hạn (`FlatList`, `size=20`), Floating Smart Filter, và màn hình chi tiết Cảnh báo + ảnh bằng chứng.
- `src/components/house/HouseMembersModal.tsx`: Quản lý thành viên nhà (Thêm/Sửa/Xóa/Rời nhà).
- `src/components/common/ToastHost.tsx`: Hệ thống thông báo Toast góc dưới bên phải dùng chung toàn app.
- `src/utils/dateTime.ts`: Chuẩn hóa thời gian UTC từ Backend sang `Asia/Ho_Chi_Minh` (UTC+7).

## Dịch vụ API (`src/services/`)
- `apiConfig.ts`: Đọc `EXPO_PUBLIC_API_URL` từ `.env`.
- `authApi.ts` & `nativeAuthFetch.ts`: JWT Bearer + single-flight refresh token (`X-Client-Type: mobile`).
- `runtimeApi.ts` & `runtimeClient.ts`: Workflows, Missions, Execution, Route Plan, Robot Status.
- `robotApi.ts`: Camera status, MJPEG stream, Live Recognition events.
- `alertApi.ts`: `GET /api/alerts`, `GET /api/alerts/{id}`, `PUT/DELETE /api/alerts/{id}/read`, `PUT /api/alerts/read-all` (có fallback theo lô), `GET /api/media/alert/{id}`, `GET /api/media/{id}/content`.
- `houseApi.ts`: Danh sách nhà, thành viên, lời mời, Away Mode.
