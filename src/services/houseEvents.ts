import { Client } from '@stomp/stompjs';
import { authStorage } from './authStorage';
import { getApiBaseUrl } from './apiConfig';

// A message is only a hint. Always get roles and alert contents through the
// authenticated API. Polling remains active for old servers and missed events.
export function watchHouseEvents(houseId: number, member: boolean, readAlerts: boolean,
  onPermissions: () => void, onAlerts: (locationUpdated: boolean) => void) {
  if (!member && !readAlerts) return () => {};
  let stopped = false;
  const socket = new Client({
    brokerURL: getApiBaseUrl().replace(/^http/, 'ws') + '/ws',
    reconnectDelay: 10000,
    connectionTimeout: 8000,
    heartbeatIncoming: 10000,
    heartbeatOutgoing: 10000,
    beforeConnect: async () => {
      const token = await authStorage.getAccessToken().catch(() => null);
      if (stopped || !token) { void socket.deactivate(); return; }
      socket.connectHeaders = { Authorization: 'Bearer ' + token };
    },
    onConnect: () => {
      if (stopped) return;
      const topic = '/topic/houses/' + houseId;
      if (member) socket.subscribe(topic + '/members', () => { if (!stopped) onPermissions(); });
      if (readAlerts) socket.subscribe(topic + '/alerts', message => {
        if (stopped) return;
        let locationUpdated = false;
        try {
          const event = JSON.parse(message.body);
          locationUpdated = event?.eventType === 'alert.updated' && event.data?.reason === 'LOCATION';
        } catch {
          // Still treat an unfamiliar message as a hint to poll the alert list.
        }
        onAlerts(locationUpdated);
      });
    },
  });
  socket.activate();
  return () => { stopped = true; void socket.deactivate({force:true}); };
}
