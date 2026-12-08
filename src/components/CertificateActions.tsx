"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

import type { ExamSummary, TopicSummary } from "@/lib/catalog";
import { readGuestBookmarks } from "@/lib/bookmarks";
import {
  GUEST_BOOKMARKS_STORAGE_KEY,
  GUEST_DATA_CHANGE_EVENT,
} from "@/lib/progress-sync";
import { createSupabaseBrowserClient } from "@/lib/supabase";
import { useLanguage } from "@/providers/LanguageProvider";
import { useProgress } from "@/providers/ProgressProvider";

export function CertificateActions({
  certificateId,
  slug,
  examDurationMinutes,
  uniqueQuestionCount,
  exams,
  topics,
}: {
  certificateId: string;
  slug: string;
  examDurationMinutes: number;
  uniqueQuestionCount: number;
  exams: ExamSummary[];
  topics: TopicSummary[];
}) {
  const router = useRouter();
  const { text } = useLanguage();
  const { user, syncStatus } = useProgress();
  const [examCode, setExamCode] = useState(exams[0]?.code ?? "");
  const [scope, setScope] = useState<"all" | "exam" | "topic">("all");
  const [scopeValue, setScopeValue] = useState("");
  const [bookmarkCount, setBookmarkCount] = useState(0);
  const [bookmarkError, setBookmarkError] = useState("");

  useEffect(() => {
    const readGuestCount = () => {
      try {
        setBookmarkCount(readGuestBookmarks(certificateId).length);
        setBookmarkError("");
      } catch (error) {
        setBookmarkError(error instanceof Error ? error.message : "Không thể đọc câu đã lưu trên thiết bị.");
      }
    };

    const supabase = createSupabaseBrowserClient();
    let active = true;
    const refreshCount = async () => {
      if (!user) {
        readGuestCount();
        return;
      }
      if (!supabase) {
        setBookmarkError("Chưa cấu hình Supabase để tải số câu đã lưu.");
        return;
      }
      try {
        const groupIds: string[] = [];
        for (let from = 0; ; from += 1000) {
          const { data, error } = await supabase
            .from("user_bookmarks")
            .select("question_group_id")
            .eq("certificate_id", certificateId)
            .eq("user_id", user.id)
            .order("question_group_id", { ascending: true })
            .range(from, from + 999);
          if (error) throw error;
          groupIds.push(...(data ?? []).map((bookmark) => bookmark.question_group_id));
          if (!data || data.length < 1000) break;
        }
        if (!active) return;
        const guestIds = syncStatus === "error" ? readGuestBookmarks(certificateId) : [];
        setBookmarkCount(new Set([...groupIds, ...guestIds]).size);
        setBookmarkError("");
      } catch (error) {
        if (active) {
          setBookmarkError(error instanceof Error ? error.message : "Không thể tải số câu đã lưu.");
        }
      }
    };
    void refreshCount();
    const onStorage = (event: StorageEvent) => {
      if (event.key === GUEST_BOOKMARKS_STORAGE_KEY) void refreshCount();
    };
    const onGuestDataChange = () => void refreshCount();
    window.addEventListener("storage", onStorage);
    window.addEventListener(GUEST_DATA_CHANGE_EVENT, onGuestDataChange);
    return () => {
      active = false;
      window.removeEventListener("storage", onStorage);
      window.removeEventListener(GUEST_DATA_CHANGE_EVENT, onGuestDataChange);
    };
  }, [certificateId, syncStatus, user, user?.id]);

  function startMock() {
    if (!examCode) return;
    const query = new URLSearchParams({ mode: "mock", examCode });
    router.push(`/cert/${encodeURIComponent(slug)}/study?${query}`);
  }

  function startReview() {
    const query = new URLSearchParams({ mode: "sm2", scope });
    if (scope === "exam" && scopeValue) query.set("examCode", scopeValue);
    if (scope === "topic" && scopeValue) query.set("topic", scopeValue);
    router.push(`/cert/${encodeURIComponent(slug)}/study?${query}`);
  }

  return (
    <div className="action-grid">
      <article className="action-card featured">
        <div className="action-card-head"><span>01 / THI THỬ</span><span className="action-icon" aria-hidden="true">◷</span></div>
        <h3>{text("Thi thử theo mã đề", "시험지별 모의고사")}</h3>
        <p>{text("Làm bài như kỳ thi thật, xem kết quả và giải thích sau khi nộp.", "실제 시험처럼 풀고 제출 후 해설을 확인하세요.")}</p>
        <label className="field-label" htmlFor="exam-select">{text("Chọn mã đề", "시험지 선택")}</label>
        <select className="form-control" id="exam-select" value={examCode} onChange={(event) => setExamCode(event.target.value)}>
          {exams.map((exam) => (
            <option key={exam.code} value={exam.code}>{exam.code} · {exam.questionCount} {text("câu", "문항")}</option>
          ))}
        </select>
        <div className="action-footer">
          <span>{exams.find((exam) => exam.code === examCode)?.questionCount ?? 0} câu · {examDurationMinutes} phút</span>
          <button className="button button-dark" disabled={!examCode} onClick={startMock} type="button">{text("Bắt đầu", "시작")} <span className="button-arrow">→</span></button>
        </div>
      </article>

      <article className="action-card">
        <div className="action-card-head"><span>02 / SM-2</span><span className="action-icon" aria-hidden="true">↻</span></div>
        <h3>{text("Ôn tập thông minh", "스마트 복습")}</h3>
        <p>{text("Ôn câu đến hạn bằng phương pháp lặp lại ngắt quãng.", "간격 반복 학습으로 복습하세요.")}</p>
        <label className="field-label" htmlFor="scope-select">{text("Phạm vi ôn tập", "복습 범위")}</label>
        <select
          className="form-control"
          id="scope-select"
          value={scope}
          onChange={(event) => {
            const value = event.target.value as "all" | "exam" | "topic";
            setScope(value);
            setScopeValue(value === "exam" ? exams[0]?.code ?? "" : value === "topic" ? topics[0]?.topic_ko ?? "" : "");
          }}
        >
          <option value="all">{text("Tất cả đã khử trùng lặp", "전체 중복 제거")}</option>
          <option value="exam">{text("Theo mã đề", "시험지별")}</option>
          <option value="topic">{text("Theo chủ đề", "주제별")}</option>
        </select>
        {scope !== "all" ? (
          <>
            <label className="field-label" htmlFor="scope-value">{scope === "topic" ? text("Chọn chủ đề", "주제 선택") : text("Chọn mã đề", "시험지 선택")}</label>
            <select className="form-control" id="scope-value" value={scopeValue} onChange={(event) => setScopeValue(event.target.value)}>
              {(scope === "topic" ? topics.map((topic) => ({ value: topic.topic_ko, label: `${topic.topic_ko}${topic.topic_vi ? ` · ${topic.topic_vi}` : ""}` })) : exams.map((exam) => ({ value: exam.code, label: exam.code }))).map((option) => (
                <option key={option.value} value={option.value}>{option.label}</option>
              ))}
            </select>
          </>
        ) : null}
        <div className="action-footer">
          <span>{scope === "topic" ? topics.find((topic) => topic.topic_ko === scopeValue)?.questionCount ?? 0 : scope === "exam" ? exams.find((exam) => exam.code === scopeValue)?.questionCount ?? 0 : uniqueQuestionCount} {text("câu có sẵn", "문항")}</span>
          <button className="button button-outline" disabled={scope === "exam" ? exams.length === 0 : scope === "topic" ? topics.length === 0 : false} onClick={startReview} type="button">{text("Bắt đầu ôn", "복습 시작")} <span className="button-arrow">→</span></button>
        </div>
      </article>

      <article className="action-card">
        <div className="action-card-head"><span>03 / ĐÃ LƯU</span><span className="action-icon" aria-hidden="true">☆</span></div>
        <h3>{text("Câu đã đánh dấu", "저장한 문항")}</h3>
        <p>{text("Tập trung vào những câu bạn muốn xem lại và ghi nhớ kỹ hơn.", "다시 보고 기억하고 싶은 문항을 모아보세요.")}</p>
        <div className="bookmark-summary">
          <span className="bookmark-number">{bookmarkCount}</span>
          <span>{text("câu đã lưu trong chứng chỉ này", "문항이 저장되어 있습니다")}</span>
        </div>
        {bookmarkError ? <p className="inline-error" role="status">{bookmarkError}</p> : null}
        <div className="action-footer">
          <span>{text("Đồng bộ theo tài khoản", "계정과 동기화")}</span>
          <button className="button button-outline" onClick={() => router.push(`/cert/${encodeURIComponent(slug)}/study?mode=bookmarked`)} type="button">{text("Xem câu đã lưu", "저장 문항 보기")} <span className="button-arrow">→</span></button>
        </div>
      </article>
    </div>
  );
}
