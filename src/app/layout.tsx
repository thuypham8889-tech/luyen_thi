import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import type { ReactNode } from "react";

import { AppShell } from "@/components/AppShell";
import { LanguageProvider } from "@/providers/LanguageProvider";
import { ProgressProvider } from "@/providers/ProgressProvider";

import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-inter",
});

export const metadata: Metadata = {
  applicationName: "Học nghề · 자격증 학습",
  title: {
    default: "Học nghề · 한국 자격증 학습",
    template: "%s · Học nghề",
  },
  description: "Ôn thi lý thuyết chứng chỉ nghề Hàn Quốc bằng tiếng Hàn và tiếng Việt.",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Học nghề",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#f7f9fc",
};

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="vi" className={inter.variable}>
      <body>
        <LanguageProvider>
          <ProgressProvider>
            <AppShell>{children}</AppShell>
          </ProgressProvider>
        </LanguageProvider>
      </body>
    </html>
  );
}
