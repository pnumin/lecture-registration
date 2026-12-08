import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { authConfig } from "@/lib/config";
import { connectDatabase } from "@/lib/database";

export async function authClient(writable = false) {
  const config = authConfig();
  if (!config) return null;
  const store = await cookies();
  return createServerClient(config.url, config.publishableKey, {
    cookies: {
      getAll: () => store.getAll(),
      setAll(cookiesToSet) {
        if (!writable) return;
        for (const { name, value, options } of cookiesToSet) store.set(name, value, options);
      },
    },
  });
}

export async function adminPermission(userId: string) {
  const db = connectDatabase();
  if (!db) return "unavailable";
  const { data, error } = await db.client.from("admin_users")
    .select("user_id").eq("user_id", userId).maybeSingle();
  if (error) return "unavailable";
  return data ? "allowed" : "denied";
}
