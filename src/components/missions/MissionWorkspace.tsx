import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  AppState,
  FlatList,
  Image,
  Linking,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import * as Crypto from 'expo-crypto';
import {
  ArrowLeft,
  ChevronRight,
  Clock,
  Lock,
  Play,
  Plus,
  RotateCcw,
  Route,
  SlidersHorizontal,
  Square,
  User,
  X,
} from 'lucide-react-native';
import type { HouseDetail } from '../../services/houseApi';
import { featureAccessMessage, isHousePolicyDenied, type AccessState } from '../../services/houseAccess';
import { runtimeApi } from '../../services/runtimeApi';
import { DetailSkeleton, WorkflowListSkeleton } from '../common/Skeleton';
import { HouseAccessNotice } from '../common/HouseAccessNotice';
import {
  Execution,
  executionMedia,
  Media,
  Mission,
  Page,
  Robot,
  RoutePlan,
  RoutePreview,
  RouteView,
  routeRows,
  ruleText,
  StepType,
  TERMINAL,
  Workflow,
} from '../../services/runtimeClient';
import { copy, formatMissionActor } from './missionCopy';
import { formatDateTime } from '../../utils/dateTime';
import { toast } from '../common/ToastHost';

type Tab = 'workflows' | 'missions';
export type MissionWorkspaceMode = 'combined' | 'patrol' | 'history';

interface Props {
  house: HouseDetail | null;
  houses: HouseDetail[];
  onSelectHouse: (house: HouseDetail) => void;
  lang: 'vi' | 'en';
  initialTab?: Tab;
  mode?: MissionWorkspaceMode;
  onDetailChange?: (isDetail: boolean) => void;
  historyAccess: AccessState;
  mediaAccess: AccessState;
  missionRunAccess: AccessState;
  workflowManageAccess: AccessState;
  onRetryAccess: () => void;
}

const ACTION_LABELS: Record<string, { vi: string; en: string }> = {
  MOVE_TO_POINT: { vi: 'Di chuyển tới điểm', en: 'Move to point' },
  PATROL_ZONE: { vi: 'Tuần tra khu vực', en: 'Patrol zone' },
  RETURN_HOME: { vi: 'Quay về trạm sạc', en: 'Return to dock' },
  WAIT: { vi: 'Chờ tại chỗ', en: 'Wait' },
  DELAY: { vi: 'Tạm dừng', en: 'Delay' },
  SPEAK: { vi: 'Phát giọng nói', en: 'Speak message' },
  PLAY_AUDIO: { vi: 'Phát âm thanh', en: 'Play audio' },
  READ_ENVIRONMENT: { vi: 'Đọc cảm biến môi trường', en: 'Read environment sensors' },
  CHECK_IF: { vi: 'Kiểm tra điều kiện', en: 'Check condition' },
  CAPTURE_MEDIA: { vi: 'Chụp ảnh / Quay video', en: 'Capture media' },
};

const MISSION_STATUS_LABELS: Record<string, { vi: string; en: string; bg: string; fg: string }> = {
  QUEUED: { vi: 'Đang chờ', en: 'Queued', bg: '#FEF3C7', fg: '#B45309' },
  RUNNING: { vi: 'Đang chạy', en: 'Running', bg: '#DBEAFE', fg: '#1D4ED8' },
  SUCCEEDED: { vi: 'Hoàn thành', en: 'Completed', bg: '#DCFCE7', fg: '#15803D' },
  COMPLETED: { vi: 'Hoàn thành', en: 'Completed', bg: '#DCFCE7', fg: '#15803D' },
  FAILED: { vi: 'Chưa hoàn tất', en: 'Incomplete', bg: '#FEE2E2', fg: '#DC2626' },
  CANCELED: { vi: 'Đã dừng', en: 'Stopped', bg: '#F1F5F9', fg: '#64748B' },
  CANCELLED: { vi: 'Đã dừng', en: 'Stopped', bg: '#F1F5F9', fg: '#64748B' },
  LOCALIZING: { vi: 'Robot đang xác định vị trí', en: 'Robot is finding its location', bg: '#DBEAFE', fg: '#1D4ED8' },
  CANCEL_REQUESTED: { vi: 'Đang dừng...', en: 'Stopping...', bg: '#FFEDD5', fg: '#C2410C' },
  RECONCILING: { vi: 'Đang cập nhật', en: 'Updating', bg: '#EDE9FE', fg: '#6D28D9' },
};

const CONFIG_KEY_LABELS: Record<string, { vi: string; en: string }> = {
  endpointKey: { vi: 'Điểm đến', en: 'Destination' },
  endpointName: { vi: 'Điểm đến', en: 'Destination' },
  dockEndpointKey: { vi: 'Trạm sạc', en: 'Charging dock' },
  zoneKey: { vi: 'Khu vực', en: 'Zone' },
  zoneName: { vi: 'Khu vực', en: 'Zone' },
  timeoutSeconds: { vi: 'Thời gian tối đa', en: 'Timeout' },
  durationSeconds: { vi: 'Thời lượng', en: 'Duration' },
  waitSeconds: { vi: 'Thời gian chờ', en: 'Wait time' },
  seconds: { vi: 'Thời gian', en: 'Duration' },
  speed: { vi: 'Tốc độ', en: 'Speed' },
  maxSpeed: { vi: 'Tốc độ tối đa', en: 'Max speed' },
  dwellSeconds: { vi: 'Thời gian dừng', en: 'Dwell time' },
  returnToStart: { vi: 'Quay về điểm đầu', en: 'Return to start' },
  message: { vi: 'Nội dung', en: 'Message' },
  text: { vi: 'Nội dung', en: 'Message' },
  mode: { vi: 'Chế độ', en: 'Mode' },
  repeat: { vi: 'Lặp lại', en: 'Repeat' },
  loops: { vi: 'Số vòng', en: 'Loops' },
  x: { vi: 'Tọa độ X', en: 'X' },
  y: { vi: 'Tọa độ Y', en: 'Y' },
};

function formatActionLabel(action: string, vi: boolean): string {
  const hit = ACTION_LABELS[action?.toUpperCase()];
  if (hit) return vi ? hit.vi : hit.en;
  return action.replace(/_/g, ' ').toLowerCase().replace(/^\w/, (c) => c.toUpperCase());
}

function formatStatusBadge(status: string, vi: boolean) {
  const hit = MISSION_STATUS_LABELS[(status || '').toUpperCase()];
  if (hit) return { label: vi ? hit.vi : hit.en, bg: hit.bg, fg: hit.fg };
  return { label: status || '—', bg: '#F1F5F9', fg: '#475569' };
}

const PREPARATION_ERRORS: Record<string, { vi: string; en: string }> = {
  LOCALIZATION_AMBIGUOUS: { vi: 'Robot tìm thấy nhiều vị trí tương tự trên bản đồ.', en: 'The robot found several similar locations on the map.' },
  LOCALIZATION_TIMEOUT: { vi: 'Robot hết thời gian xác định vị trí.', en: 'The robot ran out of time to find its location.' },
  LOCALIZATION_UNCERTAIN: { vi: 'Robot chưa xác định được vị trí đủ chính xác để bắt đầu.', en: 'The robot could not locate itself accurately enough to start.' },
  LOCALIZATION_MAP_MISMATCH: { vi: 'Bản đồ của Robot khác bản đồ của nhiệm vụ.', en: 'The robot is using a different map from the mission.' },
  LOCALIZATION_START_INVALID: { vi: 'Bản đồ chưa có điểm xuất phát hợp lệ.', en: 'The map has no valid starting point.' },
  LOCALIZATION_SENSOR_UNAVAILABLE: { vi: 'Robot chưa nhận đủ dữ liệu cảm biến mới khi đứng yên.', en: 'The robot did not receive enough fresh sensor data while stationary.' },
  LOCALIZATION_EMERGENCY_ACTIVE: { vi: 'Robot dừng chuẩn bị vì có cảnh báo cháy.', en: 'The robot stopped preparing because of a fire alert.' },
  LOCALIZATION_STOPPED: { vi: 'Robot đã dừng xác định vị trí theo lệnh dừng.', en: 'The robot stopped locating itself after a stop command.' },
  NAVIGATION_NOT_READY: { vi: 'Hệ thống điều hướng chưa sẵn sàng.', en: 'The navigation system is not ready.' },
};

function formatMissionError(error: string, vi: boolean): string {
  const message = PREPARATION_ERRORS[error];
  return message ? (vi ? message.vi : message.en) : error;
}

function formatStepDetails(config: unknown, vi: boolean): string[] {
  if (!config || typeof config !== 'object') return [];
  const entries = Object.entries(config as Record<string, unknown>).filter(
    ([, v]) => v !== null && v !== undefined && v !== ''
  );
  const lines: string[] = [];
  for (const [key, val] of entries) {
    if (typeof val === 'object' || key === 'schemaVersion') continue;
    const labelMeta = CONFIG_KEY_LABELS[key];
    const label = labelMeta ? (vi ? labelMeta.vi : labelMeta.en) : key;
    let formattedVal = String(val);
    if (key.toLowerCase().includes('seconds')) {
      formattedVal = `${val}s`;
    } else if (typeof val === 'boolean') {
      formattedVal = val ? (vi ? 'Có' : 'Yes') : vi ? 'Không' : 'No';
    }
    lines.push(`${label}: ${formattedVal}`);
  }
  return lines;
}

function formatOutputSummary(outputData: string, vi: boolean): string {
  try {
    const parsed = JSON.parse(outputData);
    if (parsed && typeof parsed === 'object') {
      const parts = formatStepDetails(parsed, vi);
      if (parts.length > 0) return parts.join(' · ');
    }
  } catch {
    // Plain text output
  }
  return outputData;
}

export function MissionWorkspace(props: Props) {
  const c = copy[props.lang];
  return (
    <View style={{ flex: 1, backgroundColor: '#F4F6F9' }}>
      {props.house ? (
        <HouseWorkspace
          houseId={props.house.house.houseId}
          lang={props.lang}
          initialTab={props.initialTab}
          mode={props.mode}
          onDetailChange={props.onDetailChange}
          historyAccess={props.historyAccess}
          mediaAccess={props.mediaAccess}
          missionRunAccess={props.missionRunAccess}
          workflowManageAccess={props.workflowManageAccess}
          onRetryAccess={props.onRetryAccess}
        />
      ) : (
        <View style={styles.emptyWrap}>
          <Text style={styles.message}>{c.chooseHouse}</Text>
        </View>
      )}
    </View>
  );
}

function HouseWorkspace({
  houseId,
  lang,
  initialTab = 'workflows',
  mode = 'combined',
  onDetailChange,
  historyAccess,
  mediaAccess,
  missionRunAccess,
  workflowManageAccess,
  onRetryAccess,
}: {
  houseId: number;
  lang: 'vi' | 'en';
  initialTab?: Tab;
  mode?: MissionWorkspaceMode;
  onDetailChange?: (isDetail: boolean) => void;
  historyAccess: AccessState;
  mediaAccess: AccessState;
  missionRunAccess: AccessState;
  workflowManageAccess: AccessState;
  onRetryAccess: () => void;
}) {
  void workflowManageAccess; // Mobile hides workflow/schedule authoring; enforced by Backend WORKFLOW_MANAGE.
  const c = copy[lang];
  const vi = lang === 'vi';
  const [chosenTab, setTab] = useState<Tab | null>(null);
  const [catalog, setCatalog] = useState<StepType[]>([]);
  const [robots, setRobots] = useState<Robot[]>([]);
  const [workflows, setWorkflows] = useState<Page<Workflow>>();
  const [workflowPage, setWorkflowPage] = useState(0);

  // Dedicated detail screen selections (0 = list view, >0 = dedicated detail view)
  const [selectedWorkflowId, setSelectedWorkflowId] = useState(0);
  const [workflow, setWorkflow] = useState<Workflow | null>(null);
  const [missionId, setMissionId] = useState(0);
  const [mission, setMission] = useState<Mission | null>(null);

  // Create Mission Modal state
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [modalWorkflowId, setModalWorkflowId] = useState(0);
  const [modalWorkflow, setModalWorkflow] = useState<Workflow | null>(null);
  const [robotId, setRobotId] = useState(0);
  const [name, setName] = useState('');

  const [missionItems, setMissionItems] = useState<Mission[]>([]);
  const [page, setPage] = useState(0);
  const [missionTotalPages, setMissionTotalPages] = useState(1);
  const [missionInfiniteEnabled, setMissionInfiniteEnabled] = useState(false);
  const [missionLoadingMore, setMissionLoadingMore] = useState(false);
  const [missionStatusFilter, setMissionStatusFilter] = useState<string>('ALL');
  const [draftMissionStatus, setDraftMissionStatus] = useState<string>('ALL');
  const [showMissionFilterModal, setShowMissionFilterModal] = useState(false);
  const [execution, setExecution] = useState<Execution | null>(null);
  const [route, setRoute] = useState<RouteView | null>(null);
  const [preview, setPreview] = useState<RoutePreview | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewError, setPreviewError] = useState('');
  const [media, setMedia] = useState<(Media & { url: string })[]>([]);
  const [mediaLoading, setMediaLoading] = useState(false);
  const [mediaError, setMediaError] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [busyAction, setBusyAction] = useState<'create' | 'start' | 'cancel' | null>(null);
  const [reload, setReload] = useState(0);
  const [readError, setReadError] = useState('');
  const [historyDenied, setHistoryDenied] = useState(false);
  const [workflowError, setWorkflowError] = useState('');
  const [detailError, setDetailError] = useState('');
  const [error, setError] = useState('');
  const [foreground, setForeground] = useState(AppState.currentState !== 'background');
  const mounted = useRef(true);
  const busyRef = useRef(false);
  const intent = useRef<{ fingerprint: string; key: string } | null>(null);
  const missionAccess = historyAccess === 'allowed' && historyDenied ? 'denied' : historyAccess;
  const tab: Tab = mode === 'history' ? 'missions' : chosenTab ?? initialTab;
  const readMissions = historyAccess === 'allowed';

  useEffect(() => {
    mounted.current = true;
    const sub = AppState.addEventListener('change', (state) => setForeground(state === 'active'));
    return () => {
      mounted.current = false;
      sub.remove();
    };
  }, []);

  useEffect(() => {
    setSelectedWorkflowId(0);
    setWorkflow(null);
    setModalWorkflowId(0);
    setModalWorkflow(null);
    setRobotId(0);
    setName('');
    setMissionId(0);
    setPage(0);
    setMissionItems([]);
    setMissionTotalPages(1);
    setMissionInfiniteEnabled(false);
    setMissionStatusFilter('ALL');
    setWorkflowPage(0);
    setError('');
    setReadError('');
    setWorkflowError('');
    setDetailError('');
    setPreview(null);
    setPreviewError('');
  }, [houseId]);

  useEffect(() => {
    setPreview(null);
    setPreviewError('');
  }, [selectedWorkflowId]);

  useEffect(() => {
    const isDetail =
      (tab === 'workflows' && selectedWorkflowId > 0) ||
      (tab === 'missions' && missionId > 0 && missionAccess === 'allowed');
    onDetailChange?.(isDetail);
    return () => onDetailChange?.(false);
  }, [tab, selectedWorkflowId, missionId, missionAccess, onDetailChange]);

  useEffect(() => {
    const controller = new AbortController();
    if (!refreshing && page === 0) setLoading(true);
    if (page > 0) setMissionLoadingMore(true);
    setReadError('');
    Promise.allSettled([
      runtimeApi.stepTypes(controller.signal),
      runtimeApi.robots(houseId, controller.signal),
      runtimeApi.workflows(houseId, workflowPage, controller.signal),
      readMissions ? runtimeApi.missions(houseId, page, controller.signal, {
        size: 10,
        status: missionStatusFilter,
      }) : Promise.resolve(null),
    ]).then(([cat, r, w, m]) => {
      if (controller.signal.aborted) return;
      if (cat.status === 'fulfilled') setCatalog(cat.value);
      if (r.status === 'fulfilled') {
        setRobots(r.value);
        setRobotId((id) => (r.value.some((x) => x.robotId === id) ? id : r.value[0]?.robotId || 0));
      }
      if (w.status === 'fulfilled') {
        setWorkflows(w.value);
        setModalWorkflowId((id) =>
          w.value.content.some((x) => x.workflowId === id) ? id : w.value.content[0]?.workflowId || 0
        );
      }
      const denied = m.status === 'rejected' && isHousePolicyDenied(m.reason);
      setHistoryDenied(denied);
      if (denied) onRetryAccess();
      if (m.status === 'fulfilled' && m.value) {
        const value = m.value;
        setMissionTotalPages(Math.max(1, value.totalPages ?? 1));
        if (page === 0) {
          setMissionItems(value.content);
        } else {
          setMissionItems((prev) => {
            const seen = new Set(prev.map((x) => x.id));
            return [...prev, ...value.content.filter((x) => !seen.has(x.id))];
          });
        }
      } else if (!readMissions || denied) {
        setMissionItems([]);
      }
      setReadError(
        (denied ? [cat, r, w] : [cat, r, w, m])
          .filter((x) => x.status === 'rejected')
          .map((x) => (x as PromiseRejectedResult).reason?.message || c.unchanged)
          .join('\n')
      );
      setLoading(false);
      setRefreshing(false);
      setMissionLoadingMore(false);
    });
    return () => controller.abort();
  }, [houseId, page, workflowPage, missionStatusFilter, reload, c.unchanged, readMissions]);

  // Fetch Workflow Detail when viewing a dedicated Workflow Detail screen
  useEffect(() => {
    if (!selectedWorkflowId) {
      setWorkflow(null);
      return;
    }
    const controller = new AbortController();
    setWorkflowError('');
    runtimeApi
      .workflow(houseId, selectedWorkflowId, controller.signal)
      .then((value) => {
        if (!controller.signal.aborted) setWorkflow(value);
      })
      .catch((e) => {
        if (!controller.signal.aborted) setWorkflowError(e instanceof Error ? e.message : c.unchanged);
      });
    return () => controller.abort();
  }, [houseId, selectedWorkflowId, reload, c.unchanged]);

  // Fetch Workflow Detail for Create Mission Modal selection
  useEffect(() => {
    if (!showCreateModal || !modalWorkflowId) {
      return;
    }
    if (workflow && workflow.workflowId === modalWorkflowId) {
      setModalWorkflow(workflow);
      return;
    }
    const controller = new AbortController();
    runtimeApi
      .workflow(houseId, modalWorkflowId, controller.signal)
      .then((value) => {
        if (!controller.signal.aborted) setModalWorkflow(value);
      })
      .catch(() => {});
    return () => controller.abort();
  }, [houseId, modalWorkflowId, showCreateModal, workflow]);

  useEffect(() => {
    setMission(null);
    setExecution(null);
    setRoute(null);
    setDetailError('');
    setMedia([]);
    setMediaError('');
    setMediaLoading(false);
  }, [missionId]);

  useEffect(() => {
    if (!missionId || !foreground || missionAccess !== 'allowed') return;
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout>;
    const load = async () => {
      const [m, e, r] = await Promise.allSettled([
        runtimeApi.mission(missionId, controller.signal),
        runtimeApi.execution(missionId, controller.signal),
        runtimeApi.routePlan(missionId, controller.signal),
      ]);
      if (controller.signal.aborted) return;
      if ([m, e, r].some((result) => result.status === 'rejected' &&
        isHousePolicyDenied(result.reason))) {
        setHistoryDenied(true);
        return;
      }
      if (m.status === 'fulfilled') setMission(m.value);
      if (e.status === 'fulfilled') setExecution(e.value);
      if (r.status === 'fulfilled') setRoute(r.value);
      setDetailError(
        [m, e, r]
          .filter((x) => x.status === 'rejected')
          .map((x) => (x as PromiseRejectedResult).reason?.message || c.unchanged)
          .join('\n')
      );
      if (m.status !== 'fulfilled' || !TERMINAL.has(m.value.status)) {
        timer = setTimeout(load, 2000);
      }
    };
    void load();
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [missionId, reload, foreground, c.unchanged, missionAccess]);

  const getEnabledSteps = (wf: Workflow | null) =>
    wf?.tasks
      .filter((t) => t.status === 'ENABLED')
      .sort((a, b) => a.sequenceNo - b.sequenceNo)
      .flatMap((t) =>
        t.steps.filter((s) => s.status === 'ENABLED').sort((a, b) => a.sequenceNo - b.sequenceNo)
      ) || [];

  const enabled = getEnabledSteps(workflow);
  const modalEnabled = getEnabledSteps(modalWorkflow);
  const modalUnsupported = modalEnabled.filter(
    (s) =>
      !catalog.some(
        (t) => t.stepType === s.stepType && t.actions.some((a) => a.action === s.action && a.executable)
      )
  );
  const canCreate =
    modalWorkflow?.status === 'ACTIVE' &&
    robotId > 0 &&
    robots.some((r) => r.robotId === robotId) &&
    modalEnabled.length > 0 &&
    modalUnsupported.length === 0;

  const canRunMission = missionRunAccess === 'allowed';
  const notifyMissionRunDenied = () => {
    toast.info(
      featureAccessMessage('missionRun', missionRunAccess === 'allowed' ? 'denied' : missionRunAccess, vi),
      vi ? 'Nhiệm vụ' : 'Missions',
    );
  };

  const openCreateMissionModal = (preselectWorkflowId?: number) => {
    if (!canRunMission) {
      notifyMissionRunDenied();
      return;
    }
    const targetId =
      preselectWorkflowId ||
      selectedWorkflowId ||
      workflows?.content[0]?.workflowId ||
      0;
    setModalWorkflowId(targetId);
    setName('');
    setError('');
    setShowCreateModal(true);
  };

  const createMission = async () => {
    if (!canRunMission) {
      notifyMissionRunDenied();
      return;
    }
    if (!canCreate || !modalWorkflow || busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    setBusyAction('create');
    setError('');
    const body = {
      robotId,
      workflowId: modalWorkflow.workflowId,
      name: name.trim() || modalWorkflow.name,
      type: modalWorkflow.workflowType,
    };
    const fingerprint = JSON.stringify({ houseId, ...body });
    if (intent.current?.fingerprint !== fingerprint) {
      intent.current = { fingerprint, key: `mobile-${Crypto.randomUUID()}` };
    }
    try {
      const created = await runtimeApi.createMission(houseId, body, intent.current.key);
      if (!mounted.current) return;
      intent.current = null;
      setShowCreateModal(false);
      setSelectedWorkflowId(0);
      if (missionAccess === 'allowed') {
        setTab('missions');
        setMissionId(created.id);
      }
      setReload((x) => x + 1);
      toast.success(
        vi ? `Đã lên lịch "${created.name || body.name}".` : `Patrol "${created.name || body.name}" created.`,
        vi ? 'Thành công' : 'Success'
      );
    } catch (e) {
      const denied = isHousePolicyDenied(e);
      const msg = denied
        ? featureAccessMessage('missionRun', 'denied', vi)
        : e instanceof Error
        ? e.message
        : c.unchanged;
      if (mounted.current) {
        setError(msg);
        if (denied) {
          toast.warning(msg, vi ? 'Nhiệm vụ' : 'Missions');
          onRetryAccess();
        } else {
          toast.error(msg, vi ? 'Lỗi' : 'Error');
        }
      }
    } finally {
      busyRef.current = false;
      if (mounted.current) {
        setBusy(false);
        setBusyAction(null);
      }
    }
  };

  const control = async (action: 'start' | 'cancel') => {
    if (!canRunMission) {
      notifyMissionRunDenied();
      return;
    }
    if (!mission || busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    setBusyAction(action);
    setError('');
    try {
      const updated = await runtimeApi[action](mission.id);
      if (mounted.current) {
        setMission(updated);
        setReload((x) => x + 1);
        toast.success(
          action === 'start'
            ? vi
              ? 'Robot đang bắt đầu tuần tra.'
              : 'Patrol start command sent.'
            : vi
            ? 'Đã gửi yêu cầu dừng tuần tra.'
            : 'Stop request sent.',
          vi ? 'Thành công' : 'Success'
        );
      }
    } catch (e) {
      const denied = isHousePolicyDenied(e);
      const msg = denied
        ? featureAccessMessage('missionRun', 'denied', vi)
        : e instanceof Error
        ? e.message
        : c.unchanged;
      if (mounted.current) {
        setError(msg);
        if (denied) {
          toast.warning(msg, vi ? 'Nhiệm vụ' : 'Missions');
          onRetryAccess();
        } else {
          toast.error(msg, vi ? 'Lỗi' : 'Error');
        }
      }
    } finally {
      busyRef.current = false;
      if (mounted.current) {
        setBusy(false);
        setBusyAction(null);
      }
    }
  };

  const mediaController = useRef<AbortController | null>(null);
  useEffect(() => {
    if (mediaAccess !== 'allowed') {
      setMedia([]);
      setMediaError('');
      setMediaLoading(false);
    }
    return () => mediaController.current?.abort();
  }, [missionId, mediaAccess]);

  const loadMedia = async () => {
    if (!execution || mediaAccess !== 'allowed') return;
    mediaController.current?.abort();
    const controller = new AbortController();
    mediaController.current = controller;
    setMediaLoading(true);
    setMediaError('');
    setMedia([]);
    try {
      const items = await Promise.all(
        executionMedia(execution).map(async (item) => {
          const signed = await runtimeApi.mediaUrl(item.id, controller.signal);
          if (!/^https?:\/\//i.test(signed.url)) throw new Error('Invalid media URL');
          return { ...item, url: signed.url };
        })
      );
      if (!controller.signal.aborted) {
        setMedia(items.filter((m): m is Media & { url: string } => m !== null));
      }
    } catch (e) {
      if (!controller.signal.aborted) {
        const denied = isHousePolicyDenied(e);
        setMediaError(
          denied
            ? featureAccessMessage('missionMedia', 'denied', vi)
            : e instanceof Error
            ? e.message
            : c.unchanged
        );
        if (denied) onRetryAccess();
      }
    } finally {
      if (!controller.signal.aborted) setMediaLoading(false);
    }
  };

  const loadPreview = async () => {
    if (!workflow || previewLoading) return;
    setPreviewError('');
    setPreviewLoading(true);
    try {
      const value = await runtimeApi.routePreview(houseId, workflow.workflowId);
      if (mounted.current) setPreview(value);
    } catch (e) {
      if (mounted.current) setPreviewError(e instanceof Error ? e.message : c.unchanged);
    } finally {
      if (mounted.current) setPreviewLoading(false);
    }
  };

  const routeList = (plan: RoutePlan, progress?: RouteView['progress']) => (
    <>
      <Text style={styles.message}>
        {plan.mapName} · {c.routeMapHint}
      </Text>
      {routeRows(plan, progress).map((row) => (
        <View key={row.workflowStepId} style={styles.step}>
          <Text style={styles.heading}>
            {row.name} · {formatActionLabel(row.action, vi)}
            {row.zoneKey ? ` · ${row.zoneKey}` : ''}
            {progress ? ` · ${row.reached}/${row.targets.length}` : ''}
            {row.status ? ` · ${formatStatusBadge(row.status, vi).label}` : ''}
          </Text>
          {row.targets.map((t) => (
            <Text key={t.seq} style={styles.stepSub}>
              {t.seq}. {t.endpointName || t.endpointKey || `(${t.x.toFixed(2)}, ${t.y.toFixed(2)})`}
              {progress ? ` · ${formatStatusBadge(t.status, vi).label}` : ''}
              {t.policyIds.length
                ? ` · ${t.policyIds
                    .map((id) => plan.policies.find((p) => p.policyId === id)?.ruleType ?? id)
                    .join(', ')}`
                : ''}
            </Text>
          ))}
        </View>
      ))}
      {plan.policies.map((p) => (
        <Text key={p.policyId} style={styles.stepSub}>
          {p.zoneName || p.zoneKey}: {ruleText(p, vi)}
        </Text>
      ))}
      {plan.warnings.length > 0 && (
        <>
          <Text style={styles.heading}>{c.routeNotes}</Text>
          {plan.warnings.map((w) => (
            <Text key={`${w.code}|${w.message}`} style={styles.message}>
              {w.message}
            </Text>
          ))}
        </>
      )}
    </>
  );

  const button = (label: string, onPress: () => void, disabled = false) => (
    <TouchableOpacity
      accessibilityRole="button"
      disabled={disabled || busy}
      onPress={onPress}
      style={[styles.button, (disabled || busy) && styles.disabled]}
    >
      <Text style={styles.buttonText}>{label}</Text>
    </TouchableOpacity>
  );

  const renderCreateModal = () => (
    <Modal
      visible={showCreateModal}
      transparent
      animationType="slide"
      onRequestClose={() => setShowCreateModal(false)}
    >
      <View style={styles.modalOverlay}>
        <View style={styles.modalCard}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>
              {vi ? 'Lên lịch tuần tra mới' : 'Schedule New Patrol'}
            </Text>
            <TouchableOpacity
              onPress={() => setShowCreateModal(false)}
              style={styles.modalCloseBtn}
            >
              <X size={18} color="#475569" />
            </TouchableOpacity>
          </View>

          <ScrollView style={{ maxHeight: 420 }} contentContainerStyle={{ gap: 12 }}>
            <View style={{ gap: 6 }}>
              <Text style={styles.heading}>{c.name}</Text>
              <TextInput
                accessibilityLabel={c.name}
                value={name}
                placeholder={modalWorkflow?.name || (vi ? 'Nhập tên nhiệm vụ...' : 'Enter mission name...')}
                placeholderTextColor="#94A3B8"
                maxLength={255}
                onChangeText={setName}
                style={styles.input}
                editable={!busy}
              />
            </View>

            <View style={{ gap: 6 }}>
              <Text style={styles.heading}>{c.workflow}</Text>
              {!workflows?.content.length ? (
                <Text style={styles.message}>{c.noWorkflows}</Text>
              ) : (
                <View style={{ gap: 8 }}>
                  {workflows.content.map((w) => {
                    const active = w.workflowId === modalWorkflowId;
                    return (
                      <TouchableOpacity
                        key={w.workflowId}
                        onPress={() => setModalWorkflowId(w.workflowId)}
                        style={[styles.modalWfItem, active && styles.modalWfItemActive]}
                      >
                        <Text style={[styles.modalWfText, active && styles.modalWfTextActive]}>
                          {w.name}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              )}
            </View>

            {robots.length > 1 && (
              <View style={{ gap: 6 }}>
                <Text style={styles.heading}>{c.robot}</Text>
                <View style={styles.tabs}>
                  {robots.map((r) => (
                    <TouchableOpacity
                      key={r.robotId}
                      style={[styles.chip, r.robotId === robotId && styles.activeChip]}
                      onPress={() => setRobotId(r.robotId)}
                    >
                      <Text style={styles.chipText}>{r.robotName}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
            )}

            {!robots.length && <Text style={styles.error}>{c.noRobots}</Text>}
            {modalUnsupported.length > 0 && (
              <Text style={styles.error}>
                {vi ? 'Thao tác chưa khả dụng: ' : 'Unavailable actions: '}
                {modalUnsupported.map((s) => formatActionLabel(s.action, vi)).join(', ')}
              </Text>
            )}
            {!!error && <Text style={styles.error}>{error}</Text>}
          </ScrollView>

          <TouchableOpacity
            style={[styles.primaryModalBtn, (!canCreate || busy) && styles.disabled]}
            disabled={!canCreate || busy}
            onPress={() => void createMission()}
          >
            {busy && busyAction === 'create' ? (
              <>
                <ActivityIndicator size="small" color="#FFFFFF" />
                <Text style={styles.primaryModalBtnText}>
                  {vi ? 'Đang gửi yêu cầu...' : 'Creating...'}
                </Text>
              </>
            ) : (
              <>
                <Play size={16} color="#FFFFFF" />
                <Text style={styles.primaryModalBtnText}>{c.create}</Text>
              </>
            )}
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );

  const renderTabs = () =>
    mode === 'combined' ? (
      <View style={styles.tabs}>
        {(['missions', 'workflows'] as Tab[]).map((key) => (
          <Pressable
            accessibilityRole="tab"
            accessibilityState={{ selected: key === tab }}
            key={key}
            style={({ pressed }) => [
              styles.tabPill,
              key === tab && styles.tabPillActive,
              pressed && key !== tab && styles.pressedGreySurface,
            ]}
            onPress={() => setTab(key)}
          >
            <Text style={[styles.tabPillText, key === tab && styles.tabPillTextActive]}>{c[key]}</Text>
          </Pressable>
        ))}
      </View>
    ) : null;

  if (tab === 'missions' && missionAccess !== 'allowed') {
    return (
      <View style={styles.content}>
        {renderTabs()}
        <HouseAccessNotice
          state={missionAccess}
          vi={vi}
          message={featureAccessMessage('missionHistory', missionAccess, vi)}
          onRetry={onRetryAccess}
        />
      </View>
    );
  }

  // 1. Dedicated Full-Screen Workflow Detail View
  if (tab === 'workflows' && selectedWorkflowId > 0) {
    return (
      <View style={styles.container}>
        <View style={styles.detailHeader}>
          <TouchableOpacity
            onPress={() => setSelectedWorkflowId(0)}
            style={styles.backBtn}
            activeOpacity={0.8}
          >
            <ArrowLeft size={18} color="#0F172A" />
            <Text style={styles.backBtnText}>{vi ? 'Quay lại' : 'Back'}</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.headerActionPill, !canRunMission && styles.lockedActionBtn]}
            onPress={() => openCreateMissionModal(selectedWorkflowId)}
          >
            {canRunMission ? <Plus size={14} color="#FFFFFF" /> : <Lock size={13} color="#FFFFFF" />}
            <Text style={styles.headerActionText}>
              {vi ? 'Chạy kịch bản' : 'New Patrol'}
            </Text>
          </TouchableOpacity>
        </View>

        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          {!!workflowError && <Text style={styles.error}>{workflowError}</Text>}
          {!workflow ? (
            <DetailSkeleton />
          ) : (
            <>
              <View style={styles.card}>
                <Text style={styles.detailMainTitle}>{workflow.name}</Text>
                {!!workflow.description && (
                  <Text style={styles.message}>{workflow.description}</Text>
                )}

                <Text style={styles.heading}>{c.workflowPreview}</Text>
                {enabled.map((s, i) => {
                  const details = formatStepDetails(s.staticConfig, vi);
                  return (
                    <View key={s.stepId} style={styles.step}>
                      <Text style={styles.stepTitle}>
                        {i + 1}. {s.name}
                      </Text>
                      <Text style={styles.stepAction}>{formatActionLabel(s.action, vi)}</Text>
                      {details.length > 0 && (
                        <View style={styles.detailChips}>
                          {details.map((line, idx) => (
                            <View key={idx} style={styles.detailChip}>
                              <Text style={styles.detailChipText}>{line}</Text>
                            </View>
                          ))}
                        </View>
                      )}
                    </View>
                  );
                })}
              </View>

              <TouchableOpacity
                style={[styles.routeOutlineBtn, previewLoading && styles.disabled]}
                disabled={previewLoading}
                onPress={() => {
                  if (preview) {
                    setPreview(null);
                    setPreviewError('');
                  } else {
                    void loadPreview();
                  }
                }}
                activeOpacity={0.85}
              >
                {previewLoading ? (
                  <ActivityIndicator size="small" color="#1D4ED8" />
                ) : (
                  <Route size={16} color="#1D4ED8" />
                )}
                <Text style={styles.routeOutlineBtnText}>
                  {previewLoading
                    ? vi ? 'Đang tải lộ trình...' : 'Loading route...'
                    : preview ? (vi ? 'Ẩn lộ trình' : 'Hide route') : c.routePreview}
                </Text>
              </TouchableOpacity>

              {!!previewError && <Text style={styles.error}>{previewError}</Text>}
              {preview && (
                <View style={styles.card}>
                  {preview.issues.length > 0 ? (
                    <>
                      <Text style={styles.error}>{c.routeBlocked}</Text>
                      {preview.issues.map((i) => (
                        <Text key={`${i.code}|${i.message}`} style={styles.error}>
                          {i.message}
                        </Text>
                      ))}
                    </>
                  ) : (
                    <Text style={styles.message}>{c.routeOk}</Text>
                  )}
                  {preview.plan && routeList(preview.plan)}
                </View>
              )}

              <TouchableOpacity
                style={[styles.primaryModalBtn, !canRunMission && styles.lockedActionBtn]}
                onPress={() => openCreateMissionModal(workflow.workflowId)}
              >
                {canRunMission ? <Play size={16} color="#FFFFFF" /> : <Lock size={15} color="#FFFFFF" />}
                <Text style={styles.primaryModalBtnText}>
                  {vi ? 'Tạo chuyến tuần tra từ kịch bản này' : 'Schedule Patrol from Routine'}
                </Text>
              </TouchableOpacity>
            </>
          )}
        </ScrollView>
        {renderCreateModal()}
      </View>
    );
  }

  // 2. Dedicated Full-Screen Mission Detail View
  if (tab === 'missions' && missionId > 0) {
    const statusMeta = mission ? formatStatusBadge(mission.executionPhase ?? mission.status, vi) : null;
    return (
      <View style={styles.container}>
        <View style={styles.detailHeader}>
          <TouchableOpacity
            onPress={() => {
              setMissionId(0);
              if (mode === 'patrol') setTab('workflows');
            }}
            style={styles.backBtn}
            activeOpacity={0.8}
          >
            <ArrowLeft size={18} color="#0F172A" />
            <Text style={styles.backBtnText}>{vi ? 'Quay lại' : 'Back'}</Text>
          </TouchableOpacity>
          {statusMeta && (
            <View style={[styles.statusPill, { backgroundColor: statusMeta.bg }]}>
              <Text style={[styles.statusPillText, { color: statusMeta.fg }]}>
                {statusMeta.label}
              </Text>
            </View>
          )}
        </View>

        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          {!!detailError && <Text style={styles.error}>{detailError}</Text>}
          {!mission ? (
            <DetailSkeleton />
          ) : (
            <>
              <View style={styles.card}>
                <Text style={styles.detailMainTitle}>{mission.name}</Text>
                <Text style={styles.stepSub}>
                  {formatDateTime(mission.createdAt, vi)}
                </Text>
                {(() => {
                  const actor = formatMissionActor(mission, vi);
                  if (!actor) return null;
                  const trig = (mission.triggerType || '').trim().toUpperCase();
                  const isSched = trig === 'SCHEDULE' || trig === 'SCHEDULED';
                  return (
                    <View style={styles.actorMetaRow}>
                      {isSched ? <Clock size={13} color="#475569" /> : <User size={13} color="#475569" />}
                      <Text style={styles.actorMetaText}>
                        {vi ? 'Người thực hiện: ' : 'Triggered by: '}
                        {actor}
                      </Text>
                    </View>
                  );
                })()}

                {mission.status === 'CANCEL_REQUESTED' && (
                  <Text style={styles.message}>{c.pendingCancel}</Text>
                )}
                {mission.status === 'RECONCILING' && (
                  <Text style={styles.message}>{c.reconciling}</Text>
                )}
                {!!mission.errorMessage && (
                  <Text style={styles.error}>{formatMissionError(mission.errorMessage, vi)}</Text>
                )}

                <View style={styles.row}>
                  {mission.status === 'QUEUED' && (
                    <TouchableOpacity
                      style={[styles.primaryActionHalf, busy && styles.disabled, !canRunMission && styles.lockedActionBtn]}
                      disabled={busy}
                      onPress={() => void control('start')}
                    >
                      {busy && busyAction === 'start' ? (
                        <ActivityIndicator size="small" color="#FFFFFF" />
                      ) : canRunMission ? (
                        <Play size={15} color="#FFFFFF" />
                      ) : (
                        <Lock size={14} color="#FFFFFF" />
                      )}
                      <Text style={styles.buttonText}>
                        {busy && busyAction === 'start' ? (vi ? 'Đang gửi...' : 'Starting...') : c.start}
                      </Text>
                    </TouchableOpacity>
                  )}
                  {!TERMINAL.has(mission.status) && mission.status !== 'CANCEL_REQUESTED' && (
                    <TouchableOpacity
                      style={[styles.cancelActionHalf, busy && styles.disabled, !canRunMission && styles.lockedActionBtn]}
                      disabled={busy}
                      onPress={() => void control('cancel')}
                    >
                      {busy && busyAction === 'cancel' ? (
                        <ActivityIndicator size="small" color="#DC2626" />
                      ) : canRunMission ? (
                        <Square size={14} color="#DC2626" />
                      ) : (
                        <Lock size={14} color="#DC2626" />
                      )}
                      <Text style={styles.cancelActionText}>
                        {busy && busyAction === 'cancel' ? (vi ? 'Đang dừng...' : 'Stopping...') : c.cancel}
                      </Text>
                    </TouchableOpacity>
                  )}
                </View>
              </View>

              <View style={styles.card}>
                <Text style={styles.heading}>{c.route}</Text>
                {route && !route.plan && <Text style={styles.message}>{c.routeNone}</Text>}
                {route?.plan && routeList(route.plan, route.progress)}
                {route?.live && (
                  <View style={styles.step}>
                    <Text style={styles.heading}>
                      {c.routeLive}: ({route.live.pose.x.toFixed(2)}, {route.live.pose.y.toFixed(2)})
                    </Text>
                    {route.live.activePolicyIds.length > 0 && (
                      <Text style={styles.stepSub}>
                        {route.live.activePolicyIds
                          .map((id) => {
                            const p = route.plan?.policies.find((x) => x.policyId === id);
                            return p ? `${p.zoneName || p.zoneKey}: ${ruleText(p, vi)}` : String(id);
                          })
                          .join('; ')}
                      </Text>
                    )}
                  </View>
                )}
              </View>

              {execution && execution.steps.length > 0 && (
                <View style={styles.card}>
                  <Text style={styles.heading}>{c.output}</Text>
                  {execution.steps.map((s) => {
                    const st = formatStatusBadge(s.status, vi);
                    return (
                      <View key={s.id} style={styles.step}>
                        <Text style={styles.stepTitle}>
                          {formatActionLabel(s.action, vi)} · {st.label}
                        </Text>
                        {!!s.errorMessage && <Text style={styles.error}>{formatMissionError(s.errorMessage, vi)}</Text>}
                        {!!s.outputData && (
                          <Text style={styles.stepSub}>
                            {formatOutputSummary(s.outputData, vi)}
                          </Text>
                        )}
                      </View>
                    );
                  })}
                </View>
              )}

              <View style={styles.card}>
                <Text style={styles.heading}>{c.media}</Text>
                {mediaAccess !== 'allowed' ? (
                  <HouseAccessNotice
                    state={mediaAccess}
                    vi={vi}
                    message={featureAccessMessage('missionMedia', mediaAccess, vi)}
                    compact
                    onRetry={onRetryAccess}
                  />
                ) : (
                  <>
                    {button(
                      mediaLoading ? c.loading : c.viewMedia,
                      () => void loadMedia(),
                      !execution || mediaLoading
                    )}
                    {!!mediaError && <Text style={styles.error}>{mediaError}</Text>}
                    {!mediaLoading && !media.length && <Text style={styles.message}>{c.noMedia}</Text>}
                    {media.map((m) => (
                      <View key={m.id} style={styles.step}>
                        <Text style={styles.stepSub}>{m.fileName || m.mediaType}</Text>
                        {m.mediaType === 'IMAGE' && (
                          <Image
                            accessibilityLabel={m.fileName || `Media ${m.id}`}
                            source={{ uri: m.url }}
                            style={styles.image}
                          />
                        )}
                        {button(c.open, () => {
                          void Linking.openURL(m.url).catch((e) => setMediaError(e.message));
                        })}
                      </View>
                    ))}
                  </>
                )}
              </View>
            </>
          )}
        </ScrollView>
      </View>
    );
  }

  const loadMoreMissions = () => {
    if (loading || missionLoadingMore || refreshing) return;
    if (page + 1 >= missionTotalPages) return;
    setPage((p) => p + 1);
  };

  const renderMissionFilterModal = () => (
    <Modal
      visible={showMissionFilterModal}
      transparent
      animationType="slide"
      onRequestClose={() => setShowMissionFilterModal(false)}
    >
      <View style={styles.modalOverlay}>
        <View style={styles.modalCard}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>
              {vi ? 'Bộ lọc thông minh' : 'Smart Filter'}
            </Text>
            <TouchableOpacity
              onPress={() => setShowMissionFilterModal(false)}
              style={styles.modalCloseBtn}
            >
              <X size={18} color="#475569" />
            </TouchableOpacity>
          </View>

          <Text style={styles.heading}>
            {vi ? 'TRẠNG THÁI NHIỆM VỤ' : 'MISSION STATUS'}
          </Text>
          <View style={styles.tabs}>
            {(
              [
                { id: 'ALL', label: vi ? 'Tất cả' : 'All' },
                { id: 'QUEUED', label: vi ? 'Đang chờ' : 'Queued' },
                { id: 'RUNNING', label: vi ? 'Đang chạy' : 'Running' },
                { id: 'COMPLETED', label: vi ? 'Hoàn thành' : 'Completed' },
                { id: 'FAILED', label: vi ? 'Thất bại' : 'Failed' },
                { id: 'CANCELLED', label: vi ? 'Đã hủy' : 'Cancelled' },
              ] as const
            ).map((opt) => {
              const active = draftMissionStatus === opt.id;
              return (
                <TouchableOpacity
                  key={opt.id}
                  onPress={() => setDraftMissionStatus(opt.id)}
                  style={[styles.filterChip, active && styles.filterChipActive]}
                >
                  <Text style={[styles.filterChipText, active && styles.filterChipTextActive]}>
                    {opt.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <View style={styles.row}>
            <TouchableOpacity
              style={styles.resetFilterBtn}
              onPress={() => setDraftMissionStatus('ALL')}
            >
              <RotateCcw size={15} color="#475569" />
              <Text style={styles.resetFilterText}>{vi ? 'Đặt lại' : 'Reset'}</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.applyFilterBtn}
              onPress={() => {
                setMissionInfiniteEnabled(false);
                setPage(0);
                setMissionStatusFilter(draftMissionStatus);
                setShowMissionFilterModal(false);
              }}
            >
              <Text style={styles.primaryModalBtnText}>{vi ? 'Áp dụng' : 'Apply'}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );

  // 3. Clean List View (Workflows & Missions sub-tabs only)
  if (tab === 'missions') {
    return (
      <View style={styles.container}>
        <FlatList
          data={missionItems}
          keyExtractor={(item) => String(item.id)}
          contentContainerStyle={[styles.content, { paddingBottom: 88 }]}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                setMissionInfiniteEnabled(false);
                setPage(0);
                setReload((x) => x + 1);
              }}
              tintColor="#2563EB"
            />
          }
          onEndReached={() => {
            if (missionInfiniteEnabled) loadMoreMissions();
          }}
          onEndReachedThreshold={0.35}
          ListHeaderComponent={
            <View style={{ gap: 10 }}>
              {renderTabs()}

              {mode !== 'history' && (
                <Pressable
                  style={({ pressed }) => [
                    styles.newMissionBtn,
                    !canRunMission && styles.lockedActionBtn,
                    pressed && styles.newMissionBtnPressed,
                  ]}
                  onPress={() => openCreateMissionModal()}
                >
                  {canRunMission ? <Plus size={16} color="#FFFFFF" /> : <Lock size={15} color="#FFFFFF" />}
                  <Text style={styles.newMissionBtnText}>
                    {vi ? 'Tạo nhiệm vụ' : 'Create Mission'}
                  </Text>
                </Pressable>
              )}

              {!!readError && (
                <Text accessibilityRole="alert" style={styles.error}>
                  {readError}
                </Text>
              )}
              {loading && missionItems.length === 0 && <WorkflowListSkeleton />}
            </View>
          }
          ListEmptyComponent={
            !loading ? <Text style={styles.message}>{c.empty}</Text> : undefined
          }
          ListFooterComponent={
            missionItems.length > 0 ? (
              <View style={styles.footerLoader}>
                {missionLoadingMore ? (
                  <ActivityIndicator size="small" color="#2563EB" />
                ) : page + 1 < missionTotalPages && !missionInfiniteEnabled ? (
                  <TouchableOpacity
                    onPress={() => {
                      setMissionInfiniteEnabled(true);
                      loadMoreMissions();
                    }}
                    style={styles.loadMoreBtn}
                  >
                    <Text style={styles.loadMoreText}>
                      {vi ? 'Xem thêm nhiệm vụ trước đó' : 'Load earlier missions'}
                    </Text>
                  </TouchableOpacity>
                ) : page + 1 >= missionTotalPages ? (
                  <Text style={styles.endText}>
                    {vi
                      ? `Đã hiển thị ${missionItems.length} nhiệm vụ`
                      : `Showing ${missionItems.length} missions`}
                  </Text>
                ) : null}
              </View>
            ) : undefined
          }
          renderItem={({ item: m }) => {
            const st = formatStatusBadge(m.executionPhase ?? m.status, vi);
            const actor = formatMissionActor(m, vi);
            return (
              <Pressable
                style={({ pressed }) => [styles.card, pressed && styles.pressedGreySurface]}
                onPress={() => setMissionId(m.id)}
              >
                <View style={styles.row}>
                  <Text style={styles.cardTitle} numberOfLines={1}>
                    {m.name}
                  </Text>
                  <View style={[styles.statusPill, { backgroundColor: st.bg }]}>
                    <Text style={[styles.statusPillText, { color: st.fg }]}>{st.label}</Text>
                  </View>
                </View>
                <Text style={styles.stepSub}>
                  {formatDateTime(m.createdAt, vi)}
                  {actor ? ` · ${actor}` : ''}
                </Text>
              </Pressable>
            );
          }}
        />

        {/* Semi-transparent Floating Smart Filter Button */}
        <TouchableOpacity
          accessibilityLabel={vi ? 'Bộ lọc thông minh' : 'Smart Filter'}
          style={styles.floatingFilterBtn}
          activeOpacity={0.85}
          onPress={() => {
            setDraftMissionStatus(missionStatusFilter);
            setShowMissionFilterModal(true);
          }}
        >
          <SlidersHorizontal size={20} color="#FFFFFF" />
          {missionStatusFilter !== 'ALL' && <View style={styles.floatingFilterDot} />}
        </TouchableOpacity>

        {renderMissionFilterModal()}
        {renderCreateModal()}
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              setReload((x) => x + 1);
            }}
            tintColor="#2563EB"
          />
        }
      >
        {renderTabs()}

        {mode === 'patrol' && (
          <View style={styles.patrolIntroBanner}>
            <View style={{ flex: 1 }}>
              <Text style={styles.patrolIntroTitle}>
                {vi ? 'Chọn kịch bản để Robot đi tuần tra' : 'Choose a routine to patrol your home'}
              </Text>
              <Text style={styles.patrolIntroSub}>
                {vi
                  ? 'Chạm vào một kịch bản để xem lộ trình, hoặc tạo nhanh chuyến tuần tra.'
                  : 'Tap a routine to preview its path, or create a patrol trip right away.'}
              </Text>
            </View>
            <TouchableOpacity
              style={[styles.patrolQuickCreateBtn, !canRunMission && styles.lockedActionBtn]}
              activeOpacity={0.85}
              onPress={() => openCreateMissionModal()}
            >
              {canRunMission ? <Plus size={15} color="#FFFFFF" /> : <Lock size={14} color="#FFFFFF" />}
              <Text style={styles.patrolQuickCreateText}>
                {vi ? 'Tạo mới' : 'Create'}
              </Text>
            </TouchableOpacity>
          </View>
        )}

        {!!readError && (
          <Text accessibilityRole="alert" style={styles.error}>
            {readError}
          </Text>
        )}
        {loading && <WorkflowListSkeleton />}

        {!workflows?.content.length && !loading && (
          <Text style={styles.message}>{c.noWorkflows}</Text>
        )}
        {workflows?.content.map((w) => (
          <Pressable
            key={w.workflowId}
            onPress={() => setSelectedWorkflowId(w.workflowId)}
            style={({ pressed }) => [styles.listRowCard, pressed && styles.pressedGreySurface]}
          >
            <Text style={styles.cardTitle} numberOfLines={1}>
              {w.name}
            </Text>
            <ChevronRight size={18} color="#94A3B8" />
          </Pressable>
        ))}

        {workflows && workflows.totalPages > 1 && (
          <View style={styles.row}>
            {button(
              c.previous,
              () => setWorkflowPage((p) => p - 1),
              workflowPage === 0
            )}
            {button(
              c.next,
              () => setWorkflowPage((p) => p + 1),
              workflowPage + 1 >= workflows.totalPages
            )}
          </View>
        )}
      </ScrollView>
      {renderCreateModal()}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F4F6F9' },
  content: { padding: 16, gap: 10, paddingBottom: 35 },
  patrolIntroBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E6EBF2',
  },
  patrolIntroTitle: { fontSize: 13.5, fontWeight: '800', color: '#0F172A' },
  patrolIntroSub: { fontSize: 11.5, fontWeight: '500', color: '#64748B', marginTop: 2, lineHeight: 16 },
  patrolQuickCreateBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#2563EB',
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 12,
  },
  patrolQuickCreateText: { fontSize: 12, fontWeight: '800', color: '#FFFFFF' },
  emptyWrap: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  heading: { fontSize: 13, fontWeight: '800', color: '#1E293B', marginTop: 2 },
  cardTitle: { fontSize: 14, fontWeight: '800', color: '#0F172A', flex: 1 },
  detailMainTitle: { fontSize: 18, fontWeight: '900', color: '#0F172A' },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' },
  tabs: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 4 },
  tabPill: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 9,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  tabPillActive: { backgroundColor: '#2563EB', borderColor: '#2563EB' },
  tabPillText: { fontSize: 12, fontWeight: '800', color: '#475569' },
  tabPillTextActive: { color: '#FFFFFF' },
  listRowCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 15,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    backgroundColor: '#FFFFFF',
  },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#CBD5E1',
  },
  activeChip: { backgroundColor: '#DBEAFE', borderColor: '#2563EB' },
  chipText: { fontSize: 12, fontWeight: '700', color: '#1E293B' },
  card: {
    padding: 15,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    backgroundColor: '#FFFFFF',
    gap: 8,
  },
  statusPill: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  statusPillText: { fontSize: 11, fontWeight: '800' },
  step: { borderTopWidth: 1, borderTopColor: '#F1F5F9', paddingTop: 10, marginTop: 4, gap: 4 },
  stepTitle: { fontSize: 13, fontWeight: '800', color: '#0F172A' },
  stepAction: { fontSize: 12, fontWeight: '700', color: '#2563EB' },
  stepSub: { fontSize: 12, color: '#475569', lineHeight: 18 },
  actorMetaRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: -2 },
  actorMetaText: { fontSize: 12.5, fontWeight: '700', color: '#334155' },
  detailChips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 4 },
  detailChip: {
    backgroundColor: '#F1F5F9',
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  detailChipText: { fontSize: 11, fontWeight: '600', color: '#334155' },
  message: { fontSize: 12, color: '#475569', lineHeight: 18 },
  error: { color: '#B91C1C', fontSize: 12, lineHeight: 18 },
  input: {
    padding: 12,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 12,
    backgroundColor: '#F8FAFC',
    color: '#0F172A',
  },
  button: {
    backgroundColor: '#2563EB',
    paddingVertical: 11,
    paddingHorizontal: 14,
    borderRadius: 12,
    alignItems: 'center',
  },
  disabled: { opacity: 0.45 },
  lockedActionBtn: { opacity: 0.55 },
  buttonText: { color: '#FFFFFF', fontWeight: '800', fontSize: 13 },
  newMissionBtn: {
    backgroundColor: '#2563EB',
    borderRadius: 14,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  newMissionBtnPressed: {
    backgroundColor: '#1D4ED8',
  },
  pressedGreySurface: {
    backgroundColor: '#E2E8F0',
    borderColor: '#CBD5E1',
  },
  newMissionBtnText: { color: '#FFFFFF', fontSize: 13, fontWeight: '900' },
  detailHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  backBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 4, paddingRight: 10 },
  backBtnText: { fontSize: 14, fontWeight: '800', color: '#0F172A' },
  headerActionPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#2563EB',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
  },
  headerActionText: { color: '#FFFFFF', fontSize: 12, fontWeight: '800' },
  routeOutlineBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
    borderRadius: 14,
    paddingVertical: 11,
  },
  routeOutlineBtnText: { color: '#1D4ED8', fontSize: 13, fontWeight: '800' },
  primaryActionHalf: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#2563EB',
    paddingVertical: 11,
    borderRadius: 12,
  },
  cancelActionHalf: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    paddingVertical: 11,
    borderRadius: 12,
  },
  cancelActionText: { color: '#DC2626', fontWeight: '800', fontSize: 13 },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    justifyContent: 'flex-end',
  },
  modalCard: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    gap: 14,
  },
  modalHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  modalTitle: { fontSize: 17, fontWeight: '900', color: '#0F172A' },
  modalCloseBtn: { padding: 6, borderRadius: 10, backgroundColor: '#F1F5F9' },
  modalWfItem: {
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    backgroundColor: '#F8FAFC',
  },
  modalWfItemActive: { borderColor: '#2563EB', backgroundColor: '#EFF6FF' },
  modalWfText: { fontSize: 13, fontWeight: '700', color: '#1E293B' },
  modalWfTextActive: { color: '#1D4ED8', fontWeight: '900' },
  primaryModalBtn: {
    backgroundColor: '#2563EB',
    borderRadius: 14,
    paddingVertical: 13,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  primaryModalBtnText: { color: '#FFFFFF', fontSize: 14, fontWeight: '900' },
  floatingFilterBtn: {
    position: 'absolute',
    right: 16,
    bottom: 18,
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: 'rgba(37, 99, 235, 0.78)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.45)',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#1E3A8A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.22,
    shadowRadius: 10,
    elevation: 6,
  },
  floatingFilterDot: {
    position: 'absolute',
    top: 9,
    right: 9,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#FACC15',
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
  },
  filterChip: {
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  filterChipActive: { backgroundColor: '#2563EB', borderColor: '#2563EB' },
  filterChipText: { fontSize: 12, fontWeight: '700', color: '#475569' },
  filterChipTextActive: { color: '#FFFFFF' },
  resetFilterBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#F1F5F9',
    borderRadius: 14,
    paddingVertical: 13,
  },
  resetFilterText: { fontSize: 13, fontWeight: '800', color: '#475569' },
  applyFilterBtn: {
    flex: 2,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#2563EB',
    borderRadius: 14,
    paddingVertical: 13,
  },
  footerLoader: { paddingVertical: 14, alignItems: 'center' },
  loadMoreBtn: {
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
    paddingHorizontal: 18,
    paddingVertical: 9,
    borderRadius: 999,
  },
  loadMoreText: { fontSize: 12, fontWeight: '800', color: '#1D4ED8' },
  endText: { fontSize: 11, color: '#94A3B8', fontWeight: '600' },
  image: { width: '100%', height: 220, resizeMode: 'contain' },
});
