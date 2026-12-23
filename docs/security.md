# Security

## Signing in

| Layer | What it does |
| --- | --- |
| Supabase Auth | Stores passwords hashed, and limits sign-in, sign-up and reset requests per IP. |
| Device guard (`src/lib/sign-in-guard.ts`) | After 5 wrong passwords on a device, sign-in pauses for 30 s, then 1, 2, 5 and 15 minutes. Messages never say whether the email or the password was wrong. It slows a person holding the phone; the server limits are what stop a script. |
| Password rule (`src/lib/password.ts`) | At least 10 characters, no forced symbols. The dashboard setting below is what enforces it. |
| Password reset (`src/app/reset-password.tsx`) | The emailed link carries a one-time code that works only on the device that asked (PKCE). Changing the password signs out every other device. |
| Session storage (`src/lib/session-storage.ts`) | On phones the session is kept in the system keystore, and Android backups are off. |
| Sign-out | Ends the session on this device even with no connection, clears saved timetables, and stops alerts. |

## Database access

The app talks to the database directly, so the database is what enforces access. Hiding a button is never enough.

- Row-level security is on for every table. Signed-out visitors can read nothing.
- You can see your own profile, your lecturers' or students' profiles, and nobody else's. Admins see everyone.
- Column privileges stop a caller from setting fields the server owns: a course's owner and join code, who wrote an announcement, attendance codes, and the text of an alert.
- Withdrawing a lecturer's approval takes away control of their courses at once.
- Every function's `EXECUTE` is revoked by default. The app can call only `join_course`, `check_in`, `update_series`, `remove_series`, `course_register`, `mark_attendance`, `list_lecturers` and `delete_account`, and each checks who is calling; the yes/no helpers used by policies only answer about the caller's own access.
- `course_register` gives a student only their own line. `list_lecturers` is the one place email addresses are shown, and only to admins.
- `delete_account` removes the caller's own account and everything held about them. It works only within 10 minutes of typing the password. Admins, and lecturers who still have courses, are refused.
- Class links must start with `https://`; the database refuses anything else.
- `join_course` and `check_in` record each wrong code; after 10 in 10 minutes the account must wait.
- `app_config` and `code_attempts` have no policies on purpose: only the database reads them.

New tables and functions start closed. A migration that adds one must enable row-level security, add policies, and grant only what the app needs. `npm run test:db` fails if a table has row-level security off.

## Supabase dashboard settings

These can't be set from this repository.

1. **Authentication → URL Configuration → Redirect URLs:** add `eduapp://**`. Password-reset links don't open the app without it.
2. **Authentication → Providers → Email:** set the minimum password length to 10, and keep **Confirm email** on.
3. **Leaked password protection**, on the same page: refuses passwords found in known breaches. Needs the Pro plan.
4. **CAPTCHA** on sign-up and sign-in, once anyone can sign up.

## Keys

The Supabase URL and publishable key in `eas.json` and the Firebase key in `google-services.json` are public by design. The Supabase secret (`service_role`) key, the database password and the Firebase service-account key must never be in this repository or in an `EXPO_PUBLIC_` variable.
