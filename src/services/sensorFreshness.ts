import type { RobotStatus } from './runtimeClient';

export function readingState(state: string | undefined, robot: RobotStatus | null, fetchedAt: number, now: number) {
  if (state !== 'LIVE') return state;
  if (!robot?.online || !fetchedAt) return 'STALE';
  const env = robot.environment;
  const received = Date.parse(env?.receivedAt || '');
  const sinceReceipt = Number.isFinite(received) ? Math.max(0, fetchedAt - received) : 0;
  const age = env?.ageMs ?? (env?.sampleAgeMs ?? 0) + sinceReceipt;
  return age + Math.max(0, now - fetchedAt) >= 15000 ? 'STALE' : 'LIVE';
}
