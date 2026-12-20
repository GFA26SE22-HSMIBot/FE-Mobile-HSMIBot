# HSMIBot Mobile

Ứng dụng React Native và Expo cho gia chủ và thành viên. Điểm vào của ứng dụng là `App.tsx`. Vai trò gắn với nhà đang chọn. Một người có thể là gia chủ ở nhà này và là thành viên ở nhà khác.

## Năm tab trên Android

- Trang chủ hiển thị trạng thái robot và số đo trong nhà. Có thể mở Trợ lý và Cảm biến từ đây.
- Camera cho phép xem trực tiếp và điều khiển khi được cấp quyền. Thả nút lái để ngừng gửi lệnh di chuyển.
- Tuần tra cho phép chọn quy trình đã tạo trên Web, tạo nhiệm vụ rồi bấm bắt đầu riêng. Mobile không tạo hay sửa quy trình.
- Nhật ký hiển thị sự cố và các ảnh được phép xem.
- Cài đặt cho phép chuyển nhà, xem lời mời, thay đổi thông tin cá nhân, liên kết Google và đổi ngôn ngữ. Gia chủ quản lý thành viên.

## Trợ lý Robot

Từ Trang chủ, mở Trợ lý Robot, nhập yêu cầu hoặc dùng micro rồi bấm gửi. Chạm biểu tượng loa ở đầu màn hình để bật hoặc tắt tự động đọc, nghe thử, chỉnh tốc độ và cao độ. Bấm Lưu lựa chọn để ghi nhớ riêng cho tài khoản trên máy. Mỗi câu trả lời có nút Nghe lại hoặc Dừng đọc. Mở lịch sử sẽ không tự phát lại các câu cũ.

Trên Android với giao diện tiếng Việt, chọn Tải gói giọng để dùng Sakura, Yuki, Kaito, HSMIBot và hai giọng tự nhiên. Gói 14,3 MB dùng chung trên máy, được kiểm tra trước khi cài và có thể xóa trong bảng chọn giọng. Tin nhắn được chuyển thành âm thanh ngay trên máy khi dùng gói này. Chức năng trò chuyện và điều khiển robot vẫn cần kết nối đến máy chủ.

Gói sử dụng [Tiny Voca Vi v0.2.4](https://huggingface.co/datmt24/tiny-voca-vi/tree/40703fc2ed3a846139b9d33adad60646433585e0) và ONNX Runtime Android. Các phong cách Anime do HSMIBot điều chỉnh nhịp điệu và cách nhấn giọng từ hai giọng tổng hợp. Xem nguồn và giấy phép tại [thư mục thông tin bản quyền](modules/reply-speech/android/src/main/assets/).

Điện thoại ưu tiên giọng đọc của hệ thống. Trên Android, khi bộ đọc mặc định thiếu giọng phù hợp, ứng dụng thử dùng giọng Google trên máy và giữ nguyên cài đặt chung. Máy có thể cần mạng để tải giọng lần đầu. Nếu màn hình hiện Dừng đọc mà bạn không nghe thấy tiếng, hãy tăng âm lượng Đa phương tiện. Muốn gửi lời nhắn đến loa của robot trong nhà, dùng lệnh “Nói qua loa” và kiểm tra nội dung trước khi xác nhận.

Ứng dụng tự trả lời các câu chào, lời cảm ơn và câu ngoài phạm vi mà ứng dụng nhận biết được. Những câu đó được lưu vào lịch sử trò chuyện và không gửi tới chức năng điều khiển robot.

## Phân quyền và đồng bộ

Gia chủ có thể hủy nhiệm vụ trong nhà. Thành viên cần quyền tạo nhiệm vụ và chỉ hủy được nhiệm vụ của mình. Hộp thoại xác nhận hiển thị tên nhiệm vụ. Khi máy chủ mới tiếp nhận yêu cầu, ứng dụng tiếp tục đợi xác nhận. Hủy nhiệm vụ và thả nút lái là hai thao tác khác nhau.

Ứng dụng nhận tín hiệu thay đổi quyền và cảnh báo qua WebSocket tại `/ws` khi đang hoạt động. Tín hiệu đổi quyền yêu cầu ứng dụng đọc lại `member-permissions/me`. Khi mất sự kiện, ứng dụng vẫn kiểm tra quyền khoảng 5 giây sau mỗi lần đọc. Máy chủ quyết định quyền của từng yêu cầu. Sau hai lần không thể kiểm tra liên tiếp, ứng dụng tạm ẩn nội dung cần quyền. Trạng thái robot được lưu trong bộ nhớ của phiên hiện tại và làm mới khi quay lại ứng dụng. Trạng thái kết nối điện thoại, dịch vụ và robot được hiển thị riêng.

Thông báo cần người dùng cho phép trên Android. Khi app đang mở, ngoài tín hiệu tức thời còn có lượt tải cảnh báo chưa đọc mỗi 6 giây. Tác vụ nền đề xuất khoảng cách tối thiểu 15 phút. Hệ điều hành quyết định lúc chạy. Chưa cấu hình thông báo đẩy từ máy chủ, nên không cam kết thời gian nhận khi app ở nền hoặc đã bị buộc dừng. Mở Nhật ký để xem đầy đủ.

Triển khai phiên bản Backend cùng đợt để có sự kiện `permissions.changed` và hai đường dẫn `POST /api/auth/email/password/request`, `POST /api/auth/email/password/reset`. Đặt lại mật khẩu dùng mã xác nhận qua email, cần cấu hình gửi thư và khóa xác thực của Backend. Tài khoản chỉ liên kết Google đăng nhập bằng Google.

## Môi trường phát triển

Dùng Node.js có hỗ trợ `--experimental-strip-types`, JDK 21 và Android SDK. Chép cấu hình môi trường của nhóm vào `.env` cục bộ, gồm `EXPO_PUBLIC_API_URL`, `EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID` và `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID`. Chỉ dùng giá trị được phép công khai trong gói ứng dụng.

```powershell
npm ci
npm run lint
npm test
```

TypeScript kiểm tra ứng dụng và các thư mục dịch vụ, thành phần trong `src`. Các nguyên mẫu cũ ở `src/screens`, `src/components/navigation` và tệp xuất chung `src/index.ts` nằm ngoài cấu hình sản phẩm. Không dùng chúng để đối chiếu giao diện đang chạy.

## Build Android

Thư mục `android` do Expo sinh và bị Git bỏ qua. Trên bản sao mới chưa có thư mục này, chạy `npx expo prebuild --platform android`. Giữ lại khóa ký và cấu hình Android hiện có khi nâng cấp. Không dùng `--clean` trên thư mục đang làm việc. Với Windows, nếu CMake báo đường dẫn dài, dùng đường dẫn dự án ngắn hoặc cấu hình `buildStagingDirectory rootProject.file("../.expo/cxx")` trong `android.externalNativeBuild.cmake` và `arguments "-DCMAKE_OBJECT_PATH_MAX=245"` trong `android.defaultConfig.externalNativeBuild.cmake` của `android/app/build.gradle`.

```powershell
$env:ANDROID_HOME = "$env:LOCALAPPDATA\Android\Sdk"
$env:NODE_ENV = "production"
Push-Location android
try {
    .\gradlew.bat :app:assembleRelease "-PreactNativeArchitectures=arm64-v8a,x86_64" "-Pandroid.enableMinifyInReleaseBuilds=false" --max-workers=2
} finally {
    Pop-Location
    Remove-Item Env:NODE_ENV
}
```

Giữ tùy chọn tắt rút gọn mã Android cho phiên bản này. Khi bật R8, WorkManager có thể thiếu hàm khởi tạo cơ sở dữ liệu lúc ứng dụng vừa mở. Plugin `plugins/withAndroidBackgroundWork.js` giữ thiết lập này khi Expo tạo lại dự án Android.

Bản trình diễn nằm ở `android/app/build/outputs/apk/release/app-release.apk`. Gói có sẵn mã ứng dụng nên có thể mở khi rút USB và tắt Metro. Cần mạng để đăng nhập và truy cập nhà. Bản cục bộ dùng khóa thử nghiệm của dự án để giữ khả năng cài đè. Cần cấu hình khóa phát hành riêng và đăng ký chứng thư tương ứng với Google trước khi đưa lên cửa hàng. Nếu Android báo khác chữ ký, dừng lại và kiểm tra khóa ký trước khi gỡ ứng dụng.

Khi phát triển, cài lại bản debug bằng `npx expo run:android --device` sau mỗi thay đổi thư viện native. Với thay đổi JavaScript sau đó, chỉ cần `npx expo start --lan --port 8081` và mở bản debug đã cài. Bản APK trình diễn cần build lại khi thay đổi mã.

## Diễn tập

1. Mở APK hai lần khi không có Metro. Đăng nhập và kiểm tra đúng nhà có robot.
2. Mời một tài khoản thử vào đúng nhà và chấp nhận lời mời. Kiểm tra vai trò thành viên và các quyền đã cấp trên Web.
3. Phóng to một ảnh thử, thu hồi riêng quyền ảnh và kiểm tra ảnh đóng nhưng vẫn đọc được sự cố nếu giữ quyền nhật ký.
4. Mở Tạo nhiệm vụ, nhập tên, đổi quy trình và kiểm tra tên quy trình cùng robot trước khi tạo. Có thể đóng biểu mẫu để không phát sinh nhiệm vụ thật.
5. Khi robot đang tắt, dùng lịch sử có sẵn để giới thiệu lộ trình. Chỉ thử di chuyển và dừng trên phần cứng tại nơi có đủ không gian và có người giám sát.
6. Đăng xuất và kiểm tra ô mật khẩu trống.
