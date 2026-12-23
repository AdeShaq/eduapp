import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import QRCode from 'react-native-qrcode-svg';

import { ClassCard, movedFrom } from '@/components/class-card';
import { ExpandScreen, useOrigin } from '@/components/expand';
import { LiveDot } from '@/components/motion';
import { Roll } from '@/components/roll';
import { Stamp } from '@/components/stamp';
import { toast } from '@/components/toast';
import { LinkField, useSubmit } from '@/components/forms';
import {
  Banner,
  BigCode,
  Button,
  Empty,
  Field,
  List,
  ListRow,
  Row,
  Section,
  Segmented,
  Skeleton,
  T,
  text,
} from '@/components/ui';
import { canTeach, useMe } from '@/lib/auth';
import { useCachedQuery } from '@/lib/cache';
import { codeLink } from '@/lib/codes';
import { confirm } from '@/lib/confirm';
import { cleanLink, openLink, placeOf } from '@/lib/link';
import { useNow } from '@/lib/useNow';
import {
  attendanceList,
  closeAttendance,
  courseRegister,
  getSession,
  latestAttendanceWindow,
  markAttendance,
  myAttendance,
  openAttendance,
  updateSeries,
  updateSession,
} from '@/lib/data';
import { hhmm, isoDate, padTime, parseLocal, relative, time, timeRange, validTime } from '@/lib/dates';
import { errorMessage } from '@/lib/supabase';
import type { ClassSession } from '@/lib/types';
import { cover, radius, space, usePalette } from '@/theme';

export default function SessionScreen() {
  const { id, scope } = useLocalSearchParams<{ id: string; scope?: string }>();
  const me = useMe();
  const session = useCachedQuery(`session-${id}`, () => getSession(id));
  const origin = useOrigin();
  const s = session.data ?? (origin?.data as ClassSession | undefined);
  const manage = !!s && canTeach(me) && (s.course?.lecturer_id === me.id || me.role === 'admin');
  const now = useNow(10_000);
  const student = me.role === 'student';
  const mine = useCachedQuery(student ? `my-attendance-${id}` : null, () => myAttendance(id, me.id));

  if (!s) {
    return (
      <ExpandScreen origin={null} fallback="/">
        {session.error ? <Banner tone="danger">{session.error}</Banner> : <Skeleton />}
      </ExpandScreen>
    );
  }

  const cancelled = s.status === 'cancelled';
  const live = now >= new Date(s.starts_at).getTime() - 15 * 60e3 && now <= new Date(s.ends_at).getTime();

  return (
    <ExpandScreen
      origin={origin}
      fallback="/"
      refreshing={session.refreshing}
      onRefresh={session.refresh}
      hero={
        <ClassCard
          s={s}
          now={now}
          still
          stamp={
            mine.data ? <Stamp label="Present" detail={time(mine.data.checked_in_at)} color={cover(s.course?.color).ink} /> : null
          }
        />
      }>
      <View style={{ gap: space.md }}>
        {movedFrom(s) ? <T tone="secondary">{movedFrom(s)}</T> : null}
        {s.note ? <Banner tone={cancelled ? 'danger' : 'warn'}>{s.note}</Banner> : null}
        {s.link && !cancelled ? <Button title="Join online" icon="videocam-outline" onPress={() => openLink(s.link!)} /> : null}
        {/* Always offered: the lecturer can open check-in early, late or on another day. */}
        {student && !cancelled && mine.data === null ? (
          <Button
            title="Check in to this class"
            kind={live && !s.link ? 'primary' : 'secondary'}
            onPress={() => router.push('/check-in')}
          />
        ) : null}
        <Button title="Open course" kind="secondary" onPress={() => router.push(`/course/${s.course_id}`)} />
      </View>

      {manage ? (
        <View style={{ gap: 36 }}>
          {!cancelled ? <AttendancePanel session={s} /> : null}
          <EditPanel session={s} initialScope={scope === 'series' && s.series_id ? 'series' : 'one'} />
        </View>
      ) : null}
    </ExpandScreen>
  );
}

function AttendancePanel({ session }: { session: ClassSession }) {
  const p = usePalette();
  const win = useCachedQuery(`window-${session.id}`, () => latestAttendanceWindow(session.id));
  const list = useCachedQuery(`attendance-${session.id}`, () => attendanceList(session.id));
  // Ticks every 5 s: keeps the countdown current and refreshes the list while open.
  const now = useNow(5000);
  const [closedId, setClosedId] = useState<string | null>(null);
  const open = !!win.data && win.data.id !== closedId && new Date(win.data.closes_at).getTime() > now;
  const refreshList = list.refresh;

  useEffect(() => {
    if (open) refreshList();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, now]);

  const register = useCachedQuery(`register-${session.course_id}`, () => courseRegister(session.course_id));
  const [search, setSearch] = useState('');
  const [marking, setMarking] = useState<string | null>(null);
  const here = new Set(list.data?.map((a) => a.student_id));
  const wanted = search.trim().toLowerCase();
  const absent = wanted
    ? (register.data?.students ?? [])
        .filter((a) => !here.has(a.id) && `${a.name} ${a.number ?? ''}`.toLowerCase().includes(wanted))
        .slice(0, 5)
    : [];
  const mark = async (studentId: string, present: boolean) => {
    setMarking(null);
    try {
      await markAttendance(session.id, studentId, present);
      if (present) setSearch('');
    } catch (e) {
      setMarking(errorMessage(e));
    }
  };

  const start = useSubmit(async () => {
    await openAttendance(session.id, 10);
  });
  const close = useSubmit(async () => {
    if (!win.data) return;
    await closeAttendance(win.data.id);
    setClosedId(win.data.id);
  });

  return (
    <Section title="Attendance" action={<Roll value={`${list.data?.length ?? 0} here`} size={25} color={p.text} />}>
      {open && win.data ? (
        <View style={{ gap: space.lg }}>
          <Row style={{ justifyContent: 'space-between' }}>
            <Row>
              <LiveDot color={p.now} />
              <T variant="label">Show this to the class</T>
            </Row>
            <T variant="small" tone="secondary">
              Closes {relative(win.data.closes_at)}
            </T>
          </Row>
          {/* QR codes need dark on light to scan, in dark mode too. */}
          <View style={{ padding: space.md, backgroundColor: '#FFFFFF', borderRadius: radius.md, alignSelf: 'center' }}>
            <QRCode value={codeLink('checkin', win.data.code)} size={232} />
          </View>
          <BigCode code={win.data.code} />
          {close.error ? <Banner tone="danger">{close.error}</Banner> : null}
          <Button title="Close check-in" kind="secondary" onPress={close.submit} loading={close.busy} />
        </View>
      ) : (
        <>
          {start.error ? <Banner tone="danger">{start.error}</Banner> : null}
          <Button title="Start check-in (10 min)" onPress={start.submit} loading={start.busy} />
        </>
      )}
      {list.data?.length ? (
        <List>
          {list.data.map((a) => (
            <ListRow
              key={a.student_id}
              title={a.student?.full_name || 'Student'}
              onPress={() =>
                confirm(
                  'Not in class?',
                  `${a.student?.full_name || 'This student'} will no longer be marked present.`,
                  'Remove',
                  () => mark(a.student_id, false),
                )
              }
              trailing={<Text style={[text.meta, { color: p.muted }]}>{time(a.checked_in_at)}</Text>}
            />
          ))}
        </List>
      ) : open ? (
        <Empty title="No one has checked in yet" />
      ) : null}
      {register.data?.students.length ? (
        <View style={{ gap: space.md }}>
          <Field
            label="Mark someone present"
            value={search}
            onChangeText={setSearch}
            placeholder="Name or student number"
            autoCorrect={false}
            hint={
              absent.length
                ? undefined
                : search.trim()
                  ? 'No one in this course who isn’t already marked present'
                  : 'For a phone that is flat or missing'
            }
          />
          {marking ? <Banner tone="danger">{marking}</Banner> : null}
          {absent.length ? (
            <List>
              {absent.map((a) => (
                <ListRow
                  key={a.id}
                  title={a.name || 'Student'}
                  sub={a.number ?? undefined}
                  trailing={
                    <Button title="Present" kind="secondary" onPress={() => mark(a.id, true)} style={{ minHeight: 40 }} />
                  }
                />
              ))}
            </List>
          ) : null}
        </View>
      ) : null}
    </Section>
  );
}

function EditPanel({ session: s, initialScope }: { session: ClassSession; initialScope: 'one' | 'series' }) {
  const [scope, setScope] = useState<'one' | 'series'>(initialScope);
  const [location, setLocation] = useState(s.location);
  const [date, setDate] = useState(isoDate(new Date(s.starts_at)));
  const [start, setStart] = useState(hhmm(new Date(s.starts_at)));
  const [end, setEnd] = useState(hhmm(new Date(s.ends_at)));
  const [link, setLink] = useState(s.link ?? '');
  const [note, setNote] = useState('');
  const cancelled = s.status === 'cancelled';

  // The form can open on a saved copy that is out of date. When the class itself
  // changes, bring along every field the lecturer hasn't edited, so saving
  // doesn't put the old room or time back.
  const [base, setBase] = useState(s);
  if (base.location !== s.location || base.starts_at !== s.starts_at || base.ends_at !== s.ends_at || base.link !== s.link) {
    const was = { starts: new Date(base.starts_at), ends: new Date(base.ends_at) };
    const is = { starts: new Date(s.starts_at), ends: new Date(s.ends_at) };
    setBase(s);
    if (location === base.location) setLocation(s.location);
    if (link === (base.link ?? '')) setLink(s.link ?? '');
    if (date === isoDate(was.starts)) setDate(isoDate(is.starts));
    if (start === hhmm(was.starts)) setStart(hhmm(is.starts));
    if (end === hhmm(was.ends)) setEnd(hhmm(is.ends));
  }

  const save = useSubmit(async () => {
    if (!validTime(start) || !validTime(end)) throw new Error('Times must look like 09:00.');
    const newLink = cleanLink(link);
    const linkChanged = newLink !== (s.link ?? null);
    if (scope === 'series' && s.series_id) {
      const from = padTime(start);
      const to = padTime(end);
      if (to <= from) throw new Error('The class must end after it starts.');
      const timeChanged = from !== hhmm(new Date(s.starts_at)) || to !== hhmm(new Date(s.ends_at));
      const roomChanged = location.trim() !== s.location;
      if (!timeChanged && !roomChanged && !linkChanged && !note.trim()) throw new Error('Nothing has changed yet.');
      const n = await updateSeries({
        seriesId: s.series_id,
        location: roomChanged ? location.trim() : undefined,
        link: linkChanged ? (newLink ?? '') : undefined,
        // Always sent as a pair: a class moved on its own has different times, and
        // changing only one end could leave it finishing before it starts.
        startTime: timeChanged ? from : undefined,
        endTime: timeChanged ? to : undefined,
        note: note.trim() || undefined,
      });
      toast(`Updated ${n} upcoming class${n === 1 ? '' : 'es'}. Students have been notified.`);
    } else {
      const startsAt = parseLocal(date, start);
      const endsAt = parseLocal(date, end);
      if (!startsAt || !endsAt) throw new Error('Enter the date as YYYY-MM-DD.');
      if (endsAt <= startsAt) throw new Error('The class must end after it starts.');
      const changed =
        linkChanged ||
        location.trim() !== s.location ||
        startsAt.getTime() !== new Date(s.starts_at).getTime() ||
        endsAt.getTime() !== new Date(s.ends_at).getTime();
      const message = note.trim();
      if (!changed && message && message === s.note) throw new Error('Students already have this message.');
      if (!changed && !message) throw new Error('Nothing has changed yet.');
      await updateSession(s.id, {
        location: location.trim(),
        link: newLink,
        starts_at: startsAt.toISOString(),
        ends_at: endsAt.toISOString(),
        note: message || s.note,
      });
      toast(
        cancelled && (!message || message === s.note)
          ? 'Saved. This class is still cancelled, so students were not notified.'
          : 'Saved. Enrolled students have been notified.',
      );
    }
    setNote('');
  });

  const toggleCancel = useSubmit(async () => {
    await updateSession(
      s.id,
      cancelled ? { status: 'scheduled', note: note.trim() || null } : { status: 'cancelled', note: note.trim() || null },
    );
    setNote('');
    toast(cancelled ? 'Class restored. Students have been notified.' : 'Class cancelled. Students have been notified.');
  });

  const error = save.error ?? toggleCancel.error;

  return (
    <Section title="Make a change">
      {s.series_id ? (
        <Segmented
          options={[
            { label: 'This class only', value: 'one' },
            { label: 'All upcoming', value: 'series' },
          ]}
          value={scope}
          onChange={setScope}
        />
      ) : null}
      {error ? <Banner tone="danger">{error}</Banner> : null}
      <View style={{ gap: space.lg }}>
        <Field label="Room" value={location} onChangeText={setLocation} placeholder="Leave empty if it’s online" />
        <LinkField value={link} onChange={setLink} />
        {scope === 'one' ? (
          <Field
            label="Date"
            value={date}
            onChangeText={setDate}
            placeholder="YYYY-MM-DD"
            keyboardType="numbers-and-punctuation"
            mono
          />
        ) : null}
        <Row style={{ alignItems: 'flex-start' }}>
          <View style={{ flex: 1 }}>
            <Field label="Starts" value={start} onChangeText={setStart} keyboardType="numbers-and-punctuation" mono />
          </View>
          <View style={{ flex: 1 }}>
            <Field label="Ends" value={end} onChangeText={setEnd} keyboardType="numbers-and-punctuation" mono />
          </View>
        </Row>
        <Field label="Message to students" value={note} onChangeText={setNote} placeholder="Bring laptops (optional)" />
        <Button
          title={scope === 'series' ? 'Update all upcoming' : 'Save and notify'}
          onPress={save.submit}
          loading={save.busy}
        />
      </View>
      {scope === 'one' ? (
        <Button
          title={cancelled ? 'Restore this class' : 'Cancel this class'}
          kind={cancelled ? 'secondary' : 'danger'}
          onPress={toggleCancel.submit}
          loading={toggleCancel.busy}
        />
      ) : null}
      <T variant="small" tone="secondary">
        Currently {timeRange(s.starts_at, s.ends_at)}
        {s.location ? ` in ${s.location}` : placeOf(s) ? ' online' : ''}.
      </T>
    </Section>
  );
}
