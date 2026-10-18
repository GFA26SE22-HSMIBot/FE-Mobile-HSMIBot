import { vi as viModules } from './vi';
import { en as enModules } from './en';

const createLanguageBundle = (m: typeof viModules) => ({
  // Nested modules to support t('auth.loginTitle'), t('common.appSubtitle'), t('settings.selectLanguageModalTitle')
  common: m.common,
  auth: m.auth,
  home: m.home,
  settings: m.settings,
  map: m.map,
  camera: m.camera,
  incidents: m.incidents,
  // Flattened modules to support t('loginTitle'), t('appSubtitle'), etc.
  ...m.common,
  ...m.auth,
  ...m.home,
  ...m.settings,
  ...m.map,
  ...m.camera,
  ...m.incidents,
});

export const resources = {
  vi: {
    translation: createLanguageBundle(viModules),
    common: viModules.common,
    auth: viModules.auth,
    home: viModules.home,
    settings: viModules.settings,
    map: viModules.map,
    camera: viModules.camera,
    incidents: viModules.incidents,
  },
  en: {
    translation: createLanguageBundle(enModules),
    common: enModules.common,
    auth: enModules.auth,
    home: enModules.home,
    settings: enModules.settings,
    map: enModules.map,
    camera: enModules.camera,
    incidents: enModules.incidents,
  }
} as const;

export type SupportedLanguage = 'vi' | 'en';

export interface LanguageOption {
  code: SupportedLanguage;
  name: string;
  nativeName: string;
  flag: string;
  region: string;
}

export const SUPPORTED_LANGUAGES: LanguageOption[] = [
  {
    code: 'vi',
    name: 'Vietnamese',
    nativeName: 'Tiếng Việt',
    flag: '🇻🇳',
    region: 'Việt Nam (VN)'
  },
  {
    code: 'en',
    name: 'English (US)',
    nativeName: 'English',
    flag: '🇺🇸',
    region: 'United States (US)'
  }
];

export { viModules as vi, enModules as en };
