import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Keyboard } from 'react-native';
import type { HouseDetail } from '../../services/houseApi';
import { runtimeApi } from '../../services/runtimeApi';
import type { Mission, Robot, RobotStatus } from '../../services/runtimeClient';
import { toast } from '../common/ToastHost';
import { cancelOutcome } from '../missions/missionGuards';
import { isGreeting, localAssistantReply } from './assistantCommandHelpers';
import {
  actionName,
  answerPlaces,
  completeRoute,
  missionReply,
  resolveRoute,
  type PlacePrompt,
  available,
  choices,
  movement,
  type Action,
  type Activity,
  type Catalog,
  type Place,
  type Plan,
} from './assistantGuide';
import {
  canStop,
  guideError,
  placesForHouse,
  readActivity,
  ReviewError,
  validateAction,
} from './assistantRuntime';

type Picker = PlacePrompt;
type Review =
  { kind: 'stop'; mission: Mission } | { kind: 'start'; plan: Plan } | { kind: 'detail'; mission: Mission };
type Input = 'VOICE' | 'TEXT';
interface Options {
  house: HouseDetail | null;
  vi: boolean;
  history: boolean;
  run: boolean;
  statuses?: RobotStatus[];
  online: boolean;
  enabled: boolean;
  sending: boolean;
  refresh: () => Promise<void>;
  retry: () => void;
  say: (text: string) => void;
  stopReading: () => void;
  reply: (text: string, answer: string, type: Input) => Promise<void>;
  send: (plan: Plan) => Promise<void>;
  waitForStop: (mission: Mission) => Promise<void>;
  legacy: (text: string, type: Input) => Promise<void>;
}

const terminal = ['CANCELLED', 'CANCELED', 'FAILED', 'COMPLETED', 'SUCCEEDED'];
const busyText = (vi: boolean) =>
  vi
    ? 'Mình đang làm nhiệm vụ và chưa thể nhận yêu cầu mới. Bạn thử lại khi nhiệm vụ hoàn tất nhé.'
    : 'I’m busy with a mission. Please try again when it finishes.';
export function useAssistantGuide(o: Options) {
  const { house, vi, history, run, online, enabled } = o;
  const houseId = house?.house.houseId;
  const name = house?.membership.displayName?.trim().split(/\s+/).pop();
  const hello = (vi ? 'Xin chào' : 'Hello') + (name ? ' ' + name : '') + '!';
  const [robots, setRobots] = useState<Robot[]>([]);
  const [selected, setSelected] = useState<number>();
  const robot = robots.find((r) => r.robotId === selected) ?? (robots.length === 1 ? robots[0] : undefined);
  const robotId = robot?.robotId;
  const status = o.statuses?.find((s) => s.robotId === robotId);
  const [activity, setActivity] = useState<Activity>();
  const [picker, setPicker] = useState<Picker>();
  const [review, setReview] = useState<Review>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [offered, setOffered] = useState<number>();
  const [tracked, setTracked] = useState<number>();
  const [finished, setFinished] = useState<Mission>();
  const [loadError, setLoadError] = useState(false);
  const guard = useRef(false);
  const mounted = useRef(true);
  const sequence = useRef(0);
  const poll = useRef<AbortController | null>(null);
  const t = (a: string, b: string) => (vi ? a : b);
  const active = history ? activity?.mission : null;
  const allowed = (m: Mission) => !!house && history && canStop(house, m, run);
  const canCancel = !!active && allowed(active);
  const connected = !!robotId && online && status?.robotId === robotId && status.online;
  const sayRef = useRef(o.say);
  sayRef.current = o.say;

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      poll.current?.abort();
      sequence.current++;
    };
  }, []);
  const reset = () => {
    setPicker(undefined);
    setReview(undefined);
    setOffered(undefined);
    setInfo('');
    setError('');
    setTracked(undefined);
    setFinished(undefined);
  };
  const loadRobots = useCallback(
    async (signal?: AbortSignal) => {
      if (!enabled || !houseId) return;
      try {
        const list = await runtimeApi.robots(houseId, signal);
        if (!signal?.aborted && mounted.current) {
          setRobots(list.filter((r) => r.houseId === houseId));
          setLoadError(false);
        }
      } catch {
        if (!signal?.aborted && mounted.current) setLoadError(true);
      }
    },
    [houseId, enabled],
  );
  useEffect(() => {
    const c = new AbortController();
    void loadRobots(c.signal);
    return () => c.abort();
  }, [loadRobots]);
  const sync = useCallback(async () => {
    if (!houseId || !robotId || !enabled || AppState.currentState !== 'active') return;
    const id = ++sequence.current;
    poll.current?.abort();
    const c = new AbortController();
    poll.current = c;
    try {
      const a = await readActivity(houseId, robotId, history, c.signal);
      if (c.signal.aborted || id !== sequence.current) return;
      setActivity(a);
      setLoadError(false);
      if (history && tracked && a.mission?.id !== tracked) {
        const end = await runtimeApi.mission(tracked, c.signal);
        if (
          c.signal.aborted ||
          end.houseId !== houseId ||
          end.robotId !== robotId ||
          end.id !== tracked ||
          !terminal.includes(end.status)
        )
          return;
        setTracked(undefined);
        if (!a.busy) {
          setFinished(end);
          sayRef.current(
            ['COMPLETED', 'SUCCEEDED'].includes(end.status)
              ? vi
                ? 'Mình đã hoàn thành nhiệm vụ. Bạn muốn mình làm gì tiếp theo?'
                : 'Mission complete. What would you like to do next?'
              : end.status === 'FAILED'
                ? vi
                  ? 'Mình chưa thể hoàn thành nhiệm vụ này.'
                  : 'I couldn’t finish this mission.'
                : vi
                  ? 'Nhiệm vụ đã dừng.'
                  : 'The mission has stopped.',
          );
        }
      }
    } catch (err) {
      if (c.signal.aborted || id !== sequence.current) return;
      setActivity(undefined);
      setLoadError(!(err instanceof ReviewError && err.message === 'legacy'));
    }
  }, [enabled, history, houseId, robotId, tracked, vi]);
  useEffect(() => {
    if (!enabled || !robotId || busy || o.sending) return;
    void sync();
    const timer = setInterval(sync, 6000);
    return () => {
      clearInterval(timer);
      poll.current?.abort();
    };
  }, [sync, busy, o.sending, enabled, robotId]);

  const refresh = async () => {
    await Promise.all([o.refresh(), loadRobots(), sync()]);
  };
  const start = () => {
    if (!houseId || !house || !enabled || guard.current || o.sending) return false;
    Keyboard.dismiss();
    o.stopReading();
    guard.current = true;
    setBusy(true);
    setError('');
    setInfo('');
    poll.current?.abort();
    sequence.current++;
    return true;
  };
  const done = () => {
    guard.current = false;
    if (mounted.current) setBusy(false);
  };

  function open(review: Review) {
    Keyboard.dismiss();
    setReview(review);
    setError('');
    if (review.kind === 'start') {
      const { plan } = review;
      const target = plan.places.map((p) => p.name).join(', ');
      o.say(
        plan.replace
          ? t(
              'Hủy nhiệm vụ hiện tại và bắt đầu yêu cầu mới?',
              'Stop the current mission and start the new request?',
            )
          : plan.action === 'dock'
            ? t('Bạn muốn mình về trạm sạc ngay bây giờ?', 'Return to the dock now?')
            : actionName(plan.action, vi) + ' ' + target + ' ' + t('ngay bây giờ?', 'now?'),
      );
    } else if (review.kind === 'stop')
      o.say(t('Bạn muốn mình hủy nhiệm vụ hiện tại?', 'Cancel the current mission?'));
  }
  const choose = (places: Place[], source = picker, current = activity) => {
    if (!source || !robotId || !places.length) return;
    places = completeRoute(source, places);
    if (!places.length) {
      setInfo(t('Chọn tối đa 12 địa điểm khác nhau nhé.', 'Choose up to 12 different places.'));
      return;
    }
    if (current?.busy && (!current.mission || !allowed(current.mission))) {
      setInfo(busyText(vi));
      return;
    }
    open({
      kind: 'start',
      plan: {
        action: source.action,
        places,
        robotId,
        mapId: source.mapId,
        replace: current?.mission ?? undefined,
      },
    });
  };
  function instructions(action: Action, c: Catalog, query: string) {
    const all = available(c, action);
    const match = choices(all, query);
    const next: Picker = { action, all, items: match.items, mapId: c.mapId, suggestion: match.kind === 'suggest' };
    if (!all.length) {
      const missing =
        action === 'dock'
          ? t('Nhà mình chưa có trạm sạc trên bản đồ.', 'There is no docking station on this map.')
          : action === 'patrol'
            ? t('Nhà mình chưa có khu vực để tuần tra.', 'No patrol areas are available.')
            : t('Chưa có điểm đến phù hợp.', 'No destinations are available.');
      return {
        message:
          missing + t(' Gia chủ có thể thiết lập trên web.', ' The homeowner can set this up on the web.'),
      };
    }
    const prompt =
      action === 'patrol'
        ? t('Bạn muốn mình tuần tra khu vực nào?', 'Which area should I patrol?')
        : action === 'inspect'
          ? t('Bạn muốn mình kiểm tra vị trí nào?', 'Which place should I check?')
          : t('Bạn muốn mình đi đến đâu?', 'Where should I go?');
    const route = resolveRoute(all, query);
    if (route?.kind === 'invalid') return { next, message: t(
      'Hãy chọn tối đa 12 địa điểm khác nhau theo thứ tự bạn muốn.',
      'Please choose up to 12 different places in the order you want.',
    ) };
    if (route?.kind === 'route') return {
      next: { ...next, items: route.places }, auto: true,
      message: t('Mình sẽ đi theo thứ tự này nếu bạn xác nhận. ', 'Please confirm this order. ') +
        route.places.map(p => p.name).join(' → '),
    };
    if (route?.kind === 'clarify') return {
      next: { ...next, items: route.options, prefix: route.prefix, suffix: route.suffix },
      message: route.single ? (vi
        ? 'Mình chưa xác định được “' + route.name + '”. Bạn chọn địa điểm thay thế nhé. Mình sẽ giữ thứ tự các nơi còn lại.'
        : 'I couldn’t identify “' + route.name + '”. Choose a replacement. I’ll keep the other stops in order.')
        : t('Có vài nơi mình chưa xác định được. Bạn chọn lại cả lộ trình nhé.',
            'Some places are unclear. Please select the entire route again.'),
    };
    if (match.kind === 'exact' || action === 'dock' || action === 'wait')
      return {
        next,
        auto: true,
        message: t(
          'Bạn kiểm tra lại yêu cầu trước khi mình bắt đầu nhé.',
          'Please review the request before I start.',
        ),
      };
    if (match.kind === 'missing')
      return {
        next,
        message:
          (vi
            ? 'Mình không tìm thấy “' + query + '” trong nhà. '
            : 'I couldn’t find “' + query + '” in this home. ') + prompt,
      };
    if (match.kind === 'suggest')
      return {
        next,
        message: vi
          ? 'Mình không tìm thấy đúng tên “' + query + '”. Bạn muốn chọn ' + match.items[0].name + ' không?'
          : 'No exact match for “' + query + '”. Did you mean ' + match.items[0].name + '?',
      };
    return {
      next,
      message:
        (match.kind === 'many' ? t('Mình tìm thấy vài vị trí phù hợp. ', 'I found several matches. ') : '') +
        prompt,
    };
  }

  const ask = async (text: string, type: Input = 'TEXT', action?: Action) => {
    const raw = text.trim();
    if (!raw || !houseId || review || !start()) return;
    if (!robotId) {
      try {
        await o.reply(
          raw,
          (isGreeting(raw) ? hello + ' ' : '') +
            (robots.length > 1
              ? t('Bạn hãy chọn robot để tiếp tục.', 'Choose a robot to continue.')
              : t(
                  'Mình chưa tìm thấy robot trong nhà. Bạn thử kiểm tra lại nhé.',
                  'No robot found in this home. Please check the connection.',
                )),
          type,
        );
      } finally {
        done();
      }
      return;
    }
    const greet = !action && isGreeting(raw);
    const local = !action && !greet ? localAssistantReply(raw, vi) : null;
    let request = action
      ? { action, query: '' }
      : greet
        ? { action: 'patrol' as const, query: '' }
        : !local
          ? movement(raw)
          : null;
    const decision = !action && !greet && active && canCancel ? missionReply(raw) : null;
    if (decision && active) {
      try {
        setPicker(undefined);
        setOffered(undefined);
        if (decision === 'keep') {
          await o.reply(raw, t('Mình sẽ tiếp tục nhiệm vụ hiện tại.', 'I’ll keep the current mission running.'), type);
        } else {
          await o.reply(raw, t('Bạn kiểm tra nhiệm vụ và xác nhận hủy nhé.', 'Please review the mission before cancelling.'), type);
          if (mounted.current) open({ kind: 'stop', mission: active });
        }
      } finally { done(); }
      return;
    }
    const follow = !request && local && picker ? answerPlaces(picker, raw) : null;
    if (follow && picker) request = { action: picker.action, query: raw };
    else if (!request && local && picker && (choices(picker.all, raw).kind !== 'missing' || resolveRoute(picker.all, raw)?.kind === 'clarify'))
      request = { action: picker.action, query: raw };
    setPicker(undefined);
    setOffered(undefined);
    setFinished(undefined);
    try {
      if (!request) {
        if (local) await o.reply(raw, local, type);
        else await o.legacy(raw, type);
        return;
      }
      const current = await readActivity(houseId, robotId, history).catch((err) => {
        if (err instanceof ReviewError && err.message === 'legacy') return undefined;
        throw err;
      });
      if (!mounted.current) return;
      setActivity(current);
      const prefix = greet ? hello + ' ' : '';
      if (current?.busy && (greet || !current.mission || !allowed(current.mission))) {
        const mayStop = connected && current.mission && allowed(current.mission);
        if (mayStop) setOffered(current.mission?.id);
        const answer = !connected
          ? guideError(new ReviewError('offline'), vi)
          : mayStop
            ? t(
                'Mình đang có nhiệm vụ. Bạn muốn mình tiếp tục hay hủy nhiệm vụ này để nhận yêu cầu mới?',
                'I have a mission. Should I keep going or cancel it to take a new request?',
              )
            : busyText(vi);
        await o.reply(raw, prefix + answer, type);
        return;
      }
      const catalog = await placesForHouse(houseId);
      if (!mounted.current) return;
      if (follow && picker) {
        const fresh = available(catalog, picker.action);
        const route = completeRoute(picker, follow);
        if (!route.length || picker.mapId !== catalog.mapId || !route.every(p => fresh.some(
          x => x.id === p.id && x.key === p.key && x.name === p.name && x.group === p.group))) {
          setPicker({ action: picker.action, all: fresh, items: fresh, mapId: catalog.mapId });
          await o.reply(raw, t('Hãy kiểm tra và chọn lại các địa điểm trên bản đồ hiện tại.',
            'Please choose the places again on the current map.'), type);
          return;
        }
        setPicker(picker);
        await o.reply(raw, t('Bạn xác nhận lộ trình này nhé. ', 'Please confirm this route. ') +
          route.map(p => p.name).join(' → '), type);
        if (mounted.current) choose(follow, picker, current);
        return;
      }
      const { next, auto, message } = instructions(request.action, catalog, request.query);
      const offline = connected
        ? ''
        : t(
            'Robot đang ngoại tuyến. Bạn có thể xem các địa điểm trong lúc chờ kết nối. ',
            'The robot is offline. You can browse places while you wait. ',
          );
      setPicker(next);
      await o.reply(raw, prefix + offline + message, type);
      if (next && auto && mounted.current) choose(next.items, next, current);
    } catch (err) {
      if (!mounted.current) return;
      if ((err as { status?: number })?.status === 403) o.retry();
      await o.reply(raw, (greet ? hello + ' ' : '') + guideError(err, vi), type);
      setLoadError(true);
    } finally {
      done();
    }
  };
  const close = () => {
    if (!guard.current) {
      o.stopReading();
      if (review?.kind === 'start' && (review.plan.replace || ['dock', 'wait'].includes(review.plan.action))) {
        setPicker(undefined);
      }
      setReview(undefined);
      setError('');
    }
  };
  const confirm = async () => {
    if (!review || review.kind === 'detail' || !house || !robotId || !connected || !start()) return;
    try {
      const plan = review.kind === 'start' ? review.plan : undefined;
      const expected = review.kind === 'stop' ? review.mission : review.plan.replace;
      // Movement is checked inside the dispatch path, immediately before the first command.
      if (!plan) await validateAction(house, robotId, history, expected);
      if (!mounted.current || AppState.currentState !== 'active') return;
      if (plan) {
        setReview(undefined);
        setPicker(undefined);
        setFinished(undefined);
        await o.send(plan);
      } else if (expected) {
        const res = await runtimeApi.cancel(expected.id);
        if (!mounted.current) return;
        const result = cancelOutcome(expected, res);
        if (result === 'unknown') throw new ReviewError('changed');
        if (result === 'pending') {
          setInfo(t('Đang chờ robot dừng…', 'Waiting for the robot to stop…'));
          await o.waitForStop(expected);
        }
        if (!mounted.current) return;
        setTracked(undefined);
        setInfo('');
        setActivity(undefined);
        setFinished(undefined);
        setReview(undefined);
        setPicker(undefined);
        toast.success(t('Đã hủy nhiệm vụ.', 'Mission cancelled.'));
        await o.reply(
          t('Hủy nhiệm vụ hiện tại', 'Cancel current mission'),
          t(
            'Mình đã dừng nhiệm vụ. Bạn muốn mình làm gì tiếp theo?',
            'I stopped the mission. What would you like to do next?',
          ),
          'TEXT',
        );
      }
    } catch (err) {
      if (!mounted.current) return;
      if (
        (err as { status?: number })?.status === 403 ||
        (err instanceof ReviewError && err.message === 'access')
      )
        o.retry();
      setInfo('');
      setError(
        err instanceof ReviewError
          ? guideError(err, vi)
          : t(
              'Chưa xác nhận được kết quả. Hãy kiểm tra lại trạng thái robot trước khi thử lại.',
              'I couldn’t confirm the result. Check the robot before trying again.',
            ),
      );
    } finally {
      done();
    }
  };
  const keep = async () => {
    if (!active || !start()) return;
    try {
      setOffered(undefined);
      await o.reply(
        t('Tiếp tục nhiệm vụ hiện tại', 'Keep current mission'),
        t(
          'Mình sẽ giữ nguyên nhiệm vụ hiện tại. Khi cần hỗ trợ, bạn cứ nhắn mình nhé.',
          'I’ll leave the current mission running. Let me know if you need anything.',
        ),
        'TEXT',
      );
    } finally {
      done();
    }
  };
  return {
    vi,
    hello,
    robot,
    robots,
    activity,
    active,
    allowed,
    canCancel,
    connected,
    picker,
    review,
    info,
    error,
    finished,
    loadError,
    busy,
    locked: busy || o.sending,
    offered,
    ask,
    open,
    close,
    confirm,
    keep,
    refresh,
    reset,
    choose,
    watch: (missionId: number) => {
      setActivity(undefined);
      if (history) {
        setTracked(missionId);
        setFinished(undefined);
      }
    },
    select: (id: number) => {
      setSelected(id);
      setActivity(undefined);
      reset();
    },
    clearPicker: () => {
      setPicker(undefined);
      setInfo('');
    },
  };
}
export type Guide = ReturnType<typeof useAssistantGuide>;
