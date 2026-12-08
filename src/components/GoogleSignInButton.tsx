"use client";

import { useState } from "react";

import { useLanguage } from "@/providers/LanguageProvider";
import { useProgress } from "@/providers/ProgressProvider";

export function GoogleSignInButton({
  compact = false,
}: {
  compact?: boolean;
}) {
  const { text } = useLanguage();
  const { signInWithGoogle } = useProgress();
  const [notice, setNotice] = useState("");
  const [pending, setPending] = useState(false);

  async function signIn() {
    setPending(true);
    setNotice("");
    try {
      await signInWithGoogle();
    } catch (error) {
      const message = error instanceof Error ? error.message : text("Lỗi không xác định.", "알 수 없는 오류입니다.");
      setNotice(`${text("Không thể bắt đầu đăng nhập", "로그인을 시작할 수 없습니다")}: ${message}`);
    } finally {
      setPending(false);
    }
  }

  return (
    <>
      <button className={`button button-dark${compact ? " button-small" : ""}`} disabled={pending} onClick={() => void signIn()} type="button">
        {pending ? text("Đang kết nối...", "연결 중...") : text("Đăng nhập Google", "Google 로그인")} <span className="button-arrow" aria-hidden="true">↗</span>
      </button>
      {notice ? <p role="alert" style={{ margin: "8px 0 0", color: "#777", fontSize: 9 }}>{notice}</p> : null}
    </>
  );
}
