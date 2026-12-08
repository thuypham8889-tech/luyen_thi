"use client";

import { ErrorState } from "@/components/ui/UxStates";

export default function SettingsError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <ErrorState
      title="Không tải được cài đặt · 설정을 불러올 수 없습니다"
      message="Đã xảy ra lỗi khi tải cài đặt. Vui lòng thử lại."
      onRetry={reset}
    />
  );
}
