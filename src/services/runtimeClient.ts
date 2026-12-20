/** Transport-independent Mission contract. Native auth/refresh is supplied by runtimeApi. */
export type JsonObject = Record<string, unknown>;
export type Transport = (path: string, init?: RequestInit) => Promise<Response>;
export interface Page<T> { content: T[]; totalElements: number; totalPages: number; number: number; size: number; }
export interface WorkflowStep { stepId: number; name: string; stepType: string; action: string; sequenceNo: number; status: string; timeoutSeconds?: number; staticConfig: JsonObject; }
export interface Workflow { workflowId: number; houseId: number; name: string; description?: string; workflowType: string; status: string; tasks: Array<{ taskId: number; name: string; sequenceNo: number; status: string; steps: WorkflowStep[] }>; }
export interface Mission { id: number; houseId: number; robotId: number; name: string; type: string; status: string; priority: number; triggerType: string; createdAt: string; startedAt?: string | null; completedAt?: string | null; errorMessage?: string | null; requestedByAccountId?: number | null; requestedByName?: string | null; }
export interface MissionEvent { id: number; missionId: number; stepId?: number; eventType: string; severity?: string; description?: string; occurredAt: string; }
export interface Execution { missionId: number; status: string; context?: string; tasks: Array<{ id: number; name: string; status: string }>; steps: Array<{ id: number; taskId: number; type: string; action: string; status: string; inputData?: string; outputData?: string; errorMessage?: string }>; }
export interface Robot { robotId: number; houseId: number; robotName: string; status: string; }
export interface EnvironmentReading {
  status: 'LIVE' | 'STALE' | 'UNAVAILABLE' | string;
  value: number | null;
  unit?: string;
  ageMs?: number | null;
}
export interface GasEstimate {
  gas: string;
  calibrationStatus?: string;
  measurementStatus?: string | null;
  ppm: number | null;
}
export interface RobotEnvironment {
  mq2Adc?: EnvironmentReading | null;
  mq135Adc?: EnvironmentReading | null;
  receivedAt?: string | null;
  ageMs?: number | null;
  sampleAgeMs?: number | null;
  temperatureC?: EnvironmentReading | null;
  mq2RawAdc?: EnvironmentReading | null;
  humidityPct?: EnvironmentReading | null;
  mq135RawAdc?: EnvironmentReading | null;
  mq2?: GasEstimate | null;
  mq135?: GasEstimate | null;
  readings?: {
    temperatureC?: EnvironmentReading | null;
    mq2RawAdc?: EnvironmentReading | null;
    humidityPct?: EnvironmentReading | null;
    mq135RawAdc?: EnvironmentReading | null;
  } | null;
}
export function gasPpmReading(raw: EnvironmentReading | null | undefined, estimate: GasEstimate | null | undefined,
    model: 'PROPANE_EQ' | 'CO2_EQ'): EnvironmentReading | null {
  const ppm = estimate?.ppm;
  if (!raw || (raw.status !== 'LIVE' && raw.status !== 'STALE') || estimate?.gas !== model
      || estimate.measurementStatus !== 'READY' || (model === 'CO2_EQ' && estimate.calibrationStatus !== 'CALIBRATED')
      || typeof ppm !== 'number' || !Number.isFinite(ppm) || ppm < 0) return null;
  return { ...raw, value: ppm, unit: 'PPM' };
}
export interface RobotCurrentZone {
  mapId: number;
  zoneId: number;
  zoneName: string;
  sampledAt: string;
}
export interface RobotStatus {
  currentZone?: RobotCurrentZone | null;
  robotId: number;
  online: boolean;
  source: string;
  lastSeenAt: string | null;
  batteryLevel: number | null;
  batteryVoltage: number | null;
  pose: { frameId: string; x: number; y: number; yaw: number; ageMs: number | null } | null;
  navigation: { armed: boolean; faulted: boolean; graphReady: boolean } | null;
  mode?: { mode?: string | null; state?: string | null; activeMap?: string | null } | null;
  environment?: RobotEnvironment | null;
}
export interface Media { id: number; mediaType: string; mimeType?: string; uploadStatus?: string; fileName?: string; }
export interface StepType { stepType: string; actions: Array<{ action: string; owner: string; executable: boolean; description: string }>; }
export const TERMINAL = new Set(['COMPLETED','FAILED','CANCELLED']);

/** Mission Route Plan schema 1 (subset the mobile app shows). The plan is frozen by the Backend at Mission start. */
export interface RouteIssue { code: string; message: string; workflowStepId: number | null; targetSeq: number | null; }
export interface RoutePolicy { policyId: string; zoneKey: string; zoneName: string; ruleType: 'SPEED_LIMIT' | 'FREE_SPEED' | 'KEEP_OUT'; maxLinearVelocity: number | null; maxAngularVelocity: number | null; polygon?: number[][]; enforcedPolygon?: number[][] | null; enforcement: string; }
export interface RouteSegment { fromSeq: number | null; toSeq: number; crossesPolicyIds?: string[]; approximation?: string; }
export interface RouteTarget { seq: number; workflowStepId: number; kind: string; endpointKey: string | null; endpointName: string | null; x: number; y: number; policyIds: string[]; conditional: boolean; }
export interface RouteStep { missionStepId: number | null; workflowStepId: number; name: string; action: string; zoneKey: string | null; returnToStart: boolean | null; targetSeqs: number[]; conditional: boolean; }
export interface RoutePlan { schemaVersion: number; planVersion: number; mapId: number; mapName: string; snapshotPolicy: string; policies: RoutePolicy[]; steps: RouteStep[]; targets: RouteTarget[]; segments?: RouteSegment[]; warnings: RouteIssue[]; }
export interface RouteView {
  missionId: number; missionStatus: string; plan: RoutePlan | null;
  progress: {
    currentTargetSeq: number | null;
    steps: Array<{ workflowStepId: number; status: string }>;
    targets: Array<{ seq: number; status: string; source: string }>;
    endpointTracking?: { currentZoneName: string | null } | null;
  } | null;
  live: { pose: { x: number; y: number; yaw: number }; currentZone?: RobotCurrentZone | null; navigationPlan?: { frameId?: string; ageMs?: number; points?: Array<{ x: number; y: number }> } | null; activePolicyIds: string[]; effectiveMaxLinearVelocity: number; effectiveMaxAngularVelocity: number; velocityReported: boolean } | null;
  observedTrajectory?: { sampleIntervalSeconds?: number; points?: number[][] } | null;
}
export interface RoutePreview { workflowId: number; valid: boolean; plan: RoutePlan | null; issues: RouteIssue[]; }
export interface RouteRow { workflowStepId: number; name: string; action: string; zoneKey: string | null; conditional: boolean; reached: number; status: string | null; targets: Array<RouteTarget & { status: string }>; }

/** Groups planned targets under their Workflow step; a target without Backend progress stays PLANNED (never guessed). */
export function routeRows(plan: RoutePlan, progress?: RouteView['progress']): RouteRow[] {
  const status = new Map((progress?.targets ?? []).map(t => [t.seq, t.status] as const));
  const stepStatus = new Map((progress?.steps ?? []).map(s => [s.workflowStepId, s.status] as const));
  const bySeq = new Map(plan.targets.map(t => [t.seq, t] as const));
  return plan.steps.filter(s => s.targetSeqs.length).map(step => {
    const targets = step.targetSeqs.flatMap(seq => { const t = bySeq.get(seq); return t ? [{ ...t, status: status.get(seq) ?? 'PLANNED' }] : []; });
    return { workflowStepId: step.workflowStepId, name: step.name, action: step.action, zoneKey: step.zoneKey, conditional: step.conditional,
      reached: targets.filter(t => t.status === 'REACHED').length, status: stepStatus.get(step.workflowStepId) ?? null, targets };
  });
}

export function ruleText(policy: RoutePolicy, vi: boolean): string {
  if (policy.ruleType === 'SPEED_LIMIT') {
    const lin = policy.maxLinearVelocity?.toFixed(2) ?? '?';
    const degPerSec =
      typeof policy.maxAngularVelocity === 'number' && Number.isFinite(policy.maxAngularVelocity)
        ? Math.round((policy.maxAngularVelocity * 180) / Math.PI)
        : '?';
    return vi
      ? `Giới hạn ≤ ${lin} m/s, xoay ≤ ${degPerSec}°/giây`
      : `Limit ≤ ${lin} m/s, turn ≤ ${degPerSec}°/s`;
  }
  if (policy.ruleType === 'FREE_SPEED') return vi ? 'Không giới hạn tốc độ' : 'No speed limit';
  return vi ? 'Cấm vào' : 'Keep out';
}

export class RuntimeApiError extends Error {
  status: number;
  code?: string;
  constructor(message: string, status: number, code?: string) { super(message); this.name = 'RuntimeApiError'; this.status = status; this.code = code; }
}
export function unwrap<T>(body: unknown): T {
  return (body && typeof body === 'object' && 'data' in body ? (body as { data: T }).data : body) as T;
}
export function toPage<T>(body: unknown): Page<T> {
  const value = unwrap<{ content?: T[]; items?: T[]; totalElements?: number; totalPages?: number; number?: number; page?: number; size?: number }>(body);
  const content = value.content ?? value.items ?? [];
  return { content, totalElements: value.totalElements ?? content.length, totalPages: value.totalPages ?? 1, number: value.number ?? value.page ?? 0, size: value.size ?? content.length };
}
export function captureMode(workflow: Workflow): 'SNAPSHOT' | 'VIDEO' | null {
  if (workflow.status !== 'ACTIVE') return null;
  const steps = workflow.tasks.filter(t => t.status === 'ENABLED').flatMap(t => t.steps.filter(s => s.status === 'ENABLED'));
  if (steps.length !== 1 || steps[0].stepType !== 'EXECUTE_ACTION' || steps[0].action !== 'CAPTURE_MEDIA') return null;
  const mode = steps[0].staticConfig.mode;
  return mode === 'SNAPSHOT' || mode === 'VIDEO' ? mode : null;
}

export function createRuntimeClient(transport: Transport) {
  async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
    const response = await transport(path, init);
    const body = await response.json().catch(() => null);
    if (!response.ok) {
      const messages: Record<string, string> = {
        WORKFLOW_ENDPOINT_NOT_FOUND: 'Một điểm đến trong quy trình chưa sẵn sàng trên bản đồ hiện tại. Vui lòng kiểm tra lại quy trình trên trang Web.',
        MISSION_PAUSE_UNSUPPORTED: 'Chưa hỗ trợ tạm dừng hoặc tiếp tục chuyến tuần tra.',
        CONFIG_SYNC_IN_PROGRESS: 'Robot đang cập nhật cài đặt mới. Vui lòng đợi vài giây rồi thử lại.',
        NAVIGATION_DISABLED: 'Chế độ di chuyển tự động hiện đang tắt.',
      };
      const fields = body?.fieldErrors ? Object.values(body.fieldErrors).flat().join(', ') : '';
      throw new RuntimeApiError(fields || messages[body?.code] || body?.message || 'Không thể thực hiện yêu cầu lúc này. Vui lòng thử lại.', response.status, body?.code);
    }
    return unwrap<T>(body);
  }
  const write = (method: string, body?: unknown): RequestInit => ({ method, ...(body === undefined ? {} : { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }) });
  return {
    async workflows(house: number, page = 0, signal?: AbortSignal) { return toPage<Workflow>(await request(`/api/houses/${house}/workflows?page=${page}&size=30&status=ACTIVE`, { signal })); },
    workflow: (house: number, id: number, signal?: AbortSignal) => request<Workflow>(`/api/houses/${house}/workflows/${id}`, { signal }),
    stepTypes: (signal?: AbortSignal) => request<StepType[]>('/api/step-types', { signal }),
    robots: (house: number, signal?: AbortSignal) => request<Robot[]>(`/api/houses/${house}/robots`, { signal }),
    robotStatuses: (house: number, signal?: AbortSignal) => request<RobotStatus[]>(`/api/houses/${house}/robots/status`, { signal }),
    async drivingMission(house: number, robot: number, signal: AbortSignal) {
      const result = await request<{status: string; activeMission: Mission | null}>(
        `/api/houses/${house}/robots/${robot}/teleop/preflight`, { signal });
      if (result.status === 'READY_FOR_TELEOP' && result.activeMission == null) return {busy: false, mission: null};
      if (result.status === 'ROBOT_BUSY') return {busy: true, mission: null};
      const mission = result.activeMission;
      if (result.status !== 'NEEDS_CANCELLATION_CONFIRMATION' || !mission || mission.robotId !== robot ||
          mission.houseId !== house || !Number.isSafeInteger(mission.id) || mission.id <= 0 ||
          !['QUEUED','RUNNING','PAUSED','CANCEL_REQUESTED','RECONCILING'].includes(mission.status))
        throw new Error('Invalid mission status');
      return {busy: true, mission};
    },
    async missions(
      house: number,
      page = 0,
      signal?: AbortSignal,
      options?: { size?: number; status?: string; robotId?: number }
    ) {
      const params = new URLSearchParams({
        page: String(page),
        size: String(options?.size ?? 20),
        sort: 'createdAt,desc',
      });
      if (options?.status && options.status !== 'ALL') params.set('status', options.status);
      if (typeof options?.robotId === 'number' && options.robotId > 0) params.set('robotId', String(options.robotId));
      return toPage<Mission>(await request(`/api/houses/${house}/missions?${params.toString()}`, { signal }));
    },
    mission: (id: number, signal?: AbortSignal) => request<Mission>(`/api/missions/${id}`, { signal }),
    execution: (id: number, signal?: AbortSignal) => request<Execution>(`/api/missions/${id}/execution`, { signal }),
    routePlan: (id: number, signal?: AbortSignal) => request<RouteView>(`/api/missions/${id}/route-plan`, { signal }),
    routePreview: (house: number, workflowId: number, signal?: AbortSignal) => request<RoutePreview>(`/api/houses/${house}/workflows/${workflowId}/route-preview`, { signal }),
    async events(house: number, page = 0, signal?: AbortSignal) { return toPage<MissionEvent>(await request(`/api/houses/${house}/mission-events?page=${page}&size=30&sort=occurredAt,desc`, { signal })); },
    createMission(house: number, body: { robotId: number; workflowId: number; name: string; type: string; priority?: number }, idempotencyKey: string) {
      if (!Number.isSafeInteger(body.robotId) || body.robotId <= 0 || !Number.isSafeInteger(body.workflowId) || body.workflowId <= 0 || !body.name.trim() || !idempotencyKey) throw new Error('Vui lòng chọn Robot, quy trình đang hoạt động và nhập tên nhiệm vụ.');
      const init = write('POST', { robotId: body.robotId, workflowId: body.workflowId, name: body.name.trim(), type: body.type, priority: body.priority ?? 0, triggerType: 'MANUAL' });
      return request<Mission>(`/api/houses/${house}/missions`, { ...init, headers: { ...init.headers, 'Idempotency-Key': idempotencyKey } });
    },
    start: (id: number) => request<Mission>(`/api/missions/${id}/start`, write('POST')),
    cancel: (id: number) => request<Mission>(`/api/missions/${id}/cancel`, write('POST')),
    mediaByEvent: (id: number, signal?: AbortSignal) => request<Media[]>(`/api/media/event/${id}`, { signal }),
    mediaUrl: (id: number, signal?: AbortSignal) => request<{ url: string; expiresAt: string }>(`/api/media/${id}/download-url`, { signal }),
  };
}

export function executionMediaIds(execution: Execution): number[] {
  const ids = new Set<number>();
  const add = (id: unknown) => { if (typeof id === 'number' && Number.isSafeInteger(id) && id > 0) ids.add(id); };
  for (const step of execution.steps) {
    try {
      const output = JSON.parse(step.outputData || '{}');
      add(output.media_id);
      if (Array.isArray(output.stops)) output.stops.forEach((s: { media_id?: number }) => add(s.media_id));
      if (Array.isArray(output.evidence?.media)) output.evidence.media.forEach((m: { media_id?: number }) => add(m.media_id));
    } catch { /* Non-JSON legacy output remains visible in the execution detail. */ }
  }
  return [...ids];
}

/** MQTT capture output and person-evidence references already persisted by Backend; no metadata-by-id route exists. */
export function executionMedia(execution: Execution): Media[] {
  const result = new Map<number, Media>();
  const add = (id: unknown, mediaType: string, mimeType?: string) => {
    if (typeof id === 'number' && Number.isSafeInteger(id) && id > 0) result.set(id, { id, mediaType, mimeType, uploadStatus: 'AVAILABLE' });
  };
  for (const step of execution.steps) {
    try {
      const output = JSON.parse(step.outputData || '{}');
      if (output.upload_status === 'AVAILABLE') add(output.media_id, output.mode === 'VIDEO' ? 'VIDEO' : 'IMAGE', output.mime_type);
      if (output.action === 'PATROL_ZONE' && Array.isArray(output.stops)) output.stops.forEach((s: { media_id?: number }) => add(s.media_id, 'IMAGE', 'image/jpeg'));
      if (Array.isArray(output.evidence?.media)) output.evidence.media.forEach((m: { media_id?: number }) => add(m.media_id, 'IMAGE', 'image/jpeg'));
    } catch { /* Legacy output is displayed verbatim by the UI. */ }
  }
  return [...result.values()];
}
