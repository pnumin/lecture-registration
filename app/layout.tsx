import Link from "next/link";
import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "특강 신청", template: "%s | 특강 신청" },
  description: "특강 일정과 접수 상태를 확인하고 학번과 이름으로 신청하세요.",
};

export default function RootLayout({ children }: { readonly children: ReactNode }) {
  return (
    <html lang="ko">
      <body>
        <a className="skip-link" href="#main">본문으로 이동</a>
        <header className="site-header">
          <nav className="container site-nav" aria-label="주 메뉴">
            <Link className="brand" href="/" prefetch={false}>
              <span className="brand-mark" aria-hidden="true"><span /></span>
              특강 신청
            </Link>
            <Link className="nav-link" href="/admin/login" prefetch={false}>담당자 로그인</Link>
          </nav>
        </header>
        {children}
      </body>
    </html>
  );
}
