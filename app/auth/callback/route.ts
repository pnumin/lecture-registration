import { NextResponse } from "next/server";
import { adminPermission, authClient } from "@/lib/auth";
import { appOrigin } from "@/lib/config";

export async function GET(request: Request) {
  const requestUrl = new URL(request.url);
  const origin = appOrigin() ?? requestUrl.origin;
  const redirect = (path: string) => NextResponse.redirect(new URL(path, origin), {
    headers: { "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" },
  });

  const code = requestUrl.searchParams.get("code");
  if (!code) return redirect("/admin/login?state=failed");

  const auth = await authClient(true);
  if (!auth) return redirect("/admin/login?state=unavailable");

  const { data, error } = await auth.auth.exchangeCodeForSession(code);
  if (error || !data.user) return redirect("/admin/login?state=failed");

  const permission = await adminPermission(data.user.id);
  if (permission === "allowed") return redirect("/admin");
  if (permission === "unavailable") return redirect("/admin/login?state=unavailable");
  return redirect("/admin/login?state=denied");
}
