import assert from 'node:assert/strict';
import test from 'node:test';
import {
  fetchWithConnectivity,
  getBackendConnectivity,
  isAbortError,
  isGatewayOutageResponse,
  reportBackendReachable,
  reportNetworkFailure,
  reportServerOutage,
  resetBackendConnectivityForTest,
  subscribeBackendConnectivity,
} from '../src/services/backendConnectivity.ts';

test('isGatewayOutageResponse distinguishes reverse-proxy HTML 502/503/504 from JSON errors', () => {
  const htmlHeaders = new Headers({ 'content-type': 'text/html; charset=utf-8' });
  const jsonHeaders = new Headers({ 'content-type': 'application/json' });

  assert.equal(isGatewayOutageResponse({ status: 502, headers: htmlHeaders }), true);
  assert.equal(isGatewayOutageResponse({ status: 503, headers: htmlHeaders }), true);
  assert.equal(isGatewayOutageResponse({ status: 504, headers: htmlHeaders }), true);

  assert.equal(isGatewayOutageResponse({ status: 503, headers: jsonHeaders }), false);
  assert.equal(isGatewayOutageResponse({ status: 409, headers: jsonHeaders }), false);
  assert.equal(isGatewayOutageResponse({ status: 200, headers: jsonHeaders }), false);
});

test('2-level outage escalation starts as banner on first network failure and escalates to blocking', () => {
  resetBackendConnectivityForTest();
  const seenLevels: string[] = [];
  const unsubscribe = subscribeBackendConnectivity((state) => {
    seenLevels.push(state.level);
  });

  reportNetworkFailure();
  assert.equal(getBackendConnectivity().unavailable, true);
  assert.equal(getBackendConnectivity().level, 'banner');
  assert.equal(getBackendConnectivity().reason, 'network_error');

  reportNetworkFailure();
  assert.equal(getBackendConnectivity().level, 'blocking');
  assert.equal(getBackendConnectivity().consecutiveFailures, 2);

  reportBackendReachable();
  assert.equal(getBackendConnectivity().unavailable, false);
  assert.equal(getBackendConnectivity().level, 'none');
  assert.equal(getBackendConnectivity().consecutiveFailures, 0);

  reportServerOutage(502);
  assert.equal(getBackendConnectivity().unavailable, true);
  assert.equal(getBackendConnectivity().level, 'blocking');
  assert.equal(getBackendConnectivity().reason, 'server_unavailable');
  assert.equal(getBackendConnectivity().statusCode, 502);

  unsubscribe();
  assert.deepEqual(seenLevels, ['banner', 'blocking', 'none', 'blocking']);
});

test('isAbortError detects AbortError without treating normal errors as aborted', () => {
  const abortErr = new Error('aborted');
  abortErr.name = 'AbortError';
  assert.equal(isAbortError(abortErr), true);
  assert.equal(isAbortError(new Error('Network request failed')), false);
});

test('Expo cancellations on navigation cannot trigger a banner or overwrite a real outage', async (t) => {
  resetBackendConnectivityForTest();
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const controller = new AbortController();
  const seen: string[] = [];
  const unsubscribe = subscribeBackendConnectivity(({ level }) => seen.push(level));
  t.mock.method(globalThis, 'fetch', async (_url: string, init?: RequestInit) => {
    if (init?.signal) {
      controller.abort();
      throw new TypeError('Network request failed');
    }
    throw new Error('fetch failed: Fetch request has been canceled');
  });
  await assert.rejects(fetchWithConnectivity('/robots', { signal: controller.signal }), { name: 'AbortError' });
  await assert.rejects(fetchWithConnectivity('/missions'), { name: 'AbortError' });
  t.mock.timers.tick(10_000);
  assert.deepEqual(seen, []);
  reportServerOutage(503);
  await assert.rejects(fetchWithConnectivity('/alerts'), { name: 'AbortError' });
  t.mock.timers.tick(10_000);
  assert.deepEqual(seen, ['blocking']);
  assert.equal(getBackendConnectivity().consecutiveFailures, 1);
  unsubscribe();
});

test('a short interruption followed by a healthy response never emits an offline state', async (t) => {
  resetBackendConnectivityForTest();
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const seen: string[] = [];
  const unsubscribe = subscribeBackendConnectivity(({ level }) => seen.push(level));
  t.mock.method(globalThis, 'fetch', async (url: string) => {
    if (url === '/robots') throw new TypeError('Network request failed');
    if (url === '/missions') return new Response('Unavailable', { status: 502 });
    return new Response('{}');
  });
  await assert.rejects(fetchWithConnectivity('/robots'), /Network request failed/);
  assert.equal((await fetchWithConnectivity('/missions')).status, 502);
  t.mock.timers.tick(1_500);
  await fetchWithConnectivity('/alerts');
  t.mock.timers.tick(10_000);
  assert.deepEqual(seen, []);
  unsubscribe();
});

test('parallel failures count once, a sustained outage escalates, and a successful retry restores connectivity', async (t) => {
  resetBackendConnectivityForTest();
  t.mock.timers.enable({ apis: ['setTimeout'] });
  let online = false;
  t.mock.method(globalThis, 'fetch', async () => {
    if (!online) throw new TypeError('Network request failed');
    return new Response('{}');
  });
  await Promise.all(['/robots', '/missions', '/alerts'].map(url => assert.rejects(fetchWithConnectivity(url))));
  assert.equal(getBackendConnectivity().level, 'none');
  t.mock.timers.tick(2_000);
  assert.equal(getBackendConnectivity().level, 'banner');
  assert.equal(getBackendConnectivity().consecutiveFailures, 1);
  await assert.rejects(fetchWithConnectivity('/accounts/me'));
  t.mock.timers.tick(2_000);
  assert.equal(getBackendConnectivity().level, 'blocking');
  online = true;
  await fetchWithConnectivity('/accounts/me');
  assert.equal(getBackendConnectivity().level, 'none');
});

test('late failures cannot undo a recovery, but a new gateway outage still blocks', async (t) => {
  resetBackendConnectivityForTest();
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const delayed = Promise.withResolvers<Response>();
  t.mock.method(globalThis, 'fetch', async (url: string) => {
    if (url === '/slow') return delayed.promise;
    if (url === '/gateway') return new Response('Unavailable', { status: 503 });
    return new Response('{}');
  });
  const old = fetchWithConnectivity('/slow');
  await fetchWithConnectivity('/healthy');
  delayed.reject(new Error('Network request failed'));
  await assert.rejects(old);
  t.mock.timers.tick(5_000);
  assert.equal(getBackendConnectivity().level, 'none');
  await fetchWithConnectivity('/gateway');
  t.mock.timers.tick(2_000);
  assert.equal(getBackendConnectivity().level, 'blocking');
  assert.equal(getBackendConnectivity().statusCode, 503);
});

test('one failing feature triggers only one independent check and never replays the original action', async (t) => {
  resetBackendConnectivityForTest();
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const request = t.mock.method(globalThis, 'fetch', async () => { throw new TypeError('Network request failed'); });
  const probe = t.mock.fn(async () => new Response('{}'));
  await assert.rejects(fetchWithConnectivity('/missions', { method: 'POST' }, probe));
  await assert.rejects(fetchWithConnectivity('/robots/status', {}, probe));
  t.mock.timers.tick(2_000);
  await Promise.resolve();
  assert.equal(request.mock.callCount(), 2);
  assert.equal(probe.mock.callCount(), 1);
  assert.equal(getBackendConnectivity().level, 'none');
});

test('a timed-out confirmation reports a real interruption, but a stale check cannot undo recovery', async (t) => {
  resetBackendConnectivityForTest();
  t.mock.timers.enable({ apis: ['setTimeout'] });
  t.mock.method(globalThis, 'fetch', async () => { throw new TypeError('Network request failed'); });
  const probe = (signal: AbortSignal) => new Promise<Response>((_, reject) => {
    signal.addEventListener('abort', () => reject(new Error('Request cancelled')));
  });
  await assert.rejects(fetchWithConnectivity('/robots', {}, probe));
  t.mock.timers.tick(2_000);
  reportBackendReachable();
  t.mock.timers.tick(5_000);
  await Promise.resolve();
  assert.equal(getBackendConnectivity().level, 'none');
  await assert.rejects(fetchWithConnectivity('/robots', {}, probe));
  t.mock.timers.tick(2_000);
  t.mock.timers.tick(5_000);
  await Promise.resolve();
  assert.equal(getBackendConnectivity().level, 'banner');
});
