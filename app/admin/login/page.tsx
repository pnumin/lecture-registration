import Link from "next/link";
import type { Metadata } from "next";
import { signInWithKakao, signOut } from "@/app/admin/actions";
import { authClient } from "@/lib/auth";
import { appOrigin, authConfig } from "@/lib/config";
import styles from "../admin.module.css";

export const metadata: Metadata = {
  title: "담당자 로그인",
  robots: { index: false, follow: false },
};

const message = {
  failed: "카카오 인증을 완료하지 못했습니다. 다시 로그인해 주세요.",
  denied: "이 계정에 명단 조회 권한이 없습니다. 운영 관리자에게 권한을 요청해 주세요.",
  unavailable: "담당자 인증을 이용할 수 없습니다. 잠시 후 다시 시도해 주세요.",
  signout_failed: "로그아웃을 완료하지 못했습니다. 다시 시도해 주세요.",
} as const;

export default async function LoginPage({
  searchParams,
}: { readonly searchParams: Promise<{ readonly state?: string | string[] }> }) {
  const { state } = await searchParams;
  const configured = Boolean(authConfig() && appOrigin());
  const notice = state === "failed" || state === "denied" ||
    state === "unavailable" || state === "signout_failed" ? message[state] : null;
  const auth = state === "denied" ? await authClient() : null;
  const result = auth ? await auth.auth.getUser() : null;
  const currentUserId = result?.data.user?.id;

  return (
    <main id="main" className="container narrow">
      <section className="panel">
        <h1>담당자 로그인</h1>
        <p className="muted">신청 명단을 확인하려면 카카오 계정으로 로그인하세요.</p>
        {(notice || !configured) && (
          <p className={styles["notice"]} role="status">{notice ?? message.unavailable}</p>
        )}
        {currentUserId && (
          <div className={styles["account"]}>
            <p>담당자 권한을 요청할 때 이 사용자 ID를 전달하세요.</p>
            <code>{currentUserId}</code>
            <Link href="/admin" prefetch={false}>승인 후 명단 열기</Link>
          </div>
        )}
        <form action={signInWithKakao} className={styles["loginForm"]}>
          <button className={`button ${styles["kakao"]}`} type="submit" disabled={!configured}>
            <span className={styles["bubble"]} aria-hidden="true" />
            카카오로 로그인
          </button>
        </form>
        {(currentUserId || state === "signout_failed") && (
          <form action={signOut} className={styles["switchAccount"]}>
            <button type="submit" className="button button-secondary">로그아웃</button>
          </form>
        )}
        <Link href="/" className={styles["back"]}>학생 신청 화면으로 돌아가기</Link>
      </section>
    </main>
  );
}
