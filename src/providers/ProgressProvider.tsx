"use client";

import type { User } from "@supabase/supabase-js";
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

import { getOrCreateGuestKey, mergeGuestProgressToUser } from "@/lib/progress-sync";
import { createSupabaseBrowserClient, getSupabaseConfig } from "@/lib/supabase";
import { useLanguage } from "@/providers/LanguageProvider";

export type ProgressSyncStatus =
  | "initializing"
  | "guest"
  | "syncing"
  | "ready"
  | "error";

type ProgressContextValue = {
  user: User | null;
  guestKey: string | null;
  syncStatus: ProgressSyncStatus;
  syncError: string;
  retrySync: () => Promise<void>;
  signInWithGoogle: () => Promise<void>;
};

const ProgressContext = createContext<ProgressContextValue | null>(null);

function errorMessage(error: unknown, fallback: string): string {
  return error instanceof Error ? error.message : fallback;
}

export function ProgressProvider({ children }: { children: ReactNode }) {
  const { text } = useLanguage();
  const supabase = useMemo(() => createSupabaseBrowserClient(), []);
  const [user, setUser] = useState<User | null>(null);
  const [guestKey, setGuestKey] = useState<string | null>(null);
  const [syncStatus, setSyncStatus] = useState<ProgressSyncStatus>("initializing");
  const [syncError, setSyncError] = useState("");
  const syncingUsers = useRef(new Set<string>());
  const attemptedUsers = useRef(new Set<string>());
  const completedUsers = useRef(new Set<string>());
  const activeUser = useRef<User | null>(null);

  const syncUser = useCallback(async (userId: string, retry = false) => {
    if (!supabase || syncingUsers.current.has(userId)) return;
    if (!retry && (attemptedUsers.current.has(userId) || completedUsers.current.has(userId))) {
      return;
    }

    syncingUsers.current.add(userId);
    attemptedUsers.current.add(userId);
    setSyncStatus("syncing");
    setSyncError("");
    try {
      await mergeGuestProgressToUser(userId, supabase);
      completedUsers.current.add(userId);
      setGuestKey(null);
      setSyncStatus("ready");
    } catch (error) {
      setSyncError(errorMessage(
        error,
        text("Không thể đồng bộ dữ liệu Guest.", "게스트 데이터를 동기화할 수 없습니다."),
      ));
      setSyncStatus("error");
    } finally {
      syncingUsers.current.delete(userId);
    }
  }, [supabase, text]);

  useEffect(() => {
    let active = true;
    if (!supabase) {
      try {
        setGuestKey(getOrCreateGuestKey());
        setSyncStatus("guest");
      } catch (error) {
        setSyncError(errorMessage(
          error,
          text("Không thể khởi tạo dữ liệu Guest trên thiết bị.", "기기에서 게스트 데이터를 초기화할 수 없습니다."),
        ));
        setSyncStatus("error");
      }
      return () => { active = false; };
    }

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      const signedInUser = session?.user ?? null;
      if (!active) return;
      const previousUserId = activeUser.current?.id;
      activeUser.current = signedInUser;
      setUser(signedInUser);

      if (signedInUser) {
        setGuestKey(null);
        queueMicrotask(() => {
          if (active) void syncUser(signedInUser.id);
        });
      } else if (_event === "SIGNED_OUT") {
        if (previousUserId) {
          attemptedUsers.current.delete(previousUserId);
          completedUsers.current.delete(previousUserId);
        }
        try {
          setGuestKey(getOrCreateGuestKey());
          setSyncStatus("guest");
          setSyncError("");
        } catch (error) {
          setSyncError(errorMessage(
            error,
            text("Không thể khởi tạo dữ liệu Guest trên thiết bị.", "기기에서 게스트 데이터를 초기화할 수 없습니다."),
          ));
          setSyncStatus("error");
        }
      }
    });

    void supabase.auth.getSession().then(({ data, error }) => {
      if (!active) return;
      if (error) throw error;

      const sessionUser = data.session?.user ?? null;
      activeUser.current = sessionUser;
      setUser(sessionUser);
      if (sessionUser) {
        setGuestKey(null);
        void syncUser(sessionUser.id);
      } else {
        setGuestKey(getOrCreateGuestKey());
        setSyncStatus("guest");
      }
    }).catch((error: unknown) => {
      if (!active) return;
      setSyncError(errorMessage(
        error,
        text("Không thể kiểm tra trạng thái đăng nhập.", "로그인 상태를 확인할 수 없습니다."),
      ));
      setSyncStatus("error");
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [supabase, syncUser, text]);

  const retrySync = useCallback(async () => {
    try {
      if (!supabase) {
        setGuestKey(getOrCreateGuestKey());
        setSyncError("");
        setSyncStatus("guest");
        return;
      }

      const { data, error } = await supabase.auth.getSession();
      if (error) throw error;
      const sessionUser = data.session?.user ?? null;
      activeUser.current = sessionUser;
      setUser(sessionUser);
      if (sessionUser) {
        await syncUser(sessionUser.id, true);
      } else {
        setGuestKey(getOrCreateGuestKey());
        setSyncError("");
        setSyncStatus("guest");
      }
    } catch (error) {
      setSyncError(errorMessage(
        error,
        text("Không thể thử đồng bộ dữ liệu.", "데이터 동기화를 다시 시도할 수 없습니다."),
      ));
      setSyncStatus("error");
    }
  }, [supabase, syncUser, text]);

  const signInWithGoogle = useCallback(async () => {
    if (!supabase || !getSupabaseConfig()) {
      throw new Error(
        text(
          "Hãy cấu hình Supabase trong .env.local để bật đăng nhập.",
          "로그인을 사용하려면 .env.local에 Supabase를 설정하세요.",
        ),
      );
    }
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: `${window.location.origin}/auth/callback` },
    });
    if (error) throw error;
  }, [supabase, text]);

  const value = useMemo(
    () => ({
      user,
      guestKey,
      syncStatus,
      syncError,
      retrySync,
      signInWithGoogle,
    }),
    [user, guestKey, syncStatus, syncError, retrySync, signInWithGoogle],
  );

  return <ProgressContext.Provider value={value}>{children}</ProgressContext.Provider>;
}

export function useProgress(): ProgressContextValue {
  const context = useContext(ProgressContext);
  if (!context) throw new Error("useProgress must be used within ProgressProvider.");
  return context;
}
