import { useCallback, useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { readHouseAccess } from '../../services/houseAccess';
import { houseApi, type HouseAccessPolicy, type MemberRole } from '../../services/houseApi';

export function useHouseReadAccess(houseId: number | null, role: MemberRole | undefined, screen: string) {
  const [revision, setRevision] = useState(0);
  const [snapshot, setSnapshot] = useState<{ scope: string; policy: HouseAccessPolicy | null }>();
  const retryAccess = useCallback(() => setRevision((value) => value + 1), []);
  const scope = houseId !== null && role === 'MEMBER' ? `${houseId}:${screen}:${revision}` : null;

  useEffect(() => {
    if (scope === null || houseId === null) return;
    const controller = new AbortController();
    void houseApi.getAccessPolicy(houseId, controller.signal).then(
      (policy) => {
        if (!controller.signal.aborted) setSnapshot({ scope, policy });
      },
      () => {
        if (!controller.signal.aborted) setSnapshot({ scope, policy: null });
      },
    );
    return () => controller.abort();
  }, [houseId, scope]);

  useEffect(() => {
    if (scope === null) return;
    const listener = AppState.addEventListener('change', (state) => {
      if (state === 'active') retryAccess();
    });
    return () => listener.remove();
  }, [retryAccess, scope]);

  const policy = snapshot?.scope === scope ? snapshot.policy : undefined;
  return { ...readHouseAccess(role, policy), retryAccess };
}
