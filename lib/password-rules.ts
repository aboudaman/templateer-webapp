/** Password rules shared by the browser (live checks) and the server (the real enforcement). No imports, so it is safe in client code. */

export const MIN_PASSWORD_LENGTH = 8;

export type PasswordStrength = "empty" | "weak" | "okay" | "strong";

export function passwordLongEnough(password: string): boolean {
  return password.length >= MIN_PASSWORD_LENGTH;
}

/** A hint only. The one hard rule is the minimum length. */
export function passwordStrength(password: string): PasswordStrength {
  if (!password) return "empty";
  if (!passwordLongEnough(password)) return "weak";
  const kinds = [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z0-9]/].filter((r) => r.test(password)).length;
  if (password.length >= 12 && kinds >= 3) return "strong";
  if (kinds >= 2) return "okay";
  return "weak";
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export function validEmail(email: string): boolean {
  return EMAIL.test(email.trim());
}
