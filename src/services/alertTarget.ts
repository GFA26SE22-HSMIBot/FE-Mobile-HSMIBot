export type AlertTarget = { alertId: number; accountId: number; houseId: number; server: string };

export function alertTarget(data: Record<string, unknown> | undefined): AlertTarget | null {
  if (!data || typeof data.server !== 'string' || !data.server) return null;
  const { alertId, accountId, houseId, server } = data;
  if (![alertId, accountId, houseId].every(n => typeof n === 'number' && Number.isSafeInteger(n) && n > 0)) return null;
  return { alertId, accountId, houseId, server } as AlertTarget;
}

export function matchesAlert(target: AlertTarget, alert: { id: number; location?: { houseId?: number | null } | null }) {
  return alert.id === target.alertId && (alert.location?.houseId == null || alert.location.houseId === target.houseId);
}
