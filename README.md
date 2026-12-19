# EduAPP

A mobile-first class timetable and notification app for university students and lecturers.

- **Students** join courses with a 6-character code. They see today's and this week's classes, get reminders before each class, and are told at once when a class is cancelled, moved or changes room. They also see deadlines and an exam timetable, and check in to class by scanning a QR code.
- **Lecturers** build a weekly timetable and change one class or a whole series. They post announcements, assignments and exams, and run attendance check-in. Every enrolled student is notified automatically.
- **Admins** approve lecturer accounts.

Built with Expo (React Native, Expo Router, TypeScript) and Supabase (Postgres, Auth, row-level security, Realtime).

## How it works

| Piece | Where |
| --- | --- |
| Schema, access rules, notification fan-out | `supabase/migrations/20261219000001_init.sql` |
| Realtime + Expo push delivery (pg_net) | `supabase/migrations/20261219000002_realtime_push.sql` |
| Locks the RPC API down to what the app calls | `supabase/migrations/20261219000003_lock_down_functions.sql` |
| Schema tests (in-memory Postgres) | `supabase/tests/schema.test.mjs` |
| Screens | `src/app/` (Expo Router) |
| Data access, offline cache, notifications | `src/lib/` |

- **Timetable model.** A lecturer adds a *weekly class* (a series). The database expands it into one row per class, so a single class can be cancelled or moved without touching the rest. "All upcoming" changes go through `update_series()`, which sends one notification, not one per class.
- **Notifications.** Database triggers write a row to `notifications` for every enrolled student when a class changes, or when an announcement, assignment or exam is posted. That row shows in the in-app Inbox (live via Realtime), and a second trigger pushes it to the student's phones through the Expo push service.
- **Reminders** (before each class, 24 h before a deadline, 24 h and 1 h before an exam) are scheduled on the device as local notifications, so they work offline. They are rebuilt whenever the timetable changes.
- **Offline.** Every screen shows the last copy saved on the device first, then refreshes.
- **Attendance.** The lecturer opens a 10-minute check-in window that shows a QR code and a short code. Students scan the QR or type the code; `check_in()` confirms the window is open and the student is enrolled.

## Setup

1. **Create a Supabase project** at <https://supabase.com>.
2. **Apply the migrations.** Either paste the three files from `supabase/migrations/` into the SQL editor in order, or use the CLI:
   ```bash
   npx supabase link --project-ref <your-ref>
   npx supabase db push
   ```
   The second migration needs the `pg_net` extension. It is available on hosted Supabase, and the migration enables it.
3. **Configure the app:**
   ```bash
   cp .env.example .env   # fill in the project URL and anon key (Settings → API)
   npm install
   ```
4. **Make yourself an admin.** Sign up in the app, then run this in the SQL editor:
   ```sql
   update public.profiles set role = 'admin'
   where id = (select id from auth.users where email = 'you@university.edu');
   ```
5. *(Optional)* **Restrict sign-ups to your university's email domain:**
   ```sql
   update public.app_config set value = 'university.edu' where key = 'allowed_email_domain';
   ```

## Running

```bash
npm start          # Expo dev server; press i / a / w for iOS, Android or web
npm run typecheck
npm run lint
npm run test:db    # runs the schema + access-rule tests in PGlite, no Docker needed
```

Push notifications and the QR scanner need a **development build** on a real phone, not Expo Go or the web:

```bash
npx eas-cli@latest init                          # sets the EAS project ID that push tokens need
npx eas-cli@latest build --profile development --platform android   # or ios
```

The web build works for browsing timetables and for lecturers editing on a laptop. Push and local reminders are mobile-only.

## Roles and permissions

Every table has row-level security; the rules are tested in `supabase/tests/schema.test.mjs`.

- Students only see courses they are enrolled in. They can't edit timetables or read attendance codes.
- Lecturer accounts start unapproved. An approved lecturer manages only their own courses.
- Nobody can change their own role or approval. Only admins can.
- Each user sees only their own inbox, push tokens and attendance.
