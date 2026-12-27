"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";
import { supabase } from "@/lib/supabase";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [otpMode, setOtpMode] = useState(false);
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

  async function handlePasswordLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setMessage("");

    const emailError = validateEmail();
    if (emailError) {
      setError(emailError);
      return;
    }
    if (!password) {
      setError("Password is required.");
      return;
    }

    setLoading(true);
    const { error: loginError } = await supabase.auth.signInWithPassword({
      email: normalizedEmail,
      password,
    });
    setLoading(false);

    if (loginError) {
      setError(loginError.message);
      return;
    }

    router.push("/");
    router.refresh();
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
    const { error: otpError } = await supabase.auth.signInWithOtp({
      email: normalizedEmail,
    });
    setLoading(false);

    if (otpError) {
      setError(otpError.message);
      return;
    }

    setOtpMode(true);
    setMessage("A login code was sent to your Gmail.");
  }

  async function handleOtpLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setMessage("");

    if (!code.trim()) {
      setError("Enter the login code from your email.");
      return;
    }

    setLoading(true);
    const { error: verifyError } = await supabase.auth.verifyOtp({
      email: normalizedEmail,
      token: code.trim(),
      type: "email",
    });
    setLoading(false);

    if (verifyError) {
      setError(verifyError.message);
      return;
    }

    router.push("/");
    router.refresh();
  }

  return (
    <main className="auth-page">
      <section className="auth-card" aria-labelledby="login-title">
        <Link className="auth-brand" href="/" aria-label="VTube home">
          <span className="brand-logo">V</span>
          <span className="brand-name">VTube</span>
        </Link>

        <h1 id="login-title">{otpMode ? "Enter login code" : "Welcome back"}</h1>
        <p className="auth-subtitle">
          {otpMode ? "Check your Gmail for the one-time code." : "Log in to continue to VTube."}
        </p>

        {error && <div className="auth-alert auth-alert-error" role="alert">{error}</div>}
        {message && <div className="auth-alert auth-alert-success" role="status">{message}</div>}

        {otpMode ? (
          <form className="auth-form" onSubmit={handleOtpLogin}>
            <label htmlFor="code">Login code</label>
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
              {loading ? "Logging in..." : "Log in"}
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
        ) : (
          <>
            <form className="auth-form" onSubmit={handlePasswordLogin}>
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
                autoComplete="current-password"
                placeholder="Enter your password"
                value={password}
                onChange={(event) => {
                  setPassword(event.target.value);
                  setError("");
                }}
              />

              <button className="auth-submit" type="submit" disabled={loading}>
                {loading ? "Logging in..." : "Log in"}
              </button>
            </form>

            <p className="auth-switch">
              <Link href="/reset">Forgot your password?</Link>
            </p>

            <div className="auth-divider"><span>or</span></div>
            <button
              className="auth-secondary"
              type="button"
              onClick={sendCode}
              disabled={loading}
            >
              Email me a login code
            </button>
          </>
        )}

        <p className="auth-switch">
          Need an account? <Link href="/signup">Sign up</Link>
        </p>
      </section>
    </main>
  );
}
