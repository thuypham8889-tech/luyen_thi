"use client";

import { getSupabaseConfig } from "@/lib/supabase";
import { ErrorState } from "@/components/ui/UxStates";

export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const configured = Boolean(getSupabaseConfig());
  return (
    <ErrorState
      title="Chưa tải được dữ liệu · 데이터를 불러올 수 없습니다"
      message={configured
        ? "Không thể tải dữ liệu lúc này. Hãy kiểm tra kết nối mạng hoặc cấu hình Supabase rồi thử lại."
        : "Chưa cấu hình Supabase. Hãy sao chép .env.example thành .env.local, điền URL và anon key, rồi khởi động lại ứng dụng."}
      onRetry={reset}
    />
  );
}
