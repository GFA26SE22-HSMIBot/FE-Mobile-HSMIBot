import { useAppTheme, ThemeContext, ThemeProvider } from './src/theme/ThemeProvider';
import { watchHouseEvents } from './src/services/houseEvents';
import { alertTarget, matchesAlert, type AlertTarget } from './src/services/alertTarget';
import { configureBackgroundAlerts, alertCursor, notifyAlert } from './src/services/backgroundAlerts';
import { PasswordRecovery } from './src/components/auth/PasswordRecovery';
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
  Pressable,
  Image, 
  Keyboard,
  StatusBar, 
  Alert, 
  TextInput, 
  KeyboardAvoidingView, 
  Platform, 
  Modal, 
  ActivityIndicator,
  Animated,
  Easing,
  BackHandler,
  AppState,
  Switch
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
  Activity,
  Camera,
  ClipboardList,
  Route,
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
  Sun,
  Moon,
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
  GoogleLinkError,
  SessionStorageError,
  authStorage, 
  accountToMobileUser,
  initApiBaseUrl, 
  getApiBaseUrl, 
  setApiBaseUrl, 
  resetApiBaseUrl, 
  DEFAULT_API_BASE_URL,
  getBackendConnectivity,
  subscribeBackendConnectivity,
  MobileConnectivityState
} from './src/services';
import {
  MobileOfflineBanner,
  MobileServerUnavailableOverlay,
} from './src/components/common/MobileConnectivityOverlay';
import { BackendAccount } from './src/types';
import { HouseDetail, HouseInvitationView, MemberView, houseApi } from './src/services/houseApi';
import { houseFromAcceptedInvitation, selectHouseContext } from './src/services/houseSelection';
import { HouseMembersModal } from './src/components/house/HouseMembersModal';
import { MemberPermissionsScreen } from './src/components/house/MemberPermissionsScreen';
import { canManagePermissions } from './src/services/memberPermissions';
import { HouseInvitationsModal } from './src/components/house/HouseInvitationsModal';
import { useHouseReadAccess } from './src/components/house/useHouseReadAccess';
import { featureAccessMessage } from './src/services/houseAccess';
import { HouseAccessNotice } from './src/components/common/HouseAccessNotice';
import { AlertsPanel } from './src/components/alerts/AlertsPanel';
import { OverviewPanel } from './src/components/overview/OverviewPanel';
import { StreamPanel } from './src/components/stream/StreamPanel';
import { MissionWorkspace } from './src/components/missions/MissionWorkspace';
import { RobotAssistantScreen } from './src/components/assistant/RobotAssistantScreen';
import { SensorSafetyScreen } from './src/components/settings/SensorSafetyScreen';
import { AvatarPickerModal } from './src/components/profile/AvatarPickerModal';
import { colors } from './src/theme/tokens';
import { ToastProvider, toast } from './src/components/common/ToastHost';
import { useRobotSnapshot } from './src/components/overview/useRobotSnapshot';
import { useNetworkState } from 'expo-network';
import { alertApi, AlertItem } from './src/services/alertApi';
import { alertAreaLabel, sanitizeAlertMessage } from './src/services/alertDisplay';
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
    shouldPlaySound: true,
    shouldSetBadge: true,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

export type UserRole = 'admin' | 'member'; // admin = Homeowner / Gia chủ, member = Family Member / Thành viên
export type MobileTab = 'overview' | 'stream' | 'workflow' | 'alerts' | 'settings';

const MQ_ALERT_TYPES = new Set(['GAS', 'AIR_QUALITY', 'GAS_LEAK_SUSPECTED', 'AIR_QUALITY_WARNING']);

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

const googleLinkErrorKeys = new Map([
  ['INVALID_CREDENTIALS', 'settings.googleLink.wrongPassword'],
  ['INVALID_PASSWORD', 'settings.googleLink.wrongPassword'],
  ['PASSWORD_NOT_SET', 'settings.googleLink.passwordNotSet'],
  ['GOOGLE_EMAIL_MISMATCH', 'settings.googleLink.emailMismatch'],
  ['GOOGLE_MISMATCH', 'settings.googleLink.emailMismatch'],
  ['GOOGLE_IDENTITY_ALREADY_LINKED', 'settings.googleLink.alreadyLinked'],
  ['IDENTITY_CONFLICT', 'settings.googleLink.alreadyLinked'],
  ['INVALID_GOOGLE_TOKEN', 'settings.googleLink.googleFailed'],
  ['GOOGLE_SERVICE_UNAVAILABLE', 'settings.googleLink.unavailable'],
  ['REAUTH_RATE_LIMITED', 'settings.googleLink.tryLater'],
  ['UNAUTHORIZED', 'settings.googleLink.signInAgain'],
]);

function MobileApp() {
  const { themed, dark, toggleTheme, ink, surface, edge } = useAppTheme();
  const styles = themed(lightStyles);
  // Authentication & Screen Flow State
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false);
  const [isAuthReady, setIsAuthReady] = useState<boolean>(false);
  const [authScreen, setAuthScreen] = useState<'login' | 'register' | 'verify_otp'>('login');
  const [isAuthLoading, setIsAuthLoading] = useState<boolean>(false);

  // Login Form States
  const [recovering, setRecovering] = useState(false);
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
  const [inDetailScreen, setInDetailScreen] = useState<boolean>(false);
  const [subScreen, setSubScreen] = useState<'none' | 'assistant' | 'sensors' | 'permissions'>('none');
  const [markAllAlertSignal, setMarkAllAlertSignal] = useState<number>(0);
  const [focusAlert, setFocusAlert] = useState<AlertItem | null>(null);
  const [incomingBannerAlert, setIncomingBannerAlert] = useState<AlertItem | null>(null);
  const [alertRefreshSignal, setAlertRefreshSignal] = useState(0);
  const lastSeenAlertIdRef = useRef<number | null>(null);
  const houseLoadSeqRef = useRef(0);
  const houseSessionRef = useRef(0);
  const selectedHouseIdRef = useRef<number | null>(null);
  const bannerTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const bannerAnim = useRef(new Animated.Value(-96)).current;
  const tabFade = useRef(new Animated.Value(1)).current;
  const tabSlide = useRef(new Animated.Value(0)).current;

  const selectTab = (nextTab: MobileTab) => {
    setSubScreen('none');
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
  const [leaveHouseTarget, setLeaveHouseTarget] = useState<HouseDetail | null>(null);
  const displayedHouseId = selectedHouse?.house.houseId ?? null;
  const updateUnreadCount = useCallback((count: number) => {
    if (selectedHouseIdRef.current === displayedHouseId) setUnreadAlertsCount(count);
  }, [displayedHouseId]);
  // Quyền UI suy ra duy nhất từ membership của nhà đang chọn (OWNER -> admin, còn lại -> member).
  const role: UserRole = selectedHouse?.membership?.role === 'OWNER' ? 'admin' : 'member';
  const permissionsAvailable = canManagePermissions(selectedHouse);
  useEffect(() => {
    if (subScreen === 'permissions' && !permissionsAvailable) setSubScreen('none');
  }, [subScreen, permissionsAvailable]);
  const {
    live: liveAccess,
    history: historyAccess,
    media: mediaAccess,
    teleop: teleopAccess,
    missionRun: missionRunAccess,
    robotCommand: robotCommandAccess,
    workflowManage: workflowManageAccess,
    retryAccess,
  } = useHouseReadAccess(
    isAuthenticated ? displayedHouseId : null,
    isAuthenticated ? selectedHouse?.membership.role : undefined,
    activeTab,
  );
  const [houseMembers, setHouseMembers] = useState<MemberView[]>([]);
  const [isHouseLoading, setIsHouseLoading] = useState(false);
  const [showMembersModal, setShowMembersModal] = useState(false);
  const [renameMemberTarget, setRenameMemberTarget] = useState<MemberView | null>(null);
  const [renameMemberName, setRenameMemberName] = useState('');
  const [isRenamingMember, setIsRenamingMember] = useState(false);
  const [showInviteMemberModal, setShowInviteMemberModal] = useState(false);
  const [inviteMemberEmail, setInviteMemberEmail] = useState('');
  const [isInvitingMember, setIsInvitingMember] = useState(false);
  const [removingMemberId, setRemovingMemberId] = useState<number | null>(null);
  const [leavingHouse, setLeavingHouse] = useState(false);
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
  const [showAvatarModal, setShowAvatarModal] = useState<boolean>(false);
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
  const [linkGooglePassword, setLinkGooglePassword] = useState<string>('');
  const [linkGoogleError, setLinkGoogleError] = useState('');
  const [isLinkingGoogle, setIsLinkingGoogle] = useState<boolean>(false);
  const googleOnlyAccount = userAccount?.hasPassword === false;

  const [pushNotifs, setPushNotifs] = useState<boolean>(true);
  const [biometricsEnabled, setBiometricsEnabled] = useState<boolean>(true);
  
  // Production i18n Integration
  const { t, currentLang, isVI, changeLanguage, supportedLanguages } = useAppTranslation();
  const isVIRef = useRef(isVI);
  isVIRef.current = isVI;
  const [appActive, setAppActive] = useState<boolean>(() => {
    const state = AppState?.currentState;
    return !state || state === 'active' || state === 'unknown';
  });
  const [showLangModal, setShowLangModal] = useState<boolean>(false);

  // Backend Server URL Configuration State
  const [showServerModal, setShowServerModal] = useState<boolean>(false);
  const [currentServerUrl, setCurrentServerUrl] = useState<string>(getApiBaseUrl());
  const [inputServerUrl, setInputServerUrl] = useState<string>(getApiBaseUrl());
  const [isTestingServer, setIsTestingServer] = useState<boolean>(false);
  const [serverPingStatus, setServerPingStatus] = useState<{ ok?: boolean; message?: string } | null>(null);
  const [backendConn, setBackendConn] = useState<MobileConnectivityState>(() => getBackendConnectivity());
  const [reconnectingBackend, setReconnectingBackend] = useState<boolean>(false);
  const reconnectingBackendRef = useRef<boolean>(false);
  reconnectingBackendRef.current = reconnectingBackend;
  const MOBILE_OUTAGE_RETRY_SECONDS = 15;
  const [outageRetrySeconds, setOutageRetrySeconds] = useState<number>(MOBILE_OUTAGE_RETRY_SECONDS);

  useEffect(() => {
    setBackendConn(getBackendConnectivity());
    return subscribeBackendConnectivity((nextState) => {
      setBackendConn(nextState);
    });
  }, []);

  useEffect(() => {
    if (isAuthenticated || authScreen !== 'login') {
      setLoginPassword('');
      setShowLoginPassword(false);
    }
    if (authScreen !== 'register') {
      setRegPassword('');
      setRegConfirmPassword('');
      setShowRegPassword(false);
    }
    if (authScreen !== 'verify_otp') setOtpCode('');
  }, [isAuthenticated, authScreen]);

  useEffect(() => {
    if (showChangePasswordModal) return;
    setCurrentPwd('');
    setNewPwd('');
    setConfirmNewPwd('');
  }, [showChangePasswordModal]);

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (!isAuthenticated && authScreen !== 'login') setAuthScreen('login');
      else if (subScreen === 'permissions') return false; // The editor handles unsaved changes.
      else if (isAuthenticated && subScreen !== 'none') setSubScreen('none');
      else if (isAuthenticated && !inDetailScreen && activeTab !== 'overview') selectTab('overview');
      else return false;
      return true;
    });
    return () => sub.remove();
  }, [activeTab, subScreen, authScreen, isAuthenticated, inDetailScreen]);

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
      setShowMembersModal(false);
      setHouseMembers([]);
      setSentInvitations([]);
      setFocusAlert(null);
      lastSeenAlertIdRef.current = null;
      setIncomingBannerAlert(null);
      setUnreadAlertsCount(0);
      setSubScreen('none');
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
        const [membersRes, sentInvitesRes] = await Promise.allSettled([
          isOwner
            ? houseApi.listHouseMembers(current.house.houseId, 'ACTIVE', 0, 50)
            : Promise.resolve(null),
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
        if (sentInvitesRes.status === 'fulfilled') {
          setSentInvitations(sentInvitesRes.value?.items || []);
        } else if (!isOwner) {
          setSentInvitations([]);
        }
      } else {
        setHouseMembers([]);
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
    if (typeof AppState?.addEventListener !== 'function') return;
    const sub = AppState.addEventListener('change', (nextState) => {
      setAppActive(nextState === 'active');
    });
    return () => sub.remove();
  }, []);

  const {snapshot, refresh: refreshRobot, known: robotKnown, online: robotConnected} =
    useRobotSnapshot(isAuthenticated ? displayedHouseId : null, appActive && !backendConn.unavailable);
  const network = useNetworkState();
  const phoneOffline = network.isConnected === false || network.isInternetReachable === false;

  // Android's permission activity can pause and resume the app. Never launch
  // it from a polling effect that restarts on resume or network recovery.
  const notificationsInitialized = useRef(false);
  useEffect(() => {
    if (Platform.OS === 'web' || notificationsInitialized.current || !isAuthenticated ||
        !displayedHouseId || !appActive || historyAccess !== 'allowed') return;
    notificationsInitialized.current = true;
    void (async () => {
      if (Platform.OS === 'android') {
        await Notifications.setNotificationChannelAsync('hsmibot-alerts', {
          name: 'HSMIBot Alerts',
          importance: Notifications.AndroidImportance.HIGH,
        });
      }
      const permission = await Notifications.getPermissionsAsync();
      if (permission.status === 'undetermined' && permission.canAskAgain) {
        await Notifications.requestPermissionsAsync();
      }
    })().catch(() => {
      // Keep in-app alerts working when system notifications are unavailable.
      notificationsInitialized.current = false;
    });
  }, [isAuthenticated, displayedHouseId, appActive, historyAccess]);

  const [pendingAlert, setPendingAlert] = useState<AlertTarget | null>(null);
  const lastResponse = useRef<string>('');
  const selectTabRef = useRef(selectTab);
  selectTabRef.current = selectTab;
  useEffect(() => {
    if (Platform.OS === 'web') return;
    const receive = (response: Notifications.NotificationResponse | null) => {
      if (!response || response.actionIdentifier !== Notifications.DEFAULT_ACTION_IDENTIFIER) return;
      const { request, date } = response.notification;
      const key = request.identifier + ':' + date;
      if (lastResponse.current === key) return;
      lastResponse.current = key;
      const target = alertTarget(request.content.data);
      if (target) setPendingAlert(target);
      else if (request.identifier.startsWith('house-alert-'))
        toast.info(isVIRef.current ? 'Mở Nhật ký để xem lại cảnh báo này.' : 'Open the incident log to review this alert.');
      Notifications.clearLastNotificationResponse();
    };
    const subscription = Notifications.addNotificationResponseReceivedListener(receive);
    receive(Notifications.getLastNotificationResponse());
    return () => subscription.remove();
  }, []);

  // A cold launch may restore the account and the selected house after Android delivers the tap.
  useEffect(() => {
    if (!pendingAlert || !appActive || !isAuthReady || !isAuthenticated || !userAccount || isHouseLoading) return;
    const target = pendingAlert;
    const unavailable = () => {
      setPendingAlert(null);
      toast.warning(isVIRef.current ? 'Không thể mở cảnh báo này. Hãy kiểm tra lại nhà và quyền xem Nhật ký.'
        : 'Unable to open this alert. Check your home and incident log access.');
    };
    if (target.accountId !== userAccount.accountId || target.server !== getApiBaseUrl()) return unavailable();
    if (displayedHouseId !== target.houseId) {
      const other = myHouses.find(h => h.house.houseId === target.houseId && h.membership.status === 'ACTIVE');
      if (other) void loadHouseContext({preferredHouse: other});
      else if (displayedHouseId || myHouses.length) unavailable();
      return;
    }
    if (historyAccess === 'checking') return;
    if (historyAccess !== 'allowed') return unavailable();
    let cancelled = false;
    void alertApi.getAlert(target.alertId).then(item => {
      if (cancelled || selectedHouseIdRef.current !== target.houseId) return;
      if (!matchesAlert(target, item)) return unavailable();
      setPendingAlert(null);
      setIncomingBannerAlert(null);
      setFocusAlert(item);
      selectTabRef.current('alerts');
    }).catch(() => { if (!cancelled) unavailable(); });
    return () => { cancelled = true; };
  }, [pendingAlert, appActive, isAuthReady, isAuthenticated, userAccount?.accountId, isHouseLoading,
    displayedHouseId, myHouses, historyAccess]);

  const pollAlertsRef = useRef<(() => void) | null>(null);
  useEffect(() => {
    if (!isAuthenticated || !displayedHouseId || !appActive || backendConn.unavailable) return;
    return watchHouseEvents(displayedHouseId, role === 'member', historyAccess === 'allowed',
      retryAccess, locationUpdated => {
        if (locationUpdated) setAlertRefreshSignal(signal => signal + 1);
        pollAlertsRef.current?.();
      });
  }, [isAuthenticated, displayedHouseId, appActive, role, historyAccess, retryAccess, backendConn.unavailable]);

  useEffect(() => {
    if (!isAuthReady) return;
    const context = isAuthenticated && userAccount && displayedHouseId && historyAccess === 'allowed'
      ? {accountId:userAccount.accountId, houseId:displayedHouseId, server:getApiBaseUrl(), vi:isVI} : null;
    void configureBackgroundAlerts(context).catch(() => {});
  }, [isAuthReady, isAuthenticated, userAccount?.accountId, displayedHouseId, historyAccess, isVI]);

  // In-app alerts
  useEffect(() => {
    const houseId = displayedHouseId;
    if (!isAuthenticated || !houseId || historyAccess === 'denied') {
      lastSeenAlertIdRef.current = null;
      setIncomingBannerAlert(null);
      setUnreadAlertsCount(0);
      return;
    }
    if (!userAccount || historyAccess !== 'allowed' || !appActive || backendConn.unavailable) return;

    let cancelled = false;
    let polling = false;
    const pollingStartedAt = Date.now();
    const notifiedGasEscalations = new Map<number, number>();
    let gasStatuses = new Map<number, string>();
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
      if (polling) return;
      polling = true;
      try {
        const res = await alertApi.listAlerts({
          houseId,
          unread: true,
          page: 0,
          size: 20,
          sort: 'createdAt,desc',
        });
        if (cancelled || selectedHouseIdRef.current !== houseId) return;

        setUnreadAlertsCount(res.totalElements ?? res.content.length);
        const gasAlerts = res.content.filter(alert => MQ_ALERT_TYPES.has(alert.type));
        if (gasAlerts.some(alert => gasStatuses.has(alert.id) && gasStatuses.get(alert.id) !== alert.status)) {
          setAlertRefreshSignal(signal => signal + 1);
        }
        gasStatuses = new Map(gasAlerts.map(alert => [alert.id, alert.status]));
        const latest = Math.max(0, ...res.content.map(a => a.id));
        const persisted = await alertCursor({ accountId:userAccount.accountId, houseId,
          server:getApiBaseUrl(), vi:isVIRef.current }, latest).catch(() => null);
        if (cancelled || selectedHouseIdRef.current !== houseId) return;
        const previous = Math.max(persisted ?? 0, lastSeenAlertIdRef.current ?? 0);
        const firstLoad = persisted === null && lastSeenAlertIdRef.current === null;
        lastSeenAlertIdRef.current = Math.max(previous, latest);
        if (firstLoad) return;
        const incoming = new Map<number, AlertItem>();
        for (const alert of res.content) {
          if (alert.id > previous) incoming.set(alert.id, alert);
        }
        for (const alert of gasAlerts) {
          if (alert.status !== 'OPEN') continue;
          const lastChange = alert.severityHistory?.at(-1);
          if (!lastChange?.previousSeverity) continue;
          const changedAt = Date.parse(lastChange.changedAt);
          if (changedAt > (notifiedGasEscalations.get(alert.id) ?? pollingStartedAt)) {
            notifiedGasEscalations.set(alert.id, changedAt);
            incoming.set(alert.id, alert);
          }
        }

        const banner = [...incoming.values()].find(alert => alert.severity === 'CRITICAL')
          ?? incoming.values().next().value;
        if (banner) {
          if ([...incoming.values()].some(alert => MQ_ALERT_TYPES.has(alert.type))) {
            setAlertRefreshSignal(signal => signal + 1);
          }
          setIncomingBannerAlert(banner);
          bannerAnim.setValue(-96);
          Animated.spring(bannerAnim, {
            toValue: 0,
            friction: 8,
            tension: 70,
            useNativeDriver: true,
          }).start();

          if (Platform.OS !== 'web') {
            for (const alert of incoming.values()) {
              void notifyAlert(alert, { vi: isVIRef.current, accountId: userAccount.accountId, houseId, server: getApiBaseUrl() }).catch(() => {});
            }
          }

          if (bannerTimerRef.current) clearTimeout(bannerTimerRef.current);
          bannerTimerRef.current = setTimeout(dismissBanner, 3500);
        }
      } catch {
        // Ignore silent background polling failure
      } finally {
        polling = false;
      }
    };

    pollAlertsRef.current = pollAlerts;
    void pollAlerts();
    const timer = setInterval(() => void pollAlerts(), 6000);
    return () => {
      cancelled = true;
      clearInterval(timer);
      pollAlertsRef.current = null;
      if (bannerTimerRef.current) clearTimeout(bannerTimerRef.current);
    };
  }, [userAccount?.accountId, bannerAnim, displayedHouseId, historyAccess, isAuthenticated, appActive, backendConn.unavailable]);

  const handleRetryBackendConnection = useCallback(async () => {
    if (reconnectingBackendRef.current) return;
    setReconnectingBackend(true);
    try {
      const acc = await accountApi.getMe();
      applyAccount(acc);
      if (myHouses.length === 0 && !selectedHouse) {
        await loadHouseContext({ accountId: acc.accountId });
      }
    } catch {
      // safeFetch updates Mobile connectivity state automatically
    } finally {
      setReconnectingBackend(false);
      setOutageRetrySeconds(MOBILE_OUTAGE_RETRY_SECONDS);
    }
  }, [myHouses.length, selectedHouse]);

  const handleRetryBackendRef = useRef(handleRetryBackendConnection);
  handleRetryBackendRef.current = handleRetryBackendConnection;
  const wasOffline = useRef(false);
  useEffect(() => {
    if (wasOffline.current && !phoneOffline && appActive && isAuthenticated && backendConn.unavailable) {
      void handleRetryBackendRef.current();
    }
    wasOffline.current = phoneOffline;
  }, [phoneOffline, appActive, isAuthenticated, backendConn.unavailable]);

  useEffect(() => {
    if (!isAuthenticated || !appActive || !backendConn.unavailable) {
      setOutageRetrySeconds(MOBILE_OUTAGE_RETRY_SECONDS);
      return;
    }
    setOutageRetrySeconds(MOBILE_OUTAGE_RETRY_SECONDS);
    const id = setInterval(() => {
      if (reconnectingBackendRef.current) return;
      setOutageRetrySeconds((prev) => {
        if (prev <= 1) {
          void handleRetryBackendRef.current();
          return MOBILE_OUTAGE_RETRY_SECONDS;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [isAuthenticated, appActive, backendConn.unavailable]);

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

  useEffect(() => {
    if (isAuthenticated && authStorage.isTemporary()) {
      toast.warning(t('auth.temporarySession'));
    }
  }, [isAuthenticated, t]);

  // 1. Session check on mount & init Server URL
  useEffect(() => {
    const checkSession = async () => {
      try {
        const activeUrl = await initApiBaseUrl();
        setCurrentServerUrl(activeUrl);
        setInputServerUrl(activeUrl);

        const [token, refreshToken] = await Promise.all([
          authStorage.getAccessToken(),
          authStorage.getRefreshToken(),
        ]);
        if (token || refreshToken) {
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
      } catch (err: any) {
        if (err instanceof SessionStorageError) throw err;
        const status = typeof err?.status === 'number' ? err.status : null;
        const msg = String(err?.message || '');
        const [remAccess, remRefresh] = await Promise.all([
          authStorage.getAccessToken(),
          authStorage.getRefreshToken(),
        ]);
        const isAuthFailure =
          status === 401 ||
          status === 403 ||
          msg.includes('hết hạn') ||
          msg.toLowerCase().includes('expired') ||
          (!remAccess && !remRefresh);

        if (isAuthFailure) {
          await authStorage.clearAll();
          setIsAuthenticated(false);
        } else {
          const cachedAcc = await authStorage.getBackendAccount();
          if (cachedAcc && cachedAcc.systemRole !== 'ADMIN') {
            applyAccount(cachedAcc);
            setIsHouseLoading(true);
            setIsAuthenticated(true);
            void loadHouseContext({ accountId: cachedAcc.accountId });
          } else {
            setIsAuthenticated(false);
          }
          toast.warning(
            isVIRef.current
              ? 'Không thể kết nối máy chủ để làm mới phiên. Đang thử giữ phiên hiện tại.'
              : 'Could not reach the server to verify your session. Keeping your current session.'
          );
        }
      }
    };
    checkSession().catch((err) => {
      setIsAuthenticated(false);
      if (err instanceof SessionStorageError) toast.warning(err.message);
    }).finally(() => setIsAuthReady(true));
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
      const msg = err.message || (isVI ? 'Đăng nhập không thành công.' : 'Sign-in failed.');
      if (msg.includes('chưa xác minh') || msg.includes('EMAIL_NOT_VERIFIED')) {
        Alert.alert(
          isVI ? 'Tài khoản chưa xác minh' : 'Account Not Verified',
          isVI
            ? 'Tài khoản chưa kích hoạt mã OTP. Bạn có muốn nhập mã OTP để kích hoạt ngay?'
            : 'Your account has not verified its OTP code yet. Would you like to enter the OTP code now?',
          [
            { text: t('common.buttons.cancel'), style: 'cancel' },
            {
              text: isVI ? 'Nhập OTP' : 'Enter OTP',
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
          ? 'Tính năng đăng nhập bằng Google hiện chưa sẵn sàng. Vui lòng đăng nhập bằng email.'
          : 'Google Sign-In is currently unavailable. Please sign in with email.',
        'Google'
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
        throw new Error(
          isVI
            ? 'Không thể xác thực tài khoản Google lúc này. Vui lòng thử lại.'
            : 'Could not verify your Google account right now. Please try again.'
        );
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
        isVI ? 'Đăng ký thành công' : 'Registration Successful',
        isVI
          ? 'Mã xác thực OTP (6 chữ số) đã được gửi đến email của bạn. Vui lòng kiểm tra hộp thư để xác minh.'
          : 'A 6-digit OTP verification code has been sent to your email. Please check your inbox to verify.'
      );
    } catch (err: any) {
      const msg = err.message || (isVI ? 'Đăng ký không thành công.' : 'Registration failed.');
      if (msg.includes('Tài khoản chưa xác minh vẫn được giữ') || msg.includes('Chưa thể gửi email')) {
        setOtpEmail(cleanEmail);
        setOtpCode('');
        setResendCooldown(60);
        setAuthScreen('verify_otp');
        Alert.alert(
          isVI ? 'Đăng ký tài khoản' : 'Account Registration',
          isVI
            ? 'Tài khoản đã tạo nhưng gửi email ban đầu gặp sự cố. Bạn có thể bấm "Gửi lại mã OTP" sau giây lát.'
            : 'Account created, but the initial email could not be sent. You can tap "Resend OTP" in a moment.'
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
      Alert.alert(
        isVI ? 'Xác minh OTP' : 'OTP Verification',
        isVI ? 'Mã OTP phải gồm đúng 6 chữ số.' : 'OTP code must be exactly 6 digits.'
      );
      return;
    }

    setOtpLoading(true);
    try {
      const msg = await authApi.verifyEmail(otpEmail, cleanOtp);
      Alert.alert(
        isVI ? 'Thành công' : 'Success',
        msg ||
          (isVI
            ? 'Xác minh tài khoản thành công! Bạn có thể đăng nhập ngay.'
            : 'Account verified successfully! You can sign in now.'),
        [
          {
            text: t('auth.loginBtn'),
            onPress: () => {
              setLoginEmail(otpEmail);
              setAuthScreen('login');
            },
          },
        ]
      );
    } catch (err: any) {
      Alert.alert(
        isVI ? 'Xác minh OTP thất bại' : 'OTP Verification Failed',
        err.message ||
          (isVI ? 'Mã OTP không đúng hoặc đã hết hạn.' : 'The OTP code is invalid or has expired.')
      );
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
      Alert.alert(
        isVI ? 'Gửi lại mã OTP' : 'Resend OTP',
        msg ||
          (isVI
            ? 'Đã gửi mã xác thực mới đến email của bạn.'
            : 'A new verification code has been sent to your email.')
      );
    } catch (err: any) {
      Alert.alert(
        isVI ? 'Không thể gửi lại mã' : 'Unable to Resend Code',
        err.message || (isVI ? 'Vui lòng thử lại sau.' : 'Please try again later.')
      );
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

  const closeLinkGoogle = () => {
    setShowLinkGoogleModal(false);
    setLinkGooglePassword('');
    setLinkGoogleError('');
  };

  const handleLinkGoogle = async () => {
    if (isLinkingGoogle || googleOnlyAccount) return;
    if (!linkGooglePassword) {
      setLinkGoogleError('settings.googleLink.passwordRequired');
      return;
    }

    const platformClientId = Platform.select({
      android: googleAuthConfig.androidClientId,
      ios: googleAuthConfig.iosClientId,
      default: googleAuthConfig.webClientId,
    });
    if (!googleRequest || !platformClientId) {
      setLinkGoogleError('settings.googleLink.unavailable');
      return;
    }

    Keyboard.dismiss();
    setLinkGoogleError('');
    setIsLinkingGoogle(true);
    try {
      const result = await googlePromptAsync();
      if (result.type === 'cancel' || result.type === 'dismiss') return;
      const idToken = await resolveGoogleIdToken(result, googleRequest, platformClientId);
      if (!idToken) {
        setLinkGoogleError('settings.googleLink.googleFailed');
        return;
      }
      await accountApi.linkGoogle({
        currentPassword: linkGooglePassword,
        idToken,
      });
      closeLinkGoogle();
      toast.success(t('common.toast.googleLinked'), t('common.toast.success'));
    } catch (error) {
      const errorKey = error instanceof GoogleLinkError
        ? googleLinkErrorKeys.get(error.code) ?? 'settings.googleLink.failed'
        : 'settings.googleLink.failed';
      setLinkGoogleError(errorKey);
    } finally {
      setIsLinkingGoogle(false);
    }
  };

  const handleRenameMember = async () => {
    if (!selectedHouse || !renameMemberTarget || !renameMemberName.trim() || isRenamingMember) return;
    setIsRenamingMember(true);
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
    } finally {
      setIsRenamingMember(false);
    }
  };

  const handleRemoveMember = (member: MemberView) => {
    if (!selectedHouse || removingMemberId !== null) return;
    Alert.alert(
      isVI ? 'Xóa thành viên' : 'Remove Member',
      isVI ? `Bạn có chắc muốn xóa ${member.displayName} khỏi nhà?` : `Remove ${member.displayName} from this house?`,
      [
        { text: t('common.buttons.cancel'), style: 'cancel' },
        {
          text: t('common.buttons.delete'),
          style: 'destructive',
          onPress: async () => {
            setRemovingMemberId(member.houseMemberId);
            try {
              await houseApi.removeHouseMember(selectedHouse.house.houseId, member.houseMemberId);
              await loadHouseContext();
              toast.success(t('common.toast.memberRemoved'), t('common.toast.success'));
            } catch (error: any) {
              toast.error(
                error?.message || (isVI ? 'Xóa thành viên thất bại.' : 'Failed to remove member.'),
                t('common.toast.error')
              );
            } finally {
              setRemovingMemberId(null);
            }
          },
        },
      ]
    );
  };

  const handleLeaveHouse = () => {
    if (!selectedHouse || leavingHouse) return;
    setShowMembersModal(false);
    setLeaveHouseTarget(selectedHouse);
  };

  const confirmLeaveHouse = async () => {
    if (!leaveHouseTarget || leavingHouse) return;
    const targetHouseId = leaveHouseTarget.house.houseId;
    setLeavingHouse(true);
    try {
      await houseApi.leaveHouse(targetHouseId);
      setLeaveHouseTarget(null);
      await loadHouseContext();
      toast.info(t('common.toast.leftHouse'), t('common.toast.info'));
    } catch (error: any) {
      toast.error(
        error?.message || (isVI ? 'Thao tác thất bại.' : 'Failed to leave house.'),
        t('common.toast.error')
      );
    } finally {
      setLeavingHouse(false);
    }
  };

  const handleInviteMember = async () => {
    if (!selectedHouse || !inviteMemberEmail.trim() || isInvitingMember) return;
    setIsInvitingMember(true);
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
    } finally {
      setIsInvitingMember(false);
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

  const performLocalLogout = useCallback(async (options?: { skipApi?: boolean }) => {
    setLoginPassword('');
    setShowLoginPassword(false);
    setLoginEmail('');
    setOtpEmail('');
    setOtpCode('');
    setGoogleIdTokenInput('');
    setShowChangePasswordModal(false);
    setShowEditProfileModal(false);
    setUserAccount(null);
    setSubScreen('none');
    void configureBackgroundAlerts(null).catch(() => {});
    setPendingAlert(null);
    setFocusAlert(null);
    void Notifications.dismissAllNotificationsAsync().catch(() => {});
    houseSessionRef.current += 1;
    houseLoadSeqRef.current += 1;
    if (options?.skipApi) {
      await authStorage.clearAll().catch(() => {});
    } else {
      await authApi.logout().catch(() => {});
    }
    setIsAuthenticated(false);
    setAuthScreen('login');
    setActiveTab('overview');
    setMyHouses([]);
    activateHouse(null);
    setShowHousePicker(false);
    setHouseMembers([]);
    closeLinkGoogle();
    setUnreadAlertsCount(0);
    setIsHouseLoading(false);
    setShowInvitationsModal(false);
    setReceivedInvitations([]);
    setSentInvitations([]);
    setIsInvitationsLoading(false);
    setBusyInvitationId(null);
  }, []);

  const isAuthenticatedRef = useRef(isAuthenticated);
  isAuthenticatedRef.current = isAuthenticated;

  useEffect(() => {
    return authApi.onSessionExpired(() => {
      if (!isAuthenticatedRef.current) return;
      void performLocalLogout({ skipApi: true }).then(() => {
        toast.error(
          isVIRef.current
            ? 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.'
            : 'Your session has expired. Please sign in again.'
        );
      });
    });
  }, [performLocalLogout]);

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
            snapshot={snapshot} refreshRobot={refreshRobot} robotKnown={robotKnown}
            key={displayedHouseId}
            userName={userName}
            house={selectedHouse}
            houseLoading={isHouseLoading}
            liveAccess={liveAccess}
            historyAccess={historyAccess}
            missionRunAccess={missionRunAccess}
            robotCommandAccess={robotCommandAccess}
            onNavigateTab={(target) => selectTab(target)}
            onOpenAssistant={() => setSubScreen('assistant')}
            onOpenSensors={() => setSubScreen('sensors')}
            onOpenInvitations={openInvitations}
            pendingInvitesCount={receivedInvitations.length}
            onUnreadCountChange={updateUnreadCount}
            lang={isVI ? 'vi' : 'en'}
          />
        );

      case 'stream':
        return (
          <StreamPanel
            key={displayedHouseId}
            house={selectedHouse}
            lang={isVI ? 'vi' : 'en'}
            liveAccess={liveAccess}
            historyAccess={historyAccess}
            mediaAccess={mediaAccess}
            teleopAccess={teleopAccess}
            missionRunAccess={missionRunAccess}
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
                  ...(ev.status === 'UNKNOWN' ? { type: 'UNKNOWN_PERSON' } : {}),
                  page: 0,
                  size: 30,
                  sort: 'createdAt,desc',
                });
                const list = res.content;
                const targetDate = parseBackendDate(ev.capturedAt);
                const targetMs = targetDate ? targetDate.getTime() : NaN;
                let chosen: AlertItem | null = ev.status === 'UNKNOWN' ? list[0] ?? null : null;
                if (list.length > 0 && !Number.isNaN(targetMs)) {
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
                  // For non-stranger recognition events, require close timestamp match (<= 5 min)
                  if (ev.status !== 'UNKNOWN' && bestDiff > 5 * 60 * 1000) {
                    chosen = null;
                  }
                }
                if (chosen && selectedHouseIdRef.current === hid) {
                  setFocusAlert(chosen);
                } else if (selectedHouseIdRef.current === hid && ev.status !== 'UNKNOWN') {
                  toast.info(
                    isVI
                      ? 'Sự kiện nhận diện này không phát sinh cảnh báo sự cố.'
                      : 'This recognition event did not generate an incident alert.',
                    isVI ? 'Nhật ký' : 'Logs',
                  );
                }
              } catch {
                // Still navigate to alerts tab if lookup fails
              }
              if (selectedHouseIdRef.current === hid) {
                selectTab('alerts');
              }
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
            mode="combined"
            initialTab="missions"
            historyAccess={historyAccess}
            mediaAccess={mediaAccess}
            missionRunAccess={missionRunAccess}
            workflowManageAccess={workflowManageAccess}
            onRetryAccess={retryAccess}
            onDetailChange={setInDetailScreen}
          />
        );

      case 'alerts':
        return historyAccess !== 'allowed' ? (
          <View style={{ padding: 16 }}>
            <HouseAccessNotice
              state={historyAccess}
              vi={isVI}
              message={featureAccessMessage('alertHistory', historyAccess, isVI)}
              onRetry={retryAccess}
            />
          </View>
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
            alertRefreshSignal={alertRefreshSignal}
            focusAlert={focusAlert}
            onClearFocusAlert={() => setFocusAlert(null)}
          />
        );

      case 'settings': {
        return (
          <ScrollView contentContainerStyle={styles.scrollContainer} showsVerticalScrollIndicator={false}>
            {/* 1. User Profile Header Card (Tappable avatar badge to upload photo) */}
            <View style={styles.profileCard}>
              <View style={styles.profileHeader}>
                <Pressable
                  onPress={() => setShowAvatarModal(true)}
                  style={({ pressed }) => [styles.avatarTapWrap, pressed && { opacity: 0.78 }]}
                  accessibilityLabel={isVI ? 'Đổi ảnh đại diện' : 'Change avatar'}
                >
                  <Image
                    source={{ uri: userAvatar }}
                    style={styles.profileAvatar}
                  />
                  <View style={styles.avatarCameraBadge}>
                    <Camera size={12} color="#FFFFFF" />
                  </View>
                </Pressable>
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
                      <ShieldCheck size={12} color={ink("#1D4ED8")} />
                    ) : (
                      <User size={12} color={ink("#6D28D9")} />
                    )}
                    <Text style={[styles.rolePillText, role === 'admin' ? styles.rolePillTextAdmin : styles.rolePillTextMember]}>
                      {!selectedHouse
                        ? isHouseLoading
                          ? isVI
                            ? 'Đang tải...'
                            : 'Loading...'
                          : isVI
                          ? 'Chưa tham gia nhà'
                          : 'No home joined'
                        : role === 'admin'
                        ? t('common.roles.adminShort')
                        : t('common.roles.memberShort')}
                    </Text>
                  </View>
                </View>
              </View>
            </View>

            {/* 2. Home & Family Management Section */}
            <View style={styles.sectionHeaderRow}>
              <Text style={styles.settingsSectionTitle}>{t('settings.adminSectionTitle')}</Text>
            </View>

            <View style={styles.settingsGroup}>
              {!selectedHouse && !isHouseLoading && (
                <View style={styles.noHouseNoticeBox}>
                  <Text style={styles.noHouseNoticeTitle}>
                    {isVI ? 'Bạn chưa kết nối với ngôi nhà nào' : 'Not connected to any home'}
                  </Text>
                  <Text style={styles.noHouseNoticeSub}>
                    {isVI
                      ? 'Hãy kiểm tra mục Lời mời vào nhà để chấp nhận lời mời từ Gia chủ.'
                      : 'Check House Invitations below to join a home.'}
                  </Text>
                </View>
              )}

              <Pressable
                style={({ pressed }) => [styles.settingsItem, pressed && styles.settingsItemPressed]}
                onPress={() => setShowHousePicker(true)}
              >
                <View style={[styles.settingsIconBox, { backgroundColor: surface('#EFF6FF') }]}>
                  <Home size={18} color={ink("#2563EB")} />
                </View>
                <View style={styles.settingsItemContent}>
                  <Text style={styles.settingsItemTitle}>{isVI ? 'Ngôi nhà của tôi' : 'My Homes'}</Text>
                  <Text style={styles.settingsItemSub}>
                    {myHouses.length === 0
                      ? isVI
                        ? 'Chưa tham gia ngôi nhà nào'
                        : 'No homes joined yet'
                      : `${selectedHouse?.house.houseName ?? myHouses[0].house.houseName} · ${myHouses.length} ${
                          isVI ? 'nhà' : myHouses.length === 1 ? 'home' : 'homes'
                        }`}
                  </Text>
                </View>
                <ChevronRight size={18} color={ink("#94A3B8")} />
              </Pressable>

              {selectedHouse && (
                <Pressable
                  style={({ pressed }) => [styles.settingsItem, pressed && styles.settingsItemPressed]}
                  onPress={() => setSubScreen('sensors')}
                >
                  <View style={[styles.settingsIconBox, { backgroundColor: surface('#ECFDF5') }]}>
                    <Activity size={18} color={ink("#059669")} />
                  </View>
                  <View style={styles.settingsItemContent}>
                    <Text style={styles.settingsItemTitle}>
                      {isVI ? 'Cảm biến & Ngưỡng an toàn' : 'Sensors & Safety Thresholds'}
                    </Text>
                    <Text style={styles.settingsItemSub}>
                      {isVI
                        ? 'Xem 4 chỉ số cảm biến, cảnh báo và ngưỡng đang áp dụng'
                        : 'View 4 live sensors, recent alerts & thresholds'}
                    </Text>
                  </View>
                  <ChevronRight size={18} color={ink("#94A3B8")} />
                </Pressable>
              )}

              {role === 'admin' && selectedHouse && (
                <Pressable
                  style={({ pressed }) => [styles.settingsItem, pressed && styles.settingsItemPressed]}
                  onPress={() => setShowMembersModal(true)}
                >
                  <View style={[styles.settingsIconBox, { backgroundColor: surface('#F3E8FF') }]}>
                    <Users size={18} color={ink("#9333EA")} />
                  </View>
                  <View style={styles.settingsItemContent}>
                    <Text style={styles.settingsItemTitle}>{t('settings.membersTitle')}</Text>
                    <Text style={styles.settingsItemSub}>
                      {`${selectedHouse.house.houseName} · ${t('common.houseMembers.count', { count: houseMembers.length })}`}
                    </Text>
                  </View>
                  <ChevronRight size={18} color={ink("#94A3B8")} />
                </Pressable>
              )}

              {permissionsAvailable && (
                <Pressable
                  accessibilityRole="button"
                  style={({ pressed }) => [styles.settingsItem, pressed && styles.settingsItemPressed]}
                  onPress={() => setSubScreen('permissions')}
                >
                  <View style={[styles.settingsIconBox, { backgroundColor: surface('#ECFDF5') }]}>
                    <ShieldCheck size={19} color={ink('#047857')} />
                  </View>
                  <View style={styles.settingsItemContent}>
                    <Text style={styles.settingsItemTitle}>{isVI ? 'Phân quyền thành viên' : 'Member permissions'}</Text>
                    <Text style={styles.settingsItemSub}>
                      {isVI ? 'Chọn những gì mỗi người được xem và làm' : 'Choose what each person can see and do'}
                    </Text>
                  </View>
                  <ChevronRight size={18} color={ink('#94A3B8')} />
                </Pressable>
              )}

              {/* House Invitations */}
              <Pressable
                style={({ pressed }) => [styles.settingsItem, pressed && styles.settingsItemPressed]}
                onPress={openInvitations}
              >
                <View style={[styles.settingsIconBox, { backgroundColor: surface('#EFF6FF') }]}>
                  <Mail size={18} color={ink("#2563EB")} />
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
                <ChevronRight size={18} color={ink("#94A3B8")} />
              </Pressable>
            </View>

            {/* 3. Personal Account & Security Section */}
            <Text style={styles.settingsSectionTitle}>{t('settings.personalSectionTitle')}</Text>
            <View style={styles.settingsGroup}>
              {/* Edit Personal Info */}
              <Pressable 
                style={({ pressed }) => [styles.settingsItem, pressed && styles.settingsItemPressed]}
                onPress={() => {
                  setEditFullName(userName);
                  setEditPhone(userPhone);
                  setEditAvatarUrl(userAvatar);
                  setShowEditProfileModal(true);
                }}
              >
                <View style={[styles.settingsIconBox, { backgroundColor: surface('#EFF6FF') }]}>
                  <User size={18} color={ink("#2563EB")} />
                </View>
                <View style={styles.settingsItemContent}>
                  <Text style={styles.settingsItemTitle}>{t('settings.personalInfoTitle')}</Text>
                  <Text style={styles.settingsItemSub}>{userEmail || t('settings.personalInfoSub')}</Text>
                </View>
                <ChevronRight size={18} color={ink("#94A3B8")} />
              </Pressable>

              {/* Change Password */}
              <Pressable 
                style={({ pressed }) => [styles.settingsItem, pressed && styles.settingsItemPressed]}
                onPress={() => {
                  setCurrentPwd('');
                  setNewPwd('');
                  setConfirmNewPwd('');
                  setShowChangePasswordModal(true);
                }}
              >
                <View style={[styles.settingsIconBox, { backgroundColor: surface('#FEF3C7') }]}>
                  <KeyRound size={18} color={ink("#D97706")} />
                </View>
                <View style={styles.settingsItemContent}>
                  <Text style={styles.settingsItemTitle}>{t('settings.changePasswordTitle')}</Text>
                  <Text style={styles.settingsItemSub}>{t('settings.changePasswordSub')}</Text>
                </View>
                <ChevronRight size={18} color={ink("#94A3B8")} />
              </Pressable>

              {/* Link Google Account */}
              <Pressable 
                style={({ pressed }) => [styles.settingsItem, pressed && styles.settingsItemPressed]}
                onPress={() => setShowLinkGoogleModal(true)}
              >
                <View style={[styles.settingsIconBox, { backgroundColor: surface('#F8FAFC') }]}>
                  <GoogleLogoIcon />
                </View>
                <View style={styles.settingsItemContent}>
                  <Text style={styles.settingsItemTitle}>{t('settings.googleLink.title')}</Text>
                  <Text style={styles.settingsItemSub}>
                    {t(googleOnlyAccount ? 'settings.googleLink.active' : 'settings.googleLink.description')}
                  </Text>
                </View>
                <ChevronRight size={18} color={ink("#94A3B8")} />
              </Pressable>
            </View>

            {/* 4. Application Preferences Section */}
            <Text style={styles.settingsSectionTitle}>{t('settings.appPreferencesSectionTitle')}</Text>
            <View style={styles.settingsGroup}>
              <Pressable
                accessibilityRole="switch"
                accessibilityLabel={isVI ? 'Giao diện tối' : 'Dark mode'}
                accessibilityState={{ checked: dark }}
                onPress={() => {
                  toggleTheme();
                  toast.show({
                    type: 'success',
                    replaceKey: 'appearance',
                    duration: 1600,
                    message: dark
                      ? (isVI ? 'Đã bật giao diện sáng.' : 'Light mode is on.')
                      : (isVI ? 'Đã bật giao diện tối.' : 'Dark mode is on.'),
                  });
                }}
                style={({ pressed }) => [styles.settingsItem, pressed && styles.settingsItemPressed]}
              >
                <View style={[styles.settingsIconBox, { backgroundColor: surface('#F5F3FF') }]}>
                  <Moon size={18} color={ink('#7C3AED')} />
                </View>
                <View style={styles.settingsItemContent}>
                  <Text style={styles.settingsItemTitle}>{isVI ? 'Giao diện tối' : 'Dark mode'}</Text>
                  <Text style={styles.settingsItemSub}>
                    {dark ? (isVI ? 'Đang bật' : 'On') : (isVI ? 'Đang tắt' : 'Off')}
                  </Text>
                </View>
                <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
                  <Switch value={dark} trackColor={{ false: '#CBD5E1', true: '#2563EB' }} thumbColor="#FFFFFF" />
                </View>
              </Pressable>
              {/* Language Selection */}
              <Pressable 
                style={({ pressed }) => [styles.settingsItem, pressed && styles.settingsItemPressed]}
                onPress={() => setShowLangModal(true)}
              >
                <View style={[styles.settingsIconBox, { backgroundColor: surface('#ECFDF5') }]}>
                  <Globe size={18} color={ink("#059669")} />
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
              </Pressable>

            </View>

            {/* 5. LOGOUT BUTTON AT THE BOTTOM */}
            <TouchableOpacity 
              style={styles.logoutBtn}
              activeOpacity={0.8}
              onPress={handleLogout}
            >
              <LogOut size={18} color={ink("#DC2626")} />
              <Text style={styles.logoutBtnText}>{t('settings.logoutBtn')}</Text>
            </TouchableOpacity>
          </ScrollView>
        );
      }
    }
  };

  const renderThemeButton = () => (
    <TouchableOpacity
      accessibilityRole="button"
      accessibilityLabel={dark
        ? (isVI ? 'Chuyển sang giao diện sáng' : 'Switch to light mode')
        : (isVI ? 'Chuyển sang giao diện tối' : 'Switch to dark mode')}
      style={styles.themeButton}
      onPress={toggleTheme}
      hitSlop={6}
    >
      {dark ? <Sun size={18} color="#FCD376" /> : <Moon size={18} color="#2563EB" />}
    </TouchableOpacity>
  );

  const renderAuthBackBar = (disabled: boolean) => (
    <View style={styles.authTopBarRow}>
      <TouchableOpacity
        style={styles.regBackBtn}
        onPress={() => setAuthScreen('login')}
        disabled={disabled}
      >
        <ArrowLeft size={18} color={ink('#1E293B')} />
        <Text style={styles.regBackBtnText}>{t('settings.backToLogin')}</Text>
      </TouchableOpacity>
      {renderThemeButton()}
    </View>
  );

  const renderLoginScreen = () => (
    <ScrollView
      contentContainerStyle={styles.authScrollContainer}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
    >
      {/* Top Language Switcher Bar */}
      <View style={[styles.authTopBarRow, { justifyContent: 'flex-end', gap: 10 }]}>
        {renderThemeButton()}
        <TouchableOpacity
          style={styles.authLangPill}
          onPress={() => setShowLangModal(true)}
          activeOpacity={0.8}
        >
          <Globe size={13} color={ink("#2563EB")} />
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
            <Bot size={30} color={ink("#2563EB")} />
            <View style={styles.robotBeaconBadge}>
              <View style={styles.robotBeaconDot} />
            </View>
          </Animated.View>
        </View>

        <View style={styles.authBrandTextGroup}>
          <Text style={styles.authAppTitle}>HSMIBot</Text>
          <Text style={styles.authAppSubtitle} numberOfLines={2}>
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
            <Mail size={18} color={ink("#64748B")} />
            <TextInput 
              style={styles.inputField}
              placeholder={t('auth.emailPlaceholder')}
              placeholderTextColor={ink("#94A3B8")}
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
            <TouchableOpacity disabled={isAuthLoading} onPress={() => { setLoginPassword(''); setShowLoginPassword(false); setRecovering(true); }}>
              <Text style={styles.forgotPassText}>{t('auth.forgotPassword')}</Text>
            </TouchableOpacity>
          </View>
          <View style={styles.inputWrapper}>
            <Lock size={18} color={ink("#64748B")} />
            <TextInput 
              style={styles.inputField}
              placeholder={t('auth.passwordPlaceholder')}
              placeholderTextColor={ink("#94A3B8")}
              value={loginPassword}
              onChangeText={setLoginPassword}
              secureTextEntry={!showLoginPassword}
              autoCapitalize="none"
              editable={!isAuthLoading}
            />
            <TouchableOpacity onPress={() => setShowLoginPassword(!showLoginPassword)} style={styles.eyeBtn}>
              {showLoginPassword ? (
                <EyeOff size={18} color={ink("#64748B")} />
              ) : (
                <Eye size={18} color={ink("#64748B")} />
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
      {renderAuthBackBar(isAuthLoading)}

      {/* Register Card */}
      <View style={styles.authCard}>
        <View style={styles.regHeaderContainer}>
          <Text style={styles.authCardTitle}>{t('auth.registerTitle')}</Text>
        </View>

        {/* Full Name */}
        <View style={styles.inputGroup}>
          <Text style={styles.inputLabel}>{t('auth.fullNameLabel')}</Text>
          <View style={styles.inputWrapper}>
            <User size={18} color={ink("#64748B")} />
            <TextInput 
              style={styles.inputField}
              placeholder={t('auth.fullNamePlaceholder')}
              placeholderTextColor={ink("#94A3B8")}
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
            <Mail size={18} color={ink("#64748B")} />
            <TextInput 
              style={styles.inputField}
              placeholder={t('auth.regEmailPlaceholder')}
              placeholderTextColor={ink("#94A3B8")}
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
            <Phone size={18} color={ink("#64748B")} />
            <TextInput 
              style={styles.inputField}
              placeholder={t('auth.regPhonePlaceholder')}
              placeholderTextColor={ink("#94A3B8")}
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
            <Lock size={18} color={ink("#64748B")} />
            <TextInput 
              style={styles.inputField}
              placeholder={t('auth.regPasswordPlaceholder')}
              placeholderTextColor={ink("#94A3B8")}
              value={regPassword}
              onChangeText={setRegPassword}
              secureTextEntry={!showRegPassword}
              autoCapitalize="none"
              editable={!isAuthLoading}
            />
            <TouchableOpacity onPress={() => setShowRegPassword(!showRegPassword)} style={styles.eyeBtn}>
              {showRegPassword ? (
                <EyeOff size={18} color={ink("#64748B")} />
              ) : (
                <Eye size={18} color={ink("#64748B")} />
              )}
            </TouchableOpacity>
          </View>
        </View>

        {/* Confirm Password */}
        <View style={styles.inputGroup}>
          <Text style={styles.inputLabel}>{t('auth.confirmPasswordLabel')}</Text>
          <View style={styles.inputWrapper}>
            <Lock size={18} color={ink("#64748B")} />
            <TextInput 
              style={styles.inputField}
              placeholder={t('auth.confirmPasswordPlaceholder')}
              placeholderTextColor={ink("#94A3B8")}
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
      {renderAuthBackBar(otpLoading)}

      <View style={styles.authCard}>
        <View style={styles.otpHeaderIconBox}>
          <Mail size={32} color={ink("#2563EB")} />
        </View>

        <Text style={styles.authCardTitle}>{isVI ? 'Xác minh Email' : 'Verify Email'}</Text>
        <Text style={styles.authCardDesc}>
          {isVI
            ? 'Hệ thống đã gửi mã OTP 6 chữ số tới địa chỉ email của bạn:'
            : 'We have sent a 6-digit OTP code to your email address:'}
        </Text>

        {/* Email Badge */}
        <View style={styles.otpEmailBadge}>
          <Mail size={14} color={ink("#2563EB")} />
          <Text style={styles.otpEmailText}>{otpEmail}</Text>
        </View>

        {/* OTP Input Field */}
        <View style={styles.inputGroup}>
          <Text style={styles.inputLabel}>
            {isVI ? 'Nhập mã xác thực (6 số)' : 'Verification code (6 digits)'}
          </Text>
          <View style={styles.inputWrapper}>
            <KeyRound size={18} color={ink("#64748B")} />
            <TextInput 
              style={[styles.inputField, styles.otpInputField]}
              placeholder="000000"
              placeholderTextColor={ink("#94A3B8")}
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
              <Text style={styles.authPrimaryBtnText}>
                {isVI ? 'Kích hoạt tài khoản' : 'Activate Account'}
              </Text>
              <CheckCircle2 size={18} color="#FFFFFF" />
            </>
          )}
        </TouchableOpacity>

        {/* Resend OTP Row with Cooldown */}
        <View style={styles.otpResendContainer}>
          <Text style={styles.authFooterText}>
            {isVI ? 'Không nhận được mã? ' : "Didn't receive the code? "}
          </Text>
          {resendCooldown > 0 ? (
            <View style={styles.cooldownBadge}>
              <Clock size={12} color={ink("#64748B")} />
              <Text style={styles.cooldownText}>
                {isVI ? `Gửi lại sau (${resendCooldown}s)` : `Resend in (${resendCooldown}s)`}
              </Text>
            </View>
          ) : (
            <TouchableOpacity 
              onPress={handleResendOtp}
              disabled={resendLoading}
              style={styles.resendBtn}
            >
              {resendLoading ? (
                <ActivityIndicator size="small" color={ink("#2563EB")} />
              ) : (
                <Text style={styles.authLinkText}>
                  {isVI ? 'Gửi lại mã OTP' : 'Resend OTP'}
                </Text>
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
      <KeyboardAvoidingView
        style={styles.modalOverlay}
        behavior="padding"
        keyboardVerticalOffset={Platform.OS === 'ios' ? 12 : (StatusBar.currentHeight ?? 24)}
      >
        <TouchableOpacity
          style={StyleSheet.absoluteFill}
          activeOpacity={1}
          onPress={() => !isAuthLoading && setShowGoogleModal(false)}
        />
        <View style={styles.actionModalCard}>
          <View style={styles.modalHeader}>
            <View style={styles.modalHeaderTitleGroup}>
              <View style={[styles.langModalIconBox, { backgroundColor: surface('#EEF2FF') }]}>
                <Sparkles size={18} color={ink("#4F46E5")} />
              </View>
              <Text style={styles.modalTitle}>Đăng nhập với Google</Text>
            </View>
            <TouchableOpacity 
              style={styles.modalCloseBtn}
              onPress={() => setShowGoogleModal(false)}
              disabled={isAuthLoading}
            >
              <X size={18} color={ink("#64748B")} />
            </TouchableOpacity>
          </View>

          <Text style={styles.modalDesc}>
            {isVI
              ? 'Dán mã xác thực Google để đăng nhập vào tài khoản HSMIBot.'
              : 'Paste your Google verification code to sign in to HSMIBot.'}
          </Text>

          <View style={styles.inputGroup}>
            <Text style={styles.inputLabel}>
              {isVI ? 'Mã xác thực Google' : 'Google verification code'}
            </Text>
            <TextInput 
              style={[styles.inputField, styles.modalTextArea]}
              placeholder={isVI ? 'Dán mã xác thực tại đây...' : 'Paste verification code...'}
              placeholderTextColor={ink("#94A3B8")}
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
        </View>
      </KeyboardAvoidingView>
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
      <KeyboardAvoidingView
        style={styles.modalOverlay}
        behavior="padding"
        keyboardVerticalOffset={Platform.OS === 'ios' ? 12 : (StatusBar.currentHeight ?? 24)}
      >
        <TouchableOpacity
          style={StyleSheet.absoluteFill}
          activeOpacity={1}
          onPress={() => !isSavingProfile && setShowEditProfileModal(false)}
        />
        <View style={[styles.actionModalCard, { maxHeight: '90%' }]}>
          <ScrollView keyboardShouldPersistTaps="handled" bounces={false} showsVerticalScrollIndicator={false}>
          <View style={styles.modalHeader}>
            <View style={styles.modalHeaderTitleGroup}>
              <View style={[styles.langModalIconBox, { backgroundColor: surface('#EFF6FF') }]}>
                <User size={18} color={ink("#2563EB")} />
              </View>
              <Text style={styles.modalTitle}>
                {isVI ? 'Cập nhật thông tin cá nhân' : 'Update Personal Information'}
              </Text>
            </View>
            <TouchableOpacity 
              style={styles.modalCloseBtn}
              onPress={() => setShowEditProfileModal(false)}
              disabled={isSavingProfile}
            >
              <X size={18} color={ink("#64748B")} />
            </TouchableOpacity>
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.inputLabel}>{isVI ? 'Họ và tên *' : 'Full name *'}</Text>
            <TextInput 
              style={styles.modalInput}
              placeholder={isVI ? 'Nhập họ và tên đầy đủ' : 'Enter your full name'}
              placeholderTextColor={ink("#94A3B8")}
              value={editFullName}
              onChangeText={setEditFullName}
              editable={!isSavingProfile}
            />
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.inputLabel}>{isVI ? 'Số điện thoại' : 'Phone number'}</Text>
            <TextInput 
              style={styles.modalInput}
              placeholder={isVI ? 'VD: 0912345678' : 'e.g. 0912345678'}
              placeholderTextColor={ink("#94A3B8")}
              value={editPhone}
              onChangeText={setEditPhone}
              keyboardType="phone-pad"
              editable={!isSavingProfile}
            />
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.inputLabel}>
              {isVI ? 'Ảnh đại diện' : 'Profile photo'}
            </Text>
            <Pressable
              disabled={isSavingProfile}
              onPress={() => {
                setShowEditProfileModal(false);
                setShowAvatarModal(true);
              }}
              style={({ pressed }) => [
                styles.pickAvatarInlineBtn,
                pressed && { backgroundColor: surface('#DBEAFE'), borderColor: edge('#93C5FD') },
              ]}
            >
              <Camera size={16} color={ink("#2563EB")} />
              <Text style={styles.pickAvatarInlineText}>
                {isVI ? 'Chọn ảnh từ điện thoại' : 'Choose photo from phone'}
              </Text>
            </Pressable>
            <TextInput 
              style={[styles.modalInput, { marginTop: 8 }]}
              placeholder={
                isVI
                  ? 'Hoặc dán đường dẫn ảnh (https://...)'
                  : 'Or paste a photo link (https://...)'
              }
              placeholderTextColor={ink("#94A3B8")}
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
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <ActivityIndicator size="small" color="#FFFFFF" />
                <Text style={styles.modalPrimaryBtnText}>{isVI ? 'Đang lưu...' : 'Saving...'}</Text>
              </View>
            ) : (
              <Text style={styles.modalPrimaryBtnText}>{isVI ? 'Lưu thay đổi' : 'Save Changes'}</Text>
            )}
          </TouchableOpacity>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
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
      <KeyboardAvoidingView
        style={styles.modalOverlay}
        behavior="padding"
        keyboardVerticalOffset={Platform.OS === 'ios' ? 12 : (StatusBar.currentHeight ?? 24)}
      >
        <TouchableOpacity
          style={StyleSheet.absoluteFill}
          activeOpacity={1}
          onPress={() => !isSavingPassword && setShowChangePasswordModal(false)}
        />
        <View style={[styles.actionModalCard, { maxHeight: '90%' }]}>
          <ScrollView keyboardShouldPersistTaps="handled" bounces={false} showsVerticalScrollIndicator={false}>
          <View style={styles.modalHeader}>
            <View style={styles.modalHeaderTitleGroup}>
              <View style={[styles.langModalIconBox, { backgroundColor: surface('#FEF3C7') }]}>
                <KeyRound size={18} color={ink("#D97706")} />
              </View>
              <Text style={styles.modalTitle}>
                {isVI ? 'Đổi mật khẩu' : 'Change Password'}
              </Text>
            </View>
            <TouchableOpacity 
              style={styles.modalCloseBtn}
              onPress={() => setShowChangePasswordModal(false)}
              disabled={isSavingPassword}
            >
              <X size={18} color={ink("#64748B")} />
            </TouchableOpacity>
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.inputLabel}>
              {isVI ? 'Mật khẩu hiện tại *' : 'Current password *'}
            </Text>
            <TextInput 
              style={styles.modalInput}
              placeholder={isVI ? 'Nhập mật khẩu hiện tại' : 'Enter current password'}
              placeholderTextColor={ink("#94A3B8")}
              value={currentPwd}
              onChangeText={setCurrentPwd}
              secureTextEntry
              autoCapitalize="none"
              editable={!isSavingPassword}
            />
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.inputLabel}>
              {isVI ? 'Mật khẩu mới (tối thiểu 8 ký tự) *' : 'New password (min 8 characters) *'}
            </Text>
            <TextInput 
              style={styles.modalInput}
              placeholder={isVI ? 'Nhập mật khẩu mới' : 'Enter new password'}
              placeholderTextColor={ink("#94A3B8")}
              value={newPwd}
              onChangeText={setNewPwd}
              secureTextEntry
              autoCapitalize="none"
              editable={!isSavingPassword}
            />
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.inputLabel}>
              {isVI ? 'Xác nhận mật khẩu mới *' : 'Confirm new password *'}
            </Text>
            <TextInput 
              style={styles.modalInput}
              placeholder={isVI ? 'Nhập lại mật khẩu mới' : 'Re-enter new password'}
              placeholderTextColor={ink("#94A3B8")}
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
              <Text style={styles.modalPrimaryBtnText}>
                {isVI ? 'Cập nhật mật khẩu' : 'Update Password'}
              </Text>
            )}
          </TouchableOpacity>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );

  // Link Google Account Modal
  const renderLinkGoogleModal = () => (
    <Modal
      visible={showLinkGoogleModal}
      transparent
      animationType="fade"
      onRequestClose={() => { if (!isLinkingGoogle) closeLinkGoogle(); }}
    >
      <KeyboardAvoidingView
        style={styles.modalOverlay}
        behavior="padding"
        keyboardVerticalOffset={Platform.OS === 'ios' ? 12 : (StatusBar.currentHeight ?? 24)}
      >
        <TouchableOpacity
          style={StyleSheet.absoluteFill}
          accessible={false}
          activeOpacity={1}
          onPress={closeLinkGoogle}
          disabled={isLinkingGoogle}
        />
        <View style={[styles.actionModalCard, styles.googleLinkCard]} accessibilityViewIsModal>
          <ScrollView keyboardShouldPersistTaps="handled" bounces={false}>
            <View style={styles.googleLinkHeader}>
              <View style={styles.googleLinkLogo}>
                <GoogleLogoIcon />
              </View>
              <TouchableOpacity
                style={styles.modalCloseBtn}
                accessibilityRole="button"
                accessibilityLabel={t('common.buttons.close')}
                hitSlop={6}
                onPress={closeLinkGoogle}
                disabled={isLinkingGoogle}
              >
                <X size={18} color={ink("#64748B")} />
              </TouchableOpacity>
            </View>
            <Text style={styles.googleLinkTitle} accessibilityRole="header">
              {t('settings.googleLink.title')}
            </Text>
            <Text style={styles.modalDesc}>
              {t(googleOnlyAccount ? 'settings.googleLink.active' : 'settings.googleLink.description')}
            </Text>

            {googleOnlyAccount ? (
              <TouchableOpacity style={styles.modalPrimaryBtn} onPress={closeLinkGoogle} accessibilityRole="button">
                <Text style={styles.modalPrimaryBtnText}>{t('common.buttons.close')}</Text>
              </TouchableOpacity>
            ) : (
              <>
                <Text style={styles.googleLinkHint}>{t('settings.googleLink.emailHint', { email: userEmail })}</Text>
                <View style={styles.inputGroup}>
                  <Text style={styles.inputLabel}>{t('settings.googleLink.passwordLabel')}</Text>
                  <TextInput
                    style={styles.modalInput}
                    accessibilityLabel={t('settings.googleLink.passwordLabel')}
                    placeholder={t('settings.googleLink.passwordPlaceholder')}
                    placeholderTextColor={ink("#64748B")}
                    value={linkGooglePassword}
                    onChangeText={(password) => {
                      setLinkGooglePassword(password);
                      setLinkGoogleError('');
                    }}
                    secureTextEntry
                    autoCapitalize="none"
                    autoComplete="current-password"
                    editable={!isLinkingGoogle}
                  />
                </View>
                {linkGoogleError !== '' && (
                  <Text style={styles.googleLinkError} accessibilityLiveRegion="polite">
                    {t(linkGoogleError)}
                  </Text>
                )}
                <TouchableOpacity
                  style={[styles.modalPrimaryBtn, styles.googleLinkButton, isLinkingGoogle && { opacity: 0.7 }]}
                  onPress={handleLinkGoogle}
                  disabled={isLinkingGoogle}
                  accessibilityRole="button"
                  accessibilityState={{ disabled: isLinkingGoogle, busy: isLinkingGoogle }}
                >
                  {isLinkingGoogle && <ActivityIndicator size="small" color="#FFFFFF" />}
                  <Text style={styles.modalPrimaryBtnText}>
                    {t(isLinkingGoogle ? 'settings.googleLink.linking' : 'settings.googleLink.continue')}
                  </Text>
                </TouchableOpacity>
              </>
            )}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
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
                <Globe size={18} color={ink("#2563EB")} />
              </View>
              <Text style={styles.modalTitle}>{t('settings.selectLanguageModalTitle')}</Text>
            </View>
            <TouchableOpacity 
              style={styles.modalCloseBtn}
              onPress={() => setShowLangModal(false)}
            >
              <X size={18} color={ink("#64748B")} />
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
                    <View style={{ flex: 1, marginRight: 8 }}>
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
      <KeyboardAvoidingView
        style={styles.modalOverlay}
        behavior="padding"
        keyboardVerticalOffset={Platform.OS === 'ios' ? 12 : (StatusBar.currentHeight ?? 24)}
      >
        <TouchableOpacity
          style={StyleSheet.absoluteFill}
          activeOpacity={1}
          onPress={() => setShowServerModal(false)}
        />
        <View style={[styles.serverModalCard, { maxHeight: '90%' }]}>
          <ScrollView keyboardShouldPersistTaps="handled" bounces={false} showsVerticalScrollIndicator={false}>
          <View style={styles.modalHeader}>
            <View style={styles.modalHeaderTitleGroup}>
              <View style={[styles.langModalIconBox, { backgroundColor: surface('#EFF6FF') }]}>
                <Server size={18} color={ink("#2563EB")} />
              </View>
              <Text style={styles.modalTitle}>
                {isVI ? 'Cấu Hình Máy Chủ' : 'Server Configuration'}
              </Text>
            </View>
            <TouchableOpacity 
              style={styles.modalCloseBtn}
              onPress={() => setShowServerModal(false)}
            >
              <X size={18} color={ink("#64748B")} />
            </TouchableOpacity>
          </View>

          <Text style={styles.serverModalDesc}>
            {isVI 
              ? 'Địa chỉ kết nối tới hệ thống HSMIBot. Chọn kết nối phù hợp khi sử dụng trên điện thoại.'
              : 'HSMIBot connection address. Choose a preset or enter your system address.'}
          </Text>

          {/* Input URL */}
          <View style={styles.serverInputGroup}>
            <Text style={styles.inputLabel}>{isVI ? 'ĐỊA CHỈ KẾT NỐI' : 'CONNECTION ADDRESS'}</Text>
            <View style={styles.inputWrapper}>
              <Server size={18} color={ink("#64748B")} />
              <TextInput 
                style={styles.inputField}
                placeholder="http://10.1.156.164:8080"
                placeholderTextColor={ink("#94A3B8")}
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
              <Text style={styles.presetPillText}>
                {isVI ? 'Máy ảo (10.0.2.2)' : 'Emulator (10.0.2.2)'}
              </Text>
            </TouchableOpacity>
          </View>

          {/* Ping status notification if tested */}
          {serverPingStatus && (
            <View style={[
              styles.serverPingBox, 
              serverPingStatus.ok ? styles.serverPingBoxSuccess : styles.serverPingBoxError
            ]}>
              {serverPingStatus.ok ? (
                <CheckCircle2 size={16} color={ink("#16A34A")} />
              ) : (
                <AlertCircle size={16} color={ink("#DC2626")} />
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
                      ? 'Không thể kết nối. Vui lòng kiểm tra lại địa chỉ hoặc kết nối mạng.' 
                      : 'Connection failed. Check the address or network connection.',
                  });
                }
              }}
            >
              {isTestingServer ? (
                <ActivityIndicator size="small" color={ink("#2563EB")} />
              ) : (
                <Text style={styles.serverTestBtnText}>{isVI ? 'Kiểm tra' : 'Test Connection'}</Text>
              )}
            </TouchableOpacity>

            <TouchableOpacity 
              style={styles.serverSaveBtn}
              onPress={async () => {
                const target = inputServerUrl.trim();
                if (!target) {
                  toast.error(isVI ? 'Vui lòng nhập địa chỉ kết nối' : 'Please enter a connection address', isVI ? 'Lỗi' : 'Error');
                  return;
                }
                const saved = await setApiBaseUrl(target);
                setCurrentServerUrl(saved);
                setShowServerModal(false);
                toast.success(
                  isVI ? 'Đã lưu địa chỉ kết nối mới.' : 'Connection address saved.',
                  isVI ? 'Thành công' : 'Success'
                );
              }}
            >
              <Text style={styles.serverSaveBtnText}>{isVI ? 'Lưu' : 'Save'}</Text>
            </TouchableOpacity>
          </View>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );

  // Authentication Gate: Render Login, Register, or Verify OTP if not logged in
  if (!isAuthReady) {
    return (
      <SafeAreaView style={styles.container}>
        <StatusBar barStyle={dark ? 'light-content' : 'dark-content'} />
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          <ActivityIndicator size="large" color={ink("#2563EB")} />
          <Text style={{ marginTop: 12, color: ink('#64748B'), fontWeight: '700' }}>
            {isVI ? 'Đang kiểm tra phiên đăng nhập...' : 'Checking your session...'}
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  if (!isAuthenticated) {
    return (
      <SafeAreaView style={styles.container}>
        <StatusBar barStyle={dark ? 'light-content' : 'dark-content'} />
        <KeyboardAvoidingView 
          behavior="padding"
          keyboardVerticalOffset={Platform.OS === 'ios' ? 12 : (StatusBar.currentHeight ?? 24)}
          style={{ flex: 1 }}
        >
          {authScreen === 'login' && renderLoginScreen()}
          {authScreen === 'register' && renderRegisterScreen()}
          {authScreen === 'verify_otp' && renderOtpScreen()}
        </KeyboardAvoidingView>
        {recovering && <PasswordRecovery vi={isVI} initialEmail={loginEmail}
          onClose={() => setRecovering(false)} onSuccess={email => {
            setRecovering(false);
            setLoginEmail(email);
            Alert.alert(isVI ? 'Đã đổi mật khẩu' : 'Password reset', isVI ? 'Bạn có thể đăng nhập bằng mật khẩu mới.' : 'Sign in with your new password.');
          }} />}
        {renderLanguageModal()}
      </SafeAreaView>
    );
  }

  const showBlockingOutage =
    isAuthenticated &&
    backendConn.unavailable &&
    (backendConn.level === 'blocking' ||
      (!selectedHouse && myHouses.length === 0 && !isHouseLoading));
  const showBannerOutage = isAuthenticated && backendConn.unavailable && !showBlockingOutage;

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle={dark ? 'light-content' : 'dark-content'} />

      {subScreen === 'permissions' && permissionsAvailable && selectedHouse ? (
        <MemberPermissionsScreen
          key={`${displayedHouseId}:${selectedHouse.membership.houseMemberId}`}
          house={selectedHouse}
          vi={isVI}
          onBack={() => setSubScreen('none')}
        />
      ) : subScreen === 'assistant' ? (
        <RobotAssistantScreen
          key={`${userAccount?.accountId}:${displayedHouseId}:${robotCommandAccess === 'allowed'}:${historyAccess === 'allowed'}:${missionRunAccess === 'allowed'}`}
          accountId={userAccount?.accountId}
          canReadHistory={historyAccess === 'allowed'}
          canRunMission={missionRunAccess === 'allowed'}
          snapshot={snapshot}
          refreshRobot={refreshRobot}
          house={selectedHouse}
          robotConnected={robotConnected}
          robotCommandAccess={robotCommandAccess}
          onRetryAccess={retryAccess}
          lang={isVI ? 'vi' : 'en'}
          onBack={() => setSubScreen('none')}
        />
      ) : subScreen === 'sensors' ? (
        <SensorSafetyScreen
          key={displayedHouseId} snapshot={snapshot} refreshRobot={refreshRobot} robotKnown={robotKnown}
          house={selectedHouse}
          historyAccess={historyAccess}
          robotConnected={robotConnected}
          lang={isVI ? 'vi' : 'en'}
          onBack={() => setSubScreen('none')}
        />
      ) : (
        <>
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
              setPendingAlert(null);
              setFocusAlert(incomingBannerAlert);
              setIncomingBannerAlert(null);
              selectTab('alerts');
            }}
          >
            <View style={styles.liveAlertIconBox}>
              <ShieldAlert size={18} color={ink("#DC2626")} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.liveAlertTitle} numberOfLines={1}>
                {incomingBannerAlert.title}
              </Text>
              <Text style={styles.liveAlertMsg} numberOfLines={1}>
                {sanitizeAlertMessage(incomingBannerAlert, isVI)}
              </Text>
              {alertAreaLabel(incomingBannerAlert, isVI) && (
                <Text style={styles.liveAlertMsg} numberOfLines={1}>{alertAreaLabel(incomingBannerAlert, isVI)}</Text>
              )}
            </View>
            <TouchableOpacity
              onPress={() => setIncomingBannerAlert(null)}
              style={styles.liveAlertClose}
            >
              <X size={15} color={ink("#64748B")} />
            </TouchableOpacity>
          </TouchableOpacity>
        </Animated.View>
      )}
      
      {/* Per-Screen Header Bar (hidden automatically inside any Detail screen) */}
      {!inDetailScreen && (
        <View style={styles.topRoleBar}>
          <View style={styles.headerTitleGroup}>
            <View style={styles.headerLogoIconBox}>
              {activeTab === 'overview' && <Bot size={19} color={ink("#2563EB")} />}
              {activeTab === 'stream' && <Video size={19} color={ink("#2563EB")} />}
              {activeTab === 'workflow' && <Route size={19} color={ink("#2563EB")} />}
              {activeTab === 'alerts' && <ClipboardList size={19} color={ink("#2563EB")} />}
              {activeTab === 'settings' && <Settings size={19} color={ink("#2563EB")} />}
            </View>
            <Text style={styles.topLogo}>
              {activeTab === 'overview'
                ? 'HSMIBot'
                : activeTab === 'stream'
                ? isVI
                  ? 'Camera & Lái'
                  : 'Camera & Drive'
                : activeTab === 'workflow'
                ? isVI
                  ? 'Tuần tra'
                  : 'Patrol'
                : activeTab === 'alerts'
                ? isVI
                  ? 'Nhật ký'
                  : 'Logs'
                : isVI
                ? 'Cài đặt'
                : 'Settings'}
            </Text>
          </View>

          <View style={styles.headerRightGroup}>
            {activeTab === 'alerts' && historyAccess === 'allowed' && (
              <Pressable
                accessibilityLabel={isVI ? 'Đánh dấu tất cả đã đọc' : 'Mark all as read'}
                style={({ pressed }) => [
                  styles.headerMarkAllBtn,
                  pressed && { backgroundColor: surface('#CBD5E1') },
                ]}
                onPress={() => setMarkAllAlertSignal((n) => n + 1)}
              >
                <CheckCheck size={16} color={ink("#1D4ED8")} />
              </Pressable>
            )}
            <View
              accessibilityLabel={
                robotConnected
                  ? isVI
                    ? 'Robot đang sẵn sàng'
                    : 'Robot ready'
                  : isVI
                  ? 'Robot ngoại tuyến'
                  : 'Robot offline'
              }
              style={[
                styles.robotConnBadge,
                robotConnected ? styles.robotConnOnline : styles.robotConnOffline,
              ]}
            >
              {robotConnected ? (
                <Wifi size={13} color={ink("#16A34A")} />
              ) : (
                <WifiOff size={13} color={ink("#DC2626")} />
              )}
              <Text
                style={[
                  styles.robotConnText,
                  { color: ink(robotConnected ? '#15803D' : '#B91C1C') },
                ]}
              >
                {!robotKnown && displayedHouseId ? (isVI ? 'Đang kiểm tra' : 'Checking') : robotConnected ? (isVI ? 'Trực tuyến' : 'Online') : isVI ? 'Ngoại tuyến' : 'Offline'}
              </Text>
            </View>
          </View>
        </View>
      )}

      {/* Level 1 Slim Connectivity Banner during brief network drops */}
      {showBannerOutage && (
        <MobileOfflineBanner phoneOffline={phoneOffline}
          lang={isVI ? 'vi' : 'en'}
          reconnecting={reconnectingBackend}
          onRetry={() => void handleRetryBackendConnection()}
        />
      )}

      {/* Main View Area with Smooth Tab Transition */}
      <Animated.View style={[styles.mainView, { opacity: tabFade, transform: [{ translateY: tabSlide }] }]}>
        {renderContent()}
      </Animated.View>

      {/* Bottom 5 Navigation Tabs: Trang chủ -> Camera -> Tuần tra -> Nhật ký -> Cài đặt */}
      <View style={styles.bottomNav}>
        <Pressable style={styles.navItem} onPress={() => selectTab('overview')}>
          {({ pressed }) => (
            <>
              <View style={[styles.navIconPill, activeTab === 'overview' && styles.navIconPillActive, pressed && styles.navIconPillPressed]}>
                <Home size={20} color={ink(activeTab === 'overview' ? '#2563EB' : '#64748B')} />
              </View>
              <Text style={[styles.navText, activeTab === 'overview' && styles.navTextActive]}>
                {t('common.tabs.overview')}
              </Text>
            </>
          )}
        </Pressable>

        <Pressable style={styles.navItem} onPress={() => selectTab('stream')}>
          {({ pressed }) => (
            <>
              <View style={[styles.navIconPill, activeTab === 'stream' && styles.navIconPillActive, pressed && styles.navIconPillPressed]}>
                <Video size={20} color={ink(activeTab === 'stream' ? '#2563EB' : '#64748B')} />
              </View>
              <Text style={[styles.navText, activeTab === 'stream' && styles.navTextActive]}>
                {t('common.tabs.stream')}
              </Text>
            </>
          )}
        </Pressable>

        <Pressable style={styles.navItem} onPress={() => selectTab('workflow')}>
          {({ pressed }) => (
            <>
              <View style={[styles.navIconPill, activeTab === 'workflow' && styles.navIconPillActive, pressed && styles.navIconPillPressed]}>
                <Route size={20} color={ink(activeTab === 'workflow' ? '#2563EB' : '#64748B')} />
              </View>
              <Text style={[styles.navText, activeTab === 'workflow' && styles.navTextActive]}>
                {t('common.tabs.workflow')}
              </Text>
            </>
          )}
        </Pressable>

        <Pressable style={styles.navItem} onPress={() => selectTab('alerts')}>
          {({ pressed }) => (
            <>
              <View style={[styles.navIconPill, activeTab === 'alerts' && styles.navIconPillActive, pressed && styles.navIconPillPressed]}>
                <ClipboardList size={20} color={ink(activeTab === 'alerts' ? '#2563EB' : '#64748B')} />
                {historyAccess === 'allowed' && unreadAlertsCount > 0 && (
                  <View style={styles.navBadge}>
                    <Text style={styles.navBadgeText}>{unreadAlertsCount > 99 ? '99+' : unreadAlertsCount}</Text>
                  </View>
                )}
              </View>
              <Text style={[styles.navText, activeTab === 'alerts' && styles.navTextActive]}>
                {t('common.tabs.alerts')}
              </Text>
            </>
          )}
        </Pressable>

        <Pressable style={styles.navItem} onPress={() => selectTab('settings')}>
          {({ pressed }) => (
            <>
              <View style={[styles.navIconPill, activeTab === 'settings' && styles.navIconPillActive, pressed && styles.navIconPillPressed]}>
                <Settings size={20} color={ink(activeTab === 'settings' ? '#2563EB' : '#64748B')} />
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
            </>
          )}
        </Pressable>
      </View>
        </>
      )}

      {renderLanguageModal()}
      {renderEditProfileModal()}
      {renderChangePasswordModal()}
      {renderLinkGoogleModal()}
      <AvatarPickerModal
        visible={showAvatarModal}
        currentAvatar={userAvatar}
        lang={isVI ? 'vi' : 'en'}
        onClose={() => setShowAvatarModal(false)}
        onUpdated={(updatedAccount) => applyAccount(updatedAccount)}
      />
      <Modal
        visible={showHousePicker}
        transparent
        animationType="fade"
        onRequestClose={() => {
          if (leavingHouse) return;
          if (leaveHouseTarget) {
            setLeaveHouseTarget(null);
            return;
          }
          setShowHousePicker(false);
        }}
      >
        <View style={styles.modalOverlay}>
          {leaveHouseTarget ? (
            <View style={styles.actionModalCard}>
              <View style={styles.leaveConfirmHeader}>
                <View style={styles.leaveConfirmIconBadge}>
                  <LogOut size={20} color={ink("#DC2626")} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.modalTitle}>
                    {isVI ? 'Xác nhận rời nhà' : 'Confirm Leave Home'}
                  </Text>
                  <Text style={styles.leaveConfirmSub}>
                    {isVI
                      ? `Bạn có chắc chắn muốn rời khỏi "${leaveHouseTarget.house.houseName}"? Bạn sẽ không còn xem camera hay nhận cảnh báo từ ngôi nhà này.`
                      : `Are you sure you want to leave "${leaveHouseTarget.house.houseName}"? You will lose camera and alert access for this home.`}
                  </Text>
                </View>
              </View>

              <View style={styles.leaveConfirmFooter}>
                <Pressable
                  disabled={leavingHouse}
                  onPress={() => setLeaveHouseTarget(null)}
                  style={({ pressed }) => [
                    styles.leaveCancelBtn,
                    pressed && !leavingHouse && { backgroundColor: surface('#CBD5E1') },
                    leavingHouse && { opacity: 0.6 },
                  ]}
                >
                  <Text style={styles.leaveCancelBtnText}>{isVI ? 'Hủy' : 'Cancel'}</Text>
                </Pressable>
                <Pressable
                  disabled={leavingHouse}
                  onPress={() => void confirmLeaveHouse()}
                  style={({ pressed }) => [
                    styles.leaveConfirmBtn,
                    pressed && !leavingHouse && { backgroundColor: surface('#B91C1C') },
                    leavingHouse && { opacity: 0.7 },
                  ]}
                >
                  {leavingHouse ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : (
                    <LogOut size={15} color="#FFFFFF" />
                  )}
                  <Text style={styles.leaveConfirmBtnText}>
                    {leavingHouse
                      ? isVI
                        ? 'Đang rời...'
                        : 'Leaving...'
                      : isVI
                      ? 'Xác nhận'
                      : 'Confirm'}
                  </Text>
                </Pressable>
              </View>
            </View>
          ) : (
            <View style={styles.actionModalCard}>
              <View style={styles.modalHeader}>
                <View style={styles.modalHeaderTitleGroup}>
                  <View style={[styles.langModalIconBox, { backgroundColor: surface('#EFF6FF') }]}>
                    <Home size={18} color={ink("#2563EB")} />
                  </View>
                  <Text style={styles.modalTitle}>
                    {isVI ? 'Ngôi nhà của tôi' : 'My Homes'}
                  </Text>
                </View>
                <Pressable
                  style={({ pressed }) => [
                    styles.modalCloseBtn,
                    pressed && { backgroundColor: surface('#CBD5E1') },
                  ]}
                  onPress={() => setShowHousePicker(false)}
                >
                  <X size={18} color={ink("#64748B")} />
                </Pressable>
              </View>

              {myHouses.length === 0 ? (
                <View style={styles.emptyHousesModalBox}>
                  <Text style={styles.emptyHousesModalText}>
                    {isVI
                      ? 'Bạn chưa tham gia ngôi nhà nào. Hãy kiểm tra mục Lời mời vào nhà.'
                      : 'No homes joined yet. Check House Invitations to join.'}
                  </Text>
                </View>
              ) : (
                <ScrollView style={{ maxHeight: 340 }} contentContainerStyle={{ gap: 8 }}>
                  {myHouses.map((house) => {
                    const isSelected = house.house.houseId === selectedHouse?.house.houseId;
                    const canLeave = house.membership.role !== 'OWNER';
                    return (
                      <View
                        key={house.house.houseId}
                        style={[
                          styles.houseModalRow,
                          isSelected && styles.houseModalRowActive,
                        ]}
                      >
                        <Pressable
                          style={({ pressed }) => [
                            styles.houseModalSelectArea,
                            pressed && { backgroundColor: surface('#E2E8F0') },
                          ]}
                          onPress={() => {
                            setShowHousePicker(false);
                            void loadHouseContext({ preferredHouse: house });
                          }}
                        >
                          <View style={{ flex: 1 }}>
                            <Text style={styles.settingsItemTitle} numberOfLines={1}>
                              {house.house.houseName}
                            </Text>
                            <Text style={styles.settingsItemSub}>
                              {t(
                                house.membership.role === 'OWNER'
                                  ? 'common.houseMembers.owner'
                                  : 'common.houseMembers.member',
                              )}
                            </Text>
                          </View>
                          {isSelected && <Check size={17} color={ink("#2563EB")} />}
                        </Pressable>

                        {canLeave && (
                          <Pressable
                            onPress={() => setLeaveHouseTarget(house)}
                            disabled={leavingHouse}
                            accessibilityLabel={isVI ? `Rời nhà ${house.house.houseName}` : `Leave ${house.house.houseName}`}
                            style={({ pressed }) => [
                              styles.leaveHouseIconBtn,
                              pressed && { backgroundColor: surface('#FECACA'), borderColor: edge('#F87171') },
                            ]}
                          >
                            <LogOut size={16} color={ink("#DC2626")} />
                          </Pressable>
                        )}
                      </View>
                    );
                  })}
                </ScrollView>
              )}

              <Pressable
                style={({ pressed }) => [
                  styles.modalPrimaryBtn,
                  pressed && { backgroundColor: surface('#1D4ED8') },
                ]}
                onPress={() => setShowHousePicker(false)}
              >
                <Text style={styles.modalPrimaryBtnText}>{t('common.buttons.close')}</Text>
              </Pressable>
            </View>
          )}
        </View>
      </Modal>

      {/* Standalone Leave House Modal when opened outside My Homes modal */}
      <Modal
        visible={Boolean(leaveHouseTarget) && !showHousePicker}
        transparent
        animationType="fade"
        onRequestClose={() => {
          if (!leavingHouse) setLeaveHouseTarget(null);
        }}
      >
        <View style={styles.modalOverlay}>
          {leaveHouseTarget && (
            <View style={styles.actionModalCard}>
              <View style={styles.leaveConfirmHeader}>
                <View style={styles.leaveConfirmIconBadge}>
                  <LogOut size={20} color={ink("#DC2626")} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.modalTitle}>
                    {isVI ? 'Xác nhận rời nhà' : 'Confirm Leave Home'}
                  </Text>
                  <Text style={styles.leaveConfirmSub}>
                    {isVI
                      ? `Bạn có chắc chắn muốn rời khỏi "${leaveHouseTarget.house.houseName}"? Bạn sẽ không còn xem camera hay nhận cảnh báo từ ngôi nhà này.`
                      : `Are you sure you want to leave "${leaveHouseTarget.house.houseName}"? You will lose camera and alert access for this home.`}
                  </Text>
                </View>
              </View>

              <View style={styles.leaveConfirmFooter}>
                <Pressable
                  disabled={leavingHouse}
                  onPress={() => setLeaveHouseTarget(null)}
                  style={({ pressed }) => [
                    styles.leaveCancelBtn,
                    pressed && !leavingHouse && { backgroundColor: surface('#CBD5E1') },
                    leavingHouse && { opacity: 0.6 },
                  ]}
                >
                  <Text style={styles.leaveCancelBtnText}>{isVI ? 'Hủy' : 'Cancel'}</Text>
                </Pressable>
                <Pressable
                  disabled={leavingHouse}
                  onPress={() => void confirmLeaveHouse()}
                  style={({ pressed }) => [
                    styles.leaveConfirmBtn,
                    pressed && !leavingHouse && { backgroundColor: surface('#B91C1C') },
                    leavingHouse && { opacity: 0.7 },
                  ]}
                >
                  {leavingHouse ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : (
                    <LogOut size={15} color="#FFFFFF" />
                  )}
                  <Text style={styles.leaveConfirmBtnText}>
                    {leavingHouse
                      ? isVI
                        ? 'Đang rời...'
                        : 'Leaving...'
                      : isVI
                      ? 'Xác nhận'
                      : 'Confirm'}
                  </Text>
                </Pressable>
              </View>
            </View>
          )}
        </View>
      </Modal>
      <HouseMembersModal
        visible={showMembersModal && role === 'admin'}
        house={selectedHouse}
        members={houseMembers}
        loading={isHouseLoading}
        canManage={selectedHouse?.membership.role === 'OWNER'}
        removingMemberId={removingMemberId}
        leaving={leavingHouse}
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
        onRequestClose={() => { if (!isRenamingMember) setRenameMemberTarget(null); }}
      >
        <KeyboardAvoidingView
        style={styles.modalOverlay}
        behavior="padding"
        keyboardVerticalOffset={Platform.OS === 'ios' ? 12 : (StatusBar.currentHeight ?? 24)}
      >
          <View style={styles.actionModalCard}>
            <Text style={styles.modalTitle}>{isVI ? 'Đổi tên thành viên' : 'Rename Member'}</Text>
            <TextInput
              value={renameMemberName}
              onChangeText={setRenameMemberName}
              placeholder={isVI ? 'Tên hiển thị' : 'Display name'}
              style={styles.modalInput}
              editable={!isRenamingMember}
              autoFocus
            />
            <TouchableOpacity
              style={[styles.modalPrimaryBtn, isRenamingMember && { opacity: 0.7 }]}
              disabled={isRenamingMember}
              onPress={() => void handleRenameMember()}
            >
              {isRenamingMember ? (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <ActivityIndicator size="small" color="#FFFFFF" />
                  <Text style={styles.modalPrimaryBtnText}>{isVI ? 'Đang lưu...' : 'Saving...'}</Text>
                </View>
              ) : (
                <Text style={styles.modalPrimaryBtnText}>{t('common.buttons.save')}</Text>
              )}
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      </Modal>
      <Modal
        visible={showInviteMemberModal}
        transparent
        animationType="fade"
        onRequestClose={() => { if (!isInvitingMember) setShowInviteMemberModal(false); }}
      >
        <KeyboardAvoidingView
        style={styles.modalOverlay}
        behavior="padding"
        keyboardVerticalOffset={Platform.OS === 'ios' ? 12 : (StatusBar.currentHeight ?? 24)}
      >
          <View style={styles.actionModalCard}>
            <Text style={styles.modalTitle}>{isVI ? 'Mời thành viên' : 'Invite Member'}</Text>
            <Text style={styles.modalDesc}>{isVI ? 'Nhập email để gửi lời mời tham gia nhà.' : 'Enter an email to send a house invitation.'}</Text>
            <TextInput
              value={inviteMemberEmail}
              onChangeText={setInviteMemberEmail}
              placeholder="member@example.com"
              keyboardType="email-address"
              autoCapitalize="none"
              editable={!isInvitingMember}
              style={styles.modalInput}
            />
            <TouchableOpacity
              style={[styles.modalPrimaryBtn, isInvitingMember && { opacity: 0.7 }]}
              disabled={isInvitingMember}
              onPress={() => void handleInviteMember()}
            >
              {isInvitingMember ? (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <ActivityIndicator size="small" color="#FFFFFF" />
                  <Text style={styles.modalPrimaryBtnText}>{isVI ? 'Đang gửi...' : 'Sending...'}</Text>
                </View>
              ) : (
                <Text style={styles.modalPrimaryBtnText}>{isVI ? 'Gửi lời mời' : 'Send Invitation'}</Text>
              )}
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      </Modal>
      {showBlockingOutage && (
        <MobileServerUnavailableOverlay phoneOffline={phoneOffline}
          reason={backendConn.reason}
          lang={isVI ? 'vi' : 'en'}
          reconnecting={reconnectingBackend}
          countdownSeconds={outageRetrySeconds}
          onRetry={() => void handleRetryBackendConnection()}
          onLogout={() => void performLocalLogout({ skipApi: true })}
          onChangeLanguage={(next) => void changeLanguage(next)}
        />
      )}
    </SafeAreaView>
  );
}

const lightStyles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bg,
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
    width: 54,
    height: 54,
    borderRadius: 27,
    borderWidth: 2,
    borderColor: '#2563EB',
  },
  avatarTapWrap: {
    position: 'relative',
    marginRight: 12,
  },
  avatarCameraBadge: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#2563EB',
    borderWidth: 2,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  noHouseNoticeBox: {
    padding: 14,
    backgroundColor: '#F8FAFC',
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
    gap: 4,
  },
  noHouseNoticeTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#0F172A',
  },
  noHouseNoticeSub: {
    fontSize: 12,
    color: '#64748B',
    lineHeight: 17,
  },
  pickAvatarInlineBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
  },
  pickAvatarInlineText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#1D4ED8',
  },
  houseModalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    backgroundColor: '#F8FAFC',
    paddingRight: 8,
    overflow: 'hidden',
  },
  houseModalRowActive: {
    borderColor: '#93C5FD',
    backgroundColor: '#EFF6FF',
  },
  houseModalSelectArea: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 12,
    paddingHorizontal: 14,
  },
  leaveHouseIconBtn: {
    width: 36,
    height: 36,
    borderRadius: 11,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyHousesModalBox: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 14,
    padding: 16,
  },
  emptyHousesModalText: {
    fontSize: 13,
    color: '#64748B',
    textAlign: 'center',
    lineHeight: 19,
  },
  leaveConfirmHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  leaveConfirmIconBadge: {
    width: 42,
    height: 42,
    borderRadius: 14,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    alignItems: 'center',
    justifyContent: 'center',
  },
  leaveConfirmSub: {
    fontSize: 13,
    color: '#475569',
    lineHeight: 19,
    marginTop: 4,
  },
  leaveConfirmFooter: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 4,
  },
  leaveCancelBtn: {
    flex: 1,
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 14,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  leaveCancelBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#475569',
  },
  leaveConfirmBtn: {
    flex: 1,
    backgroundColor: '#DC2626',
    borderRadius: 14,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  leaveConfirmBtnText: {
    fontSize: 14,
    fontWeight: '800',
    color: '#FFFFFF',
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
  settingsItemPressed: {
    backgroundColor: '#E2E8F0',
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
    borderTopColor: '#E6EBF2',
    height: 64,
    paddingTop: 4,
    paddingBottom: 4,
    alignItems: 'center',
    justifyContent: 'space-around',
  },
  navItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  navIconPill: {
    position: 'relative',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 999,
  },
  navIconPillActive: {
    backgroundColor: '#EFF6FF',
  },
  navIconPillPressed: {
    backgroundColor: '#E2E8F0',
  },
  navText: {
    fontSize: 10.5,
    fontWeight: '600',
    color: '#64748B',
    marginTop: 2,
  },
  navTextActive: {
    color: '#2563EB',
    fontWeight: '800',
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
  themeButton: {
    height: 36,
    width: 36,
    borderRadius: 18,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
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
    color: colors.text,
  },
  langNativeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
    rowGap: 4,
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
  googleLinkCard: {
    maxHeight: '100%',
  },
  googleLinkHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  googleLinkLogo: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: '#F8FAFC',
    alignItems: 'center',
    justifyContent: 'center',
  },
  googleLinkTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: '#0F172A',
    marginBottom: 6,
  },
  googleLinkHint: {
    fontSize: 13,
    lineHeight: 19,
    color: '#334155',
    backgroundColor: '#EFF6FF',
    borderRadius: 12,
    padding: 12,
    marginBottom: 16,
  },
  googleLinkError: {
    fontSize: 13,
    lineHeight: 19,
    color: '#B91C1C',
    marginBottom: 8,
  },
  googleLinkButton: {
    flexDirection: 'row',
    gap: 8,
    minHeight: 46,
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

class MobileErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean }
> {
  static contextType = ThemeContext;
  state = { hasError: false };

  static getDerivedStateFromError(): { hasError: boolean } {
    return { hasError: true };
  }

  componentDidCatch(error: Error) {
    console.error('MobileErrorBoundary caught error:', error);
  }

  render() {
    if (this.state.hasError) {
      const { surface, ink, edge } = this.context as React.ContextType<typeof ThemeContext>;
      return (
        <SafeAreaView
          style={{
            flex: 1,
            backgroundColor: surface('#F8FAFC'),
            alignItems: 'center',
            justifyContent: 'center',
            padding: 24,
          }}
        >
          <View
            style={{
              backgroundColor: surface('#FFFFFF'),
              borderRadius: 20,
              padding: 24,
              width: '100%',
              maxWidth: 360,
              alignItems: 'center',
              borderWidth: 1,
              borderColor: edge('#E2E8F0'),
            }}
          >
            <AlertCircle size={32} color={ink('#DC2626')} />
            <Text
              style={{
                fontSize: 17,
                fontWeight: '700',
                color: ink('#0F172A'),
                marginTop: 12,
                textAlign: 'center',
              }}
            >
              Đã xảy ra sự cố hiển thị / Display Error
            </Text>
            <Text
              style={{
                fontSize: 13,
                color: ink('#475569'),
                marginTop: 8,
                textAlign: 'center',
                lineHeight: 19,
              }}
            >
              Ứng dụng gặp lỗi không mong muốn. Vui lòng thử tải lại giao diện.{'\n'}
              Something went wrong. Please tap below to reload the screen.
            </Text>
            <TouchableOpacity
              onPress={() => this.setState({ hasError: false })}
              style={{
                marginTop: 18,
                backgroundColor: '#2563EB',
                paddingHorizontal: 20,
                paddingVertical: 11,
                borderRadius: 12,
              }}
              activeOpacity={0.85}
            >
              <Text style={{ color: '#FFFFFF', fontWeight: '700', fontSize: 14 }}>
                Thử lại / Try again
              </Text>
            </TouchableOpacity>
          </View>
        </SafeAreaView>
      );
    }
    return this.props.children;
  }
}

export default function App() {
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <ToastProvider bottomOffset={92}>
          <MobileErrorBoundary>
            <MobileApp />
          </MobileErrorBoundary>
        </ToastProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
