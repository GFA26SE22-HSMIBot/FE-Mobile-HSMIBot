# Kiến Trúc Mobile (`FE-Mobile-HSMIBot`)

## Điều hướng cảnh báo và kiểm tra nhiệm vụ

- App.tsx nhận thao tác từ thông báo đang mở hoặc khi khởi động. alertTarget kiểm tra tài khoản, máy chủ, nhà và mã cảnh báo. Sau khi khôi phục phiên và xác minh quyền Nhật ký, ứng dụng lấy chi tiết theo mã và chuyển cho AlertsPanel. Bỏ kết quả đến muộn khi đổi nhà.
- StreamPanel lấy trạng thái từ máy chủ trước khi mở điều khiển. RobotAssistantScreen kiểm tra đúng nhà, robot và nhiệm vụ khi xử lý kết quả hủy. assistantGuide giữ thứ tự các điểm đã chọn và vị trí còn thiếu trong câu trả lời tiếp nối.

## Cấu trúc Thư mục Chính
- `App.tsx`: Entry point, Auth Gate, Google OAuth (`expo-auth-session`), Header kết nối Robot, Live Incoming Alert Banner (poll mỗi 6s), điều hướng 5 tab mượt với `Animated`, và Settings.
- `src/components/overview/OverviewPanel.tsx`: Màn hình Tổng quan.
- `src/components/stream/StreamPanel.tsx` & `MjpegCanvasPlayer.tsx`: Trình phát MJPEG tăng tốc phần cứng qua `react-native-webview` (`<canvas>` + `createImageBitmap`, không qua Base64/Fresco), hỗ trợ phóng to toàn màn hình ngang + Live Face Recognition (5 sự kiện mới nhất kèm ảnh).
- `src/components/missions/MissionWorkspace.tsx`: Danh sách & màn hình chi tiết Quy trình / Nhiệm vụ + Modal tạo nhiệm vụ.
- `src/components/alerts/AlertsPanel.tsx`: Danh sách cuộn vô hạn (`FlatList`, `size=20`), ảnh bằng chứng thu nhỏ trên thẻ, Floating Smart Filter, và màn hình chi tiết Cảnh báo.
- `src/components/house/HouseMembersModal.tsx`: Quản lý thành viên nhà (Thêm/Sửa/Xóa/Rời nhà).
- `src/components/common/Skeleton.tsx`: Component Skeleton loading dùng chung kiểu YouTube và các layout khung cho từng màn hình.
- `src/components/common/ToastHost.tsx`: Hệ thống thông báo Toast góc dưới bên phải dùng chung toàn app.
- `src/utils/dateTime.ts`: Chuẩn hóa thời gian UTC từ Backend sang `Asia/Ho_Chi_Minh` (UTC+7).

## Dịch vụ API (`src/services/`)
- `apiConfig.ts`: Đọc `EXPO_PUBLIC_API_URL` từ `.env`.
- `authApi.ts` & `nativeAuthFetch.ts`: JWT Bearer + single-flight refresh token (`X-Client-Type: mobile`).
- `runtimeApi.ts` & `runtimeClient.ts`: Workflows, Missions, Execution, Route Plan, Robot Status.
- `robotApi.ts`: Camera status, MJPEG stream, Live Recognition events.
- `alertApi.ts`: `GET /api/alerts`, `GET /api/alerts/{id}`, `PUT/DELETE /api/alerts/{id}/read`, `PUT /api/alerts/read-all` (có fallback theo lô), `GET /api/media/alert/{id}`, `GET /api/media/{id}/content`.
- `houseApi.ts`: Danh sách nhà, thành viên, lời mời, Away Mode.

Sau khi người dùng chấp nhận lời mời, Mobile chọn ngay nhà vừa tham gia và dùng vai trò thành viên Backend trả về. Mobile ghi nhớ nhà đã chọn theo tài khoản và máy chủ, rồi đối chiếu với danh sách nhà khi vào lại ứng dụng.

Với thành viên, Mobile đọc `GET /api/houses/{houseId}/access-policy` theo nhà đang xem khi đổi màn hình hoặc quay lại ứng dụng, rồi kiểm tra lại khoảng 5 giây một lần trong lúc ứng dụng đang mở. Các yêu cầu đang chờ được hủy khi chuyển nhà hoặc đưa ứng dụng xuống nền. Camera, lịch sử và tệp bằng chứng có thông báo riêng khi đang kiểm tra quyền, bị từ chối hoặc tải quyền thất bại. Backend tiếp tục kiểm tra quyền trên từng yêu cầu dữ liệu.

## Phân quyền thành viên

Màn hình phân quyền chỉ mở cho gia chủ đang hoạt động trong nhà được chọn. Ứng dụng dùng GET và PUT tại `/api/houses/{houseId}/access-policy` cho ba quyền mặc định gồm camera trực tiếp, cảnh báo và nhật ký, ảnh đã lưu. Khi lưu chỉ gửi ba lựa chọn này cùng phiên bản cấu hình. GET `/api/houses/{houseId}/member-permissions` lấy quyền từng người và PUT `/api/houses/{houseId}/member-permissions/{houseMemberId}` lưu bảy quyền riêng. Cả hai yêu cầu lưu gửi kèm phiên bản đã đọc. Khi dữ liệu xung đột, ứng dụng tải lại thay vì tự gửi đè. Máy chủ kiểm tra vai trò cho từng yêu cầu.

## Lịch sử Trợ lý Robot

Trợ lý bắt đầu với bản nháp trống theo tài khoản, nhà và quyền sử dụng. Ứng dụng tải danh sách khi mở Lịch sử, chỉ tải nội dung khi chọn một cuộc trò chuyện và hủy yêu cầu đang chờ khi đóng danh sách hoặc chuyển sang trò chuyện mới. Tin nhắn đầu tiên tạo cuộc trò chuyện trên máy chủ. Danh sách chỉ hiển thị những cuộc trò chuyện đã lưu tin nhắn.

## Lựa chọn và xác nhận trong Trợ lý Robot

- `useAssistantGuide` đọc trạng thái khi mở trợ lý, khi chào và mỗi 6 giây lúc màn hình hoạt động. GET `/api/houses/{houseId}/voice-commands/activity?robotId=…` yêu cầu quyền ra lệnh. Máy chủ chỉ trả chi tiết nhiệm vụ cho người có quyền xem nhật ký. Máy chủ cũ trả 404 hoặc 405 thì chỉ người có quyền xem nhật ký mới có thể dùng danh sách nhiệm vụ thay thế.
- `assistantGuide` ghép khu vực và điểm đến của bản đồ hiện tại. Chỉ tên khớp duy nhất mới mở xác nhận trực tiếp. Tên gần giống chỉ dùng để gợi ý. Lời chào không gửi lệnh điều khiển. Lệnh dùng mã lựa chọn theo bản đồ và giữ thứ tự các khu vực đã chọn.
- `assistantRuntime` kiểm tra lại robot, quyền, bản đồ và nhiệm vụ trước khi gửi. Khi đổi nhiệm vụ, yêu cầu mang mã nhiệm vụ cũ đã xác nhận. Kiểm tra lại sau khi robot dừng và trước khi gửi lệnh cuối. Thay đổi quyền xem, quyền ra lệnh hoặc nhà đang chọn sẽ đặt lại màn hình.

## Giao diện theo thiết bị

`src/theme/ThemeProvider.tsx` đọc khóa `hsmibot.appearance.v1` của AsyncStorage trước khi hiển thị ứng dụng. Giá trị hợp lệ là `light` và `dark`. Nếu không đọc được, ứng dụng dùng giao diện sáng. Khi người dùng đổi giao diện, React cập nhật tại chỗ và đồng bộ với `Appearance.setColorScheme` trên nền tảng hỗ trợ. Không cần thay đổi API hay cơ sở dữ liệu.

`src/theme/palette.ts` tách màu chữ, nền và đường viền. `themed` giữ nguyên bộ kiểu sáng và lưu bản tối tương ứng trong WeakMap. Với màu động dùng `ink`, `surface`, `edge` từ `useAppTheme()`. Giữ nền sáng tại lớp chứa ảnh của `MissionRouteMap` để vùng trong suốt quanh tường không nhận màu nền tối. Thông báo đổi giao diện có cùng `replaceKey` để chỉ hiện lựa chọn gần nhất.
