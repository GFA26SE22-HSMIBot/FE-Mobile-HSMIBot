import assert from 'node:assert/strict';
import test from 'node:test';
import {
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
