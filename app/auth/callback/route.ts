import { NextRequest, NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getSafeNextPath } from "@/lib/safe-redirect";

export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");
  if (!code) return NextResponse.redirect(new URL("/login?error=auth_callback", request.url));

  try {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (error) {
      console.error("Supabase auth callback failed.", error.name);
      return NextResponse.redirect(new URL("/login?error=auth_callback", request.url));
    }
  } catch (error) {
    console.error("Supabase auth callback could not be completed.", error instanceof Error ? error.name : "UnknownError");
    return NextResponse.redirect(new URL("/login?error=auth_callback", request.url));
  }

  const nextPath = getSafeNextPath(request.nextUrl.searchParams.get("next"), request.url);
  return NextResponse.redirect(new URL(nextPath, request.url));
}
