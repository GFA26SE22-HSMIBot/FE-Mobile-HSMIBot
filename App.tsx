import React, { useState, useEffect, useRef, useCallback } from 'react';
import * as WebBrowser from 'expo-web-browser';
import * as Google from 'expo-auth-session/providers/google';
import {
  exchangeCodeAsync,
  type AuthRequest,
  type AuthSessionResult,
} from 'expo-auth-session';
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
import Svg, { Path } from 'react-native-svg';
import * as Notifications from 'expo-notifications';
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
  Server,
  Wifi,
  WifiOff,
  CheckCheck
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
import { AwayModeView, HouseDetail, HouseInvitationView, MemberView, houseApi } from './src/services/houseApi';
import { houseFromAcceptedInvitation, selectHouseContext } from './src/services/houseSelection';
import { HouseMembersModal } from './src/components/house/HouseMembersModal';
import { HouseInvitationsModal } from './src/components/house/HouseInvitationsModal';
import { useHouseReadAccess } from './src/components/house/useHouseReadAccess';
import { HouseAccessNotice } from './src/components/common/HouseAccessNotice';
import { AlertsPanel } from './src/components/alerts/AlertsPanel';
import { OverviewPanel } from './src/components/overview/OverviewPanel';
import { StreamPanel } from './src/components/stream/StreamPanel';
import { MissionWorkspace } from './src/components/missions/MissionWorkspace';
import { ToastProvider, toast } from './src/components/common/ToastHost';
import { runtimeApi } from './src/services/runtimeApi';
import { alertApi, AlertItem } from './src/services/alertApi';
import { parseBackendDate } from './src/utils/dateTime';
import {
  googleAndroidRedirectUri,
  googleAuthConfig,
  googleClientIdFallback,
  hasGoogleAuthConfig,
} from './src/services/googleAuthConfig';

WebBrowser.maybeCompleteAuthSession();

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

export type UserRole = 'admin' | 'member'; // admin = Homeowner / Gia chủ, member = Family Member / Thành viên
export type MobileTab = 'overview' | 'stream' | 'workflow' | 'alerts' | 'settings';

const GoogleLogoIcon = () => (
  <Svg width={20} height={20} viewBox="0 0 24 24">
    <Path
      d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
      fill="#4285F4"
    />
    <Path
      d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      fill="#34A853"
    />
    <Path
      d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
      fill="#FBBC05"
    />
    <Path
      d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
      fill="#EA4335"
    />
  </Svg>
);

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
  const [activeTab, setActiveTab] = useState<MobileTab>('overview');
  const [unreadAlertsCount, setUnreadAlertsCount] = useState<number>(0);
  const [robotConnected, setRobotConnected] = useState<boolean>(false);
  const [inDetailScreen, setInDetailScreen] = useState<boolean>(false);
  const [markAllAlertSignal, setMarkAllAlertSignal] = useState<number>(0);
  const [focusAlert, setFocusAlert] = useState<AlertItem | null>(null);
  const [incomingBannerAlert, setIncomingBannerAlert] = useState<AlertItem | null>(null);
  const lastSeenAlertIdRef = useRef<number | null>(null);
  const houseLoadSeqRef = useRef(0);
  const houseSessionRef = useRef(0);
  const selectedHouseIdRef = useRef<number | null>(null);
  const bannerTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const bannerAnim = useRef(new Animated.Value(-96)).current;
  const tabFade = useRef(new Animated.Value(1)).current;
  const tabSlide = useRef(new Animated.Value(0)).current;

  const selectTab = (nextTab: MobileTab) => {
    if (nextTab === activeTab) return;
    setInDetailScreen(false);
    tabFade.setValue(0.35);
    tabSlide.setValue(10);
    setActiveTab(nextTab);
    Animated.parallel([
      Animated.timing(tabFade, {
        toValue: 1,
        duration: 200,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.spring(tabSlide, {
        toValue: 0,
        friction: 9,
        tension: 90,
        useNativeDriver: true,
      }),
    ]).start();
  };
  const [userName, setUserName] = useState<string>('HSMIBot User');
  const [userEmail, setUserEmail] = useState<string>('');
  const [userPhone, setUserPhone] = useState<string>('');
  const [userAvatar, setUserAvatar] = useState<string>('https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=120&auto=format&fit=crop&q=80');

  // House context and real membership data
  const [myHouses, setMyHouses] = useState<HouseDetail[]>([]);
  const [selectedHouse, setSelectedHouse] = useState<HouseDetail | null>(null);
  const [showHousePicker, setShowHousePicker] = useState(false);
  const displayedHouseId = selectedHouse?.house.houseId ?? null;
  const updateUnreadCount = useCallback((count: number) => {
    if (selectedHouseIdRef.current === displayedHouseId) setUnreadAlertsCount(count);
  }, [displayedHouseId]);
  // Quyền UI suy ra duy nhất từ membership của nhà đang chọn (OWNER -> admin, còn lại -> member).
  const role: UserRole = selectedHouse?.membership?.role === 'OWNER' ? 'admin' : 'member';
  const { live: liveAccess, history: historyAccess, media: mediaAccess, retryAccess } = useHouseReadAccess(
    isAuthenticated ? displayedHouseId : null,
    isAuthenticated ? selectedHouse?.membership.role : undefined,
    activeTab,
  );
  const [houseMembers, setHouseMembers] = useState<MemberView[]>([]);
  const [isHouseLoading, setIsHouseLoading] = useState(false);
  const [showMembersModal, setShowMembersModal] = useState(false);
  const [renameMemberTarget, setRenameMemberTarget] = useState<MemberView | null>(null);
  const [renameMemberName, setRenameMemberName] = useState('');
  const [showInviteMemberModal, setShowInviteMemberModal] = useState(false);
  const [inviteMemberEmail, setInviteMemberEmail] = useState('');
  const [showInvitationsModal, setShowInvitationsModal] = useState(false);
  const [receivedInvitations, setReceivedInvitations] = useState<HouseInvitationView[]>([]);
  const [sentInvitations, setSentInvitations] = useState<HouseInvitationView[]>([]);
  const [isInvitationsLoading, setIsInvitationsLoading] = useState(false);
  const [busyInvitationId, setBusyInvitationId] = useState<number | null>(null);

  const [googleRequest, , googlePromptAsync] = Google.useIdTokenAuthRequest({
    // Native uses Code + PKCE and exchanges for id_token; Web returns id_token directly.
    webClientId: googleAuthConfig.webClientId || googleClientIdFallback,
    androidClientId: googleAuthConfig.androidClientId || googleClientIdFallback,
    iosClientId: googleAuthConfig.iosClientId || googleClientIdFallback,
    redirectUri: Platform.OS === 'android' ? googleAndroidRedirectUri : undefined,
    selectAccount: true,
    shouldAutoExchangeCode: false,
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
    setUserName(profile.name);
    setUserEmail(profile.email);
    setUserPhone(profile.phone);
    setUserAvatar(profile.avatar);
  };

  const loadInvitations = async (houseOverride?: HouseDetail | null) => {
    const seq = houseLoadSeqRef.current;
    const targetHouse = houseOverride === undefined ? selectedHouse : houseOverride;
    setIsInvitationsLoading(true);
    try {
      const canOwnerList = Boolean(targetHouse && targetHouse.membership.role === 'OWNER');
      const [receivedRes, sentRes] = await Promise.allSettled([
        houseApi.listMyInvitations('PENDING', 0, 20),
        canOwnerList && targetHouse
          ? houseApi.listHouseInvitations(targetHouse.house.houseId, 'PENDING', 0, 50)
          : Promise.resolve(null),
      ]);
      if (seq !== houseLoadSeqRef.current) return;
      if (receivedRes.status === 'fulfilled') {
        setReceivedInvitations(receivedRes.value?.items || []);
      }
      if (sentRes.status === 'fulfilled') {
        setSentInvitations(sentRes.value?.items || []);
      } else if (!canOwnerList) {
        setSentInvitations([]);
      }
    } finally {
      if (seq === houseLoadSeqRef.current) {
        setIsInvitationsLoading(false);
      }
    }
  };

  const activateHouse = (house: HouseDetail | null) => {
    const houseId = house?.house.houseId ?? null;
    if (selectedHouseIdRef.current !== houseId) {
      selectedHouseIdRef.current = houseId;
      setHouseMembers([]);
      setAwayModeConfig(null);
      setAwayMode(false);
      setSentInvitations([]);
      setFocusAlert(null);
      lastSeenAlertIdRef.current = null;
      setIncomingBannerAlert(null);
      setUnreadAlertsCount(0);
      setRobotConnected(false);
    }
    setSelectedHouse(house);
  };

  const loadHouseContext = async ({ accountId = userAccount?.accountId, preferredHouse }: {
    accountId?: number;
    preferredHouse?: HouseDetail;
  } = {}) => {
    const seq = ++houseLoadSeqRef.current;
    const serverUrl = getApiBaseUrl();
    setIsInvitationsLoading(false);
    setIsHouseLoading(true);
    if (preferredHouse) {
      activateHouse(preferredHouse);
      if (accountId !== undefined) {
        void authStorage.setSelectedHouseId(accountId, serverUrl, preferredHouse.house.houseId);
      }
    }
    try {
      const [housesRes, myInvitesRes, savedHouseId] = await Promise.allSettled([
        houseApi.listMyHouses(0, 50),
        houseApi.listMyInvitations('PENDING', 0, 20),
        selectedHouseIdRef.current === null && accountId !== undefined
          ? authStorage.getSelectedHouseId(accountId, serverUrl)
          : Promise.resolve(null),
      ]);
      if (seq !== houseLoadSeqRef.current) return;
      if (myInvitesRes.status === 'fulfilled') {
        setReceivedInvitations(myInvitesRes.value?.items || []);
      }
      const previousHouseId = selectedHouseIdRef.current ??
        (savedHouseId.status === 'fulfilled' ? savedHouseId.value : null);
      let houses = housesRes.status === 'fulfilled' ? housesRes.value.items : [];
      let confirmedHouse = preferredHouse;
      if (!confirmedHouse && previousHouseId !== null &&
        !houses.some(({ house }) => house.houseId === previousHouseId) &&
        housesRes.status === 'fulfilled' && housesRes.value.totalPages > 1) {
        confirmedHouse = await houseApi.getHouse(previousHouseId).catch(() => undefined);
      }
      if (seq !== houseLoadSeqRef.current) return;
      if (housesRes.status !== 'fulfilled' && !confirmedHouse) throw housesRes.reason;
      if (housesRes.status !== 'fulfilled') {
        // The accepted or explicitly selected house is already available. Keep the other known houses.
        houses = myHouses.filter(({ house }) => house.houseId !== confirmedHouse?.house.houseId);
      }
      const { houses: availableHouses, current } = selectHouseContext(houses, previousHouseId, confirmedHouse);
      setMyHouses(availableHouses);
      activateHouse(current);
      if (current) {
        // Quyền UI suy ra tự động từ selectedHouse.membership.role.
        const isOwner = current.membership.role === 'OWNER';
        const [membersRes, awayRes, sentInvitesRes] = await Promise.allSettled([
          houseApi.listHouseMembers(current.house.houseId, 'ACTIVE', 0, 50),
          houseApi.getAwayMode(current.house.houseId),
          isOwner
            ? houseApi.listHouseInvitations(current.house.houseId, 'PENDING', 0, 50)
            : Promise.resolve(null),
        ]);
        if (seq !== houseLoadSeqRef.current) return;
        if (membersRes.status === 'fulfilled') {
          setHouseMembers(membersRes.value?.items || []);
        } else {
          setHouseMembers([]);
        }
        if (awayRes.status === 'fulfilled') {
          setAwayModeConfig(awayRes.value);
          setAwayMode(Boolean(awayRes.value?.configuration?.enabled));
        } else {
          // Do not block the rest of the app if an older Backend has no away-mode data yet.
          setAwayModeConfig(null);
          console.warn('Failed to load away mode', awayRes.reason?.message || awayRes.reason);
        }
        if (sentInvitesRes.status === 'fulfilled') {
          setSentInvitations(sentInvitesRes.value?.items || []);
        } else if (!isOwner) {
          setSentInvitations([]);
        }
      } else {
        setHouseMembers([]);
        setAwayModeConfig(null);
        setSentInvitations([]);
      }
    } catch (error: any) {
      if (seq !== houseLoadSeqRef.current) return;
      console.warn('Failed to load house context', error?.message || error);
    } finally {
      if (seq === houseLoadSeqRef.current) {
        setIsHouseLoading(false);
      }
    }
  };

  useEffect(() => {
    const houseId = displayedHouseId;
    if (!isAuthenticated || !houseId) {
      setRobotConnected(false);
      return;
    }
    let cancelled = false;
    const checkRobot = async () => {
      try {
        const list = await runtimeApi.robotStatuses(houseId);
        if (!cancelled && selectedHouseIdRef.current === houseId) {
          setRobotConnected(list.some((r) => Boolean(r.online)));
        }
      } catch {
        if (!cancelled && selectedHouseIdRef.current === houseId) setRobotConnected(false);
      }
    };
    void checkRobot();
    const timer = setInterval(() => void checkRobot(), 8000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [displayedHouseId, isAuthenticated]);

  // YouTube/Facebook-style Live In-App Alert Banner when Robot sends a new alert
  useEffect(() => {
    const houseId = displayedHouseId;
    if (!isAuthenticated || !houseId || historyAccess === 'denied') {
      lastSeenAlertIdRef.current = null;
      setIncomingBannerAlert(null);
      setUnreadAlertsCount(0);
      return;
    }
    if (historyAccess !== 'allowed') return;

    if (Platform.OS !== 'web') {
      void (async () => {
        try {
          await Notifications.requestPermissionsAsync();
          if (Platform.OS === 'android') {
            await Notifications.setNotificationChannelAsync('hsmibot-alerts', {
              name: 'HSMIBot Alerts',
              importance: Notifications.AndroidImportance.HIGH,
              // Expo uses the Android system sound when the channel omits this option.
            });
          }
        } catch {
          // Ignore permission setup errors in unsupported environments
        }
      })();
    }

    let cancelled = false;
    const dismissBanner = () => {
      Animated.timing(bannerAnim, {
        toValue: -96,
        duration: 220,
        useNativeDriver: true,
      }).start(() => {
        if (!cancelled && selectedHouseIdRef.current === houseId) setIncomingBannerAlert(null);
      });
    };

    const pollAlerts = async () => {
      try {
        const res = await alertApi.listAlerts({
          houseId,
          unread: true,
          page: 0,
          size: 5,
          sort: 'createdAt,desc',
        });
        if (cancelled || selectedHouseIdRef.current !== houseId) return;

        setUnreadAlertsCount(res.totalElements ?? res.content.length);
        const newest = res.content[0];
        if (!newest) {
          if (lastSeenAlertIdRef.current === null) lastSeenAlertIdRef.current = 0;
          return;
        }

        if (lastSeenAlertIdRef.current === null) {
          lastSeenAlertIdRef.current = newest.id;
          return;
        }

        if (newest.id > lastSeenAlertIdRef.current) {
          lastSeenAlertIdRef.current = newest.id;
          setIncomingBannerAlert(newest);
          bannerAnim.setValue(-96);
          Animated.spring(bannerAnim, {
            toValue: 0,
            friction: 8,
            tension: 70,
            useNativeDriver: true,
          }).start();

          if (Platform.OS !== 'web') {
            void Notifications.scheduleNotificationAsync({
              content: {
                title: newest.title,
                body: newest.message,
                sound: 'default',
                data: { alertId: newest.id },
              },
              trigger: null,
            }).catch(() => {});
          }

          if (bannerTimerRef.current) clearTimeout(bannerTimerRef.current);
          bannerTimerRef.current = setTimeout(dismissBanner, 3500);
        }
      } catch {
        // Ignore silent background polling failure
      }
    };

    void pollAlerts();
    const timer = setInterval(() => void pollAlerts(), 6000);
    return () => {
      cancelled = true;
      clearInterval(timer);
      if (bannerTimerRef.current) clearTimeout(bannerTimerRef.current);
    };
  }, [bannerAnim, displayedHouseId, historyAccess, isAuthenticated]);

  const handleAwayModeToggle = async () => {
    if (!selectedHouse || isSavingAwayMode) return;

    const houseId = selectedHouse.house.houseId;
    const nextEnabled = !awayMode;
    const previousEnabled = awayMode;
    setAwayMode(nextEnabled);
    setIsSavingAwayMode(true);

    try {
      const currentConfig = awayModeConfig || await houseApi.getAwayMode(houseId);
      const updated = await houseApi.updateAwayMode(
        houseId,
        { ...currentConfig.configuration, enabled: nextEnabled },
      );
      if (selectedHouseIdRef.current !== houseId) return;
      setAwayModeConfig(updated);
      setAwayMode(Boolean(updated?.configuration?.enabled));
      toast.success(
        nextEnabled ? t('common.toast.awayModeOn') : t('common.toast.awayModeOff'),
        t('settings.awayModeAlertTitle')
      );
    } catch (error: any) {
      if (selectedHouseIdRef.current !== houseId) return;
      setAwayMode(previousEnabled);
      toast.error(
        error?.message || (isVI ? 'Không thể lưu chế độ vắng nhà lên máy chủ.' : 'Could not save Away Mode to server.'),
        t('common.toast.error')
      );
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
          if (acc.systemRole === 'ADMIN') {
            await authApi.logout().catch(() => {});
            await authStorage.clearAll();
            setIsAuthenticated(false);
            return;
          }
          applyAccount(acc);
          setIsHouseLoading(true);
          setIsAuthenticated(true);
          void loadHouseContext({ accountId: acc.accountId });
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
      if (account.systemRole === 'ADMIN') {
        await authApi.logout().catch(() => {});
        throw new Error(
          isVI
            ? 'Tài khoản quản trị (Admin) chỉ được đăng nhập trên Web.'
            : 'Admin accounts can only sign in on the Web portal.'
        );
      }

      applyAccount(account);
      setIsHouseLoading(true);
      setIsAuthenticated(true);
      setActiveTab('overview');
      void loadHouseContext({ accountId: account.accountId });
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

  // Exchange authorization code (PKCE) or read implicit ID token for backend verification.
  const resolveGoogleIdToken = async (
    result: AuthSessionResult,
    request: AuthRequest | null,
    clientId: string | undefined
  ): Promise<string | undefined> => {
    if (result.type !== 'success') return undefined;
    if (result.params?.id_token) return result.params.id_token;
    if (result.params?.code && request && clientId) {
      const tokenRes = await exchangeCodeAsync(
        {
          clientId,
          code: result.params.code,
          redirectUri: request.redirectUri,
          extraParams: request.codeVerifier
            ? { code_verifier: request.codeVerifier }
            : undefined,
        },
        Google.discovery
      );
      return tokenRes.idToken;
    }
    return undefined;
  };

  // Handle Google OAuth login and exchange the returned ID token with the BE.
  const handleGoogleLogin = async () => {
    const platformClientId = Platform.select({
      android: googleAuthConfig.androidClientId,
      ios: googleAuthConfig.iosClientId,
      default: googleAuthConfig.webClientId,
    });
    if (!hasGoogleAuthConfig || !platformClientId) {
      toast.warning(
        isVI
          ? 'App chưa có Google Client ID. Vui lòng kiểm tra cấu hình .env.'
          : 'Google Client ID is not configured in .env.',
        'Google Sign-In'
      );
      return;
    }
    if (!googleRequest) {
      toast.warning(
        isVI ? 'Google Sign-In chưa sẵn sàng. Vui lòng thử lại.' : 'Google Sign-In is not ready yet.',
        'Google Sign-In'
      );
      return;
    }

    setIsAuthLoading(true);
    try {
      const result = await googlePromptAsync();
      if (result.type !== 'success') {
        if (result.type !== 'cancel' && result.type !== 'dismiss') {
          toast.error(
            isVI ? 'Không thể hoàn tất xác thực Google.' : 'Google authentication failed.',
            'Google Sign-In'
          );
        }
        return;
      }

      const token = await resolveGoogleIdToken(result, googleRequest, platformClientId);
      if (!token) {
        throw new Error(isVI ? 'Google không trả về ID token.' : 'Google did not return an ID token.');
      }

      const { account } = await authApi.loginWithGoogle(token);
      if (account.systemRole === 'ADMIN') {
        await authApi.logout().catch(() => {});
        throw new Error(
          isVI
            ? 'Tài khoản quản trị (Admin) chỉ được đăng nhập trên Web.'
            : 'Admin accounts can only sign in on the Web portal.'
        );
      }
      applyAccount(account);
      setIsHouseLoading(true);
      setIsAuthenticated(true);
      setActiveTab('overview');
      void loadHouseContext({ accountId: account.accountId });
      toast.success(
        isVI ? 'Đăng nhập Google thành công.' : 'Signed in with Google.',
        isVI ? 'Thành công' : 'Success'
      );
    } catch (err: any) {
      toast.error(
        err.message || (isVI ? 'Không thể đăng nhập bằng Google.' : 'Google Sign-In failed.'),
        'Google Sign-In'
      );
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
      toast.error(isVI ? 'Họ và tên không được để trống.' : 'Full name cannot be empty.', t('common.toast.error'));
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
      toast.success(t('common.toast.profileUpdated'), t('common.toast.success'));
    } catch (e: any) {
      toast.error(e.message || (isVI ? 'Cập nhật thông tin thất bại.' : 'Profile update failed.'), t('common.toast.error'));
    } finally {
      setIsSavingProfile(false);
    }
  };

  // Handle Save Password Change
  const handleSavePassword = async () => {
    if (!currentPwd || !newPwd) {
      toast.error(isVI ? 'Vui lòng nhập mật khẩu hiện tại và mật khẩu mới.' : 'Please enter current and new password.', t('common.toast.error'));
      return;
    }
    if (newPwd.length < 8) {
      toast.error(isVI ? 'Mật khẩu mới phải có tối thiểu 8 ký tự.' : 'New password must be at least 8 characters.', t('common.toast.error'));
      return;
    }
    if (newPwd !== confirmNewPwd) {
      toast.error(isVI ? 'Xác nhận mật khẩu mới không khớp.' : 'Password confirmation does not match.', t('common.toast.error'));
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
      toast.success(msg || t('common.toast.passwordChanged'), t('common.toast.success'));
      await performLocalLogout();
    } catch (e: any) {
      toast.error(e.message || (isVI ? 'Đổi mật khẩu thất bại.' : 'Password change failed.'), t('common.toast.error'));
    } finally {
      setIsSavingPassword(false);
    }
  };

  // Handle Link Google Account
  const handleSaveLinkGoogle = async () => {
    if (!linkGooglePassword || !linkGoogleToken.trim()) {
      toast.error(
        isVI ? 'Vui lòng nhập mật khẩu hiện tại và Google ID Token.' : 'Please enter current password and Google ID Token.',
        t('common.toast.error')
      );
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
      toast.success(msg || t('common.toast.googleLinked'), t('common.toast.success'));
    } catch (e: any) {
      toast.error(e.message || (isVI ? 'Không thể liên kết Google.' : 'Failed to link Google account.'), t('common.toast.error'));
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
      toast.success(t('common.toast.memberRenamed'), t('common.toast.success'));
    } catch (error: any) {
      toast.error(
        error?.message || (isVI ? 'Đổi tên thành viên thất bại.' : 'Failed to rename member.'),
        t('common.toast.error')
      );
    }
  };

  const handleRemoveMember = (member: MemberView) => {
    if (!selectedHouse) return;
    Alert.alert(
      isVI ? 'Xóa thành viên' : 'Remove Member',
      isVI ? `Bạn có chắc muốn xóa ${member.displayName} khỏi nhà?` : `Remove ${member.displayName} from this house?`,
      [
        { text: t('common.buttons.cancel'), style: 'cancel' },
        {
          text: t('common.buttons.delete'),
          style: 'destructive',
          onPress: async () => {
            try {
              await houseApi.removeHouseMember(selectedHouse.house.houseId, member.houseMemberId);
              await loadHouseContext();
              toast.success(t('common.toast.memberRemoved'), t('common.toast.success'));
            } catch (error: any) {
              toast.error(
                error?.message || (isVI ? 'Xóa thành viên thất bại.' : 'Failed to remove member.'),
                t('common.toast.error')
              );
            }
          },
        },
      ]
    );
  };

  const handleLeaveHouse = () => {
    if (!selectedHouse) return;
    Alert.alert(
      isVI ? 'Rời nhà' : 'Leave House',
      isVI ? 'Bạn có chắc muốn rời khỏi nhà này?' : 'Are you sure you want to leave this house?',
      [
        { text: t('common.buttons.cancel'), style: 'cancel' },
        {
          text: isVI ? 'Rời nhà' : 'Leave',
          style: 'destructive',
          onPress: async () => {
            try {
              await houseApi.leaveHouse(selectedHouse.house.houseId);
              await loadHouseContext();
              setShowMembersModal(false);
              toast.info(t('common.toast.leftHouse'), t('common.toast.info'));
            } catch (error: any) {
              toast.error(
                error?.message || (isVI ? 'Thao tác thất bại.' : 'Failed to leave house.'),
                t('common.toast.error')
              );
            }
          },
        },
      ]
    );
  };

  const handleInviteMember = async () => {
    if (!selectedHouse || !inviteMemberEmail.trim()) return;
    try {
      await houseApi.inviteMember(selectedHouse.house.houseId, { email: inviteMemberEmail });
      setInviteMemberEmail('');
      setShowInviteMemberModal(false);
      toast.success(t('common.toast.inviteSent'), t('common.toast.success'));
      void loadInvitations();
    } catch (error: any) {
      toast.error(
        error?.message || (isVI ? 'Gửi lời mời thất bại.' : 'Failed to send invitation.'),
        t('common.toast.error')
      );
    }
  };

  const openInvitations = () => {
    setShowInvitationsModal(true);
    void loadInvitations();
  };

  const handleAcceptInvitation = async (invitation: HouseInvitationView) => {
    const session = houseSessionRef.current;
    setBusyInvitationId(invitation.invitationId);
    try {
      const accepted = await houseApi.acceptInvitation(invitation.invitationId);
      if (session !== houseSessionRef.current) return;
      setReceivedInvitations((invitations) =>
        invitations.filter((item) => item.invitationId !== accepted.invitation.invitationId)
      );
      setShowInvitationsModal(false);
      void loadHouseContext({ preferredHouse: houseFromAcceptedInvitation(accepted) });
      toast.success(
        isVI
          ? `Đã tham gia nhà "${accepted.invitation.houseName}".`
          : `Joined "${accepted.invitation.houseName}".`,
        t('common.toast.success')
      );
    } catch (error: any) {
      if (session !== houseSessionRef.current) return;
      toast.error(
        error?.message || (isVI ? 'Không thể chấp nhận lời mời.' : 'Failed to accept invitation.'),
        t('common.toast.error')
      );
    } finally {
      if (session === houseSessionRef.current) setBusyInvitationId(null);
    }
  };

  const handleRejectInvitation = (invitation: HouseInvitationView) => {
    Alert.alert(
      isVI ? 'Từ chối lời mời' : 'Decline Invitation',
      isVI
        ? `Bạn có chắc muốn từ chối lời mời tham gia "${invitation.houseName}"?`
        : `Decline the invitation to join "${invitation.houseName}"?`,
      [
        { text: t('common.buttons.cancel'), style: 'cancel' },
        {
          text: isVI ? 'Từ chối' : 'Decline',
          style: 'destructive',
          onPress: async () => {
            setBusyInvitationId(invitation.invitationId);
            try {
              await houseApi.rejectInvitation(invitation.invitationId);
              toast.info(
                isVI ? 'Đã từ chối lời mời.' : 'Invitation declined.',
                t('common.toast.info')
              );
              await loadInvitations();
            } catch (error: any) {
              toast.error(
                error?.message || (isVI ? 'Không thể từ chối lời mời.' : 'Failed to decline invitation.'),
                t('common.toast.error')
              );
            } finally {
              setBusyInvitationId(null);
            }
          },
        },
      ]
    );
  };

  const handleResendInvitation = async (invitation: HouseInvitationView) => {
    if (!selectedHouse) return;
    setBusyInvitationId(invitation.invitationId);
    try {
      await houseApi.resendInvitationEmail(selectedHouse.house.houseId, invitation.invitationId);
      toast.success(
        isVI ? `Đã gửi lại email tới ${invitation.invitedEmail}.` : `Resent invitation to ${invitation.invitedEmail}.`,
        t('common.toast.success')
      );
      await loadInvitations();
    } catch (error: any) {
      toast.error(
        error?.message || (isVI ? 'Không thể gửi lại email.' : 'Failed to resend email.'),
        t('common.toast.error')
      );
    } finally {
      setBusyInvitationId(null);
    }
  };

  const handleRevokeInvitation = (invitation: HouseInvitationView) => {
    if (!selectedHouse) return;
    Alert.alert(
      isVI ? 'Thu hồi lời mời' : 'Revoke Invitation',
      isVI
        ? `Thu hồi lời mời đã gửi tới ${invitation.invitedEmail}?`
        : `Revoke the invitation sent to ${invitation.invitedEmail}?`,
      [
        { text: t('common.buttons.cancel'), style: 'cancel' },
        {
          text: isVI ? 'Thu hồi' : 'Revoke',
          style: 'destructive',
          onPress: async () => {
            setBusyInvitationId(invitation.invitationId);
            try {
              await houseApi.revokeInvitation(selectedHouse.house.houseId, invitation.invitationId);
              toast.info(
                isVI ? 'Đã thu hồi lời mời.' : 'Invitation revoked.',
                t('common.toast.info')
              );
              await loadInvitations();
            } catch (error: any) {
              toast.error(
                error?.message || (isVI ? 'Không thể thu hồi lời mời.' : 'Failed to revoke invitation.'),
                t('common.toast.error')
              );
            } finally {
              setBusyInvitationId(null);
            }
          },
        },
      ]
    );
  };

  const performLocalLogout = async () => {
    houseSessionRef.current += 1;
    houseLoadSeqRef.current += 1;
    await authApi.logout().catch(() => {});
    setIsAuthenticated(false);
    setAuthScreen('login');
    setActiveTab('overview');
    setMyHouses([]);
    activateHouse(null);
    setShowHousePicker(false);
    setHouseMembers([]);
    setAwayModeConfig(null);
    setUnreadAlertsCount(0);
    setIsHouseLoading(false);
    setShowInvitationsModal(false);
    setReceivedInvitations([]);
    setSentInvitations([]);
    setIsInvitationsLoading(false);
    setBusyInvitationId(null);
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
          onPress: () => {
            void performLocalLogout();
          },
        },
      ]
    );
  };

  const renderContent = () => {
    switch (activeTab) {
      case 'overview':
        return (
          <OverviewPanel
            key={displayedHouseId}
            house={selectedHouse}
            houses={myHouses}
            houseLoading={isHouseLoading}
            historyAccess={historyAccess}
            onSelectHouse={(house) => void loadHouseContext({ preferredHouse: house })}
            onNavigateTab={(target) => selectTab(target)}
            onUnreadCountChange={updateUnreadCount}
            lang={isVI ? 'vi' : 'en'}
          />
        );

      case 'stream':
        return liveAccess !== 'allowed' ? (
          <HouseAccessNotice state={liveAccess} vi={isVI} onRetry={retryAccess} />
        ) : (
          <StreamPanel
            key={displayedHouseId}
            house={selectedHouse}
            lang={isVI ? 'vi' : 'en'}
            historyAccess={historyAccess}
            mediaAccess={mediaAccess}
            onRetryAccess={retryAccess}
            onOpenStrangerAlert={async (ev) => {
              const hid = selectedHouse?.house.houseId;
              if (!hid) {
                selectTab('alerts');
                return;
              }
              try {
                const res = await alertApi.listAlerts({
                  houseId: hid,
                  type: 'UNKNOWN_PERSON',
                  page: 0,
                  size: 20,
                  sort: 'createdAt,desc',
                });
                const list = res.content;
                const targetDate = parseBackendDate(ev.capturedAt);
                const targetMs = targetDate ? targetDate.getTime() : NaN;
                let chosen = list[0] ?? null;
                if (chosen && !Number.isNaN(targetMs)) {
                  let bestDiff = Infinity;
                  for (const a of list) {
                    const aDate = parseBackendDate(a.createdAt);
                    if (!aDate) continue;
                    const diff = Math.abs(aDate.getTime() - targetMs);
                    if (diff < bestDiff) {
                      bestDiff = diff;
                      chosen = a;
                    }
                  }
                }
                if (chosen && selectedHouseIdRef.current === hid) setFocusAlert(chosen);
              } catch {
                // Still navigate to alerts tab if lookup fails
              }
              if (selectedHouseIdRef.current === hid) selectTab('alerts');
            }}
          />
        );

      case 'workflow':
        return (
          <MissionWorkspace
            key={displayedHouseId}
            house={selectedHouse}
            houses={myHouses}
            onSelectHouse={(house) => void loadHouseContext({ preferredHouse: house })}
            lang={isVI ? 'vi' : 'en'}
            initialTab="workflows"
            historyAccess={historyAccess}
            mediaAccess={mediaAccess}
            onRetryAccess={retryAccess}
            onDetailChange={setInDetailScreen}
          />
        );

      case 'alerts':
        return historyAccess !== 'allowed' ? (
          <HouseAccessNotice state={historyAccess} vi={isVI} onRetry={retryAccess} />
        ) : (
          <AlertsPanel
            key={displayedHouseId}
            houseId={selectedHouse?.house.houseId}
            lang={isVI ? 'vi' : 'en'}
            mediaAccess={mediaAccess}
            onRetryAccess={retryAccess}
            onUnreadCountChange={updateUnreadCount}
            onDetailChange={setInDetailScreen}
            markAllSignal={markAllAlertSignal}
            focusAlert={focusAlert}
            onClearFocusAlert={() => setFocusAlert(null)}
          />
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
                      {!selectedHouse
                        ? isHouseLoading
                          ? isVI
                            ? 'Đang tải vai trò...'
                            : 'Loading role...'
                          : isVI
                          ? 'Chưa tham gia nhà'
                          : 'No house joined'
                        : role === 'admin'
                        ? t('common.roles.adminShort')
                        : t('common.roles.memberShort')}
                    </Text>
                  </View>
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
              {myHouses.length > 1 && (
                <TouchableOpacity style={styles.settingsItem} onPress={() => setShowHousePicker(true)}>
                  <View style={[styles.settingsIconBox, { backgroundColor: '#EFF6FF' }]}>
                    <Home size={18} color="#2563EB" />
                  </View>
                  <View style={styles.settingsItemContent}>
                    <Text style={styles.settingsItemTitle}>{isVI ? 'Nhà đang xem' : 'Current house'}</Text>
                    <Text style={styles.settingsItemSub}>{selectedHouse?.house.houseName}</Text>
                  </View>
                  <ChevronRight size={18} color="#94A3B8" />
                </TouchableOpacity>
              )}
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
                    {selectedHouse
                      ? `${selectedHouse.house.houseName} · ${t('common.houseMembers.count', { count: houseMembers.length })}`
                      : isVI
                      ? 'Chưa có nhà được liên kết'
                      : 'No house linked'}
                  </Text>
                </View>
                <ChevronRight size={18} color="#94A3B8" />
              </TouchableOpacity>

              {/* House Invitations */}
              <TouchableOpacity
                style={styles.settingsItem}
                onPress={openInvitations}
              >
                <View style={[styles.settingsIconBox, { backgroundColor: '#EFF6FF' }]}>
                  <Mail size={18} color="#2563EB" />
                </View>
                <View style={styles.settingsItemContent}>
                  <Text style={styles.settingsItemTitle}>
                    {isVI ? 'Lời mời vào nhà' : 'House Invitations'}
                  </Text>
                  <Text style={styles.settingsItemSub}>
                    {receivedInvitations.length > 0
                      ? isVI
                        ? `${receivedInvitations.length} lời mời đang chờ xác nhận`
                        : `${receivedInvitations.length} pending invitation(s)`
                      : selectedHouse?.membership.role === 'OWNER' && sentInvitations.length > 0
                      ? isVI
                        ? `${sentInvitations.length} lời mời đã gửi đang chờ`
                        : `${sentInvitations.length} pending sent invitation(s)`
                      : isVI
                      ? 'Xem và phản hồi lời mời tham gia nhà'
                      : 'View and respond to house invitations'}
                  </Text>
                </View>
                {receivedInvitations.length > 0 && (
                  <View style={styles.inviteCountBadge}>
                    <Text style={styles.inviteCountBadgeText}>
                      {receivedInvitations.length > 99 ? '99+' : receivedInvitations.length}
                    </Text>
                  </View>
                )}
                <ChevronRight size={18} color="#94A3B8" />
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
                  <Text style={styles.settingsItemTitle}>
                    {isVI ? 'Liên kết Google' : 'Link Google Account'}
                  </Text>
                  <Text style={styles.settingsItemSub}>
                    {isVI
                      ? 'Liên kết tài khoản Google để đăng nhập nhanh'
                      : 'Link your Google account for quick sign-in'}
                  </Text>
                </View>
                <ChevronRight size={18} color="#94A3B8" />
              </TouchableOpacity>
            </View>

            {/* 4. Application Preferences Section */}
            <Text style={styles.settingsSectionTitle}>{t('settings.appPreferencesSectionTitle')}</Text>
            <View style={styles.settingsGroup}>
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
    }
  };

  const renderLoginScreen = () => (
    <ScrollView
      contentContainerStyle={styles.authScrollContainer}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
    >
      {/* Top Language Switcher Bar */}
      <View style={[styles.authTopBarRow, { justifyContent: 'flex-end' }]}>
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

      {/* Compact Modern Branding Header */}
      <View style={styles.authBrandHeader}>
        <View style={styles.robotAvatarContainer}>
          <Animated.View
            style={[
              styles.robotPulseWave,
              {
                transform: [{ scale: pulseAnim }],
                opacity: pulseOpacity,
              },
            ]}
          />
          <Animated.View
            style={[
              styles.authLogoBox,
              { transform: [{ translateY: floatAnim }] },
            ]}
          >
            <Bot size={30} color="#2563EB" />
            <View style={styles.robotBeaconBadge}>
              <View style={styles.robotBeaconDot} />
            </View>
          </Animated.View>
        </View>

        <View style={styles.authBrandTextGroup}>
          <Text style={styles.authAppTitle}>HSMIBot</Text>
          <Text style={styles.authAppSubtitle} numberOfLines={1}>
            {t('common.appSubtitle')}
          </Text>
        </View>
      </View>

      {/* Sleek Login Card */}
      <View style={styles.authCard}>
        <View style={styles.loginCardHeader}>
          <Text style={styles.authCardTitle}>{t('auth.loginTitle')}</Text>
          <Text style={styles.loginCardSub}>
            {isVI ? 'Đăng nhập để giám sát & điều phối Robot' : 'Sign in to monitor & control your Robot'}
          </Text>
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

        {/* Google Sign In Button (Image 1 pill style) */}
        <TouchableOpacity 
          style={styles.googleLoginBtn}
          onPress={handleGoogleLogin}
          activeOpacity={0.85}
          disabled={isAuthLoading}
        >
          <View style={styles.googleIconWrap}>
            <GoogleLogoIcon />
          </View>
          <Text style={styles.googleLoginBtnText}>
            {isVI ? 'Tiếp tục với Google' : 'Continue with Google'}
          </Text>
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
      onRequestClose={() => { if (!isAuthLoading) setShowGoogleModal(false); }}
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
      onRequestClose={() => { if (!isSavingProfile) setShowEditProfileModal(false); }}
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
      onRequestClose={() => { if (!isSavingPassword) setShowChangePasswordModal(false); }}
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
      onRequestClose={() => { if (!isLinkingGoogle) setShowLinkGoogleModal(false); }}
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
              <Text style={styles.modalTitle}>
                {isVI ? 'Liên kết tài khoản Google' : 'Link Google Account'}
              </Text>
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
            {isVI
              ? 'Nhập mật khẩu hiện tại và xác thực bằng Google để liên kết vào tài khoản HSMIBot này.'
              : 'Enter your current password and authenticate with Google to link it to this account.'}
          </Text>

          <View style={styles.inputGroup}>
            <Text style={styles.inputLabel}>
              {isVI ? 'Mật khẩu tài khoản hiện tại *' : 'Current password *'}
            </Text>
            <TextInput 
              style={styles.modalInput}
              placeholder={isVI ? 'Nhập mật khẩu tài khoản' : 'Enter current password'}
              placeholderTextColor="#94A3B8"
              value={linkGooglePassword}
              onChangeText={setLinkGooglePassword}
              secureTextEntry
              autoCapitalize="none"
              editable={!isLinkingGoogle}
            />
          </View>

          <TouchableOpacity
            style={styles.googleLoginBtn}
            disabled={isLinkingGoogle || !googleRequest}
            onPress={async () => {
              try {
                const platformClientId = Platform.select({
                  android: googleAuthConfig.androidClientId,
                  ios: googleAuthConfig.iosClientId,
                  default: googleAuthConfig.webClientId,
                });
                const res = await googlePromptAsync();
                const token = await resolveGoogleIdToken(res, googleRequest, platformClientId);
                if (token) {
                  setLinkGoogleToken(token);
                  toast.success(
                    isVI ? 'Đã lấy Google ID Token thành công.' : 'Google ID Token retrieved.',
                    'Google'
                  );
                } else if (res.type !== 'cancel' && res.type !== 'dismiss') {
                  toast.error(
                    isVI ? 'Không thể lấy token từ Google.' : 'Failed to retrieve Google token.',
                    'Google'
                  );
                }
              } catch (err: any) {
                toast.error(err?.message || 'Google Sign-In error', 'Google');
              }
            }}
          >
            <Sparkles size={16} color="#4F46E5" />
            <Text style={styles.googleLoginBtnText}>
              {linkGoogleToken
                ? isVI
                  ? '✓ Đã lấy token Google'
                  : '✓ Google Token Ready'
                : isVI
                ? 'Lấy token từ Google'
                : 'Fetch Token via Google'}
            </Text>
          </TouchableOpacity>

          <View style={styles.inputGroup}>
            <Text style={styles.inputLabel}>Google ID Token (RS256 JWT) *</Text>
            <TextInput 
              style={[styles.inputField, styles.modalTextArea]}
              placeholder="eyJhbGciOiJSUzI1NiIsImtpZCI6..."
              placeholderTextColor="#94A3B8"
              value={linkGoogleToken}
              onChangeText={setLinkGoogleToken}
              multiline
              numberOfLines={3}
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
              <Text style={styles.modalPrimaryBtnText}>
                {isVI ? 'Xác nhận liên kết' : 'Confirm Link'}
              </Text>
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
                    toast.success(
                      item.code === 'vi' ? 'Đã chuyển sang Tiếng Việt.' : 'Switched to English.',
                      item.code === 'vi' ? 'Ngôn ngữ' : 'Language'
                    );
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
                  toast.error(isVI ? 'Vui lòng nhập Server URL' : 'Please enter Server URL', isVI ? 'Lỗi' : 'Error');
                  return;
                }
                const saved = await setApiBaseUrl(target);
                setCurrentServerUrl(saved);
                setShowServerModal(false);
                toast.success(
                  isVI ? `Đã lưu URL máy chủ: ${saved}` : `Server URL saved: ${saved}`,
                  isVI ? 'Thành công' : 'Success'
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
        <StatusBar barStyle="dark-content" />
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
        <StatusBar barStyle="dark-content" />
        <KeyboardAvoidingView 
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={{ flex: 1 }}
        >
          {authScreen === 'login' && renderLoginScreen()}
          {authScreen === 'register' && renderRegisterScreen()}
          {authScreen === 'verify_otp' && renderOtpScreen()}
        </KeyboardAvoidingView>
        {renderLanguageModal()}
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" />

      {/* YouTube / Facebook-style Live Incoming Robot Alert Banner */}
      {historyAccess === 'allowed' && incomingBannerAlert && (
        <Animated.View
          style={[
            styles.liveAlertBannerWrap,
            { transform: [{ translateY: bannerAnim }] },
          ]}
        >
          <TouchableOpacity
            style={styles.liveAlertBanner}
            activeOpacity={0.9}
            onPress={() => {
              setIncomingBannerAlert(null);
              selectTab('alerts');
            }}
          >
            <View style={styles.liveAlertIconBox}>
              <ShieldAlert size={18} color="#DC2626" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.liveAlertTitle} numberOfLines={1}>
                {incomingBannerAlert.title}
              </Text>
              <Text style={styles.liveAlertMsg} numberOfLines={1}>
                {incomingBannerAlert.message}
              </Text>
            </View>
            <TouchableOpacity
              onPress={() => setIncomingBannerAlert(null)}
              style={styles.liveAlertClose}
            >
              <X size={15} color="#64748B" />
            </TouchableOpacity>
          </TouchableOpacity>
        </Animated.View>
      )}
      
      {/* Per-Screen Header Bar (hidden automatically inside any Detail screen) */}
      {!inDetailScreen && (
        <View style={styles.topRoleBar}>
          <View style={styles.headerTitleGroup}>
            <View style={styles.headerLogoIconBox}>
              {activeTab === 'overview' && <Bot size={20} color="#2563EB" />}
              {activeTab === 'stream' && <Video size={20} color="#2563EB" />}
              {activeTab === 'workflow' && <Sliders size={20} color="#2563EB" />}
              {activeTab === 'alerts' && <ShieldAlert size={20} color="#2563EB" />}
              {activeTab === 'settings' && <Settings size={20} color="#2563EB" />}
            </View>
            <Text style={styles.topLogo}>
              {activeTab === 'overview'
                ? isVI
                  ? 'Tổng quan'
                  : 'Overview'
                : activeTab === 'stream'
                ? isVI
                  ? 'Xem trực tiếp'
                  : 'Live Stream'
                : activeTab === 'workflow'
                ? isVI
                  ? 'Quy trình & Nhiệm vụ'
                  : 'Workflow & Missions'
                : activeTab === 'alerts'
                ? isVI
                  ? 'Cảnh báo'
                  : 'Alerts'
                : isVI
                ? 'Cài đặt'
                : 'Settings'}
            </Text>
          </View>

          <View style={styles.headerRightGroup}>
            {activeTab === 'alerts' && historyAccess === 'allowed' && (
              <TouchableOpacity
                accessibilityLabel={isVI ? 'Đánh dấu tất cả đã đọc' : 'Mark all as read'}
                style={styles.headerMarkAllBtn}
                activeOpacity={0.8}
                onPress={() => setMarkAllAlertSignal((n) => n + 1)}
              >
                <CheckCheck size={16} color="#1D4ED8" />
              </TouchableOpacity>
            )}
            <View
              accessibilityLabel={
                robotConnected
                  ? isVI
                    ? 'Robot đã kết nối'
                    : 'Robot connected'
                  : isVI
                  ? 'Robot chưa kết nối'
                  : 'Robot disconnected'
              }
              style={[
                styles.robotConnBadge,
                robotConnected ? styles.robotConnOnline : styles.robotConnOffline,
              ]}
            >
              {robotConnected ? (
                <Wifi size={13} color="#16A34A" />
              ) : (
                <WifiOff size={13} color="#DC2626" />
              )}
              <Text
                style={[
                  styles.robotConnText,
                  { color: robotConnected ? '#15803D' : '#B91C1C' },
                ]}
              >
                {robotConnected ? (isVI ? 'Online' : 'Online') : isVI ? 'Offline' : 'Offline'}
              </Text>
            </View>
          </View>
        </View>
      )}

      {/* Main View Area with Smooth Tab Transition */}
      <Animated.View style={[styles.mainView, { opacity: tabFade, transform: [{ translateY: tabSlide }] }]}>
        {renderContent()}
      </Animated.View>

      {/* Bottom 5 Navigation Tabs: Tổng quan -> Stream -> Workflow -> Alert -> Cài đặt */}
      <View style={styles.bottomNav}>
        <TouchableOpacity style={styles.navItem} onPress={() => selectTab('overview')}>
          <Home size={22} color={activeTab === 'overview' ? '#2563EB' : '#94A3B8'} />
          <Text style={[styles.navText, activeTab === 'overview' && styles.navTextActive]}>
            {t('common.tabs.overview')}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.navItem} onPress={() => selectTab('stream')}>
          <Video size={22} color={activeTab === 'stream' ? '#2563EB' : '#94A3B8'} />
          <Text style={[styles.navText, activeTab === 'stream' && styles.navTextActive]}>
            {t('common.tabs.stream')}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.navItem} onPress={() => selectTab('workflow')}>
          <Sliders size={22} color={activeTab === 'workflow' ? '#2563EB' : '#94A3B8'} />
          <Text style={[styles.navText, activeTab === 'workflow' && styles.navTextActive]}>
            {t('common.tabs.workflow')}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.navItem} onPress={() => selectTab('alerts')}>
          <View style={{ position: 'relative' }}>
            <ShieldAlert size={22} color={activeTab === 'alerts' ? '#2563EB' : '#94A3B8'} />
            {historyAccess === 'allowed' && unreadAlertsCount > 0 && (
              <View style={styles.navBadge}>
                <Text style={styles.navBadgeText}>{unreadAlertsCount > 99 ? '99+' : unreadAlertsCount}</Text>
              </View>
            )}
          </View>
          <Text style={[styles.navText, activeTab === 'alerts' && styles.navTextActive]}>
            {t('common.tabs.alerts')}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.navItem} onPress={() => selectTab('settings')}>
          <View style={{ position: 'relative' }}>
            <Settings size={22} color={activeTab === 'settings' ? '#2563EB' : '#94A3B8'} />
            {receivedInvitations.length > 0 && (
              <View style={styles.navBadge}>
                <Text style={styles.navBadgeText}>
                  {receivedInvitations.length > 99 ? '99+' : receivedInvitations.length}
                </Text>
              </View>
            )}
          </View>
          <Text style={[styles.navText, activeTab === 'settings' && styles.navTextActive]}>
            {t('common.tabs.settings')}
          </Text>
        </TouchableOpacity>
      </View>

      {renderLanguageModal()}
      {renderEditProfileModal()}
      {renderChangePasswordModal()}
      {renderLinkGoogleModal()}
      <Modal
        visible={showHousePicker}
        transparent
        animationType="fade"
        onRequestClose={() => setShowHousePicker(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.actionModalCard}>
            <Text style={styles.modalTitle}>{isVI ? 'Chọn nhà' : 'Select a house'}</Text>
            <ScrollView style={{ maxHeight: 320 }}>
              {myHouses.map((house) => (
                <TouchableOpacity
                  key={house.house.houseId}
                  style={styles.settingsItem}
                  onPress={() => {
                    setShowHousePicker(false);
                    void loadHouseContext({ preferredHouse: house });
                  }}
                >
                  <View style={styles.settingsItemContent}>
                    <Text style={styles.settingsItemTitle}>{house.house.houseName}</Text>
                    <Text style={styles.settingsItemSub}>
                      {t(house.membership.role === 'OWNER' ? 'common.houseMembers.owner' : 'common.houseMembers.member')}
                    </Text>
                  </View>
                  {house.house.houseId === selectedHouse?.house.houseId && <Check size={18} color="#2563EB" />}
                </TouchableOpacity>
              ))}
            </ScrollView>
            <TouchableOpacity style={styles.modalPrimaryBtn} onPress={() => setShowHousePicker(false)}>
              <Text style={styles.modalPrimaryBtnText}>{t('common.buttons.close')}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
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
      <HouseInvitationsModal
        visible={showInvitationsModal}
        lang={isVI ? 'vi' : 'en'}
        house={selectedHouse}
        canManage={selectedHouse?.membership.role === 'OWNER'}
        receivedInvitations={receivedInvitations}
        sentInvitations={sentInvitations}
        loading={isInvitationsLoading}
        busyId={busyInvitationId}
        onClose={() => setShowInvitationsModal(false)}
        onRefresh={() => void loadInvitations()}
        onAccept={(inv) => void handleAcceptInvitation(inv)}
        onReject={handleRejectInvitation}
        onResend={(inv) => void handleResendInvitation(inv)}
        onRevoke={handleRevokeInvitation}
        onInvite={() => {
          setShowInvitationsModal(false);
          setShowInviteMemberModal(true);
        }}
      />
      <Modal
        visible={Boolean(renameMemberTarget)}
        transparent
        animationType="fade"
        onRequestClose={() => setRenameMemberTarget(null)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.actionModalCard}>
            <Text style={styles.modalTitle}>{isVI ? 'Đổi tên thành viên' : 'Rename Member'}</Text>
            <TextInput
              value={renameMemberName}
              onChangeText={setRenameMemberName}
              placeholder={isVI ? 'Tên hiển thị' : 'Display name'}
              style={styles.modalInput}
              autoFocus
            />
            <TouchableOpacity style={styles.modalPrimaryBtn} onPress={handleRenameMember}>
              <Text style={styles.modalPrimaryBtnText}>{t('common.buttons.save')}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
      <Modal visible={showInviteMemberModal} transparent animationType="fade" onRequestClose={() => setShowInviteMemberModal(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.actionModalCard}>
            <Text style={styles.modalTitle}>{isVI ? 'Mời thành viên' : 'Invite Member'}</Text>
            <Text style={styles.modalDesc}>{isVI ? 'Nhập email để gửi lời mời tham gia nhà.' : 'Enter an email to send a house invitation.'}</Text>
            <TextInput value={inviteMemberEmail} onChangeText={setInviteMemberEmail} placeholder="member@example.com" keyboardType="email-address" autoCapitalize="none" style={styles.modalInput} />
            <TouchableOpacity style={styles.modalPrimaryBtn} onPress={handleInviteMember}>
              <Text style={styles.modalPrimaryBtnText}>{isVI ? 'Gửi lời mời' : 'Send Invitation'}</Text>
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
  headerRightGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  headerMarkAllBtn: {
    width: 30,
    height: 30,
    borderRadius: 10,
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
    alignItems: 'center',
    justifyContent: 'center',
  },
  robotConnBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    borderWidth: 1,
    gap: 4,
  },
  robotConnOnline: {
    backgroundColor: '#DCFCE7',
    borderColor: '#86EFAC',
  },
  robotConnOffline: {
    backgroundColor: '#FEE2E2',
    borderColor: '#FCA5A5',
  },
  robotConnText: {
    fontSize: 10,
    fontWeight: '800',
  },
  liveAlertBannerWrap: {
    position: 'absolute',
    top: 10,
    left: 12,
    right: 12,
    zIndex: 9998,
    elevation: 18,
  },
  liveAlertBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: '#FECACA',
    borderLeftWidth: 4,
    borderLeftColor: '#DC2626',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.16,
    shadowRadius: 14,
    elevation: 10,
  },
  liveAlertIconBox: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: '#FEE2E2',
    alignItems: 'center',
    justifyContent: 'center',
  },
  liveAlertTitle: { fontSize: 13, fontWeight: '900', color: '#0F172A' },
  liveAlertMsg: { fontSize: 12, fontWeight: '600', color: '#475569', marginTop: 1 },
  liveAlertClose: { padding: 4 },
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
  inviteCountBadge: {
    minWidth: 22,
    height: 22,
    paddingHorizontal: 6,
    borderRadius: 11,
    backgroundColor: '#DC2626',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 6,
  },
  inviteCountBadgeText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '800',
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
  navBadge: {
    position: 'absolute',
    top: -4,
    right: -10,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: '#EF4444',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
  },
  navBadgeText: {
    color: '#FFFFFF',
    fontSize: 9,
    fontWeight: '900',
  },

  /* -------------------------------------------------------------
     AUTH SCREENS STYLES (LOGIN & REGISTER)
     ------------------------------------------------------------- */
  authScrollContainer: {
    flexGrow: 1,
    paddingHorizontal: 18,
    paddingTop: 10,
    paddingBottom: 24,
    justifyContent: 'center',
  },
  authTopBarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  authServerPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
  },
  authServerPillText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#475569',
  },
  authBrandHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    marginBottom: 18,
    paddingHorizontal: 4,
  },
  authBrandTextGroup: {
    flex: 1,
  },
  robotAvatarContainer: {
    width: 66,
    height: 66,
    alignItems: 'center',
    justifyContent: 'center',
  },
  robotPulseWave: {
    position: 'absolute',
    width: 62,
    height: 62,
    borderRadius: 22,
    backgroundColor: '#DBEAFE',
    borderWidth: 1.5,
    borderColor: '#93C5FD',
  },
  robotGlowBackdrop: {
    position: 'absolute',
    width: 58,
    height: 58,
    borderRadius: 20,
    backgroundColor: '#EFF6FF',
  },
  authLogoBox: {
    width: 54,
    height: 54,
    borderRadius: 18,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#BFDBFE',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#2563EB',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.18,
    shadowRadius: 10,
    elevation: 4,
  },
  robotBeaconBadge: {
    position: 'absolute',
    top: -3,
    right: -3,
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  robotBeaconDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#22C55E',
  },
  authAppTitle: {
    fontSize: 22,
    fontWeight: '900',
    color: '#0F172A',
    letterSpacing: -0.4,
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
    fontSize: 10,
    fontWeight: '700',
    color: '#2563EB',
    letterSpacing: 0.3,
    marginTop: 2,
  },
  loginCardHeader: {
    marginBottom: 14,
  },
  loginCardSub: {
    fontSize: 12,
    color: '#64748B',
    fontWeight: '500',
    marginTop: 3,
  },
  authCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 18,
    borderWidth: 1,
    borderColor: '#DBEAFE',
    shadowColor: '#2563EB',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.08,
    shadowRadius: 18,
    elevation: 4,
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
  // Google sign in button (pill light-gray style)
  googleLoginBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#E5E7EB',
    borderRadius: 999,
    paddingVertical: 13,
    paddingHorizontal: 20,
    marginBottom: 10,
    position: 'relative',
  },
  googleIconWrap: {
    position: 'absolute',
    left: 18,
  },
  googleLoginBtnText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#111827',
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
      <ToastProvider bottomOffset={92}>
        <MobileApp />
      </ToastProvider>
    </SafeAreaProvider>
  );
}
