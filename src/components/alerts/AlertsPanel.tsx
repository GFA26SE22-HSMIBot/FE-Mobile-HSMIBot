import { useAppTheme } from '../../theme/ThemeProvider';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  BackHandler,
  Animated,
  Easing,
  FlatList,
  Image,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  ArrowLeft,
  Check,
  CheckCheck,
  CircleAlert,
  Clock,
  Image as ImageIcon,
  Info,
  MapPin,
  Radio,
  RotateCcw,
  ShieldAlert,
  SlidersHorizontal,
  X,
} from 'lucide-react-native';
import { AlertItem, AlertMediaItem, alertApi } from '../../services/alertApi';
import { alertAreaLabel, formatAlertSource, sanitizeAlertMessage } from '../../services/alertDisplay';
import { featureAccessMessage, isHousePolicyDenied, type AccessState } from '../../services/houseAccess';
import { formatDateTime } from '../../utils/dateTime';
import { AlertsListSkeleton } from '../common/Skeleton';
import { HouseAccessNotice } from '../common/HouseAccessNotice';
import { ZoomableImageModal } from '../common/ZoomableImageModal';
import { toast } from '../common/ToastHost';

interface AlertsPanelProps {
  houseId?: number;
  lang?: 'vi' | 'en';
  onUnreadCountChange?: (count: number) => void;
  onDetailChange?: (isDetail: boolean) => void;
  markAllSignal?: number;
  alertRefreshSignal?: number;
  focusAlert?: AlertItem | null;
  onClearFocusAlert?: () => void;
  mediaAccess: AccessState;
  onRetryAccess: () => void;
}

type ReadFilter = 'all' | 'unread' | 'read';
type SeverityFilter = 'ALL' | 'CRITICAL' | 'HIGH' | 'WARNING' | 'INFO';
type TypeFilter = 'ALL' | 'FIRE_DETECTED' | 'UNKNOWN_PERSON' | 'PATROL_NAVIGATION_NOT_READY' | 'GAS' | 'AIR_QUALITY';

const PAGE_SIZE = 20;

export const AlertsPanel: React.FC<AlertsPanelProps> = ({
  houseId,
  lang = 'vi',
  onUnreadCountChange,
  onDetailChange,
  markAllSignal = 0,
  alertRefreshSignal = 0,
  focusAlert,
  onClearFocusAlert,
  mediaAccess,
  onRetryAccess,
}) => {
  const { themed, ink, surface } = useAppTheme();
  const styles = themed(lightStyles);
  const vi = lang === 'vi';
  const [items, setItems] = useState<AlertItem[]>([]);
  const [historyDenied, setHistoryDenied] = useState(false);

  // Active smart filter state
  const [readFilter, setReadFilter] = useState<ReadFilter>('all');
  const [severityFilter, setSeverityFilter] = useState<SeverityFilter>('ALL');
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('ALL');

  // Draft filter state inside Smart Filter modal
  const [showFilterModal, setShowFilterModal] = useState(false);
  const [draftRead, setDraftRead] = useState<ReadFilter>('all');
  const [draftSeverity, setDraftSeverity] = useState<SeverityFilter>('ALL');
  const [draftType, setDraftType] = useState<TypeFilter>('ALL');
  const [markingAll, setMarkingAll] = useState(false);

  const [page, setPage] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [infiniteEnabled, setInfiniteEnabled] = useState(false);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  // Dedicated detail screen state
  const [selected, setSelected] = useState<AlertItem | null>(null);
  const [mediaList, setMediaList] = useState<AlertMediaItem[]>([]);
  const [mediaPreviews, setMediaPreviews] = useState<Record<number, string>>({});
  const [listThumbnails, setListThumbnails] = useState<Record<number, string>>({});
  const [mediaLoading, setMediaLoading] = useState(false);
  const [previewPhoto, setPreviewPhoto] = useState<{ uri: string; title: string } | null>(null);

  const loadedThumbRef = useRef<Set<number>>(new Set());
  const criticalPulse = useRef(new Animated.Value(1)).current;
  const detailSlide = useRef(new Animated.Value(20)).current;
  const detailFade = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    onDetailChange?.(Boolean(selected));
    return () => onDetailChange?.(false);
  }, [selected, onDetailChange]);

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(criticalPulse, { toValue: 0.45, duration: 850, useNativeDriver: true }),
        Animated.timing(criticalPulse, { toValue: 1, duration: 850, useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [criticalPulse]);

  useEffect(() => {
    if (mediaAccess !== 'allowed') {
      setPreviewPhoto(null);
      loadedThumbRef.current.clear();
      setListThumbnails({});
      return;
    }
    let cancelled = false;
    const pending = items.filter((it) => !loadedThumbRef.current.has(it.id));
    if (pending.length === 0) return;

    pending.forEach((it) => loadedThumbRef.current.add(it.id));

    const queue = [...pending];
    const workerCount = Math.min(3, queue.length);
    const workers = Array.from({ length: workerCount }, async () => {
      while (!cancelled && queue.length > 0) {
        const it = queue.shift();
        if (!it) break;
        try {
          const fromList = Array.isArray(it.evidence)
            ? it.evidence.find(
                (e) => e.mediaType === 'IMAGE' || (e.contentType || '').startsWith('image/')
              )
            : undefined;
          let mediaId = fromList?.mediaId;
          let mime = fromList?.contentType || 'image/jpeg';

          if (!mediaId) {
            const mediaItems = await alertApi.getAlertMedia(it.id).catch(() => []);
            const img = mediaItems.find(
              (m) => m.mediaType === 'IMAGE' || (m.mimeType || '').startsWith('image/')
            );
            if (img) {
              mediaId = img.id;
              mime = img.mimeType || 'image/jpeg';
            }
          }
          if (!mediaId) {
            const detail = await alertApi.getAlert(it.id).catch(() => null);
            const fromDetail = Array.isArray(detail?.evidence)
              ? detail.evidence.find(
                  (e) => e.mediaType === 'IMAGE' || (e.contentType || '').startsWith('image/')
                )
              : undefined;
            if (fromDetail) {
              mediaId = fromDetail.mediaId;
              mime = fromDetail.contentType || 'image/jpeg';
            }
          }
          if (!mediaId || cancelled) continue;
          const uri = await alertApi.fetchMediaDataUri(mediaId, mime, true);
          if (uri && !cancelled) {
            setListThumbnails((prev) => {
              const next = { ...prev, [it.id]: uri };
              const keys = Object.keys(next);
              if (keys.length > 40) {
                for (const oldKey of keys.slice(0, keys.length - 40)) {
                  delete next[Number(oldKey)];
                }
              }
              return next;
            });
          }
        } catch {
          // Ignore thumbnail errors in list preview
        }
      }
    });
    void Promise.all(workers);

    return () => {
      cancelled = true;
    };
  }, [items, mediaAccess]);

  const syncUnreadTotal = useCallback(async () => {
    if (!houseId) {
      onUnreadCountChange?.(0);
      return;
    }
    try {
      const unreadRes = await alertApi.listAlerts({ houseId, unread: true, page: 0, size: 1 });
      onUnreadCountChange?.(unreadRes.totalElements ?? unreadRes.content.length);
    } catch {
      // ignore background count error
    }
  }, [houseId, onUnreadCountChange]);

  const fetchPage = useCallback(
    async (targetPage: number, mode: 'initial' | 'refresh' | 'more') => {
      if (!houseId) {
        setItems([]);
        setHistoryDenied(false);
        setTotalPages(1);
        onUnreadCountChange?.(0);
        return;
      }

      if (mode === 'initial') setLoading(true);
      else if (mode === 'refresh') setRefreshing(true);
      else setLoadingMore(true);

      try {
        const res = await alertApi.listAlerts({
          houseId,
          page: targetPage,
          size: PAGE_SIZE,
          sort: 'createdAt,desc',
          ...(readFilter === 'unread' ? { unread: true } : readFilter === 'read' ? { unread: false } : {}),
          ...(severityFilter !== 'ALL' ? { severity: severityFilter } : {}),
          ...(typeFilter !== 'ALL' ? { type: typeFilter } : {}),
        });

        setHistoryDenied(false);
        setPage(res.number ?? targetPage);
        setTotalPages(Math.max(1, res.totalPages ?? 1));

        if (targetPage === 0) {
          setItems(res.content);
        } else {
          setItems((prev) => {
            const seen = new Set(prev.map((x) => x.id));
            return [...prev, ...res.content.filter((x) => !seen.has(x.id))];
          });
        }
        void syncUnreadTotal();
      } catch (err: any) {
        if (isHousePolicyDenied(err)) {
          setHistoryDenied(true);
          setItems([]);
          onUnreadCountChange?.(0);
          onRetryAccess();
          return;
        }
        if (targetPage === 0) setItems([]);
        toast.error(
          err?.message || (vi ? 'Không thể tải danh sách cảnh báo.' : 'Failed to load alerts.'),
          vi ? 'Lỗi' : 'Error'
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
        setLoadingMore(false);
      }
    },
    [houseId, onUnreadCountChange, readFilter, severityFilter, syncUnreadTotal, typeFilter, vi]
  );

  useEffect(() => {
    setInfiniteEnabled(false);
    void fetchPage(0, 'initial');
  }, [fetchPage]);

  const lastAlertRefresh = useRef(alertRefreshSignal);
  const selectedAlertId = selected?.id;
  const pendingAreaIds = [...new Set([...items, ...(selected ? [selected] : [])]
    .filter(alert => alert.locationStatus === 'PENDING').map(alert => alert.id))].join(',');
  useEffect(() => {
    if (!houseId || !pendingAreaIds) return;
    let active = true;
    let timer: ReturnType<typeof setTimeout>;
    const refreshAreas = async () => {
      const updates = await Promise.allSettled(pendingAreaIds.split(',').map(id => alertApi.getAlert(Number(id))));
      if (!active) return;
      const areas = new Map(updates.flatMap(result => result.status === 'fulfilled' && result.value.locationStatus !== 'PENDING'
        ? [[result.value.id, result.value] as const] : []));
      const applyArea = (alert: AlertItem) => {
        const update = areas.get(alert.id);
        return alert.locationStatus !== 'PENDING' || !update ? alert : {
          ...alert,
          message: update.message,
          zoneNameSnapshot: update.zoneNameSnapshot,
          locationStatus: update.locationStatus,
          location: update.location,
        };
      };
      if (areas.size) {
        setItems(current => current.map(applyArea));
        setSelected(current => current ? applyArea(current) : current);
      }
      timer = setTimeout(refreshAreas, 3000);
    };
    timer = setTimeout(refreshAreas, 3000);
    return () => { active = false; clearTimeout(timer); };
  }, [houseId, pendingAreaIds]);
  useEffect(() => {
    if (lastAlertRefresh.current === alertRefreshSignal) return;
    lastAlertRefresh.current = alertRefreshSignal;
    void fetchPage(0, 'refresh');
    if (selectedAlertId !== undefined) {
      void alertApi.getAlert(selectedAlertId).then(updated => {
        setSelected(current => current?.id === updated.id ? updated : current);
      }).catch(() => {});
    }
  }, [fetchPage, alertRefreshSignal, selectedAlertId]);

  useEffect(() => {
    if (!selectedAlertId) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      setSelected(null);
      return true;
    });
    return () => sub.remove();
  }, [selectedAlertId]);

  const loadMore = () => {
    if (loading || loadingMore || refreshing) return;
    if (page + 1 >= totalPages) return;
    void fetchPage(page + 1, 'more');
  };

  // Auto-mark as read when opening an alert detail screen
  const openDetail = async (item: AlertItem) => {
    const optimisticReadAt = item.readAt || new Date().toISOString();
    const initialSelected = item.readAt ? item : { ...item, readAt: optimisticReadAt };
    setPreviewPhoto(null);
    setSelected(initialSelected);
    setMediaList([]);
    setMediaPreviews({});
    setMediaLoading(mediaAccess === 'allowed');

    if (!item.readAt) {
      setItems((old) =>
        old.map((x) => (x.id === item.id ? { ...x, readAt: optimisticReadAt } : x))
      );
      void alertApi
        .markAlertRead(item.id)
        .then(() => syncUnreadTotal())
        .catch(() => {});
    }

    detailSlide.setValue(18);
    detailFade.setValue(0);
    Animated.parallel([
      Animated.timing(detailFade, {
        toValue: 1,
        duration: 200,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(detailSlide, {
        toValue: 0,
        duration: 200,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start();

    const freshAlert = await alertApi.getAlert(item.id).catch(() => initialSelected);
    const mergedAlert = { ...freshAlert, readAt: freshAlert.readAt || optimisticReadAt };
    setSelected((current) => (current?.id === item.id ? mergedAlert : current));
  };

  useEffect(() => {
    if (!selected || mediaAccess !== 'allowed') {
      setMediaList([]);
      setMediaPreviews({});
      setMediaLoading(false);
      return;
    }

    let cancelled = false;
    const alertId = selected.id;
    const alertEvidence = selected.evidence;

    const loadDetailMedia = async () => {
      setMediaLoading(true);
      try {
        const evidenceItems: AlertMediaItem[] = Array.isArray(alertEvidence) && alertEvidence.length > 0
          ? alertEvidence.map((e) => ({
              id: e.mediaId,
              mediaType: e.mediaType,
              mimeType: e.contentType,
              fileSize: e.fileSizeBytes,
              uploadStatus: e.uploadStatus,
            }))
          : await alertApi.getAlertMedia(alertId);

        if (cancelled) return;
        setMediaList(evidenceItems);

        const imageItems = evidenceItems.filter(
          (m) => m.mediaType === 'IMAGE' || (m.mimeType || '').startsWith('image/')
        );
        if (imageItems.length > 0) {
          const loaded: Record<number, string> = {};
          await Promise.all(
            imageItems.slice(0, 6).map(async (img) => {
              const uri = await alertApi.fetchMediaDataUri(img.id, img.mimeType || 'image/jpeg');
              if (uri) loaded[img.id] = uri;
            })
          );
          if (!cancelled) setMediaPreviews(loaded);
        } else {
          setMediaPreviews({});
        }
      } catch (err) {
        if (!cancelled && isHousePolicyDenied(err)) {
          onRetryAccess();
        }
      } finally {
        if (!cancelled) setMediaLoading(false);
      }
    };

    void loadDetailMedia();
    return () => {
      cancelled = true;
    };
  }, [selected?.id, selected?.evidence, mediaAccess, onRetryAccess]);

  useEffect(() => {
    if (focusAlert) {
      void openDetail(focusAlert);
      onClearFocusAlert?.();
    }
  }, [focusAlert, onClearFocusAlert]);

  const toggleRead = async (item: AlertItem) => {
    try {
      if (item.readAt) {
        await alertApi.markAlertUnread(item.id);
        setItems((old) => old.map((x) => (x.id === item.id ? { ...x, readAt: null } : x)));
        setSelected((prev) => (prev && prev.id === item.id ? { ...prev, readAt: null } : prev));
        void syncUnreadTotal();
        toast.info(
          vi ? 'Đã đánh dấu cảnh báo là chưa đọc.' : 'Alert marked as unread.',
          vi ? 'Thông báo' : 'Alert'
        );
      } else {
        await alertApi.markAlertRead(item.id);
        const nowIso = new Date().toISOString();
        setItems((old) => old.map((x) => (x.id === item.id ? { ...x, readAt: nowIso } : x)));
        setSelected((prev) => (prev && prev.id === item.id ? { ...prev, readAt: nowIso } : prev));
        void syncUnreadTotal();
        toast.success(
          vi ? 'Đã đánh dấu cảnh báo là đã đọc.' : 'Alert marked as read.',
          vi ? 'Thành công' : 'Success'
        );
      }
    } catch (err: any) {
      toast.error(
        err?.message || (vi ? 'Không thể cập nhật trạng thái cảnh báo.' : 'Failed to update alert status.'),
        vi ? 'Lỗi' : 'Error'
      );
    }
  };

  const handleMarkAllRead = useCallback(async () => {
    if (!houseId || markingAll) return;
    setMarkingAll(true);
    try {
      const marked = await alertApi.markAllAlertsRead(houseId);
      const nowIso = new Date().toISOString();
      setItems((old) => old.map((x) => (x.readAt ? x : { ...x, readAt: nowIso })));
      onUnreadCountChange?.(0);
      setShowFilterModal(false);
      toast.success(
        vi
          ? marked > 0
            ? `Đã đánh dấu ${marked} thông báo là đã đọc.`
            : 'Tất cả thông báo đã được đọc.'
          : marked > 0
          ? `Marked ${marked} alerts as read.`
          : 'All alerts are already read.',
        vi ? 'Thành công' : 'Success'
      );
    } catch (err: any) {
      toast.error(
        err?.message || (vi ? 'Không thể đánh dấu tất cả đã đọc.' : 'Failed to mark all as read.'),
        vi ? 'Lỗi' : 'Error'
      );
    } finally {
      setMarkingAll(false);
    }
  }, [houseId, markingAll, onUnreadCountChange, vi]);

  const lastSignalRef = useRef(markAllSignal);
  useEffect(() => {
    if (markAllSignal > 0 && markAllSignal !== lastSignalRef.current) {
      lastSignalRef.current = markAllSignal;
      void handleMarkAllRead();
    }
  }, [markAllSignal, handleMarkAllRead]);

  const openFilterModal = () => {
    setDraftRead(readFilter);
    setDraftSeverity(severityFilter);
    setDraftType(typeFilter);
    setShowFilterModal(true);
  };

  const hasActiveFilter = readFilter !== 'all' || severityFilter !== 'ALL' || typeFilter !== 'ALL';

  const severityMeta = (sev: string) => {
    const s = (sev || '').toUpperCase();
    if (s === 'CRITICAL') {
      return {
        label: vi ? 'NGUY CẤP' : 'CRITICAL',
        bg: '#FEE2E2',
        fg: '#DC2626',
        icon: <ShieldAlert size={18} color={ink("#DC2626")} />,
      };
    }
    if (s === 'WARNING' || s === 'HIGH') {
      return {
        label: s === 'HIGH' ? (vi ? 'MỨC CAO' : 'HIGH') : (vi ? 'CẢNH BÁO' : 'WARNING'),
        bg: '#FEF3C7',
        fg: '#D97706',
        icon: <CircleAlert size={18} color={ink("#D97706")} />,
      };
    }
    return {
      label: vi ? 'THÔNG TIN' : 'INFO',
      bg: '#DBEAFE',
      fg: '#2563EB',
      icon: <Info size={18} color={ink("#2563EB")} />,
    };
  };

  // Dedicated Full-Screen Alert Detail View
  if (historyDenied) {
    return (
      <HouseAccessNotice
        state="denied"
        vi={vi}
        message={featureAccessMessage('alertHistory', 'denied', vi)}
        onRetry={onRetryAccess}
      />
    );
  }
  if (selected) {
    const meta = severityMeta(selected.severity);
    return (
      <Animated.View
        style={[
          styles.container,
          { opacity: detailFade, transform: [{ translateY: detailSlide }] },
        ]}
      >
        <View style={styles.detailHeader}>
          <Pressable
            onPress={() => setSelected(null)}
            style={({ pressed }) => [styles.backBtn, pressed && styles.pressedGreyChip]}
          >
            <ArrowLeft size={18} color={ink("#0F172A")} />
            <Text style={styles.backBtnText}>{vi ? 'Quay lại' : 'Back'}</Text>
          </Pressable>

          <View style={[styles.detailSevPill, { backgroundColor: surface(meta.bg) }]}>
            <Text style={[styles.detailSevText, { color: ink(meta.fg) }]}>{meta.label}</Text>
          </View>
        </View>

        <ScrollView contentContainerStyle={styles.detailContent} showsVerticalScrollIndicator={false}>
          <View style={styles.detailHeroCard}>
            <View style={styles.detailTitleRow}>
              <View style={[styles.iconBox, { backgroundColor: surface(meta.bg) }]}>{meta.icon}</View>
              <View style={{ flex: 1 }}>
                <Text style={styles.detailTitle}>{selected.title}</Text>
                <Text style={styles.detailId}>
                  {selected.readAt ? (vi ? 'Đã đọc' : 'Read') : vi ? 'Chưa đọc' : 'Unread'}
                </Text>
              </View>
            </View>

            <Text style={styles.detailMessage}>{sanitizeAlertMessage(selected, vi)}</Text>

            <View style={styles.metaGrid}>
              <View style={styles.metaChip}>
                <Clock size={13} color={ink("#64748B")} />
                <Text style={styles.metaChipText}>
                  {formatDateTime(selected.firstDetectedAt || selected.createdAt, vi)}
                </Text>
              </View>
              <View style={styles.metaChip}>
                <Radio size={13} color={ink("#64748B")} />
                <Text style={styles.metaChipText}>
                  {formatAlertSource(selected.source, vi)}
                </Text>
              </View>
              {alertAreaLabel(selected, vi) && (
                <View style={styles.metaChip}>
                  <MapPin size={13} color={ink("#64748B")} />
                  <Text style={styles.metaChipText}>{alertAreaLabel(selected, vi)}</Text>
                </View>
              )}
            </View>
          </View>

          <View style={styles.mediaSection}>
            <View style={styles.mediaHeader}>
              <ImageIcon size={16} color={ink("#1E293B")} />
              <Text style={styles.mediaTitle}>
                {mediaAccess === 'allowed'
                  ? vi
                    ? `Bằng chứng (${mediaList.length})`
                    : `Evidence Media (${mediaList.length})`
                  : vi
                  ? 'Bằng chứng'
                  : 'Evidence Media'}
              </Text>
            </View>

            {mediaAccess !== 'allowed' ? (
              <HouseAccessNotice
                state={mediaAccess}
                vi={vi}
                message={featureAccessMessage('alertEvidence', mediaAccess, vi)}
                compact
                onRetry={onRetryAccess}
              />
            ) : mediaLoading ? (
              <ActivityIndicator color={ink("#2563EB")} style={{ marginVertical: 20 }} />
            ) : Object.keys(mediaPreviews).length > 0 ? (
              <View style={{ gap: 10 }}>
                {mediaList.map((m) =>
                  mediaPreviews[m.id] ? (
                    <View key={m.id} style={styles.mediaCard}>
                      <Pressable
                        onPress={() =>
                          setPreviewPhoto({
                            uri: mediaPreviews[m.id],
                            title: selected.title,
                          })
                        }
                        style={({ pressed }) => [pressed && { opacity: 0.8 }]}
                      >
                        <Image
                          source={{ uri: mediaPreviews[m.id] }}
                          style={styles.evidenceImg}
                          resizeMode="cover"
                        />
                      </Pressable>
                    </View>
                  ) : null
                )}
              </View>
            ) : (
              <Text style={styles.noMedia}>
                {mediaList.length > 0
                  ? vi
                    ? 'Ảnh bằng chứng đang chờ đồng bộ từ Robot hoặc chưa khả dụng.'
                    : 'Evidence media is pending upload from Robot or unavailable.'
                  : vi
                  ? 'Không có ảnh bằng chứng đính kèm.'
                  : 'No attached evidence image.'}
              </Text>
            )}
          </View>
        </ScrollView>

        <ZoomableImageModal
          visible={mediaAccess === 'allowed' && Boolean(previewPhoto)}
          uri={mediaAccess === 'allowed' ? previewPhoto?.uri ?? null : null}
          title={previewPhoto?.title}
          lang={lang}
          onClose={() => setPreviewPhoto(null)}
        />
      </Animated.View>
    );
  }

  return (
    <View style={styles.container}>
      {loading && items.length === 0 ? (
        <AlertsListSkeleton />
      ) : (
        <FlatList
          data={items}
          keyExtractor={(item) => String(item.id)}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setInfiniteEnabled(false);
                void fetchPage(0, 'refresh');
              }}
              tintColor={ink("#2563EB")}
            />
          }
          onEndReached={() => {
            if (infiniteEnabled) loadMore();
          }}
          onEndReachedThreshold={0.35}
          ListEmptyComponent={
            <View style={styles.empty}>
              <ShieldAlert size={30} color={ink("#94A3B8")} />
              <Text style={styles.emptyText}>
                {!houseId
                  ? vi
                    ? 'Chưa chọn nhà.'
                    : 'No house selected.'
                  : vi
                  ? 'Không có thông báo phù hợp.'
                  : 'No matching alerts found.'}
              </Text>
            </View>
          }
          ListFooterComponent={
            items.length > 0 ? (
              <View style={styles.footerLoader}>
                {loadingMore ? (
                  <ActivityIndicator size="small" color={ink("#2563EB")} />
                ) : page + 1 < totalPages && !infiniteEnabled ? (
                  <TouchableOpacity
                    onPress={() => {
                      setInfiniteEnabled(true);
                      loadMore();
                    }}
                    style={styles.loadMoreBtn}
                  >
                    <Text style={styles.loadMoreText}>
                      {vi ? 'Xem thêm cảnh báo trước đó' : 'Load earlier alerts'}
                    </Text>
                  </TouchableOpacity>
                ) : page + 1 >= totalPages ? (
                  <Text style={styles.endText}>
                    {vi ? `Đã hiển thị ${items.length} thông báo` : `Showing ${items.length} alerts`}
                  </Text>
                ) : null}
              </View>
            ) : undefined
          }
          renderItem={({ item }) => {
            const meta = severityMeta(item.severity);
            const isCriticalUnread = item.severity?.toUpperCase() === 'CRITICAL' && !item.readAt;
            const thumbUri = mediaAccess === 'allowed' ? listThumbnails[item.id] : undefined;
            const area = alertAreaLabel(item, vi);
            return (
              <Pressable
                onPress={() => void openDetail(item)}
                style={({ pressed }) => [
                  styles.item,
                  !item.readAt && styles.unread,
                  pressed && styles.itemPressed,
                ]}
              >
                <View style={styles.itemRow}>
                  <Animated.View
                    style={[
                      styles.iconBox,
                      { backgroundColor: surface(meta.bg) },
                      isCriticalUnread ? { opacity: criticalPulse } : undefined,
                    ]}
                  >
                    {meta.icon}
                  </Animated.View>
                  <View style={{ flex: 1 }}>
                    <View style={styles.itemHead}>
                      <Text style={styles.itemTitle} numberOfLines={1}>
                        {item.title}
                      </Text>
                      <Text style={[styles.sevTag, { color: ink(meta.fg) }]}>{meta.label}</Text>
                    </View>
                    <Text style={styles.message} numberOfLines={2}>
                      {sanitizeAlertMessage(item, vi)}
                    </Text>
                    {area && <Text style={styles.meta}>{area}</Text>}
                    <Text style={styles.meta}>
                      {formatDateTime(item.firstDetectedAt || item.createdAt, vi)} · {formatAlertSource(item.source, vi)}
                    </Text>
                  </View>
                </View>
                {thumbUri ? (
                  <Image source={{ uri: thumbUri }} style={styles.listThumbImg} resizeMode="cover" />
                ) : null}
              </Pressable>
            );
          }}
        />
      )}

      {/* Semi-transparent Floating Smart Filter Button (Alerts-only, above Bottom Nav) */}
      <TouchableOpacity
        accessibilityLabel={vi ? 'Bộ lọc thông minh' : 'Smart Filter'}
        style={styles.floatingFilterBtn}
        activeOpacity={0.85}
        onPress={openFilterModal}
      >
        <SlidersHorizontal size={20} color="#FFFFFF" />
        {hasActiveFilter && <View style={styles.floatingFilterDot} />}
      </TouchableOpacity>

      {/* Smart Filter & Mark-All-Read Modal */}
      <Modal
        visible={showFilterModal}
        transparent
        animationType="slide"
        onRequestClose={() => setShowFilterModal(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <View style={styles.modalTitleGroup}>
                <View style={styles.modalIconBox}>
                  <SlidersHorizontal size={17} color={ink("#2563EB")} />
                </View>
                <Text style={styles.modalTitle}>
                  {vi ? 'Bộ lọc thông minh' : 'Smart Filter'}
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => setShowFilterModal(false)}
                style={styles.closeBtn}
              >
                <X size={18} color={ink("#475569")} />
              </TouchableOpacity>
            </View>

            <ScrollView style={{ maxHeight: 390 }} contentContainerStyle={{ gap: 14 }}>
              {/* Read Status */}
              <View style={styles.filterGroup}>
                <Text style={styles.filterGroupLabel}>
                  {vi ? 'TRẠNG THÁI ĐỌC' : 'READ STATUS'}
                </Text>
                <View style={styles.chipWrap}>
                  {(
                    [
                      { id: 'all', label: vi ? 'Tất cả' : 'All' },
                      { id: 'unread', label: vi ? 'Chưa đọc' : 'Unread' },
                      { id: 'read', label: vi ? 'Đã đọc' : 'Read' },
                    ] as const
                  ).map((opt) => (
                    <TouchableOpacity
                      key={opt.id}
                      onPress={() => setDraftRead(opt.id)}
                      style={[styles.optionChip, draftRead === opt.id && styles.optionChipActive]}
                    >
                      <Text
                        style={[
                          styles.optionChipText,
                          draftRead === opt.id && styles.optionChipTextActive,
                        ]}
                      >
                        {opt.label}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>

              {/* Severity */}
              <View style={styles.filterGroup}>
                <Text style={styles.filterGroupLabel}>
                  {vi ? 'MỨC ĐỘ CẢNH BÁO' : 'SEVERITY'}
                </Text>
                <View style={styles.chipWrap}>
                  {(
                    [
                      { id: 'ALL', label: vi ? 'Tất cả' : 'All' },
                      { id: 'CRITICAL', label: vi ? 'Nguy cấp' : 'Critical' },
                      { id: 'HIGH', label: vi ? 'Mức cao' : 'High' },
                      { id: 'WARNING', label: vi ? 'Cảnh báo' : 'Warning' },
                      { id: 'INFO', label: vi ? 'Thông tin' : 'Info' },
                    ] as const
                  ).map((opt) => (
                    <TouchableOpacity
                      key={opt.id}
                      onPress={() => setDraftSeverity(opt.id)}
                      style={[
                        styles.optionChip,
                        draftSeverity === opt.id && styles.optionChipActive,
                      ]}
                    >
                      <Text
                        style={[
                          styles.optionChipText,
                          draftSeverity === opt.id && styles.optionChipTextActive,
                        ]}
                      >
                        {opt.label}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>

              {/* Alert Type */}
              <View style={styles.filterGroup}>
                <Text style={styles.filterGroupLabel}>
                  {vi ? 'LOẠI SỰ CỐ' : 'ALERT TYPE'}
                </Text>
                <View style={styles.chipWrap}>
                  {(
                    [
                      { id: 'ALL', label: vi ? 'Tất cả' : 'All' },
                      { id: 'FIRE_DETECTED', label: vi ? 'Cháy & Khói' : 'Fire & Smoke' },
                      { id: 'GAS', label: vi ? 'Khí gas' : 'Gas' },
                      { id: 'AIR_QUALITY', label: vi ? 'Chất lượng không khí' : 'Air quality' },
                      { id: 'UNKNOWN_PERSON', label: vi ? 'Người lạ' : 'Stranger' },
                      { id: 'PATROL_NAVIGATION_NOT_READY', label: vi ? 'Vật cản' : 'Obstacle' },
                    ] as const
                  ).map((opt) => (
                    <TouchableOpacity
                      key={opt.id}
                      onPress={() => setDraftType(opt.id)}
                      style={[styles.optionChip, draftType === opt.id && styles.optionChipActive]}
                    >
                      <Text
                        style={[
                          styles.optionChipText,
                          draftType === opt.id && styles.optionChipTextActive,
                        ]}
                      >
                        {opt.label}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>

              {/* Mark All As Read Action */}
              <TouchableOpacity
                style={[styles.markAllBtn, markingAll && { opacity: 0.6 }]}
                disabled={markingAll || !houseId}
                onPress={() => void handleMarkAllRead()}
                activeOpacity={0.85}
              >
                {markingAll ? (
                  <ActivityIndicator size="small" color={ink("#1D4ED8")} />
                ) : (
                  <CheckCheck size={17} color={ink("#1D4ED8")} />
                )}
                <Text style={styles.markAllText}>
                  {vi ? 'Đánh dấu tất cả đã đọc' : 'Mark All as Read'}
                </Text>
              </TouchableOpacity>
            </ScrollView>

            <View style={styles.modalFooter}>
              <TouchableOpacity
                style={styles.resetBtn}
                onPress={() => {
                  setDraftRead('all');
                  setDraftSeverity('ALL');
                  setDraftType('ALL');
                }}
              >
                <RotateCcw size={15} color={ink("#475569")} />
                <Text style={styles.resetBtnText}>{vi ? 'Đặt lại' : 'Reset'}</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.applyBtn}
                onPress={() => {
                  setReadFilter(draftRead);
                  setSeverityFilter(draftSeverity);
                  setTypeFilter(draftType);
                  setShowFilterModal(false);
                }}
              >
                <Text style={styles.applyBtnText}>{vi ? 'Áp dụng' : 'Apply'}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const lightStyles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC' },
  listContent: { padding: 16, paddingBottom: 88 },
  item: {
    flexDirection: 'column',
    gap: 10,
    padding: 13,
    borderRadius: 16,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 10,
  },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  listThumbImg: {
    width: '100%',
    height: 170,
    borderRadius: 12,
    backgroundColor: '#0F172A',
  },
  unread: { borderColor: '#93C5FD', backgroundColor: '#EFF6FF' },
  iconBox: { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  itemHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6 },
  itemTitle: { fontSize: 13, fontWeight: '900', color: '#1E293B', flex: 1 },
  sevTag: { fontSize: 10, fontWeight: '900' },
  message: { fontSize: 12, color: '#475569', lineHeight: 17, marginTop: 4 },
  meta: { fontSize: 10, color: '#94A3B8', marginTop: 6 },
  checkBtn: { padding: 6, borderRadius: 10, backgroundColor: '#DBEAFE' },
  empty: { alignItems: 'center', paddingVertical: 70 },
  emptyText: { color: '#64748B', marginTop: 10, fontWeight: '700' },
  footerLoader: { paddingVertical: 14, alignItems: 'center' },
  loadMoreBtn: {
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 999,
  },
  loadMoreText: { fontSize: 12, fontWeight: '800', color: '#1D4ED8' },
  endText: { fontSize: 11, color: '#94A3B8', fontWeight: '600' },

  // Semi-transparent Floating Smart Filter Button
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

  // Smart Filter Modal
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.48)',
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
  modalTitleGroup: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  modalIconBox: {
    width: 34,
    height: 34,
    borderRadius: 11,
    backgroundColor: '#EFF6FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalTitle: { fontSize: 16, fontWeight: '900', color: '#0F172A' },
  closeBtn: { padding: 6, borderRadius: 10, backgroundColor: '#F1F5F9' },
  filterGroup: { gap: 8 },
  filterGroupLabel: { fontSize: 11, fontWeight: '900', color: '#64748B', letterSpacing: 0.6 },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  optionChip: {
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  optionChipActive: { backgroundColor: '#2563EB', borderColor: '#2563EB' },
  optionChipText: { fontSize: 12, fontWeight: '700', color: '#475569' },
  optionChipTextActive: { color: '#FFFFFF' },
  markAllBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
    borderRadius: 14,
    paddingVertical: 12,
    marginTop: 4,
  },
  markAllText: { fontSize: 13, fontWeight: '800', color: '#1D4ED8' },
  modalFooter: { flexDirection: 'row', gap: 10, marginTop: 2 },
  resetBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#F1F5F9',
    borderRadius: 14,
    paddingVertical: 13,
  },
  resetBtnText: { fontSize: 13, fontWeight: '800', color: '#475569' },
  applyBtn: {
    flex: 2,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#2563EB',
    borderRadius: 14,
    paddingVertical: 13,
  },
  applyBtnText: { fontSize: 14, fontWeight: '900', color: '#FFFFFF' },

  // Dedicated Alert Detail Screen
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
  detailSevPill: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  detailSevText: { fontSize: 10, fontWeight: '900' },
  detailContent: { padding: 16, gap: 14, paddingBottom: 32 },
  detailHeroCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 12,
  },
  detailTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  detailTitle: { fontSize: 16, fontWeight: '900', color: '#0F172A' },
  detailId: { fontSize: 11, color: '#64748B', fontWeight: '600', marginTop: 2 },
  detailMessage: { fontSize: 14, color: '#334155', lineHeight: 21 },
  metaGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  metaChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  metaChipText: { fontSize: 11, color: '#475569', fontWeight: '600' },
  mediaSection: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 10,
  },
  mediaHeader: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  mediaTitle: { fontSize: 13, fontWeight: '900', color: '#1E293B' },
  mediaCard: { gap: 6 },
  evidenceImg: { width: '100%', height: 220, borderRadius: 14, backgroundColor: '#F1F5F9' },
  mediaCaption: { fontSize: 11, color: '#64748B', fontWeight: '600' },
  noMedia: { fontSize: 12, color: '#94A3B8', fontStyle: 'italic' },
  detailActionBtn: {
    backgroundColor: '#2563EB',
    borderRadius: 14,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  detailActionBtnSecondary: {
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
  },
  detailActionText: { color: '#FFFFFF', fontSize: 14, fontWeight: '900' },
  itemPressed: {
    backgroundColor: '#E2E8F0',
    borderColor: '#CBD5E1',
  },
  pressedGreyChip: {
    backgroundColor: '#E2E8F0',
    borderRadius: 10,
  },
});
