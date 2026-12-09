import { authApi } from './authApi';
import { RuntimeApiError } from './runtimeClient';

export interface TeleopCommandPayload {
  linearX: number;
  angularZ: number;
  robotId?: number | null;
  sessionId: string;
  sequence: number;
}

export interface TeleopCommandResult {
  queued: boolean;
  robotId: number;
  sessionId: string;
  sequence: number;
  linearX: number;
  angularZ: number;
}

function unwrap<T>(json: any): T {
  return (json && typeof json === 'object' && 'data' in json ? json.data : json) as T;
}

export const teleopApi = {
  async sendCommand(houseId: number, payload: TeleopCommandPayload, signal?: AbortSignal): Promise<TeleopCommandResult> {
    const res = await authApi.authFetch(`/api/houses/${houseId}/teleop`, {
      method: 'POST',
      signal,
      body: JSON.stringify({
        linearX: payload.linearX,
        angularZ: payload.angularZ,
        robotId: payload.robotId ?? null,
        sessionId: payload.sessionId,
        sequence: payload.sequence,
      }),
    });

    const json = await res.json().catch(() => null);
    if (!res.ok) {
      const code = json?.code as string | undefined;
      let msg = json?.message as string | undefined;
      if (code === 'ROBOT_BUSY' || res.status === 409) {
        msg = 'Robot đang bận thực hiện chuyến tuần tra tự động.';
      } else if (code === 'TELEOP_FRAME_STALE') {
        msg = 'Tín hiệu điều khiển hơi chậm, vui lòng bấm giữ lại.';
      } else if (code === 'HOUSE_ACCESS_DENIED' || res.status === 403) {
        msg = 'Bạn chưa có quyền điều khiển Robot.';
      }
      throw new RuntimeApiError(msg || 'Không thể gửi lệnh điều khiển Robot.', res.status, code);
    }

    return unwrap<TeleopCommandResult>(json);
  },
};
