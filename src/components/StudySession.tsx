"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { QuestionRenderer } from "@/components/QuestionRenderer";
import {
  EmptyState,
  ErrorState,
  LoadingSkeleton,
} from "@/components/ui/UxStates";
import { getBookmarkGroupIds, readGuestBookmarks, writeGuestBookmarks } from "@/lib/bookmarks";
import type { CertificateRow, QuestionRow } from "@/lib/database.types";
import { getStudyQuestions } from "@/lib/question-queries";
import {
  readGuestProgressByGroup,
  saveGuestExamAttempt,
  saveGuestSm2Progress,
} from "@/lib/progress-sync";
import { calculateNextSm2State, type Sm2Rating, type Sm2State } from "@/lib/sm2";
import { createSupabaseBrowserClient } from "@/lib/supabase";
import { useLanguage, useQuestionSessionLanguage } from "@/providers/LanguageProvider";

type StudyMode = "mock" | "sm2" | "bookmarked";
type ConfirmationAction = "exit" | "submit" | null;
type ProgressMap = Record<string, Sm2State>;

const EMPTY_PROGRESS: ProgressMap = {};

function formatTime(seconds: number): string {
  const minutes = Math.floor(seconds / 60);
  const remaining = seconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(remaining).padStart(2, "0")}`;
}

function progressErrorMessage(error: unknown, fallback: string): string {
  return error instanceof Error ? error.message : fallback;
}

export function StudySession({
  certificate,
  questions,
  mode,
  scope,
  examCode,
  topic,
}: {
  certificate: CertificateRow;
  questions: QuestionRow[];
  mode: StudyMode;
  scope: string;
  examCode?: string;
  topic?: string;
}) {
  const router = useRouter();
  const { defaultQuestionLang, text } = useLanguage();
  const [questionLang, toggleQuestionLang] = useQuestionSessionLanguage(defaultQuestionLang);
  const [questionIndex, setQuestionIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [sessionQuestions, setSessionQuestions] = useState(questions);
  const [bookmarkIds, setBookmarkIds] = useState<string[]>([]);
  const [progressByGroup, setProgressByGroup] = useState<ProgressMap>(EMPTY_PROGRESS);
  const [dueGroupIds, setDueGroupIds] = useState<string[]>([]);
  const [includeNewCards, setIncludeNewCards] = useState(false);
  const [loadState, setLoadState] = useState<"loading" | "ready" | "error">("loading");
  const [loadError, setLoadError] = useState("");
  const [bookmarkError, setBookmarkError] = useState("");
  const [sessionError, setSessionError] = useState("");
  const [savingBookmark, setSavingBookmark] = useState(false);
  const [savingProgress, setSavingProgress] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [showReview, setShowReview] = useState(false);
  const [confirmationAction, setConfirmationAction] = useState<ConfirmationAction>(null);
  const [remainingSeconds, setRemainingSeconds] = useState(certificate.exam_duration_minutes * 60);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const userIdRef = useRef<string | null>(null);
  const finishedRef = useRef(false);

  const isMock = mode === "mock";
  const loadSessionData = useCallback(async () => {
    setLoadState("loading");
    setLoadError("");
    setBookmarkError("");

    try {
      const supabase = createSupabaseBrowserClient();
      let userId: string | null = null;
      if (supabase) {
        const { data, error } = await supabase.auth.getSession();
        if (error) throw error;
        userId = data.session?.user.id ?? null;
      }
      userIdRef.current = userId;

      const loadedBookmarkIds = supabase && userId
        ? await getBookmarkGroupIds(supabase, certificate.id, userId)
        : readGuestBookmarks(certificate.id);
      setBookmarkIds(loadedBookmarkIds);

      let loadedQuestions = questions;
      if (mode === "bookmarked") {
        if (!supabase) throw new Error("Không thể tải câu đã đánh dấu khi chưa cấu hình Supabase.");
        loadedQuestions = await getStudyQuestions(supabase, certificate.id, {
          mode: "bookmarked",
          scope: "bookmarked",
          groupIds: loadedBookmarkIds,
        });
      }
      setSessionQuestions(loadedQuestions);

      let loadedProgress: ProgressMap = {};
      if (!isMock) {
        if (supabase && userId) {
          const rows: {
            question_group_id: string;
            repetitions: number;
            interval_days: number;
            ease_factor: number;
            due_at: string;
            last_rating: Sm2Rating | null;
          }[] = [];
          for (let from = 0; ; from += 1000) {
            const { data, error } = await supabase
              .from("user_sm2_progress")
              .select("question_group_id,repetitions,interval_days,ease_factor,due_at,last_rating")
              .eq("user_id", userId)
              .order("question_group_id", { ascending: true })
              .range(from, from + 999);
            if (error) throw error;
            rows.push(...(data ?? []));
            if (!data || data.length < 1000) break;
          }
          loadedProgress = Object.fromEntries(
            rows.map((row) => [row.question_group_id, {
              repetitions: row.repetitions,
              interval_days: row.interval_days,
              ease_factor: Number(row.ease_factor),
              due_at: row.due_at,
              last_rating: row.last_rating,
            }]),
          );
        } else {
          loadedProgress = readGuestProgressByGroup();
        }
      }
      setProgressByGroup(loadedProgress);
      const now = Date.now();
      setDueGroupIds([...new Set(loadedQuestions
        .filter((question) => {
          const progress = loadedProgress[question.question_group_id];
          return !progress || Date.parse(progress.due_at) <= now;
        })
        .map((question) => question.question_group_id))]);
      setLoadState("ready");
    } catch (error) {
      setLoadError(progressErrorMessage(
        error,
        text("Không thể tải dữ liệu phiên học.", "학습 데이터를 불러올 수 없습니다."),
      ));
      setLoadState("error");
    }
  }, [certificate.id, isMock, mode, questions, text]);

  useEffect(() => {
    void loadSessionData();
  }, [loadSessionData]);

  const finishMock = useCallback(async () => {
    if (!isMock || finishedRef.current) return;
    finishedRef.current = true;
    const durationSeconds = Math.max(
      0,
      certificate.exam_duration_minutes * 60 - remainingSeconds,
    );
    setElapsedSeconds(durationSeconds);
    setSubmitted(true);
    setConfirmationAction(null);

    try {
      const supabase = createSupabaseBrowserClient();
      let userId = userIdRef.current;
      if (supabase && !userId) {
        const { data, error } = await supabase.auth.getSession();
        if (error) throw error;
        userId = data.session?.user.id ?? null;
      }

      if (supabase && userId) {
        const { error } = await supabase.from("exam_attempts").insert({
          user_id: userId,
          guest_key: null,
          certificate_id: certificate.id,
          exam_code: examCode ?? "",
          total_questions: sessionQuestions.length,
          correct_count: sessionQuestions.reduce(
            (count, question) => count + (answers[question.id] === question.correct_option ? 1 : 0),
            0,
          ),
          duration_seconds: durationSeconds,
          answers_json: answers,
        });
        if (error) throw error;
      } else {
        saveGuestExamAttempt({
          certificate_id: certificate.id,
          exam_code: examCode ?? "",
          total_questions: sessionQuestions.length,
          correct_count: sessionQuestions.reduce(
            (count, question) => count + (answers[question.id] === question.correct_option ? 1 : 0),
            0,
          ),
          duration_seconds: durationSeconds,
          answers_json: answers,
          submitted_at: new Date().toISOString(),
        });
      }
    } catch (error) {
      setSessionError(progressErrorMessage(
        error,
        text("Không thể lưu kết quả thi.", "시험 결과를 저장할 수 없습니다."),
      ));
    }
  }, [answers, certificate.exam_duration_minutes, certificate.id, examCode, isMock, remainingSeconds, sessionQuestions, text]);

  useEffect(() => {
    if (!isMock || submitted) return;
    const timerId = window.setInterval(() => {
      setRemainingSeconds((seconds) => Math.max(0, seconds - 1));
    }, 1000);
    return () => window.clearInterval(timerId);
  }, [isMock, submitted]);

  useEffect(() => {
    if (isMock && !submitted && remainingSeconds === 0) void finishMock();
  }, [finishMock, isMock, remainingSeconds, submitted]);

  const visibleQuestions = useMemo(() => {
    if (mode !== "sm2" || includeNewCards) return sessionQuestions;
    const dueGroups = new Set(dueGroupIds);
    return sessionQuestions.filter((question) => dueGroups.has(question.question_group_id));
  }, [dueGroupIds, includeNewCards, mode, sessionQuestions]);
  const currentQuestion = visibleQuestions[questionIndex];
  const selectedAnswer = currentQuestion ? answers[currentQuestion.id] : undefined;
  const correctCount = sessionQuestions.reduce(
    (count, question) => count + (answers[question.id] === question.correct_option ? 1 : 0),
    0,
  );
  const answeredCount = sessionQuestions.reduce(
    (count, question) => count + (answers[question.id] ? 1 : 0),
    0,
  );
  const correctToPass = Math.ceil(sessionQuestions.length * 0.6);
  const saveBookmark = useCallback(async (question: QuestionRow) => {
    if (savingBookmark) return;
    setSavingBookmark(true);
    setBookmarkError("");
    const wasSaved = bookmarkIds.includes(question.question_group_id);
    const nextIds = wasSaved
      ? bookmarkIds.filter((id) => id !== question.question_group_id)
      : [...bookmarkIds, question.question_group_id];

    try {
      const supabase = createSupabaseBrowserClient();
      const userId = userIdRef.current;
      if (supabase && userId) {
        if (wasSaved) {
          const { error } = await supabase
            .from("user_bookmarks")
            .delete()
            .eq("certificate_id", certificate.id)
            .eq("question_group_id", question.question_group_id)
            .eq("user_id", userId);
          if (error) throw error;
        } else {
          const { error } = await supabase.from("user_bookmarks").insert({
            user_id: userId,
            guest_key: null,
            certificate_id: certificate.id,
            question_group_id: question.question_group_id,
          });
          if (error) throw error;
        }
      } else {
        writeGuestBookmarks(certificate.id, nextIds);
      }
      setBookmarkIds(nextIds);
    } catch (error) {
      setBookmarkError(progressErrorMessage(
        error,
        text("Không thể lưu câu hỏi.", "문항을 저장할 수 없습니다."),
      ));
    } finally {
      setSavingBookmark(false);
    }
  }, [bookmarkIds, certificate.id, savingBookmark, text]);

  function chooseAnswer(option: number) {
    if (!currentQuestion || (isMock && submitted)) return;
    setAnswers((current) => ({ ...current, [currentQuestion.id]: option }));
  }

  function requestSubmit() {
    if (!isMock || submitted) return;
    if (answeredCount < sessionQuestions.length) {
      setConfirmationAction("submit");
      return;
    }
    void finishMock();
  }

  function requestExit() {
    if (isMock || answeredCount > 0) {
      setConfirmationAction("exit");
      return;
    }
    router.push(`/cert/${encodeURIComponent(certificate.slug)}`);
  }

  async function rateQuestion(rating: Sm2Rating) {
    if (!currentQuestion || !selectedAnswer || savingProgress) return;
    setSavingProgress(true);
    setSessionError("");

    try {
      const nextState = calculateNextSm2State(
        progressByGroup[currentQuestion.question_group_id],
        rating,
      );
      const supabase = createSupabaseBrowserClient();
      const userId = userIdRef.current;

      if (supabase && userId) {
        const { data: existing, error: findError } = await supabase
          .from("user_sm2_progress")
          .select("id")
          .eq("user_id", userId)
          .eq("question_group_id", currentQuestion.question_group_id)
          .maybeSingle();
        if (findError) throw findError;

        const row = {
          ...nextState,
          user_id: userId,
          guest_key: null,
          question_group_id: currentQuestion.question_group_id,
          updated_at: new Date().toISOString(),
        };
        const result = existing
          ? await supabase.from("user_sm2_progress").update(row).eq("id", existing.id)
          : await supabase.from("user_sm2_progress").insert(row);
        if (result.error) throw result.error;
      } else {
        saveGuestSm2Progress({
          ...nextState,
          updated_at: new Date().toISOString(),
          question_group_id: currentQuestion.question_group_id,
        });
      }

      setProgressByGroup((current) => ({
        ...current,
        [currentQuestion.question_group_id]: nextState,
      }));
      setQuestionIndex((index) => Math.min(index + 1, visibleQuestions.length));
    } catch (error) {
      setSessionError(progressErrorMessage(
        error,
        text("Không thể lưu tiến độ học.", "학습 기록을 저장할 수 없습니다."),
      ));
    } finally {
      setSavingProgress(false);
    }
  }

  if (loadState === "loading") {
    return <LoadingSkeleton variant="question" />;
  }

  if (loadState === "error") {
    return (
      <ErrorState
        title={text("Không thể tải phiên học", "학습 세션을 불러올 수 없습니다")}
        message={loadError}
        onRetry={() => void loadSessionData()}
        retryLabel={text("Thử lại", "다시 시도")}
      />
    );
  }

  const breadcrumb = (
    <div className="breadcrumb">
      <Link href="/">Trang chủ · 홈</Link>
      <span>/</span>
      <Link href={`/cert/${encodeURIComponent(certificate.slug)}`}>{certificate.name_ko}</Link>
      <span>/</span>
      <b>{isMock ? text("Thi thử", "모의고사") : mode === "bookmarked" ? text("Câu đã lưu", "저장 문항") : text("Ôn tập SM-2", "반복학습")}</b>
    </div>
  );

  if (isMock && submitted) {
    return (
      <>
        {breadcrumb}
        <section className="result-panel" aria-labelledby="result-title">
          <p className="eyebrow">{text("KẾT QUẢ THI THỬ", "모의고사 결과")}</p>
          <h1 id="result-title">{correctCount} / {sessionQuestions.length} {text("câu đúng", "문항 정답")}</h1>
          <p className="result-score">
            {sessionQuestions.length ? Math.round((correctCount / sessionQuestions.length) * 100) : 0}%
            {" · "}
            {correctCount >= correctToPass
              ? text("Đạt mốc tham khảo 60%", "합격 참고 기준 60% 달성")
              : text("Chưa đạt mốc tham khảo 60%", "합격 참고 기준 60% 미달")}
          </p>
          <p className="page-subtitle">
            {text("Mốc tham khảo", "합격 참고 기준")} 60%: {correctToPass} / {sessionQuestions.length} {text("câu", "문항")}
          </p>
          <p className="page-subtitle">
            {text("Thời gian làm bài", "소요 시간")}: {formatTime(elapsedSeconds)}
          </p>
          {sessionError ? <p className="save-hint" role="alert">{sessionError}</p> : null}
          <div className="result-actions">
            <button
              aria-label={questionLang === "ko" ? text("Hiện bản dịch tiếng Việt", "베트남어 번역 보기") : text("Ẩn bản dịch tiếng Việt", "베트남어 번역 숨기기")}
              className="toggle-button"
              onClick={toggleQuestionLang}
              type="button"
            >
              {questionLang === "ko" ? "한" : "한-베"}
            </button>
            <button className="button button-dark" onClick={() => setShowReview((visible) => !visible)} type="button">
              {showReview ? text("Ẩn phần xem lại", "복습 숨기기") : text("Xem lại từng câu", "문항별 복습")}
            </button>
            <Link className="button button-outline" href={`/cert/${encodeURIComponent(certificate.slug)}`}>
              {text("Về tổng quan", "개요로 돌아가기")}
            </Link>
          </div>
        </section>
        {showReview ? (
          <section className="review-list" aria-label={text("Xem lại câu trả lời", "답변 복습")}>
            {sessionQuestions.map((question, index) => (
              <article className="question-card review-card" key={question.id}>
                <div className="question-meta">
                  <span className="question-badge">{text("Câu", "문항")} {index + 1}</span>
                  <span>{question.exam_code} · #{question.question_number}</span>
                </div>
                <QuestionRenderer
                  question={question}
                  questionLang={questionLang}
                  selectedAnswer={answers[question.id]}
                  showFeedback
                  disabled
                  text={text}
                />
              </article>
            ))}
          </section>
        ) : null}
      </>
    );
  }

  if (mode === "sm2" && visibleQuestions.length === 0) {
    return (
      <>
        {breadcrumb}
        {sessionQuestions.length === 0 ? (
          <EmptyState
            title={text("Không có câu hỏi phù hợp", "해당 문항이 없습니다")}
            description={text("Hãy chọn phạm vi khác hoặc quay lại tổng quan chứng chỉ.", "다른 범위를 선택하거나 자격증으로 돌아가세요.")}
            href={`/cert/${encodeURIComponent(certificate.slug)}`}
            action={text("Quay về luyện thi", "학습하기")}
          />
        ) : (
          <EmptyState
            variant="sm2-due"
            title={text("Đã hoàn thành các thẻ đến hạn hôm nay", "오늘 복습할 카드를 모두 완료했습니다")}
            description={text("Bạn có thể luyện thêm các câu mới hoặc chưa đến hạn.", "새 문항이나 예정일이 아닌 문항도 더 연습할 수 있습니다.")}
            onAction={() => { setIncludeNewCards(true); setQuestionIndex(0); }}
            action={text("Luyện thêm câu mới", "새 문항 더 연습하기")}
          />
        )}
      </>
    );
  }

  if (mode === "bookmarked" && sessionQuestions.length === 0) {
    return (
      <>
        {breadcrumb}
        <EmptyState
          variant="bookmarks"
          title={text("Chưa có câu nào được đánh dấu", "저장한 문항이 없습니다")}
          description={text("Đánh dấu câu hỏi trong khi ôn tập để xem lại tại đây.", "복습 중 문항을 저장하면 여기에 표시됩니다.")}
          href={`/cert/${encodeURIComponent(certificate.slug)}`}
          action={text("Quay về luyện thi", "학습하기")}
        />
      </>
    );
  }

  if (!currentQuestion) {
    if (mode === "sm2" && !includeNewCards) {
      return (
        <>
          {breadcrumb}
          <EmptyState
            variant="sm2-due"
            title={text("Đã hoàn thành các thẻ đến hạn hôm nay", "오늘 복습할 카드를 모두 완료했습니다")}
            description={text("Bạn có thể luyện thêm các câu chưa đến hạn.", "예정일이 아닌 문항도 더 연습할 수 있습니다.")}
            onAction={() => { setIncludeNewCards(true); setQuestionIndex(0); }}
            action={text("Luyện thêm câu", "문항 더 연습하기")}
          />
        </>
      );
    }
    return (
      <>
        {breadcrumb}
        <EmptyState
          title={text("Đã hoàn thành lượt học", "학습을 완료했습니다")}
          description={text("Bạn đã xem hết các câu trong lượt này.", "이번 학습의 모든 문항을 완료했습니다.")}
          href={`/cert/${encodeURIComponent(certificate.slug)}`}
          action={text("Quay về luyện thi", "학습하기")}
        />
      </>
    );
  }

  return (
    <>
      {breadcrumb}
      {bookmarkError ? <p role="alert" className="save-hint">{bookmarkError}</p> : null}
      {sessionError ? <p role="alert" className="save-hint">{sessionError}</p> : null}

      <div className="session-toolbar">
        <button className="button button-quiet button-small" onClick={requestExit} type="button">
          ← {text("Thoát phiên", "나가기")}
        </button>
        <span className="session-label">
          {isMock ? `${text("THI THỬ", "모의고사")} · ${examCode ?? ""}` : mode === "bookmarked" ? text("CÂU ĐÃ ĐÁNH DẤU", "저장 문항") : `SM-2 · ${scope.toUpperCase()}`}
        </span>
        <div className="session-tools">
          {isMock ? (
            <span className="toggle-button" aria-label={text("Thời gian còn lại", "남은 시간")}>
              ◷ {formatTime(remainingSeconds)}
            </span>
          ) : null}
          <button
            aria-label={questionLang === "ko" ? text("Hiện bản dịch tiếng Việt", "베트남어 번역 보기") : text("Ẩn bản dịch tiếng Việt", "베트남어 번역 숨기기")}
            className="toggle-button"
            onClick={toggleQuestionLang}
            type="button"
          >
            {questionLang === "ko" ? "한" : "한-베"}
          </button>
          <button
            aria-label={bookmarkIds.includes(currentQuestion.question_group_id) ? text("Bỏ đánh dấu", "저장 해제") : text("Đánh dấu câu hỏi", "문항 저장")}
            aria-pressed={bookmarkIds.includes(currentQuestion.question_group_id)}
            className={`toggle-button${bookmarkIds.includes(currentQuestion.question_group_id) ? " selected" : ""}`}
            disabled={savingBookmark}
            onClick={() => void saveBookmark(currentQuestion)}
            type="button"
          >
            {bookmarkIds.includes(currentQuestion.question_group_id) ? "★" : "☆"}
          </button>
        </div>
      </div>

      <div className="session-progress">
        <div className="session-progress-label">
          <b>{text("CÂU", "문항")} {String(questionIndex + 1).padStart(2, "0")} <span style={{ color: "#999" }}>/ {visibleQuestions.length}</span></b>
          <span>{answeredCount} {text("đã trả lời", "답변 완료")}</span>
        </div>
        <div className="progress-track">
          <span style={{ width: `${((questionIndex + 1) / visibleQuestions.length) * 100}%` }} />
        </div>
      </div>

      <div className="study-layout">
        <section className="question-card" aria-labelledby={`question-${currentQuestion.id}`}>
          <div className="question-meta">
            <span className="question-badge" lang="ko">{currentQuestion.topic_ko}</span>
            <span>{currentQuestion.exam_code} · #{currentQuestion.question_number}</span>
          </div>
          <QuestionRenderer
            question={currentQuestion}
            questionLang={questionLang}
            selectedAnswer={selectedAnswer}
            onSelect={chooseAnswer}
            showFeedback={Boolean(selectedAnswer) && !isMock}
            disabled={isMock && submitted}
            text={text}
          />

          {!isMock && selectedAnswer ? (
            <div className="rating-panel">
              <b>{text("Đánh giá mức độ ghi nhớ", "기억 정도 평가")}</b>
              <div className="rating-grid">
                {([
                  ["again", text("Sai", "다시")],
                  ["hard", text("Khó", "어려움")],
                  ["easy", text("Dễ", "쉬움")],
                ] as const).map(([rating, label]) => {
                  const intervalDays = calculateNextSm2State(
                    progressByGroup[currentQuestion.question_group_id],
                    rating,
                  ).interval_days;
                  return (
                    <button
                      className="button button-outline"
                      disabled={savingProgress}
                      key={rating}
                      onClick={() => void rateQuestion(rating)}
                      type="button"
                    >
                      {label}<small>{intervalDays} {text("ngày", "일")}</small>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : null}

          <div className="study-controls">
            <button
              className="button button-quiet"
              disabled={questionIndex === 0}
              onClick={() => setQuestionIndex((index) => Math.max(0, index - 1))}
              type="button"
            >
              ← {text("Câu trước", "이전 문항")}
            </button>
            <span>{isMock && !submitted ? text("Có thể đổi đáp án trước khi nộp.", "제출 전 답을 변경할 수 있습니다.") : ""}</span>
            {isMock ? (
              <button className="button button-dark" onClick={requestSubmit} type="button">
                {text("Nộp bài", "제출")} <span className="button-arrow">→</span>
              </button>
            ) : (
              <button
                className="button button-quiet"
                disabled
                type="button"
              >
                {text("Chọn mức độ để tiếp tục", "평가 후 다음 문항")}
              </button>
            )}
          </div>
        </section>

        <aside className="question-map">
          <div className="question-map-title">
            <h3>{text("Danh sách câu", "문항 목록")}</h3>
            <span className="save-hint">{questionIndex + 1}/{visibleQuestions.length}</span>
          </div>
          <div className="question-map-grid">
            {visibleQuestions.map((question, index) => (
              <button
                aria-label={`${text("Câu", "문항")} ${index + 1}${answers[question.id] ? `, ${text("đã trả lời", "답변 완료")}` : ""}`}
                className={`map-button${index === questionIndex ? " current" : ""}${answers[question.id] ? " answered" : ""}`}
                key={`${question.id}-${index}`}
                onClick={() => setQuestionIndex(index)}
                type="button"
              >
                {index + 1}
              </button>
            ))}
          </div>
          {isMock ? (
            <p className="account-copy">
              {answeredCount}/{sessionQuestions.length} {text("câu đã trả lời", "문항 답변 완료")}
            </p>
          ) : null}
        </aside>
      </div>

      <footer className="page-footer">
        <span>HỌC NGHỀ · 학습 공간</span>
        <Link href={`/cert/${encodeURIComponent(certificate.slug)}`}>{text("Quay về tổng quan", "자격증 개요")} →</Link>
      </footer>

      {confirmationAction ? (
        <div className="dialog-backdrop">
          <section
            aria-labelledby="study-confirmation-title"
            aria-modal="true"
            className="confirm-dialog"
            role="dialog"
          >
            <h2 id="study-confirmation-title">
              {confirmationAction === "submit" ? text("Nộp bài thi thử?", "모의고사를 제출할까요?") : text("Thoát phiên học?", "학습을 종료할까요?")}
            </h2>
            <p>
              {confirmationAction === "submit"
                ? text("Bạn vẫn còn câu chưa trả lời. Kết quả sẽ được chốt ngay sau khi nộp.", "아직 답하지 않은 문항이 있습니다. 제출하면 결과가 확정됩니다.")
                : text("Tiến độ và câu trả lời của phiên hiện tại có thể chưa được lưu.", "현재 세션의 진행 상황과 답변은 저장되지 않을 수 있습니다.")}
            </p>
            <div className="dialog-actions">
              <button className="button button-outline" onClick={() => setConfirmationAction(null)} type="button">
                {text("Tiếp tục làm", "계속하기")}
              </button>
              <button
                className="button button-dark"
                onClick={() => {
                  if (confirmationAction === "submit") {
                    void finishMock();
                  } else {
                    router.push(`/cert/${encodeURIComponent(certificate.slug)}`);
                  }
                }}
                type="button"
              >
                {confirmationAction === "submit" ? text("Nộp bài", "제출") : text("Thoát phiên", "나가기")}
              </button>
            </div>
          </section>
        </div>
      ) : null}
      {isMock ? <span className="sr-only" aria-live="polite">{formatTime(remainingSeconds)}</span> : null}
    </>
  );
}
