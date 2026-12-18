import { useAppTheme } from '../../theme/ThemeProvider';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Check, Clock, Home, Mail, RefreshCw, Send, Trash2, X } from 'lucide-react-native';
import { HouseDetail, HouseInvitationView } from '../../services/houseApi';
import { formatInvitationStatus } from '../../services/alertDisplay';
import { formatDateTime } from '../../utils/dateTime';
import { MemberListSkeleton } from '../common/Skeleton';

interface HouseInvitationsModalProps {
  visible: boolean;
  lang: 'vi' | 'en';
  house: HouseDetail | null;
  canManage: boolean;
  receivedInvitations: HouseInvitationView[];
  sentInvitations: HouseInvitationView[];
  loading: boolean;
  busyId: number | null;
  onClose: () => void;
  onRefresh: () => void;
  onAccept: (invitation: HouseInvitationView) => void;
  onReject: (invitation: HouseInvitationView) => void;
  onResend: (invitation: HouseInvitationView) => void;
  onRevoke: (invitation: HouseInvitationView) => void;
  onInvite: () => void;
}

/** Modal displaying pending house invitations received by the user and sent by the house owner. */
export const HouseInvitationsModal: React.FC<HouseInvitationsModalProps> = ({
  visible,
  lang,
  house,
  canManage,
  receivedInvitations,
  sentInvitations,
  loading,
  busyId,
  onClose,
  onRefresh,
  onAccept,
  onReject,
  onResend,
  onRevoke,
  onInvite,
}) => {
  const { themed, ink, surface } = useAppTheme();
  const styles = themed(lightStyles);
  const vi = lang === 'vi';
  const showSentTab = Boolean(canManage && house);
  const [activeSection, setActiveSection] = useState<'received' | 'sent'>('received');

  useEffect(() => {
    if (!showSentTab && activeSection === 'sent') {
      setActiveSection('received');
    }
  }, [showSentTab, activeSection]);

  const isBusy = busyId !== null;
  const activeList = activeSection === 'received' ? receivedInvitations : sentInvitations;

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={styles.card}>
          <View style={styles.header}>
            <View style={{ flex: 1 }}>
              <Text style={styles.title}>{vi ? 'Lời mời vào nhà' : 'House Invitations'}</Text>
              <Text style={styles.subtitle}>
                {house
                  ? `${house.house.houseName} · ${
                      vi
                        ? `${receivedInvitations.length} nhận · ${sentInvitations.length} đã gửi`
                        : `${receivedInvitations.length} received · ${sentInvitations.length} sent`
                    }`
                  : vi
                  ? `${receivedInvitations.length} lời mời đang chờ xác nhận`
                  : `${receivedInvitations.length} pending invitation(s)`}
              </Text>
            </View>
            <TouchableOpacity style={styles.close} onPress={onClose}>
              <X size={20} color={ink("#475569")} />
            </TouchableOpacity>
          </View>

          {showSentTab && (
            <View style={styles.tabRow}>
              <TouchableOpacity
                style={[styles.tabPill, activeSection === 'received' && styles.tabPillActive]}
                onPress={() => setActiveSection('received')}
              >
                <Text
                  style={[
                    styles.tabPillText,
                    activeSection === 'received' && styles.tabPillTextActive,
                  ]}
                >
                  {vi
                    ? `Lời mời nhận được (${receivedInvitations.length})`
                    : `Received (${receivedInvitations.length})`}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.tabPill, activeSection === 'sent' && styles.tabPillActive]}
                onPress={() => setActiveSection('sent')}
              >
                <Text
                  style={[styles.tabPillText, activeSection === 'sent' && styles.tabPillTextActive]}
                >
                  {vi
                    ? `Lời mời đã gửi (${sentInvitations.length})`
                    : `Sent (${sentInvitations.length})`}
                </Text>
              </TouchableOpacity>
            </View>
          )}

          {loading ? (
            <MemberListSkeleton />
          ) : (
            <ScrollView contentContainerStyle={styles.list} showsVerticalScrollIndicator={false}>
              {activeList.length === 0 ? (
                <View style={styles.emptyBox}>
                  <Mail size={28} color={ink("#94A3B8")} />
                  <Text style={styles.empty}>
                    {activeSection === 'received'
                      ? vi
                        ? 'Không có lời mời nào đang chờ xác nhận.'
                        : 'No pending invitations.'
                      : vi
                      ? 'Chưa có lời mời nào đang chờ phản hồi.'
                      : 'No pending sent invitations.'}
                  </Text>
                </View>
              ) : activeSection === 'received' ? (
                receivedInvitations.map((inv) => {
                  const rowBusy = busyId === inv.invitationId;
                  return (
                    <View key={inv.invitationId} style={styles.invCard}>
                      <View style={styles.invTopRow}>
                        <View style={[styles.avatar, { backgroundColor: surface('#EFF6FF') }]}>
                          <Home size={18} color={ink("#2563EB")} />
                        </View>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.invTitle}>{inv.houseName}</Text>
                          <Text style={styles.invEmail}>{inv.invitedEmail}</Text>
                          <View style={styles.metaRow}>
                            <Clock size={11} color={ink("#64748B")} />
                            <Text style={styles.invMeta}>
                              {vi ? 'Hết hạn: ' : 'Expires: '}
                              {formatDateTime(inv.expiresAt, vi)}
                            </Text>
                          </View>
                        </View>
                      </View>
                      <View style={styles.actionRow}>
                        <TouchableOpacity
                          style={[styles.acceptBtn, isBusy && styles.btnDisabled]}
                          onPress={() => onAccept(inv)}
                          disabled={isBusy}
                        >
                          {rowBusy ? (
                            <ActivityIndicator size="small" color="#FFFFFF" />
                          ) : (
                            <>
                              <Check size={14} color="#FFFFFF" />
                              <Text style={styles.acceptBtnText}>
                                {vi ? 'Chấp nhận' : 'Accept'}
                              </Text>
                            </>
                          )}
                        </TouchableOpacity>
                        <TouchableOpacity
                          style={[styles.dangerBtn, isBusy && styles.btnDisabled]}
                          onPress={() => onReject(inv)}
                          disabled={isBusy}
                        >
                          {rowBusy ? (
                            <ActivityIndicator size="small" color={ink("#DC2626")} />
                          ) : (
                            <>
                              <X size={14} color={ink("#DC2626")} />
                              <Text style={styles.dangerBtnText}>{vi ? 'Từ chối' : 'Decline'}</Text>
                            </>
                          )}
                        </TouchableOpacity>
                      </View>
                    </View>
                  );
                })
              ) : (
                sentInvitations.map((inv) => {
                  const rowBusy = busyId === inv.invitationId;
                  return (
                    <View key={inv.invitationId} style={styles.invCard}>
                      <View style={styles.invTopRow}>
                        <View style={[styles.avatar, { backgroundColor: surface('#F3E8FF') }]}>
                          <Mail size={18} color={ink("#7C3AED")} />
                        </View>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.invTitle}>{inv.invitedEmail}</Text>
                          <Text style={styles.invEmail}>
                            {formatInvitationStatus(inv.status, inv.emailDeliveryStatus, vi)}
                          </Text>
                          <View style={styles.metaRow}>
                            <Clock size={11} color={ink("#64748B")} />
                            <Text style={styles.invMeta}>
                              {vi ? 'Hết hạn: ' : 'Expires: '}
                              {formatDateTime(inv.expiresAt, vi)}
                            </Text>
                          </View>
                        </View>
                      </View>
                      <View style={styles.actionRow}>
                        <TouchableOpacity
                          style={[styles.resendBtn, isBusy && styles.btnDisabled]}
                          onPress={() => onResend(inv)}
                          disabled={isBusy}
                        >
                          {rowBusy ? (
                            <ActivityIndicator size="small" color={ink("#2563EB")} />
                          ) : (
                            <>
                              <Send size={13} color={ink("#2563EB")} />
                              <Text style={styles.resendBtnText}>{vi ? 'Gửi lại' : 'Resend'}</Text>
                            </>
                          )}
                        </TouchableOpacity>
                        <TouchableOpacity
                          style={[styles.dangerBtn, isBusy && styles.btnDisabled]}
                          onPress={() => onRevoke(inv)}
                          disabled={isBusy}
                        >
                          {rowBusy ? (
                            <ActivityIndicator size="small" color={ink("#DC2626")} />
                          ) : (
                            <>
                              <Trash2 size={13} color={ink("#DC2626")} />
                              <Text style={styles.dangerBtnText}>{vi ? 'Thu hồi' : 'Revoke'}</Text>
                            </>
                          )}
                        </TouchableOpacity>
                      </View>
                    </View>
                  );
                })
              )}
            </ScrollView>
          )}

          <View style={styles.footer}>
            <TouchableOpacity style={[styles.secondaryButton, loading && styles.btnDisabled]} onPress={onRefresh} disabled={loading}>
              {loading ? (
                <ActivityIndicator size="small" color={ink("#334155")} />
              ) : (
                <RefreshCw size={14} color={ink("#334155")} />
              )}
              <Text style={styles.secondaryText}>{vi ? 'Làm mới' : 'Refresh'}</Text>
            </TouchableOpacity>
            {showSentTab && (
              <TouchableOpacity style={styles.secondaryButton} onPress={onInvite}>
                <Mail size={14} color={ink("#2563EB")} />
                <Text style={[styles.secondaryText, { color: ink('#2563EB') }]}>
                  {vi ? 'Mời mới' : 'Invite'}
                </Text>
              </TouchableOpacity>
            )}
            <TouchableOpacity style={styles.primaryButton} onPress={onClose}>
              <Text style={styles.primaryText}>{vi ? 'Đóng' : 'Close'}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
};

const lightStyles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(15,23,42,0.6)', justifyContent: 'flex-end' },
  card: {
    backgroundColor: '#FFF',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    maxHeight: '84%',
    padding: 20,
  },
  header: { flexDirection: 'row', alignItems: 'center', marginBottom: 14 },
  title: { fontSize: 18, fontWeight: '900', color: '#0F172A' },
  subtitle: { color: '#64748B', fontSize: 12, marginTop: 4 },
  close: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabRow: {
    flexDirection: 'row',
    gap: 8,
    backgroundColor: '#F1F5F9',
    borderRadius: 14,
    padding: 4,
    marginBottom: 12,
  },
  tabPill: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabPillActive: {
    backgroundColor: '#FFFFFF',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 3,
    elevation: 1,
  },
  tabPillText: { fontSize: 12, fontWeight: '700', color: '#64748B' },
  tabPillTextActive: { color: '#1E293B', fontWeight: '800' },
  list: { gap: 10, paddingBottom: 8 },
  emptyBox: { alignItems: 'center', paddingVertical: 32, gap: 10 },
  empty: { color: '#64748B', fontSize: 13, textAlign: 'center' },
  invCard: {
    padding: 12,
    borderRadius: 16,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 10,
  },
  invTopRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  avatar: {
    width: 38,
    height: 38,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  invTitle: { fontSize: 14, fontWeight: '800', color: '#0F172A' },
  invEmail: { fontSize: 12, color: '#475569', marginTop: 2 },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 4 },
  invMeta: { fontSize: 11, color: '#64748B' },
  actionRow: { flexDirection: 'row', gap: 8 },
  acceptBtn: {
    flex: 1,
    flexDirection: 'row',
    gap: 6,
    borderRadius: 11,
    backgroundColor: '#2563EB',
    paddingVertical: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  acceptBtnText: { color: '#FFFFFF', fontSize: 12, fontWeight: '800' },
  resendBtn: {
    flex: 1,
    flexDirection: 'row',
    gap: 6,
    borderRadius: 11,
    backgroundColor: '#EFF6FF',
    paddingVertical: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  resendBtnText: { color: '#2563EB', fontSize: 12, fontWeight: '800' },
  dangerBtn: {
    flex: 1,
    flexDirection: 'row',
    gap: 6,
    borderRadius: 11,
    backgroundColor: '#FEF2F2',
    paddingVertical: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dangerBtnText: { color: '#DC2626', fontSize: 12, fontWeight: '800' },
  btnDisabled: { opacity: 0.6 },
  footer: { flexDirection: 'row', gap: 8, marginTop: 16 },
  secondaryButton: {
    flex: 1,
    flexDirection: 'row',
    gap: 6,
    borderRadius: 13,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
  },
  secondaryText: { color: '#334155', fontWeight: '800', fontSize: 12 },
  primaryButton: {
    flex: 1,
    borderRadius: 13,
    backgroundColor: '#2563EB',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
  },
  primaryText: { color: '#FFF', fontWeight: '800', fontSize: 12 },
});
