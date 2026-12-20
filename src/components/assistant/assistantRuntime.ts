import { assistantApi } from '../../services/assistantApi';
import { houseApi, type HouseDetail } from '../../services/houseApi';
import { mappingApi } from '../../services/mappingApi';
import { runtimeApi } from '../../services/runtimeApi';
import { RuntimeApiError, type Mission } from '../../services/runtimeClient';
import { canManageMission, cancellable } from '../missions/missionGuards';
import { catalog, sameActivity, stillValid, type Activity, type Plan } from './assistantGuide';

export class ReviewError extends Error {}

export async function placesForHouse(houseId: number, signal?: AbortSignal) {
  const map = await mappingApi.getMap(houseId, signal);
  if (map.houseId !== houseId || map.status !== 'READY') throw new ReviewError('map');
  const [zones, points] = await Promise.all([
    mappingApi.listZones(map.mapId, signal),
    mappingApi.listEndpoints(map.mapId, signal),
  ]);
  return catalog(map.mapId, zones, points);
}

export async function readActivity(
  houseId: number,
  robotId: number,
  history: boolean,
  signal?: AbortSignal,
): Promise<Activity> {
  try {
    const result = await assistantApi.activity(houseId, robotId, signal);
    const m = result?.mission;
    if (
      typeof result?.busy !== 'boolean' ||
      (m && (!result.busy || m.houseId !== houseId || m.robotId !== robotId))
    ) {
      throw new ReviewError('activity');
    }
    return { busy: result.busy, mission: history && m ? m : null };
  } catch (err) {
    // Older servers only expose mission history. Never request it without permission.
    if (!(err instanceof RuntimeApiError) || ![404, 405].includes(err.status)) throw err;
    if (!history) throw new ReviewError('legacy');
    const page = await runtimeApi.missions(houseId, 0, signal, { robotId, size: 10 });
    const mission = page.content.find(
      (m) =>
        m.robotId === robotId &&
        m.houseId === houseId &&
        ['QUEUED', 'RUNNING', 'PAUSED', 'CANCEL_REQUESTED', 'RECONCILING'].includes(m.status),
    );
    return { busy: !!mission, mission: mission ?? null };
  }
}

export function canStop(house: HouseDetail, mission: Mission, run: boolean) {
  const voice = ['VOICE_COMMAND', 'VOICE_TTS'].includes(mission.triggerType);
  return (
    mission.houseId === house.house.houseId &&
    cancellable(mission) &&
    canManageMission(house.membership, run || voice, mission)
  );
}

export async function validateAction(
  house: HouseDetail,
  robotId: number,
  history: boolean,
  expected?: Mission,
  plan?: Plan,
) {
  const id = house.house.houseId;
  const [statuses, activity, places, policy] = await Promise.all([
    runtimeApi.robotStatuses(id),
    readActivity(id, robotId, history).catch((err) => {
      // Before the activity endpoint, a confirmed prepare-only request still checks for conflicts.
      if (!expected && err instanceof ReviewError && err.message === 'legacy')
        return { busy: false, mission: null };
      throw err;
    }),
    plan ? placesForHouse(id) : null,
    house.membership.role === 'OWNER' ? null : houseApi.getMyPermissions(id),
  ]);
  if (house.membership.status !== 'ACTIVE' || (policy && !policy.memberRobotCommandEnabled))
    throw new ReviewError('access');
  if (!statuses.find((s) => s.robotId === robotId)?.online) throw new ReviewError('offline');
  if (!sameActivity(expected, activity)) throw new ReviewError('changed');
  if (plan && (!places || plan.robotId !== robotId || !stillValid(plan, places))) throw new ReviewError('map');
  if (
    expected &&
    (!history ||
      (policy && !policy.memberHistoryEnabled) ||
      !activity.mission ||
      !canStop(house, activity.mission, !!policy?.memberMissionRunEnabled))
  )
    throw new ReviewError('access');
}

export function guideError(err: unknown, vi: boolean) {
  if (
    (err instanceof RuntimeApiError && err.status === 403) ||
    (err instanceof ReviewError && err.message === 'access')
  )
    return vi
      ? 'Quyền của bạn đã thay đổi. Hãy kiểm tra lại với gia chủ.'
      : 'Your access has changed. Please check with the homeowner.';
  if (err instanceof ReviewError && err.message === 'offline')
    return vi
      ? 'Robot đang ngoại tuyến. Hãy kiểm tra nguồn điện và kết nối mạng của robot.'
      : 'The robot is offline. Check its power and network connection.';
  if (err instanceof ReviewError && err.message === 'changed')
    return vi
      ? 'Nhiệm vụ hiện tại đã thay đổi. Hãy kiểm tra lại trước khi tiếp tục.'
      : 'The current mission changed. Review it before continuing.';
  if (
    (err instanceof ReviewError && err.message === 'map') ||
    (err as { code?: string })?.code === 'ACTIVE_MAP_NOT_SET'
  )
    return vi
      ? 'Bản đồ đã thay đổi hoặc chưa sẵn sàng. Hãy kiểm tra lại các khu vực của nhà.'
      : 'The map changed or is not ready. Please review the available areas.';
  return vi
    ? 'Mình chưa kiểm tra được thông tin. Bạn thử lại nhé.'
    : 'I couldn’t check the details. Please try again.';
}
