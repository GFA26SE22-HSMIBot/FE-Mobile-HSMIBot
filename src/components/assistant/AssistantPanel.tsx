import React, { useState } from 'react';
import { ActivityIndicator, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import {
  BatteryCharging,
  Bot,
  Check,
  ChevronRight,
  MapPin,
  RefreshCw,
  Route,
  ShieldCheck,
  X,
} from 'lucide-react-native';
import { useAppTheme } from '../../theme/ThemeProvider';
import { colors } from '../../theme/tokens';
import type { RobotStatus } from '../../services/runtimeClient';
import { formatDateTime } from '../../utils/dateTime';
import { formatMissionStatusForUser } from './assistantCommandHelpers';
import { actionName, type Place } from './assistantGuide';
import type { Guide } from './useAssistantGuide';

const actions = [
  ['patrol', ShieldCheck, 'Tuần tra khu vực', 'Patrol an area'],
  ['go', MapPin, 'Đi đến một vị trí', 'Go to a place'],
  ['dock', BatteryCharging, 'Về trạm sạc', 'Return to dock'],
] as const;
type Props = { g: Guide; status?: RobotStatus };

function Picker({ g }: { g: Guide }) {
  const { themed, ink } = useAppTheme();
  const s = themed(styles);
  const { vi, picker, locked } = g;
  const [multi, setMulti] = useState(false);
  const [selected, setSelected] = useState<Place[]>([]);
  const [expanded, setExpanded] = useState(false);
  if (!picker) return null;
  const items = expanded ? picker.all : picker.items.slice(0, 6);
  const patrol = picker.action === 'patrol';
  const toggle = (p: Place) => {
    if (!multi) {
      g.choose([p]);
      return;
    }
    setSelected((prev) =>
      prev.some((item) => item.id === p.id) ? prev.filter((item) => item.id !== p.id) : [...prev, p],
    );
  };
  const groups = [...new Set(items.map((p) => p.group || ''))];
  return (
    <View style={s.card}>
      <View style={s.row}>
        <Text style={[s.heading, s.grow]}>
          {patrol ? (vi ? 'Khu vực tuần tra' : 'Patrol areas') : vi ? 'Điểm đến' : 'Destinations'}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={vi ? 'Đóng danh sách' : 'Close list'}
          hitSlop={10}
          disabled={locked}
          onPress={g.clearPicker}
        >
          <X size={18} color={ink(colors.textMuted)} />
        </Pressable>
      </View>
      {groups.map((group) => (
        <View key={group} style={s.stack}>
          {!!group && <Text style={s.hint}>{group}</Text>}
          <View style={s.grid}>
            {items
              .filter((p) => (p.group || '') === group)
              .map((p) => {
                const index = selected.findIndex((x) => x.id === p.id);
                const disabled = locked || (multi && index < 0 && selected.length >= 12);
                return (
                  <Pressable
                    key={p.id}
                    accessibilityRole="button"
                    disabled={disabled}
                    accessibilityState={{ selected: index >= 0, disabled }}
                    style={({ pressed }) => [
                      s.chip,
                      index >= 0 && s.chosen,
                      pressed && s.pressed,
                      disabled && s.muted,
                    ]}
                    onPress={() => toggle(p)}
                  >
                    {index >= 0 ? (
                      <Text style={s.link}>{index + 1}</Text>
                    ) : (
                      <MapPin size={15} color={ink(colors.primary)} />
                    )}
                    <Text style={[s.grow, s.body]}>{p.name}</Text>
                  </Pressable>
                );
              })}
          </View>
        </View>
      ))}
      <View style={s.links}>
        {(picker.items.length > 6 || picker.items.length !== picker.all.length) && (
          <Pressable disabled={locked} onPress={() => setExpanded(!expanded)} style={s.small}>
            <Text style={s.link}>
              {expanded
                ? vi
                  ? 'Thu gọn'
                  : 'Show less'
                : (vi ? 'Xem tất cả' : 'Show all') + ' (' + picker.all.length + ')'}
            </Text>
          </Pressable>
        )}
        {!['dock','wait'].includes(picker.action) && picker.all.length > 1 && (
          <Pressable
            disabled={locked}
            style={s.small}
            onPress={() => {
              setMulti(!multi);
              setSelected([]);
            }}
          >
            <Text style={s.link}>
              {multi
                ? vi
                  ? 'Chọn một khu vực'
                  : 'Single area'
                : vi
                  ? 'Chọn nhiều khu vực'
                  : 'Select multiple'}
            </Text>
          </Pressable>
        )}
        {patrol && !multi && items.length === 2 && (
          <Pressable disabled={locked} style={s.small} onPress={() => g.choose(items)}>
            <Text style={s.link}>{vi ? 'Chọn cả hai' : 'Choose both'}</Text>
          </Pressable>
        )}
      </View>
      {multi && (
        <>
          <Text style={s.hint}>
            {vi ? 'Chọn tối đa 12 địa điểm theo thứ tự bạn muốn.' : 'Choose up to 12 places in visit order.'}
          </Text>
          <Pressable
            disabled={locked || !selected.length}
            style={[s.primary, !selected.length && s.muted]}
            onPress={() => g.choose(selected)}
          >
            <Text style={s.white}>
              {vi ? 'Tiếp tục' : 'Continue'} ({selected.length})
            </Text>
          </Pressable>
        </>
      )}
    </View>
  );
}

export function AssistantPanel({ g, status }: Props) {
  const { themed, ink } = useAppTheme();
  const s = themed(styles);
  const { vi, robot, locked, connected, active, finished } = g;
  const t = (a: string, b: string) => (vi ? a : b);
  const mission = active ?? (g.activity?.busy ? null : finished);
  const current = status?.online ? status.currentZone?.zoneName : null;
  return (
    <View style={s.stack}>
      {g.robots.length > 1 && (
        <View style={s.grid}>
          {g.robots.map((r) => (
            <Pressable
              key={r.robotId}
              disabled={locked}
              style={[s.chip, robot?.robotId === r.robotId && s.chosen]}
              onPress={() => g.select(r.robotId)}
            >
              <Bot size={16} color={ink(colors.primary)} />
              <Text style={s.body}>{r.robotName}</Text>
            </Pressable>
          ))}
        </View>
      )}
      {(!robot || !connected || g.loadError) && (
        <View style={[s.card, s.row]}>
          <Text style={[s.hint, s.grow]}>
            {g.loadError
              ? t('Chưa kiểm tra được trạng thái robot.', 'Unable to check the robot.')
              : !robot
                ? g.robots.length > 1
                  ? t('Chọn robot để bắt đầu.', 'Select a robot to begin.')
                  : t('Chưa tìm thấy robot trong nhà.', 'No robot found in this home.')
                : t(
                    'Robot đang ngoại tuyến. Hãy kiểm tra nguồn điện và kết nối mạng.',
                    'The robot is offline. Check its power and network.',
                  )}
          </Text>
          <Pressable
            disabled={locked}
            accessibilityRole="button"
            accessibilityLabel={t('Kiểm tra kết nối', 'Check connection')}
            hitSlop={10}
            onPress={g.refresh}
          >
            <RefreshCw size={19} color={ink(colors.primary)} />
          </Pressable>
        </View>
      )}
      {mission && (
        <View style={s.card}>
          <View style={s.row}>
            <View style={s.icon}>
              <Route size={20} color={ink(colors.primary)} />
            </View>
            <View style={s.grow}>
              <Text style={s.link}>{formatMissionStatusForUser(mission.status, vi)}</Text>
              <Text style={s.heading}>{mission.name}</Text>
            </View>
          </View>
          {!!current && !!active && (
            <Text style={s.hint}>
              {t('Robot đang ở ', 'Robot location · ')}
              {current}
            </Text>
          )}
          {!!mission.startedAt && (
            <Text style={s.hint}>
              {t('Bắt đầu lúc ', 'Started ')}
              {formatDateTime(mission.startedAt, vi)}
            </Text>
          )}
          {!!mission.requestedByName && (
            <Text style={s.hint}>
              {t('Người tạo · ', 'Requested by · ')}
              {mission.requestedByName}
            </Text>
          )}
          <Pressable disabled={locked} style={s.secondary} onPress={() => g.open({ kind: 'detail', mission })}>
            <Text style={s.link}>{t('Xem chi tiết nhiệm vụ', 'View mission details')}</Text>
          </Pressable>
          {active && g.canCancel && connected && !g.picker && (
            <>
              {g.offered === active.id && (
                <Pressable disabled={locked} style={s.primary} onPress={g.keep}>
                  <Text style={s.white}>{t('Tiếp tục nhiệm vụ hiện tại', 'Keep current mission')}</Text>
                </Pressable>
              )}
              <Pressable
                disabled={locked}
                style={s.small}
                onPress={() => g.open({ kind: 'stop', mission: active })}
              >
                <Text style={s.warning}>
                  {t('Hủy nhiệm vụ để ra lệnh mới', 'Cancel to give a new command')}
                </Text>
              </Pressable>
            </>
          )}
          {active && !g.canCancel && (
            <Text style={s.hint}>
              {t(
                'Bạn có thể gửi yêu cầu mới khi nhiệm vụ kết thúc.',
                'You can send a new request when this mission ends.',
              )}
            </Text>
          )}
        </View>
      )}
      {g.activity?.busy && !active && (
        <Text style={s.hint}>
          {t(
            'Robot đang bận. Hãy thử lại khi nhiệm vụ kết thúc.',
            'Robot busy. Try again when the current mission ends.',
          )}
        </Text>
      )}
      {!!g.info && !g.review && <Text style={s.hint}>{g.info}</Text>}
      {g.busy && !g.review && <ActivityIndicator color={ink(colors.primary)} />}
      {g.picker ? (
        <Picker g={g} />
      ) : (
        robot &&
        !g.activity?.busy &&
        !g.busy &&
        actions.map(([id, Icon, label, en]) => (
          <Pressable
            key={id}
            accessibilityRole="button"
            disabled={locked}
            style={({ pressed }) => [s.action, pressed && s.pressed]}
            onPress={() => g.ask(vi ? label : en, 'TEXT', id)}
          >
            <View style={s.icon}>
              <Icon size={20} color={ink(colors.primary)} />
            </View>
            <Text style={[s.body, s.grow]}>{vi ? label : en}</Text>
            <ChevronRight size={18} color={ink(colors.textMuted)} />
          </Pressable>
        ))
      )}
    </View>
  );
}

export function AssistantReview({ g, status }: Props) {
  const { themed, ink } = useAppTheme();
  const s = themed(styles);
  const { vi, review, robot, connected, busy } = g;
  if (!review) return null;
  const t = (a: string, b: string) => (vi ? a : b);
  const plan = review.kind === 'start' ? review.plan : null;
  const prior = review.kind === 'start' ? review.plan.replace : review.mission;
  const details = review.kind === 'detail';
  const mission = prior?.id === g.active?.id ? g.active : prior?.id === g.finished?.id ? g.finished : prior;
  const switching = !!plan && !!prior;
  const title = details
    ? t('Chi tiết nhiệm vụ', 'Mission details')
    : switching
      ? t('Chuyển nhiệm vụ?', 'Switch missions?')
      : !plan
        ? t('Hủy nhiệm vụ hiện tại?', 'Cancel current mission?')
        : plan.action === 'patrol'
          ? t('Xác nhận tuần tra', 'Confirm patrol')
          : plan.action === 'dock'
            ? t('Về trạm sạc?', 'Return to dock?')
            : t('Xác nhận điểm đến', 'Confirm destination');
  const button = switching
    ? t('Hủy nhiệm vụ cũ và bắt đầu', 'Cancel and start new mission')
    : !plan
      ? t('Xác nhận hủy', 'Cancel mission')
      : plan.action === 'patrol'
        ? t('Xác nhận tuần tra', 'Start patrol')
        : plan.action === 'dock'
          ? t('Xác nhận về trạm sạc', 'Return to dock')
          : t('Xác nhận di chuyển', 'Confirm destination');
  const disabled = busy || !connected || !!g.error;
  return (
    <Modal visible transparent animationType="slide" onRequestClose={g.close}>
      <View style={s.backdrop}>
        <Pressable disabled={busy} onPress={g.close} style={StyleSheet.absoluteFill} />
        <View style={s.sheet}>
          <View style={s.handle} />
          <View style={s.row}>
            <Text style={[s.title, s.grow]}>{title}</Text>
            <Pressable disabled={busy} onPress={g.close} accessibilityLabel={t('Đóng', 'Close')} hitSlop={12}>
              <X size={21} color={ink(colors.textMuted)} />
            </Pressable>
          </View>
          <ScrollView contentContainerStyle={s.stack} style={{ flexShrink: 1 }}>
            {mission && (
              <View style={s.card}>
                <Text style={s.link}>{formatMissionStatusForUser(mission.status, vi)}</Text>
                <Text style={s.heading}>{mission.name}</Text>
                {details && (
                  <>
                    {!!mission.requestedByName && (
                      <Text style={s.hint}>
                        {t('Người tạo · ', 'Requested by · ')}
                        {mission.requestedByName}
                      </Text>
                    )}
                    {!!mission.createdAt && (
                      <Text style={s.hint}>
                        {t('Đã tạo · ', 'Created · ')}
                        {formatDateTime(mission.createdAt, vi)}
                      </Text>
                    )}
                    {!!mission.startedAt && (
                      <Text style={s.hint}>
                        {t('Bắt đầu · ', 'Started · ')}
                        {formatDateTime(mission.startedAt, vi)}
                      </Text>
                    )}
                    {!!mission.completedAt && (
                      <Text style={s.hint}>
                        {t('Kết thúc · ', 'Ended · ')}
                        {formatDateTime(mission.completedAt, vi)}
                      </Text>
                    )}
                  </>
                )}
              </View>
            )}
            {!details && (
              <Text style={s.hint}>
                {switching
                  ? t(
                      'Robot sẽ dừng nhiệm vụ hiện tại trước khi bắt đầu yêu cầu mới.',
                      'The robot will stop the current mission before starting the new request.',
                    )
                  : plan
                    ? t('Bạn muốn robot thực hiện ngay bây giờ?', 'Start now?')
                    : t(
                        'Robot sẽ dừng nhiệm vụ này và chờ yêu cầu mới của bạn.',
                        'The robot will stop and wait for your next request.',
                      )}
              </Text>
            )}
            {plan && (
              <View style={s.card}>
                <Text style={s.link}>{actionName(plan.action, vi)}</Text>
                {plan.places.map((p, i) => (
                  <View key={p.id} style={s.row}>
                    <MapPin size={18} color={ink(colors.primary)} />
                    <Text style={[s.heading, s.grow]}>
                      {plan.places.length > 1 ? i + 1 + '. ' : ''}
                      {p.group ? p.group + ' · ' : ''}
                      {p.name}
                    </Text>
                  </View>
                ))}
              </View>
            )}
            <View style={s.row}>
              <Bot size={20} color={ink(colors.textMuted)} />
              <Text style={[s.body, s.grow]}>{robot?.robotName}</Text>
              {connected && status?.batteryLevel != null && (
                <Text style={s.body}>
                  {t('Pin ', 'Battery ')}
                  {Math.round(status.batteryLevel)}%
                </Text>
              )}
            </View>
            <Text style={s.hint}>
              {connected
                ? g.activity?.busy
                  ? t('Đang có nhiệm vụ', 'On a mission')
                  : t('Trực tuyến', 'Online')
                : t('Robot đang ngoại tuyến. Hãy kiểm tra kết nối.', 'Robot offline. Check the connection.')}
            </Text>
            {!!g.error && <Text style={s.warning}>{g.error}</Text>}
          </ScrollView>
          {!details && (
            <Pressable
              accessibilityRole="button"
              disabled={disabled}
              onPress={g.confirm}
              style={[s.primary, !!prior && s.amber, disabled && s.muted]}
            >
              {busy ? <ActivityIndicator color="#fff" /> : <Check color="#fff" size={18} />}
              <Text style={s.white}>{busy ? g.info || t('Đang kiểm tra…', 'Checking…') : button}</Text>
            </Pressable>
          )}
          <Pressable disabled={busy} onPress={g.close} style={s.small}>
            <Text style={s.link}>
              {details || g.error
                ? t('Đóng', 'Close')
                : mission
                  ? t('Giữ nhiệm vụ hiện tại', 'Keep current mission')
                  : t('Chọn lại', 'Choose again')}
            </Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  stack: { gap: 10 },
  grow: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  links: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-around',
    gap: 6,
  },
  card: {
    padding: 14,
    gap: 10,
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: 18,
  },
  action: {
    flexDirection: 'row',
    gap: 12,
    alignItems: 'center',
    padding: 13,
    backgroundColor: colors.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
  },
  icon: {
    height: 38,
    width: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primarySoft,
  },
  body: { fontSize: 14, fontWeight: '600', color: colors.text, lineHeight: 20 },
  hint: { fontSize: 14, lineHeight: 21, color: colors.textMuted },
  heading: { fontSize: 16, lineHeight: 22, fontWeight: '700', color: colors.text },
  title: { fontSize: 20, fontWeight: '800', color: colors.text },
  link: { color: colors.primaryDark, fontWeight: '700', fontSize: 13, lineHeight: 19 },
  warning: { color: colors.warningDark, fontSize: 14, lineHeight: 20, fontWeight: '700' },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    flexGrow: 1,
    flexBasis: '46%',
    gap: 6,
    padding: 10,
    minHeight: 46,
    backgroundColor: colors.surfaceSoft,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
  },
  chosen: { backgroundColor: colors.primarySoft, borderColor: colors.primary },
  primary: {
    flexDirection: 'row',
    gap: 8,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 48,
    borderRadius: 14,
    padding: 12,
  },
  secondary: { alignItems: 'center', backgroundColor: colors.primarySoft, padding: 12, borderRadius: 12 },
  white: { fontSize: 15, color: '#FFFFFF', fontWeight: '700', textAlign: 'center', flexShrink: 1 },
  amber: { backgroundColor: '#B45309' },
  small: { alignItems: 'center', paddingVertical: 9 },
  pressed: { opacity: 0.7 },
  muted: { opacity: 0.5 },
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(8,15,32,0.48)' },
  sheet: {
    maxHeight: '90%',
    backgroundColor: colors.surface,
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 30,
    gap: 15,
  },
  handle: { width: 38, height: 4, alignSelf: 'center', borderRadius: 3, backgroundColor: colors.borderStrong },
});
