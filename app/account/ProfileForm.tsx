"use client";

import { useActionState } from "react";
import { updateProfileAction, type ProfileState } from "./profile-actions";

export default function ProfileForm({ firstName, lastName, email }: { firstName: string; lastName: string; email: string }) {
  const [state, formAction, pending] = useActionState<ProfileState, FormData>(updateProfileAction, null);
  return (
    <form action={formAction}>
      {state?.error && <div className="error-box" role="alert">{state.error}</div>}
      <div className="auth-name-row">
        <div>
          <label className="field-label" htmlFor="profile-first">First name</label>
          <input type="text" id="profile-first" name="firstName" defaultValue={firstName} autoComplete="given-name" required />
        </div>
        <div>
          <label className="field-label" htmlFor="profile-last">Last name</label>
          <input type="text" id="profile-last" name="lastName" defaultValue={lastName} autoComplete="family-name" required />
        </div>
      </div>
      <div className="auth-field">
        <label className="field-label" htmlFor="profile-email">Email</label>
        <input type="email" id="profile-email" value={email} readOnly disabled />
        <p className="field-hint" style={{ marginTop: 6 }}>Your email is how you sign in, so it can&apos;t be changed here.</p>
      </div>
      <div className="submit-row">
        <button type="submit" className="submit-button" disabled={pending}>{pending ? "Saving…" : "Save changes"}</button>
        {state?.saved && <span className="field-ok" role="status">Saved</span>}
      </div>
    </form>
  );
}
