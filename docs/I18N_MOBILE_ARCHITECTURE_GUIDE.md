# 📱 Hướng Dẫn Kiến Trúc & Quy Chuẩn Đa Ngôn Ngữ (i18n) — HSMIBot Mobile

Tài liệu này phân tích hiện trạng hệ thống ngôn ngữ trên ứng dụng di động **HSMIBot Mobile (React Native / Expo SDK 51)**, so sánh với tiêu chuẩn quốc tế cho ứng dụng di động thực tế (Production-Grade), và hướng dẫn chi tiết cách tổ chức, vận hành, mở rộng hệ thống i18n chuẩn doanh nghiệp.

---

## 1. 🔍 Đánh Giá Hiện Trạng vs Chuẩn Thực Tế (Mobile Production Grade)

### ❌ Những Hạn Chế Của Cách Làm Thủ Công Cũ:
1. **Dictionary nguyên khối cứng (Hardcoded Monolithic Dictionary)**:
   - Toàn bộ từ vựng nằm trong một file đơn lẻ `translations.ts` với hàng trăm khóa trộn lẫn giữa Trang chủ, Điều khiển Robot, Cảnh báo cháy, Bản đồ SLAM, Cài đặt và Quản trị thành viên.
   - Khi nhiều lập trình viên cùng làm việc trên các tính năng khác nhau, file này liên tục bị Git Conflict.
2. **Hardcoded Text & Điều kiện rải rác (`lang === 'vi' ? '...' : '...'`)**:
   - Trong `App.tsx` và các component con, hàng loạt chuỗi hiển thị, thông báo `Alert.alert(...)`, tiêu đề, placeholder vẫn bị hardcode tiếng Việt.
   - Việc kiểm tra điều kiện `lang === 'vi'` thủ công không thể mở rộng khi hệ thống cần thêm các ngôn ngữ mới (như Tiếng Nhật `ja`, Tiếng Hàn `ko`, Tiếng Trung `zh`).
3. **Mất trạng thái khi đóng ứng dụng (Lack of Persistence)**:
   - Khi người dùng đổi sang Tiếng Anh, tắt app hoặc reload, ứng dụng bị reset về ngôn ngữ mặc định do không lưu vào bộ nhớ cục bộ bất biến của thiết bị di động (`AsyncStorage`).
4. **Không tự động phát hiện ngôn ngữ thiết bị (System Locale)**:
   - Chưa tích hợp cơ chế đọc ngôn ngữ hệ điều hành thiết bị (`expo-localization` / iOS & Android system locale) trong lần đầu tiên mở ứng dụng.
5. **Không hỗ trợ tham số động & số nhiều (Interpolation & Pluralization)**:
   - Nối chuỗi thủ công (`"Đã phát hiện " + count + " sự cố"`) gây sai ngữ pháp khi chuyển dịch sang các ngôn ngữ có cấu trúc câu khác biệt (Subject-Verb-Object vs Subject-Object-Verb).

---

###  Kiến Trúc Chuẩn Doanh Nghiệp Cho React Native & Expo:
- ✅ **Nền tảng công nghiệp**: Sử dụng bộ đôi chuẩn mực `i18next` + `react-i18next` (hơn 95% dự án React / React Native toàn cầu tin dùng).
- ✅ **Lưu trữ bền vững trên thiết bị**: Tự động lưu và đọc trạng thái ngôn ngữ qua `@react-native-async-storage/async-storage` với key `@hsmibot_mobile_language`.
- ✅ **Tự động nhận diện thiết bị**: Sử dụng `expo-localization` để lấy ngôn ngữ mặc định của máy người dùng ngay lần khởi chạy đầu tiên.
- ✅ **Cấu trúc Module hóa theo Namespace**: Chia nhỏ tệp dịch theo nghiệp vụ (`common.json`, `auth.json`, `home.json`, `settings.json`, `map.json`, `camera.json`, `incidents.json`).
- ✅ **Hook tiện dụng `useAppTranslation()`**: Cho phép bất kỳ Component hoặc Screen nào truy cập hàm dịch `t()`, biến cờ `isVI`, mã `currentLang`, và hàm chuyển đổi `changeLanguage(lang)` mà không cần truyền props qua nhiều tầng.
- ✅ **Tương thích ngược 100% (Backward Compatibility)**: Adapter `mobileTranslations[lang]` được bảo toàn giúp code cũ không bị gián đoạn hay lỗi runtime.

---

## 2. 📁 Cấu Trúc Thư Mục Chuẩn (Directory Structure)

```text
FE-Mobile-HSMIBot/
├── docs/
│   └── I18N_MOBILE_ARCHITECTURE_GUIDE.md   # 📖 Tài liệu kiến trúc này
├── src/
│   ├── locales/                             # 📂 Tài nguyên bản địa hóa theo module
│   │   ├── vi/                              # 🇻🇳 Tiếng Việt (Default Locale)
│   │   │   ├── common.json                  # Nhãn chung, nút bấm, modal, tabs, status
│   │   │   ├── auth.json                    # Đăng nhập, đăng ký, quên mật khẩu, validation
│   │   │   ├── home.json                    # Thống kê robot, tác vụ nhanh, cảm biến an toàn
│   │   │   ├── settings.json                # Cài đặt, tài khoản, đổi mật khẩu, Face ID
│   │   │   ├── map.json                     # Bản đồ LiDAR SLAM, waypoints, vùng cấm
│   │   │   ├── camera.json                  # Camera 4K, PTZ điều khiển, stream AI
│   │   │   ├── incidents.json               # Nhật ký sự cố, cảnh báo khẩn cấp
│   │   │   └── index.ts                     # Bundle tài nguyên Tiếng Việt
│   │   ├── en/                              # 🇺🇸 Tiếng Anh (English)
│   │   │   ├── common.json
│   │   │   ├── auth.json
│   │   │   ├── home.json
│   │   │   ├── settings.json
│   │   │   ├── map.json
│   │   │   ├── camera.json
│   │   │   ├── incidents.json
│   │   │   └── index.ts                     # Bundle tài nguyên Tiếng Anh
│   │   └── index.ts                         # Export tổng hợp các resources
│   │
│   ├── i18n/                                # ⚙️ Module khởi tạo & Custom Hooks
│   │   ├── index.ts                         # Cấu hình i18next, Language Detector & Hook useAppTranslation
│   │   └── translations.ts                  # Adapter tương thích ngược (Legacy Compatibility)
│   │
│   ├── screens/                             # Các màn hình đã tích hợp đa ngôn ngữ
│   │   ├── HomeScreen.tsx
│   │   ├── SettingsScreen.tsx
│   │   ├── LanguageScreen.tsx
│   │   └── ...
│   └── types/
│       └── index.ts
├── App.tsx                                  # Root App tích hợp i18n toàn diện
└── package.json
```

---

## 3. ⚙️ Quy Trình Khởi Động & Vòng Đời Ngôn Ngữ (Language Lifecycle)

```mermaid
flowchart TD
    A["Khởi động HSMIBot Mobile App"] --> B["LanguageDetector khởi chạy"]
    B --> C{"Kiểm tra AsyncStorage (@hsmibot_mobile_language)?"}
    
    C -- "Đã lưu trước đó" --> D["Sử dụng ngôn ngữ đã lưu (vi hoặc en)"]
    C -- "Chưa có (Lần đầu mở app)" --> E["Gọi expo-localization lấy mã thiết bị"]
    
    E --> F{"Hệ điều hành thiết bị là 'vi'?"}
    F -- "Đúng" --> G["Chọn 'vi'"]
    F -- "Sai" --> H["Chọn 'en' (hoặc fallback mặc định 'vi')"]
    
    D --> I["Khởi tạo i18next Instance"]
    G --> I
    H --> I
    
    I --> J["Render UI với ngôn ngữ kích hoạt"]
    
    K["Người dùng chọn đổi ngôn ngữ"] --> L["Gọi changeLanguage(targetLang)"]
    L --> M["Ghi vào AsyncStorage"]
    L --> N["i18next.changeLanguage() cập nhật State"]
    N --> J
```

---

## 4. 🛠️ Hướng Dẫn Sử Dụng Cho Lập Trình Viên

### 4.1. Sử dụng Hook `useAppTranslation` (Khuyên Dùng Cho Mọi Component)

Trong bất kỳ Functional Component nào của React Native:

```tsx
import React from 'react';
import { View, Text, TouchableOpacity } from 'react-native';
import { useAppTranslation } from './src/i18n';

export const DemoComponent = () => {
  const { t, currentLang, isVI, changeLanguage } = useAppTranslation();

  return (
    <View>
      {/* 1. Dịch chuỗi thông thường theo key namespace mặc định */}
      <Text>{t('common.online')}</Text>

      {/* 2. Dịch theo namespace cụ thể */}
      <Text>{t('home.robotBattery')}</Text>
      <Text>{t('auth.loginTitle')}</Text>

      {/* 3. Truyền tham số động (Dynamic Interpolation) */}
      {/* Trong file json: "incidentAlertCount": "Phát hiện {{count}} cảnh báo an ninh" */}
      <Text>{t('home.incidentAlertCount', { count: 3 })}</Text>

      {/* 4. Nút bấm chuyển đổi ngôn ngữ */}
      <TouchableOpacity onPress={() => changeLanguage(isVI ? 'en' : 'vi')}>
        <Text>{isVI ? 'Switch to English' : 'Chuyển sang Tiếng Việt'}</Text>
      </TouchableOpacity>
    </View>
  );
};
```

---

### 4.2. Bản Địa Hóa Thông Báo Hệ Thống (`Alert.alert`)

Thay vì viết:
```tsx
// ❌ Cũ:
Alert.alert('Báo động', 'Đã kích hoạt còi báo động 105dB trên robot!');

// ✅ Chuẩn mới:
Alert.alert(t('home.alertAlarmTitle'), t('home.alertAlarmMsg'));
```

---

### 4.3. Định Dạng Cấu Trúc File Resource JSON

Mỗi file JSON trong `src/locales/{lang}/` cần đặt tên khóa theo camelCase và nhóm logic:

**Ví dụ `src/locales/vi/home.json`:**
```json
{
  "robotBattery": "Pin Robot",
  "robotLocation": "Vị Trí Hiện Tại",
  "ambientTemp": "Nhiệt Độ Môi Trường",
  "livingRoom": "Phòng Khách",
  "quickActionsTitle": "Tác Vụ Nhanh Robot",
  "cameraLive": "Camera Live",
  "cameraSub": "4K Stream AI",
  "mapPatrol": "Bản Đồ",
  "mapSub": "Nav2 Waypoints",
  "sirenAlarm": "Hú Còi Báo",
  "sirenSub": "Âm lượng 105dB",
  "dockReturn": "Về Trạm Sạc",
  "dockSub": "Auto-Docking"
}
```

**Ví dụ `src/locales/en/home.json`:**
```json
{
  "robotBattery": "Robot Battery",
  "robotLocation": "Current Location",
  "ambientTemp": "Ambient Temp",
  "livingRoom": "Living Room",
  "quickActionsTitle": "Quick Robot Actions",
  "cameraLive": "Live Camera",
  "cameraSub": "4K AI Stream",
  "mapPatrol": "Map Patrol",
  "mapSub": "Nav2 Waypoints",
  "sirenAlarm": "Siren Alarm",
  "sirenSub": "105dB Loud Speaker",
  "dockReturn": "Return to Dock",
  "dockSub": "Auto-Docking"
}
```

---

## 5. 🔄 Cơ Chế Tương Thích Ngược (Backward Compatibility)

Để không làm gãy các màn hình hoặc component cũ đang sử dụng:
```tsx
import { mobileTranslations } from '../i18n/translations';
const t = mobileTranslations[lang];
```
Hệ thống duy trì file Adapter `src/i18n/translations.ts` với việc gộp toàn bộ từ khóa từ các file JSON mới. Bất kỳ màn hình cũ nào chưa kịp chuyển sang Hook `useAppTranslation()` vẫn hoạt động ổn định và chính xác 100%.

---

## 6. 🌐 Best Practices Khi Phát Triển Tính Năng Mới

1. **Không Hardcode Text**: Bất kỳ chuỗi văn bản hiển thị cho người dùng (Label, Placeholder, Button, Alert dialog, Error message) đều phải được đưa vào file locale JSON tương ứng.
2. **Cập nhật đồng thời cả hai ngôn ngữ**: Khi thêm một khóa mới vào `vi/*.json`, bắt buộc phải bổ sung khóa tương ứng vào `en/*.json` để tránh hiện tượng rớt về key thô trên giao diện.
3. **Sử dụng Interpolation cho dữ liệu động**: Không cộng chuỗi (VD: `t('count') + ' người'`). Hãy định nghĩa `{{count}} thành viên` và truyền `{ count }`.
4. **Chuẩn bị cho hệ thống dịch TMS**: Các file JSON phân tách theo namespace này hoàn toàn tương thích với các nền tảng dịch thuật chuyên nghiệp như **Crowdin**, **Lokalise**, hoặc dịch tự động qua AI Agent.

---

## 7. ⚠️ Lưu Ý Quan Trọng Trong Môi Trường React Native / Expo

### 7.1. Cấu hình `compatibilityJSON: 'v3'`
Môi trường JavaScript engine trên thiết bị di động (Hermes / JSC) chưa hỗ trợ đầy đủ bộ API `Intl.PluralRules`. Do đó, trong cấu hình `i18n.init(...)`, bắt buộc phải có thuộc tính:
```ts
compatibilityJSON: 'v3'
```
Điều này loại bỏ hoàn toàn cảnh báo:
`ERROR i18next::pluralResolver: Your environment seems not to be Intl API compatible, use an Intl.PluralRules polyfill. Will fallback to the compatibilityJSON v3 format handling.`

### 7.2. Cấu trúc Bundle đa cấp (Dual Resolution)
Để các lập trình viên có thể linh hoạt sử dụng cả cú pháp chấm `t('auth.loginTitle')`, cú pháp namespace `t('auth:loginTitle')`, lẫn cú pháp phẳng `t('loginTitle')`, `src/locales/index.ts` đóng gói toàn bộ các module con vào namespace gốc `translation` và đồng thời export từng namespace độc lập.

### 7.3. Sử dụng `react-native-safe-area-context`
Từ React Native 0.82+ và Expo SDK 52+, component `SafeAreaView` từ package `react-native` gốc đã bị deprecated. Toàn bộ mã nguồn nên import từ:
```tsx
import { SafeAreaView } from 'react-native-safe-area-context';
```
để đảm bảo tương thích hoàn hảo với thanh tai thỏ (Notch) và Dynamic Island trên iOS & Android.

