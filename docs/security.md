# Security

## Guessing protection

| Layer | What it does |
| --- | --- |
| Supabase Auth | Limits sign-in, sign-up and password-reset requests per IP on the server (Authentication > Rate Limits in the dashboard). |
| Device guard (`src/lib/sign-in-guard.ts`) | After 5 wrong passwords on a device, sign-in pauses for 30 s, then 1, 2, 5 and 15 minutes, with a countdown on the button. Messages never say whether the email or the password was wrong. |
| Course and attendance codes | `join_course` and `check_in` record each wrong code; after 10 wrong codes in 10 minutes the account must wait (migration `20261223000005_code_attempt_limits.sql`). A wrong code returns no row instead of raising, so the record of the attempt is kept. |

## Database access

- Row-level security is on for every table. Students only see their own courses, inbox and attendance.
- Every function's `EXECUTE` is revoked by default (`20261219000003_lock_down_functions.sql`). The app can call only `join_course`, `check_in` and `update_series`; the yes/no access helpers used by policies only answer about the caller's own access.
- `app_config` and `code_attempts` have no policies on purpose: only the database itself reads them.

## To turn on in the Supabase dashboard

- **Leaked password protection** (Authentication > Policies): rejects passwords found in known data breaches. Needs the Pro plan.
- **Minimum password length and character rules** (Authentication > Policies > Password strength).
- **CAPTCHA** on sign-up and sign-in (Authentication > Bot protection), once the app has a public sign-up.
