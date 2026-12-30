import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { safeNext, siteUrl } from "@/lib/urls";

/** Întoarcerea din emailul de resetare a parolei (flux PKCE). */
export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");
  const base = siteUrl(request.headers);
  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(new URL(safeNext(request.nextUrl.searchParams.get("next")), base));
  }
  return NextResponse.redirect(new URL("/login?error=link", base));
}
