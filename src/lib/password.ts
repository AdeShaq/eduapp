// Keep in step with Supabase: Authentication > Providers > Email > Minimum password length.
export const MIN_PASSWORD = 10;

/** Why a new password can't be used, or null when it can. Length matters more than symbols. */
export function passwordProblem(password: string): string | null {
  if (password.length < MIN_PASSWORD) return `Use at least ${MIN_PASSWORD} characters for your password.`;
  if (new Set(password).size < 4) return 'That password is too easy to guess. Try a few unrelated words.';
  return null;
}
