"use client";

import { useActionState } from "react";
import { Trash2 } from "lucide-react";
import { deleteAccountAction, type DeleteState } from "./actions";

export default function DeleteAccountForm({ hasPassword }: { hasPassword: boolean }) {
  const [state, formAction, pending] = useActionState<DeleteState, FormData>(deleteAccountAction, null);

  return (
    <form
      action={formAction}
      onSubmit={(e) => {
        if (!window.confirm("Delete your account permanently? This can't be undone.")) e.preventDefault();
      }}
    >
      {state?.error && <div className="error-box" role="alert">{state.error}</div>}

      {hasPassword && (
        <div className="auth-field">
          <label className="field-label" htmlFor="delete-password">Your password</label>
          <input type="password" id="delete-password" name="password" autoComplete="current-password" required />
        </div>
      )}

      <div className="auth-field">
        <label className="field-label" htmlFor="delete-confirm">Type DELETE to confirm</label>
        <input type="text" id="delete-confirm" name="confirm" autoComplete="off" required />
      </div>

      <button type="submit" className="danger-button" disabled={pending}>
        <Trash2 size={16} /> {pending ? "Deleting…" : "Delete my account"}
      </button>
    </form>
  );
}
