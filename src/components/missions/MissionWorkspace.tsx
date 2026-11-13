import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, AppState, Image, Linking, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import * as Crypto from 'expo-crypto';
import type { HouseDetail } from '../../services/houseApi';
import { runtimeApi } from '../../services/runtimeApi';
import { captureMode, Execution, executionMedia, Media, Mission, Page, Robot, RobotStatus, RoutePlan, RoutePreview, RouteView, routeRows, ruleText, StepType, TERMINAL, Workflow } from '../../services/runtimeClient';
import { copy } from './missionCopy';

type Tab = 'missions' | 'workflows' | 'robot' | 'capture';
interface Props { house: HouseDetail | null; houses: HouseDetail[]; onSelectHouse: (house: HouseDetail) => void; lang: 'vi' | 'en'; initialTab?: Tab; }

export function MissionWorkspace(props: Props) {
  const c = copy[props.lang];
  return <View style={{ flex: 1 }}>
    <ScrollView horizontal style={styles.houseBar} contentContainerStyle={styles.houseContent}>
      {props.houses.map(h => <TouchableOpacity key={h.house.houseId} onPress={() => props.onSelectHouse(h)} accessibilityRole="button" style={[styles.chip, h.house.houseId === props.house?.house.houseId && styles.activeChip]}><Text>{h.house.houseName} · {h.membership.role}</Text></TouchableOpacity>)}
    </ScrollView>
    {props.house ? <Workspace key={`${props.house.house.houseId}-${props.initialTab || 'missions'}`} houseId={props.house.house.houseId} lang={props.lang} initialTab={props.initialTab || 'missions'} /> : <Text style={styles.message}>{c.chooseHouse}</Text>}
  </View>;
}

function Workspace({ houseId, lang, initialTab }: { houseId: number; lang: 'vi' | 'en'; initialTab: Tab }) {
  const c = copy[lang];
  const mounted = useRef(true);
  const intent = useRef<{ fingerprint: string; key: string } | null>(null);
  const busyRef = useRef(false);
  const [tab, setTab] = useState<Tab>(initialTab);
  const [page, setPage] = useState(0), [workflowPage, setWorkflowPage] = useState(0);
  const [missions, setMissions] = useState<Page<Mission> | null>(null);
  const [workflows, setWorkflows] = useState<Page<Workflow> | null>(null);
  const [robots, setRobots] = useState<Robot[]>([]), [statuses, setStatuses] = useState<RobotStatus[]>([]);
  const [catalog, setCatalog] = useState<StepType[]>([]);
  const [robotId, setRobotId] = useState(0), [workflowId, setWorkflowId] = useState(0), [workflow, setWorkflow] = useState<Workflow | null>(null);
  const [missionId, setMissionId] = useState(0), [mission, setMission] = useState<Mission | null>(null), [execution, setExecution] = useState<Execution | null>(null);
  const [route, setRoute] = useState<RouteView | null>(null), [preview, setPreview] = useState<RoutePreview | null>(null), [previewError, setPreviewError] = useState('');
  const [name, setName] = useState(''), [error, setError] = useState(''), [readError, setReadError] = useState(''), [detailError, setDetailError] = useState(''), [workflowError, setWorkflowError] = useState('');
  const [loading, setLoading] = useState(true), [busy, setBusy] = useState(false), [reload, setReload] = useState(0);
  const [media, setMedia] = useState<Array<Media & { url: string }>>([]), [mediaLoading, setMediaLoading] = useState(false), [mediaError, setMediaError] = useState('');
  const [foreground, setForeground] = useState(AppState.currentState !== 'background' && AppState.currentState !== 'inactive');

  useEffect(() => {
    mounted.current = true;
    const listener = AppState.addEventListener('change', state => setForeground(state === 'active'));
    return () => { mounted.current = false; listener.remove(); };
  }, []);

  useEffect(() => {
    if (!foreground) return;
    const controller = new AbortController(); let timer: ReturnType<typeof setTimeout>;
    const load = async () => {
      const result = await Promise.allSettled([
        runtimeApi.missions(houseId, page, controller.signal), runtimeApi.workflows(houseId, workflowPage, controller.signal),
        runtimeApi.robots(houseId, controller.signal), runtimeApi.robotStatuses(houseId, controller.signal), runtimeApi.stepTypes(controller.signal),
      ]);
      if (controller.signal.aborted) return;
      const [m,w,r,s,types] = result;
      if (m.status === 'fulfilled') setMissions(m.value);
      if (w.status === 'fulfilled') { setWorkflows(w.value); setWorkflowId(old => old || w.value.content[0]?.workflowId || 0); }
      if (r.status === 'fulfilled') { setRobots(r.value); setRobotId(old => old || r.value[0]?.robotId || 0); }
      if (s.status === 'fulfilled') setStatuses(s.value); else setStatuses([]);
      if (types.status === 'fulfilled') setCatalog(types.value); else setCatalog([]);
      setReadError(result.filter(x => x.status === 'rejected').map(x => (x as PromiseRejectedResult).reason?.message || c.unchanged).join('\n'));
      setLoading(false);
      timer = setTimeout(load, 4000);
    };
    void load();
    return () => { controller.abort(); clearTimeout(timer); };
  }, [houseId, page, workflowPage, reload, foreground, c.unchanged]);

  useEffect(() => {
    const controller = new AbortController(); setWorkflow(null); setWorkflowError(''); setPreview(null); setPreviewError('');
    if (workflowId) runtimeApi.workflow(houseId, workflowId, controller.signal).then(value => {
      if (!controller.signal.aborted) setWorkflow(value);
    }).catch(e => { if (!controller.signal.aborted) setWorkflowError(e.message); });
    return () => controller.abort();
  }, [houseId, workflowId, reload]);

  useEffect(() => {
    setMission(null); setExecution(null); setRoute(null); setDetailError(''); setMedia([]); setMediaError(''); setMediaLoading(false);
  }, [missionId]);

  useEffect(() => {
    if (!missionId || !foreground) return;
    const controller = new AbortController(); let timer: ReturnType<typeof setTimeout>;
    const load = async () => {
      const [m,e,r] = await Promise.allSettled([runtimeApi.mission(missionId, controller.signal), runtimeApi.execution(missionId, controller.signal), runtimeApi.routePlan(missionId, controller.signal)]);
      if (controller.signal.aborted) return;
      if (m.status === 'fulfilled') setMission(m.value);
      if (e.status === 'fulfilled') setExecution(e.value);
      if (r.status === 'fulfilled') setRoute(r.value);
      setDetailError([m,e,r].filter(x => x.status === 'rejected').map(x => (x as PromiseRejectedResult).reason?.message || c.unchanged).join('\n'));
      if (m.status !== 'fulfilled' || !TERMINAL.has(m.value.status)) timer = setTimeout(load, 2000);
    };
    void load();
    return () => { controller.abort(); clearTimeout(timer); };
  }, [missionId, reload, foreground, c.unchanged]);

  const enabled = workflow?.tasks.filter(t => t.status === 'ENABLED').sort((a,b) => a.sequenceNo-b.sequenceNo).flatMap(t => t.steps.filter(s => s.status === 'ENABLED').sort((a,b) => a.sequenceNo-b.sequenceNo)) || [];
  const unsupported = enabled.filter(s => !catalog.some(t => t.stepType === s.stepType && t.actions.some(a => a.action === s.action && a.executable)));
  const validCapture = workflow && captureMode(workflow);
  const canCreate = workflow?.status === 'ACTIVE' && robotId > 0 && robots.some(r => r.robotId === robotId) && enabled.length > 0 && unsupported.length === 0 && (tab !== 'capture' || !!validCapture);

  const create = async () => {
    if (!canCreate || !workflow || busyRef.current) return;
    busyRef.current = true; setBusy(true); setError('');
    const body = { robotId, workflowId: workflow.workflowId, name: name.trim() || workflow.name, type: workflow.workflowType };
    const fingerprint = JSON.stringify({ houseId, ...body });
    if (intent.current?.fingerprint !== fingerprint) intent.current = { fingerprint, key: `mobile-${Crypto.randomUUID()}` };
    try {
      const created = await runtimeApi.createMission(houseId, body, intent.current.key);
      if (!mounted.current) return;
      intent.current = null; setMissionId(created.id); setTab('missions'); setReload(x => x+1);
    } catch (e) { if (mounted.current) setError(e instanceof Error ? e.message : c.unchanged); }
    finally { busyRef.current = false; if (mounted.current) setBusy(false); }
  };

  const control = async (action: 'start' | 'cancel') => {
    if (!mission || busyRef.current) return;
    busyRef.current = true; setBusy(true); setError('');
    try {
      const updated = await runtimeApi[action](mission.id);
      if (mounted.current) { setMission(updated); setReload(x => x+1); }
    } catch (e) { if (mounted.current) setError(e instanceof Error ? e.message : c.unchanged); }
    finally { busyRef.current = false; if (mounted.current) setBusy(false); }
  };

  const mediaController = useRef<AbortController | null>(null);
  useEffect(() => () => mediaController.current?.abort(), [missionId]);
  const loadMedia = async () => {
    if (!execution) return;
    mediaController.current?.abort(); const controller = new AbortController(); mediaController.current = controller;
    setMediaLoading(true); setMediaError(''); setMedia([]);
    try {
      const items = await Promise.all(executionMedia(execution).map(async item => {
        const signed = await runtimeApi.mediaUrl(item.id, controller.signal);
        if (!/^https?:\/\//i.test(signed.url)) throw new Error('Invalid media URL');
        return { ...item, url: signed.url };
      }));
      if (!controller.signal.aborted) setMedia(items.filter((m): m is Media & { url: string } => m !== null));
    } catch (e) { if (!controller.signal.aborted) setMediaError(e instanceof Error ? e.message : c.unchanged); }
    finally { if (!controller.signal.aborted) setMediaLoading(false); }
  };

  const loadPreview = async () => {
    if (!workflow) return;
    setPreviewError('');
    try { const value = await runtimeApi.routePreview(houseId, workflow.workflowId); if (mounted.current) setPreview(value); }
    catch (e) { if (mounted.current) setPreviewError(e instanceof Error ? e.message : c.unchanged); }
  };
  const vi = lang === 'vi';
  const routeList = (plan: RoutePlan, progress?: RouteView['progress']) => <>
    <Text style={styles.message}>{plan.mapName} · v{plan.planVersion} · {plan.snapshotPolicy} · {c.routeMapHint}</Text>
    {routeRows(plan, progress).map(row => <View key={row.workflowStepId} style={styles.step}>
      <Text style={styles.heading}>{row.name} · {row.action}{row.zoneKey ? ` · ${row.zoneKey}` : ''}{progress ? ` · ${row.reached}/${row.targets.length}` : ''}{row.status ? ` · ${row.status}` : ''}</Text>
      {row.targets.map(t => <Text key={t.seq} style={styles.mono}>{t.seq}. {t.endpointName || t.endpointKey || `(${t.x.toFixed(2)}, ${t.y.toFixed(2)})`} · {t.kind}{progress ? ` · ${t.status}` : ''}{t.conditional ? ' · CHECK_IF' : ''}{t.policyIds.length ? ` · ${t.policyIds.map(id => plan.policies.find(p => p.policyId === id)?.ruleType ?? id).join(', ')}` : ''}</Text>)}
    </View>)}
    {plan.policies.map(p => <Text key={p.policyId} style={styles.mono}>{p.zoneName || p.zoneKey}: {ruleText(p, vi)} · {p.enforcement}</Text>)}
    {plan.warnings.length > 0 && <><Text style={styles.heading}>{c.routeNotes}</Text>{plan.warnings.map(w => <Text key={`${w.code}|${w.message}`} style={styles.message}>{w.code} — {w.message}</Text>)}</>}
  </>;

  const button = (label: string, onPress: () => void, disabled = false) => <TouchableOpacity accessibilityRole="button" disabled={disabled || busy} onPress={onPress} style={[styles.button, (disabled || busy) && styles.disabled]}><Text style={styles.buttonText}>{label}</Text></TouchableOpacity>;
  return <ScrollView style={styles.container} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
    <View style={styles.row}><Text style={styles.title}>{c.title}</Text>{button(c.refresh, () => setReload(x => x+1))}</View>
    <View style={styles.tabs}>{(['missions','workflows','robot','capture'] as Tab[]).map(key => <TouchableOpacity accessibilityRole="tab" accessibilityState={{ selected: key === tab }} key={key} style={[styles.chip, key === tab && styles.activeChip]} onPress={() => setTab(key)}><Text>{c[key]}</Text></TouchableOpacity>)}</View>
    {!!readError && <Text accessibilityRole="alert" style={styles.error}>{readError}</Text>}
    {!!error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
    {loading && <ActivityIndicator />}

    {(tab === 'workflows' || tab === 'capture') && <>
      <Text style={styles.heading}>{c.workflow}</Text>
      {tab === 'capture' && <Text style={styles.message}>{c.captureHint}</Text>}
      {!workflows?.content.length && !loading && <Text>{c.noWorkflows}</Text>}
      {workflows?.content.map(w => <TouchableOpacity key={w.workflowId} onPress={() => { setWorkflowId(w.workflowId); setName(''); }} style={[styles.card, w.workflowId === workflowId && styles.selected]}><Text style={styles.heading}>{w.name}</Text><Text>{w.workflowType} · #{w.workflowId}</Text></TouchableOpacity>)}
      <View style={styles.row}>{button(c.previous, () => { setWorkflowPage(p => p-1); setWorkflowId(0); }, workflowPage === 0)}{button(c.next, () => { setWorkflowPage(p => p+1); setWorkflowId(0); }, !workflows || workflowPage+1 >= workflows.totalPages)}</View>
      {!!workflowError && <Text style={styles.error}>{workflowError}</Text>}
      {workflow && <View style={styles.card}>
        <Text style={styles.heading}>{workflow.name}</Text><Text>{workflow.description}</Text><Text style={styles.heading}>{c.workflowPreview}</Text>
        {enabled.map((s,i) => <View key={s.stepId} style={styles.step}><Text>{i+1}. {s.name}</Text><Text style={styles.mono}>{s.stepType}/{s.action} · {catalog.find(t => t.stepType === s.stepType)?.actions.find(a => a.action === s.action)?.owner || '—'}</Text><Text selectable style={styles.mono}>{JSON.stringify(s.staticConfig, null, 2)}</Text></View>)}
        {unsupported.length > 0 && <Text style={styles.error}>{lang === 'vi' ? 'Thao tác chưa khả dụng: ' : 'Unavailable actions: '}{unsupported.map(s => s.action).join(', ')}</Text>}
        {tab === 'capture' && !validCapture && <Text style={styles.error}>{c.captureInvalid}</Text>}
        {button(c.routePreview, () => void loadPreview())}
        {!!previewError && <Text style={styles.error}>{previewError}</Text>}
        {preview && <>
          {preview.issues.length > 0
            ? <><Text style={styles.error}>{c.routeBlocked}</Text>{preview.issues.map(i => <Text key={`${i.code}|${i.message}`} style={styles.error}>{i.code} — {i.message}</Text>)}</>
            : <Text style={styles.message}>{c.routeOk}</Text>}
          {preview.plan && routeList(preview.plan)}
        </>}
        <Text style={styles.heading}>{c.robot}</Text>
        {!robots.length && <Text>{c.noRobots}</Text>}
        {robots.map(r => <TouchableOpacity key={r.robotId} style={[styles.chip, r.robotId === robotId && styles.activeChip]} onPress={() => setRobotId(r.robotId)}><Text>{r.robotName} · #{r.robotId}</Text></TouchableOpacity>)}
        <Text style={styles.heading}>{c.name}</Text><TextInput accessibilityLabel={c.name} value={name} placeholder={workflow.name} maxLength={255} onChangeText={setName} style={styles.input} editable={!busy} />
        <Text style={styles.message}>{c.createHint}</Text>{button(c.create, () => void create(), !canCreate)}
      </View>}
    </>}

    {tab === 'missions' && <>
      {!missions?.content.length && !loading && <Text>{c.empty}</Text>}
      {missions?.content.map(m => <TouchableOpacity key={m.id} style={[styles.card, m.id === missionId && styles.selected]} onPress={() => setMissionId(m.id)}><Text style={styles.heading}>#{m.id} · {m.name}</Text><Text>{m.status} · Robot #{m.robotId}</Text><Text>{m.createdAt}</Text></TouchableOpacity>)}
      <View style={styles.row}>{button(c.previous, () => setPage(p => p-1), page === 0)}{button(c.next, () => setPage(p => p+1), !missions || page+1 >= missions.totalPages)}</View>
      {missionId > 0 && <View style={styles.card}>
        <View style={styles.row}><Text style={styles.heading}>{c.details} #{missionId}</Text>{button(c.close, () => setMissionId(0))}</View>
        {!!detailError && <Text style={styles.error}>{detailError}</Text>}
        {mission ? <>
          <Text style={styles.heading}>{mission.name} · {mission.status}</Text>
          {mission.status === 'CANCEL_REQUESTED' && <Text style={styles.message}>{c.pendingCancel}</Text>}
          {mission.status === 'RECONCILING' && <Text style={styles.message}>{c.reconciling}</Text>}
          {!!mission.errorMessage && <Text style={styles.error}>{mission.errorMessage}</Text>}
          <View style={styles.row}>{mission.status === 'QUEUED' && button(c.start, () => void control('start'))}{!TERMINAL.has(mission.status) && mission.status !== 'CANCEL_REQUESTED' && button(c.cancel, () => void control('cancel'))}</View>
        </> : <ActivityIndicator />}
        <Text style={styles.heading}>{c.route}</Text>
        {route && !route.plan && <Text style={styles.message}>{c.routeNone}</Text>}
        {route?.plan && routeList(route.plan, route.progress)}
        {route?.live && <View style={styles.step}>
          <Text style={styles.heading}>{c.routeLive}: ({route.live.pose.x.toFixed(2)}, {route.live.pose.y.toFixed(2)}) · ≤ {route.live.effectiveMaxLinearVelocity.toFixed(2)} m/s · ≤ {route.live.effectiveMaxAngularVelocity.toFixed(2)} rad/s</Text>
          {route.live.activePolicyIds.length > 0 && <Text style={styles.mono}>{route.live.activePolicyIds.map(id => { const p = route.plan?.policies.find(x => x.policyId === id); return p ? `${p.zoneName || p.zoneKey}: ${ruleText(p, vi)}` : id; }).join('; ')}</Text>}
          {!route.live.velocityReported && <Text style={styles.message}>{c.routeVelocity}</Text>}
        </View>}
        {execution?.steps.map(s => <View key={s.id} style={styles.step}><Text style={styles.heading}>#{s.id} · {s.action} · {s.status}</Text>{!!s.errorMessage && <Text style={styles.error}>{s.errorMessage}</Text>}{!!s.outputData && <Text selectable style={styles.mono}>{s.outputData}</Text>}</View>)}
        {button(mediaLoading ? c.loading : c.viewMedia, () => void loadMedia(), !execution || mediaLoading)}
        {!!mediaError && <Text style={styles.error}>{mediaError}</Text>}
        {!mediaLoading && !media.length && <Text style={styles.message}>{c.noMedia}</Text>}
        {media.map(m => <View key={m.id} style={styles.step}><Text>#{m.id} · {m.fileName || m.mediaType}</Text>{m.mediaType === 'IMAGE' && <Image accessibilityLabel={m.fileName || `Media ${m.id}`} source={{ uri: m.url }} style={styles.image} />}{button(c.open, () => { void Linking.openURL(m.url).catch(e => setMediaError(e.message)); })}</View>)}
      </View>}
    </>}

    {tab === 'robot' && <>
      <Text style={styles.message}>{c.raw}</Text>
      {robots.map(r => { const status = statuses.find(s => s.robotId === r.robotId); return <View style={styles.card} key={r.robotId}><Text style={styles.heading}>{r.robotName} · #{r.robotId}</Text><Text>{status ? status.online ? c.online : c.offline : '—'} · {status?.source || '—'}</Text><Text>Battery: {status?.batteryLevel != null ? `${status.batteryLevel}%` : '—'} · {status?.batteryVoltage != null ? `${status.batteryVoltage} V` : '—'}</Text><Text>Pose: {status?.pose ? `${status.pose.x}, ${status.pose.y}, ${status.pose.yaw} (${status.pose.frameId})` : '—'}</Text><Text>Last seen: {status?.lastSeenAt || '—'}</Text><Text>Navigation: {status?.navigation ? JSON.stringify(status.navigation) : '—'}</Text></View>; })}
    </>}
    <Text style={styles.message}>{c.unsupported}</Text>
  </ScrollView>;
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC' }, content: { padding: 16, gap: 12, paddingBottom: 35 }, title: { fontSize: 22, fontWeight: '800', color: '#0F172A' }, heading: { fontSize: 14, fontWeight: '700', color: '#1E293B', marginVertical: 5 }, row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }, tabs: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 }, chip: { padding: 10, borderRadius: 10, backgroundColor: '#F1F5F9', marginVertical: 3, borderWidth: 1, borderColor: '#CBD5E1' }, activeChip: { backgroundColor: '#DBEAFE', borderColor: '#2563EB' }, card: { padding: 14, borderRadius: 14, borderWidth: 1, borderColor: '#E2E8F0', backgroundColor: '#FFFFFF', gap: 5 }, selected: { borderColor: '#2563EB' }, step: { borderTopWidth: 1, borderTopColor: '#E2E8F0', paddingTop: 8, marginTop: 8, gap: 5 }, message: { fontSize: 12, color: '#475569', lineHeight: 19, paddingVertical: 8 }, error: { color: '#B91C1C', fontSize: 12, lineHeight: 19 }, mono: { fontFamily: 'monospace', fontSize: 11, color: '#475569' }, input: { padding: 12, borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 10 }, button: { backgroundColor: '#2563EB', padding: 11, borderRadius: 10, marginVertical: 4 }, disabled: { opacity: 0.4 }, buttonText: { color: '#FFFFFF', fontWeight: '700', fontSize: 12 }, houseBar: { maxHeight: 58, backgroundColor: '#FFFFFF' }, houseContent: { paddingHorizontal: 12, gap: 8 }, image: { width: '100%', height: 220, resizeMode: 'contain' },
});
