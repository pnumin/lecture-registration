import { currentLecture } from "@/lib/database";
import { schoolNumberPattern } from "@/lib/config";
import { formatTime } from "@/lib/format";
import { RegistrationForm } from "./registration-form";
import styles from "./registration.module.css";

export const dynamic = "force-dynamic";

const statusLabel = {
  open: "접수 중", not_open: "접수 예정", closed: "접수 마감", full: "정원 마감",
} as const;

const unavailable = {
  not_open: "접수 시작 시각부터 신청할 수 있습니다.",
  closed: "이번 특강의 신청 접수가 마감되었습니다.",
  full: "신청 정원이 모두 찼습니다.",
} as const;

export default async function StudentPage() {
  const lecture = await currentLecture();
  if (!lecture) {
    return (
      <main id="main" className="container narrow">
        <section className="panel">
          <h1>특강 정보를 준비 중입니다</h1>
          <p className="muted">특강 정보를 불러올 수 없습니다. 잠시 후 다시 확인해 주세요.</p>
        </section>
      </main>
    );
  }

  const numberPattern = schoolNumberPattern();
  return (
    <main id="main" className={`container ${styles["page"]}`}>
      <div className={styles["grid"]}>
        <section className={styles["lecture"]} aria-labelledby="lecture-title">
          <span className={styles["badge"]} data-status={lecture.status}>{statusLabel[lecture.status]}</span>
          <h1 id="lecture-title">{lecture.title}</h1>
          <dl className={styles["details"]}>
            <div><dt>특강 일시</dt><dd><time dateTime={lecture.starts_at}>{formatTime(lecture.starts_at)}</time></dd></div>
            <div><dt>장소</dt><dd>{lecture.venue}</dd></div>
            <div>
              <dt>신청 기간</dt>
              <dd className={styles["period"]}>
                <time dateTime={lecture.registration_opens_at}>{formatTime(lecture.registration_opens_at)}</time>
                <span className={styles["periodEnd"]}>
                  <span aria-hidden="true">–</span>
                  <time dateTime={lecture.registration_closes_at}>{formatTime(lecture.registration_closes_at)}</time>
                </span>
              </dd>
            </div>
            {lecture.capacity !== null && <div><dt>정원</dt><dd>{lecture.capacity.toLocaleString("ko-KR")}명</dd></div>}
          </dl>
        </section>
        <section className={`panel ${styles["apply"]}`} aria-labelledby="apply-title">
          <h2 id="apply-title">특강 신청서</h2>
          {lecture.status === "open" && numberPattern.kind !== "invalid"
            ? <RegistrationForm />
            : <p className={styles["notice"]}>{lecture.status === "open"
              ? "신청을 준비하고 있습니다. 잠시 후 다시 확인해 주세요."
              : unavailable[lecture.status]}</p>}
          <div className={styles["privacy"]}>
            <p>학번과 이름은 특강 신청 접수 및 명단 관리에 사용됩니다.</p>
            <p><strong>신청 문의</strong> {lecture.contact}</p>
          </div>
        </section>
      </div>
    </main>
  );
}
