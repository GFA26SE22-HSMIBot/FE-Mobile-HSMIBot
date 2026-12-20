import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { requireOptionalNativeModule } from 'expo';
import * as Speech from 'expo-speech';
import { toast } from '../common/ToastHost';
import { replyLocale, replyVoicePlan } from './replyVoicePlan';
import { parseVoiceSettings, preferenceKey, preset, systemVoiceOptions, type VoiceSettings } from './voiceSettings';
import { packPayload } from './vietnameseVoice';

const legacyKey = 'hsmibot_read_assistant_replies';
type Playback = 'done' | 'stopped' | 'missing' | 'failed';
const alternate = Platform.OS === 'android' ? requireOptionalNativeModule<{
  read(text: string, locale: string, rate: number, pitch: number): Promise<Playback>;
  stop(): Promise<void>;
  packState(): Promise<number>;
  installPack(): Promise<boolean>;
  removePack(): Promise<boolean>;
  releasePack(): Promise<void>;
  playPack(payload: string): Promise<Playback>;
}>('ReplySpeech') : null;

export const voicePack = alternate && typeof alternate.playPack === 'function' ? alternate : null;

export function useReplyVoice(vi: boolean, available: boolean, accountId?: number | null) {
  const [settings, setSettings] = useState(() => preset('system'));
  const [playing, setPlaying] = useState<string | null>(null);
  const saved = useRef(settings);
  const [ready, setReady] = useState(false);
  const active = useRef(false);
  const generation = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const key = accountId ? preferenceKey(accountId) : null;

  const stop = useCallback(async () => {
    generation.current++;
    clearTimeout(timer.current);
    setPlaying(null);
    await Promise.allSettled([Speech.stop(), alternate?.stop()]);
  }, []);

  useEffect(() => {
    let disposed = false;
    setReady(false);
    void (async () => {
      const json = key ? await AsyncStorage.getItem(key).catch(() => null) : null;
      const legacy = await AsyncStorage.getItem(legacyKey).catch(() => null);
      const config = parseVoiceSettings(json, legacy);
      if (config.style !== 'system' && (await voicePack?.packState().catch(() => -1)) !== 100) {
        config.style = 'system';
        config.rate = 1;
        config.pitch = 0;
      }
      if (disposed) return;
      saved.current = config;
      setSettings(config);
      setReady(true);
    })();
    return () => {
      disposed = true;
      void voicePack?.releasePack().catch(() => {});
    };
  }, [key]);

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

  const save = async (config: VoiceSettings) => {
    void stop();
    if (key) await AsyncStorage.setItem(key, JSON.stringify(config));
    saved.current = config;
    setSettings(config);
  };

  const read = async (id: string, text: string, manual = false, preview?: VoiceSettings) => {
    if (!active.current || !ready || (!manual && !saved.current.enabled) || !text.trim()) return;
    const config = preview ?? saved.current;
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
    const options = systemVoiceOptions(config);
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
        const result = await alternate.read(text.trim(), locale, options.rate, options.pitch);
        if (result === 'done' || result === 'stopped') finish();
        else unavailable(result === 'missing');
      } catch {
        unavailable();
      }
    };
    try {
      await previous;
      if (!current() || usingAlternate) return;
      if (voicePack && locale === 'vi-VN' && config.style !== 'system') {
        try {
          const result = await voicePack.playPack(JSON.stringify(packPayload(text, config)));
          if (!current()) return;
          if (result === 'done' || result === 'stopped') return finish();
        } catch {
          if (!current()) return;
        }
        if (preview) {
          finish();
          return 'failed' as const;
        }
        toast.info(vi ? 'Đang dùng giọng của điện thoại.' : 'Using your phone’s voice.');
      }
      timer.current = setTimeout(() => void retry(), 12000);
      // Android queues requests while the engine starts. Wait for initialization
      // before enqueueing so that leaving the screen also cancels the first reply.
      const voices = await Speech.getAvailableVoicesAsync();
      if (!current() || usingAlternate) return;
      const plan = replyVoicePlan(voices, locale, Platform.OS === 'android');
      if (plan.engine === 'alternate') return retry();
      Speech.speak(text.trim(), {
        language: plan.language,
        voice: plan.voice,
        ...options,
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

  return { settings, ready, playing, read, stop, save };
}
