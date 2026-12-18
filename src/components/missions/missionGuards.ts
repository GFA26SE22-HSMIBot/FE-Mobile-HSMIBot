import type { MemberView } from '../../services/houseApi';
import type { Mission, Workflow } from '../../services/runtimeClient';

export function canManageMission(member: MemberView, granted: boolean, mission: Mission) {
  return member.status === 'ACTIVE' && (member.role === 'OWNER' ||
    (granted && member.role === 'MEMBER' && member.accountId != null &&
      member.accountId === mission.requestedByAccountId));
}
export function cancellable(mission: Mission) {
  return ['QUEUED', 'RUNNING', 'PAUSED'].includes(mission.status);
}
export function selectedWorkflow(id: number, detail: Workflow | null) {
  return id > 0 && detail?.workflowId === id ? detail : null;
}

export function cancelOutcome(mission: Mission, response?: Mission | null) {
  if (!response || response.id !== mission.id || response.houseId !== mission.houseId ||
      response.robotId !== mission.robotId) return 'unknown';
  if (response.status === 'CANCELLED') return 'cancelled';
  if (response.status === 'CANCEL_REQUESTED' || response.status === 'RECONCILING') return 'pending';
  return 'unknown';
}
