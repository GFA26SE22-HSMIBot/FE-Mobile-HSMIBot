import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, RefreshControl, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Bell, Check, CircleAlert, Info, ShieldAlert } from 'lucide-react-native';
import { AlertItem, alertApi } from '../../services/alertApi';

interface AlertsPanelProps { houseId?: number; }

export const AlertsPanel: React.FC<AlertsPanelProps> = ({ houseId }) => {
  const [items, setItems] = useState<AlertItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const load = useCallback(async (pull = false) => {
    pull ? setRefreshing(true) : setLoading(true);
    try { setItems((await alertApi.listAlerts({ houseId, page: 0, size: 30, sort: 'createdAt,desc' })).content); }
    catch { setItems([]); }
    finally { setLoading(false); setRefreshing(false); }
  }, [houseId]);
  useEffect(() => { load(); }, [load]);

  const icon = (severity: string) => severity.toUpperCase() === 'CRITICAL' ? <ShieldAlert size={18} color="#DC2626" /> : severity.toUpperCase() === 'WARNING' ? <CircleAlert size={18} color="#D97706" /> : <Info size={18} color="#2563EB" />;
  return <ScrollView style={styles.container} contentContainerStyle={styles.content} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => load(true)} />}>
    <View style={styles.titleRow}><View><Text style={styles.title}>Nhật ký cảnh báo</Text><Text style={styles.subtitle}>{houseId ? 'Dữ liệu thật từ Backend' : 'Chưa chọn nhà'}</Text></View><Bell size={22} color="#2563EB" /></View>
    {loading ? <ActivityIndicator style={{ marginTop: 40 }} color="#2563EB" /> : items.length === 0 ? <View style={styles.empty}><Bell size={30} color="#94A3B8" /><Text style={styles.emptyText}>Chưa có cảnh báo nào.</Text></View> : items.map((item) => <View key={item.id} style={[styles.item, !item.readAt && styles.unread]}><View style={styles.iconBox}>{icon(item.severity)}</View><View style={{ flex: 1 }}><Text style={styles.itemTitle}>{item.title}</Text><Text style={styles.message}>{item.message}</Text><Text style={styles.meta}>{new Date(item.createdAt).toLocaleString('vi-VN')} · {item.source}</Text></View>{!item.readAt && <TouchableOpacity onPress={async () => { await alertApi.markAlertRead(item.id); setItems((old) => old.map((x) => x.id === item.id ? { ...x, readAt: new Date().toISOString() } : x)); }}><Check size={18} color="#2563EB" /></TouchableOpacity>}</View>)}
  </ScrollView>;
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC' }, content: { padding: 16, paddingBottom: 30 },
  titleRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }, title: { fontSize: 20, fontWeight: '900', color: '#0F172A' }, subtitle: { fontSize: 11, color: '#64748B', marginTop: 3 },
  item: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, padding: 13, borderRadius: 16, backgroundColor: '#FFF', borderWidth: 1, borderColor: '#E2E8F0', marginBottom: 10 }, unread: { borderColor: '#93C5FD', backgroundColor: '#EFF6FF' }, iconBox: { width: 34, height: 34, borderRadius: 12, backgroundColor: '#F1F5F9', alignItems: 'center', justifyContent: 'center' }, itemTitle: { fontSize: 13, fontWeight: '900', color: '#1E293B' }, message: { fontSize: 11, color: '#475569', lineHeight: 16, marginTop: 4 }, meta: { fontSize: 9, color: '#94A3B8', marginTop: 7 }, empty: { alignItems: 'center', paddingVertical: 70 }, emptyText: { color: '#64748B', marginTop: 10, fontWeight: '700' },
});
