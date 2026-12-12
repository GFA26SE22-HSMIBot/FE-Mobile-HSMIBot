# Quy Chuẩn UX Phân Quyền Trên Mobile (`FE-Mobile-HSMIBot`)

Tài liệu này ghi nhận cách xử lý giao diện trên ứng dụng di động khi thành viên gia đình (`MEMBER`) chưa được Chủ nhà (`OWNER`) cấp một hoặc nhiều quyền chức năng, đảm bảo trải nghiệm tự nhiên như các ứng dụng nhà thông minh phổ thông (Mi Home, Tapo, Eufy, Google Home).

---

## 1. Ba kiểu xử lý UX khi chưa có quyền (Kết hợp theo ngữ cảnh)

Không áp dụng một kiểu cứng nhắc cho toàn app mà chọn đúng kiểu theo vị trí thành phần UI:

1. **Kiểu 1 — Ẩn hẳn đi (`Hide`)**
   - **Áp dụng cho:** Tính năng quản trị chỉ dành cho Chủ nhà, nút quản trị quy trình/lịch trình (`WORKFLOW_MANAGE`), hoặc khối điều khiển phụ nằm bên trong một màn hình đang dùng được (như cụm lái tay Teleop `TELEOP` ngay dưới khung Camera).
   - **Lý do:** Giữ màn hình đang xem được gọn gàng, tránh để một khối nút điều khiển lớn bị vô hiệu hóa gây rối mắt hoặc chiếm diện tích khung hình.

2. **Kiểu 2 — Làm mờ + Icon ổ khóa 🔒 + Toast nhẹ (`Dimmed + Lock + Toast`)**
   - **Áp dụng cho:** Các ô *Thao tác nhanh* trên Trang chủ và các nút hành động cụ thể (*Tạo nhiệm vụ*, *Bắt đầu*, *Dừng* trong Nhiệm vụ).
   - **Quy tắc hiển thị:** Tránh dùng dấu cấm đỏ gắt (`🚫`); giảm độ rõ (`opacity ~0.55`), gắn icon ổ khóa `Lock` nhỏ gọn và khi người dùng chạm vào thì hiện thông báo nhẹ qua Toast (`toast.info`): *"Bạn chưa được cấp quyền [Tên chức năng]. Gia chủ có thể bật mục này..."*.
   - **Lý do:** Người dùng vẫn nhận biết được app có tính năng đó để nhờ Chủ nhà cấp quyền khi cần, đồng thời không bị hụt hẫng khi chạm vào nút.

3. **Kiểu 3 — Vào được nhưng hiện màn hình / khối khóa lịch sự (`Locked State / Local Lock`)**
   - **Áp dụng cho:** Các Tab chính trên thanh điều hướng dưới cùng (*Bottom Bar*), màn hình *Trợ lý Robot*, và khung ảnh/video bằng chứng (`MEDIA`).
   - **Quy tắc hiển thị:** Giữ cố định thanh điều hướng dưới cùng để tránh nhảy tab hoặc lệch bố cục. Khi bấm vào tab/màn hình chưa có quyền, hiển thị card khóa gọn gồm: **icon ổ khóa dịu nhẹ + tiêu đề ngắn + gợi ý liên hệ Chủ nhà + nút "Thử lại"** (`HouseAccessNotice`). Đối với ảnh/video bằng chứng (`MEDIA`), chỉ khóa cục bộ ngay khung ảnh để thành viên có quyền `HISTORY` vẫn đọc được tiêu đề và thời gian sự cố.

---

## 2. Bảng ánh xạ 7 quyền chức năng trên HSMIBot Mobile

| Mã quyền (Backend) | Nhóm | Tên thân thiện (VI / EN) | Cách hiển thị trên Mobile khi chưa có quyền |
| --- | --- | --- | --- |
| `LIVE_VIEW` | Giám sát | Xem Trực Tiếp Camera Robot / *Live Camera View* | Tab **Camera**: màn hình khóa gọn (`HouseAccessNotice`); ô *Mở Camera* ở *Thao tác nhanh*: **mờ + 🔒 + Toast**. |
| `HISTORY` | Giám sát | Xem Lịch Sử Tuần Tra & Cảnh Báo / *Mission History & Incident Alerts* | Tab **Nhật ký** & khối *Hoạt động / Cảnh báo gần đây* & *Sự kiện gần đây*: **khối khóa gọn**; ẩn badge số đỏ chưa đọc và banner cảnh báo. |
| `MEDIA` | Giám sát | Xem & Tải Thư Viện Ảnh / Video / *Media Captures & Downloads* | **Khóa cục bộ ngay khung ảnh/video** trong Chi tiết cảnh báo, Chi tiết nhiệm vụ và Sự kiện gần đây. |
| `TELEOP` | Điều khiển | Lái Robot thủ công / *Manual Driving & E-Stop* | **Ẩn hẳn** cụm `CompactTeleopPad` phía dưới khung Camera để giao diện xem trực tiếp rộng rãi, sạch sẽ. |
| `MISSION_RUN` | Điều khiển | Chạy Nhiệm vụ & Gọi Robot / *Run Missions & Direct Go-To* | Các nút *Tạo nhiệm vụ*, *Chạy kịch bản*, *Bắt đầu*, *Dừng* trong **Nhiệm vụ**: **mờ + 🔒 + Toast** khi chạm. |
| `ROBOT_COMMAND` | Điều khiển | Ra lệnh cho Robot / *Voice & Assistant Commands* | Ô *Trợ lý Robot* ở *Thao tác nhanh*: **mờ + 🔒 + Toast**; nếu mở vào màn hình *Trợ lý Robot* trực tiếp hoặc bị thu hồi giữa chừng: **màn hình khóa gọn**. |
| `WORKFLOW_MANAGE` | Quản trị nhẹ | Quản lý Quy trình & Lịch trình / *Workflow & Schedule Management* | **Ẩn hẳn** các nút tạo/sửa/kích hoạt quy trình và lịch trình (thực hiện trên Web). |

---

## 3. Đồng bộ dữ liệu & xử lý thu hồi quyền tức thời

- **Nguồn dữ liệu:** `useHouseReadAccess` gọi `GET /api/houses/{houseId}/member-permissions/me` mỗi 5 giây khi app đang foreground (kèm fallback an toàn sang `/access-policy` nếu Backend trả `404` ở bản cũ, hoặc khóa toàn bộ nếu `403`).
- **Xử lý thu hồi quyền giữa phiên (`403 HOUSE_POLICY_DENIED`):** Khi Chủ nhà vừa tắt quyền trên Web trong lúc thành viên đang mở sẵn màn hình Mobile và thực hiện thao tác (lái Teleop, tạo/chạy/hủy nhiệm vụ, gửi lệnh Trợ lý Robot, tải ảnh), Mobile bắt `HOUSE_POLICY_DENIED`, hiển thị thông báo lịch sự bằng ngôn ngữ khách hàng (`featureAccessMessage`) và gọi `retryAccess()` để đồng bộ khóa UI ngay lập tức.
- **Nguyên tắc ngôn ngữ:** Tuyệt đối không hiển thị mã enum hoặc mã lỗi kỹ thuật (`LIVE_VIEW`, `MISSION_RUN`, `HOUSE_POLICY_DENIED`...) lên UI khách hàng; dùng Toast góc dưới phải theo `specs/RULES.md`.
