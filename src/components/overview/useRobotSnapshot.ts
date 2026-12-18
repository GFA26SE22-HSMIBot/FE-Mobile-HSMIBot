import { useCallback, useEffect, useRef, useState } from 'react';
import { runtimeApi } from '../../services/runtimeApi';
import type { RobotStatus } from '../../services/runtimeClient';

export type RobotSnapshot = { houseId: number; statuses: RobotStatus[]; fetchedAt: number };

// One in-memory snapshot per active house, shared by the header, overview and sensors.
export function useRobotSnapshot(houseId: number | null, enabled: boolean) {
  const [data, setData] = useState<RobotSnapshot>();
  const [expired, setExpired] = useState(false);
  const pending = useRef<AbortController | null>(null);
  const refresh = useCallback(async () => {
    if (!houseId || !enabled || pending.current) return;
    const controller = new AbortController();
    pending.current = controller;
    try {
      const statuses = await runtimeApi.robotStatuses(houseId, controller.signal);
      if (!controller.signal.aborted) {
        setData({houseId, statuses, fetchedAt: Date.now()});
        setExpired(false);
      }
    } catch {
      // Keep the previous reading until its timestamp expires.
    } finally {
      if (pending.current === controller) pending.current = null;
    }
  }, [houseId, enabled]);
  useEffect(() => { setData(undefined); }, [houseId]);
  useEffect(() => {
    if (!data) return;
    const expiry = setTimeout(() => setExpired(true), Math.max(0, data.fetchedAt + 15000 - Date.now()));
    return () => clearTimeout(expiry);
  }, [data]);
  useEffect(() => {
    if (!houseId || !enabled) return;
    void refresh();
    const timer = setInterval(refresh, 5000);
    return () => {
      clearInterval(timer);
      pending.current?.abort();
      pending.current = null;
    };
  }, [houseId, enabled, refresh]);
  const snapshot = data?.houseId === houseId ? data : undefined;
  const known = !!snapshot && !expired && enabled && Date.now() - snapshot.fetchedAt < 15000;
  return { snapshot, refresh, known, online: known && snapshot.statuses.some(s => s.online) };
}
