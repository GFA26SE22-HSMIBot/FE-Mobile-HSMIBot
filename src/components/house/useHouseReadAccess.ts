import { useRef, useCallback, useEffect, useState } from 'react';
import { AppState } from 'react-native';
import {
  mergeHousePolicySnapshot,
  readHouseAccess,
  watchHouseAccess,
  type HousePolicySnapshot,
} from '../../services/houseAccess';
import { houseApi, type MemberRole } from '../../services/houseApi';

export function useHouseReadAccess(houseId: number | null, role: MemberRole | undefined, screen: string) {
  const failedChecks = useRef(0);
  const [revision, setRevision] = useState(0);
  const [foreground, setForeground] = useState(
    AppState.currentState !== 'background' && AppState.currentState !== 'inactive',
  );
  const [snapshot, setSnapshot] = useState<HousePolicySnapshot>();
  const retryAccess = useCallback(() => setRevision((value) => value + 1), []);

  useEffect(() => {
    if (houseId === null || role !== 'MEMBER') {
      setSnapshot(undefined);
      return;
    }
    if (!foreground) return;
    setSnapshot((previous) =>
      previous?.houseId === houseId && previous.policy !== null ? previous : undefined,
    );
    return watchHouseAccess(
      (signal) => houseApi.getMyPermissions(houseId, signal),
      (policy) => {
        failedChecks.current = policy ? 0 : failedChecks.current + 1;
        const stale = failedChecks.current >= 2;
        setSnapshot((previous) => mergeHousePolicySnapshot(stale ? undefined : previous, houseId, policy));
      },
    );
  }, [foreground, houseId, role, screen, revision]);

  useEffect(() => {
    const listener = AppState.addEventListener('change', (state) => {
      const active = state === 'active';
      setForeground(active);
      if (active) retryAccess();
    });
    return () => listener.remove();
  }, [retryAccess]);

  const policy = snapshot?.houseId === houseId ? snapshot.policy : undefined;
  return { ...readHouseAccess(role, policy), retryAccess };
}
