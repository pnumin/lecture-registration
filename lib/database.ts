import "server-only";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import { databaseConfig } from "@/lib/config";

const lectureSchema = z.object({
  title: z.string(),
  starts_at: z.iso.datetime({ offset: true }),
  venue: z.string(),
  registration_opens_at: z.iso.datetime({ offset: true }),
  registration_closes_at: z.iso.datetime({ offset: true }),
  capacity: z.number().int().positive().nullable(),
  contact: z.string(),
  status: z.enum(["not_open", "open", "closed", "full"]),
});

const rosterSchema = z.array(z.object({
  id: z.uuid(),
  student_number: z.string(),
  student_name: z.string(),
  created_at: z.iso.datetime({ offset: true }),
}));

export type Lecture = z.infer<typeof lectureSchema>;

export function connectDatabase() {
  const config = databaseConfig();
  if (!config) return null;
  const client = createClient(config.url, config.secretKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: {
      fetch(input, init) {
        const timeout = AbortSignal.timeout(8000);
        const signal = init?.signal ? AbortSignal.any([init.signal, timeout]) : timeout;
        return fetch(input, { ...init, cache: "no-store", signal });
      },
    },
  });
  return { client, lectureId: config.lectureId };
}

export async function currentLecture() {
  const db = connectDatabase();
  if (!db) return null;
  const { data, error } = await db.client.rpc("lecture_public_status", { p_lecture_id: db.lectureId });
  if (error) return null;
  const parsed = lectureSchema.safeParse(data);
  return parsed.success ? parsed.data : null;
}

export const rosterPageSize = 50;

export async function registrationRoster(page: number) {
  const db = connectDatabase();
  if (!db) return null;
  const first = (page - 1) * rosterPageSize;
  const { count, data, error } = await db.client
    .from("registrations")
    .select("id,student_number,student_name,created_at", { count: "exact" })
    .eq("lecture_id", db.lectureId)
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .range(first, first + rosterPageSize - 1);
  if (error?.code === "PGRST103" && page > 1) return { kind: "page_out_of_range" } as const;
  if (error || count === null) return null;
  const parsed = rosterSchema.safeParse(data);
  return parsed.success ? { kind: "roster", rows: parsed.data, count } as const : null;
}
