// Runs the core migration in an in-memory Postgres (PGlite) with a minimal
// stand-in for Supabase's auth schema, then checks the rules that matter:
// who can see and change what, and which changes reach students' inboxes.
//
//   npm run test:db

import { PGlite } from '@electric-sql/pglite';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { before, describe, test } from 'node:test';

const read = (name) => readFileSync(new URL(`../migrations/${name}`, import.meta.url), 'utf8');
const migration = read('20261219000001_init.sql');
const lockdown = read('20261219000003_lock_down_functions.sql');
const messages = read('20261222000004_class_change_messages.sql');
const codeLimits = read('20261223000005_code_attempt_limits.sql');

const AUTH_STUB = `
  create role anon nologin;
  create role authenticated nologin;
  create schema auth;
  create table auth.users (
    id uuid primary key default gen_random_uuid(),
    email text not null,
    raw_user_meta_data jsonb not null default '{}'::jsonb
  );
  create function auth.uid() returns uuid language sql stable as $$
    select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
  $$;
  grant usage on schema auth to authenticated;
  grant execute on function auth.uid() to authenticated;
`;

// Mirrors Supabase's defaults (every function executable by API roles), so the
// lock-down migration is tested against the same starting point.
const GRANTS = `
  grant usage on schema public to anon, authenticated;
  grant all on all tables in schema public to authenticated;
  grant execute on all functions in schema public to anon, authenticated;
`;

/** @type {PGlite} */
let db;
const ids = {};

async function as(userId, sql, params = []) {
  await db.exec(`reset role; select set_config('request.jwt.claim.sub', '${userId ?? ''}', false);`);
  if (userId) await db.exec('set role authenticated;');
  try {
    return await db.query(sql, params);
  } finally {
    await db.exec('reset role;');
  }
}

async function signUp(email, meta) {
  const { rows } = await db.query(
    'insert into auth.users (email, raw_user_meta_data) values ($1, $2) returning id',
    [email, meta],
  );
  return rows[0].id;
}

before(async () => {
  db = new PGlite();
  await db.exec(AUTH_STUB);
  await db.exec(migration);
  await db.exec(GRANTS);
  await db.exec(lockdown);
  await db.exec(messages);
  await db.exec(codeLimits);

  ids.admin = await signUp('admin@uni.edu', { full_name: 'Ada Admin' });
  await db.query(`update profiles set role = 'admin' where id = $1`, [ids.admin]);
  ids.lecturer = await signUp('lec@uni.edu', { full_name: 'Dr Lee', role: 'lecturer' });
  ids.other = await signUp('other@uni.edu', { full_name: 'Dr Other', role: 'lecturer' });
  ids.student = await signUp('stu@uni.edu', { full_name: 'Sam Student', role: 'student' });
  ids.outsider = await signUp('out@uni.edu', { full_name: 'Olu Outsider' });
});

describe('sign-up', () => {
  test('lecturers start unapproved and cannot self-promote to admin', async () => {
    const sneaky = await signUp('sneaky@uni.edu', { role: 'admin' });
    const { rows } = await db.query('select role from profiles where id = $1', [sneaky]);
    assert.equal(rows[0].role, 'student');

    const lec = await db.query('select role, lecturer_approved from profiles where id = $1', [ids.lecturer]);
    assert.deepEqual(lec.rows[0], { role: 'lecturer', lecturer_approved: false });
  });

  test('a user cannot approve themselves', async () => {
    await assert.rejects(
      as(ids.lecturer, 'update profiles set lecturer_approved = true where id = $1', [ids.lecturer]),
      /Only an admin/,
    );
  });

  test('email domain restriction blocks other domains', async () => {
    await db.query(`update app_config set value = 'uni.edu' where key = 'allowed_email_domain'`);
    await assert.rejects(signUp('x@gmail.com', {}), /limited to @uni.edu/);
    await db.query(`update app_config set value = '' where key = 'allowed_email_domain'`);
  });
});

describe('courses and timetable', () => {
  test('unapproved lecturer cannot create a course', async () => {
    await assert.rejects(
      as(ids.lecturer, `insert into courses (code, title, lecturer_id) values ('CSC101', 'Intro', $1)`, [ids.lecturer]),
      /row-level security/,
    );
  });

  test('admin approves, lecturer creates course and a weekly series', async () => {
    await as(ids.admin, 'update profiles set lecturer_approved = true where id = $1', [ids.lecturer]);
    const c = await as(
      ids.lecturer,
      `insert into courses (code, title, lecturer_id, timezone) values ('CSC101', 'Intro to CS', $1, 'Africa/Lagos') returning id, join_code`,
      [ids.lecturer],
    );
    ids.course = c.rows[0].id;
    ids.joinCode = c.rows[0].join_code;
    assert.match(ids.joinCode, /^[A-HJ-NP-Z2-9]{6}$/);

    // Mondays 10:00-12:00 Lagos time for four weeks from a Monday.
    const s = await as(
      ids.lecturer,
      `insert into class_series (course_id, weekday, start_time, end_time, location, starts_on, ends_on, timezone)
       values ($1, 1, '10:00', '12:00', 'LT1', current_date - ((extract(isodow from current_date)::int - 1)) + 7,
               current_date - ((extract(isodow from current_date)::int - 1)) + 27, 'Africa/Lagos')
       returning id`,
      [ids.course],
    );
    ids.series = s.rows[0].id;
    const sessions = await as(ids.lecturer, 'select starts_at from class_sessions where series_id = $1 order by starts_at', [ids.series]);
    assert.equal(sessions.rows.length, 3);
    // 10:00 in Lagos (UTC+1) is 09:00 UTC.
    assert.equal(new Date(sessions.rows[0].starts_at).getUTCHours(), 9);
  });

  test('admins can create courses, students cannot', async () => {
    const insert = `insert into courses (code, title, lecturer_id) values ('ADM1', 'Admin course', $1)`;
    await as(ids.admin, insert, [ids.admin]);
    await assert.rejects(as(ids.student, insert, [ids.student]), /row-level security/);
  });

  test('outsider sees nothing until joining with the code', async () => {
    const before = await as(ids.outsider, 'select * from class_sessions');
    assert.equal(before.rows.length, 0);
    await as(ids.student, 'select join_course($1)', [ids.joinCode.toLowerCase()]);
    const after = await as(ids.student, 'select * from class_sessions where course_id = $1', [ids.course]);
    assert.equal(after.rows.length, 3);
  });

  test('another lecturer cannot edit the course', async () => {
    await as(ids.admin, 'update profiles set lecturer_approved = true where id = $1', [ids.other]);
    const r = await as(ids.other, `update class_sessions set location = 'Hacked' where course_id = $1`, [ids.course]);
    assert.equal(r.affectedRows, 0);
  });

  test('students cannot edit sessions', async () => {
    const r = await as(ids.student, `update class_sessions set location = 'Pub' where course_id = $1`, [ids.course]);
    assert.equal(r.affectedRows, 0);
  });
});

describe('notifications', () => {
  async function inbox(userId) {
    const { rows } = await as(userId, 'select kind, title, body from notifications order by created_at, title');
    return rows;
  }

  test('cancelling one session notifies enrolled students only', async () => {
    const first = await as(ids.lecturer, 'select id from class_sessions where series_id = $1 order by starts_at limit 1', [ids.series]);
    ids.firstSession = first.rows[0].id;
    await as(ids.lecturer, `update class_sessions set status = 'cancelled', note = 'Lecturer unwell.' where id = $1`, [ids.firstSession]);

    const rows = await inbox(ids.student);
    assert.equal(rows.length, 1);
    assert.equal(rows[0].title, 'CSC101 cancelled');
    assert.match(rows[0].body, /Mon \d\d \w{3}, 10:00 is cancelled\. Lecturer unwell\./);
    assert.equal((await inbox(ids.outsider)).length, 0);
  });

  test('moving a session records the original time and marks it rescheduled', async () => {
    const second = await as(ids.lecturer, `select id from class_sessions where series_id = $1 and status = 'scheduled' order by starts_at limit 1`, [ids.series]);
    await as(ids.lecturer, `update class_sessions set starts_at = starts_at + interval '1 day', ends_at = ends_at + interval '1 day' where id = $1`, [second.rows[0].id]);
    const { rows } = await as(ids.student, 'select status, original_starts_at from class_sessions where id = $1', [second.rows[0].id]);
    assert.equal(rows[0].status, 'rescheduled');
    assert.ok(rows[0].original_starts_at);
    const last = (await inbox(ids.student)).at(-1);
    assert.equal(last.title, 'CSC101 moved');
  });

  test('series change sends one notification, not one per session', async () => {
    const before = (await inbox(ids.student)).length;
    const n = await as(ids.lecturer, `select update_series($1, p_location => 'LT2') as n`, [ids.series]);
    assert.ok(n.rows[0].n >= 2);
    const rows = await inbox(ids.student);
    assert.equal(rows.length, before + 1);
    assert.match(rows.at(-1).body, /now in LT2/);
  });

  test('another lecturer cannot call update_series', async () => {
    await assert.rejects(as(ids.other, 'select update_series($1, p_cancel => true)', [ids.series]), /Not allowed/);
  });

  describe('edits to one class', () => {
    const edit = (set) => as(ids.lecturer, `update class_sessions set ${set} where id = $1`, [ids.edited]);
    const newest = async (from) => (await inbox(ids.student)).slice(from);
    const count = async () => (await inbox(ids.student)).length;

    before(async () => {
      const { rows } = await as(ids.lecturer, `select id from class_sessions where series_id = $1 order by starts_at desc limit 1`, [ids.series]);
      ids.edited = rows[0].id;
    });

    test('a message on its own reaches the inbox; an empty save does not', async () => {
      const n = await count();
      await edit(`note = 'Bring laptops'`);
      const rows = await newest(n);
      assert.equal(rows.length, 1);
      assert.equal(rows[0].title, 'CSC101 message');
      assert.match(rows[0].body, /: Bring laptops$/);
      await edit(`location = location`);
      assert.equal(await count(), n + 1);
    });

    test('a new end time is announced', async () => {
      const n = await count();
      await edit(`ends_at = ends_at - interval '1 hour'`);
      assert.match((await newest(n))[0].body, /now ends at 11:00\.$/);
    });

    test('changing a cancelled class does not announce it as moved', async () => {
      await edit(`starts_at = starts_at + interval '1 day', ends_at = ends_at + interval '1 day'`);
      await edit(`status = 'cancelled'`);
      const n = await count();
      await edit(`starts_at = starts_at + interval '1 day', ends_at = ends_at + interval '1 day'`);
      assert.equal(await count(), n);
      await edit(`note = 'Notes are online'`);
      assert.equal((await newest(n))[0].title, 'CSC101 (cancelled class)');
    });

    test('restoring a moved class keeps it marked as moved', async () => {
      const n = await count();
      await edit(`status = 'scheduled', note = null`);
      assert.equal((await newest(n))[0].title, 'CSC101 back on');
      const { rows } = await as(ids.student, 'select status from class_sessions where id = $1', [ids.edited]);
      assert.equal(rows[0].status, 'rescheduled');
    });
  });

  test('a message to the whole series does not claim the timetable changed', async () => {
    await as(ids.lecturer, `select update_series($1, p_note => 'Bring calculators')`, [ids.series]);
    assert.equal((await inbox(ids.student)).at(-1).body, 'About all remaining lectures: Bring calculators');
  });

  test('announcements, assignments and exams reach the inbox', async () => {
    await as(ids.lecturer, `insert into announcements (course_id, title, body) values ($1, 'Welcome', 'Read chapter 1')`, [ids.course]);
    await as(ids.lecturer, `insert into assignments (course_id, title, due_at) values ($1, 'Essay 1', now() + interval '7 days')`, [ids.course]);
    await as(ids.lecturer, `insert into exams (course_id, title, starts_at, ends_at, venue) values ($1, 'Midterm', now() + interval '14 days', now() + interval '14 days 2 hours', 'Main Hall')`, [ids.course]);
    const kinds = (await inbox(ids.student)).map((r) => r.kind);
    assert.ok(kinds.includes('announcement'));
    assert.ok(kinds.includes('assignment'));
    assert.ok(kinds.includes('exam'));
  });

  test('nobody can call notify_course directly to spam students', async () => {
    await assert.rejects(
      as(ids.outsider, `select notify_course($1, 'system', 'Free money', 'click here', '{}'::jsonb)`, [ids.course]),
      /permission denied/,
    );
    await assert.rejects(
      as(ids.lecturer, `select notify_course($1, 'system', 'x', 'y', '{}'::jsonb)`, [ids.course]),
      /permission denied/,
    );
  });

  test('users only see their own inbox', async () => {
    const r = await as(ids.lecturer, 'select * from notifications');
    assert.equal(r.rows.length, 0);
  });
});

describe('attendance', () => {
  test('student checks in with an open code; outsider cannot', async () => {
    const w = await as(ids.lecturer, `insert into attendance_windows (session_id) values ($1) returning code`, [ids.firstSession]);
    const code = w.rows[0].code;
    await as(ids.student, 'select check_in($1)', [code]);
    await as(ids.student, 'select check_in($1)', [code]); // idempotent
    await assert.rejects(as(ids.outsider, 'select check_in($1)', [code]), /not enrolled/);
    const seen = await as(ids.lecturer, 'select student_id from attendance where session_id = $1', [ids.firstSession]);
    assert.deepEqual(seen.rows.map((r) => r.student_id), [ids.student]);
  });

  test('expired codes are rejected', async () => {
    const w = await as(
      ids.lecturer,
      `insert into attendance_windows (session_id, opens_at, closes_at) values ($1, now() - interval '1 hour', now() - interval '50 minutes') returning code`,
      [ids.firstSession],
    );
    const r = await as(ids.student, 'select (check_in($1)).id as id', [w.rows[0].code]);
    assert.equal(r.rows[0].id, null);
  });

  test('guessing codes is limited to 10 wrong tries in 10 minutes', async () => {
    for (let i = 0; i < 10; i++) {
      const r = await as(ids.outsider, 'select (join_course($1)).id as id', [`ZZZ${i}`]);
      assert.equal(r.rows[0].id, null);
    }
    await assert.rejects(as(ids.outsider, 'select join_course($1)', [ids.joinCode]), /Too many wrong codes/);
    // Attempts are private, and other users are unaffected.
    const peek = await as(ids.student, 'select * from code_attempts').catch((e) => e);
    assert.match(String(peek.message ?? peek), /permission denied/);
    await as(ids.student, 'select join_course($1)', [ids.joinCode]);
  });

  test('students cannot read attendance codes', async () => {
    const r = await as(ids.student, 'select * from attendance_windows');
    assert.equal(r.rows.length, 0);
  });
});
