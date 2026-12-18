# Tiến Độ & Nhật Ký Kiểm Tra (`FE-Mobile-HSMIBot`)

Cập nhật lần cuối: **2026-12-18** (Asia/Ho_Chi_Minh).

## Giao diện sáng và tối trên Mobile (18/12/2026)

- Đổi giao diện ở luồng đăng nhập và mục Cài đặt, hỗ trợ tiếng Việt và tiếng Anh. Ghi nhớ trên thiết bị, mặc định sáng. Chỉ giữ thông báo đổi giao diện gần nhất khi bật tắt liên tiếp.
- Áp dụng bảng màu vào năm tab chính, trợ lý, cài đặt giọng đọc, cảm biến, biểu mẫu, thông báo và trạng thái chờ. Giữ nền gốc bên dưới ảnh bản đồ và giữ nguyên màu ảnh, camera, đường đi.
- Kiểm tra TypeScript và 124 bài kiểm thử đều đạt. Bốn bài mới kiểm tra lựa chọn đã lưu, kiểu giao diện gốc, màu nút và độ tương phản chữ.
- Đã cài đè APK trên máy ảo Android 14, thử đổi giao diện tại màn hình đăng nhập, mở đăng ký, chọn ngôn ngữ và đóng hẳn rồi mở lại để kiểm tra ghi nhớ. Điều chỉnh phần mô tả ngôn ngữ và dòng giới thiệu trên màn hình hẹp.
- Với dữ liệu mẫu trên React Native Web, đã kiểm tra năm tab, trợ lý, chọn giọng, cảm biến, tạo nhiệm vụ, quản lý thành viên, lời mời, hồ sơ, đổi mật khẩu, ngôn ngữ và thông báo khi đổi giao diện nhanh. So sánh vùng bản đồ mẫu dưới thanh điều khiển cho kết quả giống nhau ở hai chế độ.
- Đã xuất gói JavaScript cho iOS. Chưa kiểm tra trên iPhone, Android thật, phiên đăng nhập thật hoặc hộp thoại xác nhận của hệ điều hành sau đăng nhập.

## Quy chuẩn UX & Phân quyền 7 chức năng (`specs/PERMISSIONS_UX.md`)

- Ghi nhận quy chuẩn 3 kiểu xử lý UI cho người dùng cuối khi chưa được cấp quyền trong `specs/PERMISSIONS_UX.md`:
  1. **Ẩn đi (`Hide`):** Cụm lái tay `CompactTeleopPad` dưới khung Camera khi chưa có quyền `TELEOP`; các nút quản trị quy trình/lịch trình (`WORKFLOW_MANAGE`).
  2. **Làm mờ + Ổ khóa 🔒 + Toast nhẹ (`Dimmed + Lock + Toast`):** Các ô *Thao tác nhanh* trên `OverviewPanel` (`Mở Camera`, `Trợ lý Robot`, `Tuần tra`, `Nhật ký`) và các nút *Tạo / Chạy / Dừng nhiệm vụ* trong `MissionWorkspace` (`MISSION_RUN`).
  3. **Màn hình / Khối khóa lịch sự (`HouseAccessNotice`):** Các tab chính (`Camera`, `Nhật ký`), màn hình `RobotAssistantScreen` (`ROBOT_COMMAND`), và khóa cục bộ khung ảnh/video bằng chứng (`MEDIA`).
- Đồng bộ API mới `GET /api/houses/{houseId}/member-permissions/me` qua `houseApi.getMyPermissions` (có fallback `404` về `/access-policy` và `403` khóa toàn bộ) cùng xử lý thu hồi tức thời `403 HOUSE_POLICY_DENIED`.
- Đổi **Thao tác nhanh** trên `OverviewPanel.tsx` từ cuộn ngang sang lưới 2 cột hiển thị đầy đủ 5 chức năng (`Mở Camera`, `Trợ lý Robot`, `Tuần tra`, `Nhật ký`, `Cảm biến`).
- Kiểm chứng thực tế trên máy ảo Android (`emulator-5554`) kết nối `https://hsmibot.io.vn`: đồng bộ cấp/thu hồi quyền trực tiếp từ Web sang Mobile (~5 giây không cần khởi động lại app).

## Chọn nhà sau khi chấp nhận lời mời

- Mobile mở nhà vừa tham gia bằng thông tin thành viên từ phản hồi chấp nhận. Mục Nhà đang xem cho phép chuyển nhà nếu tài khoản có nhiều nhà, và Mobile khôi phục lựa chọn khi mở lại.
- Kiểm tra TypeScript, 26 bài kiểm thử Mobile và 19 bài kiểm thử tích hợp House trên H2 đã qua. Bộ kiểm thử Mobile có trường hợp đang xem nhà mình sở hữu trước khi tham gia một nhà khác với vai trò thành viên.

## Hiển thị quyền xem

- Mobile đọc quyền do gia chủ cấp khi vào màn hình hoặc quay lại ứng dụng. Camera, nhiệm vụ, cảnh báo và bằng chứng hiển thị thông báo khi thiếu quyền.
- TypeScript và 29 bài kiểm thử Mobile đã qua. Backend chạy 77 bài kiểm thử tích hợp, gồm xác nhận vai trò thành viên sau lời mời và ba quyền xem mặc định tắt.
- Khi gia chủ thu hồi quyền, Mobile kiểm tra lại khoảng 5 giây một lần trong khi ứng dụng đang mở. Màn hình Nhiệm vụ ưu tiên mục Nhiệm vụ để hiện thông báo thiếu quyền xem lịch sử. TypeScript và 31 bài kiểm thử Mobile đã qua, gồm thu hồi quyền khi màn hình đang mở và phục hồi khi yêu cầu kiểm tra bị quá thời gian.

## Âm thông báo Android

- Kênh cảnh báo sử dụng âm mặc định của hệ thống. Cấu hình bỏ tên âm tùy chỉnh `default` để Expo không tìm tệp âm thanh khi khởi tạo kênh.

## Trạng thái Hiện tại
- **5 màn hình chính** (`Tổng quan`, `Camera`, `Nhiệm vụ`, `Cảnh báo`, `Cài đặt`) đã nối API thật với Backend `https://hsmibot.io.vn`; tên tab dưới đã Việt hóa đầy đủ (`src/locales/vi/common.json`).
- **Skeleton Loading (`src/components/common/Skeleton.tsx`):** Dùng chung 1 component `Skeleton` (hiệu ứng nhấp nháy mờ kiểu YouTube) cùng 6 layout khung riêng cho `OverviewPanel`, `StreamPanel`, `AlertsPanel`, `MissionWorkspace` (danh sách & chi tiết) và `HouseMembersModal`.
- **Tổng quan (`OverviewPanel.tsx`):** Giao diện trắng sáng, đã bỏ chip `HSMIBot Lab · OWNER`, hiển thị cảm biến môi trường LIVE trực tiếp từ `status.environment` (`temperatureC`, `mq2RawAdc`, `humidityPct`, `mq135RawAdc`).
- **Camera (`StreamPanel.tsx` & `MjpegCanvasPlayer.tsx`):**
  - Sửa kiểm tra trạng thái camera khớp DTO Backend (`streamAvailable` / `cameraConnected` / `status` thay vì `available`).
  - Khắc phục triệt để hiện tượng giật/nhiễu hình bằng `react-native-webview` (`MjpegCanvasPlayer.tsx`): đọc trực tiếp byte MJPEG theo state-machine `Content-Length` (đồng bộ với `FE-Web-HSMIBot`), giải mã bằng `createImageBitmap` ở luồng C++ nền và vẽ nguyên tử lên `<canvas>` phần cứng (`LIVE • 14 FPS`), loại bỏ hoàn toàn chuyển đổi Base64 và re-render `<Image>` mỗi frame.
  - Thêm nút phóng to toàn màn hình (icon 4 góc vuông `Maximize2` / `Minimize2`) mở Modal xoay ngang 90° kiểu YouTube.
  - Bỏ hiển thị `%` độ tương đồng khó hiểu; hiển thị ảnh chứng cứ phía dưới từng thẻ nhận diện khuôn mặt khi có `hasEvidence`; chạm **Người lạ** mở thẳng Chi tiết Cảnh báo tương ứng.
- **Quy trình & Nhiệm vụ (`MissionWorkspace.tsx`):** Tab Quy trình hiển thị tên & màn hình chi tiết từng bước thân thiện (bật/tắt `Xem trước lộ trình` / `Ẩn lộ trình`); tab Nhiệm vụ có modal tạo mới, Bộ lọc thông minh nổi mờ theo trạng thái, tải 10 mục/lượt với nút `Xem thêm nhiệm vụ trước đó`.
- **Cảnh báo (`AlertsPanel.tsx` & `alertApi.ts`):** Header riêng có nút Đọc tất cả (`PUT /api/alerts/read-all` + fallback theo lô), Bộ lọc thông minh nổi mờ, nút `Xem thêm cảnh báo trước đó`, tự động đánh dấu đã đọc khi mở chi tiết, hiển thị ảnh bằng chứng ngay dưới từng thẻ danh sách và trong màn chi tiết (hỗ trợ `/content`, `/thumbnail`, và `/download-url`), cùng thông báo nổi 3.5s + thông báo hệ thống (`expo-notifications`).
- **Thời gian & Ngôn ngữ:** Chuẩn hóa toàn bộ thời gian UTC -> `Asia/Ho_Chi_Minh` qua `src/utils/dateTime.ts`; loại bỏ `#ID` và thuật ngữ kỹ thuật; đồng bộ Toast góc dưới bên phải và nút Google 4 màu.

## Kết quả Kiểm tra Gần nhất
- `FE-Mobile-HSMIBot`: `npm run lint` (`tsc --noEmit`: **0 lỗi**), `npm test` (**40/40 PASS**).
- Android emulator (`emulator-5554`): Đã kiểm tra thực tế Camera stream qua `MjpegCanvasPlayer` đạt **`LIVE • 14 FPS`** mượt liên tục (hết nháy đen & hết nhiễu sọc, không cảnh báo), nút phóng to toàn màn hình ngang, Skeleton loading ở Cảnh báo, và bộ lọc/cảm biến LIVE.
