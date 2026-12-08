"use client";

import { useRef, useState } from "react";
import type { FormEvent } from "react";
import type { RegistrationCode, RegistrationField } from "@/lib/registration-contract";
import styles from "./registration.module.css";

const messages = {
  created: "특강 신청이 완료되었습니다.",
  already_registered: "이미 접수가 완료된 신청입니다.",
  number_conflict: "입력하신 학번으로 신청을 진행할 수 없습니다. 운영 담당자에게 문의해 주세요.",
  not_open: "아직 신청 접수 전입니다. 신청 시작 시각을 확인해 주세요.",
  closed: "특강 신청 접수가 마감되었습니다.",
  full: "신청 정원이 모두 찼습니다.",
  lecture_unavailable: "특강 정보를 확인할 수 없습니다. 잠시 후 다시 시도해 주세요.",
  invalid_input: "입력한 내용을 확인해 주세요.",
  unavailable: "신청 결과를 확인하지 못했습니다. 입력한 내용으로 다시 시도해 주세요.",
} as const satisfies Record<RegistrationCode, string>;

const labels = { studentNumber: "학번", studentName: "이름" } as const;
const fieldNames = ["studentNumber", "studentName"] as const;
type Outcome = { readonly code: RegistrationCode; readonly fields?: readonly RegistrationField[] };

function readOutcome(body: unknown): Outcome {
  if (typeof body !== "object" || body === null || !("code" in body) ||
    typeof body.code !== "string" || !Object.hasOwn(messages, body.code)) return { code: "unavailable" };
  const code = Object.keys(messages).find((key): key is RegistrationCode => key === body.code);
  if (!code) return { code: "unavailable" };
  const fields: readonly unknown[] = "fields" in body && Array.isArray(body.fields) ? body.fields : [];
  return { code, fields: fieldNames.filter((field) => fields.includes(field)) };
}

export function RegistrationForm() {
  const [pending, setPending] = useState(false);
  const [outcome, setOutcome] = useState<Outcome>();
  const submitting = useRef(false);

  function showResult(result: Outcome, form: HTMLFormElement) {
    setOutcome(result);
    const firstField = result.fields?.[0];
    if (firstField) {
      requestAnimationFrame(() => form.querySelector<HTMLInputElement>(`#${firstField}`)?.focus());
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current) return;
    const form = event.currentTarget;
    const fields = new FormData(form);
    const empty = fieldNames.filter((key) => !String(fields.get(key) ?? "").trim());
    if (empty.length) {
      showResult({ code: "invalid_input", fields: empty }, form);
      return;
    }

    submitting.current = true;
    setPending(true);
    setOutcome(undefined);
    try {
      const response = await fetch("/api/registrations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(Object.fromEntries(fields)),
        signal: AbortSignal.timeout(12000),
      });
      showResult(readOutcome(await response.json()), form);
    } catch (error) {
      if (!(error instanceof Error)) throw error;
      showResult({ code: "unavailable" }, form);
    } finally {
      submitting.current = false;
      setPending(false);
    }
  }

  const completed = outcome?.code === "created" || outcome?.code === "already_registered";
  return (
    <>
      <div aria-live="polite" aria-atomic="true">
        {outcome && (
          <p className={`${styles["result"]} ${completed ? styles["success"] : styles["failure"]}`}>
            {messages[outcome.code]}
          </p>
        )}
      </div>
      <form
        className={styles["form"]}
        method="post"
        action="/api/registrations"
        hidden={completed}
        onSubmit={submit}
        noValidate
      >
        {fieldNames.map((field) => {
          const invalid = outcome?.fields?.includes(field);
          return (
            <div className={styles["field"]} key={field}>
              <label htmlFor={field}>{labels[field]}</label>
              <input
                id={field}
                name={field}
                minLength={1}
                maxLength={field === "studentNumber" ? 32 : 80}
                autoComplete={field === "studentNumber" ? "off" : "name"}
                autoCapitalize="none"
                spellCheck={false}
                readOnly={pending}
                required
                aria-invalid={invalid}
                aria-describedby={invalid ? `${field}-error` : undefined}
              />
              {invalid && <p id={`${field}-error`} className={styles["fieldError"]}>
                {field === "studentNumber" ? "학교에서 사용하는 학번 형식에 맞게 입력해 주세요." : "이름을 확인해 주세요."}
              </p>}
            </div>
          );
        })}
        <button className="button button-primary" type="submit" disabled={pending}>
          {pending ? "신청하는 중…" : "신청하기"} <span aria-hidden="true">→</span>
        </button>
        <noscript><p>신청하려면 브라우저에서 JavaScript를 켜 주세요.</p></noscript>
      </form>
    </>
  );
}
