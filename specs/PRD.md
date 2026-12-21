# Đặc Tả Sản Phẩm Mobile (`FE-Mobile-HSMIBot`)

Ứng dụng di động React Native (Expo) giúp gia chủ và thành viên giám sát, điều phối Robot HSMIBot và nhận cảnh báo an ninh/an toàn theo thời gian thực.

## Trợ lý, điều khiển và Nhật ký (20/12/2026)

- Người dùng có thể nói hoặc gõ nhiều địa điểm theo thứ tự, chọn theo số thứ tự hoặc sửa riêng điểm chưa rõ. Xem lại lộ trình rồi xác nhận trước khi robot di chuyển.
- Khi robot đang làm nhiệm vụ, ứng dụng khóa điều khiển tay. Người được phép có thể xác nhận hủy sau khi xem nhiệm vụ hiện tại. Không tiết lộ chi tiết nếu thiếu quyền xem Nhật ký.
- Chạm thông báo mở đúng sự cố trong nhà khi tài khoản còn quyền xem. Nếu không xác minh được thông báo, ứng dụng hướng dẫn người dùng kiểm tra lại.

## 5 Màn hình Chính (Thanh điều hướng dưới cùng)
1. **Tổng quan (`overview`)** — `src/components/overview/OverviewPanel.tsx`
   - Giao diện nền trắng sáng, hiển thị trạng thái Robot (Pin, Tọa độ, Thời gian cập nhật), nút thao tác nhanh (`Xem Stream`, `Chạy Workflow`), 4 thẻ cảm biến môi trường (`Nhiệt độ`, `Khói`, `Độ ẩm`, `Không khí`), và tóm tắt hoạt động/cảnh báo gần nhất.
2. **Stream (`stream`)** — `src/components/stream/StreamPanel.tsx`
   - Xem camera trực tiếp MJPEG từ Robot, zoom `1.0x–2.0x`, tọa độ hiện tại, và danh sách **5 sự kiện nhận diện khuôn mặt mới nhất** kèm bộ lọc nhanh `Tất cả` / `Người lạ`.
3. **Workflow (`workflow`)** — `src/components/missions/MissionWorkspace.tsx`
   - Gồm 2 tab: **Quy trình** (danh sách tên quy trình, chạm để mở màn hình chi tiết từng bước thân thiện + bật/tắt `Xem trước lộ trình` / `Ẩn lộ trình`) và **Nhiệm vụ** (nút `+ Thêm nhiệm vụ mới` mở modal nhập tên + chọn quy trình, chạm vào nhiệm vụ để mở màn hình chi tiết điều khiển `Bắt đầu` / `Hủy` và xem bằng chứng).
4. **Cảnh báo (`alerts`)** — `src/components/alerts/AlertsPanel.tsx`
   - Tải cuộn vô hạn 20 thông báo/lượt, hiển thị tối đa `99+` trên badge tab.
   - **Nút bộ lọc thông minh nổi** (hơi mờ) ở góc dưới bên phải mở bảng lọc theo Trạng thái đọc, Mức độ, Loại sự cố và nút **Đánh dấu tất cả đã đọc**.
   - Chạm vào thông báo để mở màn hình chi tiết riêng (tự động đánh dấu đã đọc, hiển thị ảnh bằng chứng từ `evidence` hoặc `/api/media/alert/{id}`).
5. **Cài đặt (`settings`)** — `App.tsx`
   - Hiển thị thông tin cơ bản người dùng (avatar, tên, email, vai trò), Quản lý thành viên gia đình (`HouseMembersModal`), Chế độ Vắng Nhà, Sửa thông tin cá nhân, Đổi mật khẩu, Liên kết Google, Đổi ngôn ngữ (`vi` / `en`), Đăng xuất.
   - Chấp nhận lời mời mở nhà vừa tham gia ngay. Người dùng có nhiều nhà chuyển nhà trong Cài đặt → Ngôi nhà của tôi. Màn hình Tổng quan hiển thị tên nhà đang xem.

## Trợ lý Robot

- Mỗi lần mở Trợ lý Robot, người dùng bắt đầu với khung trò chuyện trống. Mở màn hình, nhập nháp hoặc chọn Cuộc trò chuyện mới chưa tạo mục lịch sử.
- Tin nhắn đầu tiên bắt đầu cuộc trò chuyện. Người dùng chọn một cuộc trò chuyện trong Lịch sử để xem và nhắn tiếp.
- Khi robot rảnh, trợ lý gợi ý tuần tra, đi đến một vị trí hoặc về trạm sạc. Lời chào hiển thị các khu vực có thể tuần tra trên bản đồ hiện tại. Khi tên sai hoặc trùng, trợ lý gợi ý lựa chọn và chờ người dùng chọn. Giữ tên địa điểm do gia chủ đặt.
- Chọn tối đa 12 khu vực theo thứ tự tuần tra. Mỗi yêu cầu di chuyển phải có xác nhận trước khi gửi. Khi robot ngoại tuyến, có thể xem các lựa chọn nhưng không thể xác nhận.
- Khi robot bận, trợ lý hiển thị nhiệm vụ cho người có quyền xem nhật ký. Người được phép hủy có thể giữ nhiệm vụ, xác nhận hủy hoặc chuyển sang yêu cầu mới. Chỉ chạy yêu cầu mới sau khi xác nhận nhiệm vụ cũ đã dừng.

## Xác thực (`Auth`)
- Đăng nhập Email/Mật khẩu, Đăng ký + xác minh OTP 6 chữ số, và **Tiếp tục với Google** (nút pill xám nhạt với logo Google 4 màu).

## Quyền xem của thành viên

- Chỉ gia chủ của nhà đang chọn thấy Cài đặt → Phân quyền thành viên. Tìm theo tên hoặc email, chọn một người để xem và chỉnh quyền. Gia chủ luôn có toàn quyền.
- Gia chủ có thể bật hoặc tắt ba quyền mặc định gồm xem camera trực tiếp, xem cảnh báo và nhật ký, xem ảnh đã lưu. Ứng dụng hiển thị đúng lựa chọn đã lưu cho từng nhà. Thay đổi áp dụng cho thành viên mới và người chưa có quyền riêng.
- Mỗi thành viên có thể được cấp riêng bảy quyền. Các lựa chọn nhanh chỉ xuất hiện khi gia chủ chỉnh quyền cho một người.
- Bốn quyền còn lại gồm “Lái robot”, “Thực hiện nhiệm vụ”, “Trợ lý Robot” và “Quy trình và lịch tuần tra”. Quyền “Thực hiện nhiệm vụ” cho phép thành viên tạo, chạy và hủy nhiệm vụ của mình, đồng thời chọn điểm đến cho robot trên bản đồ web.
- Các thay đổi chỉ có hiệu lực khi lưu thành công. Hoàn tác khôi phục lựa chọn trước khi chỉnh. Nếu rời màn hình khi chưa lưu, ứng dụng hỏi lại.
- Lịch sử nhiệm vụ và nhật ký sự cố dùng quyền xem lịch sử. Thành viên đang hoạt động vẫn có thể xem các quy trình đang hoạt động được phép sử dụng.
- Camera, lịch sử nhiệm vụ, nhật ký sự cố và mục bằng chứng hiển thị “Bạn không có quyền truy cập vào chức năng này.” khi thiếu quyền tương ứng.
- Sau khi gia chủ lưu quyền trên Web, Mobile kiểm tra lại quyền trong khi thành viên vẫn đang mở ứng dụng. Khi thiếu quyền xem lịch sử, màn hình Nhiệm vụ mở mục Nhiệm vụ để hiện thông báo. Thành viên vẫn có thể chọn mục Quy trình.

## Giao diện sáng và tối

- Lần đầu mở ứng dụng, giao diện mặc định là sáng. Chạm biểu tượng mặt trăng hoặc mặt trời trên màn hình đăng nhập, đăng ký hoặc xác nhận email để đổi giao diện.
- Sau khi đăng nhập, cả gia chủ và thành viên đều có thể bật hoặc tắt Giao diện tối trong Cài đặt. Ứng dụng nhớ lựa chọn trên thiết bị kể cả khi đổi tài khoản.
- Giao diện thay đổi ngay tại chỗ. Ảnh, hình ảnh camera, nền bản đồ và đường đi giữ nguyên màu.
