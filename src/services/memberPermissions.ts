import type { HouseDetail, MemberPermissionView } from './houseApi';

export const permissionKeys = [
  'liveViewEnabled', 'historyEnabled', 'mediaEnabled', 'teleopEnabled',
  'missionRunEnabled', 'robotCommandEnabled', 'workflowManageEnabled',
] as const;
export type PermissionKey = typeof permissionKeys[number];
export type Flags = Record<PermissionKey, boolean>;
export type MemberUpdate = Flags & { revision: number };
export interface HouseDefaults {
  memberLiveViewEnabled: boolean;
  memberHistoryEnabled: boolean;
  memberMediaEnabled: boolean;
  memberTeleopEnabled: boolean;
  memberMissionRunEnabled: boolean;
  memberRobotCommandEnabled: boolean;
  memberWorkflowManageEnabled: boolean;
  revision: number;
}

export function canManagePermissions(house?: HouseDetail | null) {
  return house?.membership.role === 'OWNER' && house.membership.status === 'ACTIVE';
}

export function preset(name: 'view' | 'control' | 'all' | 'none'): Flags {
  const control = name === 'control' || name === 'all';
  return {
    liveViewEnabled: name !== 'none',
    historyEnabled: name !== 'none',
    mediaEnabled: name !== 'none',
    teleopEnabled: control,
    missionRunEnabled: control,
    robotCommandEnabled: control,
    workflowManageEnabled: name === 'all',
  };
}

function checkRevision(revision: number) {
  if (!Number.isSafeInteger(revision) || revision < 0) throw new Error('Invalid permission revision');
}

export function memberFlags(row: Flags): Flags {
  const flags = preset('none');
  for (const key of permissionKeys) {
    if (typeof row[key] !== 'boolean') throw new Error('Incomplete permissions');
    flags[key] = row[key];
  }
  return flags;
}

export function defaultFlags(policy: HouseDefaults): Flags {
  checkRevision(policy.revision);
  return memberFlags({
    liveViewEnabled: policy.memberLiveViewEnabled,
    historyEnabled: policy.memberHistoryEnabled,
    mediaEnabled: policy.memberMediaEnabled,
    teleopEnabled: policy.memberTeleopEnabled,
    missionRunEnabled: policy.memberMissionRunEnabled,
    robotCommandEnabled: policy.memberRobotCommandEnabled,
    workflowManageEnabled: policy.memberWorkflowManageEnabled,
  });
}

export function defaultUpdate(policy: HouseDefaults, draft: Flags): HouseDefaults {
  checkRevision(policy.revision);
  memberFlags(draft);
  return {
    memberLiveViewEnabled: draft.liveViewEnabled,
    memberHistoryEnabled: draft.historyEnabled,
    memberMediaEnabled: draft.mediaEnabled,
    memberTeleopEnabled: draft.teleopEnabled,
    memberMissionRunEnabled: draft.missionRunEnabled,
    memberRobotCommandEnabled: draft.robotCommandEnabled,
    memberWorkflowManageEnabled: draft.workflowManageEnabled,
    revision: policy.revision,
  };
}

export function memberUpdate(member: MemberPermissionView, draft: Flags): MemberUpdate {
  if (member.role !== 'MEMBER' || !Number.isSafeInteger(member.houseMemberId) || member.houseMemberId <= 0) {
    throw new Error('Invalid permission target');
  }
  checkRevision(member.revision);
  return { ...memberFlags(draft), revision: member.revision };
}

export function sameFlags(a: Flags, b: Flags) {
  return permissionKeys.every(key => a[key] === b[key]);
}

export function countFlags(row: Flags) {
  return permissionKeys.filter(key => row[key]).length;
}
