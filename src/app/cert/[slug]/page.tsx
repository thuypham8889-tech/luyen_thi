import Link from "next/link";

import { CertificateActions } from "@/components/CertificateActions";
import { EmptyState } from "@/components/EmptyState";
import { getCertificateOverview } from "@/lib/catalog";

export const dynamic = "force-dynamic";

export default async function CertificatePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const { certificate, exams, topics, questionCount, uniqueQuestionCount } = await getCertificateOverview(slug);

  return (
    <>
      <div className="breadcrumb"><Link href="/">Trang chủ · 홈</Link><span>/</span><b>{certificate.name_ko}</b></div>
      <section className="cert-hero">
        <div>
          <p className="eyebrow">CHỨNG CHỈ CỦA BẠN · 자격증</p>
          <p className="cert-ko" lang="ko">{certificate.name_ko}</p>
          <h1>{certificate.name_vi}</h1>
          <p className="page-subtitle">Học lý thuyết theo cách nhẹ nhàng, tự tin bước vào kỳ thi.</p>
          <div className="cert-meta">
            <span>▤ <b>{exams.length}</b> mã đề</span>
            <span>◷ <b>{questionCount}</b> câu hỏi</span>
            <span>◴ <b>{certificate.exam_duration_minutes} phút</b> mỗi đề</span>
          </div>
        </div>
        <div className="hero-seal cert-seal" aria-hidden="true"><b>{certificate.name_ko.slice(0, 2)}</b><small>자격증</small></div>
      </section>

      <div className="section-head">
        <div>
          <p className="eyebrow">CHỌN CÁCH HỌC</p>
          <h2>{questionCount ? "Bạn muốn bắt đầu thế nào?" : "Chưa có câu hỏi"}</h2>
          <p>Chọn cách học phù hợp với mục tiêu hôm nay.</p>
        </div>
      </div>
      {questionCount > 0 ? (
        <CertificateActions
          certificateId={certificate.id}
          slug={certificate.slug}
          examDurationMinutes={certificate.exam_duration_minutes}
          uniqueQuestionCount={uniqueQuestionCount}
          exams={exams}
          topics={topics}
        />
      ) : (
        <EmptyState
          title="Chưa có câu hỏi cho chứng chỉ này"
          description="Hãy nhập dữ liệu câu hỏi vào Supabase, sau đó tải lại trang."
          href="/certificates"
          action="Chọn chứng chỉ khác"
        />
      )}

      {topics.length > 0 ? (
        <section>
          <div className="section-head">
            <div>
              <p className="eyebrow">LỘ TRÌNH HỌC</p>
              <h2>Chủ đề trong chứng chỉ</h2>
              <p>Chọn một chủ đề để luyện tập riêng.</p>
            </div>
          </div>
          <div className="topic-list">
            {topics.map((topic, index) => (
              <Link
                className="topic-row"
                href={`/cert/${encodeURIComponent(slug)}/study?mode=sm2&scope=topic&topic=${encodeURIComponent(topic.topic_ko)}`}
                key={topic.id}
              >
                <span className="topic-number">{String(index + 1).padStart(2, "0")}</span>
                <span className="topic-name"><b lang="ko">{topic.topic_ko}</b><small>{topic.topic_vi ?? "Luyện tập theo chủ đề"}</small></span>
                <span className="topic-progress"><i><b style={{ width: "0%" }} /></i><small>0%</small></span>
                <span className="topic-count">{topic.questionCount} câu</span>
                <span className="topic-chevron" aria-hidden="true">→</span>
              </Link>
            ))}
          </div>
        </section>
      ) : null}
      <footer className="page-footer"><span>HỌC NGHỀ · 학습 공간</span><span>Dữ liệu đồng bộ từ Supabase</span></footer>
    </>
  );
}
