"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";
import { LoaderCircle } from "lucide-react";
import { createSupabaseBrowserClient } from "@/lib/supabase/browser";
import { getSafeNextPath } from "@/lib/safe-redirect";
import { Logo } from "@/components/ui";

type AuthMode = "login" | "register" | "forgot" | "reset";

const headings: Record<AuthMode, { title: string; description: string }> = {
  login: { title: "Welcome back", description: "Sign in to continue to your LabelLens account." },
  register: { title: "Create your account", description: "Save your scans and preferences securely." },
  forgot: { title: "Reset your password", description: "We’ll email you a secure password reset link." },
  reset: { title: "Choose a new password", description: "Use at least 8 characters for your new password." },
};

export function AuthForm({ mode, showCallbackError = false }: { mode: AuthMode; showCallbackError?: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState(showCallbackError
    ? "That email link may have expired or could not be verified. Request a new link and try again."
    : "");

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    setError("");
    const formData = new FormData(event.currentTarget);
    const email = String(formData.get("email") ?? "").trim();
    const password = String(formData.get("password") ?? "");

    try {
      const supabase = createSupabaseBrowserClient();
      if (mode === "login") {
        const { error: authError } = await supabase.auth.signInWithPassword({ email, password });
        if (authError) throw authError;
        const nextPath = getSafeNextPath(new URLSearchParams(window.location.search).get("next"), window.location.origin);
        router.replace(nextPath);
        router.refresh();
      } else if (mode === "register") {
        const fullName = String(formData.get("fullName") ?? "").trim();
        const { data, error: authError } = await supabase.auth.signUp({
          email,
          password,
          options: {
            data: { full_name: fullName },
            emailRedirectTo: `${window.location.origin}/auth/callback?next=/dashboard`,
          },
        });
        if (authError) throw authError;
        if (data.session) {
          router.replace("/dashboard");
          router.refresh();
        } else {
          setMessage("Check your email for a confirmation link to finish creating your account.");
        }
      } else if (mode === "forgot") {
        const { error: authError } = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: `${window.location.origin}/auth/callback?next=/reset-password`,
        });
        if (authError) throw authError;
        setMessage("If an account exists for that email, a password reset link is on its way.");
      } else {
        const confirmPassword = String(formData.get("confirmPassword") ?? "");
        if (password.length < 8) throw new Error("Your password must be at least 8 characters.");
        if (password !== confirmPassword) throw new Error("The passwords do not match.");
        const { error: authError } = await supabase.auth.updateUser({ password });
        if (authError) throw authError;
        router.replace("/dashboard");
        router.refresh();
      }
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  const { title, description } = headings[mode];
  const needsEmail = mode !== "reset";
  const needsPassword = mode === "login" || mode === "register" || mode === "reset";

  return (
    <main className="flex min-h-screen items-center justify-center bg-canvas px-5 py-12">
      <section className="w-full max-w-[440px] rounded-[28px] border border-[#e8ede8] bg-white p-7 shadow-[0_20px_65px_rgba(27,52,35,0.07)] sm:p-9">
        <Logo />
        <div className="mt-10">
          <h1 className="text-[28px] font-semibold tracking-[-0.04em] text-ink">{title}</h1>
          <p className="mt-2 text-sm leading-6 text-muted">{description}</p>
        </div>
        <form className="mt-7 space-y-4" onSubmit={handleSubmit}>
          {mode === "register" && (
            <label className="block text-xs font-semibold text-[#46544a]">
              Full name
              <input name="fullName" autoComplete="name" required maxLength={100} className="auth-input mt-2" />
            </label>
          )}
          {needsEmail && (
            <label className="block text-xs font-semibold text-[#46544a]">
              Email address
              <input name="email" type="email" autoComplete="email" required maxLength={254} className="auth-input mt-2" />
            </label>
          )}
          {needsPassword && (
            <label className="block text-xs font-semibold text-[#46544a]">
              {mode === "reset" ? "New password" : "Password"}
              <input name="password" type="password" autoComplete={mode === "login" ? "current-password" : "new-password"} required minLength={mode === "login" ? 1 : 8} maxLength={128} className="auth-input mt-2" />
            </label>
          )}
          {mode === "reset" && (
            <label className="block text-xs font-semibold text-[#46544a]">
              Confirm new password
              <input name="confirmPassword" type="password" autoComplete="new-password" required minLength={8} maxLength={128} className="auth-input mt-2" />
            </label>
          )}
          {error && <p role="alert" className="rounded-xl bg-[#fff0ed] px-3 py-2.5 text-xs leading-5 text-[#9a4337]">{error}</p>}
          {message && <p role="status" className="rounded-xl bg-[#edf6ef] px-3 py-2.5 text-xs leading-5 text-forest">{message}</p>}
          <button type="submit" disabled={busy} aria-busy={busy} className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-forest px-4 py-3 text-sm font-semibold text-white transition hover:bg-[#234a32] disabled:cursor-wait disabled:opacity-65">
            {busy && <LoaderCircle size={16} className="animate-spin" aria-hidden="true" />}
            {busy ? "Please wait…" : mode === "login" ? "Sign in" : mode === "register" ? "Create account" : mode === "forgot" ? "Send reset link" : "Update password"}
          </button>
        </form>
        <div className="mt-6 flex flex-wrap justify-between gap-3 text-xs text-muted">
          {mode === "login" && <><Link className="font-semibold text-forest hover:underline" href="/forgot-password">Forgot password?</Link><span>New here? <Link className="font-semibold text-forest hover:underline" href="/register">Create an account</Link></span></>}
          {mode === "register" && <span>Already have an account? <Link className="font-semibold text-forest hover:underline" href="/login">Sign in</Link></span>}
          {(mode === "forgot" || mode === "reset") && <Link className="font-semibold text-forest hover:underline" href="/login">Back to sign in</Link>}
        </div>
      </section>
    </main>
  );
}
