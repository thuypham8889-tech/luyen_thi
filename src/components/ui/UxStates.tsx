import Link from "next/link";

export type LoadingSkeletonVariant =
  | "certificates"
  | "certificate"
  | "question";

export function LoadingSkeleton({
  variant,
  count = 3,
}: {
  variant: LoadingSkeletonVariant;
  count?: number;
}) {
  if (variant === "question") {
    return (
      <div className="loading-question" aria-label="Đang tải câu hỏi" aria-live="polite">
        <div className="skeleton skeleton-line" style={{ width: 180, height: 12, marginBottom: 20 }} />
        <div className="skeleton skeleton-line" style={{ width: "100%", height: 3, marginBottom: 18 }} />
        <div className="study-layout">
          <section className="skeleton-card question-skeleton">
            <div className="skeleton skeleton-line" style={{ width: "28%" }} />
            <div className="skeleton skeleton-line" style={{ width: "86%", height: 20, marginTop: 24 }} />
            <div className="skeleton skeleton-line" style={{ width: "66%", height: 20 }} />
            {[0, 1, 2, 3].map((item) => (
              <div className="skeleton skeleton-line" key={item} style={{ height: 46, marginTop: 12 }} />
            ))}
          </section>
          <aside className="skeleton-card question-map-skeleton">
            <div className="skeleton skeleton-line" style={{ width: "65%" }} />
            <div className="skeleton-map-grid">
              {Array.from({ length: 10 }, (_, item) => (
                <span className="skeleton skeleton-map-cell" key={item} />
              ))}
            </div>
          </aside>
        </div>
      </div>
    );
  }

  if (variant === "certificate") {
    return (
      <div className="loading-certificate" aria-label="Đang tải chứng chỉ" aria-live="polite">
        <div className="skeleton skeleton-certificate-hero" />
        <div className="action-grid">
          {[0, 1, 2].map((item) => (
            <div className="skeleton-card" key={item}>
              <div className="skeleton skeleton-line" style={{ width: "48%" }} />
              <div className="skeleton skeleton-line" style={{ width: "80%", height: 18, marginTop: 24 }} />
              <div className="skeleton skeleton-line" style={{ width: "95%", marginTop: 12 }} />
              <div className="skeleton skeleton-line" style={{ height: 37, marginTop: 28 }} />
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="certificate-grid" aria-label="Đang tải danh sách chứng chỉ" aria-live="polite">
      {Array.from({ length: count }, (_, item) => (
        <article className="certificate-card" key={item}>
          <div className="skeleton skeleton-line" style={{ width: "35%" }} />
          <div className="skeleton skeleton-certificate-icon" />
          <div className="skeleton skeleton-line" style={{ width: "52%", marginTop: 12 }} />
          <div className="skeleton skeleton-line" style={{ width: "78%", height: 15 }} />
          <div className="skeleton skeleton-line" style={{ width: "92%", marginTop: 12 }} />
          <div className="skeleton skeleton-line" style={{ height: 34, marginTop: "auto" }} />
        </article>
      ))}
    </div>
  );
}

export type EmptyStateVariant = "default" | "sm2-due" | "bookmarks";

export function EmptyState({
  variant = "default",
  title,
  description,
  href,
  action,
  onAction,
}: {
  variant?: EmptyStateVariant;
  title?: string;
  description?: string;
  href?: string;
  action?: string;
  onAction?: () => void;
}) {
  const copy = {
    "sm2-due": {
      title: "Đã hoàn thành thẻ SM-2 đến hạn hôm nay · 오늘 복습할 카드를 모두 완료했습니다",
      description: "Bạn có thể luyện thêm câu mới hoặc câu chưa đến hạn · 새 문항이나 예정일이 아닌 문항도 더 연습할 수 있습니다.",
      action: "Luyện thêm câu mới · 새 문항 더 연습하기",
    },
    bookmarks: {
      title: "Chưa có câu nào được đánh dấu · 저장한 문항이 없습니다",
      description: "Đánh dấu câu hỏi trong khi ôn tập để xem lại tại đây · 복습 중 문항을 저장하면 여기에 표시됩니다.",
      action: "Quay lại luyện tập · 학습으로 돌아가기",
    },
    default: {
      title: "Chưa có dữ liệu · 데이터가 없습니다",
      description: "Nội dung sẽ xuất hiện tại đây khi có dữ liệu · 데이터가 준비되면 여기에 표시됩니다.",
      action: "Quay lại · 돌아가기",
    },
  }[variant];

  return (
    <div className="empty-state" role="status">
      <span className="empty-icon" aria-hidden="true">⌕</span>
      <h3>{title ?? copy.title}</h3>
      <p>{description ?? copy.description}</p>
      {onAction ? (
        <button className="button button-outline" onClick={onAction} style={{ marginTop: 14 }} type="button">
          {action ?? copy.action} <span className="button-arrow" aria-hidden="true">→</span>
        </button>
      ) : href ? (
        <Link className="button button-outline" href={href} style={{ marginTop: 14 }}>
          {action ?? copy.action} <span className="button-arrow" aria-hidden="true">→</span>
        </Link>
      ) : null}
    </div>
  );
}

export function ErrorState({
  title,
  message,
  onRetry,
  retryLabel = "Thử lại · 다시 시도",
}: {
  title: string;
  message: string;
  onRetry: () => void;
  retryLabel?: string;
}) {
  return (
    <section className="error-panel" role="alert">
      <h2>{title}</h2>
      <p>{message}</p>
      <button className="button button-dark" onClick={onRetry} type="button">
        {retryLabel}
      </button>
    </section>
  );
}

export { OfflineBanner } from "@/components/ui/OfflineBanner";
