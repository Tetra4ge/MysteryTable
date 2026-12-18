"use client";

import { Suspense, useMemo, useState, type FormEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  GraduationCap,
  KeyRound,
  Mail,
  MapPin,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { useAuth } from "@/components/auth/AuthProvider";
import { updateMyCampus } from "@/lib/apiClient";
import { CAMPUS_HUBS, DEFAULT_CAMPUS_ID, isAcademicEmail } from "@/lib/campus";
import { getSupabaseBrowserClient, isSupabaseBrowserConfigured } from "@/lib/supabaseClient";

const DEMO_CONTROLS_ENABLED = process.env.NEXT_PUBLIC_ENABLE_DEMO_CONTROLS === "true";
const DEMO_PASSWORD =
  process.env.NEXT_PUBLIC_DEMO_STUDENT_PASSWORD || "MysteryDemoPass123!";

function sanitizeNextPath(rawNext: string | null): string {
  if (!rawNext || !rawNext.startsWith("/") || rawNext.startsWith("//")) {
    return "/lobby";
  }
  return rawNext;
}

const ERROR_MESSAGES: Record<string, string> = {
  unverified_campus_email:
    "Your account does not have a verified academic email. Please sign in with a .edu, .ac.in, or .edu.in address.",
  auth_callback_failed:
    "We could not complete your sign-in link. Please request a fresh OTP or Magic Link.",
};

function LoginGateContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { refreshProfile } = useAuth();

  const nextPath = useMemo(
    () => sanitizeNextPath(searchParams.get("next")),
    [searchParams]
  );
  const queryError = searchParams.get("error");

  const [email, setEmail] = useState("");
  const [selectedCampus, setSelectedCampus] = useState(DEFAULT_CAMPUS_ID);
  const [otpSent, setOtpSent] = useState(false);
  const [otpCode, setOtpCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [demoBusy, setDemoBusy] = useState<"a" | "b" | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);

  const bannerError = formError ?? (queryError ? ERROR_MESSAGES[queryError] ?? queryError : null);

  async function handleSendOtp(event: FormEvent) {
    event.preventDefault();
    setFormError(null);
    setInfoMessage(null);

    const trimmedEmail = email.trim().toLowerCase();
    if (!isAcademicEmail(trimmedEmail)) {
      setFormError(
        "A verified college email (.edu, .ac.in, .edu.in, or allowlisted campus domain) is required."
      );
      return;
    }

    if (!isSupabaseBrowserConfigured()) {
      setFormError("Supabase is not configured in dashboard/.env.");
      return;
    }

    setBusy(true);
    try {
      const supabase = getSupabaseBrowserClient();
      const redirectTo = `${window.location.origin}/auth/callback?next=${encodeURIComponent(nextPath)}`;
      const { error } = await supabase.auth.signInWithOtp({
        email: trimmedEmail,
        options: {
          emailRedirectTo: redirectTo,
          data: {
            campus_id: selectedCampus,
          },
        },
      });

      if (error) {
        setFormError(error.message);
        return;
      }

      setOtpSent(true);
      setInfoMessage(`6-digit OTP & Magic Link sent to ${trimmedEmail}.`);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Failed to send OTP.");
    } finally {
      setBusy(false);
    }
  }

  async function handleVerifyOtp(event: FormEvent) {
    event.preventDefault();
    setFormError(null);

    const trimmedEmail = email.trim().toLowerCase();
    const cleanedToken = otpCode.trim();
    if (cleanedToken.length < 6) {
      setFormError("Enter the 6-digit OTP code from your college inbox.");
      return;
    }

    setBusy(true);
    try {
      const supabase = getSupabaseBrowserClient();
      const { error } = await supabase.auth.verifyOtp({
        email: trimmedEmail,
        token: cleanedToken,
        type: "email",
      });

      if (error) {
        setFormError(error.message);
        return;
      }

      await updateMyCampus(selectedCampus).catch(() => null);
      await refreshProfile();
      router.push(nextPath);
      router.refresh();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "OTP verification failed.");
    } finally {
      setBusy(false);
    }
  }

  async function handleDemoLogin(which: "a" | "b") {
    setFormError(null);
    setInfoMessage(null);

    if (!isSupabaseBrowserConfigured()) {
      setFormError("Supabase is not configured in dashboard/.env.");
      return;
    }

    const demoEmail =
      which === "a" ? "student.a@campus.ac.in" : "student.b@campus.ac.in";

    setDemoBusy(which);
    try {
      const supabase = getSupabaseBrowserClient();
      const { error } = await supabase.auth.signInWithPassword({
        email: demoEmail,
        password: DEMO_PASSWORD,
      });

      if (error) {
        setFormError(
          `Demo login failed for ${demoEmail}: ${error.message}. Ensure backend/scripts/seed_test_students.py has been run.`
        );
        return;
      }

      await updateMyCampus(selectedCampus).catch(() => null);
      await refreshProfile();
      router.push(nextPath);
      router.refresh();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Demo login failed.");
    } finally {
      setDemoBusy(null);
    }
  }

  return (
    <div className="mx-auto max-w-md space-y-6 py-6">
      <div className="space-y-2.5 text-center">
        <span className="inline-flex items-center gap-1.5 rounded-[4px] border border-[#E5C185]/30 bg-[#E5C185]/10 px-3 py-1 text-[11px] font-semibold tracking-[0.18em] text-[#E5C185] uppercase">
          <ShieldCheck className="h-3.5 w-3.5" />
          Campus-Gated Access
        </span>
        <h1 className="font-display text-4xl font-semibold tracking-tight text-[#F5EFE6]">
          Verify your college email
        </h1>
        <p className="text-sm text-[#A89F94]">
          Opaque ₹199 / ₹299 / ₹399 Dineout + Scenes combos are unlocked exclusively for verified students.
        </p>
      </div>

      {bannerError && (
        <div
          role="alert"
          data-testid="login-error-banner"
          className="flex items-start gap-2.5 rounded-[4px] border border-rose-500/40 bg-rose-500/10 p-3.5 text-sm text-rose-200"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
          <span>{bannerError}</span>
        </div>
      )}

      {infoMessage && (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-[4px] border border-emerald-500/40 bg-emerald-500/10 p-3.5 text-sm text-emerald-200"
        >
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
          <span>{infoMessage}</span>
        </div>
      )}

      <div className="rounded-[6px] border border-white/[0.09] bg-[#110F14] p-6 shadow-2xl">
        <form onSubmit={otpSent ? handleVerifyOtp : handleSendOtp} className="space-y-4">
          <div className="space-y-1.5">
            <label
              htmlFor="campus-select"
              className="flex items-center gap-1.5 text-[11px] font-semibold tracking-[0.16em] text-[#A89F94] uppercase"
            >
              <MapPin className="h-3.5 w-3.5 text-[#FC8019]" />
              Campus Hub
            </label>
            <select
              id="campus-select"
              value={selectedCampus}
              onChange={(e) => setSelectedCampus(e.target.value)}
              disabled={busy || demoBusy !== null}
              className="w-full rounded-[4px] border border-white/[0.1] bg-[#09080B] px-3.5 py-2.5 text-sm text-[#F5EFE6] focus:border-[#E5C185]/60 focus:outline-none"
            >
              {CAMPUS_HUBS.map((hub) => (
                <option key={hub.campusId} value={hub.campusId}>
                  {hub.name}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="college-email"
              className="flex items-center gap-1.5 text-[11px] font-semibold tracking-[0.16em] text-[#A89F94] uppercase"
            >
              <Mail className="h-3.5 w-3.5 text-[#FC8019]" />
              College Email
            </label>
            <input
              id="college-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              disabled={otpSent || busy || demoBusy !== null}
              placeholder="you@college.ac.in"
              className="w-full rounded-[4px] border border-white/[0.1] bg-[#09080B] px-3.5 py-2.5 text-sm text-[#F5EFE6] placeholder:text-[#6E665E] focus:border-[#E5C185]/60 focus:outline-none disabled:opacity-60"
            />
            <p className="text-[11px] text-[#6E665E]">
              Accepted: <code className="text-[#D7CFC5]">*.edu</code>,{" "}
              <code className="text-[#D7CFC5]">*.ac.in</code>,{" "}
              <code className="text-[#D7CFC5]">*.edu.in</code>
            </p>
          </div>

          {otpSent && (
            <div className="space-y-1.5">
              <label
                htmlFor="otp-code"
                className="flex items-center gap-1.5 text-[11px] font-semibold tracking-[0.16em] text-[#A89F94] uppercase"
              >
                <KeyRound className="h-3.5 w-3.5 text-[#FC8019]" />
                6-Digit Email OTP
              </label>
              <input
                id="otp-code"
                type="text"
                inputMode="numeric"
                maxLength={6}
                value={otpCode}
                onChange={(e) => setOtpCode(e.target.value)}
                placeholder="123456"
                className="w-full rounded-[4px] border border-white/[0.1] bg-[#09080B] px-3.5 py-2.5 text-center font-mono text-base tracking-[0.35em] text-[#F5EFE6] placeholder:text-[#6E665E] focus:border-[#E5C185]/60 focus:outline-none"
              />
            </div>
          )}

          <button
            type="submit"
            disabled={busy || demoBusy !== null}
            className="w-full cursor-pointer rounded-[4px] bg-[#FC8019] px-4 py-2.5 text-sm font-semibold text-[#080709] transition hover:bg-[#ff9138] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {busy
              ? "Please wait..."
              : otpSent
                ? "Verify 6-Digit OTP"
                : "Send OTP / Magic Link"}
          </button>

          {otpSent && (
            <button
              type="button"
              onClick={() => {
                setOtpSent(false);
                setOtpCode("");
                setInfoMessage(null);
              }}
              className="w-full cursor-pointer text-xs font-medium text-[#A89F94] hover:text-[#F5EFE6]"
            >
              Use a different college email
            </button>
          )}
        </form>
      </div>

      {DEMO_CONTROLS_ENABLED && (
        <div
          data-testid="demo-login-panel"
          className="space-y-3 rounded-[6px] border border-dashed border-[#E5C185]/35 bg-[#110F14]/80 p-5"
        >
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold tracking-[0.16em] text-[#E5C185] uppercase">
              <Sparkles className="h-3.5 w-3.5" />
              Hackathon Demo Accounts
            </span>
            <span className="rounded-[3px] border border-white/[0.08] bg-[#09080B] px-2 py-0.5 text-[10px] font-medium text-[#A89F94]">
              1-Click Test
            </span>
          </div>
          <p className="text-xs text-[#A89F94]">
            Jump straight in with pre-verified student accounts for multi-browser squad testing.
          </p>
          <div className="grid gap-2 sm:grid-cols-2">
            <button
              type="button"
              data-testid="demo-login-student-a"
              disabled={busy || demoBusy !== null}
              onClick={() => void handleDemoLogin("a")}
              className="flex cursor-pointer items-center justify-center gap-1.5 rounded-[4px] border border-white/[0.1] bg-[#09080B] px-3 py-2.5 text-xs font-semibold text-[#F5EFE6] transition hover:border-[#FC8019]/60 hover:text-white disabled:opacity-60"
            >
              <GraduationCap className="h-4 w-4 text-[#FC8019]" />
              {demoBusy === "a" ? "Signing in..." : "Sign in as Student A (Host)"}
            </button>
            <button
              type="button"
              data-testid="demo-login-student-b"
              disabled={busy || demoBusy !== null}
              onClick={() => void handleDemoLogin("b")}
              className="flex cursor-pointer items-center justify-center gap-1.5 rounded-[4px] border border-white/[0.1] bg-[#09080B] px-3 py-2.5 text-xs font-semibold text-[#F5EFE6] transition hover:border-emerald-500/60 hover:text-white disabled:opacity-60"
            >
              <GraduationCap className="h-4 w-4 text-emerald-400" />
              {demoBusy === "b" ? "Signing in..." : "Sign in as Student B (Mate)"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-md py-12 text-center text-sm text-zinc-400">
          Loading Campus Gate...
        </div>
      }
    >
      <LoginGateContent />
    </Suspense>
  );
}
