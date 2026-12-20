import { authApi } from './authApi';
import { RuntimeApiError } from './runtimeClient';
import type { HouseDefaults, MemberUpdate } from './memberPermissions';

export type MemberRole = 'OWNER' | 'MEMBER';
export type MemberStatus = 'ACTIVE' | 'LEFT' | 'REMOVED';
export type InvitationStatus = 'PENDING' | 'ACCEPTED' | 'REJECTED' | 'EXPIRED' | 'REVOKED';

export interface HouseView {
  houseId: number;
  houseName: string;
  address?: string | null;
  description?: string | null;
  status: string;
}

export interface MemberView {
  houseMemberId: number;
  accountId?: number | null;
  displayName: string;
  role: MemberRole;
  status: MemberStatus;
  joinedAt?: string;
  endedAt?: string | null;
}

export interface HouseDetail {
  house: HouseView;
  membership: MemberView;
}

export interface HouseAccessPolicy {
  memberLiveViewEnabled: boolean;
  memberHistoryEnabled: boolean;
  memberMediaEnabled: boolean;
  memberTeleopEnabled?: boolean;
  memberMissionRunEnabled?: boolean;
  memberRobotCommandEnabled?: boolean;
  memberWorkflowManageEnabled?: boolean;
}

export interface MemberPermissionView {
  houseMemberId: number;
  accountId?: number | null;
  displayName: string;
  email?: string | null;
  role: MemberRole;
  hasAccount: boolean;
  customized: boolean;
  liveViewEnabled: boolean;
  historyEnabled: boolean;
  mediaEnabled: boolean;
  teleopEnabled: boolean;
  missionRunEnabled: boolean;
  robotCommandEnabled: boolean;
  workflowManageEnabled: boolean;
  revision: number;
  updatedAt?: string | null;
}

export interface PageView<T> {
  items: T[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
}

export interface HouseInvitationView {
  invitationId: number;
  houseId: number;
  houseName: string;
  invitedEmail: string;
  targetMemberId?: number | null;
  status: InvitationStatus;
  emailDeliveryStatus?: string;
  expiresAt: string;
  acceptedAt?: string | null;
}

export interface AcceptedHouseInvitation {
  invitation: HouseInvitationView;
  membership: MemberView;
}

export interface InviteMemberRequest {
  email: string;
  targetMemberId?: number | null;
}

export interface HouseWrite {
  houseName: string;
  address?: string | null;
  description?: string | null;
}

export interface AwayModeConfiguration {
  enabled: boolean;
  startTime: string | null;
  endTime: string | null;
  timezone: string;
  movementDetectionEnabled: boolean;
  intrusionDetectionEnabled: boolean;
  fireDetectionEnabled: boolean;
  notificationEnabled: boolean;
}

export interface AwayModeView {
  awayModeId: number;
  configuration: AwayModeConfiguration;
}

export interface SensorMetric {
  unit: string;
  sensorType: string;
  minimum: number;
  maximum: number;
}

export interface SensorThresholdView {
  thresholdId: number;
  metricType: string;
  configuration: {
    warningThreshold: number;
    criticalThreshold: number;
    unit: string;
    enabled: boolean;
  };
}

async function read<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await authApi.authFetch(path, init);
  const json = await response.json().catch(() => null);
  if (!response.ok) {
    throw new RuntimeApiError(json?.message || 'Không thể tải dữ liệu ngôi nhà.', response.status, json?.code);
  }
  return json?.data as T;
}

const jsonBody = (body: unknown): RequestInit => ({
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(body),
});

export const houseApi = {
  listMyHouses(page = 0, size = 50) {
    return read<PageView<HouseDetail>>(`/api/houses?page=${page}&size=${size}`);
  },
  createHouse(data: HouseWrite) {
    return read<HouseDetail>('/api/houses', { method: 'POST', ...jsonBody(data) });
  },
  getHouse(houseId: number) {
    return read<HouseDetail>(`/api/houses/${houseId}`);
  },
  getHouseDefaults(houseId: number, signal?: AbortSignal) {
    return read<HouseDefaults>(`/api/houses/${houseId}/access-policy`, { signal, cache: 'no-store' });
  },
  updateHouseDefaults(houseId: number, data: HouseDefaults, signal?: AbortSignal) {
    return read<HouseDefaults>(`/api/houses/${houseId}/access-policy`, { method: 'PUT', signal, ...jsonBody(data) });
  },
  listMemberPermissions(houseId: number, signal?: AbortSignal) {
    return read<MemberPermissionView[]>(`/api/houses/${houseId}/member-permissions`, { signal, cache: 'no-store' });
  },
  updateMemberPermissions(houseId: number, memberId: number, data: MemberUpdate, signal?: AbortSignal) {
    return read<MemberPermissionView>(`/api/houses/${houseId}/member-permissions/${memberId}`, {
      method: 'PUT', signal, ...jsonBody(data),
    });
  },
  async getAccessPolicy(houseId: number, signal?: AbortSignal): Promise<HouseAccessPolicy> {
    const policy = await this.getHouseDefaults(houseId, signal).catch((error) => {
      if (error instanceof RuntimeApiError && error.status === 403) {
        return { memberLiveViewEnabled: false, memberHistoryEnabled: false, memberMediaEnabled: false };
      }
      throw error;
    });
    if (
      typeof policy?.memberLiveViewEnabled !== 'boolean' ||
      typeof policy.memberHistoryEnabled !== 'boolean' ||
      typeof policy.memberMediaEnabled !== 'boolean'
    ) throw new Error('Invalid house access policy');
    return policy;
  },
  async getMyPermissions(houseId: number, signal?: AbortSignal): Promise<HouseAccessPolicy> {
    try {
      const view = await read<MemberPermissionView>(`/api/houses/${houseId}/member-permissions/me`, {
        signal,
        cache: 'no-store',
      });
      if (
        typeof view?.liveViewEnabled !== 'boolean' ||
        typeof view.historyEnabled !== 'boolean' ||
        typeof view.mediaEnabled !== 'boolean'
      ) {
        throw new Error('Invalid member permissions');
      }
      return {
        memberLiveViewEnabled: view.liveViewEnabled,
        memberHistoryEnabled: view.historyEnabled,
        memberMediaEnabled: view.mediaEnabled,
        memberTeleopEnabled: Boolean(view.teleopEnabled),
        memberMissionRunEnabled: Boolean(view.missionRunEnabled),
        memberRobotCommandEnabled: Boolean(view.robotCommandEnabled),
        memberWorkflowManageEnabled: Boolean(view.workflowManageEnabled),
      };
    } catch (error) {
      if (error instanceof RuntimeApiError && error.status === 403) {
        return {
          memberLiveViewEnabled: false,
          memberHistoryEnabled: false,
          memberMediaEnabled: false,
          memberTeleopEnabled: false,
          memberMissionRunEnabled: false,
          memberRobotCommandEnabled: false,
          memberWorkflowManageEnabled: false,
        };
      }
      if (error instanceof RuntimeApiError && error.status === 404) {
        const legacy = await this.getAccessPolicy(houseId, signal);
        return {
          ...legacy,
          memberTeleopEnabled: legacy.memberTeleopEnabled === true,
          memberMissionRunEnabled: legacy.memberMissionRunEnabled === true,
          memberRobotCommandEnabled: legacy.memberRobotCommandEnabled === true,
          memberWorkflowManageEnabled: legacy.memberWorkflowManageEnabled === true,
        };
      }
      throw error;
    }
  },
  updateHouse(houseId: number, data: HouseWrite) {
    return read<HouseView>(`/api/houses/${houseId}`, { method: 'PUT', ...jsonBody(data) });
  },
  listHouseMembers(houseId: number, status: MemberStatus = 'ACTIVE', page = 0, size = 50) {
    return read<PageView<MemberView>>(`/api/houses/${houseId}/members?status=${status}&page=${page}&size=${size}`);
  },
  getHouseMember(houseId: number, memberId: number) {
    return read<MemberView>(`/api/houses/${houseId}/members/${memberId}`);
  },
  createHouseMember(houseId: number, displayName: string) {
    return read<MemberView>(`/api/houses/${houseId}/members`, {
      method: 'POST', ...jsonBody({ displayName: displayName.trim() }),
    });
  },
  renameHouseMember(houseId: number, memberId: number, displayName: string) {
    return read<MemberView>(`/api/houses/${houseId}/members/${memberId}`, {
      method: 'PUT', ...jsonBody({ displayName: displayName.trim() }),
    });
  },
  removeHouseMember(houseId: number, memberId: number) {
    return read<MemberView>(`/api/houses/${houseId}/members/${memberId}`, { method: 'DELETE' });
  },
  leaveHouse(houseId: number) {
    return read<MemberView>(`/api/houses/${houseId}/members/me/leave`, { method: 'POST' });
  },
  listMyInvitations(status: InvitationStatus = 'PENDING', page = 0, size = 20) {
    return read<PageView<HouseInvitationView>>(`/api/houses/invitations/me?status=${status}&page=${page}&size=${size}`);
  },
  acceptInvitation(invitationId: number) {
    return read<AcceptedHouseInvitation>(`/api/houses/invitations/${invitationId}/accept`, { method: 'POST' });
  },
  rejectInvitation(invitationId: number) {
    return read<HouseInvitationView>(`/api/houses/invitations/${invitationId}/reject`, { method: 'POST' });
  },
  inviteMember(houseId: number, data: InviteMemberRequest) {
    return read<HouseInvitationView>(`/api/houses/${houseId}/invitations`, {
      method: 'POST', ...jsonBody({ email: data.email.trim().toLowerCase(), targetMemberId: data.targetMemberId || null }),
    });
  },
  listHouseInvitations(houseId: number, status: InvitationStatus = 'PENDING', page = 0, size = 50) {
    return read<PageView<HouseInvitationView>>(`/api/houses/${houseId}/invitations?status=${status}&page=${page}&size=${size}`);
  },
  resendInvitationEmail(houseId: number, invitationId: number) {
    return read<HouseInvitationView>(`/api/houses/${houseId}/invitations/${invitationId}/resend-email`, { method: 'POST' });
  },
  revokeInvitation(houseId: number, invitationId: number) {
    return read<HouseInvitationView>(`/api/houses/${houseId}/invitations/${invitationId}/revoke`, { method: 'POST' });
  },
  getAwayMode(houseId: number) {
    return read<AwayModeView>(`/api/houses/${houseId}/away-mode`);
  },
  updateAwayMode(houseId: number, configuration: AwayModeConfiguration) {
    return read<AwayModeView>(`/api/houses/${houseId}/away-mode`, {
      method: 'PUT', ...jsonBody(configuration),
    });
  },
  getSensorMetrics(houseId: number) {
    return read<Record<string, SensorMetric>>(`/api/houses/${houseId}/sensor-metrics`);
  },
  getSensorThresholds(houseId: number) {
    return read<SensorThresholdView[]>(`/api/houses/${houseId}/sensor-thresholds`);
  },
  updateSensorThreshold(houseId: number, metricType: string, configuration: SensorThresholdView['configuration']) {
    return read<SensorThresholdView>(`/api/houses/${houseId}/sensor-thresholds/${encodeURIComponent(metricType)}`, {
      method: 'PUT', ...jsonBody(configuration),
    });
  },
};
