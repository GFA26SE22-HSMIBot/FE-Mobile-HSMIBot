import { vi } from './vi';
import { en } from './en';

export const resources = {
  vi,
  en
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

export { vi, en };
