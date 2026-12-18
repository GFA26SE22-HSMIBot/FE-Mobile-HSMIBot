import { useAppTheme } from '../../theme/ThemeProvider';
import React from 'react';
import {
  ActivityIndicator,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { CheckCircle2, Crown, UserRound, X } from 'lucide-react-native';
import { HouseDetail, MemberView } from '../../services/houseApi';
import { formatMemberStatus } from '../../services/alertDisplay';
import { useAppTranslation } from '../../i18n';
import { MemberListSkeleton } from '../common/Skeleton';

interface HouseMembersModalProps {
  visible: boolean;
  house: HouseDetail | null;
  members: MemberView[];
  loading: boolean;
  canManage: boolean;
  removingMemberId?: number | null;
  leaving?: boolean;
  onClose: () => void;
  onRefresh: () => void;
  onRename: (member: MemberView) => void;
  onRemove: (member: MemberView) => void;
  onLeave: () => void;
  onInvite: () => void;
}

export const HouseMembersModal: React.FC<HouseMembersModalProps> = ({
  visible,
  house,
  members,
  loading,
  canManage,
  removingMemberId = null,
  leaving = false,
  onClose,
  onRefresh,
  onRename,
  onRemove,
  onLeave,
  onInvite,
}) => {
  const { themed, ink } = useAppTheme();
  const styles = themed(lightStyles);
  const { t, isVI } = useAppTranslation('common');
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={styles.card}>
          <View style={styles.header}>
            <View style={{ flex: 1 }}>
              <Text style={styles.title}>{t('houseMembers.title')}</Text>
              <Text style={styles.subtitle}>
                {house?.house.houseName || 'House'} · {t('houseMembers.count', { count: members.length })}
              </Text>
            </View>
            <TouchableOpacity style={styles.close} onPress={onClose}><X size={20} color={ink("#475569")} /></TouchableOpacity>
          </View>

          {loading ? <MemberListSkeleton /> : (
            <ScrollView contentContainerStyle={styles.list} showsVerticalScrollIndicator={false}>
              {members.length === 0 ? <Text style={styles.empty}>{t('houseMembers.empty')}</Text> : members.map((member) => (
                <View key={member.houseMemberId} style={styles.memberRow}>
                  <View style={[styles.avatar, member.role === 'OWNER' ? styles.ownerAvatar : styles.memberAvatar]}>
                    {member.role === 'OWNER' ? <Crown size={18} color={ink("#1D4ED8")} /> : <UserRound size={18} color={ink("#7C3AED")} />}
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.memberName}>{member.displayName}</Text>
                    <Text style={styles.memberMeta}>
                      {member.role === 'OWNER' ? t('houseMembers.owner') : t('houseMembers.member')} · {formatMemberStatus(member.status, isVI)}
                    </Text>
                  </View>
                  {member.status === 'ACTIVE' && <CheckCircle2 size={17} color={ink("#16A34A")} />}
                  {canManage && member.role !== 'OWNER' && (
                    <View style={styles.actions}>
                      <TouchableOpacity
                        disabled={removingMemberId === member.houseMemberId}
                        onPress={() => onRename(member)}
                      >
                        <Text style={styles.actionText}>{t('houseMembers.edit')}</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        disabled={removingMemberId === member.houseMemberId}
                        onPress={() => onRemove(member)}
                      >
                        {removingMemberId === member.houseMemberId ? (
                          <ActivityIndicator size="small" color={ink("#DC2626")} />
                        ) : (
                          <Text style={styles.removeText}>{t('houseMembers.remove')}</Text>
                        )}
                      </TouchableOpacity>
                    </View>
                  )}
                </View>
              ))}
            </ScrollView>
          )}

          <View style={styles.footer}>
            {canManage && <TouchableOpacity style={styles.secondaryButton} onPress={onInvite}><Text style={styles.secondaryText}>{t('houseMembers.invite')}</Text></TouchableOpacity>}
            {!canManage && (
              <TouchableOpacity style={[styles.leaveButton, leaving && { opacity: 0.65 }]} disabled={leaving} onPress={onLeave}>
                {leaving ? <ActivityIndicator size="small" color={ink("#DC2626")} /> : <Text style={styles.leaveText}>{t('houseMembers.leave')}</Text>}
              </TouchableOpacity>
            )}
            <TouchableOpacity style={styles.primaryButton} onPress={onClose}><Text style={styles.primaryText}>{t('houseMembers.close')}</Text></TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
};

const lightStyles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(15,23,42,0.6)', justifyContent: 'flex-end' },
  card: { backgroundColor: '#FFF', borderTopLeftRadius: 28, borderTopRightRadius: 28, maxHeight: '82%', padding: 20 },
  header: { flexDirection: 'row', alignItems: 'center', marginBottom: 14 },
  title: { fontSize: 18, fontWeight: '900', color: '#0F172A' },
  subtitle: { color: '#64748B', fontSize: 12, marginTop: 4 },
  close: { width: 34, height: 34, borderRadius: 17, backgroundColor: '#F1F5F9', alignItems: 'center', justifyContent: 'center' },
  list: { gap: 10, paddingBottom: 8 },
  empty: { color: '#64748B', textAlign: 'center', paddingVertical: 30 },
  memberRow: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, borderRadius: 16, backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#E2E8F0' },
  avatar: { width: 38, height: 38, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  ownerAvatar: { backgroundColor: '#DBEAFE' },
  memberAvatar: { backgroundColor: '#EDE9FE' },
  memberName: { fontSize: 13, fontWeight: '800', color: '#1E293B' },
  memberMeta: { fontSize: 10, color: '#64748B', marginTop: 3 },
  actions: { flexDirection: 'row', gap: 8, marginLeft: 6 },
  actionText: { color: '#2563EB', fontSize: 11, fontWeight: '800' },
  removeText: { color: '#DC2626', fontSize: 11, fontWeight: '800' },
  footer: { flexDirection: 'row', gap: 8, marginTop: 16 },
  secondaryButton: { flex: 1, borderRadius: 13, borderWidth: 1, borderColor: '#CBD5E1', alignItems: 'center', justifyContent: 'center', paddingVertical: 12 },
  secondaryText: { color: '#334155', fontWeight: '800', fontSize: 12 },
  leaveButton: { flex: 1, borderRadius: 13, backgroundColor: '#FEF2F2', alignItems: 'center', justifyContent: 'center', paddingVertical: 12 },
  leaveText: { color: '#DC2626', fontWeight: '800', fontSize: 12 },
  primaryButton: { flex: 1, borderRadius: 13, backgroundColor: '#2563EB', alignItems: 'center', justifyContent: 'center', paddingVertical: 12 },
  primaryText: { color: '#FFF', fontWeight: '800', fontSize: 12 },
});
