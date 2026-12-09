import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ANGULAR_FALLBACK_MAX,
  ANGULAR_MIN,
  ANGULAR_STEP,
  DEFAULT_ANGULAR_SPEED,
  DEFAULT_LINEAR_SPEED,
  SPEED_FALLBACK_MAX,
  SPEED_MIN,
  SPEED_STEP,
  clampSpeed,
  radToDegPerSec,
  ratioFromSpeed,
  speedFromRatio,
} from '../src/services/teleopSpeed.ts';

test('clampSpeed clamps to bounds and snaps to step', () => {
  assert.equal(clampSpeed(0.01, SPEED_MIN, SPEED_FALLBACK_MAX, SPEED_STEP), 0.05);
  assert.equal(clampSpeed(0.99, SPEED_MIN, SPEED_FALLBACK_MAX, SPEED_STEP), 0.20);
  assert.equal(clampSpeed(0.146, SPEED_MIN, SPEED_FALLBACK_MAX, SPEED_STEP), 0.15);
  assert.equal(clampSpeed(0.324, ANGULAR_MIN, ANGULAR_FALLBACK_MAX, ANGULAR_STEP), 0.30);
  assert.equal(clampSpeed(0.326, ANGULAR_MIN, ANGULAR_FALLBACK_MAX, ANGULAR_STEP), 0.35);
});

test('ratioFromSpeed and speedFromRatio convert cleanly across slider track', () => {
  assert.equal(ratioFromSpeed(SPEED_MIN, SPEED_MIN, SPEED_FALLBACK_MAX), 0);
  assert.equal(ratioFromSpeed(SPEED_FALLBACK_MAX, SPEED_MIN, SPEED_FALLBACK_MAX), 1);
  assert.ok(Math.abs(ratioFromSpeed(0.125, 0.05, 0.20) - 0.5) < 1e-9);

  assert.equal(speedFromRatio(-0.5, SPEED_MIN, SPEED_FALLBACK_MAX, SPEED_STEP), 0.05);
  assert.equal(speedFromRatio(1.5, SPEED_MIN, SPEED_FALLBACK_MAX, SPEED_STEP), 0.20);
  assert.equal(speedFromRatio(0.5, SPEED_MIN, SPEED_FALLBACK_MAX, SPEED_STEP), 0.13);
  assert.equal(speedFromRatio(0.5, ANGULAR_MIN, ANGULAR_FALLBACK_MAX, ANGULAR_STEP), 0.30);
});

test('radToDegPerSec converts default angular bounds to human degrees per second', () => {
  assert.equal(radToDegPerSec(DEFAULT_ANGULAR_SPEED), 20);
  assert.equal(radToDegPerSec(ANGULAR_MIN), 6);
  assert.equal(radToDegPerSec(ANGULAR_FALLBACK_MAX), 29);
  assert.equal(DEFAULT_LINEAR_SPEED, 0.15);
});
