# Tiến Độ & Nhật Ký Kiểm Tra (`FE-Mobile-HSMIBot`)

Cập nhật ngày 21/12/2026 (Asia/Ho_Chi_Minh).

## Ba quyền mặc định (21/12/2026)

- Cài đặt → Phân quyền thành viên → Quyền mặc định cho phép gia chủ thay đổi ba quyền xem cơ bản. Giữ bảy quyền và lựa chọn nhanh khi chỉnh từng thành viên. Tải lại danh sách sau khi lưu để cập nhật những người đang dùng mặc định.
- Kiểm tra kiểu dữ liệu và 148 bài kiểm thử đạt, gồm cả tám tổ hợp quyền mặc định. Đã tạo APK Android chạy độc lập.

## Trợ lý Robot và chọn khu vực (20/12/2026)

- Thêm lựa chọn nhanh, gợi ý tên gần đúng, chọn nhiều khu vực, xác nhận di chuyển và xử lý nhiệm vụ đang chạy. Khi nhận kết quả hủy khác nhiệm vụ đã xác nhận, trợ lý yêu cầu người dùng kiểm tra lại.
- Kiểm tra TypeScript, 134 bài kiểm thử mobile và 35 bài kiểm thử backend đều đạt. Trên máy ảo Android đã thử với dữ liệu cục bộ gồm lời chào khi rảnh và bận, tên sai hoặc trùng, xác nhận, hủy, đổi nhiệm vụ, chọn điểm đến và xem trạm sạc. Chưa điều khiển robot thật.
- Cần triển khai phần đọc trạng thái của trợ lý trên máy chủ để người không có quyền xem nhật ký cũng nhận được thông báo robot bận.

## Bảy quyền mặc định (20/12/2026)

- Dùng tên “Thực hiện nhiệm vụ” trong quyền mặc định, quyền riêng và thông báo thiếu quyền. Mô tả nêu rõ tính năng chọn điểm đến trên bản đồ có trên web.
- Gia chủ có thể chọn từ 0 đến 7 quyền, hoàn tác và lưu. Nhà mới bật ba quyền xem. Cấu hình riêng của từng thành viên được giữ nguyên.
- Đã thử trên máy ảo Android với dữ liệu cục bộ. Sau khi lưu 7/7, mở lại rồi chọn Chỉ xem và lưu 3/7, chỉ thành viên dùng mặc định thay đổi. Ba người có quyền riêng vẫn giữ 6/7, 4/7 và 0/7.
- Đã kiểm tra TypeScript và 129 bài kiểm thử, bao gồm đọc và ghi đủ 128 tổ hợp quyền. Cần triển khai máy chủ hỗ trợ bảy quyền trước khi cập nhật ứng dụng.

## Phân quyền thành viên trên mobile (20/12/2026)

- Chỉ gia chủ của nhà đang xem có mục Phân quyền thành viên trong Cài đặt. Có thể tìm theo tên hoặc email, chỉnh bảy quyền riêng và ba quyền mặc định, chọn nhanh, hoàn tác và lưu.
- Đã kiểm tra trên máy ảo Android với dữ liệu thử cục bộ. Khi chuyển sang nhà khác với vai trò thành viên, mục phân quyền biến mất. Đã thử thay đổi quyền riêng, lưu quyền mặc định, mở lại, chọn nhanh, hoàn tác và cảnh báo khi thoát chưa lưu ở giao diện sáng hoặc tối.
- Kiểm tra TypeScript và 129/129 bài kiểm thử đều đạt. Bản debug Android biên dịch thành công. Chưa ghi thay đổi quyền lên máy chủ thật.

## Trò chuyện mới trong Trợ lý Robot (20/12/2026)

- Mỗi lần vào Trợ lý Robot mở một bản nháp trống. Chỉ khôi phục nội dung và lệnh chờ xác nhận khi người dùng chọn một cuộc trò chuyện cũ.
- Đã kiểm tra TypeScript và 125/125 bài kiểm thử. Với dữ liệu mô phỏng, đã thử mở lại màn hình, chọn và nhắn tiếp cuộc trò chuyện cũ, nhấn gửi liên tiếp, thoát ngay sau khi gửi lời chào và tạo bản nháp mới khi lịch sử tải chậm.

## Chuyển nhà trong Cài đặt (20/12/2026)

- Đã bỏ nút Đổi nhà trên màn hình Tổng quan ở cả tiếng Việt và tiếng Anh. Tên nhà đang xem và khu vực của robot vẫn hiển thị như trước.
- Người dùng có thể chuyển nhà tại Cài đặt → Ngôi nhà của tôi. Ứng dụng vẫn ghi nhớ nhà đã chọn.
- Kiểm tra TypeScript không có lỗi và 124/124 bài kiểm thử đều đạt.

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
