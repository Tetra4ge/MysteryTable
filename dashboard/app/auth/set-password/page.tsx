"use client";

import { Suspense, useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { AlertCircle, CheckCircle2, Eye, EyeOff, KeyRound } from "lucide-react";
import { getSupabaseBrowserClient, isSupabaseBrowserConfigured } from "@/lib/supabaseClient";

function sanitizeNextPath(rawNext: string | null): string {
  if (!rawNext || !rawNext.startsWith("/") || rawNext.startsWith("//")) {
    return "/lobby";
  }
  return rawNext;
}

function SetPasswordContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = useMemo(
    () => sanitizeNextPath(searchParams.get("next")),
    [searchParams]
  );

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);

    if (password.length < 8) {
      setError("Password must be at least 8 characters long.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }
    if (!isSupabaseBrowserConfigured()) {
      setError("Supabase is not configured in dashboard/.env.");
      return;
    }

    setBusy(true);
    try {
      const supabase = getSupabaseBrowserClient();
      const { error: updateError } = await supabase.auth.updateUser({ password });
      if (updateError) {
        setError(updateError.message);
        return;
      }
      setSuccess(true);
      setTimeout(() => {
        router.push(nextPath);
        router.refresh();
      }, 900);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save password.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-md space-y-7 py-8" data-testid="set-password-page">
      <div className="space-y-2.5 text-center">
        <p className="text-[10px] font-medium tracking-[0.24em] text-[#8F8B84] uppercase">
          Account Security
        </p>
        <h1 className="font-display text-4xl font-normal tracking-[-0.025em] text-[#F3F1EC]">
          Set your password
        </h1>
        <p className="text-sm leading-relaxed text-[#8F8B84]">
          Add a password so you can sign in instantly next time without waiting for an email code.
        </p>
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-[4px] border border-rose-400/30 bg-[#171012] p-3.5 text-sm text-rose-200"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
          <span>{error}</span>
        </div>
      )}

      {success && (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-[4px] border border-emerald-400/30 bg-[#101613] p-3.5 text-sm text-emerald-200"
        >
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
          <span>Password saved! Taking you to your lobby...</span>
        </div>
      )}

      <div className="rounded-[4px] border border-white/[0.1] bg-[#101013] p-6">
        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="space-y-1.5">
            <label
              htmlFor="new-password"
              className="block text-[10px] font-semibold tracking-[0.18em] text-[#8F8B84] uppercase"
            >
              New Password
            </label>
            <div className="relative">
              <input
                id="new-password"
                data-testid="new-password-input"
                type={showPassword ? "text" : "password"}
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 8 characters"
                className="w-full rounded-[4px] border border-white/[0.1] bg-[#0A0A0C] py-2.5 pl-3.5 pr-10 text-sm text-[#F3F1EC] placeholder:text-[#5A5752] focus:border-white/[0.35] focus:outline-none"
              />
              <button
                type="button"
                aria-label={showPassword ? "Hide password" : "Show password"}
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute right-3 top-1/2 -translate-y-1/2 cursor-pointer text-[#8F8B84] hover:text-[#F3F1EC]"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="confirm-password"
              className="block text-[10px] font-semibold tracking-[0.18em] text-[#8F8B84] uppercase"
            >
              Confirm Password
            </label>
            <input
              id="confirm-password"
              data-testid="confirm-password-input"
              type={showPassword ? "text" : "password"}
              required
              minLength={8}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Re-enter your password"
              className="w-full rounded-[4px] border border-white/[0.1] bg-[#0A0A0C] px-3.5 py-2.5 text-sm text-[#F3F1EC] placeholder:text-[#5A5752] focus:border-white/[0.35] focus:outline-none"
            />
          </div>

          <button
            type="submit"
            data-testid="save-password-btn"
            disabled={busy || success}
            className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-[4px] bg-[#E86A28] px-4 py-2.5 text-sm font-semibold text-[#0A0A0C] transition hover:bg-[#f27a38] disabled:cursor-not-allowed disabled:opacity-60"
          >
            <KeyRound className="h-4 w-4" />
            {busy ? "Saving..." : "Save Password"}
          </button>

          <Link
            href={nextPath}
            className="block text-center text-xs font-medium text-[#8F8B84] transition hover:text-[#F3F1EC]"
          >
            Skip for now
          </Link>
        </form>
      </div>
    </div>
  );
}

export default function SetPasswordPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-md py-12 text-center text-sm text-[#8F8B84]">
          Loading...
        </div>
      }
    >
      <SetPasswordContent />
    </Suspense>
  );
}
