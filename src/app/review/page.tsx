import Link from "next/link";
import { redirect } from "next/navigation";

import { EmptyState } from "@/components/EmptyState";
import { getActiveCertificates } from "@/lib/catalog";

export const dynamic = "force-dynamic";

export default async function ReviewPage() {
  const certificates = await getActiveCertificates();
  const firstCertificate = certificates.find((certificate) => certificate.questionCount > 0);
  if (firstCertificate) {
    redirect(`/cert/${encodeURIComponent(firstCertificate.slug)}/study?mode=sm2&scope=all`);
  }
  return (
    <EmptyState
      title="Chưa có nội dung để ôn"
      description="Hãy chọn một chứng chỉ có câu hỏi để bắt đầu ôn tập SM-2."
      href="/certificates"
      action="Chọn chứng chỉ"
    />
  );
}
