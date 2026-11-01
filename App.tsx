import React, { useState, useEffect, useRef } from 'react';
import * as WebBrowser from 'expo-web-browser';
import * as Google from 'expo-auth-session/providers/google';
import { ResponseType } from 'expo-auth-session';
import { 
  StyleSheet, 
  Text, 
  View, 
  ScrollView, 
  TouchableOpacity, 
  Image, 
  StatusBar, 
  Alert, 
  TextInput, 
  KeyboardAvoidingView, 
  Platform, 
  Modal, 
  ActivityIndicator,
  Animated,
  Easing
} from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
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
  EyeOff,
  X,
  Clock,
  RefreshCw,
  Send,
  Sparkles,
  Server
} from 'lucide-react-native';
import { useAppTranslation, SupportedLanguage } from './src/i18n';
import { 
  authApi, 
  accountApi, 
  authStorage, 
  accountToMobileUser,
  initApiBaseUrl, 
  getApiBaseUrl, 
  setApiBaseUrl, 
  resetApiBaseUrl, 
  DEFAULT_API_BASE_URL 
} from './src/services';
import { BackendAccount } from './src/types';
import { AwayModeView, HouseDetail, MemberView, houseApi } from './src/services/houseApi';
import { HouseMembersModal } from './src/components/house/HouseMembersModal';
import { AlertsPanel } from './src/components/alerts/AlertsPanel';
import { MapPanel } from './src/components/map/MapPanel';
import {
  googleAuthConfig,
  googleClientIdFallback,
  hasGoogleAuthConfig,
} from './src/services/googleAuthConfig';

WebBrowser.maybeCompleteAuthSession();

export type UserRole = 'admin' | 'member'; // admin = Homeowner / Gia chủ, member = Family Member / Thành viên
export type MobileTab = 'home' | 'camera' | 'map' | 'incidents' | 'settings';

function MobileApp() {
  // Authentication & Screen Flow State
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false);
  const [isAuthReady, setIsAuthReady] = useState<boolean>(false);
  const [authScreen, setAuthScreen] = useState<'login' | 'register' | 'verify_otp'>('login');
  const [isAuthLoading, setIsAuthLoading] = useState<boolean>(false);

  // Login Form States
  const [loginEmail, setLoginEmail] = useState<string>('');
  const [loginPassword, setLoginPassword] = useState<string>('');
  const [showLoginPassword, setShowLoginPassword] = useState<boolean>(false);
  const [showGoogleModal, setShowGoogleModal] = useState<boolean>(false);
  const [googleIdTokenInput, setGoogleIdTokenInput] = useState<string>('');

  // Register Form States (Cleaned up: No extraneous robot code)
  const [regFullName, setRegFullName] = useState<string>('');
  const [regEmail, setRegEmail] = useState<string>('');
  const [regPhone, setRegPhone] = useState<string>('');
  const [regPassword, setRegPassword] = useState<string>('');
  const [regConfirmPassword, setRegConfirmPassword] = useState<string>('');
  const [showRegPassword, setShowRegPassword] = useState<boolean>(false);
  const [agreeTerms, setAgreeTerms] = useState<boolean>(true);

  // OTP Verification States
  const [otpEmail, setOtpEmail] = useState<string>('');
  const [otpCode, setOtpCode] = useState<string>('');
  const [otpLoading, setOtpLoading] = useState<boolean>(false);
  const [resendCooldown, setResendCooldown] = useState<number>(0);
  const [resendLoading, setResendLoading] = useState<boolean>(false);

  // User Account Data from Backend
  const [userAccount, setUserAccount] = useState<BackendAccount | null>(null);
  const [activeTab, setActiveTab] = useState<MobileTab>('home');
  const [role, setRole] = useState<UserRole>('admin');
  const [userName, setUserName] = useState<string>('HSMIBot User');
  const [userEmail, setUserEmail] = useState<string>('');
  const [userPhone, setUserPhone] = useState<string>('');
  const [userAvatar, setUserAvatar] = useState<string>('https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=120&auto=format&fit=crop&q=80');

  // House context and real membership data
  const [myHouses, setMyHouses] = useState<HouseDetail[]>([]);
  const [selectedHouse, setSelectedHouse] = useState<HouseDetail | null>(null);
  const [houseMembers, setHouseMembers] = useState<MemberView[]>([]);
  const [isHouseLoading, setIsHouseLoading] = useState(false);
  const [showMembersModal, setShowMembersModal] = useState(false);
  const [renameMemberTarget, setRenameMemberTarget] = useState<MemberView | null>(null);
  const [renameMemberName, setRenameMemberName] = useState('');
  const [showInviteMemberModal, setShowInviteMemberModal] = useState(false);
  const [inviteMemberEmail, setInviteMemberEmail] = useState('');

  const [googleRequest, , googlePromptAsync] = Google.useAuthRequest({
    // ID token is what the BE verifies at POST /api/auth/google.
    responseType: ResponseType.IdToken,
    webClientId: googleAuthConfig.webClientId || googleClientIdFallback,
    androidClientId: googleAuthConfig.androidClientId || googleClientIdFallback,
    iosClientId: googleAuthConfig.iosClientId || googleClientIdFallback,
    selectAccount: true,
  });

  // Modals in Settings
  const [showEditProfileModal, setShowEditProfileModal] = useState<boolean>(false);
  const [editFullName, setEditFullName] = useState<string>('');
  const [editPhone, setEditPhone] = useState<string>('');
  const [editAvatarUrl, setEditAvatarUrl] = useState<string>('');
  const [isSavingProfile, setIsSavingProfile] = useState<boolean>(false);

  const [showChangePasswordModal, setShowChangePasswordModal] = useState<boolean>(false);
  const [currentPwd, setCurrentPwd] = useState<string>('');
  const [newPwd, setNewPwd] = useState<string>('');
  const [confirmNewPwd, setConfirmNewPwd] = useState<string>('');
  const [isSavingPassword, setIsSavingPassword] = useState<boolean>(false);

  const [showLinkGoogleModal, setShowLinkGoogleModal] = useState<boolean>(false);
  const [linkGoogleToken, setLinkGoogleToken] = useState<string>('');
  const [linkGooglePassword, setLinkGooglePassword] = useState<string>('');
  const [isLinkingGoogle, setIsLinkingGoogle] = useState<boolean>(false);

  // Settings interactive state
  const [awayMode, setAwayMode] = useState<boolean>(true);
  const [awayModeConfig, setAwayModeConfig] = useState<AwayModeView | null>(null);
  const [isSavingAwayMode, setIsSavingAwayMode] = useState<boolean>(false);
  const [pushNotifs, setPushNotifs] = useState<boolean>(true);
  const [biometricsEnabled, setBiometricsEnabled] = useState<boolean>(true);
  
  // Production i18n Integration
  const { t, currentLang, isVI, changeLanguage, supportedLanguages } = useAppTranslation();
  const [showLangModal, setShowLangModal] = useState<boolean>(false);

  // Backend Server URL Configuration State
  const [showServerModal, setShowServerModal] = useState<boolean>(false);
  const [currentServerUrl, setCurrentServerUrl] = useState<string>(getApiBaseUrl());
  const [inputServerUrl, setInputServerUrl] = useState<string>(getApiBaseUrl());
  const [isTestingServer, setIsTestingServer] = useState<boolean>(false);
  const [serverPingStatus, setServerPingStatus] = useState<{ ok?: boolean; message?: string } | null>(null);

  const applyAccount = (account: BackendAccount) => {
    const profile = accountToMobileUser(account);
    setUserAccount(account);
    setRole(profile.role);
    setUserName(profile.name);
    setUserEmail(profile.email);
    setUserPhone(profile.phone);
    setUserAvatar(profile.avatar);
  };

  const loadHouseContext = async () => {
    setIsHouseLoading(true);
    try {
      const result = await houseApi.listMyHouses(0, 50);
      const houses = result?.items || [];
      setMyHouses(houses);
      const current = selectedHouse ? houses.find((item) => item.house.houseId === selectedHouse.house.houseId) : houses[0];
      setSelectedHouse(current || null);
      if (current) {
        // Quyền UI lấy từ membership của nhà, không lấy từ Account.systemRole.
        setRole(current.membership.role === 'OWNER' ? 'admin' : 'member');
        const members = await houseApi.listHouseMembers(current.house.houseId, 'ACTIVE', 0, 50);
        setHouseMembers(members?.items || []);
        try {
          const awayModeView = await houseApi.getAwayMode(current.house.houseId);
          setAwayModeConfig(awayModeView);
          setAwayMode(Boolean(awayModeView?.configuration?.enabled));
        } catch (awayModeError: any) {
          // Do not block the rest of the app if an older Backend has no away-mode data yet.
          setAwayModeConfig(null);
          console.warn('Failed to load away mode', awayModeError?.message || awayModeError);
        }
      } else {
        setHouseMembers([]);
        setAwayModeConfig(null);
      }
    } catch (error: any) {
      // Account login vẫn dùng được khi account chưa được gán vào House.
      setMyHouses([]);
      setSelectedHouse(null);
      setHouseMembers([]);
      console.warn('Failed to load house context', error?.message || error);
    } finally {
      setIsHouseLoading(false);
    }
  };

  const handleAwayModeToggle = async () => {
    if (!selectedHouse || isSavingAwayMode) return;

    const nextEnabled = !awayMode;
    const previousEnabled = awayMode;
    setAwayMode(nextEnabled);
    setIsSavingAwayMode(true);

    try {
      const currentConfig = awayModeConfig || await houseApi.getAwayMode(selectedHouse.house.houseId);
      const updated = await houseApi.updateAwayMode(
        selectedHouse.house.houseId,
        { ...currentConfig.configuration, enabled: nextEnabled },
      );
      setAwayModeConfig(updated);
      setAwayMode(Boolean(updated?.configuration?.enabled));
      Alert.alert(
        t('settings.awayModeAlertTitle'),
        nextEnabled ? t('settings.awayModeAlertOnMsg') : t('settings.awayModeAlertOffMsg'),
      );
    } catch (error: any) {
      setAwayMode(previousEnabled);
      Alert.alert('Lỗi', error?.message || 'Không thể lưu chế độ vắng nhà lên máy chủ.');
    } finally {
      setIsSavingAwayMode(false);
    }
  };

  // Robot Hero Animation: Floating & Radar Pulse
  const floatAnim = useRef(new Animated.Value(0)).current;
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const pulseOpacity = useRef(new Animated.Value(0.6)).current;

  useEffect(() => {
    const floatLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(floatAnim, {
          toValue: -8,
          duration: 1800,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(floatAnim, {
          toValue: 0,
          duration: 1800,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ])
    );

    const pulseLoop = Animated.loop(
      Animated.parallel([
        Animated.timing(pulseAnim, {
          toValue: 1.4,
          duration: 2200,
          easing: Easing.out(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(pulseOpacity, {
          toValue: 0,
          duration: 2200,
          easing: Easing.out(Easing.ease),
          useNativeDriver: true,
        }),
      ])
    );

    floatLoop.start();
    pulseLoop.start();

    return () => {
      floatLoop.stop();
      pulseLoop.stop();
    };
  }, []);

  // 1. Session check on mount & init Server URL
  useEffect(() => {
    const checkSession = async () => {
      try {
        const activeUrl = await initApiBaseUrl();
        setCurrentServerUrl(activeUrl);
        setInputServerUrl(activeUrl);

        const token = await authStorage.getAccessToken();
        if (token) {
          const acc = await accountApi.getMe();
          applyAccount(acc);
          setIsAuthenticated(true);
          await loadHouseContext();
        }
      } catch {
        // Token hết hạn hoặc không hợp lệ -> xóa sạch
        await authStorage.clearAll();
        setIsAuthenticated(false);
      } finally {
        setIsAuthReady(true);
      }
    };
    checkSession();
  }, []);

  // 2. Cooldown timer for OTP resend
  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = setInterval(() => {
      setResendCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [resendCooldown]);

  // Handle Login via Backend API
  const handleLogin = async () => {
    const cleanEmail = loginEmail.trim().toLowerCase();
    if (!cleanEmail || !loginPassword) {
      Alert.alert(t('auth.loginErrorTitle'), t('auth.loginErrorMsg'));
      return;
    }

    setIsAuthLoading(true);
    try {
      const { account } = await authApi.login({
        email: cleanEmail,
        password: loginPassword,
      });

      applyAccount(account);
      await loadHouseContext();

      setIsAuthenticated(true);
      setActiveTab('home');
    } catch (err: any) {
      const msg = err.message || 'Đăng nhập không thành công.';
      if (msg.includes('chưa xác minh') || msg.includes('EMAIL_NOT_VERIFIED')) {
        Alert.alert(
          'Tài khoản chưa xác minh',
          'Tài khoản chưa kích hoạt mã OTP. Bạn có muốn nhập mã OTP để kích hoạt ngay?',
          [
            { text: 'Hủy', style: 'cancel' },
            {
              text: 'Nhập OTP',
              onPress: () => {
                setOtpEmail(cleanEmail);
                setAuthScreen('verify_otp');
                setResendCooldown(60);
              },
            },
          ]
        );
      } else {
        Alert.alert(t('auth.loginErrorTitle'), msg);
      }
    } finally {
      setIsAuthLoading(false);
    }
  };

  // Handle Google OAuth login and exchange the returned ID token with the BE.
  const handleGoogleLogin = async () => {
    const platformClientId = Platform.select({
      android: googleAuthConfig.androidClientId,
      ios: googleAuthConfig.iosClientId,
      default: googleAuthConfig.webClientId,
    });
    if (!hasGoogleAuthConfig || !platformClientId) {
      Alert.alert(
        'Google Sign-In',
        'App chưa có Google Client ID đúng cho nền tảng này. Hãy thêm EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID hoặc EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID vào file .env rồi khởi động lại Expo.'
      );
      return;
    }
    if (!googleRequest) {
      Alert.alert('Google Sign-In', 'Google Sign-In chưa sẵn sàng. Vui lòng thử lại.');
      return;
    }

    setIsAuthLoading(true);
    try {
      const result = await googlePromptAsync();
      if (result.type !== 'success') {
        if (result.type !== 'cancel' && result.type !== 'dismiss') {
          Alert.alert('Google Login Thất Bại', 'Không thể hoàn tất xác thực Google.');
        }
        return;
      }

      const token = result.params?.id_token;
      if (!token) {
        throw new Error('Google không trả về ID token.');
      }

      const { account } = await authApi.loginWithGoogle(token);
      applyAccount(account);
      await loadHouseContext();

      setIsAuthenticated(true);
      setActiveTab('home');
    } catch (err: any) {
      Alert.alert('Google Login Thất Bại', err.message || 'Không thể đăng nhập bằng Google.');
    } finally {
      setIsAuthLoading(false);
    }
  };

  // Handle Register via Backend API (Cleaned up fields)
  const handleRegister = async () => {
    const cleanFullName = regFullName.trim();
    const cleanEmail = regEmail.trim().toLowerCase();
    const cleanPhone = regPhone.trim();

    if (!cleanFullName || !cleanEmail || !regPassword) {
      Alert.alert(t('auth.registerErrorTitle'), t('auth.registerMissingFields'));
      return;
    }
    if (regPassword.length < 8) {
      Alert.alert(t('auth.registerErrorTitle'), t('auth.passwordTooShort'));
      return;
    }
    if (regPassword !== regConfirmPassword) {
      Alert.alert(t('auth.registerErrorTitle'), t('auth.passwordMismatch'));
      return;
    }
    if (!agreeTerms) {
      Alert.alert(t('auth.registerErrorTitle'), t('auth.termsRequired'));
      return;
    }

    setIsAuthLoading(true);
    try {
      await authApi.register({
        fullName: cleanFullName,
        email: cleanEmail,
        password: regPassword,
        phone: cleanPhone || null,
      });

      // Đăng ký thành công -> Chuyển sang màn hình xác minh OTP
      setOtpEmail(cleanEmail);
      setOtpCode('');
      setResendCooldown(60);
      setAuthScreen('verify_otp');
      Alert.alert(
        'Đăng ký thành công',
        'Mã xác thực OTP (6 chữ số) đã được gửi đến email của bạn. Vui lòng kiểm tra hộp thư để xác minh.'
      );
    } catch (err: any) {
      const msg = err.message || 'Đăng ký không thành công.';
      if (msg.includes('Tài khoản chưa xác minh vẫn được giữ') || msg.includes('Chưa thể gửi email')) {
        setOtpEmail(cleanEmail);
        setOtpCode('');
        setResendCooldown(60);
        setAuthScreen('verify_otp');
        Alert.alert(
          'Đăng ký tài khoản',
          'Tài khoản đã tạo nhưng gửi email ban đầu gặp sự cố. Bạn có thể bấm "Gửi lại mã OTP" sau giây lát.'
        );
      } else {
        Alert.alert(t('auth.registerErrorTitle'), msg);
      }
    } finally {
      setIsAuthLoading(false);
    }
  };

  // Handle Verify OTP
  const handleVerifyOtp = async () => {
    const cleanOtp = otpCode.trim();
    if (cleanOtp.length !== 6) {
      Alert.alert('Xác minh OTP', 'Mã OTP phải gồm đúng 6 chữ số.');
      return;
    }

    setOtpLoading(true);
    try {
      const msg = await authApi.verifyEmail(otpEmail, cleanOtp);
      Alert.alert('Thành công', msg || 'Xác minh tài khoản thành công! Bạn có thể đăng nhập ngay.', [
        {
          text: 'Đăng nhập',
          onPress: () => {
            setLoginEmail(otpEmail);
            setAuthScreen('login');
          },
        },
      ]);
    } catch (err: any) {
      Alert.alert('Xác minh OTP thất bại', err.message || 'Mã OTP không đúng hoặc đã hết hạn.');
    } finally {
      setOtpLoading(false);
    }
  };

  // Handle Resend OTP (60s cooldown)
  const handleResendOtp = async () => {
    if (resendCooldown > 0 || resendLoading || !otpEmail) return;

    setResendLoading(true);
    try {
      const msg = await authApi.requestOtp(otpEmail);
      setResendCooldown(60);
      Alert.alert('Gửi lại mã OTP', msg || 'Đã gửi mã xác thực mới đến email của bạn.');
    } catch (err: any) {
      Alert.alert('Không thể gửi lại mã', err.message || 'Vui lòng thử lại sau.');
    } finally {
      setResendLoading(false);
    }
  };

  // Handle Save Profile
  const handleSaveProfile = async () => {
    if (!editFullName.trim()) {
      Alert.alert('Lỗi', 'Họ và tên không được để trống.');
      return;
    }
    setIsSavingProfile(true);
    try {
      const updated = await accountApi.updateProfile({
        fullName: editFullName.trim(),
        phone: editPhone.trim() || null,
        avatarUrl: editAvatarUrl.trim() || null,
      });
      applyAccount(updated);
      setShowEditProfileModal(false);
      Alert.alert('Thành công', 'Đã cập nhật thông tin cá nhân.');
    } catch (e: any) {
      Alert.alert('Lỗi', e.message || 'Cập nhật thông tin thất bại.');
    } finally {
      setIsSavingProfile(false);
    }
  };

  // Handle Save Password Change
  const handleSavePassword = async () => {
    if (!currentPwd || !newPwd) {
      Alert.alert('Lỗi', 'Vui lòng nhập mật khẩu hiện tại và mật khẩu mới.');
      return;
    }
    if (newPwd.length < 8) {
      Alert.alert('Lỗi', 'Mật khẩu mới phải có tối thiểu 8 ký tự.');
      return;
    }
    if (newPwd !== confirmNewPwd) {
      Alert.alert('Lỗi', 'Xác nhận mật khẩu mới không khớp.');
      return;
    }

    setIsSavingPassword(true);
    try {
      const msg = await accountApi.changePassword({
        currentPassword: currentPwd,
        newPassword: newPwd,
      });
      setShowChangePasswordModal(false);
      setCurrentPwd('');
      setNewPwd('');
      setConfirmNewPwd('');
      Alert.alert('Thành công', msg, [
        {
          text: 'Đăng nhập lại',
          onPress: async () => {
            await authApi.logout();
            setIsAuthenticated(false);
            setAuthScreen('login');
          },
        },
      ]);
    } catch (e: any) {
      Alert.alert('Đổi mật khẩu thất bại', e.message || 'Có lỗi xảy ra.');
    } finally {
      setIsSavingPassword(false);
    }
  };

  // Handle Link Google Account
  const handleSaveLinkGoogle = async () => {
    if (!linkGooglePassword || !linkGoogleToken.trim()) {
      Alert.alert('Lỗi', 'Vui lòng nhập mật khẩu hiện tại và Google ID Token.');
      return;
    }

    setIsLinkingGoogle(true);
    try {
      const msg = await accountApi.linkGoogle({
        currentPassword: linkGooglePassword,
        idToken: linkGoogleToken.trim(),
      });
      setShowLinkGoogleModal(false);
      setLinkGoogleToken('');
      setLinkGooglePassword('');
      Alert.alert('Thành công', msg);
    } catch (e: any) {
      Alert.alert('Liên kết thất bại', e.message || 'Không thể liên kết Google.');
    } finally {
      setIsLinkingGoogle(false);
    }
  };

  const openMembers = async () => {
    setShowMembersModal(true);
    if (!selectedHouse) await loadHouseContext();
  };

  const handleRenameMember = async () => {
    if (!selectedHouse || !renameMemberTarget || !renameMemberName.trim()) return;
    try {
      await houseApi.renameHouseMember(selectedHouse.house.houseId, renameMemberTarget.houseMemberId, renameMemberName);
      setRenameMemberTarget(null);
      setRenameMemberName('');
      await loadHouseContext();
      Alert.alert('Thành công', 'Đã cập nhật tên thành viên.');
    } catch (error: any) {
      Alert.alert('Không thể cập nhật', error?.message || 'Đổi tên thành viên thất bại.');
    }
  };

  const handleRemoveMember = (member: MemberView) => {
    if (!selectedHouse) return;
    Alert.alert('Xóa thành viên', `Bạn có chắc muốn xóa ${member.displayName} khỏi nhà?`, [
      { text: 'Hủy', style: 'cancel' },
      {
        text: 'Xóa', style: 'destructive', onPress: async () => {
          try {
            await houseApi.removeHouseMember(selectedHouse.house.houseId, member.houseMemberId);
            await loadHouseContext();
          } catch (error: any) {
            Alert.alert('Không thể xóa', error?.message || 'Xóa thành viên thất bại.');
          }
        },
      },
    ]);
  };

  const handleLeaveHouse = () => {
    if (!selectedHouse) return;
    Alert.alert('Rời nhà', 'Bạn có chắc muốn rời khỏi nhà này?', [
      { text: 'Hủy', style: 'cancel' },
      {
        text: 'Rời nhà', style: 'destructive', onPress: async () => {
          try {
            await houseApi.leaveHouse(selectedHouse.house.houseId);
            await loadHouseContext();
            setShowMembersModal(false);
          } catch (error: any) {
            Alert.alert('Không thể rời nhà', error?.message || 'Thao tác thất bại.');
          }
        },
      },
    ]);
  };

  const handleInviteMember = async () => {
    if (!selectedHouse || !inviteMemberEmail.trim()) return;
    try {
      await houseApi.inviteMember(selectedHouse.house.houseId, { email: inviteMemberEmail });
      setInviteMemberEmail('');
      setShowInviteMemberModal(false);
      Alert.alert('Đã gửi lời mời', 'Lời mời tham gia nhà đã được gửi qua email.');
    } catch (error: any) {
      Alert.alert('Không thể gửi lời mời', error?.message || 'Gửi lời mời thất bại.');
    }
  };

  // Handle Logout
  const handleLogout = () => {
    Alert.alert(
      t('settings.logoutConfirmTitle'),
      t('settings.logoutConfirmMsg'),
      [
        { text: t('common.buttons.cancel'), style: 'cancel' },
        {
          text: t('settings.logoutBtn'),
          style: 'destructive',
          onPress: async () => {
            try {
              await authApi.logout();
            } catch {
              // ignore
            }
            setIsAuthenticated(false);
            setAuthScreen('login');
          },
        },
      ]
    );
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
                    {role === 'admin' ? t('common.roles.admin') : t('common.roles.member')}
                  </Text>
                  <Text style={styles.userName}>
                    {userName}
                  </Text>
                </View>
                <View style={styles.statusBadge}>
                  <View style={styles.activeDot} />
                  <Text style={styles.statusText}>{t('home.patrollingStatus')}</Text>
                </View>
              </View>

              {/* Robot Mini Stats */}
              <View style={styles.statsRow}>
                <View style={styles.statBox}>
                  <Text style={styles.statLabel}>{t('home.robotBattery')}</Text>
                  <Text style={styles.statValue}>88%</Text>
                </View>
                <View style={styles.statBox}>
                  <Text style={styles.statLabel}>{t('home.currentLocation')}</Text>
                  <Text style={styles.statValue}>{t('home.livingRoom')}</Text>
                </View>
                <View style={styles.statBox}>
                  <Text style={styles.statLabel}>{t('home.ambientTemp')}</Text>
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
                <Text style={styles.alertTitle}>{t('home.emergencyTitle')}</Text>
                <Text style={styles.alertSub}>{t('home.emergencySub')}</Text>
              </View>
              <View style={styles.alertBtn}>
                <Text style={styles.alertBtnText}>{t('home.emergencyView')}</Text>
              </View>
            </TouchableOpacity>

            {/* 3. Quick Actions Grid */}
            <Text style={styles.sectionTitle}>{t('home.quickActions')}</Text>
            <View style={styles.actionGrid}>
              <TouchableOpacity 
                style={styles.actionCard}
                onPress={() => setActiveTab('camera')}
              >
                <View style={[styles.actionIconBox, { backgroundColor: '#EFF6FF' }]}>
                  <Video size={20} color="#2563EB" />
                </View>
                <Text style={styles.actionCardTitle}>{t('home.cameraLive')}</Text>
                <Text style={styles.actionCardSub}>{t('home.cameraSub')}</Text>
              </TouchableOpacity>

              <TouchableOpacity 
                style={styles.actionCard}
                onPress={() => setActiveTab('map')}
              >
                <View style={[styles.actionIconBox, { backgroundColor: '#ECFDF5' }]}>
                  <MapPin size={20} color="#059669" />
                </View>
                <Text style={styles.actionCardTitle}>{t('home.mapPatrol')}</Text>
                <Text style={styles.actionCardSub}>{t('home.mapSub')}</Text>
              </TouchableOpacity>

              <TouchableOpacity 
                style={styles.actionCard}
                onPress={() => Alert.alert(t('home.alarmAlertTitle'), t('home.alarmAlertMsg'))}
              >
                <View style={[styles.actionIconBox, { backgroundColor: '#FFFBEB' }]}>
                  <Volume2 size={20} color="#D97706" />
                </View>
                <Text style={styles.actionCardTitle}>{t('home.sirenAlarm')}</Text>
                <Text style={styles.actionCardSub}>{t('home.sirenSub')}</Text>
              </TouchableOpacity>

              <TouchableOpacity 
                style={styles.actionCard}
                onPress={() => Alert.alert(t('home.dockAlertTitle'), t('home.dockAlertMsg'))}
              >
                <View style={[styles.actionIconBox, { backgroundColor: '#FAF5FF' }]}>
                  <RotateCcw size={20} color="#9333EA" />
                </View>
                <Text style={styles.actionCardTitle}>{t('home.dockReturn')}</Text>
                <Text style={styles.actionCardSub}>{t('home.dockSub')}</Text>
              </TouchableOpacity>
            </View>

            {/* 4. Sensor Summary Card */}
            <View style={styles.sensorCard}>
              <View style={styles.sensorHeader}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <Flame size={18} color="#EA580C" />
                  <Text style={styles.sensorTitle}>{t('home.fireSmokeSensors')}</Text>
                </View>
                <View style={styles.safeTag}>
                  <Text style={styles.safeTagText}>{t('home.safe')}</Text>
                </View>
              </View>

              <View style={styles.sensorRow}>
                <View style={styles.sensorItem}>
                  <Text style={styles.sensorItemLabel}>{t('home.smokeLevel')}</Text>
                  <Text style={styles.sensorItemValue}>110 PPM</Text>
                </View>
                <View style={styles.sensorItem}>
                  <Text style={styles.sensorItemLabel}>{t('home.flameSensor')}</Text>
                  <Text style={[styles.sensorItemValue, { color: '#059669' }]}>{t('home.noFlameDetected')}</Text>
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
                  source={{ uri: userAvatar }}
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
                      {role === 'admin' ? t('common.roles.adminShort') : t('common.roles.memberShort')}
                    </Text>
                  </View>
                </View>
              </View>

              {/* Real Account Status Info */}
              <View style={styles.accountStatusRow}>
                <View style={styles.statusIndicatorBadge}>
                  <View style={styles.activeDot} />
                  <Text style={styles.statusIndicatorText}>
                    {userAccount?.status === 'ACTIVE' ? 'Đã kích hoạt (Active)' : 'Đang hoạt động'}
                  </Text>
                </View>
                {userPhone ? (
                  <Text style={styles.accountPhoneText}>📱 {userPhone}</Text>
                ) : null}
              </View>

              <View style={styles.memberInfoGrid}>
                <View style={styles.memberInfoItem}>
                  <Text style={styles.memberInfoLabel}>ACCOUNT ID</Text>
                  <Text style={styles.memberInfoValue}>{userAccount?.accountId ?? '—'}</Text>
                </View>
                <View style={styles.memberInfoItem}>
                  <Text style={styles.memberInfoLabel}>{isVI ? 'EMAIL XÁC MINH' : 'EMAIL VERIFIED'}</Text>
                  <Text style={styles.memberInfoValue}>{userAccount?.emailVerified ? (isVI ? 'Đã xác minh' : 'Verified') : (isVI ? 'Chưa xác minh' : 'Pending')}</Text>
                </View>
                <View style={styles.memberInfoItem}>
                  <Text style={styles.memberInfoLabel}>{isVI ? 'THÀNH VIÊN TỪ' : 'MEMBER SINCE'}</Text>
                  <Text style={styles.memberInfoValue}>{userAccount?.createdAt ? new Date(userAccount.createdAt).toLocaleDateString(isVI ? 'vi-VN' : 'en-US') : '—'}</Text>
                </View>
                <View style={styles.memberInfoItem}>
                  <Text style={styles.memberInfoLabel}>{isVI ? 'TRẠNG THÁI' : 'STATUS'}</Text>
                  <Text style={styles.memberInfoValue}>{userAccount?.status || '—'}</Text>
                </View>
              </View>
            </View>

            {/* 2. Admin & System Management Section */}
            <View style={styles.sectionHeaderRow}>
              <Text style={styles.settingsSectionTitle}>{t('settings.adminSectionTitle')}</Text>
              <View style={[styles.permissionTag, role === 'admin' ? styles.permissionTagAdmin : styles.permissionTagMember]}>
                <Text style={[styles.permissionTagText, role === 'admin' ? styles.permissionTagTextAdmin : styles.permissionTagTextMember]}>
                  {role === 'admin' ? t('settings.fullPermission') : t('settings.limitedPermission')}
                </Text>
              </View>
            </View>

            <View style={styles.settingsGroup}>
              {/* Family Members Management */}
              <TouchableOpacity 
                style={styles.settingsItem}
                onPress={openMembers}
              >
                <View style={[styles.settingsIconBox, { backgroundColor: '#F3E8FF' }]}>
                  <Users size={18} color="#9333EA" />
                </View>
                <View style={styles.settingsItemContent}>
                  <Text style={styles.settingsItemTitle}>{t('settings.membersTitle')}</Text>
                  <Text style={styles.settingsItemSub}>
                    {selectedHouse ? `${selectedHouse.house.houseName} · ${houseMembers.length} thành viên` : 'Chưa có nhà được liên kết'}
                  </Text>
                </View>
                <ChevronRight size={18} color="#94A3B8" />
              </TouchableOpacity>

              {/* Face Recognition Profiles */}
              <TouchableOpacity 
                style={styles.settingsItem}
                onPress={() => {
                  if (role === 'admin') {
                    Alert.alert(t('settings.faceIdAlertAdminTitle'), t('settings.faceIdAlertAdminMsg'));
                  } else {
                    Alert.alert(t('settings.faceIdAlertLimitedTitle'), t('settings.faceIdAlertLimitedMsg'));
                  }
                }}
              >
                <View style={[styles.settingsIconBox, { backgroundColor: '#E0F2FE' }]}>
                  <Eye size={18} color="#0284C7" />
                </View>
                <View style={styles.settingsItemContent}>
                  <Text style={styles.settingsItemTitle}>{t('settings.faceIdTitle')}</Text>
                  <Text style={styles.settingsItemSub}>
                    {role === 'admin' ? t('settings.faceIdSubAdmin') : t('settings.faceIdSubLimited')}
                  </Text>
                </View>
                {role === 'admin' ? (
                  <ChevronRight size={18} color="#94A3B8" />
                ) : (
                  <View style={styles.lockedBadge}>
                    <Lock size={12} color="#64748B" />
                    <Text style={styles.lockedBadgeText}>{t('settings.locked')}</Text>
                  </View>
                )}
              </TouchableOpacity>

              {/* Away Mode (Chế độ vắng nhà) */}
              <View style={styles.settingsItem}>
                <View style={[styles.settingsIconBox, { backgroundColor: '#FEF2F2' }]}>
                  <ShieldAlert size={18} color="#DC2626" />
                </View>
                <View style={styles.settingsItemContent}>
                  <Text style={styles.settingsItemTitle}>{t('settings.awayModeTitle')}</Text>
                  <Text style={styles.settingsItemSub}>
                    {awayMode ? t('settings.awayModeSubOn') : t('settings.awayModeSubOff')}
                  </Text>
                </View>
                {role === 'admin' ? (
                  <TouchableOpacity 
                    style={[styles.switchTrack, awayMode ? styles.switchTrackActive : styles.switchTrackInactive]}
                    onPress={handleAwayModeToggle}
                    disabled={isSavingAwayMode || !selectedHouse}
                  >
                    {isSavingAwayMode ? (
                      <ActivityIndicator size="small" color="#FFFFFF" />
                    ) : (
                      <View style={[styles.switchThumb, awayMode ? styles.switchThumbActive : styles.switchThumbInactive]} />
                    )}
                  </TouchableOpacity>
                ) : (
                  <View style={styles.viewOnlyBadge}>
                    <Text style={styles.viewOnlyText}>{t('settings.viewOnly')}</Text>
                  </View>
                )}
              </View>

              {/* Sensor Safety Thresholds */}
              <TouchableOpacity 
                style={styles.settingsItem}
                onPress={() => {
                  if (role === 'admin') {
                    Alert.alert(t('settings.fireThresholdsAlertTitle'), t('settings.fireThresholdsAlertAdminMsg'));
                  } else {
                    Alert.alert(t('settings.fireThresholdsAlertTitle'), t('settings.fireThresholdsAlertLimitedMsg'));
                  }
                }}
              >
                <View style={[styles.settingsIconBox, { backgroundColor: '#FFF7ED' }]}>
                  <Flame size={18} color="#EA580C" />
                </View>
                <View style={styles.settingsItemContent}>
                  <Text style={styles.settingsItemTitle}>{t('settings.fireThresholdsTitle')}</Text>
                  <Text style={styles.settingsItemSub}>
                    {role === 'admin' ? t('settings.fireThresholdsSubAdmin') : t('settings.fireThresholdsSubLimited')}
                  </Text>
                </View>
                {role === 'admin' ? (
                  <ChevronRight size={18} color="#94A3B8" />
                ) : (
                  <View style={styles.viewOnlyBadge}>
                    <Text style={styles.viewOnlyText}>{t('settings.viewOnly')}</Text>
                  </View>
                )}
              </TouchableOpacity>

              {/* Robot Hardware & Nav2 Patrol Config */}
              <TouchableOpacity 
                style={styles.settingsItem}
                onPress={() => {
                  if (role === 'admin') {
                    Alert.alert(t('settings.hardwareNav2AlertAdminTitle'), t('settings.hardwareNav2AlertAdminMsg'));
                  } else {
                    Alert.alert(t('settings.hardwareNav2AlertLimitedTitle'), t('settings.hardwareNav2AlertLimitedMsg'));
                  }
                }}
              >
                <View style={[styles.settingsIconBox, { backgroundColor: '#F0FDF4' }]}>
                  <Sliders size={18} color="#16A34A" />
                </View>
                <View style={styles.settingsItemContent}>
                  <Text style={styles.settingsItemTitle}>{t('settings.hardwareNav2Title')}</Text>
                  <Text style={styles.settingsItemSub}>
                    {role === 'admin' ? t('settings.hardwareNav2SubAdmin') : t('settings.hardwareNav2SubLimited')}
                  </Text>
                </View>
                {role === 'admin' ? (
                  <ChevronRight size={18} color="#94A3B8" />
                ) : (
                  <View style={styles.lockedBadge}>
                    <Lock size={12} color="#64748B" />
                    <Text style={styles.lockedBadgeText}>{t('settings.locked')}</Text>
                  </View>
                )}
              </TouchableOpacity>
            </View>

            {/* 3. Personal Account & Security Section */}
            <Text style={styles.settingsSectionTitle}>{t('settings.personalSectionTitle')}</Text>
            <View style={styles.settingsGroup}>
              {/* Edit Personal Info */}
              <TouchableOpacity 
                style={styles.settingsItem}
                onPress={() => {
                  setEditFullName(userName);
                  setEditPhone(userPhone);
                  setEditAvatarUrl(userAvatar);
                  setShowEditProfileModal(true);
                }}
              >
                <View style={[styles.settingsIconBox, { backgroundColor: '#EFF6FF' }]}>
                  <User size={18} color="#2563EB" />
                </View>
                <View style={styles.settingsItemContent}>
                  <Text style={styles.settingsItemTitle}>{t('settings.personalInfoTitle')}</Text>
                  <Text style={styles.settingsItemSub}>{userEmail || t('settings.personalInfoSub')}</Text>
                </View>
                <ChevronRight size={18} color="#94A3B8" />
              </TouchableOpacity>

              {/* Change Password */}
              <TouchableOpacity 
                style={styles.settingsItem}
                onPress={() => {
                  setCurrentPwd('');
                  setNewPwd('');
                  setConfirmNewPwd('');
                  setShowChangePasswordModal(true);
                }}
              >
                <View style={[styles.settingsIconBox, { backgroundColor: '#FEF3C7' }]}>
                  <KeyRound size={18} color="#D97706" />
                </View>
                <View style={styles.settingsItemContent}>
                  <Text style={styles.settingsItemTitle}>{t('settings.changePasswordTitle')}</Text>
                  <Text style={styles.settingsItemSub}>{t('settings.changePasswordSub')}</Text>
                </View>
                <ChevronRight size={18} color="#94A3B8" />
              </TouchableOpacity>

              {/* Link Google Account */}
              <TouchableOpacity 
                style={styles.settingsItem}
                onPress={() => {
                  setLinkGooglePassword('');
                  setLinkGoogleToken('');
                  setShowLinkGoogleModal(true);
                }}
              >
                <View style={[styles.settingsIconBox, { backgroundColor: '#EEF2FF' }]}>
                  <Sparkles size={18} color="#4F46E5" />
                </View>
                <View style={styles.settingsItemContent}>
                  <Text style={styles.settingsItemTitle}>Liên kết Google</Text>
                  <Text style={styles.settingsItemSub}>Liên kết tài khoản Google để đăng nhập nhanh</Text>
                </View>
                <ChevronRight size={18} color="#94A3B8" />
              </TouchableOpacity>

              {/* Biometric Face ID Login */}
              <View style={styles.settingsItem}>
                <View style={[styles.settingsIconBox, { backgroundColor: '#F5F3FF' }]}>
                  <Smartphone size={18} color="#7C3AED" />
                </View>
                <View style={styles.settingsItemContent}>
                  <Text style={styles.settingsItemTitle}>{t('settings.biometricsTitle')}</Text>
                  <Text style={styles.settingsItemSub}>{t('settings.biometricsSub')}</Text>
                </View>
                <TouchableOpacity 
                  style={[styles.switchTrack, biometricsEnabled ? styles.switchTrackActive : styles.switchTrackInactive]}
                  onPress={() => {
                    const next = !biometricsEnabled;
                    setBiometricsEnabled(next);
                    Alert.alert(t('settings.biometricsAlertTitle'), next ? t('settings.biometricsAlertOnMsg') : t('settings.biometricsAlertOffMsg'));
                  }}
                >
                  <View style={[styles.switchThumb, biometricsEnabled ? styles.switchThumbActive : styles.switchThumbInactive]} />
                </TouchableOpacity>
              </View>
            </View>

            {/* 4. Application Preferences Section */}
            <Text style={styles.settingsSectionTitle}>{t('settings.appPreferencesSectionTitle')}</Text>
            <View style={styles.settingsGroup}>
              {/* Push Notifications */}
              <View style={styles.settingsItem}>
                <View style={[styles.settingsIconBox, { backgroundColor: '#EFF6FF' }]}>
                  <Bell size={18} color="#2563EB" />
                </View>
                <View style={styles.settingsItemContent}>
                  <Text style={styles.settingsItemTitle}>{t('settings.notificationsTitle')}</Text>
                  <Text style={styles.settingsItemSub}>{t('settings.notificationsSub')}</Text>
                </View>
                <TouchableOpacity 
                  style={[styles.switchTrack, pushNotifs ? styles.switchTrackActive : styles.switchTrackInactive]}
                  onPress={() => {
                    const next = !pushNotifs;
                    setPushNotifs(next);
                    Alert.alert(t('settings.notificationsAlertTitle'), next ? t('settings.notificationsAlertOnMsg') : t('settings.notificationsAlertOffMsg'));
                  }}
                >
                  <View style={[styles.switchThumb, pushNotifs ? styles.switchThumbActive : styles.switchThumbInactive]} />
                </TouchableOpacity>
              </View>

              {/* Language Selection */}
              <TouchableOpacity 
                style={styles.settingsItem}
                onPress={() => setShowLangModal(true)}
              >
                <View style={[styles.settingsIconBox, { backgroundColor: '#ECFDF5' }]}>
                  <Globe size={18} color="#059669" />
                </View>
                <View style={styles.settingsItemContent}>
                  <Text style={styles.settingsItemTitle}>{t('settings.languageTitle')}</Text>
                  <Text style={styles.settingsItemSub}>
                    {isVI ? 'Tiếng Việt (VI)' : 'English (EN)'}
                  </Text>
                </View>
                <View style={styles.langPill}>
                  <Text style={styles.langPillText}>
                    {isVI ? '🇻🇳 VI' : '🇺🇸 EN'}
                  </Text>
                </View>
              </TouchableOpacity>

              {/* Paired Robot */}
              <TouchableOpacity 
                style={styles.settingsItem}
                onPress={() => Alert.alert(t('settings.pairedRobotAlertTitle'), t('settings.pairedRobotAlertMsg'))}
              >
                <View style={[styles.settingsIconBox, { backgroundColor: '#FAF5FF' }]}>
                  <Cpu size={18} color="#9333EA" />
                </View>
                <View style={styles.settingsItemContent}>
                  <Text style={styles.settingsItemTitle}>{t('settings.pairedRobotTitle')}</Text>
                  <Text style={styles.settingsItemSub}>{t('settings.pairedRobotSub')}</Text>
                </View>
                <View style={styles.connectedPill}>
                  <Text style={styles.connectedPillText}>ONLINE</Text>
                </View>
              </TouchableOpacity>

              {/* Backend Server URL */}
              <TouchableOpacity 
                style={styles.settingsItem}
                onPress={() => {
                  setInputServerUrl(currentServerUrl);
                  setServerPingStatus(null);
                  setShowServerModal(true);
                }}
              >
                <View style={[styles.settingsIconBox, { backgroundColor: '#EFF6FF' }]}>
                  <Server size={18} color="#2563EB" />
                </View>
                <View style={styles.settingsItemContent}>
                  <Text style={styles.settingsItemTitle}>{isVI ? 'Máy chủ Backend' : 'Backend Server'}</Text>
                  <Text style={styles.settingsItemSub} numberOfLines={1}>{currentServerUrl}</Text>
                </View>
                <ChevronRight size={16} color="#94A3B8" />
              </TouchableOpacity>

              {/* App Version Info */}
              <View style={styles.settingsItem}>
                <View style={[styles.settingsIconBox, { backgroundColor: '#F1F5F9' }]}>
                  <Bot size={18} color="#475569" />
                </View>
                <View style={styles.settingsItemContent}>
                  <Text style={styles.settingsItemTitle}>{t('settings.appVersionTitle')}</Text>
                  <Text style={styles.settingsItemSub}>{t('settings.appVersionSub')}</Text>
                </View>
                <Text style={styles.versionText}>{t('settings.versionTag')}</Text>
              </View>
            </View>

            {/* 5. LOGOUT BUTTON AT THE BOTTOM */}
            <TouchableOpacity 
              style={styles.logoutBtn}
              activeOpacity={0.8}
              onPress={handleLogout}
            >
              <LogOut size={18} color="#DC2626" />
              <Text style={styles.logoutBtnText}>{t('settings.logoutBtn')}</Text>
            </TouchableOpacity>
          </ScrollView>
        );

      case 'camera':
        return (
          <View style={styles.placeholderContainer}>
            <View style={styles.placeholderIconBox}><Video size={32} color="#2563EB" /></View>
            <Text style={styles.placeholderTitle}>{t('camera.title')}</Text>
            <View style={styles.devTag}><Text style={styles.devTagText}>{t('common.underDev.badge')}</Text></View>
            <Text style={styles.placeholderSub}>{t('common.underDev.description')}</Text>
          </View>
        );
      case 'map':
        return <MapPanel houseId={selectedHouse?.house.houseId} />;
      case 'incidents':
        return <AlertsPanel houseId={selectedHouse?.house.houseId} />;
    }
  };

  const renderLoginScreen = () => (
    <ScrollView contentContainerStyle={styles.authScrollContainer} showsVerticalScrollIndicator={false}>
      {/* Top Language Switcher Bar on Auth Screen */}
      <View style={styles.authTopLangBar}>
        <TouchableOpacity 
          style={styles.authLangPill}
          onPress={() => setShowLangModal(true)}
          activeOpacity={0.8}
        >
          <Globe size={13} color="#2563EB" />
          <Text style={styles.authLangPillText}>
            {isVI ? '🇻🇳 Tiếng Việt' : '🇺🇸 English'}
          </Text>
        </TouchableOpacity>
      </View>

      {/* Top Branding with Animated Futuristic Robot Hero */}
      <View style={styles.authBrandHeader}>
        <TouchableOpacity
          activeOpacity={0.9}
          onLongPress={() => {
            setInputServerUrl(currentServerUrl);
            setServerPingStatus(null);
            setShowServerModal(true);
          }}
          style={styles.robotAvatarContainer}
        >
          {/* Animated Pulsing Radar Wave */}
          <Animated.View 
            style={[
              styles.robotPulseWave,
              {
                transform: [{ scale: pulseAnim }],
                opacity: pulseOpacity,
              }
            ]}
          />

          {/* Secondary Concentric Soft Glow */}
          <View style={styles.robotGlowBackdrop} />

          {/* Floating Robot Main Avatar */}
          <Animated.View 
            style={[
              styles.authLogoBox,
              {
                transform: [{ translateY: floatAnim }]
              }
            ]}
          >
            <Bot size={40} color="#2563EB" />
            {/* Online Green Status Beacon */}
            <View style={styles.robotBeaconBadge}>
              <View style={styles.robotBeaconDot} />
            </View>
          </Animated.View>
        </TouchableOpacity>

        <Text style={styles.authAppTitle}>HSMIBot</Text>
        <View style={styles.authSubtitleBadge}>
          <Sparkles size={11} color="#2563EB" style={{ marginRight: 4 }} />
          <Text style={styles.authAppSubtitle}>{t('common.appSubtitle')}</Text>
        </View>
      </View>

      {/* Login Card */}
      <View style={styles.authCard}>
        <View style={styles.loginCardHeader}>
          <Text style={styles.authCardTitle}>{t('auth.loginTitle')}</Text>
        </View>

        {/* Email Input */}
        <View style={styles.inputGroup}>
          <Text style={styles.inputLabel}>{t('auth.emailLabel')}</Text>
          <View style={styles.inputWrapper}>
            <Mail size={18} color="#64748B" />
            <TextInput 
              style={styles.inputField}
              placeholder={t('auth.emailPlaceholder')}
              placeholderTextColor="#94A3B8"
              value={loginEmail}
              onChangeText={setLoginEmail}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              editable={!isAuthLoading}
            />
          </View>
        </View>

        {/* Password Input */}
        <View style={styles.inputGroup}>
          <View style={styles.inputLabelRow}>
            <Text style={styles.inputLabel}>{t('auth.passwordLabel')}</Text>
            <TouchableOpacity onPress={() => Alert.alert(t('auth.forgotPasswordAlertTitle'), t('auth.forgotPasswordAlertMsg'))}>
              <Text style={styles.forgotPassText}>{t('auth.forgotPassword')}</Text>
            </TouchableOpacity>
          </View>
          <View style={styles.inputWrapper}>
            <Lock size={18} color="#64748B" />
            <TextInput 
              style={styles.inputField}
              placeholder={t('auth.passwordPlaceholder')}
              placeholderTextColor="#94A3B8"
              value={loginPassword}
              onChangeText={setLoginPassword}
              secureTextEntry={!showLoginPassword}
              autoCapitalize="none"
              editable={!isAuthLoading}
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
          style={[styles.authPrimaryBtn, isAuthLoading && { opacity: 0.7 }]}
          onPress={handleLogin}
          disabled={isAuthLoading}
          activeOpacity={0.85}
        >
          {isAuthLoading ? (
            <ActivityIndicator size="small" color="#FFFFFF" />
          ) : (
            <>
              <Text style={styles.authPrimaryBtnText}>{t('auth.loginButton')}</Text>
              <ArrowRight size={18} color="#FFFFFF" />
            </>
          )}
        </TouchableOpacity>

        {/* Divider OR */}
        <View style={styles.authDividerRow}>
          <View style={styles.authDividerLine} />
          <Text style={styles.authDividerText}>{t('auth.orDivider') || 'HOẶC'}</Text>
          <View style={styles.authDividerLine} />
        </View>

        {/* Google Sign In Button */}
        <TouchableOpacity 
          style={styles.googleLoginBtn}
          onPress={handleGoogleLogin}
          activeOpacity={0.85}
          disabled={isAuthLoading}
        >
          <Sparkles size={18} color="#4F46E5" />
          <Text style={styles.googleLoginBtnText}>{t('auth.loginWithGoogle') || 'Đăng nhập với Google'}</Text>
        </TouchableOpacity>

        {/* Switch to Register */}
        <View style={styles.authFooterRow}>
          <Text style={styles.authFooterText}>{t('auth.noAccountPrompt')} </Text>
          <TouchableOpacity onPress={() => setAuthScreen('register')}>
            <Text style={styles.authLinkText}>{t('auth.registerNowLink')}</Text>
          </TouchableOpacity>
        </View>
      </View>
    </ScrollView>
  );

  const renderRegisterScreen = () => (
    <ScrollView contentContainerStyle={styles.authScrollContainer} showsVerticalScrollIndicator={false}>
      {/* Back button */}
      <TouchableOpacity 
        style={styles.regBackBtn}
        onPress={() => setAuthScreen('login')}
        disabled={isAuthLoading}
      >
        <ArrowLeft size={18} color="#1E293B" />
        <Text style={styles.regBackBtnText}>{t('settings.backToLogin')}</Text>
      </TouchableOpacity>

      {/* Register Card */}
      <View style={styles.authCard}>
        <View style={styles.regHeaderContainer}>
          <Text style={styles.authCardTitle}>{t('auth.registerTitle')}</Text>
        </View>

        {/* Full Name */}
        <View style={styles.inputGroup}>
          <Text style={styles.inputLabel}>{t('auth.fullNameLabel')}</Text>
          <View style={styles.inputWrapper}>
            <User size={18} color="#64748B" />
            <TextInput 
              style={styles.inputField}
              placeholder={t('auth.fullNamePlaceholder')}
              placeholderTextColor="#94A3B8"
              value={regFullName}
              onChangeText={setRegFullName}
              editable={!isAuthLoading}
            />
          </View>
        </View>

        {/* Email */}
        <View style={styles.inputGroup}>
          <Text style={styles.inputLabel}>{t('auth.regEmailLabel')}</Text>
          <View style={styles.inputWrapper}>
            <Mail size={18} color="#64748B" />
            <TextInput 
              style={styles.inputField}
              placeholder={t('auth.regEmailPlaceholder')}
              placeholderTextColor="#94A3B8"
              value={regEmail}
              onChangeText={setRegEmail}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              editable={!isAuthLoading}
            />
          </View>
        </View>

        {/* Phone */}
        <View style={styles.inputGroup}>
          <Text style={styles.inputLabel}>{t('auth.regPhoneLabel')}</Text>
          <View style={styles.inputWrapper}>
            <Phone size={18} color="#64748B" />
            <TextInput 
              style={styles.inputField}
              placeholder={t('auth.regPhonePlaceholder')}
              placeholderTextColor="#94A3B8"
              value={regPhone}
              onChangeText={setRegPhone}
              keyboardType="phone-pad"
              editable={!isAuthLoading}
            />
          </View>
        </View>

        {/* Password */}
        <View style={styles.inputGroup}>
          <Text style={styles.inputLabel}>{t('auth.regPasswordLabel')}</Text>
          <View style={styles.inputWrapper}>
            <Lock size={18} color="#64748B" />
            <TextInput 
              style={styles.inputField}
              placeholder={t('auth.regPasswordPlaceholder')}
              placeholderTextColor="#94A3B8"
              value={regPassword}
              onChangeText={setRegPassword}
              secureTextEntry={!showRegPassword}
              autoCapitalize="none"
              editable={!isAuthLoading}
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
          <Text style={styles.inputLabel}>{t('auth.confirmPasswordLabel')}</Text>
          <View style={styles.inputWrapper}>
            <Lock size={18} color="#64748B" />
            <TextInput 
              style={styles.inputField}
              placeholder={t('auth.confirmPasswordPlaceholder')}
              placeholderTextColor="#94A3B8"
              value={regConfirmPassword}
              onChangeText={setRegConfirmPassword}
              secureTextEntry={!showRegPassword}
              autoCapitalize="none"
              editable={!isAuthLoading}
            />
          </View>
        </View>

        {/* Terms Checkbox */}
        <TouchableOpacity 
          style={styles.termsRow}
          onPress={() => setAgreeTerms(!agreeTerms)}
          activeOpacity={0.8}
          disabled={isAuthLoading}
        >
          <View style={[styles.checkboxBox, agreeTerms && styles.checkboxBoxActive]}>
            {agreeTerms && <Check size={14} color="#FFFFFF" />}
          </View>
          <Text style={styles.termsText}>
            {t('auth.agreeTerms')}
          </Text>
        </TouchableOpacity>

        {/* Submit Register Button */}
        <TouchableOpacity 
          style={[styles.authPrimaryBtn, isAuthLoading && { opacity: 0.7 }]}
          onPress={handleRegister}
          disabled={isAuthLoading}
          activeOpacity={0.85}
        >
          {isAuthLoading ? (
            <ActivityIndicator size="small" color="#FFFFFF" />
          ) : (
            <>
              <Text style={styles.authPrimaryBtnText}>{t('auth.registerButton')}</Text>
              <CheckCircle2 size={18} color="#FFFFFF" />
            </>
          )}
        </TouchableOpacity>

        {/* Switch back to Login */}
        <View style={styles.authFooterRow}>
          <Text style={styles.authFooterText}>{t('auth.alreadyAccountPrompt')} </Text>
          <TouchableOpacity onPress={() => setAuthScreen('login')} disabled={isAuthLoading}>
            <Text style={styles.authLinkText}>{t('auth.loginNowLink')}</Text>
          </TouchableOpacity>
        </View>
      </View>
    </ScrollView>
  );

  // OTP Verification Screen
  const renderOtpScreen = () => (
    <ScrollView contentContainerStyle={styles.authScrollContainer} showsVerticalScrollIndicator={false}>
      {/* Back to Login */}
      <TouchableOpacity 
        style={styles.regBackBtn}
        onPress={() => setAuthScreen('login')}
        disabled={otpLoading}
      >
        <ArrowLeft size={18} color="#1E293B" />
        <Text style={styles.regBackBtnText}>{t('settings.backToLogin')}</Text>
      </TouchableOpacity>

      <View style={styles.authCard}>
        <View style={styles.otpHeaderIconBox}>
          <Mail size={32} color="#2563EB" />
        </View>

        <Text style={styles.authCardTitle}>Xác minh Email</Text>
        <Text style={styles.authCardDesc}>
          Hệ thống đã gửi mã OTP 6 chữ số tới địa chỉ email của bạn:
        </Text>

        {/* Email Badge */}
        <View style={styles.otpEmailBadge}>
          <Mail size={14} color="#2563EB" />
          <Text style={styles.otpEmailText}>{otpEmail}</Text>
        </View>

        {/* OTP Input Field */}
        <View style={styles.inputGroup}>
          <Text style={styles.inputLabel}>Nhập mã xác thực (6 số)</Text>
          <View style={styles.inputWrapper}>
            <KeyRound size={18} color="#64748B" />
            <TextInput 
              style={[styles.inputField, styles.otpInputField]}
              placeholder="000000"
              placeholderTextColor="#94A3B8"
              value={otpCode}
              onChangeText={(txt) => setOtpCode(txt.replace(/[^0-9]/g, '').slice(0, 6))}
              keyboardType="number-pad"
              maxLength={6}
              editable={!otpLoading}
            />
          </View>
        </View>

        {/* Confirm OTP Button */}
        <TouchableOpacity 
          style={[styles.authPrimaryBtn, (otpLoading || otpCode.length !== 6) && { opacity: 0.7 }]}
          onPress={handleVerifyOtp}
          disabled={otpLoading || otpCode.length !== 6}
          activeOpacity={0.85}
        >
          {otpLoading ? (
            <ActivityIndicator size="small" color="#FFFFFF" />
          ) : (
            <>
              <Text style={styles.authPrimaryBtnText}>Kích hoạt tài khoản</Text>
              <CheckCircle2 size={18} color="#FFFFFF" />
            </>
          )}
        </TouchableOpacity>

        {/* Resend OTP Row with Cooldown */}
        <View style={styles.otpResendContainer}>
          <Text style={styles.authFooterText}>Không nhận được mã? </Text>
          {resendCooldown > 0 ? (
            <View style={styles.cooldownBadge}>
              <Clock size={12} color="#64748B" />
              <Text style={styles.cooldownText}>Gửi lại sau ({resendCooldown}s)</Text>
            </View>
          ) : (
            <TouchableOpacity 
              onPress={handleResendOtp}
              disabled={resendLoading}
              style={styles.resendBtn}
            >
              {resendLoading ? (
                <ActivityIndicator size="small" color="#2563EB" />
              ) : (
                <Text style={styles.authLinkText}>Gửi lại mã OTP</Text>
              )}
            </TouchableOpacity>
          )}
        </View>
      </View>
    </ScrollView>
  );

  // Google Login Token Input Modal
  const renderGoogleModal = () => (
    <Modal
      visible={showGoogleModal}
      transparent
      animationType="fade"
      onRequestClose={() => !isAuthLoading && setShowGoogleModal(false)}
    >
      <TouchableOpacity 
        style={styles.modalOverlay}
        activeOpacity={1}
        onPress={() => !isAuthLoading && setShowGoogleModal(false)}
      >
        <TouchableOpacity activeOpacity={1} style={styles.actionModalCard}>
          <View style={styles.modalHeader}>
            <View style={styles.modalHeaderTitleGroup}>
              <View style={[styles.langModalIconBox, { backgroundColor: '#EEF2FF' }]}>
                <Sparkles size={18} color="#4F46E5" />
              </View>
              <Text style={styles.modalTitle}>Đăng nhập với Google</Text>
            </View>
            <TouchableOpacity 
              style={styles.modalCloseBtn}
              onPress={() => setShowGoogleModal(false)}
              disabled={isAuthLoading}
            >
              <X size={18} color="#64748B" />
            </TouchableOpacity>
          </View>

          <Text style={styles.modalDesc}>
            Dán Google ID Token được cung cấp từ Google Sign-In SDK để đăng nhập tài khoản.
          </Text>

          <View style={styles.inputGroup}>
            <Text style={styles.inputLabel}>Google ID Token (RS256 JWT)</Text>
            <TextInput 
              style={[styles.inputField, styles.modalTextArea]}
              placeholder="eyJhbGciOiJSUzI1NiIsImtpZCI6..."
              placeholderTextColor="#94A3B8"
              value={googleIdTokenInput}
              onChangeText={setGoogleIdTokenInput}
              multiline
              numberOfLines={4}
              autoCapitalize="none"
              editable={!isAuthLoading}
            />
          </View>

          <TouchableOpacity 
            style={[styles.modalPrimaryBtn, isAuthLoading && { opacity: 0.7 }]}
            onPress={handleGoogleLogin}
            disabled={isAuthLoading}
            activeOpacity={0.85}
          >
            {isAuthLoading ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <Text style={styles.modalPrimaryBtnText}>Xác thực & Đăng nhập</Text>
            )}
          </TouchableOpacity>
        </TouchableOpacity>
      </TouchableOpacity>
    </Modal>
  );

  // Edit Profile Modal
  const renderEditProfileModal = () => (
    <Modal
      visible={showEditProfileModal}
      transparent
      animationType="fade"
      onRequestClose={() => !isSavingProfile && setShowEditProfileModal(false)}
    >
      <TouchableOpacity 
        style={styles.modalOverlay}
        activeOpacity={1}
        onPress={() => !isSavingProfile && setShowEditProfileModal(false)}
      >
        <TouchableOpacity activeOpacity={1} style={styles.actionModalCard}>
          <View style={styles.modalHeader}>
            <View style={styles.modalHeaderTitleGroup}>
              <View style={[styles.langModalIconBox, { backgroundColor: '#EFF6FF' }]}>
                <User size={18} color="#2563EB" />
              </View>
              <Text style={styles.modalTitle}>Cập nhật thông tin cá nhân</Text>
            </View>
            <TouchableOpacity 
              style={styles.modalCloseBtn}
              onPress={() => setShowEditProfileModal(false)}
              disabled={isSavingProfile}
            >
              <X size={18} color="#64748B" />
            </TouchableOpacity>
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.inputLabel}>Họ và tên *</Text>
            <TextInput 
              style={styles.modalInput}
              placeholder="Nhập họ và tên đầy đủ"
              placeholderTextColor="#94A3B8"
              value={editFullName}
              onChangeText={setEditFullName}
              editable={!isSavingProfile}
            />
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.inputLabel}>Số điện thoại</Text>
            <TextInput 
              style={styles.modalInput}
              placeholder="VD: 0912345678"
              placeholderTextColor="#94A3B8"
              value={editPhone}
              onChangeText={setEditPhone}
              keyboardType="phone-pad"
              editable={!isSavingProfile}
            />
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.inputLabel}>Đường dẫn ảnh đại diện (Avatar URL)</Text>
            <TextInput 
              style={styles.modalInput}
              placeholder="https://..."
              placeholderTextColor="#94A3B8"
              value={editAvatarUrl}
              onChangeText={setEditAvatarUrl}
              autoCapitalize="none"
              editable={!isSavingProfile}
            />
          </View>

          <TouchableOpacity 
            style={[styles.modalPrimaryBtn, isSavingProfile && { opacity: 0.7 }]}
            onPress={handleSaveProfile}
            disabled={isSavingProfile}
            activeOpacity={0.85}
          >
            {isSavingProfile ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <Text style={styles.modalPrimaryBtnText}>Lưu thay đổi</Text>
            )}
          </TouchableOpacity>
        </TouchableOpacity>
      </TouchableOpacity>
    </Modal>
  );

  // Change Password Modal
  const renderChangePasswordModal = () => (
    <Modal
      visible={showChangePasswordModal}
      transparent
      animationType="fade"
      onRequestClose={() => !isSavingPassword && setShowChangePasswordModal(false)}
    >
      <TouchableOpacity 
        style={styles.modalOverlay}
        activeOpacity={1}
        onPress={() => !isSavingPassword && setShowChangePasswordModal(false)}
      >
        <TouchableOpacity activeOpacity={1} style={styles.actionModalCard}>
          <View style={styles.modalHeader}>
            <View style={styles.modalHeaderTitleGroup}>
              <View style={[styles.langModalIconBox, { backgroundColor: '#FEF3C7' }]}>
                <KeyRound size={18} color="#D97706" />
              </View>
              <Text style={styles.modalTitle}>Đổi mật khẩu</Text>
            </View>
            <TouchableOpacity 
              style={styles.modalCloseBtn}
              onPress={() => setShowChangePasswordModal(false)}
              disabled={isSavingPassword}
            >
              <X size={18} color="#64748B" />
            </TouchableOpacity>
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.inputLabel}>Mật khẩu hiện tại *</Text>
            <TextInput 
              style={styles.modalInput}
              placeholder="Nhập mật khẩu hiện tại"
              placeholderTextColor="#94A3B8"
              value={currentPwd}
              onChangeText={setCurrentPwd}
              secureTextEntry
              autoCapitalize="none"
              editable={!isSavingPassword}
            />
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.inputLabel}>Mật khẩu mới (tối thiểu 8 ký tự) *</Text>
            <TextInput 
              style={styles.modalInput}
              placeholder="Nhập mật khẩu mới"
              placeholderTextColor="#94A3B8"
              value={newPwd}
              onChangeText={setNewPwd}
              secureTextEntry
              autoCapitalize="none"
              editable={!isSavingPassword}
            />
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.inputLabel}>Xác nhận mật khẩu mới *</Text>
            <TextInput 
              style={styles.modalInput}
              placeholder="Nhập lại mật khẩu mới"
              placeholderTextColor="#94A3B8"
              value={confirmNewPwd}
              onChangeText={setConfirmNewPwd}
              secureTextEntry
              autoCapitalize="none"
              editable={!isSavingPassword}
            />
          </View>

          <TouchableOpacity 
            style={[styles.modalPrimaryBtn, isSavingPassword && { opacity: 0.7 }]}
            onPress={handleSavePassword}
            disabled={isSavingPassword}
            activeOpacity={0.85}
          >
            {isSavingPassword ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <Text style={styles.modalPrimaryBtnText}>Cập nhật mật khẩu</Text>
            )}
          </TouchableOpacity>
        </TouchableOpacity>
      </TouchableOpacity>
    </Modal>
  );

  // Link Google Account Modal
  const renderLinkGoogleModal = () => (
    <Modal
      visible={showLinkGoogleModal}
      transparent
      animationType="fade"
      onRequestClose={() => !isLinkingGoogle && setShowLinkGoogleModal(false)}
    >
      <TouchableOpacity 
        style={styles.modalOverlay}
        activeOpacity={1}
        onPress={() => !isLinkingGoogle && setShowLinkGoogleModal(false)}
      >
        <TouchableOpacity activeOpacity={1} style={styles.actionModalCard}>
          <View style={styles.modalHeader}>
            <View style={styles.modalHeaderTitleGroup}>
              <View style={[styles.langModalIconBox, { backgroundColor: '#EEF2FF' }]}>
                <Sparkles size={18} color="#4F46E5" />
              </View>
              <Text style={styles.modalTitle}>Liên kết tài khoản Google</Text>
            </View>
            <TouchableOpacity 
              style={styles.modalCloseBtn}
              onPress={() => setShowLinkGoogleModal(false)}
              disabled={isLinkingGoogle}
            >
              <X size={18} color="#64748B" />
            </TouchableOpacity>
          </View>

          <Text style={styles.modalDesc}>
            Nhập mật khẩu hiện tại và Google ID Token để liên kết danh tính Google vào tài khoản HSMIBot này.
          </Text>

          <View style={styles.inputGroup}>
            <Text style={styles.inputLabel}>Mật khẩu tài khoản hiện tại *</Text>
            <TextInput 
              style={styles.modalInput}
              placeholder="Nhập mật khẩu tài khoản"
              placeholderTextColor="#94A3B8"
              value={linkGooglePassword}
              onChangeText={setLinkGooglePassword}
              secureTextEntry
              autoCapitalize="none"
              editable={!isLinkingGoogle}
            />
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.inputLabel}>Google ID Token (RS256 JWT) *</Text>
            <TextInput 
              style={[styles.inputField, styles.modalTextArea]}
              placeholder="eyJhbGciOiJSUzI1NiIsImtpZCI6..."
              placeholderTextColor="#94A3B8"
              value={linkGoogleToken}
              onChangeText={setLinkGoogleToken}
              multiline
              numberOfLines={4}
              autoCapitalize="none"
              editable={!isLinkingGoogle}
            />
          </View>

          <TouchableOpacity 
            style={[styles.modalPrimaryBtn, isLinkingGoogle && { opacity: 0.7 }]}
            onPress={handleSaveLinkGoogle}
            disabled={isLinkingGoogle}
            activeOpacity={0.85}
          >
            {isLinkingGoogle ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <Text style={styles.modalPrimaryBtnText}>Xác nhận liên kết</Text>
            )}
          </TouchableOpacity>
        </TouchableOpacity>
      </TouchableOpacity>
    </Modal>
  );

  // Language Selection Modal Component
  const renderLanguageModal = () => (
    <Modal
      visible={showLangModal}
      transparent
      animationType="fade"
      onRequestClose={() => setShowLangModal(false)}
    >
      <TouchableOpacity 
        style={styles.modalOverlay}
        activeOpacity={1}
        onPress={() => setShowLangModal(false)}
      >
        <TouchableOpacity activeOpacity={1} style={styles.langModalCard}>
          <View style={styles.modalHeader}>
            <View style={styles.modalHeaderTitleGroup}>
              <View style={styles.langModalIconBox}>
                <Globe size={18} color="#2563EB" />
              </View>
              <Text style={styles.modalTitle}>{t('settings.selectLanguageModalTitle')}</Text>
            </View>
            <TouchableOpacity 
              style={styles.modalCloseBtn}
              onPress={() => setShowLangModal(false)}
            >
              <X size={18} color="#64748B" />
            </TouchableOpacity>
          </View>

          <View style={styles.langOptionsList}>
            {supportedLanguages.map((item) => {
              const isActive = currentLang === item.code;
              return (
                <TouchableOpacity
                  key={item.code}
                  style={[styles.langOptionItem, isActive && styles.langOptionItemActive]}
                  onPress={async () => {
                    await changeLanguage(item.code);
                    setShowLangModal(false);
                  }}
                  activeOpacity={0.8}
                >
                  <View style={styles.langOptionLeft}>
                    <View style={styles.langFlagCircle}>
                      <Text style={styles.langFlagText}>{item.flag}</Text>
                    </View>
                    <View>
                      <View style={styles.langNativeRow}>
                        <Text style={[styles.langNativeName, isActive && styles.langNativeNameActive]}>
                          {item.nativeName}
                        </Text>
                        {isActive && (
                          <View style={styles.activeLangTag}>
                            <Text style={styles.activeLangTagText}>
                              {isVI ? 'ĐANG DÙNG' : 'ACTIVE'}
                            </Text>
                          </View>
                        )}
                      </View>
                      <Text style={styles.langSubName}>
                        {item.name} • {item.region}
                      </Text>
                    </View>
                  </View>

                  <View style={[styles.langRadioCircle, isActive && styles.langRadioCircleActive]}>
                    {isActive && <Check size={14} color="#FFFFFF" />}
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>
        </TouchableOpacity>
      </TouchableOpacity>
    </Modal>
  );

  // Backend Server URL Configuration Modal
  const renderServerModal = () => (
    <Modal
      visible={showServerModal}
      transparent
      animationType="fade"
      onRequestClose={() => setShowServerModal(false)}
    >
      <TouchableOpacity 
        style={styles.modalOverlay}
        activeOpacity={1}
        onPress={() => setShowServerModal(false)}
      >
        <TouchableOpacity activeOpacity={1} style={styles.serverModalCard}>
          <View style={styles.modalHeader}>
            <View style={styles.modalHeaderTitleGroup}>
              <View style={[styles.langModalIconBox, { backgroundColor: '#EFF6FF' }]}>
                <Server size={18} color="#2563EB" />
              </View>
              <Text style={styles.modalTitle}>
                {isVI ? 'Cấu Hình Máy Chủ' : 'Server Configuration'}
              </Text>
            </View>
            <TouchableOpacity 
              style={styles.modalCloseBtn}
              onPress={() => setShowServerModal(false)}
            >
              <X size={18} color="#64748B" />
            </TouchableOpacity>
          </View>

          <Text style={styles.serverModalDesc}>
            {isVI 
              ? 'Địa chỉ Backend HSMIBot (Spring Boot port 8080). Hãy nhập IP Wi-Fi của máy tính khi dùng điện thoại thật.'
              : 'HSMIBot Backend URL (Spring Boot port 8080). Use PC LAN Wi-Fi IP on physical device.'}
          </Text>

          {/* Input URL */}
          <View style={styles.serverInputGroup}>
            <Text style={styles.inputLabel}>{isVI ? 'ĐỊA CHỈ SERVER BASE URL' : 'SERVER BASE URL'}</Text>
            <View style={styles.inputWrapper}>
              <Server size={18} color="#64748B" />
              <TextInput 
                style={styles.inputField}
                placeholder="http://10.1.156.164:8080"
                placeholderTextColor="#94A3B8"
                value={inputServerUrl}
                onChangeText={(val) => {
                  setInputServerUrl(val);
                  setServerPingStatus(null);
                }}
                autoCapitalize="none"
                autoCorrect={false}
              />
            </View>
          </View>

          {/* Quick Presets */}
          <Text style={styles.presetLabel}>{isVI ? 'GỢI Ý NHANH:' : 'QUICK PRESETS:'}</Text>
          <View style={styles.presetRow}>
            <TouchableOpacity 
              style={styles.presetPill}
              onPress={() => {
                setInputServerUrl('http://10.1.156.164:8080');
                setServerPingStatus(null);
              }}
            >
              <Text style={styles.presetPillText}>Wi-Fi (10.1.156.164)</Text>
            </TouchableOpacity>

            <TouchableOpacity 
              style={styles.presetPill}
              onPress={() => {
                setInputServerUrl('http://10.0.2.2:8080');
                setServerPingStatus(null);
              }}
            >
              <Text style={styles.presetPillText}>Emulator (10.0.2.2)</Text>
            </TouchableOpacity>
          </View>

          {/* Ping status notification if tested */}
          {serverPingStatus && (
            <View style={[
              styles.serverPingBox, 
              serverPingStatus.ok ? styles.serverPingBoxSuccess : styles.serverPingBoxError
            ]}>
              {serverPingStatus.ok ? (
                <CheckCircle2 size={16} color="#16A34A" />
              ) : (
                <AlertCircle size={16} color="#DC2626" />
              )}
              <Text style={[
                styles.serverPingText,
                serverPingStatus.ok ? styles.serverPingTextSuccess : styles.serverPingTextError
              ]}>
                {serverPingStatus.message}
              </Text>
            </View>
          )}

          {/* Action buttons */}
          <View style={styles.serverActionRow}>
            <TouchableOpacity 
              style={styles.serverTestBtn}
              disabled={isTestingServer}
              onPress={async () => {
                setIsTestingServer(true);
                setServerPingStatus(null);
                const result = await authApi.pingServer(inputServerUrl);
                setIsTestingServer(false);
                if (result.ok) {
                  setServerPingStatus({
                    ok: true,
                    message: isVI ? 'Kết nối máy chủ thành công!' : 'Connected successfully!',
                  });
                } else {
                  setServerPingStatus({
                    ok: false,
                    message: isVI 
                      ? 'Không thể kết nối. Kiểm tra lại IP hoặc Backend chưa chạy.' 
                      : 'Connection failed. Check IP or Backend server.',
                  });
                }
              }}
            >
              {isTestingServer ? (
                <ActivityIndicator size="small" color="#2563EB" />
              ) : (
                <Text style={styles.serverTestBtnText}>{isVI ? 'Kiểm tra' : 'Test Ping'}</Text>
              )}
            </TouchableOpacity>

            <TouchableOpacity 
              style={styles.serverSaveBtn}
              onPress={async () => {
                const target = inputServerUrl.trim();
                if (!target) {
                  Alert.alert(isVI ? 'Lỗi' : 'Error', isVI ? 'Vui lòng nhập Server URL' : 'Please enter Server URL');
                  return;
                }
                const saved = await setApiBaseUrl(target);
                setCurrentServerUrl(saved);
                setShowServerModal(false);
                Alert.alert(
                  isVI ? 'Thành công' : 'Success',
                  isVI ? `Đã lưu URL máy chủ:\n${saved}` : `Server URL saved:\n${saved}`
                );
              }}
            >
              <Text style={styles.serverSaveBtnText}>{isVI ? 'Lưu' : 'Save'}</Text>
            </TouchableOpacity>
          </View>
        </TouchableOpacity>
      </TouchableOpacity>
    </Modal>
  );

  // Authentication Gate: Render Login, Register, or Verify OTP if not logged in
  if (!isAuthReady) {
    return (
      <SafeAreaView style={styles.container}>
        <StatusBar barStyle="dark-content" backgroundColor="#F8FAFC" />
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          <ActivityIndicator size="large" color="#2563EB" />
          <Text style={{ marginTop: 12, color: '#64748B', fontWeight: '700' }}>
            {isVI ? 'Đang kiểm tra phiên đăng nhập...' : 'Checking your session...'}
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  if (!isAuthenticated) {
    return (
      <SafeAreaView style={styles.container}>
        <StatusBar barStyle="dark-content" backgroundColor="#F8FAFC" />
        <KeyboardAvoidingView 
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={{ flex: 1 }}
        >
          {authScreen === 'login' && renderLoginScreen()}
          {authScreen === 'register' && renderRegisterScreen()}
          {authScreen === 'verify_otp' && renderOtpScreen()}
        </KeyboardAvoidingView>
        {renderLanguageModal()}
        {renderServerModal()}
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
          <Text style={[styles.navText, activeTab === 'home' && styles.navTextActive]}>
            {t('common.tabs.home')}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity 
          style={styles.navItem} 
          onPress={() => setActiveTab('camera')}
        >
          <Video size={22} color={activeTab === 'camera' ? '#2563EB' : '#94A3B8'} />
          <Text style={[styles.navText, activeTab === 'camera' && styles.navTextActive]}>
            {t('common.tabs.camera')}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity 
          style={styles.navItem} 
          onPress={() => setActiveTab('map')}
        >
          <MapPin size={22} color={activeTab === 'map' ? '#2563EB' : '#94A3B8'} />
          <Text style={[styles.navText, activeTab === 'map' && styles.navTextActive]}>
            {t('common.tabs.map')}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity 
          style={styles.navItem} 
          onPress={() => setActiveTab('incidents')}
        >
          <ShieldAlert size={22} color={activeTab === 'incidents' ? '#2563EB' : '#94A3B8'} />
          <Text style={[styles.navText, activeTab === 'incidents' && styles.navTextActive]}>
            {t('common.tabs.incidents')}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity 
          style={styles.navItem} 
          onPress={() => setActiveTab('settings')}
        >
          <Settings size={22} color={activeTab === 'settings' ? '#2563EB' : '#94A3B8'} />
          <Text style={[styles.navText, activeTab === 'settings' && styles.navTextActive]}>
            {t('common.tabs.settings')}
          </Text>
        </TouchableOpacity>
      </View>

      {renderLanguageModal()}
      {renderEditProfileModal()}
      {renderChangePasswordModal()}
      {renderLinkGoogleModal()}
      {renderServerModal()}
      <HouseMembersModal
        visible={showMembersModal}
        house={selectedHouse}
        members={houseMembers}
        loading={isHouseLoading}
        canManage={selectedHouse?.membership.role === 'OWNER'}
        onClose={() => setShowMembersModal(false)}
        onRefresh={loadHouseContext}
        onRename={(member) => {
          setRenameMemberTarget(member);
          setRenameMemberName(member.displayName);
        }}
        onRemove={handleRemoveMember}
        onLeave={handleLeaveHouse}
        onInvite={() => setShowInviteMemberModal(true)}
      />
      <Modal
        visible={Boolean(renameMemberTarget)}
        transparent
        animationType="fade"
        onRequestClose={() => setRenameMemberTarget(null)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.actionModalCard}>
            <Text style={styles.modalTitle}>Đổi tên thành viên</Text>
            <TextInput
              value={renameMemberName}
              onChangeText={setRenameMemberName}
              placeholder="Tên hiển thị"
              style={styles.modalInput}
              autoFocus
            />
            <TouchableOpacity style={styles.modalPrimaryBtn} onPress={handleRenameMember}>
              <Text style={styles.modalPrimaryBtnText}>Lưu thay đổi</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
      <Modal visible={showInviteMemberModal} transparent animationType="fade" onRequestClose={() => setShowInviteMemberModal(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.actionModalCard}>
            <Text style={styles.modalTitle}>Mời thành viên</Text>
            <Text style={styles.modalDesc}>Nhập email để gửi lời mời tham gia nhà.</Text>
            <TextInput value={inviteMemberEmail} onChangeText={setInviteMemberEmail} placeholder="member@example.com" keyboardType="email-address" autoCapitalize="none" style={styles.modalInput} />
            <TouchableOpacity style={styles.modalPrimaryBtn} onPress={handleInviteMember}>
              <Text style={styles.modalPrimaryBtnText}>Gửi lời mời</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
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
    marginTop: 8,
    marginBottom: 20,
  },
  robotAvatarContainer: {
    width: 104,
    height: 104,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  robotPulseWave: {
    position: 'absolute',
    width: 96,
    height: 96,
    borderRadius: 36,
    backgroundColor: '#DBEAFE',
    borderWidth: 1.5,
    borderColor: '#93C5FD',
  },
  robotGlowBackdrop: {
    position: 'absolute',
    width: 84,
    height: 84,
    borderRadius: 30,
    backgroundColor: '#EFF6FF',
  },
  authLogoBox: {
    width: 74,
    height: 74,
    borderRadius: 24,
    backgroundColor: '#FFFFFF',
    borderWidth: 2,
    borderColor: '#BFDBFE',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#2563EB',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.25,
    shadowRadius: 14,
    elevation: 6,
  },
  robotBeaconBadge: {
    position: 'absolute',
    top: -3,
    right: -3,
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#22C55E',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.4,
    shadowRadius: 4,
    elevation: 3,
  },
  robotBeaconDot: {
    width: 9,
    height: 9,
    borderRadius: 4.5,
    backgroundColor: '#22C55E',
  },
  authAppTitle: {
    fontSize: 26,
    fontWeight: '900',
    color: '#0F172A',
    letterSpacing: -0.5,
  },
  authSubtitleBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#DBEAFE',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 20,
    marginTop: 6,
  },
  authAppSubtitle: {
    fontSize: 9.5,
    fontWeight: '800',
    color: '#2563EB',
    letterSpacing: 0.8,
  },
  loginCardHeader: {
    marginBottom: 20,
  },
  authCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 28,
    padding: 22,
    borderWidth: 1.5,
    borderColor: '#F1F5F9',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.08,
    shadowRadius: 20,
    elevation: 5,
  },
  authCardTitle: {
    fontSize: 20,
    fontWeight: '900',
    color: '#0F172A',
    letterSpacing: -0.3,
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
  regHeaderContainer: {
    marginBottom: 20,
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

  // Auth Screen Top Language Bar
  authTopLangBar: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
    marginBottom: 6,
    paddingHorizontal: 4,
  },
  authServerPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#EFF6FF',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#BFDBFE',
    maxWidth: '52%',
  },
  authServerPillText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#1D4ED8',
  },
  authLangPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#EFF6FF',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#BFDBFE',
  },
  authLangPillText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#1D4ED8',
  },

  // Server Modal Styles
  serverModalCard: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.15,
    shadowRadius: 20,
    elevation: 8,
  },
  serverModalDesc: {
    fontSize: 12,
    color: '#64748B',
    lineHeight: 18,
    marginBottom: 14,
  },
  serverInputGroup: {
    marginBottom: 12,
  },
  presetLabel: {
    fontSize: 10,
    fontWeight: '800',
    color: '#64748B',
    marginBottom: 6,
    letterSpacing: 0.5,
  },
  presetRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 14,
  },
  presetPill: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  presetPillText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#334155',
  },
  serverPingBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 10,
    borderRadius: 12,
    marginBottom: 14,
  },
  serverPingBoxSuccess: {
    backgroundColor: '#DCFCE7',
    borderWidth: 1,
    borderColor: '#86EFAC',
  },
  serverPingBoxError: {
    backgroundColor: '#FEE2E2',
    borderWidth: 1,
    borderColor: '#FCA5A5',
  },
  serverPingText: {
    fontSize: 12,
    fontWeight: '700',
    flex: 1,
  },
  serverPingTextSuccess: {
    color: '#15803D',
  },
  serverPingTextError: {
    color: '#B91C1C',
  },
  serverActionRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 4,
  },
  serverTestBtn: {
    flex: 1,
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#BFDBFE',
    backgroundColor: '#EFF6FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  serverTestBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#2563EB',
  },
  serverSaveBtn: {
    flex: 1,
    height: 44,
    borderRadius: 12,
    backgroundColor: '#2563EB',
    alignItems: 'center',
    justifyContent: 'center',
  },
  serverSaveBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#FFFFFF',
  },

  // Language Selection Modal Styles
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.65)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  langModalCard: {
    width: '100%',
    maxWidth: 340,
    backgroundColor: '#FFFFFF',
    borderRadius: 28,
    padding: 22,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.25,
    shadowRadius: 20,
    elevation: 10,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 18,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  modalHeaderTitleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  langModalIconBox: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: '#EFF6FF',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0F172A',
  },
  modalCloseBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#F1F5F9',
    justifyContent: 'center',
    alignItems: 'center',
  },
  langOptionsList: {
    gap: 10,
  },
  langOptionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 14,
    borderRadius: 18,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    backgroundColor: '#F8FAFC',
  },
  langOptionItemActive: {
    borderColor: '#2563EB',
    backgroundColor: '#EFF6FF',
  },
  langOptionLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  langFlagCircle: {
    width: 40,
    height: 40,
    borderRadius: 14,
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  langFlagText: {
    fontSize: 22,
  },
  langNativeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  langNativeName: {
    fontSize: 14,
    fontWeight: '800',
    color: '#1E293B',
  },
  langNativeNameActive: {
    color: '#1D4ED8',
  },
  activeLangTag: {
    backgroundColor: '#2563EB',
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 6,
  },
  activeLangTagText: {
    fontSize: 8,
    fontWeight: '900',
    fontFamily: 'monospace',
    color: '#FFFFFF',
  },
  langSubName: {
    fontSize: 11,
    fontWeight: '500',
    color: '#64748B',
    marginTop: 2,
  },
  langRadioCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#CBD5E1',
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
  },
  langRadioCircleActive: {
    borderColor: '#2563EB',
    backgroundColor: '#2563EB',
  },
  // Auth divider
  authDividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 14,
    gap: 10,
  },
  authDividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: '#E2E8F0',
  },
  authDividerText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#94A3B8',
  },
  // Google sign in button
  googleLoginBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    borderRadius: 14,
    paddingVertical: 12,
    marginBottom: 8,
  },
  googleLoginBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#1E293B',
  },
  // Register Account Badge
  accountTypeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#EFF6FF',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#DBEAFE',
  },
  accountTypeBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#2563EB',
  },
  // OTP Screen Styles
  otpHeaderIconBox: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#EFF6FF',
    alignSelf: 'center',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#DBEAFE',
  },
  otpEmailBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'center',
    gap: 6,
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  otpEmailText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#1E293B',
  },
  otpInputField: {
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: 6,
    textAlign: 'center',
  },
  otpResendContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 16,
    gap: 6,
  },
  cooldownBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  cooldownText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748B',
  },
  resendBtn: {
    paddingVertical: 4,
    paddingHorizontal: 6,
  },
  // Modal Cards
  actionModalCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 20,
    width: '100%',
    maxWidth: 420,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.15,
    shadowRadius: 20,
    elevation: 8,
  },
  modalDesc: {
    fontSize: 13,
    color: '#64748B',
    lineHeight: 18,
    marginBottom: 16,
  },
  modalInput: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 14,
    color: '#0F172A',
  },
  modalTextArea: {
    minHeight: 80,
    textAlignVertical: 'top',
  },
  modalPrimaryBtn: {
    backgroundColor: '#2563EB',
    borderRadius: 14,
    paddingVertical: 13,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 8,
  },
  modalPrimaryBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  // Settings Account Status Row
  accountStatusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  statusIndicatorBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#ECFDF5',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  statusIndicatorText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#059669',
  },
  accountPhoneText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748B',
  },
  memberInfoGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  memberInfoItem: {
    width: '48%',
    backgroundColor: '#F8FAFC',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  memberInfoLabel: {
    fontSize: 8,
    fontWeight: '800',
    color: '#94A3B8',
    letterSpacing: 0.4,
    marginBottom: 3,
  },
  memberInfoValue: {
    fontSize: 11,
    fontWeight: '800',
    color: '#1E293B',
  },
});

export default function App() {
  return (
    <SafeAreaProvider>
      <MobileApp />
    </SafeAreaProvider>
  );
}
