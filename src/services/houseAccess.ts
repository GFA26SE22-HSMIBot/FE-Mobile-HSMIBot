import type { HouseAccessPolicy, MemberRole } from './houseApi';

export type AccessState = 'allowed' | 'denied' | 'checking' | 'unavailable';
export type AccessNoticeState = Exclude<AccessState, 'allowed'>;

export function isHousePolicyDenied(error: unknown): boolean {
  return typeof error === 'object' && error !== null && 'code' in error && error.code === 'HOUSE_POLICY_DENIED';
}

export function readHouseAccess(
  role: MemberRole | undefined,
  policy?: HouseAccessPolicy | null,
): Record<'live' | 'history' | 'media', AccessState> {
  const fallback: AccessState =
    role !== 'MEMBER' ? 'allowed' : policy === null ? 'unavailable' : 'checking';
  if (role !== 'MEMBER' || !policy) {
    return { live: fallback, history: fallback, media: fallback };
  }
  return {
    live: policy.memberLiveViewEnabled ? 'allowed' : 'denied',
    history: policy.memberHistoryEnabled ? 'allowed' : 'denied',
    media: policy.memberMediaEnabled ? 'allowed' : 'denied',
  };
}

export function accessMessage(state: AccessNoticeState, vi: boolean): string {
  switch (state) {
    case 'denied':
      return vi ? 'Bạn không có quyền truy cập vào chức năng này.' : 'You do not have access to this feature.';
    case 'checking':
      return vi ? 'Đang kiểm tra quyền truy cập…' : 'Checking access…';
    case 'unavailable':
      return vi ? 'Không thể kiểm tra quyền truy cập.' : 'Could not check access.';
  }
}
