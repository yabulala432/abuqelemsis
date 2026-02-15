import { createContext, useContext, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { translations, type Language, type TranslationKey } from "../i18n/translations";

export type ThemeMode = "light" | "dark";

type AppSettingsContextValue = {
  language: Language;
  setLanguage: (language: Language) => void;
  themeMode: ThemeMode;
  setThemeMode: (themeMode: ThemeMode) => void;
  t: (key: TranslationKey) => string;
};

const LANGUAGE_KEY = "abuqelemsis.language";
const THEME_KEY = "abuqelemsis.theme";

const AppSettingsContext = createContext<AppSettingsContextValue | undefined>(
  undefined,
);

export const AppSettingsProvider = ({ children }: { children: ReactNode }) => {
  const [language, setLanguage] = useState<Language>(() => {
    const saved = localStorage.getItem(LANGUAGE_KEY);
    return saved === "am" ? "am" : "en";
  });
  const [themeMode, setThemeMode] = useState<ThemeMode>(() => {
    const saved = localStorage.getItem(THEME_KEY);
    return saved === "light" ? "light" : "dark";
  });

  useEffect(() => {
    localStorage.setItem(LANGUAGE_KEY, language);
  }, [language]);

  useEffect(() => {
    localStorage.setItem(THEME_KEY, themeMode);
    document.body.classList.remove("app-theme-light", "app-theme-dark");
    document.body.classList.add(
      themeMode === "dark" ? "app-theme-dark" : "app-theme-light",
    );
  }, [themeMode]);

  const value = useMemo<AppSettingsContextValue>(
    () => ({
      language,
      setLanguage,
      themeMode,
      setThemeMode,
      t: (key: TranslationKey) => translations[language][key],
    }),
    [language, themeMode],
  );

  return (
    <AppSettingsContext.Provider value={value}>
      {children}
    </AppSettingsContext.Provider>
  );
};

export const useAppSettings = () => {
  const context = useContext(AppSettingsContext);
  if (!context) {
    throw new Error("useAppSettings must be used within AppSettingsProvider");
  }
  return context;
};
