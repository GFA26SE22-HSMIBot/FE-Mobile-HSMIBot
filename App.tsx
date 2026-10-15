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
  Platform,
  Modal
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
  EyeOff,
  X
} from 'lucide-react-native';
import { useAppTranslation, SupportedLanguage } from './src/i18n';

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
  
  // Production i18n Integration
  const { t, currentLang, isVI, changeLanguage, supportedLanguages } = useAppTranslation();
  const [showLangModal, setShowLangModal] = useState<boolean>(false);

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
      Alert.alert(t('auth.loginErrorTitle'), t('auth.loginErrorMsg'));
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

    const newName = regFullName.trim();
    const newEmail = regEmail.trim().toLowerCase();
    setRole('admin');
    setUserName(newName);
    setUserEmail(newEmail);
    setIsAuthenticated(true);
    setActiveTab('home');
    Alert.alert(t('auth.registerSuccessTitle'), t('auth.registerSuccessMsg', { name: newName }));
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
                      {role === 'admin' ? t('common.roles.adminShort') : t('common.roles.memberShort')}
                    </Text>
                  </View>
                </View>
              </View>

              {/* Role Switcher Test Bar inside Settings */}
              <View style={styles.rolePreviewContainer}>
                <Text style={styles.rolePreviewLabel}>{t('settings.testMode')}</Text>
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
                onPress={() => {
                  if (role === 'admin') {
                    Alert.alert(t('settings.membersAlertAdminTitle'), t('settings.membersAlertAdminMsg'));
                  } else {
                    Alert.alert(t('settings.membersAlertLimitedTitle'), t('settings.membersAlertLimitedMsg'));
                  }
                }}
              >
                <View style={[styles.settingsIconBox, { backgroundColor: '#F3E8FF' }]}>
                  <Users size={18} color="#9333EA" />
                </View>
                <View style={styles.settingsItemContent}>
                  <Text style={styles.settingsItemTitle}>{t('settings.membersTitle')}</Text>
                  <Text style={styles.settingsItemSub}>
                    {role === 'admin' ? t('settings.membersSubAdmin') : t('settings.membersSubLimited')}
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
                    onPress={() => {
                      const next = !awayMode;
                      setAwayMode(next);
                      Alert.alert(t('settings.awayModeAlertTitle'), next ? t('settings.awayModeAlertOnMsg') : t('settings.awayModeAlertOffMsg'));
                    }}
                  >
                    <View style={[styles.switchThumb, awayMode ? styles.switchThumbActive : styles.switchThumbInactive]} />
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
                onPress={() => Alert.alert(t('settings.personalInfoAlertTitle'), t('settings.personalInfoAlertMsg', { name: role === 'admin' ? 'Luan H. Bao Khang' : 'Bảo Châu', email: userEmail }))}
              >
                <View style={[styles.settingsIconBox, { backgroundColor: '#EFF6FF' }]}>
                  <User size={18} color="#2563EB" />
                </View>
                <View style={styles.settingsItemContent}>
                  <Text style={styles.settingsItemTitle}>{t('settings.personalInfoTitle')}</Text>
                  <Text style={styles.settingsItemSub}>{t('settings.personalInfoSub')}</Text>
                </View>
                <ChevronRight size={18} color="#94A3B8" />
              </TouchableOpacity>

              {/* Change Password */}
              <TouchableOpacity 
                style={styles.settingsItem}
                onPress={() => Alert.alert(t('settings.changePasswordAlertTitle'), t('settings.changePasswordAlertMsg'))}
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
              onPress={() => {
                Alert.alert(
                  t('settings.logoutConfirmTitle'),
                  t('settings.logoutConfirmMsg'),
                  [
                    { text: t('common.buttons.cancel'), style: 'cancel' },
                    { 
                      text: t('settings.logoutBtn'), 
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
              <Text style={styles.logoutBtnText}>{t('settings.logoutBtn')}</Text>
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
              {activeTab === 'camera' && t('camera.title')}
              {activeTab === 'map' && t('map.title')}
              {activeTab === 'incidents' && t('incidents.title')}
            </Text>
            <View style={styles.devTag}>
              <Text style={styles.devTagText}>{t('common.underDev.badge')}</Text>
            </View>
            <Text style={styles.placeholderSub}>
              {t('common.underDev.description')}
            </Text>
          </View>
        );
    }
  };

  const renderLoginScreen = () => (
    <ScrollView contentContainerStyle={styles.authScrollContainer} showsVerticalScrollIndicator={false}>
      {/* Top Language Switcher Bar on Auth Screen */}
      <View style={styles.authTopLangBar}>
        <TouchableOpacity 
          style={styles.authLangPill}
          onPress={() => setShowLangModal(true)}
        >
          <Globe size={14} color="#2563EB" />
          <Text style={styles.authLangPillText}>
            {isVI ? '🇻🇳 Tiếng Việt' : '🇺🇸 English'}
          </Text>
        </TouchableOpacity>
      </View>

      {/* Top Branding */}
      <View style={styles.authBrandHeader}>
        <View style={styles.authLogoBox}>
          <Bot size={34} color="#2563EB" />
        </View>
        <Text style={styles.authAppTitle}>HSMIBot</Text>
        <Text style={styles.authAppSubtitle}>{t('common.appSubtitle')}</Text>
      </View>

      {/* Login Card */}
      <View style={styles.authCard}>
        <Text style={styles.authCardTitle}>{t('auth.loginTitle')}</Text>
        <Text style={styles.authCardDesc}>{t('auth.loginDesc')}</Text>

        {/* Quick Fill Demo Box */}
        <View style={styles.quickFillContainer}>
          <Text style={styles.quickFillLabel}>{t('auth.quickFillLabel')}</Text>
          <View style={styles.quickFillRow}>
            <TouchableOpacity 
              style={[styles.quickFillBtn, loginEmail.includes('khang') && styles.quickFillBtnActive]}
              onPress={() => handleQuickFill('admin')}
            >
              <ShieldCheck size={14} color={loginEmail.includes('khang') ? '#1D4ED8' : '#64748B'} />
              <Text style={[styles.quickFillBtnText, loginEmail.includes('khang') && styles.quickFillBtnTextActive]}>
                {t('auth.quickFillAdmin')}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity 
              style={[styles.quickFillBtn, loginEmail.includes('chau') && styles.quickFillBtnActive]}
              onPress={() => handleQuickFill('member')}
            >
              <User size={14} color={loginEmail.includes('chau') ? '#6D28D9' : '#64748B'} />
              <Text style={[styles.quickFillBtnText, loginEmail.includes('chau') && styles.quickFillBtnTextActiveMember]}>
                {t('auth.quickFillMember')}
              </Text>
            </TouchableOpacity>
          </View>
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
          <Text style={styles.authPrimaryBtnText}>{t('auth.loginButton')}</Text>
          <ArrowRight size={18} color="#FFFFFF" />
        </TouchableOpacity>

        {/* Switch to Register */}
        <View style={styles.authFooterRow}>
          <Text style={styles.authFooterText}>{t('auth.noAccountPrompt')} </Text>
          <TouchableOpacity onPress={() => setAuthScreen('register')}>
            <Text style={styles.authLinkText}>{t('auth.registerNowLink')}</Text>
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
        <Text style={styles.guestDemoText}>{t('settings.guestDemoBtn')}</Text>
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
        <Text style={styles.regBackBtnText}>{t('settings.backToLogin')}</Text>
      </TouchableOpacity>

      {/* Register Card */}
      <View style={styles.authCard}>
        <View style={styles.regHeaderBadgeRow}>
          <Text style={styles.authCardTitle}>{t('auth.registerTitle')}</Text>
          <View style={styles.adminOnlyBadge}>
            <ShieldCheck size={12} color="#1D4ED8" />
            <Text style={styles.adminOnlyBadgeText}>{t('common.roles.adminShort')}</Text>
          </View>
        </View>
        <Text style={styles.authCardDesc}>
          {t('auth.registerDesc')}
        </Text>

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
            />
          </View>
        </View>

        {/* Robot Pairing Code */}
        <View style={styles.inputGroup}>
          <Text style={styles.inputLabel}>{t('auth.robotCodeLabel')}</Text>
          <View style={styles.inputWrapper}>
            <Cpu size={18} color="#64748B" />
            <TextInput 
              style={styles.inputField}
              placeholder={t('auth.robotCodePlaceholder')}
              placeholderTextColor="#94A3B8"
              value={regRobotCode}
              onChangeText={setRegRobotCode}
              autoCapitalize="characters"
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
            {t('auth.agreeTerms')}
          </Text>
        </TouchableOpacity>

        {/* Submit Register Button */}
        <TouchableOpacity 
          style={styles.authPrimaryBtn}
          onPress={handleRegister}
          activeOpacity={0.85}
        >
          <Text style={styles.authPrimaryBtnText}>{t('auth.registerButton')}</Text>
          <CheckCircle2 size={18} color="#FFFFFF" />
        </TouchableOpacity>

        {/* Switch back to Login */}
        <View style={styles.authFooterRow}>
          <Text style={styles.authFooterText}>{t('auth.alreadyAccountPrompt')} </Text>
          <TouchableOpacity onPress={() => setAuthScreen('login')}>
            <Text style={styles.authLinkText}>{t('auth.loginNowLink')}</Text>
          </TouchableOpacity>
        </View>
      </View>
    </ScrollView>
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
        {renderLanguageModal()}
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

  // Auth Screen Language Switcher
  authTopLangBar: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    marginBottom: 10,
    paddingHorizontal: 4,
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
});
