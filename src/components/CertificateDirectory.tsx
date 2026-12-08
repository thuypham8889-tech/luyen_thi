"use client";

import Link from "next/link";
import { useMemo, useState } from "react";

import type { CertificateSummary } from "@/lib/catalog";
import { useLanguage } from "@/providers/LanguageProvider";
import { EmptyState } from "@/components/EmptyState";

export function CertificateDirectory({
  certificates,
}: {
  certificates: CertificateSummary[];
}) {
  const [search, setSearch] = useState("");
  const { text } = useLanguage();
  const filteredCertificates = useMemo(() => {
    const query = search.trim().toLocaleLowerCase();
    if (!query) return certificates;
    return certificates.filter((certificate) =>
      `${certificate.name_ko} ${certificate.name_vi} ${certificate.slug}`
        .toLocaleLowerCase()
        .includes(query),
    );
  }, [certificates, search]);

  return (
    <>
      <div className="section-head">
        <div>
          <p className="eyebrow">{text("BẮT ĐẦU HỌC", "학습 시작")}</p>
          <h2>{text("Chọn chứng chỉ", "자격증 선택")}</h2>
          <p>{text("Chọn chứng chỉ để xem đề thi và lộ trình học.", "시험과 학습 경로를 확인하세요.")}</p>
        </div>
        <label>
          <span className="sr-only">{text("Tìm chứng chỉ", "자격증 검색")}</span>
          <input
            className="search-input"
            type="search"
            placeholder={text("Tìm chứng chỉ...", "자격증 검색...")}
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </label>
      </div>
      {filteredCertificates.length === 0 ? (
        <EmptyState
          title={search ? text("Không tìm thấy chứng chỉ", "자격증을 찾을 수 없습니다") : text("Chưa có chứng chỉ", "등록된 자격증이 없습니다")}
          description={search ? text("Thử từ khóa khác để tìm lại.", "다른 검색어를 입력해 보세요.") : text("Các chứng chỉ đang hoạt động sẽ xuất hiện tại đây.", "활성 자격증이 여기에 표시됩니다.")}
        />
      ) : (
        <div className="certificate-grid">
          {filteredCertificates.map((certificate, index) => (
            <Link
              className="certificate-card"
              href={`/cert/${encodeURIComponent(certificate.slug)}`}
              key={certificate.id}
            >
              <div className="card-top">
                <span className="card-tag">{index === 0 ? text("SẴN SÀNG", "학습 가능") : text("CHỨNG CHỈ", "자격증")}</span>
                <span aria-hidden="true">↗</span>
              </div>
              <span className="card-symbol" aria-hidden="true">{certificate.name_ko.slice(0, 2)}</span>
              <p className="card-ko" lang="ko">{certificate.name_ko}</p>
              <h3 className="card-title">{certificate.name_vi}</h3>
              <p className="card-desc">{text("Bắt đầu ôn tập lý thuyết và chuẩn bị cho kỳ thi của bạn.", "이론을 복습하고 시험을 준비하세요.")}</p>
              <div className="card-stats">
                <span>▤ {certificate.examCount} {text("mã đề", "시험지")}</span>
                <span>◷ {certificate.questionCount} {text("câu hỏi", "문항")}</span>
              </div>
              <span className="button button-outline button-wide">
                {text("Mở chứng chỉ", "자격증 보기")} <span className="button-arrow" aria-hidden="true">→</span>
              </span>
            </Link>
          ))}
        </div>
      )}
    </>
  );
}
