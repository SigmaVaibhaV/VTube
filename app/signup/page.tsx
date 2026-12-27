"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";
import { supabase } from "@/lib/supabase";

export default function SignupPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [code, setCode] = useState("");
  const [needsVerification, setNeedsVerification] = useState(false);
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

  async function saveProfile(userId: string) {
    await supabase.from("profiles").upsert({
      id: userId,
      username: username.trim(),
      display_name: username.trim(),
    });
  }

  async function handleSignup(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setMessage("");

    if (!username.trim()) {
      setError("Username is required.");
      return;
    }
    const emailError = validateEmail();
    if (emailError) {
      setError(emailError);
      return;
    }
    if (password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setLoading(true);
    const { data, error: signUpError } = await supabase.auth.signUp({
      email: normalizedEmail,
      password,
      options: {
        data: {
          username: username.trim(),
        },
      },
    });
    setLoading(false);

    if (signUpError) {
      setError(signUpError.message);
      return;
    }

    if (data.session) {
      await saveProfile(data.session.user.id);
      setMessage("Account created successfully.");
      router.push("/");
      router.refresh();
      return;
    }

    setNeedsVerification(true);
    setMessage("Check your Gmail for a verification code.");
  }

  async function handleVerify(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setMessage("");

    if (!code.trim()) {
      setError("Enter the verification code from your email.");
      return;
    }

    setLoading(true);
    const { error: verifyError } = await supabase.auth.verifyOtp({
      email: normalizedEmail,
      token: code.trim(),
      type: "signup",
    });
    setLoading(false);

    if (verifyError) {
      setError(verifyError.message);
      return;
    }

    const {
      data: { session },
    } = await supabase.auth.getSession();
    if (session) await saveProfile(session.user.id);

    setMessage("Email verified successfully.");
    router.push("/");
    router.refresh();
  }

  async function handleResend() {
    setError("");
    setMessage("");

    const emailError = validateEmail();
    if (emailError) {
      setError(emailError);
      return;
    }

    setLoading(true);
    const { error: resendError } = await supabase.auth.resend({
      type: "signup",
      email: normalizedEmail,
    });
    setLoading(false);

    if (resendError) {
      setError(resendError.message);
      return;
    }

    setMessage("A new verification code was sent to your Gmail.");
  }

  return (
    <main className="auth-page">
      <section className="auth-card" aria-labelledby="signup-title">
        <Link className="auth-brand" href="/" aria-label="VTube home">
          <span className="brand-logo">V</span>
          <span className="brand-name">VTube</span>
        </Link>

        <h1 id="signup-title">{needsVerification ? "Verify your email" : "Create your account"}</h1>
        <p className="auth-subtitle">
          {needsVerification
            ? "Enter the 6-digit code sent to your Gmail."
            : "Join VTube with your Gmail account."}
        </p>

        {error && <div className="auth-alert auth-alert-error" role="alert">{error}</div>}
        {message && <div className="auth-alert auth-alert-success" role="status">{message}</div>}

        {needsVerification ? (
          <form className="auth-form" onSubmit={handleVerify}>
            <label htmlFor="code">Verification code</label>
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
              {loading ? "Verifying..." : "Verify email"}
            </button>
            <button
              className="auth-secondary"
              type="button"
              onClick={handleResend}
              disabled={loading}
            >
              Resend code
            </button>
          </form>
        ) : (
          <form className="auth-form" onSubmit={handleSignup}>
            <label htmlFor="username">Username</label>
            <input
              id="username"
              name="username"
              type="text"
              autoComplete="username"
              maxLength={40}
              placeholder="Choose a username"
              value={username}
              onChange={(event) => {
                setUsername(event.target.value);
                setError("");
              }}
            />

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

            <label htmlFor="password">Password</label>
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

            <label htmlFor="confirm-password">Confirm password</label>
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
              {loading ? "Creating account..." : "Sign up"}
            </button>
          </form>
        )}

        <p className="auth-switch">
          Already have an account? <Link href="/login">Log in</Link>
        </p>
      </section>
    </main>
  );
}
