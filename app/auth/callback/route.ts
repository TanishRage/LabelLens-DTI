import { NextRequest, NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getSafeNextPath } from "@/lib/safe-redirect";

export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");
  if (!code) return NextResponse.redirect(new URL("/login?error=auth_callback", request.url));

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) {
    console.error("Supabase auth callback failed.", error.name);
    return NextResponse.redirect(new URL("/login?error=auth_callback", request.url));
  }

  const nextPath = getSafeNextPath(request.nextUrl.searchParams.get("next"), request.url);
  return NextResponse.redirect(new URL(nextPath, request.url));
}
