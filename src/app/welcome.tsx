import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState, type ReactNode } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInRight, ZoomIn } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ClassCard, ClassDeck } from '@/components/class-card';
import { gradient, stock } from '@/components/material';
import { EASE, Press } from '@/components/motion';
import { Roll } from '@/components/roll';
import { Sparks, Stamp } from '@/components/stamp';
import { Button, T } from '@/components/ui';
import { canTeach, useMe } from '@/lib/auth';
import { goBack } from '@/lib/nav';
import { useNow } from '@/lib/useNow';
import { markWelcomed } from '@/lib/welcome';
import { BRAND, COURSE_COLORS, font, radius, space } from '@/theme';

const at = (hours: number, base = new Date()) => {
  const d = new Date(base);
  d.setMinutes(0, 0, 0);
  d.setHours(d.getHours() + hours);
  return d.toISOString();
};
const lesson = (code: string, title: string, color: string, location: string, starts_at: string, ends_at: string) => ({
  course: { code, title, color },
  location,
  starts_at,
  ends_at,
  kind: 'lecture' as const,
  status: 'scheduled' as const,
  original_starts_at: null,
});

// ---- Three things to play with. Each is the real component with made-up classes. ----

function DeckDemo() {
  const [sessions] = useState(() => [
    lesson('MTH 203', 'Linear Algebra', COURSE_COLORS[1], 'Room 14', at(0), at(2)),
    lesson('PHY 211', 'Electricity and Magnetism', COURSE_COLORS[3], 'Physics Lab 1', at(2), at(4)),
    lesson('CSC 201', 'Data Structures', COURSE_COLORS[5], 'Lecture Theatre 2', at(5), at(6)),
  ]);
  return <ClassDeck sessions={sessions} ink="#FFFFFF" />;
}

function MoveDemo() {
  const now = useNow();
  const [moved, setMoved] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setMoved(true), 1300);
    return () => clearTimeout(t);
  }, []);
  const noon = new Date(now);
  noon.setDate(noon.getDate() + 1);
  noon.setHours(moved ? 14 : 13);
  return (
    <ClassCard
      now={now}
      s={lesson(
        'PHY 211',
        'Electricity and Magnetism',
        COURSE_COLORS[3],
        moved ? 'Physics Lab 3' : 'Physics Lab 1',
        at(0, noon),
        at(2, noon),
      )}
      stamp={moved ? <Stamp land delay={650} label="Moved" color="#121212" /> : null}
    />
  );
}

function CodeDemo() {
  return (
    <View style={{ height: 268, justifyContent: 'center' }}>
      <View style={{ flexDirection: 'row', gap: 6 }}>
        {'H4KX9P'.split('').map((c, i) => (
          <Animated.View
            key={i}
            entering={ZoomIn.duration(220)
              .delay(300 + i * 130)
              .easing(EASE)}
            style={styles.key}>
            <Text allowFontScaling={false} style={{ fontFamily: font.display, fontSize: 48, lineHeight: 54, color: '#121212' }}>
              {c}
            </Text>
          </Animated.View>
        ))}
      </View>
      <View style={styles.present}>
        <Stamp land delay={1450} label="Present" color="#FFFFFF" />
        <Sparks delay={1540} reach={120} />
      </View>
    </View>
  );
}

type Page = { art: ReactNode; title: string; body: string };

const STUDENT: Page[] = [
  {
    art: <DeckDemo />,
    title: 'Your day is a deck of cards',
    body: 'The class to be at is always on top. Flick it aside to see what comes after.',
  },
  {
    art: <MoveDemo />,
    title: 'Moved? You know first',
    body: 'When a lecturer changes the time or the room, your phone tells you and the card updates itself.',
  },
  {
    art: <CodeDemo />,
    title: 'Six characters get you in',
    body: 'One code from your lecturer joins the course. Another, shown in class, marks you present.',
  },
];

const TEACHER: Page[] = [
  {
    art: <DeckDemo />,
    title: 'Your day is a deck of cards',
    body: 'Add each weekly class once and the whole semester is dealt out, for you and your students.',
  },
  {
    art: <MoveDemo />,
    title: 'Move a class, everyone knows',
    body: 'Change the time or the room and every enrolled student gets an alert straight away.',
  },
  {
    art: <CodeDemo />,
    title: 'Six characters do the admin',
    body: 'Students join with your course code. Show another code in class and attendance takes itself.',
  },
];

export default function Welcome() {
  const me = useMe();
  const pages = me.role === 'student' ? STUDENT : TEACHER;
  const [page, setPage] = useState(0);
  const last = page === pages.length - 1;
  const { art, title, body } = pages[page];

  const finish = async (then?: '/courses' | '/course/new') => {
    await markWelcomed(me.id);
    if (then === '/courses') router.dismissTo(then);
    else {
      goBack('/');
      if (then) router.push(then);
    }
  };
  const start =
    me.role === 'student' ? ('/courses' as const) : canTeach(me) && me.role === 'lecturer' ? ('/course/new' as const) : undefined;

  return (
    <View
      style={[{ flex: 1, backgroundColor: BRAND }, gradient('linear-gradient(180deg, rgba(255, 255, 255, 0.12), rgba(0, 0, 0, 0.12))')]}>
      <StatusBar style="light" />
      <SafeAreaView style={styles.screen}>
        <View style={styles.top}>
          <Roll value={`${page + 1} of ${pages.length}`} size={25} color="#FFFFFF" />
          <Press accessibilityRole="button" onPress={() => finish()} hitSlop={16}>
            <T variant="label" color="#FFFFFF">
              Skip
            </T>
          </Press>
        </View>
        {/* Pages turn with the button only, so a sideways flick always belongs to the cards. */}
        <ScrollView contentContainerStyle={styles.body} bounces={false}>
          <Animated.View key={title} entering={FadeInRight.duration(380).easing(EASE)} style={{ gap: space.xxxl }}>
            <View style={{ minHeight: 352, justifyContent: 'center' }}>{art}</View>
            <View style={{ gap: space.md }}>
              <T variant="title" color="#FFFFFF" style={{ fontSize: 50, lineHeight: 50 }}>
                {title}
              </T>
              <T color="#FFFFFF" style={{ fontSize: 18, lineHeight: 26 }}>
                {body}
              </T>
            </View>
          </Animated.View>
        </ScrollView>
        <View style={{ gap: space.sm, paddingHorizontal: space.xl }}>
          <Button
            kind="inverse"
            title={!last ? 'Next' : start === '/courses' ? 'Join your first course' : start ? 'Create your first course' : 'Start'}
            onPress={() => (last ? finish(start) : setPage(page + 1))}
          />
          <View style={{ height: 40, justifyContent: 'center' }}>
            {last && start ? (
              <Press accessibilityRole="button" onPress={() => finish()} style={{ alignItems: 'center' }}>
                <T variant="label" color="#FFFFFF">
                  Look around first
                </T>
              </Press>
            ) : null}
          </View>
        </View>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, width: '100%', maxWidth: 560, alignSelf: 'center' },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', height: 56, paddingHorizontal: space.xl },
  body: { flexGrow: 1, justifyContent: 'center', paddingHorizontal: space.xl, paddingBottom: space.xxl },
  key: { flex: 1, height: 84, borderRadius: radius.md, ...stock('#FFFFFF', 'high'), alignItems: 'center', justifyContent: 'center' },
  present: { alignSelf: 'center', marginTop: space.xxl },
});
