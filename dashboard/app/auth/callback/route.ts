import { NextResponse, type NextRequest } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabaseServer";
import { isAcademicEmail } from "@/lib/campus";

function sanitizeNextPath(rawNext: string | null): string {
  if (!rawNext || !rawNext.startsWith("/") || rawNext.startsWith("//")) {
    return "/lobby";
  }
  return rawNext;
}

export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const code = searchParams.get("code");
  const nextPath = sanitizeNextPath(searchParams.get("next"));
  const setupPassword = searchParams.get("setup_password") === "1";

  if (!code) {
    return NextResponse.redirect(`${origin}/login?error=auth_callback_failed`);
  }

  try {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);

    if (error) {
      return NextResponse.redirect(`${origin}/login?error=auth_callback_failed`);
    }

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user || !isAcademicEmail(user.email ?? "")) {
      return NextResponse.redirect(`${origin}/login?error=unverified_campus_email`);
    }

    if (setupPassword) {
      return NextResponse.redirect(
        `${origin}/auth/set-password?next=${encodeURIComponent(nextPath)}`
      );
    }

    return NextResponse.redirect(`${origin}${nextPath}`);
  } catch {
    return NextResponse.redirect(`${origin}/login?error=auth_callback_failed`);
  }
}
