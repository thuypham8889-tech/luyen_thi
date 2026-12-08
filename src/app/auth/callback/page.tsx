"use client";

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";

import { createSupabaseBrowserClient } from "@/lib/supabase";

export default function AuthCallbackPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    let active = true;
    async function completeSignIn() {
      const supabase = createSupabaseBrowserClient();
      const code = searchParams.get("code");
      if (!supabase || !code) {
        if (active) setErrorMessage("Không tìm thấy mã đăng nhập hoặc cấu hình Supabase.");
        return;
      }
      const { error } = await supabase.auth.exchangeCodeForSession(code);
      if (error) {
        if (active) setErrorMessage(`Đăng nhập chưa hoàn tất: ${error.message}`);
        return;
      }
      router.replace("/");
    }
    void completeSignIn();
    return () => { active = false; };
  }, [router, searchParams]);

  return (
    <div className="error-panel" role={errorMessage ? "alert" : "status"}>
      <p className="eyebrow">TÀI KHOẢN · 계정</p>
      <h2>{errorMessage ? "Không thể đăng nhập" : "Đang hoàn tất đăng nhập..."}</h2>
      <p>{errorMessage || "Vui lòng đợi trong giây lát."}</p>
      {errorMessage ? <button className="button button-dark" onClick={() => router.replace("/settings")} type="button">Quay về cài đặt</button> : null}
    </div>
  );
}
