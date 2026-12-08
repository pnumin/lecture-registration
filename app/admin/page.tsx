import Link from "next/link";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { signOut } from "./actions";
import { adminPermission, authClient } from "@/lib/auth";
import { currentLecture, registrationRoster, rosterPageSize } from "@/lib/database";
import { formatTime } from "@/lib/format";
import styles from "./admin.module.css";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "신청 명단",
  robots: { index: false, follow: false },
};

export default async function AdminPage({
  searchParams,
}: { readonly searchParams: Promise<{ readonly page?: string | string[] }> }) {
  const auth = await authClient();
  if (!auth) redirect("/admin/login?state=unavailable");
  const { data, error } = await auth.auth.getUser();
  if (error || !data.user) redirect("/admin/login");

  const permission = await adminPermission(data.user.id);
  if (permission !== "allowed") redirect(`/admin/login?state=${permission}`);

  const { page: requestedPage } = await searchParams;
  const parsed = typeof requestedPage === "string" && /^[1-9][0-9]{0,6}$/.test(requestedPage)
    ? Number(requestedPage) : 1;
  const [lecture, roster] = await Promise.all([currentLecture(), registrationRoster(parsed)]);
  if (roster?.kind === "page_out_of_range") redirect("/admin");
  const pageCount = roster ? Math.max(1, Math.ceil(roster.count / rosterPageSize)) : 1;

  return (
    <main id="main" className={`container ${styles["dashboard"]}`}>
      <header className={styles["dashboardHeader"]}>
        <div>
          <h1>특강 신청 명단</h1>
          {lecture && <p className="muted">{lecture.title}</p>}
        </div>
        <form action={signOut}>
          <button className="button button-secondary" type="submit">로그아웃</button>
        </form>
      </header>
      {!lecture || !roster ? (
        <section className="panel"><p role="status">신청 명단을 불러오지 못했습니다. 잠시 후 다시 확인해 주세요.</p></section>
      ) : (
        <section className={styles["roster"]} aria-labelledby="roster-heading">
          <div className={styles["summary"]}>
            <h2 id="roster-heading">접수 현황</h2>
            <p><strong>{roster.count.toLocaleString("ko-KR")}</strong>명</p>
          </div>
          {roster.rows.length ? (
            <table className={styles["table"]}>
              <thead><tr><th scope="col">학번</th><th scope="col">이름</th><th scope="col">접수 시각</th></tr></thead>
              <tbody>
                {roster.rows.map((row) => (
                  <tr key={row.id}>
                    <td>{row.student_number}</td>
                    <td>{row.student_name}</td>
                    <td><time dateTime={row.created_at}>{formatTime(row.created_at)}</time></td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : <p className={styles["empty"]}>아직 접수된 신청이 없습니다.</p>}
          {pageCount > 1 && (
            <nav className={styles["pagination"]} aria-label="명단 페이지">
              {parsed > 1 && <Link href={`/admin?page=${parsed - 1}`} prefetch={false}>이전</Link>}
              <span>{parsed} / {pageCount}</span>
              {parsed < pageCount && <Link href={`/admin?page=${parsed + 1}`} prefetch={false}>다음</Link>}
            </nav>
          )}
        </section>
      )}
    </main>
  );
}
