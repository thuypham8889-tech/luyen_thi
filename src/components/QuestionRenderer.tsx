"use client";

import type { QuestionRow } from "@/lib/database.types";
import type { QuestionLanguage } from "@/providers/LanguageProvider";

const OPTION_FIELDS = [
  ["option_1_ko", "option_1_vi"],
  ["option_2_ko", "option_2_vi"],
  ["option_3_ko", "option_3_vi"],
  ["option_4_ko", "option_4_vi"],
] as const;

export function QuestionRenderer({
  question,
  questionLang,
  selectedAnswer,
  onSelect,
  showFeedback,
  disabled = false,
  text,
}: {
  question: QuestionRow;
  questionLang: QuestionLanguage;
  selectedAnswer?: number;
  onSelect?: (option: number) => void;
  showFeedback: boolean;
  disabled?: boolean;
  text: (vietnamese: string, korean: string) => string;
}) {
  return (
    <>
      <h2 className="question-text" id={`question-${question.id}`} lang="ko">
        {question.question_ko}
      </h2>
      {questionLang === "ko_vi" && question.question_vi ? (
        <p className="translation">{question.question_vi}</p>
      ) : null}

      <div
        className="answer-list"
        role="radiogroup"
        aria-label={text("Các phương án trả lời", "답변 선택")}
      >
        {OPTION_FIELDS.map(([koField, viField], index) => {
          const number = index + 1;
          const isSelected = selectedAnswer === number;
          const isCorrect = showFeedback && number === question.correct_option;
          const isIncorrect = showFeedback && isSelected && !isCorrect;
          return (
            <button
              aria-checked={isSelected}
              className={`answer-option${isSelected ? " selected" : ""}${isCorrect ? " correct" : ""}${isIncorrect ? " incorrect" : ""}`}
              disabled={disabled || !onSelect}
              key={number}
              onClick={() => onSelect?.(number)}
              role="radio"
              type="button"
            >
              <span className="answer-number">{number}</span>
              <span className="answer-copy" lang="ko">
                {question[koField]}
                {questionLang === "ko_vi" && question[viField] ? (
                  <span className="translation">{question[viField]}</span>
                ) : null}
              </span>
            </button>
          );
        })}
      </div>

      {showFeedback ? (
        <div className="explanation" aria-live="polite">
          <p>
            <b>
              {selectedAnswer === question.correct_option
                ? text("Chính xác.", "정답입니다.")
                : `${text("Chưa đúng.", "오답입니다.")} ${text("Đáp án đúng", "정답")}: ${question.correct_option}.`}
            </b>
          </p>
          {question.explanation_ko ? (
            <p lang="ko" style={{ marginTop: 6 }}>{question.explanation_ko}</p>
          ) : null}
          {questionLang === "ko_vi" && question.explanation_vi ? (
            <p className="translation">{question.explanation_vi}</p>
          ) : null}
        </div>
      ) : null}
    </>
  );
}
