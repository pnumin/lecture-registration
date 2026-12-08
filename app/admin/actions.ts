"use server";

import { redirect } from "next/navigation";
import { authClient } from "@/lib/auth";
import { appOrigin } from "@/lib/config";

export async function signInWithKakao() {
  const auth = await authClient(true);
  const origin = appOrigin();
  if (!auth || !origin) redirect("/admin/login?state=unavailable");

  const { data, error } = await auth.auth.signInWithOAuth({
    provider: "kakao",
    options: {
      redirectTo: new URL("/auth/callback", origin).href,
      // Supabase adds account_email to Kakao's default scopes.
      queryParams: { scope: "profile_image,profile_nickname" },
    },
  });
  if (error || !data.url) redirect("/admin/login?state=failed");
  redirect(data.url);
}

export async function signOut() {
  const auth = await authClient(true);
  if (!auth) redirect("/admin/login?state=unavailable");
  const { error } = await auth.auth.signOut({ scope: "local" });
  if (error) redirect("/admin/login?state=signout_failed");
  redirect("/admin/login");
}
