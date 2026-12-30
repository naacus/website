import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import LanguageDetector from 'i18next-browser-languagedetector';
import HttpBackend from 'i18next-http-backend';

i18n
  .use(HttpBackend)
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    fallbackLng: 'en',
    debug: false,
    supportedLngs: ['en', 'fr'],
    
    interpolation: {
      escapeValue: false, // React already escapes
    },

    backend: {
      loadPath: '/locales/{{lng}}/{{ns}}.json',
    },

    detection: {
      // ?lang=fr in an email link wins, then the visitor's earlier choice, then the browser's language.
      order: ['querystring', 'localStorage', 'navigator'],
      lookupQuerystring: 'lang',
      caches: ['localStorage'],
    },
  });

// The page's language follows the language shown, so screen readers and translators read it right.
const setPageLang = (lng) => {
  if (typeof document !== 'undefined') document.documentElement.lang = String(lng || 'en').startsWith('fr') ? 'fr' : 'en';
};
setPageLang(i18n.resolvedLanguage || i18n.language);
i18n.on('languageChanged', setPageLang);

export default i18n;
