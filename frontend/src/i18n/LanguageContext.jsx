import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import en from './en.js';
import ar from './ar.js';
import { api } from '../lib/api.js';

const dictionaries = { en, ar };
const LanguageContext = createContext(null);

function getInitialLang() {
  try {
    const saved = localStorage.getItem('lang');
    if (saved === 'en' || saved === 'ar') return saved;
  } catch {
    // storage unavailable
  }
  return 'en';
}

export function LanguageProvider({ children }) {
  const [lang, setLang] = useState(getInitialLang);

  // Switches direction (LTR/RTL) in place, without navigating away from the current page.
  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    try {
      localStorage.setItem('lang', lang);
    } catch {
      // storage unavailable
    }
  }, [lang]);

  // Text edited in the admin dashboard overrides the built-in text. No backend means no overrides.
  const [overrides, setOverrides] = useState({});
  useEffect(() => {
    let alive = true;
    setOverrides({});
    api(`/content?lang=${lang}`).then((data) => alive && data && typeof data === 'object' && setOverrides(data)).catch(() => {});
    return () => { alive = false; };
  }, [lang]);

  const t = useCallback((key) => {
    if (typeof overrides[key] === 'string') return overrides[key];
    const value = key.split('.').reduce((obj, part) => obj?.[part], dictionaries[lang]);
    return value ?? key;
  }, [lang, overrides]);

  const value = useMemo(() => ({ lang, setLang, t }), [lang, t]);
  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export const useLanguage = () => useContext(LanguageContext);
