import { router, useFocusEffect, type Href } from 'expo-router';
import {
  Children,
  createContext,
  isValidElement,
  use,
  useCallback,
  useEffect,
  useRef,
  useState,
  type ComponentRef,
  type ReactNode,
  type RefObject,
} from 'react';
import { BackHandler, RefreshControl, StyleSheet, useWindowDimensions, View, type StyleProp, type ViewStyle } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, {
  interpolate,
  makeMutable,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';

import { haptic } from '@/lib/haptics';
import { goBack } from '@/lib/nav';
import { radius, space, usePalette } from '@/theme';

import { dragging, EASE } from './motion';
import { IconKey } from './ui';

// Nothing in the app cuts to a new page. Whatever was touched travels to its
// place at the top of the page it opens, and goes back to where it came from.

type Node = ComponentRef<typeof View>;
type Rect = { x: number; y: number; w: number; h: number };
type Origin = { href: string; node: RefObject<Node | null>; rect: Rect; same: boolean; data: unknown };

let pending: Origin | null = null;
/** The card that is out of its place at the moment, so it isn't shown twice. */
const away = makeMutable('');

const measure = (node: RefObject<Node | null>, then: (r: Rect | null) => void) => {
  if (!node.current) return then(null);
  node.current.measureInWindow((x, y, w, h) => then(w && h ? { x, y, w, h } : null));
};

const shifted = (r: Rect, by: { x: number; y: number }): Rect => ({ ...r, x: r.x - by.x, y: r.y - by.y });

/**
 * Something that opens into a page. `same` says the page shows this very card at
 * its top, so it is the card itself that moves; otherwise the page's card grows
 * out of it. `data` is what is already known, so the page never opens empty.
 */
export function Source({
  href,
  same = false,
  data,
  style,
  children,
}: {
  href: string;
  same?: boolean;
  data?: unknown;
  style?: StyleProp<ViewStyle>;
  children: (open: () => void) => ReactNode;
}) {
  const node = useRef<Node>(null);
  const hidden = useAnimatedStyle(() => ({ opacity: same && href && away.get() === href ? 0 : 1 }));
  const open = () =>
    measure(node, (rect) => {
      pending = rect && data ? { href, node, rect, same, data } : null;
      router.push(href as Href);
    });
  return (
    <Animated.View ref={node} collapsable={false} style={[style, hidden]}>
      {/* `open` is only ever handed to a press, never called while drawing. */}
      {/* eslint-disable-next-line react-hooks/refs */}
      {children(open)}
    </Animated.View>
  );
}

/**
 * Where this page was opened from. Only cleared once the page is really on
 * screen, because React may draw it, throw that away and draw it again.
 */
export function useOrigin() {
  const [origin] = useState(() => pending);
  useEffect(() => {
    if (pending === origin) pending = null;
  }, [origin]);
  return origin;
}

const Arrival = createContext<SharedValue<number> | null>(null);
/** 0 while the card at the top is still where it came from, 1 once it has arrived. Null when it didn't travel. */
export const useArrival = () => use(Arrival);

const TOP = 60;
const FAR = 110;

export function ExpandScreen({
  origin,
  hero,
  children,
  refreshing,
  onRefresh,
  fallback,
}: {
  origin: Origin | null;
  hero?: ReactNode;
  children?: ReactNode;
  refreshing?: boolean;
  onRefresh?: () => void;
  /** Where back goes when this page was opened directly. */
  fallback: Href;
}) {
  const p = usePalette();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const reduced = useReducedMotion();
  const pageWidth = Math.min(width, 720);
  const heroWidth = pageWidth - space.xl * 2;
  const heroX = (width - heroWidth) / 2;
  const heroY = insets.top + TOP;

  const from = useSharedValue<Rect | null>(origin?.rect ?? null);
  const t = useSharedValue(reduced ? 1 : 0);
  const drag = useSharedValue(0);
  const scroll = useSharedValue(0);
  const heroHeight = useSharedValue(0);
  const [height, setHeight] = useState<number>();
  const started = useRef(false);
  const leaving = useRef(false);
  const root = useRef<Node>(null);
  const offset = useRef({ x: 0, y: 0 });

  const same = !!origin?.same;
  const href = origin?.href ?? '';

  const arrive = useCallback(() => {
    if (started.current) return;
    started.current = true;
    if (reduced) return;
    // Some phones count from below the status bar, so places are taken from this page's own corner.
    measure(root, (corner) => {
      if (corner) offset.current = { x: corner.x, y: corner.y };
      if (origin) from.set(shifted(origin.rect, offset.current));
      if (same) away.set(href);
      t.set(withSpring(1, { damping: 27, stiffness: 230, mass: 0.9 }));
    });
  }, [from, href, origin, reduced, same, t]);

  // A page with nothing to show yet still has to appear.
  const hasHero = !!hero;
  useEffect(() => {
    if (!hasHero) arrive();
  }, [arrive, hasHero]);
  useEffect(
    () => () => {
      if (away.get() === href) away.set('');
    },
    [href],
  );

  const close = useCallback(() => {
    if (leaving.current) return;
    leaving.current = true;
    const leave = () => goBack(fallback);
    if (reduced) return leave();
    const run = (rect: Rect | null) => {
      from.set(rect && shifted(rect, offset.current));
      if (rect && same) away.set(href);
      drag.set(withTiming(0, { duration: 300, easing: EASE }));
      t.set(
        withTiming(0, { duration: rect ? 340 : 200, easing: EASE }, () => {
          if (away.get() === href) away.set('');
          scheduleOnRN(leave);
        }),
      );
      setTimeout(haptic.settle, rect ? 240 : 0);
    };
    // The list may have moved since, so look again at where to go back to.
    if (origin) measure(origin.node, run);
    else run(null);
  }, [drag, fallback, from, href, origin, reduced, same, t]);

  useFocusEffect(
    useCallback(() => {
      leaving.current = false;
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        close();
        return true;
      });
      return () => sub.remove();
    }, [close]),
  );

  const onScroll = useAnimatedScrollHandler((e) => {
    scroll.set(e.contentOffset.y);
  });

  // Pulling the card down puts it back.
  const pull = usePanGesture({
    enabled: !reduced,
    runOnJS: true,
    activeOffsetY: [-1000, 14],
    failOffsetX: [-14, 14],
    onUpdate: (e) => {
      dragging();
      const next = Math.max(0, e.translationY);
      if (drag.get() < FAR && next >= FAR) haptic.select();
      drag.set(next);
    },
    onDeactivate: (e) => {
      dragging();
      if (e.translationY > FAR || (e.translationY > 30 && e.velocityY > 900)) close();
      else drag.set(withSpring(0, { damping: 24, stiffness: 260 }));
    },
  });

  const page = useAnimatedStyle(() => {
    const pulled = Math.min(1, drag.get() / 500);
    return { transform: [{ translateY: drag.get() * 0.55 }, { scale: 1 - pulled * 0.12 }] };
  });
  const desk = useAnimatedStyle(() => ({ opacity: Math.min(1, Math.max(0, t.get() * 1.4)) * (1 - Math.min(0.55, drag.get() / 500)) }));
  const body = useAnimatedStyle(() => ({
    // Out of the way before what is underneath can be read through it.
    opacity: interpolate(t.get(), [0.35, 1], [0, 1], 'clamp') * interpolate(drag.get(), [0, FAR * 1.4], [1, 0], 'clamp'),
    transform: [{ translateY: (1 - t.get()) * 56 }],
  }));
  const card = useAnimatedStyle(() => {
    const r = from.get();
    const k = 1 - t.get();
    const full = heroHeight.get();
    if (!full) return { opacity: 0 };
    if (!r)
      return {
        opacity: Math.min(1, t.get() * 1.6),
        width: heroWidth,
        height: full,
        transform: [{ translateX: 0 }, { translateY: k * 56 }],
      };
    return {
      opacity: same ? 1 : Math.min(1, Math.max(0, t.get() * 5)),
      width: heroWidth + (r.w - heroWidth) * k,
      height: full + (r.h - full) * k,
      transform: [{ translateX: (r.x - heroX) * k }, { translateY: (r.y - heroY + scroll.get()) * k }],
    };
  });

  return (
    <View ref={root} collapsable={false} style={{ flex: 1 }}>
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: p.bg }, desk]} />
      <Animated.View style={[{ flex: 1 }, page]}>
        <Animated.ScrollView
          onScroll={onScroll}
          scrollEventThrottle={16}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ paddingTop: heroY, paddingBottom: space.xxxl + insets.bottom }}
          refreshControl={
            onRefresh ? (
              <RefreshControl
                refreshing={!!refreshing}
                onRefresh={onRefresh}
                progressViewOffset={heroY}
                tintColor={p.text}
                colors={[p.text]}
                progressBackgroundColor={p.surface}
              />
            ) : undefined
          }>
          <View style={[styles.page, { width: pageWidth }]}>
            {hero ? (
              <View style={{ height, zIndex: 1 }}>
                <GestureDetector gesture={pull} touchAction="pan-x">
                  <Animated.View style={[styles.card, card]}>
                    <View
                      style={{ width: heroWidth }}
                      onLayout={(e) => {
                        const h = e.nativeEvent.layout.height;
                        heroHeight.set(h);
                        setHeight(h);
                        arrive();
                      }}>
                      <Arrival value={origin ? t : null}>{hero}</Arrival>
                    </View>
                  </Animated.View>
                </GestureDetector>
              </View>
            ) : null}
            <Animated.View style={[{ gap: 36 }, body]}>
              {Children.toArray(children).map((child, i) => (
                <View key={isValidElement(child) ? child.key : i}>{child}</View>
              ))}
            </Animated.View>
          </View>
        </Animated.ScrollView>
        <Animated.View pointerEvents="box-none" style={[styles.bar, { paddingTop: insets.top + 6 }, body]}>
          <View style={{ width: pageWidth, paddingHorizontal: space.xl }} pointerEvents="box-none">
            <IconKey name="chevron-back" label="Back" onPress={close} />
          </View>
        </Animated.View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { alignSelf: 'center', paddingHorizontal: space.xl, gap: 28 },
  // Carries the shadow itself, because it clips the card's own while it grows.
  card: {
    borderRadius: radius.xl,
    overflow: 'hidden',
    boxShadow: '0 1px 2px rgba(10, 10, 20, 0.22), 0 16px 26px -10px rgba(10, 10, 20, 0.36)',
  },
  bar: { position: 'absolute', top: 0, left: 0, right: 0, alignItems: 'center' },
});
