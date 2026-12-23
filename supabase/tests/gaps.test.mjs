// Checks 20261223000007: online links, changes that must reach students, the
// attendance register, approvals and account deletion.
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
  await db.exec(`select set_config('request.jwt.claim.sub', '${ids[user]}', false); set role authenticated;`);
  try {
    return (await db.query(sql, params)).rows;
  } finally {
    await db.exec('reset role;');
  }
}

async function signUp(key, meta = {}) {
  const { rows } = await db.query('insert into auth.users (email, raw_user_meta_data) values ($1, $2) returning id', [
    `${key}@uni.edu`,
    { full_name: key, ...meta },
  ]);
  ids[key] = rows[0].id;
}

/** As if the password was typed this many minutes ago. */
const passwordTyped = (minutes) =>
  db.query(`select set_config('request.jwt.claims', $1, false)`, [
    JSON.stringify({ amr: [{ method: 'password', timestamp: Math.floor(Date.now() / 1000) - minutes * 60 }] }),
  ]);

/** What a write put in someone's inbox. */
async function news(user, run) {
  const count = async () => (await as(user, 'select count(*)::int n from notifications'))[0].n;
  const n = await count();
  await run();
  const rows = await as(user, 'select title, body, data from notifications order by created_at, title');
  assert.equal(rows.length, await count());
  return rows.slice(n);
}

const addSeries = (extra = {}) => {
  const s = { weekday: 1, from: 'current_date + 1', to: 'current_date + 28', link: null, ...extra };
  return as(
    'lee',
    `insert into class_series (course_id, weekday, start_time, end_time, location, link, starts_on, ends_on, timezone)
     values ($1, ${s.weekday}, '10:00', '12:00', 'LT1', $2, ${s.from}, ${s.to}, 'Africa/Lagos') returning id`,
    [ids.course, s.link],
  );
};

before(async () => {
  db = new PGlite();
  await db.exec(SUPABASE_STUB);
  for (const file of readdirSync(dir).sort()) {
    // Needs the hosted realtime publication and pg_net.
    if (file.includes('realtime_push')) continue;
    await db.exec(readFileSync(new URL(file, dir), 'utf8'));
  }
  await signUp('admin');
  await db.query(`update profiles set role = 'admin' where id = $1`, [ids.admin]);
  for (const l of ['lee', 'other']) {
    await signUp(l, { role: 'lecturer' });
    await as('admin', 'update profiles set lecturer_approved = true where id = $1', [ids[l]]);
  }
  await signUp('sam', { student_number: 'CSC/24/001' });
  await signUp('amy');
  await signUp('stranger');
  const [c] = await as('lee', `insert into courses (code, title, lecturer_id) values ('CSC101', 'Intro', $1) returning id, join_code`, [ids.lee]);
  ids.course = c.id;
  for (const s of ['sam', 'amy']) await as(s, 'select join_course($1)', [c.join_code]);
});

describe('classes', () => {
  test('adding a weekly class or a single one tells students', async () => {
    const [weekly] = await news('sam', async () => {
      ids.series = (await addSeries({ link: 'https://meet.example/abc' }))[0].id;
    });
    assert.equal(weekly.title, 'CSC101 new class');
    assert.match(weekly.body, /^Every Monday from \d\d \w{3}, 10:00 to 12:00 in LT1, online\.$/);

    const day = 'current_date + 3';
    const [once] = await news('sam', () => addSeries({ weekday: `extract(isodow from ${day})::int`, from: day, to: day }));
    assert.equal(once.title, 'CSC101 extra class');
    const all = await as('sam', 'select link from class_sessions where series_id = $1', [ids.series]);
    assert.ok(all.length >= 3 && all.every((s) => s.link === 'https://meet.example/abc'));
  });

  test('a new link is announced with the link in it, and only https is taken', async () => {
    const [{ id }] = await as('lee', 'select id from class_sessions where series_id = $1 order by starts_at limit 1', [ids.series]);
    ids.session = id;
    const set = (link) => as('lee', 'update class_sessions set link = $2 where id = $1', [id, link]);
    const [n] = await news('sam', () => set('https://zoom.example/1'));
    assert.equal(n.title, 'CSC101 online link');
    assert.match(n.body, /is online\. Join at https:\/\/zoom\.example\/1$/);
    await assert.rejects(set('javascript:alert(1)'), /class_sessions_link/);
    const [gone] = await news('sam', () => set(null));
    assert.equal(gone.title, 'CSC101 no longer online');
    assert.match(gone.body, /is in LT1\.$/);
  });

  test('update_series still takes calls from versions without links, and leaves the link alone', async () => {
    const [n] = await news('sam', () =>
      as(
        'lee',
        `select update_series(p_series => $1, p_location => 'LT2', p_start_time => null, p_end_time => null, p_cancel => false, p_note => null)`,
        [ids.series],
      ),
    );
    assert.equal(n.body, 'All remaining lectures have changed: now in LT2.');
    const [s] = await as('lee', 'select link from class_series where id = $1', [ids.series]);
    assert.equal(s.link, 'https://meet.example/abc');
    const [off] = await news('sam', () => as('lee', `select update_series($1, p_link => '')`, [ids.series]));
    assert.equal(off.body, 'All remaining lectures have changed. They are no longer online.');
  });

  test('a class added by mistake can be removed; held classes and attendance stay', async () => {
    const [{ id: series }] = await addSeries({ weekday: 2 });
    await assert.rejects(as('other', 'select remove_series($1)', [series]), /Not allowed/);
    await assert.rejects(as('sam', 'select remove_series($1)', [series]), /Not allowed/);
    const [n] = await news('sam', () => as('lee', 'select remove_series($1)', [series]));
    assert.equal(n.title, 'CSC101 class removed');
    assert.equal(n.body, 'The Tuesday lecture at 10:00 is off the timetable.');
    assert.deepEqual(await as('lee', 'select id from class_series where id = $1', [series]), []);

    const [{ id: old }] = await addSeries({ weekday: 3, from: 'current_date - 20', to: 'current_date + 20' });
    await as('lee', 'select remove_series($1)', [old]);
    const left = await as('lee', 'select starts_at < now() as held from class_sessions where series_id = $1', [old]);
    assert.ok(left.length >= 2 && left.every((s) => s.held));
  });
});

describe('deadlines and exams', () => {
  test('moving, editing and removing an assignment each reach students; an empty save does not', async () => {
    const [{ id }] = await as(
      'lee',
      `insert into assignments (course_id, title, due_at) values ($1, 'Essay', now() + interval '7 days') returning id`,
      [ids.course],
    );
    const edit = (set) => () => as('lee', `update assignments set ${set} where id = $1`, [id]);
    const [moved] = await news('sam', edit(`due_at = due_at + interval '1 day'`));
    assert.equal(moved.title, 'CSC101: Essay, new deadline');
    assert.match(moved.body, /^Now due .+ \(was .+\)\.$/);
    assert.equal((await news('sam', edit(`description = 'By email'`)))[0].title, 'CSC101: Essay updated');
    assert.deepEqual(await news('sam', edit('title = title')), []);
    const [gone] = await news('sam', () => as('lee', 'delete from assignments where id = $1', [id]));
    assert.equal(gone.title, 'CSC101: Essay removed');
  });

  test('the same for an exam', async () => {
    const [{ id }] = await as(
      'lee',
      `insert into exams (course_id, title, starts_at, ends_at) values ($1, 'Final', now() + interval '9 days', now() + interval '9 days 2 hours') returning id`,
      [ids.course],
    );
    const edit = (set) => () => as('lee', `update exams set ${set} where id = $1`, [id]);
    assert.match((await news('sam', edit(`starts_at = starts_at + interval '1 hour'`)))[0].body, /\(was .+\)$/);
    assert.equal((await news('sam', edit(`instructions = 'No phones'`))).length, 1);
    assert.deepEqual(await news('sam', edit('venue = venue')), []);
    const [gone] = await news('sam', () => as('lee', 'delete from exams where id = $1', [id]));
    assert.equal(gone.title, 'CSC101: Final removed');
  });
});

describe('register', () => {
  const register = async (user) => (await as(user, 'select course_register($1) r', [ids.course]))[0].r;
  const mark = (user, student, present) => as(user, 'select mark_attendance($1, $2, $3)', [ids.session, ids[student], present]);

  test('a lecturer marks by hand and sees everyone; a student sees only their own line', async () => {
    assert.equal((await register('lee')).held, 0);
    await mark('lee', 'sam', true);
    await mark('lee', 'sam', true);
    const r = await register('lee');
    assert.equal(r.held, 1);
    assert.deepEqual(r.students.map((s) => [s.name, s.number, s.attended]), [
      ['amy', null, 0],
      ['sam', 'CSC/24/001', 1],
    ]);
    assert.deepEqual((await register('amy')).students.map((s) => [s.name, s.attended]), [['amy', 0]]);
    assert.equal((await register('amy')).held, 1);
    await mark('lee', 'sam', false);
    assert.equal((await register('lee')).held, 0);
  });

  test('no one else can read it or mark it', async () => {
    for (const u of ['stranger', 'other']) await assert.rejects(register(u), /Not allowed/);
    for (const u of ['sam', 'other']) await assert.rejects(mark(u, 'sam', true), /Not allowed/);
    await assert.rejects(mark('lee', 'stranger', true), /not in this course/);
  });
});

describe('approvals', () => {
  test('admins hear about a new lecturer and see the email; the lecturer hears back', async () => {
    const [n] = await news('admin', () => signUp('newbie', { role: 'lecturer', department: 'Physics' }));
    assert.equal(n.body, 'newbie, Physics');
    assert.equal(n.data.screen, 'admin');
    const waiting = (await as('admin', 'select * from list_lecturers()')).filter((l) => !l.lecturer_approved);
    assert.deepEqual(waiting.map((l) => l.email), ['newbie@uni.edu']);
    for (const u of ['sam', 'lee']) await assert.rejects(as(u, 'select * from list_lecturers()'), /Not allowed/);
    const [ok] = await news('newbie', () => as('admin', 'update profiles set lecturer_approved = true where id = $1', [ids.newbie]));
    assert.equal(ok.title, 'Your account is approved');
    assert.deepEqual(await news('admin', () => signUp('pupil')), []);
  });
});

describe('deleting', () => {
  test('a student can delete their account; a lecturer with courses and an admin cannot', async () => {
    await assert.rejects(as('amy', 'select delete_account()'), /password again/);
    await passwordTyped(11);
    await assert.rejects(as('amy', 'select delete_account()'), /password again/);
    await passwordTyped(1);
    await assert.rejects(as('lee', 'select delete_account()'), /still have courses/);
    await assert.rejects(as('admin', 'select delete_account()'), /Admin accounts/);
    await as('lee', 'select mark_attendance($1, $2, true)', [ids.session, ids.amy]);
    await as('amy', 'select delete_account()');
    const { rows } = await db.query(
      'select (select count(*) from auth.users where id = $1)::int u, (select count(*) from profiles where id = $1)::int p, (select count(*) from attendance where student_id = $1)::int a',
      [ids.amy],
    );
    assert.deepEqual(rows[0], { u: 0, p: 0, a: 0 });
  });

  test('deleting a course tells its students once, even with deadlines and exams in it', async () => {
    await as('lee', `insert into assignments (course_id, title, due_at) values ($1, 'A', now() + interval '7 days')`, [ids.course]);
    await as('lee', `insert into exams (course_id, starts_at, ends_at) values ($1, now() + interval '9 days', now() + interval '10 days')`, [ids.course]);
    const told = await news('sam', () => as('lee', 'delete from courses where id = $1', [ids.course]));
    assert.deepEqual(told.map((n) => n.title), ['CSC101 closed']);
    await as('lee', 'select delete_account()');
  });
});
