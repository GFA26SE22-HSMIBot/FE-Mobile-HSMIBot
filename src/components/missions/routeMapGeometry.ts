import type { RoutePlan, RouteSegment } from '../../services/runtimeClient';

export interface MapGeometryLike {
  resolution: number;
  originX: number;
  originY: number;
  width: number;
  height: number;
  originYaw?: number | null;
}

export interface RouteFrame {
  minX: number;
  minY: number;
  width: number;
  height: number;
  fromMap: boolean;
}

export const RULE_COLORS: Record<string, string> = {
  KEEP_OUT: '#E11D48',
  FREE_SPEED: '#0284C7',
  SPEED_LIMIT: '#D97706',
};

export const TARGET_STATUS_COLORS: Record<string, string> = {
  PLANNED: '#0284C7',
  PENDING: '#64748B',
  ACTIVE: '#0EA5E9',
  REACHED: '#16A34A',
  FAILED: '#DC2626',
  NOT_COMPLETED: '#F97316',
  CANCELLED: '#94A3B8',
  SKIPPED: '#A8A29E',
  BLOCKED: '#DC2626',
};

const YAW_EPSILON = 1e-4;

export function isRotatedMap(map?: Pick<MapGeometryLike, 'originYaw'> | null): boolean {
  return !!map?.originYaw && Math.abs(Number(map.originYaw)) > YAW_EPSILON;
}

/**
 * Computes the 2D drawing bounds in metres.
 * Aligns 1:1 with the raster map when valid non-rotated metadata exists,
 * otherwise wraps planned points and zone polygons tightly.
 */
export function routeFrame(
  plan: RoutePlan,
  map?: MapGeometryLike | null,
  extra: number[][] = [],
): RouteFrame {
  if (
    map &&
    !isRotatedMap(map) &&
    map.resolution > 0 &&
    map.width > 0 &&
    map.height > 0
  ) {
    return {
      minX: map.originX,
      minY: map.originY,
      width: map.width * map.resolution,
      height: map.height * map.resolution,
      fromMap: true,
    };
  }

  const points = [
    ...plan.targets.map((t) => [t.x, t.y]),
    ...plan.policies.flatMap((p) => (Array.isArray(p.polygon) ? p.polygon : [])),
    ...extra,
  ].filter((p) => Array.isArray(p) && p.length >= 2 && Number.isFinite(p[0]) && Number.isFinite(p[1]));

  if (!points.length) {
    return { minX: -1, minY: -1, width: 2, height: 2, fromMap: false };
  }

  const xs = points.map((p) => p[0]);
  const ys = points.map((p) => p[1]);
  const pad = 0.5;
  const minX = Math.min(...xs) - pad;
  const minY = Math.min(...ys) - pad;
  return {
    minX,
    minY,
    width: Math.max(0.5, Math.max(...xs) + pad - minX),
    height: Math.max(0.5, Math.max(...ys) + pad - minY),
    fromMap: false,
  };
}

/** World coords (ROS +y up) -> SVG viewport coords (+y down). */
export function toSvg(frame: RouteFrame, x: number, y: number): { x: number; y: number } {
  return {
    x: x - frame.minX,
    y: frame.minY + frame.height - y,
  };
}

export function svgPoints(frame: RouteFrame, points: number[][]): string {
  return points
    .filter((p) => Array.isArray(p) && p.length >= 2 && Number.isFinite(p[0]) && Number.isFinite(p[1]))
    .map(([x, y]) => {
      const p = toSvg(frame, x, y);
      return `${p.x.toFixed(3)},${p.y.toFixed(3)}`;
    })
    .join(' ');
}

export function buildRouteSegments(plan: RoutePlan): RouteSegment[] {
  if (Array.isArray(plan.segments) && plan.segments.length > 0) {
    return plan.segments.filter((s) => s.fromSeq != null && s.toSeq != null);
  }
  const ordered = [...plan.targets].sort((a, b) => a.seq - b.seq);
  const derived: RouteSegment[] = [];
  for (let i = 0; i < ordered.length - 1; i++) {
    derived.push({
      fromSeq: ordered[i].seq,
      toSeq: ordered[i + 1].seq,
      crossesPolicyIds: [],
      approximation: 'STRAIGHT_LINE',
    });
  }
  return derived;
}

/**
 * Computes triangle vertices for a small direction arrowhead at the midpoint of segment (ax, ay) -> (bx, by).
 * Returns null if the segment is too short to display an arrow cleanly.
 */
export function segmentArrowPoints(
  ax: number,
  ay: number,
  bx: number,
  by: number,
  size: number,
): string | null {
  const dx = bx - ax;
  const dy = by - ay;
  const len = Math.hypot(dx, dy);
  if (!Number.isFinite(len) || len < size * 2.8) return null;
  const ux = dx / len;
  const uy = dy / len;
  const px = -uy;
  const py = ux;
  const mx = (ax + bx) / 2;
  const my = (ay + by) / 2;
  const tipX = mx + ux * size * 0.7;
  const tipY = my + uy * size * 0.7;
  const baseX = mx - ux * size * 0.5;
  const baseY = my - uy * size * 0.5;
  const halfW = size * 0.52;
  const p1 = `${tipX.toFixed(3)},${tipY.toFixed(3)}`;
  const p2 = `${(baseX + px * halfW).toFixed(3)},${(baseY + py * halfW).toFixed(3)}`;
  const p3 = `${(baseX - px * halfW).toFixed(3)},${(baseY - py * halfW).toFixed(3)}`;
  return `${p1} ${p2} ${p3}`;
}

export type RouteMapLegendKind =
  | 'stop_reached'
  | 'stop_active'
  | 'stop_pending'
  | 'stop_failed'
  | 'route_planned'
  | 'route_live'
  | 'route_traveled'
  | 'robot_pose'
  | 'zone_normal'
  | 'zone_slow'
  | 'zone_restricted';

export interface RouteMapLegendItem {
  kind: RouteMapLegendKind;
  label: string;
}

export interface RouteMapLegendSection {
  id: 'stops' | 'paths' | 'zones';
  title: string;
  items: RouteMapLegendItem[];
}

export interface RouteMapLegendCopy {
  triggerLabel: string;
  triggerAccessibilityLabel: string;
  title: string;
  subtitle: string;
  closeAccessibilityLabel: string;
  loadingLabel: string;
  sections: RouteMapLegendSection[];
}

export function getRouteMapLegendCopy(vi: boolean): RouteMapLegendCopy {
  return {
    triggerLabel: vi ? 'Chú thích' : 'Legend',
    triggerAccessibilityLabel: vi ? 'Xem chú thích bản đồ' : 'View map legend',
    title: vi ? 'Chú thích bản đồ' : 'Map Legend',
    subtitle: vi
      ? 'Số 1, 2, 3... trên bản đồ tương ứng với thứ tự các điểm bên dưới.'
      : 'Numbers 1, 2, 3... on the map match the stop order listed below.',
    closeAccessibilityLabel: vi ? 'Đóng chú thích' : 'Close legend',
    loadingLabel: vi ? 'Đang tải bản đồ...' : 'Loading map...',
    sections: [
      {
        id: 'stops',
        title: vi ? 'Thứ tự các điểm đến' : 'Stop Markers',
        items: [
          {
            kind: 'stop_reached',
            label: vi ? 'Điểm Robot đã đến' : 'Stop reached',
          },
          {
            kind: 'stop_active',
            label: vi ? 'Điểm đang đến hoặc sắp đến' : 'Current or upcoming stop',
          },
          {
            kind: 'stop_pending',
            label: vi ? 'Điểm đang chờ hoặc đã bỏ qua' : 'Pending or skipped stop',
          },
          {
            kind: 'stop_failed',
            label: vi
              ? 'Điểm không đến được (có vật cản hoặc sự cố)'
              : 'Could not reach (obstacle or issue)',
          },
        ],
      },
      {
        id: 'paths',
        title: vi ? 'Đường đi & Vị trí Robot' : 'Path & Robot',
        items: [
          {
            kind: 'route_planned',
            label: vi ? 'Hướng di chuyển dự kiến theo thứ tự' : 'Planned route direction in order',
          },
          {
            kind: 'route_live',
            label: vi ? 'Đường Robot đang đi lúc này' : 'Live path robot is taking',
          },
          {
            kind: 'route_traveled',
            label: vi ? 'Đường Robot đã đi qua' : 'Path already traveled',
          },
          {
            kind: 'robot_pose',
            label: vi ? 'Vị trí và hướng quay hiện tại của Robot' : 'Current robot position and direction',
          },
        ],
      },
      {
        id: 'zones',
        title: vi ? 'Các khu vực trong nhà' : 'Home Zones',
        items: [
          {
            kind: 'zone_normal',
            label: vi ? 'Khu vực đi tốc độ bình thường' : 'Normal speed area',
          },
          {
            kind: 'zone_slow',
            label: vi ? 'Khu vực Robot tự đi chậm lại' : 'Slow-speed area',
          },
          {
            kind: 'zone_restricted',
            label: vi ? 'Khu vực cấm Robot đi vào' : 'No-go area',
          },
        ],
      },
    ],
  };
}
