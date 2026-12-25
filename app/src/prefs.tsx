import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { I18nManager, Platform, useColorScheme } from 'react-native';
import { dictionaries, Lang, TKey } from './i18n';
import { dark, light, Theme } from './theme';
import { storage } from './storage';

export type Mode = 'system' | 'light' | 'dark';
type Ctx = {
  lang: Lang; setLang: (l: Lang) => Promise<void>; isRTL: boolean;
  mode: Mode; setMode: (m: Mode) => void;
  t: (k: TKey, vars?: Record<string, string | number>) => string;
  needsReload: boolean;
};
const PrefsCtx = createContext<Ctx>(null as any);

export function PrefsProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<Lang>('en');
  const [mode, setModeState] = useState<Mode>('system');
  const [needsReload, setNeedsReload] = useState(false);

  useEffect(() => {
    (async () => {
      const l = (await storage.get('kiyam.lang')) as Lang | null;
      const m = (await storage.get('kiyam.mode')) as Mode | null;
      if (l && dictionaries[l]) setLangState(l);
      if (m) setModeState(m);
    })();
  }, []);

  const applyDirection = useCallback((l: Lang) => {
    const rtl = l === 'ar';
    if (Platform.OS === 'web') { document.documentElement.dir = rtl ? 'rtl' : 'ltr'; document.documentElement.lang = l; return false; }
    I18nManager.allowRTL(true);
    if (I18nManager.isRTL !== rtl) { I18nManager.forceRTL(rtl); return true; }
    return false;
  }, []);

  useEffect(() => { applyDirection(lang); }, [lang, applyDirection]);

  const setLang = useCallback(async (l: Lang) => {
    setLangState(l);
    await storage.set('kiyam.lang', l);
    if (applyDirection(l)) setNeedsReload(true);
  }, [applyDirection]);

  const setMode = useCallback((m: Mode) => { setModeState(m); storage.set('kiyam.mode', m); }, []);

  const t = useCallback((k: TKey, vars?: Record<string, string | number>) => {
    let s: string = dictionaries[lang][k] ?? dictionaries.en[k] ?? k;
    if (vars) for (const [name, v] of Object.entries(vars)) s = s.replace(`{${name}}`, String(v));
    return s;
  }, [lang]);

  const value = useMemo<Ctx>(() => ({
    lang, setLang, isRTL: Platform.OS === 'web' ? lang === 'ar' : I18nManager.isRTL, mode, setMode, t, needsReload,
  }), [lang, setLang, mode, setMode, t, needsReload]);

  return <PrefsCtx.Provider value={value}>{children}</PrefsCtx.Provider>;
}

export const usePrefs = () => useContext(PrefsCtx);
export function useTheme(): Theme {
  const system = useColorScheme();
  const { mode } = usePrefs();
  return (mode === 'system' ? system : mode) === 'dark' ? dark : light;
}
