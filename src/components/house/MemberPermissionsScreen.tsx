import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator, Alert, BackHandler, Pressable, ScrollView, StyleSheet,
  Switch, Text, TextInput, View,
} from 'react-native';
import {
  ArrowLeft, CalendarClock, Camera, Check, ChevronRight, CircleAlert, Gamepad2, History,
  Image as Photo, MessageSquareText, RefreshCw, Route, Search, ShieldCheck, Users,
} from 'lucide-react-native';
import { houseApi, type HouseDetail, type MemberPermissionView } from '../../services/houseApi';
import {
  canManagePermissions, countFlags, defaultFlags, defaultUpdate, memberFlags, memberUpdate,
  preset, sameFlags, type Flags, type HouseDefaults, type PermissionKey,
} from '../../services/memberPermissions';
import { RuntimeApiError } from '../../services/runtimeClient';
import { useAppTheme } from '../../theme/ThemeProvider';
import { colors } from '../../theme/tokens';
import { toast } from '../common/ToastHost';

type Props = { house: HouseDetail; vi: boolean; onBack: () => void };
type Directory = { defaults: HouseDefaults | null; members: MemberPermissionView[] };
type Editor = { member: MemberPermissionView | null; original: Flags; draft: Flags };
type Item = [PermissionKey, typeof Camera, string, string, string, string];
const groups: { title: string; en: string; items: Item[] }[] = [
  { title: 'Theo dõi', en: 'Monitoring', items: [
    ['liveViewEnabled', Camera, 'Camera trực tiếp', 'Live camera', 'Xem hình ảnh trực tiếp từ robot.', 'Watch the live camera feed.'],
    ['historyEnabled', History, 'Cảnh báo và nhật ký', 'Alerts and history', 'Nhận cảnh báo, xem sự cố và lịch sử tuần tra.', 'Receive alerts and view incidents and patrol history.'],
    ['mediaEnabled', Photo, 'Ảnh đã lưu', 'Saved photos', 'Xem và tải ảnh sự cố, ảnh tuần tra.', 'View and download incident and patrol photos.'],
  ] },
  { title: 'Điều khiển robot', en: 'Robot control', items: [
    ['teleopEnabled', Gamepad2, 'Lái robot', 'Manual driving', 'Điều khiển hướng đi và dừng robot.', 'Steer and stop the robot.'],
    ['missionRunEnabled', Route, 'Thực hiện nhiệm vụ', 'Run missions', 'Tạo, chạy và hủy nhiệm vụ của mình. Trên web, thành viên cũng có thể chọn điểm đến cho robot trên bản đồ.', 'Create, start and cancel your own missions. On the web, you can also choose a destination for the robot on the map.'],
    ['robotCommandEnabled', MessageSquareText, 'Trợ lý Robot', 'Robot Assistant', 'Ra lệnh bằng giọng nói hoặc tin nhắn.', 'Give instructions by voice or text.'],
  ] },
  { title: 'Quản lý', en: 'Management', items: [
    ['workflowManageEnabled', CalendarClock, 'Quy trình và lịch tuần tra', 'Workflows and schedules', 'Tạo, sửa quy trình và đặt lịch trên web.', 'Create and edit workflows and schedules on the web.'],
  ] },
];
const choices = [
  ['view', 'Chỉ xem', 'View only'], ['control', 'Xem và điều khiển', 'View and control'],
  ['all', 'Bật tất cả', 'Enable all'], ['none', 'Tắt tất cả', 'Disable all'],
] as const;

export function MemberPermissionsScreen({house, vi, onBack}: Props) {
  const {themed, ink, surface, edge} = useAppTheme();
  const s = themed(styles);
  const houseId = house.house.houseId;
  const owner = canManagePermissions(house);
  const [directory, setDirectory] = useState<Directory | null>(null);
  const [editor, setEditor] = useState<Editor | null>(null);
  const [search, setSearch] = useState('');
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState<'denied' | 'network' | null>(null);
  const request = useRef<AbortController | null>(null);
  const writing = useRef(false);
  const dirty = !!editor && !sameFlags(editor.original, editor.draft);

  const load = useCallback(async () => {
    if (!owner || writing.current) return;
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    const { signal } = controller;
    setProblem(null);
    setDirectory(null);
    setEditor(null);
    try {
      const [defaults, rows] = await Promise.all([
        houseApi.getHouseDefaults(houseId, signal), houseApi.listMemberPermissions(houseId, signal),
      ]);
      if (signal.aborted) return;
      // A server still returning three flags must not appear to accept a seven-flag update.
      const supportsDefaults = defaults && typeof defaults.memberTeleopEnabled === 'boolean';
      if (supportsDefaults) defaultFlags(defaults);
      const members = rows.filter(row => row.role === 'MEMBER');
      members.forEach(row => memberUpdate(row, row));
      setDirectory({ defaults: supportsDefaults ? defaults : null, members });
    } catch (err) {
      if (!signal.aborted) setProblem(err instanceof RuntimeApiError && err.status === 403 ? 'denied' : 'network');
    }
  }, [owner, houseId]);

  useEffect(() => {
    void load();
    return () => request.current?.abort();
  }, [load]);

  const back = useCallback(() => {
    if (writing.current) return;
    if (!editor) return onBack();
    if (!dirty) return setEditor(null);
    Alert.alert(vi ? 'Bỏ thay đổi chưa lưu?' : 'Discard unsaved changes?',
      vi ? 'Các quyền đã lưu trước đó sẽ được giữ nguyên.' : 'The saved permissions will stay the same.', [
        {text: vi ? 'Tiếp tục chỉnh sửa' : 'Keep editing', style: 'cancel'},
        {text: vi ? 'Bỏ thay đổi' : 'Discard', style: 'destructive', onPress: () => setEditor(null)},
      ]);
  }, [editor, dirty, onBack, vi]);
  useEffect(() => {
    const handler = BackHandler.addEventListener('hardwareBackPress', () => { back(); return true; });
    return () => handler.remove();
  }, [back]);

  function edit(member: MemberPermissionView | null) {
    if (!owner || !directory) return;
    const original = member ? memberFlags(member) : directory.defaults && defaultFlags(directory.defaults);
    if (!original) return;
    setEditor({ member, original, draft: original });
  }

  async function save() {
    if (!owner || !directory || !editor || !dirty || writing.current) return;
    writing.current = true;
    setSaving(true);
    const {member, draft} = editor;
    const controller = new AbortController();
    request.current = controller;
    const {signal} = controller;
    let reload = false;
    try {
      if (member) {
        const saved = await houseApi.updateMemberPermissions(houseId, member.houseMemberId, memberUpdate(member, draft), signal);
        if (signal.aborted) return;
        if (saved.houseMemberId !== member.houseMemberId || !sameFlags(memberUpdate(saved, saved), draft)) {
          throw new Error('Unexpected member permissions');
        }
        setDirectory({...directory, members: directory.members.map(m => m.houseMemberId === saved.houseMemberId ? saved : m)});
        toast.success(vi ? `Đã lưu quyền của ${saved.displayName}.` : `Saved permissions for ${saved.displayName}.`);
      } else {
        if (!directory.defaults) return;
        const saved = await houseApi.updateHouseDefaults(houseId, defaultUpdate(directory.defaults, draft), signal);
        if (signal.aborted) return;
        if (!sameFlags(defaultFlags(saved), draft)) throw new Error('Unexpected house permissions');
        // Refresh inherited values without changing individual overrides.
        reload = true;
        toast.success(vi ? 'Đã lưu quyền mặc định.' : 'Default permissions saved.');
      }
      setEditor(null);
    } catch (err) {
      if (signal.aborted) return;
      const status = err instanceof RuntimeApiError ? err.status : 0;
      if (status === 403) {
        setEditor(null);
        setDirectory(null);
        setProblem('denied');
      } else if (status === 409 || status === 404) {
        reload = true;
        toast.warning(vi ? 'Thông tin đã thay đổi. Vui lòng kiểm tra lại quyền trước khi lưu.' : 'Details changed. Please review permissions again before saving.');
      } else {
        toast.error(vi ? 'Chưa lưu được. Hãy kiểm tra kết nối và thử lại.' : 'Could not save. Check your connection and try again.');
      }
    } finally {
      writing.current = false;
      if (!signal.aborted) {
        setSaving(false);
        if (reload) void load();
      }
    }
  }

  if (!owner) return null;
  const subtitle = vi ? 'Phân quyền thành viên' : 'Member permissions';
  const defaultsTitle = vi ? 'Quyền mặc định' : 'Default permissions';
  const q = search.trim().toLowerCase();
  const visible = directory?.members.filter(m => !q || [m.displayName, m.email].some(value => value?.toLowerCase().includes(q))) ?? [];
  const avatar = (member: MemberPermissionView) => (
    <View style={s.avatar}><Text style={s.initials}>
      {member.displayName.trim().split(/\s+/).slice(-2).map(w => w[0]).join('').toUpperCase()}
    </Text></View>
  );
  const icon = <View style={s.shield}><ShieldCheck size={22} color={ink(colors.successDark)} /></View>;
  const count = (flags: Flags) => <Text style={s.count}>{countFlags(flags)}/7 {vi ? 'quyền' : 'on'}</Text>;
  return (
    <View style={s.page}>
      <View style={s.header}>
        <Pressable accessibilityRole="button" accessibilityLabel={vi ? 'Quay lại' : 'Back'} onPress={back} disabled={saving} style={s.action}>
          <ArrowLeft size={21} color={ink(colors.text)}/>
        </Pressable>
        <View style={s.grow}>
          <Text style={s.title}>{editor && !editor.member ? defaultsTitle : subtitle}</Text>
          <Text style={s.meta} numberOfLines={1}>{house.house.houseName}</Text>
        </View>
        {!editor && <Pressable accessibilityRole="button" accessibilityLabel={vi ? 'Tải lại' : 'Refresh'} onPress={load} style={s.action}>
          <RefreshCw size={18} color={ink(colors.primary)}/>
        </Pressable>}
      </View>
      {problem ? (
        <View style={s.center}>
          <CircleAlert size={32} color={ink(colors.warningDark)}/>
          <Text style={s.empty}>{problem === 'denied'
            ? (vi ? 'Chỉ gia chủ mới có thể thay đổi quyền thành viên.' : 'Only the homeowner can change member permissions.')
            : (vi ? 'Chưa tải được danh sách quyền.' : 'Could not load permissions.')}</Text>
          <Pressable style={s.action} onPress={load}><Text style={s.link}>{vi ? 'Thử lại' : 'Retry'}</Text></Pressable>
        </View>
      ) : !directory ? <ActivityIndicator style={s.grow} color={ink(colors.primary)} /> : !editor ? (
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={s.body}>
          <Pressable style={[s.card, s.row]} disabled={!directory.defaults} onPress={() => edit(null)} accessibilityRole="button">
            {icon}
            <View style={s.grow}>
              <Text style={s.name}>{defaultsTitle}</Text>
              <Text style={s.meta}>{directory.defaults
                ? (vi ? 'Dành cho người mới và thành viên chưa có quyền riêng.' : 'For new members and anyone without individual settings.')
                : (vi ? 'Chưa thể chỉnh quyền mặc định. Bạn vẫn có thể chỉnh riêng cho từng người.' : 'Defaults are unavailable. You can still edit individual permissions.')}</Text>
            </View>
            {directory.defaults && count(defaultFlags(directory.defaults))}
            {directory.defaults && <ChevronRight size={17} color={ink(colors.textMuted)}/>}
          </Pressable>
          <Text style={s.section}>{vi ? 'Thành viên' : 'Members'} ({directory.members.length})</Text>
          {directory.members.length > 0 && (
            <View style={s.search}>
              <Search size={17} color={ink(colors.textMuted)}/>
              <TextInput style={s.input} value={search} onChangeText={setSearch} placeholderTextColor={ink(colors.textMuted)}
                autoCapitalize="none" autoCorrect={false} placeholder={vi ? 'Tìm theo tên hoặc email' : 'Search by name or email'}/>
            </View>
          )}
          <View style={s.card}>
            {visible.length === 0 && <View style={s.center}>
              <Users size={28} color={ink(colors.textMuted)}/>
              <Text style={s.empty}>{q ? (vi ? 'Không tìm thấy thành viên.' : 'No matching members.')
                : (vi ? 'Chưa có thành viên. Bạn có thể mời người thân trong mục Quản lý thành viên.' : 'No members yet. Invite someone in Manage members.')}</Text>
            </View>}
            {visible.map((m, index) => (
              <Pressable key={m.houseMemberId} accessibilityRole="button" style={[s.row, index > 0 && s.divider]} onPress={() => edit(m)}>
                {avatar(m)}
                <View style={s.grow}>
                  <Text style={s.name} numberOfLines={1}>{m.displayName}</Text>
                  <Text style={s.meta}>{m.customized ? (vi ? 'Quyền riêng' : 'Custom') : (vi ? 'Theo mặc định' : 'Default')}</Text>
                </View>
                {count(m)}
                <ChevronRight size={16} color={ink(colors.textMuted)}/>
              </Pressable>
            ))}
          </View>
        </ScrollView>
      ) : (
        <>
          <ScrollView contentContainerStyle={s.body}>
            {editor.member ? (
              <View style={[s.card, s.row]}>
                {avatar(editor.member)}
                <View style={s.grow}>
                  <Text style={s.name}>{editor.member.displayName}</Text>
                  <Text style={s.meta}>{editor.member.email || (vi ? 'Chưa liên kết tài khoản' : 'No linked account')}</Text>
                </View>
                {count(editor.draft)}
              </View>
            ) : (
              <View style={[s.card, s.row]}>
                {icon}
                <Text style={[s.grow, s.description]}>{vi
                  ? 'Áp dụng cho thành viên mới và người đang dùng quyền mặc định. Quyền riêng của từng người được giữ nguyên.'
                  : 'Applies to new members and those using defaults. Individual settings stay the same.'}</Text>
                {count(editor.draft)}
              </View>
            )}
            <Text style={s.section}>{vi ? 'Chọn nhanh' : 'Quick choices'}</Text>
            <View style={s.choices}>
              {choices.map(([id, label, en]) => {
                const selected = sameFlags(editor.draft, preset(id));
                return (
                  <Pressable key={id} accessibilityRole="button" accessibilityState={{selected, disabled: saving}}
                    style={[s.choice, selected && s.chosen]} disabled={saving}
                    onPress={() => setEditor({...editor, draft: preset(id)})}>
                    {selected && <Check size={14} color={ink(colors.primaryDark)} />}
                    <Text style={selected ? s.link : s.choiceText}>{vi ? label : en}</Text>
                  </Pressable>
                );
              })}
            </View>
            {groups.map(group => (
              <View key={group.en}>
                <Text style={s.section}>{vi ? group.title : group.en}</Text>
                <View style={s.card}>
                  {group.items.map(([key, Icon, label, en, desc, descEn], index) => {
                    const enabled = editor.draft[key];
                    const toggle = () => setEditor({...editor, draft: {...editor.draft, [key]: !enabled}});
                    return <Pressable key={key} style={[s.row, index > 0 && s.divider]} accessibilityRole="switch"
                      accessibilityState={{checked: enabled, disabled: saving}} accessibilityLabel={vi ? label : en}
                      accessibilityHint={vi ? desc : descEn} onPress={toggle} disabled={saving}>
                      <Icon size={19} color={ink(enabled ? colors.primary : colors.textMuted)} />
                      <View style={s.grow}>
                        <Text style={s.name}>{vi ? label : en}</Text>
                        <Text style={s.meta}>{vi ? desc : descEn}</Text>
                      </View>
                      <Switch accessible={false} value={enabled} disabled={saving} onValueChange={toggle}
                        trackColor={{true: colors.primary, false: edge(colors.borderStrong)}} thumbColor="#FFFFFF"/>
                    </Pressable>;
                  })}
                </View>
              </View>
            ))}
          </ScrollView>
          <View style={s.footer}>
            <Pressable style={s.reset} disabled={!dirty || saving} onPress={() => setEditor({...editor, draft: editor.original})}>
              <Text style={[s.link, (!dirty || saving) && s.disabled]}>{vi ? 'Hoàn tác' : 'Undo'}</Text>
            </Pressable>
            <Pressable style={[s.save, !dirty && s.disabled]} disabled={!dirty || saving} onPress={save}
              accessibilityRole="button" accessibilityState={{disabled: !dirty || saving, busy: saving}}>
              {saving && <ActivityIndicator size="small" color="white"/>}
              <Text style={s.saveLabel}>{saving ? (vi ? 'Đang lưu…' : 'Saving…') : (vi ? 'Lưu thay đổi' : 'Save changes')}</Text>
            </Pressable>
          </View>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  page: {flex:1, backgroundColor:colors.bg},
  grow: {flex:1, minWidth:0},
  header: {flexDirection:'row', alignItems:'center', gap:8, paddingHorizontal:10, paddingVertical:11, backgroundColor:colors.surface, borderBottomWidth:1, borderColor:colors.border},
  action: {minWidth:44, minHeight:44, alignItems:'center', justifyContent:'center'},
  title: {fontSize:18, fontWeight:'800', color:colors.text},
  body: {padding:16, paddingBottom:28, gap:10},
  card: {borderWidth:1, borderColor:colors.border, borderRadius:18, backgroundColor:colors.surface, overflow:'hidden'},
  row: {flexDirection:'row', alignItems:'center', gap:11, paddingHorizontal:14, paddingVertical:14},
  divider: {borderTopWidth:1, borderColor:colors.border},
  shield: {width:42, height:42, borderRadius:14, alignItems:'center', justifyContent:'center', backgroundColor:colors.successSoft},
  avatar: {width:42, height:42, borderRadius:21, alignItems:'center', justifyContent:'center', backgroundColor:colors.primarySoft},
  initials: {fontSize:15, fontWeight:'800', color:colors.primaryDark},
  count: {backgroundColor:colors.primarySoft, color:colors.primaryDark, fontSize:12, fontWeight:'700', borderRadius:10, paddingHorizontal:9, paddingVertical:5, overflow:'hidden'},
  name: {fontSize:15, fontWeight:'700', color:colors.text},
  description: {fontSize:14, lineHeight:21, color:colors.textSub},
  meta: {fontSize:12.5, lineHeight:18, color:colors.textMuted, marginTop:3},
  section: {fontSize:16, fontWeight:'800', color:colors.text, marginTop:9, marginHorizontal:3, marginBottom:1},
  search: {flexDirection:'row', gap:10, alignItems:'center', backgroundColor:colors.surface, paddingHorizontal:14, borderRadius:14, borderWidth:1, borderColor:colors.border},
  input: {fontSize:14, color:colors.text, flex:1, minHeight:46},
  center: {alignItems:'center', padding:26, gap:10},
  empty: {fontSize:14, lineHeight:21, color:colors.textSub, textAlign:'center'},
  choices: {flexDirection:'row', flexWrap:'wrap', gap:8},
  choice: {flexGrow:1, flexBasis:'46%', padding:8, minHeight:42, borderRadius:12, borderWidth:1, borderColor:colors.borderStrong, backgroundColor:colors.surface, flexDirection:'row', alignItems:'center', justifyContent:'center', gap:4},
  choiceText: {fontSize:13, fontWeight:'600', color:colors.textSub, flexShrink:1, textAlign:'center'},
  chosen: {borderColor:colors.primary, backgroundColor:colors.primarySoft},
  link: {fontSize:13, fontWeight:'700', color:colors.primaryDark, flexShrink:1, textAlign:'center'},
  footer: {flexDirection:'row', alignItems:'center', gap:12, paddingHorizontal:16, paddingVertical:12, borderTopWidth:1, borderColor:colors.border, backgroundColor:colors.surface},
  reset: {paddingHorizontal:12, minHeight:46, justifyContent:'center'},
  save: {flex:1, minHeight:48, borderRadius:14, flexDirection:'row', gap:8, alignItems:'center', justifyContent:'center', backgroundColor:colors.primary},
  saveLabel: {fontSize:15, fontWeight:'700', color:colors.white},
  disabled: {opacity:0.45},
});
