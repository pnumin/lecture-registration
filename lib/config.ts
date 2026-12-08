import "server-only";
import { z } from "zod";

const settings = z.object({
  url: z.url().regex(/^https?:\/\//),
  publishableKey: z.string().startsWith("sb_publishable_"),
});
const site = z.url().regex(/^https?:\/\//);

export function authConfig() {
  const result = settings.safeParse({
    url: process.env["NEXT_PUBLIC_SUPABASE_URL"],
    publishableKey: process.env["NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY"],
  });
  return result.success ? result.data : null;
}

export function databaseConfig() {
  const auth = authConfig();
  const secret = z.string().startsWith("sb_secret_").safeParse(process.env["SUPABASE_SECRET_KEY"]);
  const lectureId = z.uuid().safeParse(process.env["ACTIVE_LECTURE_ID"]);
  if (!auth || !secret.success || !lectureId.success) return null;
  return { url: auth.url, secretKey: secret.data, lectureId: lectureId.data };
}

export function appOrigin() {
  const parsed = site.safeParse(process.env["APP_URL"]);
  return parsed.success ? new URL(parsed.data).origin : null;
}

export function schoolNumberPattern() {
  const pattern = process.env["STUDENT_NUMBER_PATTERN"]?.trim();
  if (!pattern) return { kind: "default" } as const;
  try {
    return { kind: "configured", pattern: new RegExp(`^(?:${pattern})$`, "u") } as const;
  } catch (error) {
    if (!(error instanceof SyntaxError)) throw error;
    return { kind: "invalid" } as const;
  }
}
