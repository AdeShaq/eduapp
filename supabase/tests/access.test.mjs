// Checks what a signed-in user can reach by calling the API directly, past the
// app's own screens: other people's profiles, fields the server owns, and limits.
//
//   npm run test:db

import { PGlite } from '@electric-sql/pglite';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { before, describe, test } from 'node:test';

const dir = new URL('../migrations/', import.meta.url);

// Supabase's starting point: API roles hold every privilege on public objects.
const SUPABASE_STUB = `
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
  grant usage on schema auth to anon, authenticated;
  grant execute on function auth.uid() to anon, authenticated;
  grant usage on schema public to anon, authenticated;
  alter default privileges in schema public grant all on tables to anon, authenticated;
  alter default privileges in schema public grant execute on functions to anon, authenticated;
`;

/** @type {PGlite} */
let db;
const ids = {};

async function as(user, sql, params = []) {
  const role = user === 'anon' ? 'anon' : 'authenticated';
  await db.exec(`select set_config('request.jwt.claim.sub', '${user === 'anon' ? '' : ids[user]}', false); set role ${role};`);
  try {
    return (await db.query(sql, params)).rows;
  } finally {
    await db.exec('reset role;');
  }
}

async function signUp(key, meta = {}) {
  const { rows } = await db.query('insert into auth.users (email, raw_user_meta_data) values ($1, $2) returning id', [
    `${key}@uni.edu`,
    meta,
  ]);
  ids[key] = rows[0].id;
}

const names = async (user) => (await as(user, 'select full_name from profiles order by full_name')).map((r) => r.full_name);

before(async () => {
  db = new PGlite();
  await db.exec(SUPABASE_STUB);
  for (const file of readdirSync(dir).sort()) {
    // Needs the hosted realtime publication and pg_net.
    if (file.includes('realtime_push')) continue;
    await db.exec(readFileSync(new URL(file, dir), 'utf8'));
  }

  await signUp('admin', { full_name: 'Admin' });
  await db.query(`update profiles set role = 'admin' where id = $1`, [ids.admin]);
  for (const l of ['lee', 'other']) await signUp(l, { full_name: l, role: 'lecturer' });
  await db.query(`update profiles set lecturer_approved = true where role = 'lecturer'`);
  for (const s of ['sam', 'stranger']) await signUp(s, { full_name: s });

  const course = (l) =>
    as(l, `insert into courses (code, title, lecturer_id) values ('CSC101', 'Intro', $1) returning id, join_code`, [ids[l]]);
  [ids.courseRow] = await course('lee');
  ids.course = ids.courseRow.id;
  [ids.otherCourse] = await course('other');
  await as('sam', 'select join_course($1)', [ids.courseRow.join_code]);
  await as(
    'lee',
    `insert into class_series (course_id, weekday, start_time, end_time, starts_on, ends_on)
     values ($1, 1, '10:00', '12:00', current_date, current_date + 20)`,
    [ids.course],
  );
  [ids.session] = (await as('lee', 'select id from class_sessions limit 1')).map((r) => r.id);
});

describe('profiles', () => {
  test('people see only themselves and those they share a course with', async () => {
    assert.deepEqual(await names('stranger'), ['stranger']);
    assert.deepEqual(await names('sam'), ['lee', 'sam']);
    assert.deepEqual(await names('lee'), ['lee', 'sam']);
    assert.deepEqual(await names('other'), ['other']);
    assert.equal((await names('admin')).length, 5);
  });

  test('a lecturer still sees the name of someone who attended and then left', async () => {
    const [w] = await as('lee', 'insert into attendance_windows (session_id) values ($1) returning code', [ids.session]);
    await as('sam', 'select check_in($1)', [w.code]);
    await as('sam', 'delete from enrolments where student_id = $1', [ids.sam]);
    assert.deepEqual(await names('lee'), ['lee', 'sam']);
    assert.deepEqual(await names('sam'), ['sam']);
    await as('sam', 'select join_course($1)', [ids.courseRow.join_code]);
  });

  test('you can edit your details but not your role, and no one can add a profile', async () => {
    await as('sam', `update profiles set department = 'Physics', reminder_minutes = 30 where id = $1`, [ids.sam]);
    await assert.rejects(as('sam', `update profiles set role = 'admin' where id = $1`, [ids.sam]), /Only an admin/);
    await assert.rejects(as('sam', `insert into profiles (id, role) values ($1, 'admin')`, [ids.sam]), /permission denied/);
    await as('sam', `update profiles set full_name = 'x' where id = $1`, [ids.lee]);
    assert.ok((await names('lee')).includes('lee'));
  });
});

test('signed-out visitors can read nothing', async () => {
  const { rows } = await db.query(`select tablename from pg_tables where schemaname = 'public'`);
  assert.ok(rows.length >= 14);
  for (const { tablename } of rows) {
    await assert.rejects(as('anon', `select * from public.${tablename}`), /permission denied/, tablename);
  }
});

test('every table has row-level security on', async () => {
  const { rows } = await db.query(
    `select relname from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r' and not relrowsecurity`,
  );
  assert.deepEqual(rows, []);
});

test('tables and functions added later start closed', async () => {
  await db.exec(`create table later (id int); create function later_fn() returns int language sql as 'select 1';`);
  for (const role of ['anon', 'stranger']) {
    await assert.rejects(as(role, 'select * from later'), /permission denied/);
    await assert.rejects(as(role, 'select later_fn()'), /permission denied/);
  }
  await db.exec('drop table later; drop function later_fn();');
});

describe('fields the server owns', () => {
  const denied = (user, sql, params) => assert.rejects(as(user, sql, params), /permission denied/);

  test('a lecturer cannot write as someone else, or hand over a course', async () => {
    await denied('lee', `insert into announcements (course_id, title, author_id) values ($1, 'Hi', $2)`, [ids.course, ids.other]);
    await denied('lee', 'update courses set lecturer_id = $1 where id = $2', [ids.stranger, ids.course]);
    await denied('lee', `update courses set join_code = 'AAAAAA' where id = $1`, [ids.course]);
    await denied('lee', `insert into attendance_windows (session_id, code) values ($1, 'AAAAAA')`, [ids.session]);
  });

  test('a student cannot enrol, mark attendance or rewrite an alert directly', async () => {
    await denied('stranger', 'insert into enrolments (course_id, student_id) values ($1, $2)', [ids.course, ids.stranger]);
    await denied('sam', 'insert into attendance (session_id, student_id) values ($1, $2)', [ids.session, ids.sam]);
    await as('lee', `insert into announcements (course_id, title) values ($1, 'Hi')`, [ids.course]);
    await denied('sam', `update notifications set title = 'Cancelled'`);
    await as('sam', 'update notifications set read_at = now()');
  });

  test('one lecturer cannot touch another course', async () => {
    await assert.rejects(
      as('other', `insert into announcements (course_id, title) values ($1, 'Spam')`, [ids.course]),
      /row-level security/,
    );
  });
});

test('withdrawing approval takes away control of existing courses', async () => {
  const rename = (t) => as('other', 'update courses set title = $1 where id = $2 returning id', [t, ids.otherCourse.id]);
  assert.equal((await rename('One')).length, 1);
  await as('admin', 'update profiles set lecturer_approved = false where id = $1', [ids.other]);
  assert.equal((await rename('Two')).length, 0);
  assert.equal((await as('other', 'select title from courses'))[0].title, 'One');
  await as('admin', 'update profiles set lecturer_approved = true where id = $1', [ids.other]);
});

test('a phone gets alerts only for the last person who signed in on it', async () => {
  const save = (u) =>
    as(u, `insert into push_tokens (user_id, token) values ($1, 'ExponentPushToken[abc]')
           on conflict (user_id, token) do update set user_id = excluded.user_id, token = excluded.token, updated_at = now()`, [ids[u]]);
  await save('sam');
  await save('sam');
  await save('stranger');
  assert.equal((await as('sam', 'select * from push_tokens')).length, 0);
  assert.equal((await as('stranger', 'select * from push_tokens')).length, 1);
  await assert.rejects(as('sam', `insert into push_tokens (user_id, token) values ($1, 'http://x')`, [ids.sam]), /push_token_format/);
});

test('codes use the readable alphabet and do not repeat', async () => {
  const { rows } = await db.query('select random_code(6) as c from generate_series(1, 500)');
  assert.equal(new Set(rows.map((r) => r.c)).size, 500);
  for (const { c } of rows) assert.match(c, /^[A-HJ-NP-Z2-9]{6}$/);
});

test('oversized input is refused, and an oversized sign-up name is trimmed', async () => {
  await assert.rejects(
    as('lee', 'insert into announcements (course_id, title, body) values ($1, $2, $3)', [ids.course, 'Hi', 'x'.repeat(5001)]),
    /announcements_text_size/,
  );
  await assert.rejects(
    as('lee', `insert into class_series (course_id, weekday, start_time, end_time, starts_on, ends_on)
               values ($1, 1, '10:00', '12:00', '2026-01-01', '9999-01-01')`, [ids.course]),
    /class_series_size/,
  );
  await signUp('long', { full_name: 'x'.repeat(5000), department: 'y'.repeat(5000) });
  assert.deepEqual(await names('long'), ['x'.repeat(120)]);
});
