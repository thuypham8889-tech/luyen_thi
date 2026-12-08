"use client";

import { getSupabaseConfig } from "@/lib/supabase";
import { ErrorState } from "@/components/ui/UxStates";

export default function StudyError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const configured = Boolean(getSupabaseConfig());
  return (
    <ErrorState
      title="Không tải được câu hỏi · 문항을 불러올 수 없습니다"
      message={configured
        ? "Kiểm tra kết nối mạng hoặc dữ liệu câu hỏi rồi thử tải lại."
        : "Chưa cấu hình Supabase. Hãy điền URL và anon key trong .env.local rồi khởi động lại."}
      onRetry={reset}
    />
  );
}
