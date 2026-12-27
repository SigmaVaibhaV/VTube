"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";
import { supabase } from "@/lib/supabase";

type ResetStep = "request" | "verify" | "password";

export default function ResetPage() {
  const router = useRouter();
  const [step, setStep] = useState<ResetStep>("request");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  const normalizedEmail = email.trim().toLowerCase();

  function validateEmail() {
    if (!normalizedEmail) return "Email is required.";
    if (!normalizedEmail.endsWith("@gmail.com")) {
      return "Only @gmail.com email addresses are allowed.";
    }
    return "";
  }

  async function sendCode() {
    setError("");
    setMessage("");

    const emailError = validateEmail();
    if (emailError) {
      setError(emailError);
      return;
    }

    setLoading(true);
    const { error: resetError } = await supabase.auth.resetPasswordForEmail(normalizedEmail);
    setLoading(false);

    if (resetError) {
      setError(resetError.message);
      return;
    }

    setStep("verify");
    setMessage("A password reset code was sent to your Gmail.");
  }

  async function handleRequestCode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await sendCode();
  }

  async function handleVerifyCode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setMessage("");

    if (!code.trim()) {
      setError("Enter the password reset code from your email.");
      return;
    }

    setLoading(true);
    const { error: verifyError } = await supabase.auth.verifyOtp({
      email: normalizedEmail,
      token: code.trim(),
      type: "recovery",
    });
    setLoading(false);

    if (verifyError) {
      setError(verifyError.message);
      return;
    }

    setStep("password");
    setMessage("Code verified. Choose a new password.");
  }

  async function handleUpdatePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setMessage("");

    if (password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setLoading(true);
    const { error: updateError } = await supabase.auth.updateUser({ password });
    setLoading(false);

    if (updateError) {
      setError(updateError.message);
      return;
    }

    setMessage("Password updated successfully.");
    router.push("/login");
    router.refresh();
  }

  return (
    <main className="auth-page">
      <section className="auth-card" aria-labelledby="reset-title">
        <Link className="auth-brand" href="/" aria-label="VTube home">
          <span className="brand-logo">V</span>
          <span className="brand-name">VTube</span>
        </Link>

        <h1 id="reset-title">
          {step === "request"
            ? "Reset your password"
            : step === "verify"
              ? "Enter reset code"
              : "Choose a new password"}
        </h1>
        <p className="auth-subtitle">
          {step === "request"
            ? "We will email a code to your Gmail."
            : step === "verify"
              ? "Enter the code from your email."
              : "Create a strong password for your account."}
        </p>

        {error && <div className="auth-alert auth-alert-error" role="alert">{error}</div>}
        {message && <div className="auth-alert auth-alert-success" role="status">{message}</div>}

        {step === "request" && (
          <form className="auth-form" onSubmit={handleRequestCode}>
            <label htmlFor="email">Email</label>
            <input
              id="email"
              name="email"
              type="email"
              autoComplete="email"
              placeholder="you@gmail.com"
              value={email}
              onChange={(event) => {
                setEmail(event.target.value);
                setError("");
              }}
            />
            <button className="auth-submit" type="submit" disabled={loading}>
              {loading ? "Sending code..." : "Email reset code"}
            </button>
          </form>
        )}

        {step === "verify" && (
          <form className="auth-form" onSubmit={handleVerifyCode}>
            <label htmlFor="code">Reset code</label>
            <input
              id="code"
              name="code"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              placeholder="123456"
              value={code}
              onChange={(event) => {
                setCode(event.target.value);
                setError("");
              }}
            />
            <button className="auth-submit" type="submit" disabled={loading}>
              {loading ? "Verifying..." : "Verify code"}
            </button>
            <button
              className="auth-secondary"
              type="button"
              onClick={sendCode}
              disabled={loading}
            >
              Resend code
            </button>
          </form>
        )}

        {step === "password" && (
          <form className="auth-form" onSubmit={handleUpdatePassword}>
            <label htmlFor="password">New password</label>
            <input
              id="password"
              name="password"
              type="password"
              autoComplete="new-password"
              placeholder="At least 6 characters"
              value={password}
              onChange={(event) => {
                setPassword(event.target.value);
                setError("");
              }}
            />

            <label htmlFor="confirm-password">Confirm new password</label>
            <input
              id="confirm-password"
              name="confirmPassword"
              type="password"
              autoComplete="new-password"
              placeholder="Re-enter your password"
              value={confirmPassword}
              onChange={(event) => {
                setConfirmPassword(event.target.value);
                setError("");
              }}
            />

            <button className="auth-submit" type="submit" disabled={loading}>
              {loading ? "Updating..." : "Update password"}
            </button>
          </form>
        )}

        <p className="auth-switch">
          Remembered your password? <Link href="/login">Log in</Link>
        </p>
      </section>
    </main>
  );
}
