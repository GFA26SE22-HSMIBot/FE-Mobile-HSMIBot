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

export function isAbortError(err: unknown): boolean {
  return Boolean(err && typeof err === 'object' && 'name' in err && (err as { name?: string }).name === 'AbortError');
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
  if (!currentState.unavailable && currentState.consecutiveFailures === 0) return;
  currentState = INITIAL_STATE;
  emitState();
}

export function resetBackendConnectivityForTest(): void {
  currentState = INITIAL_STATE;
  listeners.clear();
}
