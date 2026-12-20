import type { EndpointView, ZoneView } from '../../services/mappingApi';
import type { Mission } from '../../services/runtimeClient';

export type Action = 'patrol' | 'go' | 'inspect' | 'dock' | 'wait';
export type Place = { id: string; name: string; group?: string; key: string };
export type Catalog = { mapId: number; zones: Place[]; points: Place[]; dock?: Place; wait?: Place };
export type Activity = { busy: boolean; mission: Mission | null };
export type Plan = {
  action: Action;
  places: Place[];
  robotId: number;
  mapId: number;
  replace?: Mission;
};
export type Choice = { action: Action; query: string };
export const commandText = {
  patrol: 'Tuần tra',
  go: 'Đi đến',
  inspect: 'Kiểm tra',
  dock: 'Về trạm sạc',
  wait: 'Về điểm chờ',
};
export function actionName(action: Action, vi: boolean) {
  return vi
    ? commandText[action]
    : {
        patrol: 'Patrol',
        go: 'Go to',
        inspect: 'Check',
        dock: 'Return to dock',
        wait: 'Return to waiting point',
      }[action];
}

const fold = (value: string) =>
  value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/gi, 'd')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .replace(
      /\bphong ngu (?:so )?(mot|hai|\d+)\b/g,
      (_, n) => 'phong ngu ' + (n === 'mot' ? '1' : n === 'hai' ? '2' : n),
    );

// Only parse text already classified as a movement request, never a speaker message.
export function movement(value: string): Choice | null {
  const words = value.trim().split(/\s+/);
  const text = words.map(fold).join(' ');
  if (
    /\b(noi|phat|truyen|doc|speak|say|play audio)\b/.test(
      text.split(/\b(tuan tra|di den|di toi|kiem tra|patrol|go to|ve tram sac)\b/)[0],
    )
  )
    return null;
  if (/\b(ve tram sac|ve dock|return to dock)\b/.test(text)) return { action: 'dock', query: '' };
  if (/\b(ve diem cho|ve wait|return to wait)\b/.test(text)) return { action: 'wait', query: '' };
  const match =
    /\b(tuan tra|canh gioi|patrol|kiem tra|kiem sat|inspect|check|di den|di toi|den|toi|go to|navigate to)\b/g;
  // "Tôi muốn..." is a prefix, not the destination verb "tới".
  for (const hit of text.matchAll(match)) {
    const end = text.slice(0, hit.index! + hit[0].length).split(' ').length;
    if (hit[0] === 'toi' && !/^tới$/iu.test(words[end - 1])) continue;
    const action = /^(tuan tra|canh gioi|patrol)$/.test(hit[0])
      ? 'patrol'
      : /^(kiem tra|kiem sat|inspect|check)$/.test(hit[0])
        ? 'inspect'
        : 'go';
    const query = words
      .slice(end)
      .join(' ')
      .replace(/^(?:(?:tới|đến|khu vực|giúp mình|giúp tôi|the)\s+)+/iu, '')
      .replace(/[.?!,]+$/u, '')
      .replace(/(?:^|\s)(?:đi|nhé|nha|giúp mình|giúp tôi|please)$/iu, '')
      .trim();
    return { action, query };
  }
  return null;
}

export function catalog(mapId: number, zones: ZoneView[], endpoints: EndpointView[]): Catalog {
  const usable = zones.filter((z) => ['SPEED', 'FREE_SPEED'].includes(z.zoneType ?? '') && z.name?.trim());
  const points: Place[] = endpoints
    .filter((e) => e.name?.trim() && !e.navigationBlocked && e.endpointType !== 'EXIT')
    .map((e) => ({
      id: 'ENDPOINT:' + e.endpointId,
      name: e.name.trim(),
      key: e.endpointKey,
      group: usable.find((z) => z.zoneId === e.zoneId)?.name,
    }));
  const station = (key: string) => {
    const e = endpoints.find(
      (p) => p.endpointKey?.toUpperCase() === key && ['PARK', 'CHARGER'].includes(p.endpointType ?? ''),
    );
    return e && points.find((p) => p.id === 'ENDPOINT:' + e.endpointId);
  };
  return {
    mapId,
    points: points.filter((p) => !['EP_DOCK', 'EP_WAIT'].includes(p.key.toUpperCase())),
    dock: station('EP_DOCK'),
    wait: station('EP_WAIT'),
    zones: usable
      .filter((z) => {
        const stops = endpoints.filter((e) => e.zoneId === z.zoneId);
        return (
          stops.length > 0 &&
          stops.length <= 16 &&
          stops.every((e) => !e.navigationBlocked && e.endpointType === 'WAYPOINT')
        );
      })
      .map((z) => ({ id: 'ZONE:' + z.zoneId, name: z.name.trim(), key: z.zoneKey })),
  };
}

export function available(c: Catalog, action: Action): Place[] {
  if (action === 'patrol') return c.zones;
  if (action === 'dock') return c.dock ? [c.dock] : [];
  if (action === 'wait') return c.wait ? [c.wait] : [];
  return c.points;
}

// Rank possible typos without ever authorizing one as an exact destination.
function distance(a: string, b: string) {
  const row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let previous = row[0];
    row[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const diagonal = previous;
      previous = row[j];
      row[j] = Math.min(diagonal + Number(a[i - 1] !== b[j - 1]), row[j - 1] + 1, previous + 1);
    }
  }
  return row[b.length];
}

export function choices(places: Place[], query: string) {
  const q = fold(query);
  if (!q) return { kind: 'all', items: places } as const;
  const exact = places.filter((p) => fold(p.name) === q);
  if (exact.length) return { kind: exact.length === 1 ? 'exact' : 'many', items: exact } as const;
  const partial = places.filter((p) => fold(p.name).includes(q) || (p.group && fold(p.group) === q));
  if (partial.length) return { kind: partial.length === 1 ? 'suggest' : 'many', items: partial } as const;
  const similar =
    q.length >= 4 && q.length <= 100
      ? places.filter((p) => distance(fold(p.name), q) <= Math.min(2, Math.ceil(q.length / 8)))
      : [];
  return similar.length
    ? ({ kind: 'suggest', items: similar } as const)
    : ({ kind: 'missing', items: places } as const);
}

export function stillValid(plan: Plan, current: Catalog) {
  const list = available(current, plan.action);
  return (
    plan.mapId === current.mapId &&
    plan.places.length > 0 &&
    plan.places.length <= (plan.action === 'dock' || plan.action === 'wait' ? 1 : 12) &&
    new Set(plan.places.map((p) => p.id)).size === plan.places.length &&
    plan.places.every((p) =>
      list.some((row) => row.id === p.id && row.name === p.name && row.key === p.key && row.group === p.group),
    )
  );
}

export function sameActivity(expected: Mission | undefined, current: Activity) {
  if (!expected) return !current.busy && !current.mission;
  const m = current.mission;
  return !!(
    current.busy &&
    m &&
    m.id === expected.id &&
    m.robotId === expected.robotId &&
    m.houseId === expected.houseId &&
    m.name === expected.name &&
    m.requestedByAccountId === expected.requestedByAccountId &&
    ['RUNNING', 'QUEUED', 'PAUSED'].includes(m.status)
  );
}

export function selectedTarget(plan: Plan) {
  // Dock and wait commands resolve the designated station on the active map.
  if (plan.action === 'dock' || plan.action === 'wait') return {};
  return plan.places.length === 1
    ? { selectedOptionId: plan.places[0].id }
    : { selectedOptionIds: plan.places.map((p) => p.id) };
}

// A conversational answer can only propose a route. Dispatch always needs a fresh review.
export type PlacePrompt = {
  action: Action;
  mapId: number;
  items: Place[];
  all: Place[];
  suggestion?: boolean;
  prefix?: Place[];
  suffix?: Place[];
};

function splitPlaces(places: Place[], query: string) {
  // A homeowner may have named one place "Bếp và phòng ăn".
  if (places.some(p => fold(p.name) === fold(query))) return [query];
  return query.split(/\s*[,;→&]\s*|\s+(?:và sau đó|rồi đến|rồi tới|sau đó|tiếp theo|sau đấy|và|rồi|xong|va|roi|sau do|and then|then|and)\s+/iu)
    .map(part => part.trim().replace(/^(?:rồi |sau đó |và |and |then )?(?:đến |tới |khu vực |phòng số |the )?/iu, '').trim())
    .filter(Boolean);
}

export function resolveRoute(places: Place[], query: string) {
  const parts = splitPlaces(places, query);
  if (parts.length < 2) return null;
  const results = parts.map(part => choices(places, part));
  const exact = results.flatMap(match => match.kind === 'exact' ? match.items : []);
  const unresolved = results.findIndex(match => match.kind !== 'exact');
  if (parts.length > 12 || new Set(exact.map(p => p.id)).size !== exact.length)
    return { kind: 'invalid' } as const;
  if (unresolved === -1) return { kind: 'route', places: exact } as const;
  const issue = results[unresolved];
  const single = exact.length === parts.length - 1;
  const options = issue.items.filter(item => !exact.some(p => p.id === item.id));
  return {
    kind: 'clarify', name: parts[unresolved], single,
    options: single && options.length ? options : places,
    prefix: single ? exact.slice(0, unresolved) : [],
    suffix: single ? exact.slice(unresolved) : [],
  } as const;
}

export function answerPlaces(prompt: PlacePrompt, raw: string): Place[] | null {
  const text = fold(raw);
  const clean = raw.trim().replace(/^(?:(?:mình|tôi|em|tớ) )?(?:chọn |muốn |lấy |cho mình |cho tôi |i choose |i want )/iu, '')
    .replace(/[.?!]+$/u, '').replace(/\s+(?:nhé|nha|đi|giúp mình|giúp tôi|please)$/iu, '').trim();
  const q = fold(clean);
  const { all, items, suggestion } = prompt;
  if (!q) return null;
  if (/^(ca hai|ca 2|ca hai phong|ca hai khu vuc|both|both of them)$/.test(q))
    return items.length === 2 ? items : null;
  if (/^(tat ca|tat ca cac phong|tat ca khu vuc|all|all of them)$/.test(q))
    return items.length <= 12 ? items : null;
  if (/^(dung|dung roi|dong y|ok|okay|vang|yes|that one)$/.test(text))
    return suggestion && items.length === 1 ? items : null;
  const ordinal = /^(?:(?:cai|muc|vi tri|lua chon|khu vuc|phong|the) )?(?:(?:thu|so|number) )?(dau tien|nhat|mot|hai|ba|bon|first|second|third|fourth|\d{1,2})(?: one)?$/.exec(q);
  if (ordinal) {
    const numbers: Record<string, number> = { 'dau tien': 1, nhat: 1, mot: 1, hai: 2, ba: 3, bon: 4, first: 1, second: 2, third: 3, fourth: 4 };
    const place = items[(numbers[ordinal[1]] ?? Number(ordinal[1])) - 1];
    return place ? [place] : null;
  }
  const match = choices(all, clean);
  if (match.kind === 'exact') return match.items;
  const route = resolveRoute(all, clean);
  return route?.kind === 'route' ? route.places : null;
}

export function completeRoute(prompt: PlacePrompt, answer: Place[]) {
  const route = [...(prompt.prefix ?? []), ...answer, ...(prompt.suffix ?? [])];
  return route.length <= 12 && new Set(route.map(p => p.id)).size === route.length ? route : [];
}

export function missionReply(raw: string) {
  const q = fold(raw);
  if (/^(?:giu nguyen|tiep tuc|cu tiep tuc|tiep tuc nhiem vu|giu nhiem vu cu|khong huy|keep going|continue|keep current mission)$/.test(q)) return 'keep';
  if (/^(?:huy|dung|huy nhiem vu|dung nhiem vu|huy nhiem vu hien tai|huy nhiem vu cu|cancel mission|cancel current mission|stop mission)$/.test(q)
    && !/^đúng/iu.test(raw.trim())) return 'review-stop';
  return null;
}
