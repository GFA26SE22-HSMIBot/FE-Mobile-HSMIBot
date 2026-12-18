export const styles = {
  system: { title: ['Mặc định', 'Default'], description: ['Giọng của điện thoại', 'Phone voice'], rate: 1, pitch: 0, speaker: 1, pause: 1 },
  sakura: { title: ['Sakura', 'Sakura'], description: ['Anime · Tươi vui', 'Anime · Cheerful'], rate: 1.06, pitch: 3, speaker: 1, pause: 0.88 },
  yuki: { title: ['Yuki', 'Yuki'], description: ['Anime · Dịu dàng', 'Anime · Gentle'], rate: 0.94, pitch: 1, speaker: 1, pause: 1.1 },
  kaito: { title: ['Kaito', 'Kaito'], description: ['Anime · Năng động', 'Anime · Energetic'], rate: 1.08, pitch: 2, speaker: 0, pause: 0.9 },
  robot: { title: ['HSMIBot', 'HSMIBot'], description: ['Trầm, nhịp đều', 'Low and steady'], rate: 0.96, pitch: -2, speaker: 0, pause: 1.12 },
  female: { title: ['Giọng nữ', 'Female'], description: ['Tự nhiên', 'Natural'], rate: 1, pitch: 0, speaker: 1, pause: 1 },
  male: { title: ['Giọng nam', 'Male'], description: ['Tự nhiên', 'Natural'], rate: 1, pitch: 0, speaker: 0, pause: 1 },
} as const;

export type StyleId = keyof typeof styles;
export type VoiceSettings = { style: StyleId; enabled: boolean; rate: number; pitch: number };
export const styleIds = Object.keys(styles) as StyleId[];

export function preset(style: StyleId, enabled = true): VoiceSettings {
  const { rate, pitch } = styles[style];
  return { style, enabled, rate, pitch };
}

export function parseVoiceSettings(json: string | null, legacy: string | null): VoiceSettings {
  const fallback = preset('system', legacy !== 'off');
  try {
    const raw = JSON.parse(json ?? 'null');
    if (!raw || !styleIds.includes(raw.style)) return fallback;
    const config = preset(raw.style, typeof raw.enabled === 'boolean' ? raw.enabled : fallback.enabled);
    if (Number.isFinite(raw.rate)) config.rate = Math.min(1.4, Math.max(0.7, raw.rate));
    if (Number.isFinite(raw.pitch)) config.pitch = Math.min(4, Math.max(-4, Math.round(raw.pitch)));
    return config;
  } catch {
    return fallback;
  }
}

export const preferenceKey = (accountId: number) => 'hsmibot_voice_v1_' + accountId;

export function systemVoiceOptions({ rate, pitch }: VoiceSettings) {
  return { rate, pitch: Math.pow(2, pitch / 12) };
}
