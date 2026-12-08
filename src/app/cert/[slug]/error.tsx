"use client";

import { getSupabaseConfig } from "@/lib/supabase";
import { ErrorState } from "@/components/ui/UxStates";

export default function CertificateError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const configured = Boolean(getSupabaseConfig());
  return (
    <ErrorState
      title="Không tải được dữ liệu chứng chỉ · 자격증 데이터를 불러올 수 없습니다"
      message={configured
        ? "Kiểm tra kết nối mạng hoặc dữ liệu chứng chỉ rồi thử lại."
        : "Chưa cấu hình Supabase. Hãy điền NEXT_PUBLIC_SUPABASE_URL và NEXT_PUBLIC_SUPABASE_ANON_KEY trong .env.local."}
      onRetry={reset}
    />
  );
}
