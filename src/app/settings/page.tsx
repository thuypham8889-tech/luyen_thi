"use client";

import { useEffect, useState, type FormEvent } from "react";

import { GoogleSignInButton } from "@/components/GoogleSignInButton";
import { useLanguage, type QuestionLanguage, type UiLanguage } from "@/providers/LanguageProvider";
import { useProgress } from "@/providers/ProgressProvider";

export default function SettingsPage() {
  const {
    uiLang,
    setUiLang,
    defaultQuestionLang,
    setDefaultQuestionLang,
    ready,
    text,
  } = useLanguage();
  const { user, syncStatus, syncError, retrySync } = useProgress();
  const [uiChoice, setUiChoice] = useState<UiLanguage>(uiLang);
  const [questionChoice, setQuestionChoice] = useState<QuestionLanguage>(defaultQuestionLang);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (!ready) return;
    setUiChoice(uiLang);
    setQuestionChoice(defaultQuestionLang);
  }, [ready, uiLang, defaultQuestionLang]);

  function saveSettings(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setUiLang(uiChoice);
    setDefaultQuestionLang(questionChoice);
    setSaved(true);
  }

  return (
    <>
      <div className="section-head" style={{ marginTop: 0 }}>
        <div>
          <p className="eyebrow">CÁ NHÂN HÓA TRẢI NGHIỆM</p>
          <h1 className="page-title">Cài đặt</h1>
          <p>{text("Điều chỉnh không gian học phù hợp với bạn.", "학습 환경을 설정하세요.")}</p>
        </div>
      </div>

      <form className="settings-grid" onSubmit={saveSettings}>
        <div>
          <section className="settings-card">
            <div className="settings-heading">
              <span className="settings-icon" aria-hidden="true">文</span>
              <div><h2>{text("Ngôn ngữ", "언어")}</h2><p>{text("Ngôn ngữ giao diện và câu hỏi được cài riêng.", "화면 언어와 문항 언어를 별도로 설정합니다.")}</p></div>
            </div>
            <fieldset className="setting-row" style={{ borderTop: 0 }}>
              <legend className="sr-only">{text("Ngôn ngữ giao diện", "화면 언어")}</legend>
              <div><b>{text("Ngôn ngữ giao diện", "화면 언어")}</b><small>{text("Menu, nút bấm và hướng dẫn", "메뉴, 버튼 및 안내")}</small></div>
              <div className="segmented">
                <label><input checked={uiChoice === "vi_ko"} name="ui-language" onChange={() => setUiChoice("vi_ko")} type="radio" /><span>VI · 한</span></label>
                <label><input checked={uiChoice === "vi"} name="ui-language" onChange={() => setUiChoice("vi")} type="radio" /><span>Tiếng Việt</span></label>
                <label><input checked={uiChoice === "ko"} name="ui-language" onChange={() => setUiChoice("ko")} type="radio" /><span>한국어</span></label>
              </div>
            </fieldset>
            <fieldset className="setting-row">
              <legend className="sr-only">{text("Ngôn ngữ câu hỏi mặc định", "기본 문항 언어")}</legend>
              <div><b>{text("Ngôn ngữ câu hỏi mặc định", "기본 문항 언어")}</b><small>{text("Có thể chuyển đổi trong khi làm bài", "문제 풀이 중에도 전환할 수 있습니다.")}</small></div>
              <div className="segmented">
                <label><input checked={questionChoice === "ko"} name="question-language" onChange={() => setQuestionChoice("ko")} type="radio" /><span>한 · 한국어</span></label>
                <label><input checked={questionChoice === "ko_vi"} name="question-language" onChange={() => setQuestionChoice("ko_vi")} type="radio" /><span>한-베 · Song ngữ</span></label>
              </div>
            </fieldset>
          </section>
          <div className="settings-save">
            <span className="save-hint" role="status">{saved ? text("Đã lưu cài đặt trên thiết bị này.", "설정이 이 기기에 저장되었습니다.") : text("Ngôn ngữ giao diện và ngôn ngữ câu hỏi độc lập với nhau.", "화면 언어와 문항 언어는 서로 독립적입니다.")}</span>
            <button className="button button-dark" type="submit">{text("Lưu cài đặt", "설정 저장")} <span className="button-arrow">→</span></button>
          </div>
        </div>

        <aside className="settings-card">
          <p className="eyebrow">TÀI KHOẢN · 계정</p>
          <div className="account-row">
            <span className="avatar">G</span>
            <span className="account-name">
              <b>{user?.email ?? (user ? text("Tài khoản Google", "Google 계정") : text("Học viên khách", "게스트 학습자"))}</b>
              <small>{user ? text("Đã đăng nhập Google", "Google 로그인됨") : text("Đang sử dụng chế độ Guest", "게스트 모드 사용 중")}</small>
            </span>
          </div>
          <p className="account-copy">{user
            ? text("Tài khoản Google đang được dùng để đồng bộ tiến độ học tập.", "Google 계정으로 학습 기록을 동기화하고 있습니다.")
            : text("Đăng nhập Google để lưu tiến độ và tiếp tục học trên các thiết bị khác.", "Google로 로그인하여 학습 기록을 저장하고 다른 기기에서도 이어서 학습하세요.")}</p>
          {syncStatus === "syncing" ? (
            <p className="account-copy" role="status">{text("Đang đồng bộ dữ liệu Guest...", "게스트 데이터를 동기화하고 있습니다...")}</p>
          ) : null}
          {syncStatus === "error" ? (
            <>
              <p className="inline-error" role="alert">{syncError}</p>
              <button className="button button-outline" onClick={() => void retrySync()} type="button">
                {text("Thử đồng bộ lại", "다시 동기화")}
              </button>
            </>
          ) : null}
          {user ? <span className="guest-pill">{syncStatus === "ready" ? text("Đã đồng bộ", "동기화 완료") : text("Đã đăng nhập", "로그인됨")}</span> : <GoogleSignInButton />}
          <div className="account-copy">{user
            ? text("Dữ liệu Guest đã được gộp vào tài khoản sau khi đồng bộ thành công.", "동기화가 완료되면 게스트 데이터가 계정에 병합됩니다.")
            : text("Dữ liệu khách sẽ được đồng bộ sau khi hoàn tất đăng nhập.", "로그인 후 게스트 학습 데이터가 동기화됩니다.")}</div>
        </aside>
      </form>

      <footer className="page-footer"><span>HỌC NGHỀ · 학습 공간</span><span>Cài đặt lưu trên thiết bị này</span></footer>
    </>
  );
}
