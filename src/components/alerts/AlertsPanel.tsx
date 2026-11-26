import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Easing,
  FlatList,
  Image,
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
  CircleAlert,
  Clock,
  Image as ImageIcon,
  Info,
  Radio,
  ShieldAlert,
} from 'lucide-react-native';
import { AlertItem, AlertMediaItem, alertApi } from '../../services/alertApi';
import { toast } from '../common/ToastHost';

interface AlertsPanelProps {
  houseId?: number;
  lang?: 'vi' | 'en';
  onUnreadCountChange?: (count: number) => void;
  onDetailChange?: (isDetail: boolean) => void;
}

type FilterKey = 'all' | 'unread' | 'CRITICAL' | 'WARNING';

const PAGE_SIZE = 20;

function formatBadgeCount(n: number): string {
  return n > 99 ? '99+' : String(Math.max(0, n));
}

export const AlertsPanel: React.FC<AlertsPanelProps> = ({
  houseId,
  lang = 'vi',
  onUnreadCountChange,
  onDetailChange,
}) => {
  const vi = lang === 'vi';
  const [items, setItems] = useState<AlertItem[]>([]);
  const [filter, setFilter] = useState<FilterKey>('all');
  const [page, setPage] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [totalElements, setTotalElements] = useState(0);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  // Dedicated detail screen state (replaces bottom-sheet Modal)
  const [selected, setSelected] = useState<AlertItem | null>(null);
  const [mediaList, setMediaList] = useState<AlertMediaItem[]>([]);
  const [mediaPreviews, setMediaPreviews] = useState<Record<number, string>>({});
  const [mediaLoading, setMediaLoading] = useState(false);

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
        setTotalElements(0);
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
          ...(filter === 'unread' ? { unread: true } : {}),
          ...(filter === 'CRITICAL' || filter === 'WARNING' ? { severity: filter } : {}),
        });

        setPage(res.number ?? targetPage);
        setTotalPages(Math.max(1, res.totalPages ?? 1));
        setTotalElements(res.totalElements ?? res.content.length);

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
    [filter, houseId, onUnreadCountChange, syncUnreadTotal, vi]
  );

  useEffect(() => {
    void fetchPage(0, 'initial');
  }, [fetchPage]);

  const loadMore = () => {
    if (loading || loadingMore || refreshing) return;
    if (page + 1 >= totalPages) return;
    void fetchPage(page + 1, 'more');
  };

  const openDetail = async (item: AlertItem) => {
    setSelected(item);
    setMediaList([]);
    setMediaPreviews({});
    setMediaLoading(true);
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

    try {
      const [freshAlert, list] = await Promise.all([
        alertApi.getAlert(item.id).catch(() => item),
        alertApi.getAlertMedia(item.id),
      ]);
      setSelected(freshAlert);
      setMediaList(list);

      const imageItems = list.filter(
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
        setMediaPreviews(loaded);
      }
    } finally {
      setMediaLoading(false);
    }
  };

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

  const severityMeta = (sev: string) => {
    const s = (sev || '').toUpperCase();
    if (s === 'CRITICAL') {
      return {
        label: vi ? 'NGUY CẤP' : 'CRITICAL',
        bg: '#FEE2E2',
        fg: '#DC2626',
        icon: <ShieldAlert size={18} color="#DC2626" />,
      };
    }
    if (s === 'WARNING') {
      return {
        label: vi ? 'CẢNH BÁO' : 'WARNING',
        bg: '#FEF3C7',
        fg: '#D97706',
        icon: <CircleAlert size={18} color="#D97706" />,
      };
    }
    return {
      label: vi ? 'THÔNG TIN' : 'INFO',
      bg: '#DBEAFE',
      fg: '#2563EB',
      icon: <Info size={18} color="#2563EB" />,
    };
  };

  // Dedicated Full-Screen Alert Detail View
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
          <TouchableOpacity
            onPress={() => setSelected(null)}
            style={styles.backBtn}
            activeOpacity={0.8}
          >
            <ArrowLeft size={18} color="#0F172A" />
            <Text style={styles.backBtnText}>{vi ? 'Quay lại' : 'Back'}</Text>
          </TouchableOpacity>

          <View style={[styles.detailSevPill, { backgroundColor: meta.bg }]}>
            <Text style={[styles.detailSevText, { color: meta.fg }]}>{meta.label}</Text>
          </View>
        </View>

        <ScrollView contentContainerStyle={styles.detailContent} showsVerticalScrollIndicator={false}>
          <View style={styles.detailHeroCard}>
            <View style={styles.detailTitleRow}>
              <View style={[styles.iconBox, { backgroundColor: meta.bg }]}>{meta.icon}</View>
              <View style={{ flex: 1 }}>
                <Text style={styles.detailTitle}>{selected.title}</Text>
                <Text style={styles.detailId}>
                  #{selected.id} · {selected.readAt ? (vi ? 'Đã đọc' : 'Read') : vi ? 'Chưa đọc' : 'Unread'}
                </Text>
              </View>
            </View>

            <Text style={styles.detailMessage}>{selected.message}</Text>

            <View style={styles.metaGrid}>
              <View style={styles.metaChip}>
                <Clock size={13} color="#64748B" />
                <Text style={styles.metaChipText}>
                  {new Date(selected.createdAt).toLocaleString(vi ? 'vi-VN' : 'en-GB')}
                </Text>
              </View>
              <View style={styles.metaChip}>
                <Radio size={13} color="#64748B" />
                <Text style={styles.metaChipText}>{selected.source || 'SYSTEM'}</Text>
              </View>
            </View>
          </View>

          <View style={styles.mediaSection}>
            <View style={styles.mediaHeader}>
              <ImageIcon size={16} color="#1E293B" />
              <Text style={styles.mediaTitle}>
                {vi ? `Bằng chứng (${mediaList.length})` : `Evidence Media (${mediaList.length})`}
              </Text>
            </View>

            {mediaLoading ? (
              <ActivityIndicator color="#2563EB" style={{ marginVertical: 20 }} />
            ) : Object.keys(mediaPreviews).length > 0 ? (
              <View style={{ gap: 10 }}>
                {mediaList.map((m) =>
                  mediaPreviews[m.id] ? (
                    <View key={m.id} style={styles.mediaCard}>
                      <Image
                        source={{ uri: mediaPreviews[m.id] }}
                        style={styles.evidenceImg}
                        resizeMode="cover"
                      />
                      {!!m.fileName && <Text style={styles.mediaCaption}>{m.fileName}</Text>}
                    </View>
                  ) : null
                )}
              </View>
            ) : (
              <Text style={styles.noMedia}>
                {vi ? 'Không có ảnh bằng chứng đính kèm.' : 'No attached evidence image.'}
              </Text>
            )}
          </View>

          <TouchableOpacity
            style={[styles.detailActionBtn, selected.readAt && styles.detailActionBtnSecondary]}
            onPress={() => void toggleRead(selected)}
            activeOpacity={0.85}
          >
            <Check size={16} color={selected.readAt ? '#1D4ED8' : '#FFFFFF'} />
            <Text
              style={[
                styles.detailActionText,
                selected.readAt && { color: '#1D4ED8' },
              ]}
            >
              {selected.readAt
                ? vi
                  ? 'Đánh dấu chưa đọc'
                  : 'Mark as Unread'
                : vi
                ? 'Đánh dấu đã đọc'
                : 'Mark as Read'}
            </Text>
          </TouchableOpacity>
        </ScrollView>
      </Animated.View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Filter Pills + 99+ Count Badge (No Title Row / No Bell Icon) */}
      <View style={styles.filterBar}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterRow}>
          {(
            [
              { id: 'all', label: vi ? 'Tất cả' : 'All' },
              { id: 'unread', label: vi ? 'Chưa đọc' : 'Unread' },
              { id: 'CRITICAL', label: vi ? 'Nguy cấp' : 'Critical' },
              { id: 'WARNING', label: vi ? 'Cảnh báo' : 'Warning' },
            ] as const
          ).map((f) => (
            <TouchableOpacity
              key={f.id}
              onPress={() => setFilter(f.id)}
              style={[styles.filterPill, filter === f.id && styles.filterPillActive]}
            >
              <Text style={[styles.filterText, filter === f.id && styles.filterTextActive]}>
                {f.label}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        {houseId && (
          <View style={styles.countBadge}>
            <Text style={styles.countBadgeText}>{formatBadgeCount(totalElements)}</Text>
          </View>
        )}
      </View>

      {loading && items.length === 0 ? (
        <ActivityIndicator style={{ marginTop: 48 }} color="#2563EB" />
      ) : (
        <FlatList
          data={items}
          keyExtractor={(item) => String(item.id)}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => void fetchPage(0, 'refresh')}
              tintColor="#2563EB"
            />
          }
          onEndReached={loadMore}
          onEndReachedThreshold={0.35}
          ListEmptyComponent={
            <View style={styles.empty}>
              <ShieldAlert size={30} color="#94A3B8" />
              <Text style={styles.emptyText}>
                {!houseId
                  ? vi
                    ? 'Chưa chọn nhà.'
                    : 'No house selected.'
                  : vi
                  ? 'Chưa có cảnh báo nào.'
                  : 'No alerts found.'}
              </Text>
            </View>
          }
          ListFooterComponent={
            items.length > 0 ? (
              <View style={styles.footerLoader}>
                {loadingMore ? (
                  <ActivityIndicator size="small" color="#2563EB" />
                ) : page + 1 < totalPages ? (
                  <TouchableOpacity onPress={loadMore} style={styles.loadMoreBtn}>
                    <Text style={styles.loadMoreText}>
                      {vi ? 'Tải thêm 20 thông báo' : 'Load 20 more alerts'}
                    </Text>
                  </TouchableOpacity>
                ) : (
                  <Text style={styles.endText}>
                    {vi ? `Đã hiển thị ${items.length} thông báo` : `Showing ${items.length} alerts`}
                  </Text>
                )}
              </View>
            ) : undefined
          }
          renderItem={({ item }) => {
            const meta = severityMeta(item.severity);
            const isCriticalUnread = item.severity?.toUpperCase() === 'CRITICAL' && !item.readAt;
            return (
              <TouchableOpacity
                activeOpacity={0.85}
                onPress={() => void openDetail(item)}
                style={[styles.item, !item.readAt && styles.unread]}
              >
                <Animated.View
                  style={[
                    styles.iconBox,
                    { backgroundColor: meta.bg },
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
                    <Text style={[styles.sevTag, { color: meta.fg }]}>{meta.label}</Text>
                  </View>
                  <Text style={styles.message} numberOfLines={2}>
                    {item.message}
                  </Text>
                  <Text style={styles.meta}>
                    {new Date(item.createdAt).toLocaleString(vi ? 'vi-VN' : 'en-GB')} · {item.source}
                  </Text>
                </View>
                {!item.readAt && (
                  <TouchableOpacity
                    onPress={(e) => {
                      e.stopPropagation();
                      void toggleRead(item);
                    }}
                    style={styles.checkBtn}
                  >
                    <Check size={16} color="#2563EB" />
                  </TouchableOpacity>
                )}
              </TouchableOpacity>
            );
          }}
        />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC' },
  filterBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 8,
    gap: 8,
  },
  filterRow: { gap: 8, paddingRight: 4 },
  filterPill: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  filterPillActive: { backgroundColor: '#2563EB', borderColor: '#2563EB' },
  filterText: { fontSize: 12, fontWeight: '700', color: '#475569' },
  filterTextActive: { color: '#FFFFFF' },
  countBadge: {
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  countBadgeText: { fontSize: 11, fontWeight: '900', color: '#1D4ED8' },
  listContent: { padding: 16, paddingTop: 6, paddingBottom: 30 },
  item: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    padding: 13,
    borderRadius: 16,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 10,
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
});
