export const SPEED_MIN = 0.05;
export const SPEED_FALLBACK_MAX = 0.20;
export const SPEED_HARD_CEILING = 0.50;
export const SPEED_STEP = 0.01;
export const DEFAULT_LINEAR_SPEED = 0.15;

export const ANGULAR_MIN = 0.10;
export const ANGULAR_FALLBACK_MAX = 0.50;
export const ANGULAR_HARD_CEILING = 0.80;
export const ANGULAR_STEP = 0.05;
export const DEFAULT_ANGULAR_SPEED = 0.35;

export function round2(value: number): number {
  const rounded = Math.round(value * 100) / 100;
  return rounded === 0 ? 0 : rounded;
}

export function clampSpeed(value: number, min: number, max: number, step: number): number {
  if (!Number.isFinite(value) || max <= min) return round2(min);
  const clamped = Math.min(Math.max(value, min), max);
  if (step <= 0) return round2(clamped);
  const steps = Math.round((clamped - min) / step);
  const snapped = Math.min(Math.max(min + steps * step, min), max);
  return round2(snapped);
}

export function ratioFromSpeed(value: number, min: number, max: number): number {
  if (!Number.isFinite(value) || max <= min) return 0;
  return Math.min(Math.max((value - min) / (max - min), 0), 1);
}

export function speedFromRatio(ratio: number, min: number, max: number, step: number): number {
  const r = Number.isFinite(ratio) ? Math.min(Math.max(ratio, 0), 1) : 0;
  return clampSpeed(min + r * (max - min), min, max, step);
}

export function radToDegPerSec(rad: number): number {
  if (!Number.isFinite(rad)) return 0;
  return Math.round((rad * 180) / Math.PI);
}
