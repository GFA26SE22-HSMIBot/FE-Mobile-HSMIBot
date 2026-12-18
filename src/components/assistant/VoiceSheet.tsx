import { useAppTheme } from '../../theme/ThemeProvider';
import React, { useEffect, useRef, useState } from 'react';
import { Alert, Modal, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { Bot, Check, Download, Flower2, Minus, Moon, Play, Plus, RotateCcw, Square, Trash2, UserRound, Volume2, X, Zap } from 'lucide-react-native';
import { colors } from '../../theme/tokens';
import { useReplyVoice, voicePack } from './useReplyVoice';
import { preset, styleIds, styles, type StyleId, type VoiceSettings } from './voiceSettings';

const icons = {
  system: Volume2, sakura: Flower2, yuki: Moon, kaito: Zap, robot: Bot, female: UserRound, male: UserRound,
};
const tints = {
  system: '#475569', sakura: '#BE185D', yuki: '#7541C4', kaito: '#B45309',
  robot: '#1D4ED8', female: '#0E7490', male: '#047857',
};

function Adjust({ label, value, step, low, high, display, onChange }: {
  label: string; value: number; step: number; low: number; high: number;
  display: string; onChange: (value: number) => void;
}) {
  const { themed, ink } = useAppTheme();
  const s = themed(lightStyles);
  return <View style={s.adjust}>
    <Text style={s.label}>{label}</Text>
    <Pressable accessibilityRole="button" accessibilityLabel={label + ' −'} hitSlop={4} disabled={value <= low}
      style={s.small} onPress={() => onChange(Math.max(low, +(value - step).toFixed(2)))}>
      <Minus size={17} color={ink(value <= low ? colors.textLight : colors.primary)}/>
    </Pressable>
    <Text style={s.value}>{display}</Text>
    <Pressable accessibilityRole="button" accessibilityLabel={label + ' +'} hitSlop={4} disabled={value >= high}
      style={s.small} onPress={() => onChange(Math.min(high, +(value + step).toFixed(2)))}>
      <Plus size={17} color={ink(value >= high ? colors.textLight : colors.primary)}/>
    </Pressable>
  </View>;
}

export function VoiceSheet({ vi, voice, onClose }: {
  vi: boolean; voice: ReturnType<typeof useReplyVoice>; onClose: () => void;
}) {
  const { themed, ink } = useAppTheme();
  const s = themed(lightStyles);
  const [draft, setDraft] = useState(voice.settings);
  const [progress, setProgress] = useState(-2);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const mounted = useRef(true);
  const t = (vn: string, en: string) => vi ? vn : en;
  const installed = progress === 100;
  const downloading = progress >= 0 && !installed;
  const lang = vi ? 0 : 1;
  const previewText = t('Xin chào! Mình là trợ lý của bạn. Bạn muốn mình kiểm tra khu vực nào?', 'Hello! I’m your assistant. Which room should I check?');
  const stop = voice.stop;
  const close = () => { void stop(); onClose(); };

  useEffect(() => {
    mounted.current = true;
    const pack = voicePack;
    if (!pack || !vi) return;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout>;
    const poll = async () => {
      const state = await pack.packState().catch(() => -1);
      if (cancelled) return;
      setProgress(state);
      if (state >= 0 && state < 100) timer = setTimeout(poll, 500);
    };
    void poll();
    return () => { cancelled = true; mounted.current = false; clearTimeout(timer); };
  }, [vi, downloading]);

  const change = (next: VoiceSettings) => {
    setError('');
    void stop();
    setDraft(next);
  };

  const preview = async (id: StyleId) => {
    setError('');
    if (voice.playing === 'sample-' + id) return stop();
    const next = draft.style === id ? draft : preset(id, draft.enabled);
    setDraft(next);
    const result = await voice.read('sample-' + id, previewText, true, next);
    if (result === 'failed') setError(t('Chưa nghe thử được. Bạn hãy chọn giọng khác.', 'Cannot play this sample. Try another voice.'));
  };

  const download = async () => {
    if (!voicePack || downloading) return;
    setError('');
    setProgress(0);
    const ok = await voicePack.installPack().catch(() => false);
    if (!mounted.current) return;
    setProgress(ok ? 100 : -1);
    if (!ok) setError('Chưa tải được gói giọng. Hãy kiểm tra kết nối rồi thử lại.');
  };

  const remove = () => Alert.alert('Xóa gói giọng tiếng Việt?', 'Các tài khoản trên điện thoại này sẽ dùng giọng mặc định. Bạn có thể tải lại bất cứ lúc nào.', [
    { text: 'Giữ lại', style: 'cancel' },
    { text: 'Xóa', style: 'destructive', onPress: async () => {
      setBusy(true);
      try {
        await stop();
        if (!(await voicePack?.removePack())) throw new Error();
        setProgress(-1);
        change(preset('system', draft.enabled));
        if (voice.settings.style !== 'system') await voice.save(preset('system', voice.settings.enabled));
      } catch {
        setError('Chưa xóa được gói giọng. Bạn hãy thử lại.');
      } finally { setBusy(false); }
    } },
  ]);

  const save = async () => {
    setBusy(true);
    try {
      await voice.save(draft);
      onClose();
    } catch {
      setBusy(false);
      setError(t('Chưa lưu được lựa chọn. Bạn hãy thử lại.', 'Could not save. Please try again.'));
    }
  };

  const row = (id: StyleId) => {
    const selected = draft.style === id;
    const active = voice.playing === 'sample-' + id;
    const icon = icons[id];
    const title = styles[id].title[lang];
    return <View key={id} style={[s.row, selected && s.selected]}>
      <Pressable accessibilityRole="radio" accessibilityState={{ checked: selected }} style={s.choose}
        onPress={() => { if (!selected) change(preset(id, draft.enabled)); }}>
        <View style={[s.avatar, { backgroundColor: ink(tints[id]) + '13' }]}>
          {React.createElement(icon, { size: 18, color: ink(tints[id]) })}
        </View>
        <View style={{ flex: 1 }}>
          <Text style={s.name}>{title}</Text>
          <Text style={s.caption}>{styles[id].description[lang]}</Text>
        </View>
        {selected && <Check size={17} color={ink(colors.primary)} strokeWidth={3}/>}
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel={(active ? t('Dừng', 'Stop') : t('Nghe thử', 'Preview')) + ' ' + title}
        onPress={() => void preview(id)} style={s.play}>
        {active ? <Square size={13} color={ink(colors.primary)} fill={colors.primary}/> : <Play size={14} color={ink(colors.primary)} fill={colors.primary}/>}
        <Text style={s.playText}>{active ? t('Dừng', 'Stop') : t('Nghe thử', 'Preview')}</Text>
      </Pressable>
    </View>;
  };

  return <Modal visible transparent animationType="slide" onRequestClose={close}>
    <View style={s.backdrop}>
      <Pressable style={StyleSheet.absoluteFill} onPress={close} accessibilityLabel={t('Đóng', 'Close')}/>
      <View style={s.sheet}>
        <View style={s.handle}/>
        <View style={s.top}>
          <Text style={s.heading}>{t('Giọng đọc trợ lý', 'Assistant voice')}</Text>
          <Pressable style={s.small} onPress={close} accessibilityLabel={t('Đóng', 'Close')}><X size={20} color={ink(colors.textSub)}/></Pressable>
        </View>
        <ScrollView contentContainerStyle={s.body} showsVerticalScrollIndicator={false}>
          <View style={s.adjust}>
            <Text style={s.label}>{t('Tự động đọc câu trả lời', 'Read replies aloud')}</Text>
            <Switch value={draft.enabled} onValueChange={enabled => change({ ...draft, enabled })}
              trackColor={{ true: colors.primary, false: colors.borderStrong }} thumbColor="white" />
          </View>
          {row('system')}
          {voicePack && vi && !installed && <View style={s.pack}>
            <Text style={s.name}>Gói giọng tiếng Việt</Text>
            <Text style={s.info}>Ba phong cách Anime, giọng HSMIBot và hai giọng tự nhiên. Tải một lần để nghe ngoại tuyến.</Text>
            <Pressable onPress={download} disabled={downloading || progress === -2} style={s.download}>
              <Download size={16} color={ink(colors.primary)}/>
              <Text style={s.actionText}>{downloading ? 'Đang tải ' + progress + '%' : 'Tải gói giọng · 14,3 MB'}</Text>
            </Pressable>
          </View>}
          {installed && vi && styleIds.filter(id => id !== 'system').map(row)}
          <View style={s.divider}/>
          <Adjust label={t('Tốc độ đọc', 'Speed')} value={draft.rate} low={0.7} high={1.4} step={0.05}
            display={draft.rate.toFixed(2).replace('.', vi ? ',' : '.') + '×'} onChange={rate => change({ ...draft, rate })}/>
          <Adjust label={t('Cao độ', 'Pitch')} value={draft.pitch} low={-4} high={4} step={1}
            display={(draft.pitch > 0 ? '+' : '') + draft.pitch} onChange={pitch => change({ ...draft, pitch })}/>
          {installed && vi && <Pressable onPress={remove} disabled={busy} style={s.remove}>
            <Trash2 size={15} color={ink(colors.textMuted)}/><Text style={s.caption}>Xóa gói giọng · 14,3 MB</Text>
          </Pressable>}
        </ScrollView>
        {!!error && <Text style={s.error}>{error}</Text>}
        <View style={s.footer}>
          <Pressable onPress={() => change(preset('system'))} style={s.reset}>
            <RotateCcw size={15} color={ink(colors.textSub)}/><Text style={s.resetText}>{t('Đặt lại', 'Reset')}</Text>
          </Pressable>
          <Pressable onPress={save} disabled={busy} style={s.save}>
            <Text style={s.saveText}>{t('Lưu lựa chọn', 'Save voice')}</Text>
          </Pressable>
        </View>
      </View>
    </View>
  </Modal>;
}

const lightStyles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(15,23,42,0.45)' },
  sheet: { backgroundColor: 'white', maxHeight: '94%', borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingTop: 9, alignSelf: 'center', width: '100%', maxWidth: 540 },
  handle: { alignSelf: 'center', height: 4, width: 36, borderRadius: 3, backgroundColor: colors.borderStrong },
  top: { flexDirection: 'row', paddingHorizontal: 18, paddingVertical: 9, alignItems: 'center' },
  heading: { fontSize: 19, fontWeight: '800', color: colors.text, flex: 1 },
  body: { paddingHorizontal: 16, gap: 5, paddingBottom: 8 },
  adjust: { flexDirection: 'row', minHeight: 41, alignItems: 'center', paddingHorizontal: 4 },
  label: { flex: 1, fontSize: 14, fontWeight: '600', color: colors.text },
  value: { width: 66, fontWeight: '700', color: colors.text, textAlign: 'center', fontVariant: ['tabular-nums'] },
  small: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surfaceMuted, borderRadius: 13 },
  row: { flexDirection: 'row', alignItems: 'center', borderRadius: 15, borderColor: colors.border, borderWidth: 1, paddingHorizontal: 9, minHeight: 54 },
  selected: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
  choose: { flexDirection: 'row', alignItems: 'center', gap: 9, flex: 1, paddingVertical: 6 },
  avatar: { width: 33, height: 33, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  name: { color: colors.text, fontSize: 14, fontWeight: '700' },
  caption: { color: colors.textMuted, fontSize: 12, lineHeight: 17 },
  play: { minHeight: 44, gap: 5, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 5, marginLeft: 4 },
  playText: { fontSize: 12, color: colors.primaryDark, fontWeight: '700' },
  pack: { backgroundColor: colors.surfaceSoft, borderRadius: 14, padding: 14, marginTop: 4, gap: 5 },
  info: { color: colors.textSub, lineHeight: 20, fontSize: 13 },
  download: { gap: 8, marginTop: 5, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', backgroundColor: colors.primarySoft, borderRadius: 12, minHeight: 43 },
  actionText: { color: colors.primaryDark, fontWeight: '700' },
  divider: { height: 1, marginVertical: 5, backgroundColor: colors.border },
  remove: { flexDirection: 'row', gap: 6, alignItems: 'center', alignSelf: 'center', minHeight: 36 },
  footer: { flexDirection: 'row', gap: 15, paddingHorizontal: 18, paddingTop: 12, paddingBottom: 20, borderTopWidth: 1, borderTopColor: colors.border },
  reset: { flexDirection: 'row', gap: 7, alignItems: 'center', paddingHorizontal: 6 },
  resetText: { color: colors.textSub, fontWeight: '600', fontSize: 14 },
  save: { flex: 1, backgroundColor: colors.primary, minHeight: 46, alignItems: 'center', justifyContent: 'center', borderRadius: 14 },
  saveText: { color: 'white', fontWeight: '700', fontSize: 15 },
  error: { paddingHorizontal: 18, paddingVertical: 6, color: colors.dangerDark, fontSize: 13 },
});
