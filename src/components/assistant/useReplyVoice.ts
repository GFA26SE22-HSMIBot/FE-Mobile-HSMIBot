import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { requireOptionalNativeModule } from 'expo';
import * as Speech from 'expo-speech';
import { toast } from '../common/ToastHost';
import { replyLocale, replyVoicePlan } from './replyVoicePlan';

const preferenceKey = 'hsmibot_read_assistant_replies';
const alternate = Platform.OS === 'android' ? requireOptionalNativeModule<{
  read(text: string, locale: string): Promise<'done' | 'stopped' | 'missing' | 'failed'>;
  stop(): Promise<void>;
}>('ReplySpeech') : null;

export function useReplyVoice(vi: boolean, available: boolean) {
  const [enabled, setEnabled] = useState(true);
  const [playing, setPlaying] = useState<string | null>(null);
  const enabledRef = useRef(true);
  const active = useRef(false);
  const generation = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const changed = useRef(false);

  const stop = useCallback(async () => {
    generation.current++;
    clearTimeout(timer.current);
    setPlaying(null);
    await Promise.allSettled([Speech.stop(), alternate?.stop()]);
  }, []);

  useEffect(() => {
    let disposed = false;
    void AsyncStorage.getItem(preferenceKey).then(value => {
      if (disposed || changed.current) return;
      enabledRef.current = value !== 'off';
      setEnabled(enabledRef.current);
    }).catch(() => {});
    return () => { disposed = true; };
  }, []);

  useEffect(() => {
    active.current = available && AppState.currentState === 'active';
    const sub = AppState.addEventListener('change', state => {
      active.current = available && state === 'active';
      if (!active.current) void stop();
    });
    return () => {
      active.current = false;
      sub.remove();
      void stop();
    };
  }, [available, vi, stop]);

  const toggle = () => {
    changed.current = true;
    const next = !enabledRef.current;
    enabledRef.current = next;
    setEnabled(next);
    if (!next) void stop();
    void AsyncStorage.setItem(preferenceKey, next ? 'on' : 'off').catch(() => {});
    toast.info(next ? (vi ? 'Đã bật tự động đọc câu trả lời.' : 'Automatic reading is on.')
      : (vi ? 'Đã tắt tự động đọc câu trả lời.' : 'Automatic reading is off.'));
  };

  const read = async (id: string, text: string, manual = false) => {
    if (!active.current || (!manual && !enabledRef.current) || !text.trim()) return;
    const previous = stop();
    const token = generation.current;
    const current = () => active.current && generation.current === token;
    setPlaying(id);
    const finish = () => {
      if (!current()) return;
      generation.current++;
      clearTimeout(timer.current);
      setPlaying(null);
    };
    const locale = replyLocale(vi, text);
    const unavailable = (missing = false) => {
      if (!current()) return;
      finish();
      void Promise.allSettled([Speech.stop(), alternate?.stop()]);
      if (missing) {
        const name = locale === 'vi-VN' ? (vi ? 'tiếng Việt' : 'Vietnamese') : (vi ? 'tiếng Anh' : 'English');
        toast.info(vi ? `Hãy tải giọng đọc ${name} trong cài đặt điện thoại rồi thử lại.`
          : `Download a ${name} voice in your phone settings and try again.`);
      } else {
        toast.info(vi ? 'Chưa phát được âm thanh. Bạn hãy thử lại sau ít giây.'
          : 'Could not play the reply. Try again in a few seconds.');
      }
    };
    let usingAlternate = false;
    let started = false;
    const retry = async () => {
      if (!current() || usingAlternate) return;
      if (!alternate || started) return unavailable();
      usingAlternate = true;
      clearTimeout(timer.current);
      try {
        await Speech.stop().catch(() => {});
        if (!current()) return;
        const result = await alternate.read(text.trim(), locale);
        if (result === 'done' || result === 'stopped') finish();
        else unavailable(result === 'missing');
      } catch {
        unavailable();
      }
    };
    try {
      timer.current = setTimeout(() => void retry(), 12000);
      await previous;
      if (!current() || usingAlternate) return;
      // Android queues requests while the engine starts. Wait for initialization
      // before enqueueing so that leaving the screen also cancels the first reply.
      const voices = await Speech.getAvailableVoicesAsync();
      if (!current() || usingAlternate) return;
      const plan = replyVoicePlan(voices, locale, Platform.OS === 'android');
      if (plan.engine === 'alternate') return retry();
      Speech.speak(text.trim(), {
        language: plan.language,
        voice: plan.voice,
        rate: 0.97,
        onStart: () => {
          if (current() && !usingAlternate) {
            started = true;
            clearTimeout(timer.current);
          }
        },
        onDone: () => { if (!usingAlternate) finish(); },
        onStopped: () => { if (!usingAlternate) finish(); },
        onError: () => void retry(),
      });
    } catch {
      await retry();
    }
  };

  return { enabled, playing, read, stop, toggle };
}
