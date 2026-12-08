import { useCallback, useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { readHouseAccess, watchHouseAccess } from '../../services/houseAccess';
import { houseApi, type HouseAccessPolicy, type MemberRole } from '../../services/houseApi';

export function useHouseReadAccess(houseId: number | null, role: MemberRole | undefined, screen: string) {
  const [revision, setRevision] = useState(0);
  const [foreground, setForeground] = useState(
    AppState.currentState !== 'background' && AppState.currentState !== 'inactive',
  );
  const [snapshot, setSnapshot] = useState<{ scope: string; policy: HouseAccessPolicy | null }>();
  const retryAccess = useCallback(() => setRevision((value) => value + 1), []);
  const scope = houseId !== null && role === 'MEMBER' ? `${houseId}:${screen}:${revision}` : null;

  useEffect(() => {
    if (scope === null || houseId === null || !foreground) return;
    setSnapshot(undefined);
    return watchHouseAccess(
      (signal) => houseApi.getAccessPolicy(houseId, signal),
      (policy) => setSnapshot((previous) => {
        if (
          previous?.scope === scope &&
          previous.policy?.memberLiveViewEnabled === policy?.memberLiveViewEnabled &&
          previous.policy?.memberHistoryEnabled === policy?.memberHistoryEnabled &&
          previous.policy?.memberMediaEnabled === policy?.memberMediaEnabled
        ) return previous;
        return { scope, policy };
      }),
    );
  }, [foreground, houseId, scope]);

  useEffect(() => {
    const listener = AppState.addEventListener('change', (state) => {
      const active = state === 'active';
      setForeground(active);
      if (active) retryAccess();
    });
    return () => listener.remove();
  }, [retryAccess]);

  const policy = snapshot?.scope === scope ? snapshot.policy : undefined;
  return { ...readHouseAccess(role, policy), retryAccess };
}
