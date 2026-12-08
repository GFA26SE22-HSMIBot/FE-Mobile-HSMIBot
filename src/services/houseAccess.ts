import type { HouseAccessPolicy, MemberRole } from './houseApi';

export type AccessState = 'allowed' | 'denied' | 'checking' | 'unavailable';
export type AccessNoticeState = Exclude<AccessState, 'allowed'>;

export function watchHouseAccess(
  read: (signal: AbortSignal) => Promise<HouseAccessPolicy>,
  onPolicy: (policy: HouseAccessPolicy | null) => void,
  intervalMs = 5_000,
  timeoutMs = 20_000,
): () => void {
  let stopped = false;
  let nextCheck: ReturnType<typeof setTimeout> | undefined;
  let cancelRequest: (() => void) | undefined;

  const check = async () => {
    const controller = new AbortController();
    let timeout: ReturnType<typeof setTimeout> | undefined;
    const deadline = new Promise<null>((resolve) => {
      const cancel = () => {
        resolve(null);
        controller.abort();
      };
      cancelRequest = cancel;
      timeout = setTimeout(cancel, timeoutMs);
    });
    const policy = await Promise.race([read(controller.signal).catch(() => null), deadline]);
    clearTimeout(timeout);
    cancelRequest = undefined;
    if (stopped) return;
    onPolicy(policy);
    nextCheck = setTimeout(check, intervalMs);
  };
  void check();

  return () => {
    stopped = true;
    clearTimeout(nextCheck);
    cancelRequest?.();
  };
}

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

export type HouseAccessFeature =
  | 'live'
  | 'recognitionHistory'
  | 'recognitionEvidence'
  | 'missionHistory'
  | 'missionMedia'
  | 'alertHistory'
  | 'alertEvidence';

const FEATURE_ACCESS_COPY: Record<HouseAccessFeature, {
  vi: Record<AccessNoticeState, string>;
  en: Record<AccessNoticeState, string>;
}> = {
  live: {
    vi: {
      checking: 'Đang kiểm tra quyền xem camera trực tiếp…',
      denied: 'Bạn chưa được cấp quyền xem camera trực tiếp. Gia chủ có thể bật mục “Xem Trực Tiếp Camera Robot”.',
      unavailable: 'Không thể kiểm tra quyền xem camera trực tiếp.',
    },
    en: {
      checking: 'Checking access to the live camera…',
      denied: 'You don\'t have access to the live camera. The homeowner can turn on “Live Camera View”.',
      unavailable: 'Couldn\'t check access to the live camera.',
    },
  },
  recognitionHistory: {
    vi: {
      checking: 'Đang kiểm tra quyền xem lịch sử nhận diện…',
      denied: 'Bạn chưa được cấp quyền xem lịch sử nhận diện. Gia chủ có thể bật mục “Xem Lịch Sử Tuần Tra & Cảnh Báo”.',
      unavailable: 'Không thể kiểm tra quyền xem lịch sử nhận diện.',
    },
    en: {
      checking: 'Checking access to recognition history…',
      denied: 'You don\'t have access to recognition history. The homeowner can turn on “Mission History & Incident Alerts”.',
      unavailable: 'Couldn\'t check access to recognition history.',
    },
  },
  recognitionEvidence: {
    vi: {
      checking: 'Đang kiểm tra quyền xem ảnh nhận diện…',
      denied: 'Bạn chưa được cấp quyền xem ảnh nhận diện. Gia chủ có thể bật mục “Xem & Tải Thư Viện Ảnh / Video”.',
      unavailable: 'Không thể kiểm tra quyền xem ảnh nhận diện.',
    },
    en: {
      checking: 'Checking access to recognition photos…',
      denied: 'You don\'t have access to recognition photos. The homeowner can turn on “Media Captures & Downloads”.',
      unavailable: 'Couldn\'t check access to recognition photos.',
    },
  },
  missionHistory: {
    vi: {
      checking: 'Đang kiểm tra quyền xem lịch sử nhiệm vụ…',
      denied: 'Bạn chưa được cấp quyền xem lịch sử nhiệm vụ. Gia chủ có thể bật mục “Xem Lịch Sử Tuần Tra & Cảnh Báo”.',
      unavailable: 'Không thể kiểm tra quyền xem lịch sử nhiệm vụ.',
    },
    en: {
      checking: 'Checking access to mission history…',
      denied: 'You don\'t have access to mission history. The homeowner can turn on “Mission History & Incident Alerts”.',
      unavailable: 'Couldn\'t check access to mission history.',
    },
  },
  missionMedia: {
    vi: {
      checking: 'Đang kiểm tra quyền xem ảnh & video…',
      denied: 'Bạn chưa được cấp quyền xem ảnh và video. Gia chủ có thể bật mục “Xem & Tải Thư Viện Ảnh / Video”.',
      unavailable: 'Không thể kiểm tra quyền xem ảnh & video.',
    },
    en: {
      checking: 'Checking access to media captures…',
      denied: 'You don\'t have access to photos and videos. The homeowner can turn on “Media Captures & Downloads”.',
      unavailable: 'Couldn\'t check access to media captures.',
    },
  },
  alertHistory: {
    vi: {
      checking: 'Đang kiểm tra quyền xem nhật ký cảnh báo…',
      denied: 'Bạn chưa được cấp quyền xem cảnh báo sự cố. Gia chủ có thể bật mục “Xem Lịch Sử Tuần Tra & Cảnh Báo”.',
      unavailable: 'Không thể kiểm tra quyền xem nhật ký cảnh báo.',
    },
    en: {
      checking: 'Checking access to incident alerts…',
      denied: 'You don\'t have access to incident alerts. The homeowner can turn on “Mission History & Incident Alerts”.',
      unavailable: 'Couldn\'t check access to incident alerts.',
    },
  },
  alertEvidence: {
    vi: {
      checking: 'Đang kiểm tra quyền xem ảnh bằng chứng…',
      denied: 'Bạn chưa được cấp quyền xem ảnh bằng chứng. Gia chủ có thể bật mục “Xem & Tải Thư Viện Ảnh / Video”.',
      unavailable: 'Không thể kiểm tra quyền xem ảnh bằng chứng.',
    },
    en: {
      checking: 'Checking access to alert evidence…',
      denied: 'You don\'t have access to alert evidence. The homeowner can turn on “Media Captures & Downloads”.',
      unavailable: 'Couldn\'t check access to alert evidence.',
    },
  },
};

export function featureAccessMessage(feature: HouseAccessFeature, state: AccessNoticeState, vi: boolean): string {
  return FEATURE_ACCESS_COPY[feature][vi ? 'vi' : 'en'][state];
}

export interface HousePolicySnapshot {
  houseId: number;
  policy: HouseAccessPolicy | null;
}

export function mergeHousePolicySnapshot(
  previous: HousePolicySnapshot | undefined,
  houseId: number,
  nextPolicy: HouseAccessPolicy | null,
): HousePolicySnapshot {
  if (nextPolicy !== null) {
    if (
      previous?.houseId === houseId &&
      previous.policy !== null &&
      previous.policy.memberLiveViewEnabled === nextPolicy.memberLiveViewEnabled &&
      previous.policy.memberHistoryEnabled === nextPolicy.memberHistoryEnabled &&
      previous.policy.memberMediaEnabled === nextPolicy.memberMediaEnabled
    ) {
      return previous;
    }
    return { houseId, policy: nextPolicy };
  }

  if (previous?.houseId === houseId && previous.policy !== null) {
    return previous;
  }
  return { houseId, policy: null };
}
