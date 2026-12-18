export type MobileOutageReason = 'server_unavailable' | 'network_error';
export type MobileOutageLevel = 'none' | 'banner' | 'blocking';

export interface MobileConnectivityState {
  unavailable: boolean;
  level: MobileOutageLevel;
  reason: MobileOutageReason | null;
  statusCode: number | null;
  consecutiveFailures: number;
  updatedAt: number | null;
}

const INITIAL_STATE: MobileConnectivityState = {
  unavailable: false,
  level: 'none',
  reason: null,
  statusCode: null,
  consecutiveFailures: 0,
  updatedAt: null,
};

type ConnectivityListener = (state: MobileConnectivityState) => void;

let currentState: MobileConnectivityState = INITIAL_STATE;
const listeners = new Set<ConnectivityListener>();
const FAILURE_GRACE_MS = 2_000;
const PROBE_TIMEOUT_MS = 5_000;
type BackendProbe = (signal: AbortSignal) => Promise<Response>;
let pendingFailure: ReturnType<typeof setTimeout> | undefined;
let pendingGatewayStatus: number | null = null;
let observation = 0;

function emitState(): void {
  listeners.forEach((listener) => {
    try {
      listener(currentState);
    } catch {
      // Ignore subscriber errors
    }
  });
}

export function getBackendConnectivity(): MobileConnectivityState {
  return currentState;
}

export function subscribeBackendConnectivity(listener: ConnectivityListener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/**
 * Checks whether an HTTP response carries JSON rather than a proxy/gateway HTML error page.
 */
export function isJsonContentType(res: Pick<Response, 'headers'> | null | undefined): boolean {
  const contentType = res?.headers?.get?.('content-type') || '';
  return contentType.toLowerCase().includes('application/json');
}

/**
 * Distinguishes reverse-proxy/backend outages (502, 504, or non-JSON 503) from JSON domain responses.
 */
export function isGatewayOutageResponse(res: Pick<Response, 'status' | 'headers'> | null | undefined): boolean {
  if (!res) return false;
  if (res.status === 502 || res.status === 504 || res.status === 503) {
    return !isJsonContentType(res);
  }
  return false;
}

export function isAbortError(err: unknown, signal?: AbortSignal | null): boolean {
  // Expo on Android can reject with a plain Error even on controller.abort().
  if (signal?.aborted) return true;
  if (!err || typeof err !== 'object') return false;
  if ('name' in err && err.name === 'AbortError') return true;
  return err instanceof Error && /^fetch failed: Fetch request has been cancell?ed$/i.test(err.message);
}

function finishObservation(): void {
  observation++;
  clearTimeout(pendingFailure);
  pendingFailure = undefined;
  pendingGatewayStatus = null;
}

// Parallel requests from one screen load are one observation. A working
// response during the grace period cancels it without disturbing the UI.
function scheduleFailure(probe?: BackendProbe, gatewayStatus?: number): void {
  if (gatewayStatus !== undefined) pendingGatewayStatus = gatewayStatus;
  if (pendingFailure !== undefined) return;
  const version = observation;
  pendingFailure = setTimeout(async () => {
    // One endpoint may be down while the rest of the app is healthy.
    // Verify independently, without replaying the user's original request.
    if (probe && !currentState.unavailable) {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), PROBE_TIMEOUT_MS);
      try {
        const response = await probe(controller.signal);
        if (version !== observation) return;
        if (!isGatewayOutageResponse(response)) {
          reportBackendReachable();
          return;
        }
        pendingGatewayStatus = response.status;
      } catch {
        // The independent request also failed or timed out.
      } finally {
        clearTimeout(timeout);
      }
    }
    if (version !== observation) return;
    const status = pendingGatewayStatus;
    finishObservation();
    if (status !== null) reportServerOutage(status);
    else reportNetworkFailure();
  }, FAILURE_GRACE_MS);
}

export async function fetchWithConnectivity(url: string, init?: RequestInit, probe?: BackendProbe): Promise<Response> {
  const version = observation;
  try {
    const res = await fetch(url, init);
    if (init?.signal?.aborted) return res;
    if (isGatewayOutageResponse(res)) {
      if (version === observation) scheduleFailure(probe, res.status);
    } else if (res.status !== 401) {
      reportBackendReachable();
    }
    return res;
  } catch (err) {
    if (isAbortError(err, init?.signal)) {
      if (err instanceof Error && err.name === 'AbortError') throw err;
      throw Object.assign(new Error('Request aborted'), { name: 'AbortError' });
    }
    // An older, slower failure must not reverse a more recent recovery.
    if (version === observation) scheduleFailure(probe);
    throw err;
  }
}

export function reportServerOutage(statusCode: number | null = null): void {
  const nextFailures = currentState.consecutiveFailures + 1;
  const next: MobileConnectivityState = {
    unavailable: true,
    level: 'blocking',
    reason: 'server_unavailable',
    statusCode,
    consecutiveFailures: nextFailures,
    updatedAt: Date.now(),
  };
  const changed =
    currentState.unavailable !== next.unavailable ||
    currentState.level !== next.level ||
    currentState.reason !== next.reason ||
    currentState.statusCode !== next.statusCode;
  currentState = next;
  if (changed) emitState();
}

export function reportNetworkFailure(): void {
  const nextFailures = currentState.consecutiveFailures + 1;
  const nextLevel: MobileOutageLevel = nextFailures >= 2 ? 'blocking' : 'banner';
  const nextReason: MobileOutageReason =
    currentState.reason === 'server_unavailable' && nextLevel === 'blocking'
      ? 'server_unavailable'
      : 'network_error';
  const next: MobileConnectivityState = {
    unavailable: true,
    level: nextLevel,
    reason: nextReason,
    statusCode: currentState.statusCode,
    consecutiveFailures: nextFailures,
    updatedAt: Date.now(),
  };
  const changed =
    currentState.unavailable !== next.unavailable ||
    currentState.level !== next.level ||
    currentState.reason !== next.reason ||
    currentState.consecutiveFailures !== next.consecutiveFailures;
  currentState = next;
  if (changed) emitState();
}

export function reportBackendReachable(): void {
  finishObservation();
  if (!currentState.unavailable && currentState.consecutiveFailures === 0) return;
  currentState = INITIAL_STATE;
  emitState();
}

export function resetBackendConnectivityForTest(): void {
  finishObservation();
  currentState = INITIAL_STATE;
  listeners.clear();
}
