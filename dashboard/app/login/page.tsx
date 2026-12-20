"use client";

import { Suspense, useEffect, useMemo, useState, type FormEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  Eye,
  EyeOff,
  KeyRound,
  Plus,
} from "lucide-react";
import { useAuth } from "@/components/auth/AuthProvider";
import { CreateHubModal } from "@/components/hubs/CreateHubModal";
import { updateMyCampus, updateMyProfile } from "@/lib/apiClient";
import {
  DEFAULT_CAMPUS_ID,
  getAllCampusHubs,
  groupHubsByCity,
  isAcademicEmail,
  loadCustomHubs,
  parseHubFromSearchParams,
  saveCustomHub,
  type CampusHub,
} from "@/lib/campus";
import { getSupabaseBrowserClient, isSupabaseBrowserConfigured } from "@/lib/supabaseClient";

const DEMO_CONTROLS_ENABLED = process.env.NEXT_PUBLIC_ENABLE_DEMO_CONTROLS === "true";
const DEMO_PASSWORD =
  process.env.NEXT_PUBLIC_DEMO_STUDENT_PASSWORD || "MysteryDemoPass123!";

type AuthTab = "signin" | "signup";
type SignUpStep = "email" | "otp" | "password";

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

  const [tab, setTab] = useState<AuthTab>("signin");
  const [signInMode, setSignInMode] = useState<"password" | "otp">("password");
  const [signUpStep, setSignUpStep] = useState<SignUpStep>("email");

  const [customHubs, setCustomHubs] = useState<CampusHub[]>([]);
  const [selectedCampus, setSelectedCampus] = useState(DEFAULT_CAMPUS_ID);
  const [invitedHub, setInvitedHub] = useState<CampusHub | null>(null);
  const [showCreateHub, setShowCreateHub] = useState(false);

  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [otpSentOnSignIn, setOtpSentOnSignIn] = useState(false);
  const [otpCode, setOtpCode] = useState("");

  const [busy, setBusy] = useState(false);
  const [demoBusy, setDemoBusy] = useState<"a" | "b" | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);

  useEffect(() => {
    let loaded = loadCustomHubs();
    const shared = parseHubFromSearchParams(searchParams);
    if (shared) {
      if (shared.isCustom) {
        loaded = saveCustomHub(shared);
      }
      setInvitedHub(shared);
      setSelectedCampus(shared.campusId);
    }
    setCustomHubs(loaded);
  }, [searchParams]);

  const hubGroups = useMemo(
    () => groupHubsByCity(getAllCampusHubs(customHubs)),
    [customHubs]
  );

  const bannerError =
    formError ?? (queryError ? ERROR_MESSAGES[queryError] ?? queryError : null);

  function switchTab(nextTab: AuthTab) {
    setTab(nextTab);
    setFormError(null);
    setInfoMessage(null);
    setOtpCode("");
    setOtpSentOnSignIn(false);
    setSignUpStep("email");
    setPassword("");
    setConfirmPassword("");
  }

  function handleCustomHubCreated(hub: CampusHub) {
    const updated = saveCustomHub(hub);
    setCustomHubs(updated);
    setSelectedCampus(hub.campusId);
    setInvitedHub(null);
  }

  async function handlePasswordSignIn(event: FormEvent) {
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
    if (!password) {
      setFormError("Enter your password, or switch to OTP / Magic Link.");
      return;
    }
    if (!isSupabaseBrowserConfigured()) {
      setFormError("Supabase is not configured in dashboard/.env.");
      return;
    }

    setBusy(true);
    try {
      const supabase = getSupabaseBrowserClient();
      const { error } = await supabase.auth.signInWithPassword({
        email: trimmedEmail,
        password,
      });

      if (error) {
        setFormError(
          `${error.message}. New here? Switch to Sign Up or use OTP / Magic Link.`
        );
        return;
      }

      await updateMyCampus(selectedCampus).catch(() => null);
      await refreshProfile();
      router.push(nextPath);
      router.refresh();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Sign-in failed.");
    } finally {
      setBusy(false);
    }
  }

  async function handleForgotPassword() {
    setFormError(null);
    setInfoMessage(null);
    const trimmedEmail = email.trim().toLowerCase();
    if (!isAcademicEmail(trimmedEmail)) {
      setFormError("Enter your verified college email first to receive a reset link.");
      return;
    }
    setBusy(true);
    try {
      const supabase = getSupabaseBrowserClient();
      const { error } = await supabase.auth.resetPasswordForEmail(trimmedEmail, {
        redirectTo: `${window.location.origin}/auth/callback?setup_password=1&next=${encodeURIComponent(nextPath)}`,
      });
      if (error) {
        setFormError(error.message);
        return;
      }
      setInfoMessage(`Password reset link sent to ${trimmedEmail}.`);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Failed to send reset link.");
    } finally {
      setBusy(false);
    }
  }

  async function handleSendOtp(event: FormEvent, isSignUp: boolean) {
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
    if (isSignUp && displayName.trim().length < 2) {
      setFormError("Enter your name (at least 2 characters) so your squad recognizes you.");
      return;
    }
    if (!isSupabaseBrowserConfigured()) {
      setFormError("Supabase is not configured in dashboard/.env.");
      return;
    }

    setBusy(true);
    try {
      const supabase = getSupabaseBrowserClient();
      const setupFlag = isSignUp ? "setup_password=1&" : "";
      const redirectTo = `${window.location.origin}/auth/callback?${setupFlag}next=${encodeURIComponent(nextPath)}`;
      const { error } = await supabase.auth.signInWithOtp({
        email: trimmedEmail,
        options: {
          emailRedirectTo: redirectTo,
          data: {
            campus_id: selectedCampus,
            ...(displayName.trim() ? { display_name: displayName.trim() } : {}),
          },
        },
      });

      if (error) {
        setFormError(error.message);
        return;
      }

      if (isSignUp) {
        setSignUpStep("otp");
      } else {
        setOtpSentOnSignIn(true);
      }
      setInfoMessage(`6-digit OTP & Magic Link sent to ${trimmedEmail}.`);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Failed to send OTP.");
    } finally {
      setBusy(false);
    }
  }

  async function handleVerifyOtp(event: FormEvent, isSignUp: boolean) {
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

      await updateMyProfile({
        campus_id: selectedCampus,
        ...(displayName.trim() ? { display_name: displayName.trim() } : {}),
      }).catch(() => null);
      await refreshProfile();

      if (isSignUp) {
        setPassword("");
        setConfirmPassword("");
        setSignUpStep("password");
        setInfoMessage("College email verified! Now set a password for instant future sign-ins.");
        return;
      }

      router.push(nextPath);
      router.refresh();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "OTP verification failed.");
    } finally {
      setBusy(false);
    }
  }

  async function handleSetPasswordAfterSignUp(event: FormEvent) {
    event.preventDefault();
    setFormError(null);

    if (password.length < 8) {
      setFormError("Password must be at least 8 characters long.");
      return;
    }
    if (password !== confirmPassword) {
      setFormError("Passwords do not match.");
      return;
    }

    setBusy(true);
    try {
      const supabase = getSupabaseBrowserClient();
      const { error } = await supabase.auth.updateUser({ password });
      if (error) {
        setFormError(error.message);
        return;
      }
      setInfoMessage("Password saved! Redirecting to your squad lobby...");
      router.push(nextPath);
      router.refresh();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Failed to save password.");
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

  const campusSelector = (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <label
          htmlFor="campus-select"
          className="block text-[10px] font-semibold tracking-[0.18em] text-[#8F8B84] uppercase"
        >
          Campus Hub
        </label>
        <button
          type="button"
          data-testid="open-create-hub-btn"
          onClick={() => setShowCreateHub(true)}
          className="inline-flex cursor-pointer items-center gap-1 text-[11px] font-medium text-[#E86A28] transition hover:text-[#f27a38]"
        >
          <Plus className="h-3 w-3" />
          Create Hub
        </button>
      </div>
      <div className="relative">
        <select
          id="campus-select"
          data-testid="campus-select"
          value={selectedCampus}
          onChange={(e) => setSelectedCampus(e.target.value)}
          disabled={busy || demoBusy !== null}
          className="w-full appearance-none rounded-[4px] border border-white/[0.1] bg-[#0A0A0C] py-2.5 pl-3.5 pr-9 text-sm text-[#F3F1EC] focus:border-white/[0.35] focus:outline-none disabled:opacity-60"
        >
          {hubGroups.map((group) => (
            <optgroup key={group.city} label={group.city} className="bg-[#0A0A0C] text-[#8F8B84]">
              {group.hubs.map((hub) => (
                <option
                  key={hub.campusId}
                  value={hub.campusId}
                  className="bg-[#0A0A0C] text-[#F3F1EC]"
                >
                  {hub.name}
                  {hub.collegesHint ? ` — ${hub.collegesHint}` : ""}
                </option>
              ))}
            </optgroup>
          ))}
        </select>
        <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8F8B84]" />
      </div>
    </div>
  );

  return (
    <div className="mx-auto max-w-md space-y-6 py-8">
      <div className="space-y-2.5 text-center">
        <p className="text-[10px] font-medium tracking-[0.24em] text-[#8F8B84] uppercase">
          Campus-Gated Access
        </p>
        <h1 className="font-display text-4xl font-normal tracking-[-0.025em] text-[#F3F1EC]">
          {tab === "signup"
            ? signUpStep === "password"
              ? "Set your password"
              : "Verify your college email"
            : "Welcome back"}
        </h1>
        <p className="text-sm leading-relaxed text-[#8F8B84]">
          Fixed ₹199 / ₹299 / ₹399 Dineout + Scenes tables for verified students across Coimbatore, Bengaluru, Delhi & custom campus hubs.
        </p>
      </div>

      {invitedHub && (
        <div
          data-testid="invited-hub-banner"
          className="rounded-[4px] border border-[#E86A28]/35 bg-[#16110E] px-4 py-3 text-center text-xs text-[#F3F1EC]"
        >
          Invited to campus hub:{" "}
          <span className="font-semibold text-[#E86A28]">
            {invitedHub.name} ({invitedHub.city})
          </span>
        </div>
      )}

      {bannerError && (
        <div
          role="alert"
          data-testid="login-error-banner"
          className="flex items-start gap-2.5 rounded-[4px] border border-rose-400/30 bg-[#171012] p-3.5 text-sm text-rose-200"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
          <span>{bannerError}</span>
        </div>
      )}

      {infoMessage && (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-[4px] border border-emerald-400/30 bg-[#101613] p-3.5 text-sm text-emerald-200"
        >
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
          <span>{infoMessage}</span>
        </div>
      )}

      <div className="rounded-[4px] border border-white/[0.1] bg-[#101013] p-6">
        {/* Clean Mode Tabs */}
        {signUpStep !== "password" && (
          <div className="mb-5 grid grid-cols-2 gap-1 rounded-[4px] border border-white/[0.08] bg-[#0A0A0C] p-1">
            <button
              type="button"
              data-testid="auth-tab-signin"
              onClick={() => switchTab("signin")}
              className={`cursor-pointer rounded-[3px] py-2 text-xs font-semibold transition ${
                tab === "signin"
                  ? "bg-[#F3F1EC] text-[#0A0A0C]"
                  : "text-[#8F8B84] hover:text-[#F3F1EC]"
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              data-testid="auth-tab-signup"
              onClick={() => switchTab("signup")}
              className={`cursor-pointer rounded-[3px] py-2 text-xs font-semibold transition ${
                tab === "signup"
                  ? "bg-[#F3F1EC] text-[#0A0A0C]"
                  : "text-[#8F8B84] hover:text-[#F3F1EC]"
              }`}
            >
              Sign Up
            </button>
          </div>
        )}

        {/* SIGN IN TAB */}
        {tab === "signin" && (
          <form
            onSubmit={
              signInMode === "password"
                ? handlePasswordSignIn
                : otpSentOnSignIn
                  ? (e) => handleVerifyOtp(e, false)
                  : (e) => handleSendOtp(e, false)
            }
            className="space-y-4"
          >
            {campusSelector}

            <div className="space-y-1.5">
              <label
                htmlFor="college-email"
                className="block text-[10px] font-semibold tracking-[0.18em] text-[#8F8B84] uppercase"
              >
                College Email
              </label>
              <input
                id="college-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                disabled={otpSentOnSignIn || busy || demoBusy !== null}
                placeholder="you@college.ac.in"
                className="w-full rounded-[4px] border border-white/[0.1] bg-[#0A0A0C] px-3.5 py-2.5 text-sm text-[#F3F1EC] placeholder:text-[#5A5752] focus:border-white/[0.35] focus:outline-none disabled:opacity-60"
              />
            </div>

            {signInMode === "password" && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="login-password"
                    className="block text-[10px] font-semibold tracking-[0.18em] text-[#8F8B84] uppercase"
                  >
                    Password
                  </label>
                  <button
                    type="button"
                    onClick={() => void handleForgotPassword()}
                    disabled={busy}
                    className="cursor-pointer text-[11px] font-medium text-[#8F8B84] transition hover:text-[#F3F1EC]"
                  >
                    Forgot password?
                  </button>
                </div>
                <div className="relative">
                  <input
                    id="login-password"
                    data-testid="login-password-input"
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    disabled={busy || demoBusy !== null}
                    placeholder="Enter your password"
                    className="w-full rounded-[4px] border border-white/[0.1] bg-[#0A0A0C] py-2.5 pl-3.5 pr-10 text-sm text-[#F3F1EC] placeholder:text-[#5A5752] focus:border-white/[0.35] focus:outline-none disabled:opacity-60"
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
            )}

            {signInMode === "otp" && otpSentOnSignIn && (
              <div className="space-y-1.5">
                <label
                  htmlFor="otp-code"
                  className="block text-[10px] font-semibold tracking-[0.18em] text-[#8F8B84] uppercase"
                >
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
                  className="w-full rounded-[4px] border border-white/[0.1] bg-[#0A0A0C] px-3.5 py-2.5 text-center font-mono text-base tracking-[0.35em] text-[#F3F1EC] placeholder:text-[#5A5752] focus:border-white/[0.35] focus:outline-none"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={busy || demoBusy !== null}
              className="w-full cursor-pointer rounded-[4px] bg-[#E86A28] px-4 py-2.5 text-sm font-semibold text-[#0A0A0C] transition hover:bg-[#f27a38] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {busy
                ? "Please wait..."
                : signInMode === "password"
                  ? "Sign In"
                  : otpSentOnSignIn
                    ? "Verify 6-Digit OTP"
                    : "Send OTP / Magic Link"}
            </button>

            <button
              type="button"
              onClick={() => {
                setFormError(null);
                setInfoMessage(null);
                setOtpSentOnSignIn(false);
                setOtpCode("");
                setSignInMode((prev) => (prev === "password" ? "otp" : "password"));
              }}
              className="w-full cursor-pointer text-xs font-medium text-[#8F8B84] transition hover:text-[#F3F1EC]"
            >
              {signInMode === "password"
                ? "Sign in with 6-digit OTP / Magic Link instead"
                : "Sign in with Password instead"}
            </button>
          </form>
        )}

        {/* SIGN UP TAB */}
        {tab === "signup" && signUpStep !== "password" && (
          <form
            onSubmit={
              signUpStep === "otp"
                ? (e) => handleVerifyOtp(e, true)
                : (e) => handleSendOtp(e, true)
            }
            className="space-y-4"
          >
            {campusSelector}

            <div className="space-y-1.5">
              <label
                htmlFor="signup-name"
                className="block text-[10px] font-semibold tracking-[0.18em] text-[#8F8B84] uppercase"
              >
                Full Name
              </label>
              <input
                id="signup-name"
                data-testid="signup-name-input"
                type="text"
                required
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                disabled={signUpStep === "otp" || busy}
                placeholder="e.g. Aarav Nair"
                className="w-full rounded-[4px] border border-white/[0.1] bg-[#0A0A0C] px-3.5 py-2.5 text-sm text-[#F3F1EC] placeholder:text-[#5A5752] focus:border-white/[0.35] focus:outline-none disabled:opacity-60"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="college-email"
                className="block text-[10px] font-semibold tracking-[0.18em] text-[#8F8B84] uppercase"
              >
                College Email
              </label>
              <input
                id="college-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                disabled={signUpStep === "otp" || busy}
                placeholder="you@college.ac.in"
                className="w-full rounded-[4px] border border-white/[0.1] bg-[#0A0A0C] px-3.5 py-2.5 text-sm text-[#F3F1EC] placeholder:text-[#5A5752] focus:border-white/[0.35] focus:outline-none disabled:opacity-60"
              />
              <p className="text-[11px] text-[#6E6B65]">
                Accepted: <span className="text-[#A8A49C]">*.edu, *.ac.in, *.edu.in</span> · Password step comes right after verifying.
              </p>
            </div>

            {signUpStep === "otp" && (
              <div className="space-y-1.5">
                <label
                  htmlFor="otp-code"
                  className="block text-[10px] font-semibold tracking-[0.18em] text-[#8F8B84] uppercase"
                >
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
                  className="w-full rounded-[4px] border border-white/[0.1] bg-[#0A0A0C] px-3.5 py-2.5 text-center font-mono text-base tracking-[0.35em] text-[#F3F1EC] placeholder:text-[#5A5752] focus:border-white/[0.35] focus:outline-none"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={busy}
              className="w-full cursor-pointer rounded-[4px] bg-[#E86A28] px-4 py-2.5 text-sm font-semibold text-[#0A0A0C] transition hover:bg-[#f27a38] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {busy
                ? "Please wait..."
                : signUpStep === "otp"
                  ? "Verify & Continue to Password"
                  : "Send Verification OTP"}
            </button>

            {signUpStep === "otp" && (
              <button
                type="button"
                onClick={() => {
                  setSignUpStep("email");
                  setOtpCode("");
                  setInfoMessage(null);
                }}
                className="w-full cursor-pointer text-xs font-medium text-[#8F8B84] hover:text-[#F3F1EC]"
              >
                Use a different college email
              </button>
            )}
          </form>
        )}

        {/* POST-SIGNUP SET PASSWORD STEP */}
        {tab === "signup" && signUpStep === "password" && (
          <form onSubmit={handleSetPasswordAfterSignUp} className="space-y-4">
            <div className="space-y-1.5">
              <label
                htmlFor="signup-password"
                className="block text-[10px] font-semibold tracking-[0.18em] text-[#8F8B84] uppercase"
              >
                Create Password
              </label>
              <div className="relative">
                <input
                  id="signup-password"
                  data-testid="signup-password-input"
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
                htmlFor="signup-confirm-password"
                className="block text-[10px] font-semibold tracking-[0.18em] text-[#8F8B84] uppercase"
              >
                Confirm Password
              </label>
              <input
                id="signup-confirm-password"
                data-testid="signup-confirm-password-input"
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
              data-testid="signup-save-password-btn"
              disabled={busy}
              className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-[4px] bg-[#E86A28] px-4 py-2.5 text-sm font-semibold text-[#0A0A0C] transition hover:bg-[#f27a38] disabled:opacity-60"
            >
              <KeyRound className="h-4 w-4" />
              {busy ? "Saving..." : "Save Password & Enter Lobby"}
            </button>

            <button
              type="button"
              onClick={() => {
                router.push(nextPath);
                router.refresh();
              }}
              className="w-full cursor-pointer text-xs font-medium text-[#8F8B84] hover:text-[#F3F1EC]"
            >
              Skip for now
            </button>
          </form>
        )}
      </div>

      {DEMO_CONTROLS_ENABLED && (
        <div
          data-testid="demo-login-panel"
          className="space-y-3.5 rounded-[4px] border border-white/[0.08] bg-[#0D0D10] p-5"
        >
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-semibold tracking-[0.18em] text-[#D6D2CA] uppercase">
              Demo Student Access
            </span>
            <span className="font-mono text-[10px] text-[#6E6B65] uppercase">
              Instant Sign-In
            </span>
          </div>
          <p className="text-xs leading-relaxed text-[#8F8B84]">
            Jump straight in with pre-verified student accounts for multi-browser squad testing.
          </p>
          <div className="grid gap-2.5 sm:grid-cols-2">
            <button
              type="button"
              data-testid="demo-login-student-a"
              disabled={busy || demoBusy !== null}
              onClick={() => void handleDemoLogin("a")}
              className="flex cursor-pointer items-center justify-center rounded-[4px] border border-white/[0.1] bg-[#141417] px-3 py-2.5 text-xs font-medium text-[#F3F1EC] transition hover:border-white/[0.28] disabled:opacity-60"
            >
              {demoBusy === "a" ? "Signing in..." : "Sign in as Student A (Host)"}
            </button>
            <button
              type="button"
              data-testid="demo-login-student-b"
              disabled={busy || demoBusy !== null}
              onClick={() => void handleDemoLogin("b")}
              className="flex cursor-pointer items-center justify-center rounded-[4px] border border-white/[0.1] bg-[#141417] px-3 py-2.5 text-xs font-medium text-[#F3F1EC] transition hover:border-white/[0.28] disabled:opacity-60"
            >
              {demoBusy === "b" ? "Signing in..." : "Sign in as Student B (Mate)"}
            </button>
          </div>
        </div>
      )}

      {showCreateHub && (
        <CreateHubModal
          onCreate={handleCustomHubCreated}
          onClose={() => setShowCreateHub(false)}
        />
      )}
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-md py-12 text-center text-sm text-[#8F8B84]">
          Loading Campus Gate...
        </div>
      }
    >
      <LoginGateContent />
    </Suspense>
  );
}
