"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { Check, Circle } from "lucide-react";
import Turnstile, { captchaEnabled } from "@/app/components/Turnstile";
import { registerAction, type RegisterField, type RegisterState } from "./actions";
import { MIN_PASSWORD_LENGTH, passwordLongEnough, passwordStrength, validEmail } from "@/lib/password-rules";

const STRENGTH_LABEL = { empty: "", weak: "Weak", okay: "Okay", strong: "Strong" } as const;

export default function RegisterForm({ callbackUrl }: { callbackUrl: string }) {
  const [state, formAction, pending] = useActionState<RegisterState, FormData>(registerAction, null);
  const [first, setFirst] = useState<string | null>(null);
  const [last, setLast] = useState<string | null>(null);
  const [email, setEmail] = useState<string | null>(null);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [captcha, setCaptcha] = useState("");
  const [round, setRound] = useState(0);
  const [seenState, setSeenState] = useState(state);
  // A token works once, so show a fresh check after every answer from the server.
  if (state !== seenState) {
    setSeenState(state);
    setRound((n) => n + 1);
  }
  const [touched, setTouched] = useState<Partial<Record<RegisterField, boolean>>>({});

  const touch = (f: RegisterField) => setTouched((t) => (t[f] ? t : { ...t, [f]: true }));

  // What the person has typed, falling back to what the server sent back after a failed submit.
  const firstValue = first ?? state?.values.firstName ?? "";
  const lastValue = last ?? state?.values.lastName ?? "";
  const emailValue = email ?? state?.values.email ?? "";

  const long = passwordLongEnough(password);
  const matches = confirm.length > 0 && password === confirm;
  const strength = passwordStrength(password);

  // Live errors show once a field has been visited; server errors always show.
  const live: Partial<Record<RegisterField, string>> = {};
  if (touched.firstName && !firstValue.trim()) live.firstName = "Enter your first name.";
  if (touched.lastName && !lastValue.trim()) live.lastName = "Enter your last name.";
  if (touched.email && !validEmail(emailValue)) live.email = "Enter a valid email address.";
  if (touched.confirmPassword && confirm.length > 0 && password !== confirm) live.confirmPassword = "Passwords don't match.";
  if (touched.confirmPassword && confirm.length === 0) live.confirmPassword = "Repeat your password.";

  const err = (f: RegisterField) => live[f] ?? state?.errors[f];

  const invalid =
    !firstValue.trim() || !lastValue.trim() || !validEmail(emailValue) || !long || password !== confirm;

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    if (invalid) {
      e.preventDefault();
      setTouched({ firstName: true, lastName: true, email: true, password: true, confirmPassword: true });
    }
  }

  const field = (f: RegisterField) => ({
    "aria-invalid": err(f) ? true : undefined,
    "aria-describedby": err(f) ? `${f}-error` : undefined,
  });

  return (
    <form action={formAction} onSubmit={onSubmit} noValidate>
      <input type="hidden" name="callbackUrl" value={callbackUrl} />

      {state?.errors.form && <div className="error-box">{state.errors.form}</div>}

      <div className="auth-name-row">
        <div>
          <label className="field-label" htmlFor="firstName">First name</label>
          <input
            type="text" id="firstName" name="firstName" autoComplete="given-name"
            value={firstValue} onChange={(e) => setFirst(e.target.value)} onBlur={() => touch("firstName")}
            {...field("firstName")}
          />
          {err("firstName") && <p className="field-error" id="firstName-error">{err("firstName")}</p>}
        </div>
        <div>
          <label className="field-label" htmlFor="lastName">Last name</label>
          <input
            type="text" id="lastName" name="lastName" autoComplete="family-name"
            value={lastValue} onChange={(e) => setLast(e.target.value)} onBlur={() => touch("lastName")}
            {...field("lastName")}
          />
          {err("lastName") && <p className="field-error" id="lastName-error">{err("lastName")}</p>}
        </div>
      </div>

      <div className="auth-field">
        <label className="field-label" htmlFor="email">Email</label>
        <input
          type="email" id="email" name="email" autoComplete="email"
          value={emailValue} onChange={(e) => setEmail(e.target.value)} onBlur={() => touch("email")}
          {...field("email")}
        />
        {err("email") && (
          <p className="field-error" id="email-error">
            {err("email")}{" "}
            {state?.errors.email?.includes("already exists") && (
              <Link href={`/sign-in?callbackUrl=${encodeURIComponent(callbackUrl)}`}>Sign in</Link>
            )}
          </p>
        )}
      </div>

      <div className="auth-field">
        <label className="field-label" htmlFor="password">Password</label>
        <input
          type="password" id="password" name="password" autoComplete="new-password"
          value={password} onChange={(e) => setPassword(e.target.value)} onBlur={() => touch("password")}
          {...field("password")}
        />
        <ul className="pw-checks" aria-live="polite">
          <li className={long ? "ok" : touched.password ? "bad" : ""}>
            {long ? <Check size={14} /> : <Circle size={14} />} At least {MIN_PASSWORD_LENGTH} characters
          </li>
        </ul>
        {strength !== "empty" && (
          <div className={`pw-meter pw-${strength}`} aria-live="polite">
            <span className="pw-meter-bar"><span /></span>
            <span className="pw-meter-label">{STRENGTH_LABEL[strength]}</span>
          </div>
        )}
        {err("password") && <p className="field-error" id="password-error">{err("password")}</p>}
      </div>

      <div className="auth-field">
        <label className="field-label" htmlFor="confirmPassword">Confirm password</label>
        <input
          type="password" id="confirmPassword" name="confirmPassword" autoComplete="new-password"
          value={confirm} onChange={(e) => setConfirm(e.target.value)} onBlur={() => touch("confirmPassword")}
          {...field("confirmPassword")}
        />
        {matches && !err("confirmPassword") && (
          <p className="field-ok"><Check size={14} /> Passwords match</p>
        )}
        {err("confirmPassword") && <p className="field-error" id="confirmPassword-error">{err("confirmPassword")}</p>}
      </div>

      <input type="hidden" name="captchaToken" value={captcha} />
      <Turnstile onToken={setCaptcha} resetKey={round} />

      <button type="submit" className="submit-button" disabled={pending || (captchaEnabled && !captcha)}>
        {pending ? "Creating account…" : "Create account"}
      </button>
    </form>
  );
}
