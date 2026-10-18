import i18n from 'i18next';
import { initReactI18next, useTranslation } from 'react-i18next';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Localization from 'expo-localization';
import { resources, SupportedLanguage, SUPPORTED_LANGUAGES, LanguageOption } from '../locales';

export const LANGUAGE_STORAGE_KEY = '@hsmibot_mobile_language';
export const DEFAULT_LANGUAGE: SupportedLanguage = 'vi';

/**
 * Detect the initial device language or retrieved stored language
 */
export const detectInitialLanguage = async (): Promise<SupportedLanguage> => {
  try {
    const saved = await AsyncStorage.getItem(LANGUAGE_STORAGE_KEY);
    if (saved === 'vi' || saved === 'en') {
      return saved as SupportedLanguage;
    }

    // Detect system device locale
    const locales = Localization.getLocales();
    if (locales && locales.length > 0) {
      const code = locales[0].languageCode?.toLowerCase();
      if (code === 'vi') return 'vi';
      if (code === 'en') return 'en';
    }
  } catch (error) {
    console.warn('[i18n] Error detecting initial language:', error);
  }

  return DEFAULT_LANGUAGE;
};

// Initialize i18next instance
i18n
  .use(initReactI18next)
  .init({
    compatibilityJSON: 'v3',
    resources,
    lng: DEFAULT_LANGUAGE,
    fallbackLng: DEFAULT_LANGUAGE,
    defaultNS: 'translation',
    fallbackNS: ['common', 'auth', 'home', 'settings', 'map', 'camera', 'incidents'],
    interpolation: {
      escapeValue: false
    },
    react: {
      useSuspense: false
    }
  });

// Attempt to load persisted language on startup
detectInitialLanguage().then((lang) => {
  if (lang && lang !== i18n.language) {
    i18n.changeLanguage(lang);
  }
});

/**
 * Change the active language, persisting the choice to device AsyncStorage
 */
export const changeLanguage = async (newLang: SupportedLanguage): Promise<void> => {
  try {
    await AsyncStorage.setItem(LANGUAGE_STORAGE_KEY, newLang);
    await i18n.changeLanguage(newLang);
  } catch (error) {
    console.error('[i18n] Failed to switch language:', error);
    await i18n.changeLanguage(newLang);
  }
};

/**
 * Get current active language code
 */
export const getCurrentLanguage = (): SupportedLanguage => {
  return (i18n.language === 'en' ? 'en' : 'vi') as SupportedLanguage;
};

/**
 * Custom React Hook for clean, reactive translations in components
 */
export const useAppTranslation = (ns?: string | string[]) => {
  const { t, i18n: i18nInstance } = useTranslation(ns);
  const currentLang = (i18nInstance.language === 'en' ? 'en' : 'vi') as SupportedLanguage;

  return {
    t,
    i18n: i18nInstance,
    currentLang,
    isVI: currentLang === 'vi',
    isEN: currentLang === 'en',
    changeLanguage,
    supportedLanguages: SUPPORTED_LANGUAGES
  };
};

export { SUPPORTED_LANGUAGES, SupportedLanguage, LanguageOption };
export default i18n;
