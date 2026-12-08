"use client";

import { useEffect, useState } from "react";

import { useLanguage } from "@/providers/LanguageProvider";

export function OfflineBanner() {
  const { text } = useLanguage();
  const [online, setOnline] = useState(true);

  useEffect(() => {
    const updateStatus = () => setOnline(navigator.onLine);
    updateStatus();
    window.addEventListener("online", updateStatus);
    window.addEventListener("offline", updateStatus);
    return () => {
      window.removeEventListener("online", updateStatus);
      window.removeEventListener("offline", updateStatus);
    };
  }, []);

  if (online) return null;
  return (
    <div className="offline-banner" role="status" aria-live="polite">
      <span aria-hidden="true">!</span>
      {text(
        "Mất kết nối mạng. Câu trả lời hiện tại vẫn được giữ trên màn hình.",
        "네트워크가 끊겼습니다. 현재 답변은 화면에 유지됩니다.",
      )}
    </div>
  );
}
