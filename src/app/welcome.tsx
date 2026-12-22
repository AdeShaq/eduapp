import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useRef, useState, type ReactNode } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, {
  FadeInDown,
  FadeInRight,
  FadeInUp,
  interpolate,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
  ZoomIn,
  type SharedValue,
} from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { EASE, LiveDot, Press, Progress } from '@/components/motion';
import { Button, CourseTile, Icon, T } from '@/components/ui';
import { canTeach, useMe } from '@/lib/auth';
import { goBack } from '@/lib/nav';
import { markWelcomed } from '@/lib/welcome';
import { BRAND, font, radius, space } from '@/theme';

// ---- The three pictures. Each is the real thing in miniature. ----------------

function NextClassArt() {
  return (
    <Animated.View entering={FadeInDown.duration(600).delay(150).easing(EASE)} style={[styles.card, { gap: space.md }]}>
      <View style={styles.between}>
        <View style={styles.inline}>
          <LiveDot color="#FF6A2B" size={10} />
          <T variant="label" color="#14162B">
            Happening now
          </T>
        </View>
        <T variant="label" color="#4B4F6B">
          45 min left
        </T>
      </View>
      <View>
        <T variant="figure" color="#14162B">
          10:00
        </T>
        <T variant="heading" color="#14162B">
          Data Structures
        </T>
      </View>
      <Progress value={0.62} color={BRAND} track="#EBEDF6" />
      <View style={styles.inline}>
        <Icon name="location" color="#4B4F6B" />
        <T variant="label" color="#4B4F6B">
          Lecture Theatre 2
        </T>
      </View>
    </Animated.View>
  );
}

function ChangeArt() {
  const row = (code: string, color: string, title: string, sub: string, badge?: ReactNode) => (
    <View style={[styles.inline, { gap: space.md }]}>
      <CourseTile code={code} color={color} size={44} />
      <View style={{ flex: 1 }}>
        <T variant="label" color="#14162B" style={{ fontFamily: font.semibold }}>
          {title}
        </T>
        <T variant="small" color="#4B4F6B">
          {sub}
        </T>
      </View>
      {badge}
    </View>
  );
  return (
    <View style={{ gap: space.md }}>
      <Animated.View entering={FadeInUp.duration(500).delay(700).easing(EASE)} style={[styles.alert]}>
        <Icon name="notifications" size={20} color="#14162B" />
        <T variant="label" color="#14162B" style={{ flex: 1, fontFamily: font.semibold }}>
          PHY 211 moved to 14:00, Lab 3
        </T>
      </Animated.View>
      <Animated.View entering={FadeInDown.duration(500).delay(150).easing(EASE)} style={[styles.card, { gap: space.lg }]}>
        {row('MTH 203', '#0B8060', 'Linear Algebra', '09:00 · Room 14')}
        {row(
          'PHY 211',
          '#C74E0E',
          'Electricity',
          '14:00 · Lab 3',
          <Animated.View entering={ZoomIn.duration(260).delay(1100).easing(EASE)}>
            {/* Light colours on purpose: the card is white in dark mode too. */}
            <View style={styles.moved}>
              <T variant="small" color="#8F5200" style={{ fontFamily: font.semibold }}>
                Moved
              </T>
            </View>
          </Animated.View>,
        )}
      </Animated.View>
    </View>
  );
}

function CodeArt() {
  return (
    <View style={[styles.inline, { gap: 6, justifyContent: 'center' }]}>
      {'H4KX9P'.split('').map((c, i) => (
        <Animated.View
          key={i}
          entering={ZoomIn.duration(320)
            .delay(150 + i * 90)
            .easing(EASE)}
          style={styles.key}>
          <T variant="title" color={i === 3 ? '#14162B' : BRAND} style={{ fontFamily: font.monoMedium }}>
            {c}
          </T>
        </Animated.View>
      ))}
    </View>
  );
}

type Page = { art: ReactNode; title: string; body: string };

const STUDENT: Page[] = [
  {
    art: <NextClassArt />,
    title: 'Always know where to be next',
    body: 'Today opens on your next class: when it starts, which room, and how long you have.',
  },
  {
    art: <ChangeArt />,
    title: 'Hear about changes first',
    body: 'When a lecturer moves or cancels a class, your phone tells you straight away.',
  },
  {
    art: <CodeArt />,
    title: 'Everything starts with a code',
    body: 'Your lecturer gives you a 6-character code. One joins the course, another checks you in at class.',
  },
];

const TEACHER: Page[] = [
  {
    art: <NextClassArt />,
    title: 'Build your timetable once',
    body: 'Add each weekly class one time. The whole semester appears for you and your students.',
  },
  {
    art: <ChangeArt />,
    title: 'Change a class, everyone hears',
    body: 'Move or cancel a class in a few taps. Every enrolled student is told straight away.',
  },
  {
    art: <CodeArt />,
    title: 'Codes do the rest',
    body: 'Share a course code and students join themselves. Show another in class to take attendance.',
  },
];

function Dot({ i, x, width }: { i: number; x: SharedValue<number>; width: number }) {
  // A round dot with the pill fading in over it: scaling the pill itself would square off its ends.
  const pill = useAnimatedStyle(() => ({ opacity: interpolate(Math.min(1, Math.abs(x.get() / width - i)), [0, 1], [1, 0]) }));
  return (
    <View style={styles.dotSlot}>
      <View style={styles.dot} />
      <Animated.View style={[styles.pill, pill]} />
    </View>
  );
}

export default function Welcome() {
  const me = useMe();
  const { width: screen } = useWindowDimensions();
  const width = Math.min(screen, 560);
  const pages = me.role === 'student' ? STUDENT : TEACHER;
  const scroll = useRef<Animated.ScrollView>(null);
  const x = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler((e) => x.set(e.contentOffset.x));
  const [height, setHeight] = useState(0);
  const [page, setPage] = useState(0);
  // Each picture plays when its page is first reached, not off screen.
  const [reached, setReached] = useState(0);
  const last = page === pages.length - 1;

  const goTo = (i: number) => {
    setPage(i);
    setReached((r) => Math.max(r, i));
  };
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
    <View style={{ flex: 1, backgroundColor: BRAND }}>
      <StatusBar style="light" />
      <SafeAreaView style={{ flex: 1, width, alignSelf: 'center' }}>
        <View style={styles.top}>
          <View style={[styles.inline, { gap: 6 }]}>
            {pages.map((_, i) => (
              <Dot key={i} i={i} x={x} width={width} />
            ))}
          </View>
          <Press accessibilityRole="button" onPress={() => finish()} hitSlop={12}>
            <T variant="label" color="#FFFFFF">
              Skip
            </T>
          </Press>
        </View>
        <Animated.ScrollView
          ref={scroll}
          horizontal
          onLayout={(e) => setHeight(e.nativeEvent.layout.height)}
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          scrollEventThrottle={16}
          onScroll={onScroll}
          onMomentumScrollEnd={(e) => goTo(Math.round(e.nativeEvent.contentOffset.x / width))}>
          {pages.map((s, i) => (
            <View key={s.title} style={{ width, height, paddingHorizontal: space.xxl }}>
              <View style={{ flex: 1, justifyContent: 'center' }}>{i <= reached ? s.art : null}</View>
              {i <= reached ? (
                <Animated.View entering={FadeInRight.duration(420).delay(120).easing(EASE)} style={{ gap: space.sm, minHeight: 168 }}>
                  <T variant="title" color="#FFFFFF" style={{ fontSize: 34, lineHeight: 40 }}>
                    {s.title}
                  </T>
                  <T color="rgba(255, 255, 255, 0.88)" style={{ fontSize: 16, lineHeight: 24 }}>
                    {s.body}
                  </T>
                </Animated.View>
              ) : null}
            </View>
          ))}
        </Animated.ScrollView>
        <View style={styles.foot}>
          <Button
            kind="inverse"
            title={!last ? 'Next' : start === '/courses' ? 'Join your first course' : start ? 'Create your first course' : 'Start'}
            onPress={() => {
              if (last) finish(start);
              else {
                scroll.current?.scrollTo({ x: (page + 1) * width, animated: true });
                goTo(page + 1);
              }
            }}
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
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: space.xxl, height: 56 },
  dotSlot: { width: 24, height: 8, alignItems: 'center' },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#FFFFFF66' },
  pill: { position: 'absolute', width: 24, height: 8, borderRadius: 4, backgroundColor: '#FFFFFF' },
  inline: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  card: { backgroundColor: '#FFFFFF', borderRadius: radius.xl, padding: space.xl },
  alert: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    backgroundColor: '#FF6A2B',
    borderRadius: radius.lg,
    padding: space.lg,
  },
  key: {
    flex: 1,
    maxWidth: 54,
    height: 64,
    borderRadius: radius.md,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  moved: { backgroundColor: '#FBEBCF', borderRadius: 8, paddingHorizontal: 8, paddingVertical: 3 },
  foot: { paddingHorizontal: space.xxl, paddingBottom: space.md, gap: space.sm },
});
