"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";

export type UiLanguage = "vi_ko" | "vi" | "ko";
export type QuestionLanguage = "ko" | "ko_vi";

type LanguageContextValue = {
  uiLang: UiLanguage;
  setUiLang: (language: UiLanguage) => void;
  defaultQuestionLang: QuestionLanguage;
  setDefaultQuestionLang: (language: QuestionLanguage) => void;
  ready: boolean;
  text: (vietnamese: string, korean: string) => string;
};

const UI_LANGUAGE_KEY = "han-guk.ui-language";
const QUESTION_LANGUAGE_KEY = "han-guk.default-question-language";
const LanguageContext = createContext<LanguageContextValue | null>(null);

function isUiLanguage(value: string | null): value is UiLanguage {
  return value === "vi_ko" || value === "vi" || value === "ko";
}

function isQuestionLanguage(value: string | null): value is QuestionLanguage {
  return value === "ko" || value === "ko_vi";
}

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [uiLang, setUiLangState] = useState<UiLanguage>("vi_ko");
  const [defaultQuestionLang, setDefaultQuestionLangState] =
    useState<QuestionLanguage>("ko");
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const savedUiLang = localStorage.getItem(UI_LANGUAGE_KEY);
    const savedQuestionLang = localStorage.getItem(QUESTION_LANGUAGE_KEY);
    if (isUiLanguage(savedUiLang)) setUiLangState(savedUiLang);
    if (isQuestionLanguage(savedQuestionLang)) {
      setDefaultQuestionLangState(savedQuestionLang);
    }
    setReady(true);
  }, []);

  const setUiLang = useCallback((language: UiLanguage) => {
    setUiLangState(language);
    localStorage.setItem(UI_LANGUAGE_KEY, language);
  }, []);

  const setDefaultQuestionLang = useCallback((language: QuestionLanguage) => {
    setDefaultQuestionLangState(language);
    localStorage.setItem(QUESTION_LANGUAGE_KEY, language);
  }, []);

  const text = useCallback(
    (vietnamese: string, korean: string) => {
      if (uiLang === "ko") return korean;
      if (uiLang === "vi") return vietnamese;
      return `${vietnamese} · ${korean}`;
    },
    [uiLang],
  );

  const value = useMemo(
    () => ({
      uiLang,
      setUiLang,
      defaultQuestionLang,
      setDefaultQuestionLang,
      ready,
      text,
    }),
    [uiLang, setUiLang, defaultQuestionLang, setDefaultQuestionLang, ready, text],
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage(): LanguageContextValue {
  const context = useContext(LanguageContext);
  if (!context) throw new Error("useLanguage must be used within LanguageProvider.");
  return context;
}

export function useQuestionSessionLanguage(
  initialLang: QuestionLanguage,
): [QuestionLanguage, () => void] {
  const [language, setLanguage] = useState<QuestionLanguage>(initialLang);
  const previousInitialLang = useRef(initialLang);

  useEffect(() => {
    if (previousInitialLang.current !== initialLang) {
      previousInitialLang.current = initialLang;
      setLanguage(initialLang);
    }
  }, [initialLang]);

  const toggleLanguage = useCallback(() => {
    setLanguage((current) => (current === "ko" ? "ko_vi" : "ko"));
  }, []);

  return [language, toggleLanguage];
}
