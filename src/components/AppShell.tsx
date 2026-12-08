"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

import { GoogleSignInButton } from "@/components/GoogleSignInButton";
import { OfflineBanner } from "@/components/ui/UxStates";
import { useLanguage } from "@/providers/LanguageProvider";
import { useProgress } from "@/providers/ProgressProvider";

type NavItem = {
  href: string;
  vi: string;
  ko: string;
  icon: string;
  id: "home" | "certificates" | "review" | "settings";
};

const navItems: NavItem[] = [
  { href: "/", vi: "Trang chủ", ko: "홈", icon: "⌂", id: "home" },
  { href: "/certificates", vi: "Luyện thi", ko: "학습하기", icon: "▤", id: "certificates" },
  { href: "/review", vi: "SM-2", ko: "반복학습", icon: "↻", id: "review" },
  { href: "/settings", vi: "Cài đặt", ko: "설정", icon: "⚙", id: "settings" },
];

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { text } = useLanguage();
  const { user, syncStatus, syncError, retrySync } = useProgress();
  const accountLabel = user?.email
    ?? (user ? text("Đã đăng nhập", "로그인됨") : syncStatus === "initializing" ? text("Đang kiểm tra...", "확인 중...") : text("Khách", "게스트"));

  function isActive(item: NavItem): boolean {
    if (item.id === "home") return pathname === "/";
    if (item.id === "certificates") {
      return pathname === "/certificates" || (pathname.startsWith("/cert/") && !pathname.endsWith("/study"));
    }
    if (item.id === "review") {
      return pathname === "/review" || (pathname.startsWith("/cert/") && pathname.endsWith("/study"));
    }
    return pathname === "/settings";
  }

  const navigation = (mobile = false) => (
    <nav className={mobile ? "bottom-nav" : "desktop-nav"} aria-label={text("Điều hướng chính", "주요 메뉴")}>
      {navItems.map((item) => {
        const active = isActive(item);
        return (
          <Link
            aria-current={active ? "page" : undefined}
            className={mobile ? `bottom-link${active ? " active" : ""}` : `nav-item${active ? " active" : ""}`}
            href={item.href}
            key={item.id}
          >
            {mobile ? <span className="bottom-icon" aria-hidden="true">{item.icon}</span> : null}
            <span>{text(item.vi, item.ko)}</span>
          </Link>
        );
      })}
    </nav>
  );

  return (
    <div className="site-frame">
      <header className="site-header">
        <Link className="brand" href="/" aria-label="Học nghề, trang chủ">
          <span className="brand-mark">H</span>
          <span className="brand-name">HỌC NGHỀ<span className="brand-subtitle">한국 자격증 학습</span></span>
        </Link>
        {navigation()}
        <div className="header-actions">
          <span className="guest-pill" title={accountLabel}>
            <i className="status-dot" />
            {accountLabel}
          </span>
          {user ? null : <GoogleSignInButton compact />}
        </div>
      </header>
      {syncStatus === "syncing" ? (
        <div className="sync-banner" role="status">
          {text("Đang đồng bộ dữ liệu Guest lên tài khoản...", "게스트 데이터를 계정과 동기화하고 있습니다...")}
        </div>
      ) : null}
      {syncStatus === "error" ? (
        <div className="sync-error" role="alert">
          <span>{syncError}</span>
          <button className="button button-outline button-small" onClick={() => void retrySync()} type="button">
            {text("Thử đồng bộ lại", "다시 동기화")}
          </button>
        </div>
      ) : null}
      <main className="main-content">
        <OfflineBanner />
        {children}
      </main>
      {navigation(true)}
    </div>
  );
}
