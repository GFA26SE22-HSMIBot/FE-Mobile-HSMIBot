import React, { useState } from 'react';
import { 
  StyleSheet, 
  Text, 
  View, 
  ScrollView, 
  TouchableOpacity, 
  Image, 
  SafeAreaView, 
  StatusBar, 
  Alert,
  TextInput,
  KeyboardAvoidingView,
  Platform
} from 'react-native';
import { 
  Home, 
  Video, 
  MapPin, 
  ShieldAlert, 
  Settings, 
  BatteryMedium, 
  Flame, 
  AlertTriangle,
  RotateCcw,
  Volume2,
  Bot,
  LogOut,
  User,
  Users,
  Lock,
  ShieldCheck,
  ChevronRight,
  Globe,
  KeyRound,
  Bell,
  Cpu,
  Sliders,
  Eye,
  Check,
  Smartphone,
  Mail,
  Phone,
  ArrowRight,
  ArrowLeft,
  CheckCircle2,
  AlertCircle,
  EyeOff
} from 'lucide-react-native';

export type UserRole = 'admin' | 'member'; // admin = Homeowner / Gia chủ, member = Family Member / Thành viên
export type MobileTab = 'home' | 'camera' | 'map' | 'incidents' | 'settings';

export default function MobileApp() {
  // Authentication & Screen Flow State
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false);
  const [authScreen, setAuthScreen] = useState<'login' | 'register'>('login');

  // Login Form States
  const [loginEmail, setLoginEmail] = useState<string>('homeowner.khang@hsmibot.io');
  const [loginPassword, setLoginPassword] = useState<string>('HomeOwnerSecure99!');
  const [showLoginPassword, setShowLoginPassword] = useState<boolean>(false);

  // Register Form States
  const [regFullName, setRegFullName] = useState<string>('');
  const [regEmail, setRegEmail] = useState<string>('');
  const [regPhone, setRegPhone] = useState<string>('');
  const [regRobotCode, setRegRobotCode] = useState<string>('HSMI-BOT-9042-X');
  const [regPassword, setRegPassword] = useState<string>('');
  const [regConfirmPassword, setRegConfirmPassword] = useState<string>('');
  const [showRegPassword, setShowRegPassword] = useState<boolean>(false);
  const [agreeTerms, setAgreeTerms] = useState<boolean>(true);

  // App Navigation & User Info State
  const [activeTab, setActiveTab] = useState<MobileTab>('home');
  const [role, setRole] = useState<UserRole>('admin');
  const [userName, setUserName] = useState<string>('Luan H. Bao Khang');
  const [userEmail, setUserEmail] = useState<string>('homeowner.khang@hsmibot.io');

  // Settings interactive state
  const [awayMode, setAwayMode] = useState<boolean>(true);
  const [pushNotifs, setPushNotifs] = useState<boolean>(true);
  const [biometricsEnabled, setBiometricsEnabled] = useState<boolean>(true);
  const [currentLang, setCurrentLang] = useState<'vi' | 'en'>('vi');

  const handleQuickFill = (targetRole: UserRole) => {
    if (targetRole === 'admin') {
      setLoginEmail('homeowner.khang@hsmibot.io');
      setLoginPassword('HomeOwnerSecure99!');
    } else {
      setLoginEmail('member.chau@hsmibot.io');
      setLoginPassword('FamilyMemberPass2026!');
    }
  };

  const handleLogin = () => {
    const cleanEmail = loginEmail.trim().toLowerCase();
    if (!cleanEmail || !loginPassword) {
      Alert.alert('Lỗi đăng nhập', 'Vui lòng nhập đầy đủ Email và Mật khẩu.');
      return;
    }

    const isMember = cleanEmail.includes('member') || cleanEmail.includes('chau');
    if (isMember) {
      setRole('member');
      setUserName('Bảo Châu');
      setUserEmail(cleanEmail);
    } else {
      setRole('admin');
      setUserName('Luan H. Bao Khang');
      setUserEmail(cleanEmail);
    }

    setIsAuthenticated(true);
    setActiveTab('home');
  };

  const handleRegister = () => {
    if (!regFullName.trim() || !regEmail.trim() || !regRobotCode.trim() || !regPassword) {
      Alert.alert('Lỗi đăng ký', 'Vui lòng điền đầy đủ các thông tin bắt buộc.');
      return;
    }
    if (regPassword.length < 8) {
      Alert.alert('Mật khẩu quá ngắn', 'Mật khẩu phải có độ dài tối thiểu 8 ký tự.');
      return;
    }
    if (regPassword !== regConfirmPassword) {
      Alert.alert('Mật khẩu không khớp', 'Mật khẩu xác nhận không trùng khớp với mật khẩu mới.');
      return;
    }
    if (!agreeTerms) {
      Alert.alert('Điều khoản', 'Vui lòng nhấn đồng ý với Điều khoản dịch vụ & Chính sách bảo mật.');
      return;
    }

    const newName = regFullName.trim();
    const newEmail = regEmail.trim().toLowerCase();
    setRole('admin');
    setUserName(newName);
    setUserEmail(newEmail);
    setIsAuthenticated(true);
    setActiveTab('home');
    Alert.alert('Thành công', `Chào mừng ${newName}! Tài khoản Gia Chủ đã được kích hoạt thành công.`);
  };

  const renderContent = () => {
    switch (activeTab) {
      case 'home':
        return (
          <ScrollView contentContainerStyle={styles.scrollContainer} showsVerticalScrollIndicator={false}>
            {/* 1. Header Card (Homeowner & Robot Info) */}
            <View style={styles.heroCard}>
              <View style={styles.heroHeader}>
                <Image 
                  source={{ uri: role === 'admin' 
                    ? 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=120&auto=format&fit=crop&q=80'
                    : 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=120&auto=format&fit=crop&q=80'
                  }} 
                  style={styles.avatar} 
                />
                <View style={styles.userInfo}>
                  <Text style={styles.roleTag}>
                    {role === 'admin' ? 'GIA CHỦ (HOMEOWNER)' : 'THÀNH VIÊN (MEMBER)'}
                  </Text>
                  <Text style={styles.userName}>
                    {userName}
                  </Text>
                </View>
                <View style={styles.statusBadge}>
                  <View style={styles.activeDot} />
                  <Text style={styles.statusText}>Đang tuần tra</Text>
                </View>
              </View>

              {/* Robot Mini Stats */}
              <View style={styles.statsRow}>
                <View style={styles.statBox}>
                  <Text style={styles.statLabel}>PIN ROBOT</Text>
                  <Text style={styles.statValue}>88%</Text>
                </View>
                <View style={styles.statBox}>
                  <Text style={styles.statLabel}>VỊ TRÍ</Text>
                  <Text style={styles.statValue}>Phòng Khách</Text>
                </View>
                <View style={styles.statBox}>
                  <Text style={styles.statLabel}>NHIỆT ĐỘ</Text>
                  <Text style={styles.statValue}>27.4°C</Text>
                </View>
              </View>
            </View>

            {/* 2. Emergency Alert Banner */}
            <TouchableOpacity 
              style={styles.alertBanner}
              onPress={() => setActiveTab('incidents')}
              activeOpacity={0.8}
            >
              <View style={styles.alertIcon}>
                <AlertTriangle size={18} color="#FFFFFF" />
              </View>
              <View style={styles.alertTextWrapper}>
                <Text style={styles.alertTitle}>Chuyển động lạ tại Cửa Ban Công</Text>
                <Text style={styles.alertSub}>10 phút trước • Khu A Tầng 1</Text>
              </View>
              <View style={styles.alertBtn}>
                <Text style={styles.alertBtnText}>Xem</Text>
              </View>
            </TouchableOpacity>

            {/* 3. Quick Actions Grid */}
            <Text style={styles.sectionTitle}>Tác Vụ Nhanh Robot</Text>
            <View style={styles.actionGrid}>
              <TouchableOpacity 
                style={styles.actionCard}
                onPress={() => setActiveTab('camera')}
              >
                <View style={[styles.actionIconBox, { backgroundColor: '#EFF6FF' }]}>
                  <Video size={20} color="#2563EB" />
                </View>
                <Text style={styles.actionCardTitle}>Camera Live</Text>
                <Text style={styles.actionCardSub}>4K Stream AI</Text>
              </TouchableOpacity>

              <TouchableOpacity 
                style={styles.actionCard}
                onPress={() => setActiveTab('map')}
              >
                <View style={[styles.actionIconBox, { backgroundColor: '#ECFDF5' }]}>
                  <MapPin size={20} color="#059669" />
                </View>
                <Text style={styles.actionCardTitle}>Bản Đồ</Text>
                <Text style={styles.actionCardSub}>Nav2 Waypoints</Text>
              </TouchableOpacity>

              <TouchableOpacity 
                style={styles.actionCard}
                onPress={() => Alert.alert('Báo động', 'Đã kích hoạt còi báo động 105dB trên robot!')}
              >
                <View style={[styles.actionIconBox, { backgroundColor: '#FFFBEB' }]}>
                  <Volume2 size={20} color="#D97706" />
                </View>
                <Text style={styles.actionCardTitle}>Hú Còi Báo</Text>
                <Text style={styles.actionCardSub}>Âm lượng 105dB</Text>
              </TouchableOpacity>

              <TouchableOpacity 
                style={styles.actionCard}
                onPress={() => Alert.alert('Về sạc', 'Robot đang quay về Dock sạc tự động.')}
              >
                <View style={[styles.actionIconBox, { backgroundColor: '#FAF5FF' }]}>
                  <RotateCcw size={20} color="#9333EA" />
                </View>
                <Text style={styles.actionCardTitle}>Về Trạm Sạc</Text>
                <Text style={styles.actionCardSub}>Auto-Docking</Text>
              </TouchableOpacity>
            </View>

            {/* 4. Sensor Summary Card */}
            <View style={styles.sensorCard}>
              <View style={styles.sensorHeader}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <Flame size={18} color="#EA580C" />
                  <Text style={styles.sensorTitle}>Cảm Biến Khói & Cháy</Text>
                </View>
                <View style={styles.safeTag}>
                  <Text style={styles.safeTagText}>AN TOÀN</Text>
                </View>
              </View>

              <View style={styles.sensorRow}>
                <View style={styles.sensorItem}>
                  <Text style={styles.sensorItemLabel}>NỒNG ĐỘ KHÓI</Text>
                  <Text style={styles.sensorItemValue}>110 PPM</Text>
                </View>
                <View style={styles.sensorItem}>
                  <Text style={styles.sensorItemLabel}>CẢM BIẾN LỬA</Text>
                  <Text style={[styles.sensorItemValue, { color: '#059669' }]}>Không phát hiện</Text>
                </View>
              </View>
            </View>
          </ScrollView>
        );

      case 'settings':
        return (
          <ScrollView contentContainerStyle={styles.scrollContainer} showsVerticalScrollIndicator={false}>
            {/* 1. User Profile Header & Role Mode Card */}
            <View style={styles.profileCard}>
              <View style={styles.profileHeader}>
                <Image 
                  source={{ uri: role === 'admin' 
                    ? 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=120&auto=format&fit=crop&q=80'
                    : 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=120&auto=format&fit=crop&q=80'
                  }} 
                  style={styles.profileAvatar} 
                />
                <View style={styles.profileInfo}>
                  <View style={styles.nameRow}>
                    <Text style={styles.profileName}>
                      {userName}
                    </Text>
                  </View>
                  <Text style={styles.profileEmail}>
                    {userEmail}
                  </Text>
                  <View style={[styles.rolePill, role === 'admin' ? styles.rolePillAdmin : styles.rolePillMember]}>
                    {role === 'admin' ? (
                      <ShieldCheck size={12} color="#1D4ED8" />
                    ) : (
                      <User size={12} color="#6D28D9" />
                    )}
                    <Text style={[styles.rolePillText, role === 'admin' ? styles.rolePillTextAdmin : styles.rolePillTextMember]}>
                      {role === 'admin' ? 'Gia Chủ (Admin)' : 'Thành Viên (Member)'}
                    </Text>
                  </View>
                </View>
              </View>

              {/* Role Switcher Test Bar inside Settings */}
              <View style={styles.rolePreviewContainer}>
                <Text style={styles.rolePreviewLabel}>CHẾ ĐỘ XEM THỬ NGHIỆM:</Text>
                <View style={styles.rolePreviewToggleGroup}>
                  <TouchableOpacity 
                    style={[styles.rolePreviewBtn, role === 'admin' && styles.rolePreviewBtnActive]}
                    onPress={() => {
                      setRole('admin');
                      setUserName('Luan H. Bao Khang');
                      setUserEmail('homeowner.khang@hsmibot.io');
                    }}
                  >
                    <Text style={[styles.rolePreviewBtnText, role === 'admin' && styles.rolePreviewBtnTextActive]}>Admin</Text>
                  </TouchableOpacity>
                  <TouchableOpacity 
                    style={[styles.rolePreviewBtn, role === 'member' && styles.rolePreviewBtnActive]}
                    onPress={() => {
                      setRole('member');
                      setUserName('Bảo Châu');
                      setUserEmail('member.chau@hsmibot.io');
                    }}
                  >
                    <Text style={[styles.rolePreviewBtnText, role === 'member' && styles.rolePreviewBtnTextActive]}>Member</Text>
                  </TouchableOpacity>
                </View>
              </View>
            </View>

            {/* 2. Admin & System Management Section */}
            <View style={styles.sectionHeaderRow}>
              <Text style={styles.settingsSectionTitle}>QUẢN TRỊ ROBOT & HỆ THỐNG</Text>
              <View style={[styles.permissionTag, role === 'admin' ? styles.permissionTagAdmin : styles.permissionTagMember]}>
                <Text style={[styles.permissionTagText, role === 'admin' ? styles.permissionTagTextAdmin : styles.permissionTagTextMember]}>
                  {role === 'admin' ? 'TOÀN QUYỀN' : 'GIỚI HẠN'}
                </Text>
              </View>
            </View>

            <View style={styles.settingsGroup}>
              {/* Family Members Management */}
              <TouchableOpacity 
                style={styles.settingsItem}
                onPress={() => {
                  if (role === 'admin') {
                    Alert.alert('Thành Viên Gia Đình', 'Hệ thống hiện có 5 thành viên được cấp quyền truy cập. Bạn có quyền thêm mới hoặc xóa thành viên.');
                  } else {
                    Alert.alert('Quyền Bị Giới Hạn', 'Chỉ Gia Chủ (Admin) mới có quyền quản lý thành viên gia đình và phân quyền điều khiển.');
                  }
                }}
              >
                <View style={[styles.settingsIconBox, { backgroundColor: '#F3E8FF' }]}>
                  <Users size={18} color="#9333EA" />
                </View>
                <View style={styles.settingsItemContent}>
                  <Text style={styles.settingsItemTitle}>Quản Lý Thành Viên</Text>
                  <Text style={styles.settingsItemSub}>
                    {role === 'admin' ? '5 thành viên gia đình • Phân quyền' : 'Chỉ dành cho Gia chủ (Admin)'}
                  </Text>
                </View>
                {role === 'admin' ? (
                  <ChevronRight size={18} color="#94A3B8" />
                ) : (
                  <View style={styles.lockedBadge}>
                    <Lock size={12} color="#64748B" />
                    <Text style={styles.lockedBadgeText}>Khóa</Text>
                  </View>
                )}
              </TouchableOpacity>

              {/* Face Recognition Profiles */}
              <TouchableOpacity 
                style={styles.settingsItem}
                onPress={() => {
                  if (role === 'admin') {
                    Alert.alert('Hồ Sơ Khuôn Mặt Face ID', 'Đã lưu 8 khuôn mặt AI (3 Người nhà, 5 Khách quen). Robot tự động phân biệt khi tuần tra.');
                  } else {
                    Alert.alert('Quyền Bị Giới Hạn', 'Chỉ Gia Chủ (Admin) mới có quyền thêm hoặc chỉnh sửa dữ liệu nhận diện khuôn mặt an ninh.');
                  }
                }}
              >
                <View style={[styles.settingsIconBox, { backgroundColor: '#E0F2FE' }]}>
                  <Eye size={18} color="#0284C7" />
                </View>
                <View style={styles.settingsItemContent}>
                  <Text style={styles.settingsItemTitle}>Nhận Diện Khuôn Mặt (Face ID)</Text>
                  <Text style={styles.settingsItemSub}>
                    {role === 'admin' ? '8 hồ sơ khuôn mặt đã đăng ký' : 'Chỉ dành cho Gia chủ (Admin)'}
                  </Text>
                </View>
                {role === 'admin' ? (
                  <ChevronRight size={18} color="#94A3B8" />
                ) : (
                  <View style={styles.lockedBadge}>
                    <Lock size={12} color="#64748B" />
                    <Text style={styles.lockedBadgeText}>Khóa</Text>
                  </View>
                )}
              </TouchableOpacity>

              {/* Away Mode (Chế độ vắng nhà) */}
              <View style={styles.settingsItem}>
                <View style={[styles.settingsIconBox, { backgroundColor: '#FEF2F2' }]}>
                  <ShieldAlert size={18} color="#DC2626" />
                </View>
                <View style={styles.settingsItemContent}>
                  <Text style={styles.settingsItemTitle}>Chế Độ Vắng Nhà (Away Mode)</Text>
                  <Text style={styles.settingsItemSub}>
                    {awayMode ? 'Đang bật: Báo động & còi hú khi có đột nhập' : 'Đang tắt: Giám sát tiêu chuẩn'}
                  </Text>
                </View>
                {role === 'admin' ? (
                  <TouchableOpacity 
                    style={[styles.switchTrack, awayMode ? styles.switchTrackActive : styles.switchTrackInactive]}
                    onPress={() => {
                      const next = !awayMode;
                      setAwayMode(next);
                      Alert.alert('Chế Độ Vắng Nhà', next ? 'Đã kích hoạt Chế độ Vắng Nhà. Robot sẽ tuần tra liên tục và hú còi khi có chuyển động lạ.' : 'Đã tắt Chế độ Vắng Nhà.');
                    }}
                  >
                    <View style={[styles.switchThumb, awayMode ? styles.switchThumbActive : styles.switchThumbInactive]} />
                  </TouchableOpacity>
                ) : (
                  <View style={styles.viewOnlyBadge}>
                    <Text style={styles.viewOnlyText}>Chỉ xem</Text>
                  </View>
                )}
              </View>

              {/* Sensor Safety Thresholds */}
              <TouchableOpacity 
                style={styles.settingsItem}
                onPress={() => {
                  if (role === 'admin') {
                    Alert.alert('Ngưỡng Cảm Biến An Toàn', 'Ngưỡng nhiệt độ báo cháy: >50°C. Ngưỡng nồng độ khói: >150 PPM. Tự động gửi cảnh báo khẩn cấp và gọi điện gia chủ.');
                  } else {
                    Alert.alert('Thông Số Cảm Biến', 'Ngưỡng nhiệt độ an toàn: 50°C | Khói: 150 PPM. (Chế độ xem cho thành viên)');
                  }
                }}
              >
                <View style={[styles.settingsIconBox, { backgroundColor: '#FFF7ED' }]}>
                  <Flame size={18} color="#EA580C" />
                </View>
                <View style={styles.settingsItemContent}>
                  <Text style={styles.settingsItemTitle}>Ngưỡng Cảm Biến Khói & Cháy</Text>
                  <Text style={styles.settingsItemSub}>
                    {role === 'admin' ? 'Cấu hình cảnh báo >50°C & >150 PPM' : 'Ngưỡng: 50°C, 150 PPM (Chỉ xem)'}
                  </Text>
                </View>
                {role === 'admin' ? (
                  <ChevronRight size={18} color="#94A3B8" />
                ) : (
                  <View style={styles.viewOnlyBadge}>
                    <Text style={styles.viewOnlyText}>Chỉ xem</Text>
                  </View>
                )}
              </TouchableOpacity>

              {/* Robot Hardware & Nav2 Patrol Config */}
              <TouchableOpacity 
                style={styles.settingsItem}
                onPress={() => {
                  if (role === 'admin') {
                    Alert.alert('Cấu Hình Robot & Nav2', 'Tốc độ tối đa: 0.8 m/s\nMức pin tự về trạm sạc: 20%\nĐịnh vị LiDAR 360° & Nav2 Waypoints.');
                  } else {
                    Alert.alert('Quyền Bị Giới Hạn', 'Chỉ Gia Chủ (Admin) mới có quyền tinh chỉnh phần cứng và thông số điều hướng của Robot.');
                  }
                }}
              >
                <View style={[styles.settingsIconBox, { backgroundColor: '#F0FDF4' }]}>
                  <Sliders size={18} color="#16A34A" />
                </View>
                <View style={styles.settingsItemContent}>
                  <Text style={styles.settingsItemTitle}>Cấu Hình Tuần Tra & Trạm Sạc</Text>
                  <Text style={styles.settingsItemSub}>
                    {role === 'admin' ? 'Tốc độ 0.8 m/s • Tự sạc khi pin < 20%' : 'Chỉ dành cho Gia chủ (Admin)'}
                  </Text>
                </View>
                {role === 'admin' ? (
                  <ChevronRight size={18} color="#94A3B8" />
                ) : (
                  <View style={styles.lockedBadge}>
                    <Lock size={12} color="#64748B" />
                    <Text style={styles.lockedBadgeText}>Khóa</Text>
                  </View>
                )}
              </TouchableOpacity>
            </View>

            {/* 3. Personal Account & Security Section */}
            <Text style={styles.settingsSectionTitle}>TÀI KHOẢN & BẢO MẬT</Text>
            <View style={styles.settingsGroup}>
              {/* Edit Personal Info */}
              <TouchableOpacity 
                style={styles.settingsItem}
                onPress={() => Alert.alert('Thông Tin Cá Nhân', `Tài khoản: ${role === 'admin' ? 'Luan H. Bao Khang' : 'Bảo Châu'}\nEmail: ${role === 'admin' ? 'homeowner.khang@hsmibot.io' : 'member.chau@hsmibot.io'}\nSĐT: +84 908 889 999`)}
              >
                <View style={[styles.settingsIconBox, { backgroundColor: '#EFF6FF' }]}>
                  <User size={18} color="#2563EB" />
                </View>
                <View style={styles.settingsItemContent}>
                  <Text style={styles.settingsItemTitle}>Thông Tin Cá Nhân</Text>
                  <Text style={styles.settingsItemSub}>Tên hiển thị, số điện thoại, vai trò</Text>
                </View>
                <ChevronRight size={18} color="#94A3B8" />
              </TouchableOpacity>

              {/* Change Password */}
              <TouchableOpacity 
                style={styles.settingsItem}
                onPress={() => Alert.alert('Đổi Mật Khẩu', 'Vui lòng kiểm tra email để nhận mã xác nhận OTP thiết lập mật khẩu mới.')}
              >
                <View style={[styles.settingsIconBox, { backgroundColor: '#FEF3C7' }]}>
                  <KeyRound size={18} color="#D97706" />
                </View>
                <View style={styles.settingsItemContent}>
                  <Text style={styles.settingsItemTitle}>Đổi Mật Khẩu</Text>
                  <Text style={styles.settingsItemSub}>Cập nhật mật khẩu bảo vệ tài khoản</Text>
                </View>
                <ChevronRight size={18} color="#94A3B8" />
              </TouchableOpacity>

              {/* Biometric Face ID Login */}
              <View style={styles.settingsItem}>
                <View style={[styles.settingsIconBox, { backgroundColor: '#F5F3FF' }]}>
                  <Smartphone size={18} color="#7C3AED" />
                </View>
                <View style={styles.settingsItemContent}>
                  <Text style={styles.settingsItemTitle}>Sinh Trắc Học (Face ID / Vân tay)</Text>
                  <Text style={styles.settingsItemSub}>Đăng nhập nhanh an toàn trên điện thoại</Text>
                </View>
                <TouchableOpacity 
                  style={[styles.switchTrack, biometricsEnabled ? styles.switchTrackActive : styles.switchTrackInactive]}
                  onPress={() => setBiometricsEnabled(!biometricsEnabled)}
                >
                  <View style={[styles.switchThumb, biometricsEnabled ? styles.switchThumbActive : styles.switchThumbInactive]} />
                </TouchableOpacity>
              </View>
            </View>

            {/* 4. Application Preferences Section */}
            <Text style={styles.settingsSectionTitle}>HỆ THỐNG & ỨNG DỤNG</Text>
            <View style={styles.settingsGroup}>
              {/* Push Notifications */}
              <View style={styles.settingsItem}>
                <View style={[styles.settingsIconBox, { backgroundColor: '#EFF6FF' }]}>
                  <Bell size={18} color="#2563EB" />
                </View>
                <View style={styles.settingsItemContent}>
                  <Text style={styles.settingsItemTitle}>Thông Báo Đẩy Khẩn Cấp</Text>
                  <Text style={styles.settingsItemSub}>Cảnh báo tức thì khi có sự cố bất thường</Text>
                </View>
                <TouchableOpacity 
                  style={[styles.switchTrack, pushNotifs ? styles.switchTrackActive : styles.switchTrackInactive]}
                  onPress={() => setPushNotifs(!pushNotifs)}
                >
                  <View style={[styles.switchThumb, pushNotifs ? styles.switchThumbActive : styles.switchThumbInactive]} />
                </TouchableOpacity>
              </View>

              {/* Language Selection */}
              <TouchableOpacity 
                style={styles.settingsItem}
                onPress={() => {
                  const nextLang = currentLang === 'vi' ? 'en' : 'vi';
                  setCurrentLang(nextLang);
                  Alert.alert('Ngôn Ngữ', `Đã chuyển ngôn ngữ sang: ${nextLang === 'vi' ? 'Tiếng Việt 🇻🇳' : 'English 🇺🇸'}`);
                }}
              >
                <View style={[styles.settingsIconBox, { backgroundColor: '#ECFDF5' }]}>
                  <Globe size={18} color="#059669" />
                </View>
                <View style={styles.settingsItemContent}>
                  <Text style={styles.settingsItemTitle}>Ngôn Ngữ Hiển Thị</Text>
                  <Text style={styles.settingsItemSub}>
                    {currentLang === 'vi' ? 'Tiếng Việt (VI)' : 'English (EN)'}
                  </Text>
                </View>
                <View style={styles.langPill}>
                  <Text style={styles.langPillText}>
                    {currentLang === 'vi' ? '🇻🇳 VI' : '🇺🇸 EN'}
                  </Text>
                </View>
              </TouchableOpacity>

              {/* Paired Robot */}
              <View style={styles.settingsItem}>
                <View style={[styles.settingsIconBox, { backgroundColor: '#FAF5FF' }]}>
                  <Cpu size={18} color="#9333EA" />
                </View>
                <View style={styles.settingsItemContent}>
                  <Text style={styles.settingsItemTitle}>Robot Ghép Nối</Text>
                  <Text style={styles.settingsItemSub}>HSMI-BOT Alpha Sentry • ROS2 DDS</Text>
                </View>
                <View style={styles.connectedPill}>
                  <Text style={styles.connectedPillText}>ONLINE</Text>
                </View>
              </View>

              {/* App Version Info */}
              <View style={styles.settingsItem}>
                <View style={[styles.settingsIconBox, { backgroundColor: '#F1F5F9' }]}>
                  <Bot size={18} color="#475569" />
                </View>
                <View style={styles.settingsItemContent}>
                  <Text style={styles.settingsItemTitle}>Phiên Bản Ứng Dụng</Text>
                  <Text style={styles.settingsItemSub}>HSMIBot Mobile • FPT SEP490</Text>
                </View>
                <Text style={styles.versionText}>v1.2.4 PRO</Text>
              </View>
            </View>

            {/* 5. LOGOUT BUTTON AT THE BOTTOM */}
            <TouchableOpacity 
              style={styles.logoutBtn}
              activeOpacity={0.8}
              onPress={() => {
                Alert.alert(
                  'Đăng Xuất',
                  'Bạn có chắc chắn muốn đăng xuất khỏi tài khoản HSMIBot?',
                  [
                    { text: 'Hủy', style: 'cancel' },
                    { 
                      text: 'Đăng Xuất', 
                      style: 'destructive',
                      onPress: () => {
                        setIsAuthenticated(false);
                        setAuthScreen('login');
                      }
                    }
                  ]
                );
              }}
            >
              <LogOut size={18} color="#DC2626" />
              <Text style={styles.logoutBtnText}>Đăng Xuất Khỏi Thiết Bị</Text>
            </TouchableOpacity>
          </ScrollView>
        );

      case 'camera':
      case 'map':
      case 'incidents':
        return (
          <View style={styles.placeholderContainer}>
            <View style={styles.placeholderIconBox}>
              {activeTab === 'camera' && <Video size={32} color="#2563EB" />}
              {activeTab === 'map' && <MapPin size={32} color="#059669" />}
              {activeTab === 'incidents' && <ShieldAlert size={32} color="#DC2626" />}
            </View>
            <Text style={styles.placeholderTitle}>
              {activeTab === 'camera' && 'Màn Hình Camera Trực Tiếp'}
              {activeTab === 'map' && 'Màn Hình Bản Đồ & Điều Hướng'}
              {activeTab === 'incidents' && 'Nhật Ký Sự Cố & Cảnh Báo'}
            </Text>
            <View style={styles.devTag}>
              <Text style={styles.devTagText}>🚧 TÍNH NĂNG ĐANG PHÁT TRIỂN</Text>
            </View>
            <Text style={styles.placeholderSub}>
              Màn hình này đang được thiết lập theo cấu trúc chuẩn React Native + Expo. Bạn có thể cung cấp thêm yêu cầu chi tiết cho từng màn hình ở các bước tiếp theo.
            </Text>
          </View>
        );
    }
  };

  const renderLoginScreen = () => (
    <ScrollView contentContainerStyle={styles.authScrollContainer} showsVerticalScrollIndicator={false}>
      {/* Top Branding */}
      <View style={styles.authBrandHeader}>
        <View style={styles.authLogoBox}>
          <Bot size={34} color="#2563EB" />
        </View>
        <Text style={styles.authAppTitle}>HSMIBot</Text>
        <Text style={styles.authAppSubtitle}>HỆ THỐNG ROBOT QUẢN GIA THÔNG MINH</Text>
      </View>

      {/* Login Card */}
      <View style={styles.authCard}>
        <Text style={styles.authCardTitle}>Đăng Nhập</Text>
        <Text style={styles.authCardDesc}>Nhập thông tin tài khoản để truy cập hệ thống điều khiển</Text>

        {/* Quick Fill Demo Box */}
        <View style={styles.quickFillContainer}>
          <Text style={styles.quickFillLabel}>ĐIỀN NHANH TÀI KHOẢN MẪU:</Text>
          <View style={styles.quickFillRow}>
            <TouchableOpacity 
              style={[styles.quickFillBtn, loginEmail.includes('khang') && styles.quickFillBtnActive]}
              onPress={() => handleQuickFill('admin')}
            >
              <ShieldCheck size={14} color={loginEmail.includes('khang') ? '#1D4ED8' : '#64748B'} />
              <Text style={[styles.quickFillBtnText, loginEmail.includes('khang') && styles.quickFillBtnTextActive]}>
                Gia Chủ (Admin)
              </Text>
            </TouchableOpacity>

            <TouchableOpacity 
              style={[styles.quickFillBtn, loginEmail.includes('chau') && styles.quickFillBtnActive]}
              onPress={() => handleQuickFill('member')}
            >
              <User size={14} color={loginEmail.includes('chau') ? '#6D28D9' : '#64748B'} />
              <Text style={[styles.quickFillBtnText, loginEmail.includes('chau') && styles.quickFillBtnTextActiveMember]}>
                Thành Viên (Member)
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Email Input */}
        <View style={styles.inputGroup}>
          <Text style={styles.inputLabel}>EMAIL ĐĂNG NHẬP</Text>
          <View style={styles.inputWrapper}>
            <Mail size={18} color="#64748B" />
            <TextInput 
              style={styles.inputField}
              placeholder="VD: homeowner@hsmibot.io"
              placeholderTextColor="#94A3B8"
              value={loginEmail}
              onChangeText={setLoginEmail}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
            />
          </View>
        </View>

        {/* Password Input */}
        <View style={styles.inputGroup}>
          <View style={styles.inputLabelRow}>
            <Text style={styles.inputLabel}>MẬT KHẨU</Text>
            <TouchableOpacity onPress={() => Alert.alert('Quên Mật Khẩu', 'Vui lòng liên hệ Quản trị viên hoặc gửi email tới support@hsmibot.io để thiết lập lại mật khẩu.')}>
              <Text style={styles.forgotPassText}>Quên mật khẩu?</Text>
            </TouchableOpacity>
          </View>
          <View style={styles.inputWrapper}>
            <Lock size={18} color="#64748B" />
            <TextInput 
              style={styles.inputField}
              placeholder="Nhập mật khẩu..."
              placeholderTextColor="#94A3B8"
              value={loginPassword}
              onChangeText={setLoginPassword}
              secureTextEntry={!showLoginPassword}
              autoCapitalize="none"
            />
            <TouchableOpacity onPress={() => setShowLoginPassword(!showLoginPassword)} style={styles.eyeBtn}>
              {showLoginPassword ? (
                <EyeOff size={18} color="#64748B" />
              ) : (
                <Eye size={18} color="#64748B" />
              )}
            </TouchableOpacity>
          </View>
        </View>

        {/* Submit Login Button */}
        <TouchableOpacity 
          style={styles.authPrimaryBtn}
          onPress={handleLogin}
          activeOpacity={0.85}
        >
          <Text style={styles.authPrimaryBtnText}>Đăng Nhập Ngay</Text>
          <ArrowRight size={18} color="#FFFFFF" />
        </TouchableOpacity>

        {/* Switch to Register */}
        <View style={styles.authFooterRow}>
          <Text style={styles.authFooterText}>Chưa có tài khoản? </Text>
          <TouchableOpacity onPress={() => setAuthScreen('register')}>
            <Text style={styles.authLinkText}>Đăng ký ngay</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Guest Demo Button */}
      <TouchableOpacity 
        style={styles.guestDemoBtn}
        onPress={() => {
          setIsAuthenticated(true);
          setActiveTab('home');
        }}
      >
        <Text style={styles.guestDemoText}>Khám phá nhanh chế độ dùng thử →</Text>
      </TouchableOpacity>
    </ScrollView>
  );

  const renderRegisterScreen = () => (
    <ScrollView contentContainerStyle={styles.authScrollContainer} showsVerticalScrollIndicator={false}>
      {/* Back button */}
      <TouchableOpacity 
        style={styles.regBackBtn}
        onPress={() => setAuthScreen('login')}
      >
        <ArrowLeft size={18} color="#1E293B" />
        <Text style={styles.regBackBtnText}>Quay lại Đăng nhập</Text>
      </TouchableOpacity>

      {/* Register Card */}
      <View style={styles.authCard}>
        <View style={styles.regHeaderBadgeRow}>
          <Text style={styles.authCardTitle}>Đăng Ký Tài Khoản</Text>
          <View style={styles.adminOnlyBadge}>
            <ShieldCheck size={12} color="#1D4ED8" />
            <Text style={styles.adminOnlyBadgeText}>Gia Chủ</Text>
          </View>
        </View>
        <Text style={styles.authCardDesc}>
          Thiết lập tài khoản Gia Chủ & kích hoạt liên kết Robot HSMIBot trong gia đình
        </Text>

        {/* Full Name */}
        <View style={styles.inputGroup}>
          <Text style={styles.inputLabel}>HỌ VÀ TÊN</Text>
          <View style={styles.inputWrapper}>
            <User size={18} color="#64748B" />
            <TextInput 
              style={styles.inputField}
              placeholder="VD: Nguyễn Văn Bảo"
              placeholderTextColor="#94A3B8"
              value={regFullName}
              onChangeText={setRegFullName}
            />
          </View>
        </View>

        {/* Email */}
        <View style={styles.inputGroup}>
          <Text style={styles.inputLabel}>EMAIL LIÊN HỆ</Text>
          <View style={styles.inputWrapper}>
            <Mail size={18} color="#64748B" />
            <TextInput 
              style={styles.inputField}
              placeholder="VD: gia.chu@gmail.com"
              placeholderTextColor="#94A3B8"
              value={regEmail}
              onChangeText={setRegEmail}
              keyboardType="email-address"
              autoCapitalize="none"
            />
          </View>
        </View>

        {/* Phone */}
        <View style={styles.inputGroup}>
          <Text style={styles.inputLabel}>SỐ ĐIỆN THOẠI</Text>
          <View style={styles.inputWrapper}>
            <Phone size={18} color="#64748B" />
            <TextInput 
              style={styles.inputField}
              placeholder="VD: 0908 123 456"
              placeholderTextColor="#94A3B8"
              value={regPhone}
              onChangeText={setRegPhone}
              keyboardType="phone-pad"
            />
          </View>
        </View>

        {/* Robot Pairing Code */}
        <View style={styles.inputGroup}>
          <Text style={styles.inputLabel}>MÃ GHÉP NỐI ROBOT (SERIAL CODE)</Text>
          <View style={styles.inputWrapper}>
            <Cpu size={18} color="#64748B" />
            <TextInput 
              style={styles.inputField}
              placeholder="VD: HSMI-BOT-9042-X"
              placeholderTextColor="#94A3B8"
              value={regRobotCode}
              onChangeText={setRegRobotCode}
              autoCapitalize="characters"
            />
          </View>
        </View>

        {/* Password */}
        <View style={styles.inputGroup}>
          <Text style={styles.inputLabel}>MẬT KHẨU (TỐI THIỂU 8 KÝ TỰ)</Text>
          <View style={styles.inputWrapper}>
            <Lock size={18} color="#64748B" />
            <TextInput 
              style={styles.inputField}
              placeholder="Tối thiểu 8 ký tự..."
              placeholderTextColor="#94A3B8"
              value={regPassword}
              onChangeText={setRegPassword}
              secureTextEntry={!showRegPassword}
              autoCapitalize="none"
            />
            <TouchableOpacity onPress={() => setShowRegPassword(!showRegPassword)} style={styles.eyeBtn}>
              {showRegPassword ? (
                <EyeOff size={18} color="#64748B" />
              ) : (
                <Eye size={18} color="#64748B" />
              )}
            </TouchableOpacity>
          </View>
        </View>

        {/* Confirm Password */}
        <View style={styles.inputGroup}>
          <Text style={styles.inputLabel}>XÁC NHẬN MẬT KHẨU</Text>
          <View style={styles.inputWrapper}>
            <Lock size={18} color="#64748B" />
            <TextInput 
              style={styles.inputField}
              placeholder="Nhập lại mật khẩu..."
              placeholderTextColor="#94A3B8"
              value={regConfirmPassword}
              onChangeText={setRegConfirmPassword}
              secureTextEntry={!showRegPassword}
              autoCapitalize="none"
            />
          </View>
        </View>

        {/* Terms Checkbox */}
        <TouchableOpacity 
          style={styles.termsRow}
          onPress={() => setAgreeTerms(!agreeTerms)}
          activeOpacity={0.8}
        >
          <View style={[styles.checkboxBox, agreeTerms && styles.checkboxBoxActive]}>
            {agreeTerms && <Check size={14} color="#FFFFFF" />}
          </View>
          <Text style={styles.termsText}>
            Tôi đồng ý với <Text style={styles.termsLink}>Điều khoản dịch vụ</Text> & <Text style={styles.termsLink}>Chính sách bảo mật</Text> của HSMIBot.
          </Text>
        </TouchableOpacity>

        {/* Submit Register Button */}
        <TouchableOpacity 
          style={styles.authPrimaryBtn}
          onPress={handleRegister}
          activeOpacity={0.85}
        >
          <Text style={styles.authPrimaryBtnText}>Kích Hoạt Tài Khoản</Text>
          <CheckCircle2 size={18} color="#FFFFFF" />
        </TouchableOpacity>

        {/* Switch back to Login */}
        <View style={styles.authFooterRow}>
          <Text style={styles.authFooterText}>Đã có tài khoản? </Text>
          <TouchableOpacity onPress={() => setAuthScreen('login')}>
            <Text style={styles.authLinkText}>Đăng nhập ngay</Text>
          </TouchableOpacity>
        </View>
      </View>
    </ScrollView>
  );

  // Authentication Gate: Render Login or Register if not logged in
  if (!isAuthenticated) {
    return (
      <SafeAreaView style={styles.container}>
        <StatusBar barStyle="dark-content" backgroundColor="#F8FAFC" />
        <KeyboardAvoidingView 
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={{ flex: 1 }}
        >
          {authScreen === 'login' ? renderLoginScreen() : renderRegisterScreen()}
        </KeyboardAvoidingView>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor="#F8FAFC" />
      
      {/* Top Header Bar without Admin/Member switcher, with Robot Logo */}
      <View style={styles.topRoleBar}>
        <View style={styles.headerTitleGroup}>
          <View style={styles.headerLogoIconBox}>
            <Bot size={20} color="#2563EB" />
          </View>
          <Text style={styles.topLogo}>HSMIBot</Text>
        </View>

        <View style={styles.headerRightBadge}>
          <View style={styles.activeDot} />
          <Text style={styles.headerRightText}>ROS2 Online</Text>
        </View>
      </View>

      {/* Main View Area */}
      <View style={styles.mainView}>
        {renderContent()}
      </View>

      {/* Bottom 5 Navigation Tabs */}
      <View style={styles.bottomNav}>
        <TouchableOpacity 
          style={styles.navItem} 
          onPress={() => setActiveTab('home')}
        >
          <Home size={22} color={activeTab === 'home' ? '#2563EB' : '#94A3B8'} />
          <Text style={[styles.navText, activeTab === 'home' && styles.navTextActive]}>Trang chủ</Text>
        </TouchableOpacity>

        <TouchableOpacity 
          style={styles.navItem} 
          onPress={() => setActiveTab('camera')}
        >
          <Video size={22} color={activeTab === 'camera' ? '#2563EB' : '#94A3B8'} />
          <Text style={[styles.navText, activeTab === 'camera' && styles.navTextActive]}>Camera</Text>
        </TouchableOpacity>

        <TouchableOpacity 
          style={styles.navItem} 
          onPress={() => setActiveTab('map')}
        >
          <MapPin size={22} color={activeTab === 'map' ? '#2563EB' : '#94A3B8'} />
          <Text style={[styles.navText, activeTab === 'map' && styles.navTextActive]}>Bản đồ</Text>
        </TouchableOpacity>

        <TouchableOpacity 
          style={styles.navItem} 
          onPress={() => setActiveTab('incidents')}
        >
          <ShieldAlert size={22} color={activeTab === 'incidents' ? '#2563EB' : '#94A3B8'} />
          <Text style={[styles.navText, activeTab === 'incidents' && styles.navTextActive]}>Nhật ký</Text>
        </TouchableOpacity>

        <TouchableOpacity 
          style={styles.navItem} 
          onPress={() => setActiveTab('settings')}
        >
          <Settings size={22} color={activeTab === 'settings' ? '#2563EB' : '#94A3B8'} />
          <Text style={[styles.navText, activeTab === 'settings' && styles.navTextActive]}>Cài đặt</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  topRoleBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  headerTitleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  headerLogoIconBox: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: '#EFF6FF',
    justifyContent: 'center',
    alignItems: 'center',
  },
  topLogo: {
    fontSize: 16,
    fontWeight: '900',
    color: '#0F172A',
    letterSpacing: -0.3,
  },
  headerRightBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ECFDF5',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#A7F3D0',
    gap: 5,
  },
  headerRightText: {
    fontSize: 10,
    fontFamily: 'monospace',
    fontWeight: '700',
    color: '#065F46',
  },
  mainView: {
    flex: 1,
  },
  scrollContainer: {
    padding: 16,
    paddingBottom: 24,
  },
  heroCard: {
    backgroundColor: '#2563EB',
    borderRadius: 24,
    padding: 16,
    marginBottom: 16,
    shadowColor: '#2563EB',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.25,
    shadowRadius: 10,
    elevation: 4,
  },
  heroHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 14,
  },
  avatar: {
    width: 42,
    height: 42,
    borderRadius: 21,
    borderWidth: 2,
    borderColor: '#FFFFFF',
    marginRight: 10,
  },
  userInfo: {
    flex: 1,
  },
  roleTag: {
    fontSize: 9,
    fontWeight: '800',
    color: '#BFDBFE',
  },
  userName: {
    fontSize: 15,
    fontWeight: '900',
    color: '#FFFFFF',
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    gap: 4,
  },
  activeDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#34D399',
  },
  statusText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  statsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.2)',
  },
  statBox: {
    alignItems: 'center',
  },
  statLabel: {
    fontSize: 9,
    color: '#BFDBFE',
    fontWeight: '700',
  },
  statValue: {
    fontSize: 13,
    fontWeight: '900',
    color: '#FFFFFF',
    marginTop: 2,
  },
  alertBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: 18,
    padding: 12,
    marginBottom: 16,
  },
  alertIcon: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: '#DC2626',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10,
  },
  alertTextWrapper: {
    flex: 1,
  },
  alertTitle: {
    fontSize: 12,
    fontWeight: '800',
    color: '#991B1B',
  },
  alertSub: {
    fontSize: 10,
    color: '#DC2626',
    marginTop: 1,
  },
  alertBtn: {
    backgroundColor: '#DC2626',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  alertBtnText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '800',
  },
  sectionTitle: {
    fontSize: 13,
    fontWeight: '900',
    color: '#0F172A',
    marginBottom: 10,
  },
  actionGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 16,
  },
  actionCard: {
    width: '48%',
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  actionIconBox: {
    width: 36,
    height: 36,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
  },
  actionCardTitle: {
    fontSize: 12,
    fontWeight: '800',
    color: '#0F172A',
  },
  actionCardSub: {
    fontSize: 10,
    color: '#64748B',
    marginTop: 2,
  },
  sensorCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  sensorHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  sensorTitle: {
    fontSize: 12,
    fontWeight: '800',
    color: '#0F172A',
  },
  safeTag: {
    backgroundColor: '#D1FAE5',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 10,
  },
  safeTagText: {
    fontSize: 9,
    fontWeight: '800',
    color: '#065F46',
  },
  sensorRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 10,
  },
  sensorItem: {
    flex: 1,
    backgroundColor: '#F8FAFC',
    padding: 10,
    borderRadius: 12,
  },
  sensorItemLabel: {
    fontSize: 9,
    fontWeight: '700',
    color: '#64748B',
  },
  sensorItemValue: {
    fontSize: 12,
    fontWeight: '900',
    color: '#0F172A',
    marginTop: 2,
  },

  /* -------------------------------------------------------------
     SETTINGS SCREEN STYLES
     ------------------------------------------------------------- */
  profileCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },
  profileHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  profileAvatar: {
    width: 52,
    height: 52,
    borderRadius: 26,
    borderWidth: 2,
    borderColor: '#2563EB',
    marginRight: 12,
  },
  profileInfo: {
    flex: 1,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  profileName: {
    fontSize: 15,
    fontWeight: '900',
    color: '#0F172A',
  },
  profileEmail: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 1,
    fontFamily: 'monospace',
  },
  rolePill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 12,
    gap: 4,
    marginTop: 6,
  },
  rolePillAdmin: {
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
  },
  rolePillMember: {
    backgroundColor: '#F5F3FF',
    borderWidth: 1,
    borderColor: '#DDD6FE',
  },
  rolePillText: {
    fontSize: 10,
    fontWeight: '800',
  },
  rolePillTextAdmin: {
    color: '#1D4ED8',
  },
  rolePillTextMember: {
    color: '#6D28D9',
  },
  rolePreviewContainer: {
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  rolePreviewLabel: {
    fontSize: 9,
    fontWeight: '800',
    color: '#94A3B8',
    letterSpacing: 0.5,
  },
  rolePreviewToggleGroup: {
    flexDirection: 'row',
    backgroundColor: '#F1F5F9',
    borderRadius: 8,
    padding: 2,
  },
  rolePreviewBtn: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 6,
  },
  rolePreviewBtnActive: {
    backgroundColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOpacity: 0.08,
    shadowRadius: 2,
    elevation: 1,
  },
  rolePreviewBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#64748B',
  },
  rolePreviewBtnTextActive: {
    color: '#2563EB',
    fontWeight: '800',
  },

  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
    paddingHorizontal: 4,
  },
  settingsSectionTitle: {
    fontSize: 11,
    fontWeight: '900',
    color: '#64748B',
    letterSpacing: 0.6,
    textTransform: 'uppercase',
    marginBottom: 8,
    paddingHorizontal: 4,
  },
  permissionTag: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  permissionTagAdmin: {
    backgroundColor: '#EFF6FF',
  },
  permissionTagMember: {
    backgroundColor: '#F1F5F9',
  },
  permissionTagText: {
    fontSize: 8,
    fontFamily: 'monospace',
    fontWeight: '900',
  },
  permissionTagTextAdmin: {
    color: '#2563EB',
  },
  permissionTagTextMember: {
    color: '#64748B',
  },

  settingsGroup: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    overflow: 'hidden',
    marginBottom: 16,
  },
  settingsItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  settingsIconBox: {
    width: 36,
    height: 36,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  settingsItemContent: {
    flex: 1,
  },
  settingsItemTitle: {
    fontSize: 12,
    fontWeight: '800',
    color: '#0F172A',
  },
  settingsItemSub: {
    fontSize: 10,
    color: '#64748B',
    marginTop: 2,
  },
  lockedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 8,
    gap: 4,
  },
  lockedBadgeText: {
    fontSize: 9,
    fontWeight: '700',
    color: '#64748B',
  },
  viewOnlyBadge: {
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  viewOnlyText: {
    fontSize: 9,
    fontWeight: '800',
    color: '#B45309',
  },
  switchTrack: {
    width: 44,
    height: 24,
    borderRadius: 12,
    padding: 2,
    justifyContent: 'center',
  },
  switchTrackActive: {
    backgroundColor: '#2563EB',
  },
  switchTrackInactive: {
    backgroundColor: '#CBD5E1',
  },
  switchThumb: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOpacity: 0.15,
    shadowRadius: 2,
    elevation: 2,
  },
  switchThumbActive: {
    alignSelf: 'flex-end',
  },
  switchThumbInactive: {
    alignSelf: 'flex-start',
  },
  langPill: {
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
  },
  langPillText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#065F46',
  },
  connectedPill: {
    backgroundColor: '#F5F3FF',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#DDD6FE',
  },
  connectedPillText: {
    fontSize: 9,
    fontFamily: 'monospace',
    fontWeight: '800',
    color: '#6D28D9',
  },
  versionText: {
    fontSize: 10,
    fontFamily: 'monospace',
    fontWeight: '700',
    color: '#94A3B8',
  },

  /* LOGOUT BUTTON */
  logoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: 18,
    paddingVertical: 14,
    gap: 8,
    marginTop: 4,
    marginBottom: 20,
    shadowColor: '#EF4444',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 1,
  },
  logoutBtnText: {
    color: '#DC2626',
    fontSize: 13,
    fontWeight: '900',
  },

  placeholderContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  placeholderIconBox: {
    width: 64,
    height: 64,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  placeholderTitle: {
    fontSize: 16,
    fontWeight: '900',
    color: '#0F172A',
    marginBottom: 8,
  },
  devTag: {
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
    marginBottom: 12,
  },
  devTagText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#92400E',
  },
  placeholderSub: {
    fontSize: 12,
    color: '#64748B',
    textAlign: 'center',
    lineHeight: 18,
  },
  bottomNav: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
    height: 60,
    alignItems: 'center',
    justifyContent: 'space-around',
  },
  navItem: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  navText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#94A3B8',
    marginTop: 2,
  },
  navTextActive: {
    color: '#2563EB',
    fontWeight: '900',
  },

  /* -------------------------------------------------------------
     AUTH SCREENS STYLES (LOGIN & REGISTER)
     ------------------------------------------------------------- */
  authScrollContainer: {
    padding: 20,
    paddingBottom: 40,
    justifyContent: 'center',
  },
  authBrandHeader: {
    alignItems: 'center',
    marginTop: 20,
    marginBottom: 20,
  },
  authLogoBox: {
    width: 64,
    height: 64,
    borderRadius: 20,
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 10,
    shadowColor: '#2563EB',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 3,
  },
  authAppTitle: {
    fontSize: 24,
    fontWeight: '900',
    color: '#0F172A',
    letterSpacing: -0.5,
  },
  authAppSubtitle: {
    fontSize: 9,
    fontFamily: 'monospace',
    fontWeight: '800',
    color: '#2563EB',
    marginTop: 4,
    letterSpacing: 0.5,
  },
  authCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 20,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 10,
    elevation: 3,
  },
  authCardTitle: {
    fontSize: 18,
    fontWeight: '900',
    color: '#0F172A',
  },
  authCardDesc: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 4,
    marginBottom: 16,
    lineHeight: 18,
  },
  quickFillContainer: {
    backgroundColor: '#F8FAFC',
    borderRadius: 16,
    padding: 12,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  quickFillLabel: {
    fontSize: 9,
    fontFamily: 'monospace',
    fontWeight: '800',
    color: '#94A3B8',
    marginBottom: 8,
  },
  quickFillRow: {
    flexDirection: 'row',
    gap: 8,
  },
  quickFillBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 10,
    paddingVertical: 8,
    paddingHorizontal: 6,
  },
  quickFillBtnActive: {
    borderColor: '#2563EB',
    backgroundColor: '#EFF6FF',
  },
  quickFillBtnText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#475569',
  },
  quickFillBtnTextActive: {
    color: '#1D4ED8',
    fontWeight: '800',
  },
  quickFillBtnTextActiveMember: {
    color: '#6D28D9',
    fontWeight: '800',
  },
  inputGroup: {
    marginBottom: 14,
  },
  inputLabel: {
    fontSize: 10,
    fontWeight: '800',
    color: '#475569',
    marginBottom: 6,
    letterSpacing: 0.3,
  },
  inputLabelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  forgotPassText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#2563EB',
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 14,
    paddingHorizontal: 12,
    height: 48,
  },
  inputField: {
    flex: 1,
    fontSize: 13,
    color: '#0F172A',
    marginLeft: 8,
    paddingVertical: 8,
  },
  eyeBtn: {
    padding: 6,
  },
  authPrimaryBtn: {
    backgroundColor: '#2563EB',
    borderRadius: 16,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 8,
    shadowColor: '#2563EB',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 3,
  },
  authPrimaryBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '900',
  },
  authFooterRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 16,
  },
  authFooterText: {
    fontSize: 12,
    color: '#64748B',
  },
  authLinkText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#2563EB',
  },
  guestDemoBtn: {
    alignSelf: 'center',
    marginTop: 18,
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 12,
    backgroundColor: '#F1F5F9',
  },
  guestDemoText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#475569',
  },

  regBackBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 14,
    paddingVertical: 6,
  },
  regBackBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#1E293B',
  },
  regHeaderBadgeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  adminOnlyBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#EFF6FF',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#BFDBFE',
  },
  adminOnlyBadgeText: {
    fontSize: 9,
    fontFamily: 'monospace',
    fontWeight: '800',
    color: '#1D4ED8',
  },
  termsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 12,
    gap: 8,
  },
  checkboxBox: {
    width: 20,
    height: 20,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: '#94A3B8',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
  },
  checkboxBoxActive: {
    backgroundColor: '#2563EB',
    borderColor: '#2563EB',
  },
  termsText: {
    flex: 1,
    fontSize: 11,
    color: '#64748B',
    lineHeight: 16,
  },
  termsLink: {
    color: '#2563EB',
    fontWeight: '700',
  },
});
