import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import QRCode from 'react-native-qrcode-svg';

import { useSubmit } from '@/components/forms';
import {
  Badge,
  Banner,
  Button,
  Card,
  CourseDot,
  Empty,
  Field,
  Icon,
  Keycaps,
  List,
  ListRow,
  Row,
  Screen,
  Section,
  Segmented,
  T,
  text,
} from '@/components/ui';
import { useMe } from '@/lib/auth';
import { useCachedQuery } from '@/lib/cache';
import { useNow } from '@/lib/useNow';
import {
  attendanceList,
  closeAttendance,
  getSession,
  latestAttendanceWindow,
  myAttendance,
  openAttendance,
  updateSeries,
  updateSession,
} from '@/lib/data';
import { dateTime, dayLabel, hhmm, isoDate, padTime, parseLocal, relative, time, timeRange, validTime } from '@/lib/dates';
import type { ClassSession } from '@/lib/types';
import { font, radius, space, usePalette } from '@/theme';

const KIND = { lecture: 'Lecture', tutorial: 'Tutorial', lab: 'Lab', seminar: 'Seminar' } as const;

export default function SessionScreen() {
  const { id, scope } = useLocalSearchParams<{ id: string; scope?: string }>();
  const me = useMe();
  const p = usePalette();
  const session = useCachedQuery(`session-${id}`, () => getSession(id));
  const s = session.data;
  const manage = !!s && (s.course?.lecturer_id === me.id || me.role === 'admin');
  const now = useNow();

  if (!s) {
    return <Screen edges={[]}>{session.error ? <Banner tone="danger">{session.error}</Banner> : null}</Screen>;
  }

  const cancelled = s.status === 'cancelled';
  const live = now >= new Date(s.starts_at).getTime() - 15 * 60e3 && now <= new Date(s.ends_at).getTime();

  return (
    <Screen edges={['bottom']} refreshing={session.refreshing} onRefresh={session.refresh}>
      <Stack.Screen options={{ title: s.course?.code ?? 'Class' }} />
      <View style={{ gap: 6 }}>
        <Row>
          <CourseDot color={cancelled ? p.muted : s.course?.color} />
          <Text style={[text.meta, { color: p.text2, fontFamily: font.monoMedium }]}>{s.course?.code}</Text>
          <T variant="small" tone="muted">
            {KIND[s.kind]}
          </T>
        </Row>
        <T variant="title">{s.course?.title}</T>
      </View>

      <View style={{ gap: space.md }}>
        <Card style={{ borderRadius: radius.xl, padding: space.xl, gap: space.md }}>
          <Row style={{ justifyContent: 'space-between' }}>
            <T variant="small" tone="secondary">
              {dayLabel(new Date(s.starts_at))}
            </T>
            {cancelled ? <Badge label="Cancelled" tone="danger" /> : s.status === 'rescheduled' ? <Badge label="Moved" tone="warn" /> : null}
          </Row>
          <Row style={{ alignItems: 'baseline' }}>
            <T variant="figure" tone={cancelled ? 'muted' : 'primary'} style={cancelled && { textDecorationLine: 'line-through' }}>
              {time(s.starts_at)}
            </T>
            <Text style={[text.meta, { color: p.muted, fontSize: 15 }]}>–{time(s.ends_at)}</Text>
          </Row>
          <Row style={{ gap: 6 }}>
            <Icon name="location-outline" size={16} />
            <T tone="secondary" style={{ flex: 1 }}>
              {s.location || 'Room not set'}
            </T>
          </Row>
          {s.original_starts_at ? (
            <T variant="small" color={p.warn}>
              Moved from {dateTime(s.original_starts_at)}
            </T>
          ) : null}
        </Card>
        {s.note ? <Banner tone={cancelled ? 'danger' : 'warn'}>{s.note}</Banner> : null}
        {me.role === 'student' && !manage && !cancelled ? <StudentAttendance session={s} live={live} /> : null}
        <Button title="Open course" kind="secondary" icon="book-outline" onPress={() => router.push(`/course/${s.course_id}`)} />
      </View>

      {manage ? (
        <>
          {!cancelled ? <AttendancePanel session={s} /> : null}
          <EditPanel session={s} initialScope={scope === 'series' && s.series_id ? 'series' : 'one'} />
        </>
      ) : null}
    </Screen>
  );
}

function StudentAttendance({ session, live }: { session: ClassSession; live: boolean }) {
  const me = useMe();
  const p = usePalette();
  const mine = useCachedQuery(`my-attendance-${session.id}`, () => myAttendance(session.id, me.id));
  if (mine.data) {
    return (
      <Card>
        <Row>
          <Icon name="checkmark-circle" size={20} color={p.positive} />
          <T variant="label">
            Checked in at <Text style={{ fontFamily: font.monoMedium }}>{time(mine.data.checked_in_at)}</Text>
          </T>
        </Row>
      </Card>
    );
  }
  return live ? <Button title="Check in to this class" icon="qr-code-outline" onPress={() => router.push('/check-in')} /> : null;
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

  const start = useSubmit(async () => {
    await openAttendance(session.id, 10);
  });
  const close = useSubmit(async () => {
    if (!win.data) return;
    await closeAttendance(win.data.id);
    setClosedId(win.data.id);
  });

  return (
    <Section title="Attendance" action={<Text style={[text.meta, { color: p.muted }]}>{list.data?.length ?? 0} checked in</Text>}>
      {open && win.data ? (
        <Card style={{ gap: space.lg, padding: space.xl }}>
          <Row style={{ justifyContent: 'space-between' }}>
            <T variant="small" tone="secondary">
              Show this to the class
            </T>
            <Text style={[text.meta, { color: p.accent, fontFamily: font.monoMedium }]}>Closes {relative(win.data.closes_at)}</Text>
          </Row>
          {/* QR codes need dark on light to scan, in dark mode too. */}
          <View style={{ padding: space.md, backgroundColor: '#FFFFFF', borderRadius: radius.md, alignSelf: 'center' }}>
            <QRCode value={`eduapp:checkin:${win.data.code}`} size={200} />
          </View>
          <Keycaps code={win.data.code} size="lg" />
          {close.error ? <Banner tone="danger">{close.error}</Banner> : null}
          <Button title="Close check-in" kind="secondary" onPress={close.submit} loading={close.busy} />
        </Card>
      ) : (
        <>
          {start.error ? <Banner tone="danger">{start.error}</Banner> : null}
          <Button title="Start check-in (10 min)" icon="qr-code-outline" onPress={start.submit} loading={start.busy} />
        </>
      )}
      {list.data?.length ? (
        <List>
          {list.data.map((a) => (
            <ListRow
              key={a.student_id}
              title={a.student?.full_name || 'Student'}
              trailing={<Text style={[text.meta, { color: p.muted }]}>{time(a.checked_in_at)}</Text>}
            />
          ))}
        </List>
      ) : open ? (
        <Empty icon="people-outline" title="No one has checked in yet" />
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
  const [note, setNote] = useState('');
  const [done, setDone] = useState<string | null>(null);
  const cancelled = s.status === 'cancelled';

  // The form can open on a saved copy that is out of date. When the class itself
  // changes, bring along every field the lecturer hasn't edited, so saving
  // doesn't put the old room or time back.
  const [base, setBase] = useState(s);
  if (base.location !== s.location || base.starts_at !== s.starts_at || base.ends_at !== s.ends_at) {
    const was = { starts: new Date(base.starts_at), ends: new Date(base.ends_at) };
    const is = { starts: new Date(s.starts_at), ends: new Date(s.ends_at) };
    setBase(s);
    if (location === base.location) setLocation(s.location);
    if (date === isoDate(was.starts)) setDate(isoDate(is.starts));
    if (start === hhmm(was.starts)) setStart(hhmm(is.starts));
    if (end === hhmm(was.ends)) setEnd(hhmm(is.ends));
  }

  const save = useSubmit(async () => {
    setDone(null);
    if (!validTime(start) || !validTime(end)) throw new Error('Times must look like 09:00.');
    if (scope === 'series' && s.series_id) {
      const from = padTime(start);
      const to = padTime(end);
      if (to <= from) throw new Error('The class must end after it starts.');
      const timeChanged = from !== hhmm(new Date(s.starts_at)) || to !== hhmm(new Date(s.ends_at));
      const roomChanged = location.trim() !== s.location;
      if (!timeChanged && !roomChanged && !note.trim()) throw new Error('Nothing has changed yet.');
      const n = await updateSeries({
        seriesId: s.series_id,
        location: roomChanged ? location.trim() : undefined,
        // Always sent as a pair: a class moved on its own has different times, and
        // changing only one end could leave it finishing before it starts.
        startTime: timeChanged ? from : undefined,
        endTime: timeChanged ? to : undefined,
        note: note.trim() || undefined,
      });
      setDone(`Updated ${n} upcoming class${n === 1 ? '' : 'es'}. Students have been notified.`);
    } else {
      const startsAt = parseLocal(date, start);
      const endsAt = parseLocal(date, end);
      if (!startsAt || !endsAt) throw new Error('Enter the date as YYYY-MM-DD.');
      if (endsAt <= startsAt) throw new Error('The class must end after it starts.');
      const changed =
        location.trim() !== s.location ||
        startsAt.getTime() !== new Date(s.starts_at).getTime() ||
        endsAt.getTime() !== new Date(s.ends_at).getTime();
      const message = note.trim();
      if (!changed && message && message === s.note) throw new Error('Students already have this message.');
      if (!changed && !message) throw new Error('Nothing has changed yet.');
      await updateSession(s.id, {
        location: location.trim(),
        starts_at: startsAt.toISOString(),
        ends_at: endsAt.toISOString(),
        note: message || s.note,
      });
      setDone(
        cancelled && (!message || message === s.note)
          ? 'Saved. This class is still cancelled, so students were not notified.'
          : 'Saved. Enrolled students have been notified.',
      );
    }
    setNote('');
  });

  const toggleCancel = useSubmit(async () => {
    await updateSession(s.id, cancelled ? { status: 'scheduled', note: note.trim() || null } : { status: 'cancelled', note: note.trim() || null });
    setNote('');
    setDone(cancelled ? 'Class restored. Students have been notified.' : 'Class cancelled. Students have been notified.');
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
      {done ? <Banner tone="accent">{done}</Banner> : null}
      <Card style={{ gap: space.lg }}>
        <Field label="Room" value={location} onChangeText={setLocation} />
        {scope === 'one' ? <Field label="Date" value={date} onChangeText={setDate} placeholder="YYYY-MM-DD" keyboardType="numbers-and-punctuation" mono /> : null}
        <Row style={{ alignItems: 'flex-start' }}>
          <View style={{ flex: 1 }}>
            <Field label="Starts" value={start} onChangeText={setStart} keyboardType="numbers-and-punctuation" mono />
          </View>
          <View style={{ flex: 1 }}>
            <Field label="Ends" value={end} onChangeText={setEnd} keyboardType="numbers-and-punctuation" mono />
          </View>
        </Row>
        <Field label="Message to students" value={note} onChangeText={setNote} placeholder="Bring laptops (optional)" />
        <Button title={scope === 'series' ? 'Update all upcoming' : 'Save and notify'} onPress={save.submit} loading={save.busy} />
      </Card>
      {scope === 'one' ? (
        <Button
          title={cancelled ? 'Restore this class' : 'Cancel this class'}
          kind={cancelled ? 'secondary' : 'danger'}
          icon={cancelled ? 'refresh' : 'close-circle-outline'}
          onPress={toggleCancel.submit}
          loading={toggleCancel.busy}
        />
      ) : null}
      <T variant="small" tone="muted">
        Currently {timeRange(s.starts_at, s.ends_at)}
        {s.location ? ` in ${s.location}` : ''}.
      </T>
    </Section>
  );
}
