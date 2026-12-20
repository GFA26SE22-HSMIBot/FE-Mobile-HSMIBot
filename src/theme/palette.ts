export const THEME_KEY = 'hsmibot.appearance.v1';
export type Mode = 'light' | 'dark';
export const readMode = (value: string | null): Mode => value === 'dark' ? 'dark' : 'light';

// The same blue can be foreground text or a solid button behind white text.
// Resolve colors by their role, preserving strong fills, photos and SVG paint.
const text: Record<string, string> = {
  '#0F172A': '#F1F5F9', '#111827': '#F1F5F9', '#1E293B': '#E6EDF7',
  '#334155': '#D8E3F3', '#475569': '#C4D1E4', '#64748B': '#A6B7CF', '#94A3B8': '#9DAFC7',
};
const fills: Record<string, string> = {
  '#F4F6F9': '#0B1120', '#F8FAFC': '#111A2B', '#F8FBFF': '#111A2B',
  WHITE: '#151E30', '#FFF': '#151E30', '#FFFFFF': '#151E30',
  '#F1F5F9': '#1E2B41', '#E6EBF2': '#2C3A51', '#E2E8F0': '#30415B',
  '#E5E7EB': '#30415B', '#CBD5E1': '#40526E',
  'RGBA(255, 255, 255, 0.9)': 'rgba(21, 30, 48, 0.9)',
  'RGBA(255, 255, 255, 0.92)': 'rgba(21, 30, 48, 0.92)',
};
const lines: Record<string, string> = {
  '#F1F5F9': '#26354C', '#E2E8F0': '#30415A', '#E6EBF2': '#2C3A51',
  '#CBD5E1': '#485D7B', '#94A3B8': '#687F9E',
};

function accent(ink: string, bg: string, border: string, strong: string[], pale: string[]) {
  for (const color of strong) text['#' + color] = ink;
  for (const color of pale) {
    fills['#' + color] = bg;
    lines['#' + color] = border;
  }
}
accent('#80B9FF', '#192F51', '#325688', ['2563EB','1D4ED8','1E40AF','1E3A8A'], ['EFF6FF','DBEAFE','BFDBFE','93C5FD']);
accent('#76D4FF', '#123148', '#285572', ['0284C7','0369A1','0C4A6E','0E7490'], ['F0F9FF','E0F2FE','BAE6FD']);
accent('#6EE7B7', '#10362F', '#256452', ['059669','047857','065F46','064E3B','15803D','16A34A','0D9488','14532D','166534'], ['ECFDF5','A7F3D0','D1FAE5','CCFBF1','DCFCE7','BBF7D0','86EFAC']);
accent('#FCD376', '#392C1A', '#73552A', ['D97706','B45309','92400E','78350F'], ['FFFBEB','FEF3C7','FDE68A','FCD34D']);
accent('#FDA4AF', '#40212F', '#763747', ['DC2626','B91C1C','991B1B','7F1D1D','E11D48','BE123C','BE185D'], ['FEF2F2','FFF1F2','FEE2E2','FECACA','FCA5A5','FFE4E6','FECDD3']);
accent('#C9B4FF', '#2D264A', '#554780', ['7C3AED','4F46E5','5B21B6','6D28D9','4C1D95','9333EA','7541C4'], ['F5F3FF','EDE9FE','EEF2FF','F3E8FF','DDD6FE']);

const resolve = (table: Record<string, string>) => (color: string) => table[color.toUpperCase()] ?? color;
const ink = resolve(text);
const surface = resolve(fills);
const edge = resolve(lines);
const unchanged = <T>(value: T) => value;

// React Native styles are plain objects. Cache one alternate sheet per module,
// keeping the original references in light mode and avoiding per-frame work.
const cache = new WeakMap<object, object>();
function darkSheet<T extends object>(sheet: T): T {
  const hit = cache.get(sheet);
  if (hit) return hit as T;
  const result = Object.fromEntries(Object.entries(sheet).map(([name, style]) => {
    const copy = { ...style };
    for (const [key, value] of Object.entries(style)) {
      if (typeof value !== 'string') continue;
      if (key === 'color' || key === 'tintColor') copy[key] = ink(value);
      else if (key === 'backgroundColor') copy[key] = surface(value);
      else if (/^border.*Color$/.test(key)) copy[key] = edge(value);
    }
    return [name, copy];
  }));
  cache.set(sheet, result);
  return result as T;
}

export const palettes = {
  light: { ink: unchanged, surface: unchanged, edge: unchanged, themed: unchanged, dark: false },
  dark: { ink, surface, edge, themed: darkSheet, dark: true },
};
