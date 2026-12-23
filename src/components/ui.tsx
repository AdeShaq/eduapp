import Ionicons from '@expo/vector-icons/Ionicons';
import { Children, Fragment, isValidElement, useEffect, useState, type ComponentProps, type ReactNode } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import Animated, { FadeIn, useAnimatedStyle, useSharedValue, withRepeat, withSpring, withTiming } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { haptic } from '@/lib/haptics';
import { cover, font, radius, space, usePalette } from '@/theme';

import { Enter, Press, SPRING } from './motion';

export type IconName = ComponentProps<typeof Ionicons>['name'];
export { Ionicons };

/** One icon size and the text-role colours. */
export function Icon({ name, color, size = 18 }: { name: IconName; color?: string; size?: 16 | 18 | 20 | 24 | 32 }) {
  const p = usePalette();
  return <Ionicons name={name} size={size} color={color ?? p.muted} />;
}

type TextVariant = 'title' | 'heading' | 'body' | 'label' | 'small' | 'meta' | 'figure';
type Tone = 'primary' | 'secondary' | 'muted';

export function T({
  variant = 'body',
  tone = 'primary',
  color,
  style,
  children,
  numberOfLines,
}: {
  variant?: TextVariant;
  tone?: Tone;
  color?: string;
  style?: StyleProp<TextStyle>;
  children: ReactNode;
  numberOfLines?: number;
}) {
  const p = usePalette();
  const toneColor = { primary: p.text, secondary: p.text2, muted: p.muted }[tone];
  return (
    <Text numberOfLines={numberOfLines} style={[text[variant], { color: color ?? toneColor }, style]}>
      {children}
    </Text>
  );
}

export const text = StyleSheet.create({
  title: { fontFamily: font.display, fontSize: 44, lineHeight: 46 },
  heading: { fontFamily: font.display, fontSize: 25, lineHeight: 28 },
  body: { fontFamily: font.regular, fontSize: 16, lineHeight: 23 },
  label: { fontFamily: font.semibold, fontSize: 16, lineHeight: 21 },
  small: { fontFamily: font.regular, fontSize: 14, lineHeight: 19 },
  meta: { fontFamily: font.medium, fontSize: 13, lineHeight: 17 },
  figure: { fontFamily: font.display, fontSize: 30, lineHeight: 32 },
});

/** Scrollable page whose sections rise in one after another, with optional pull-to-refresh. */
export function Screen({
  children,
  refreshing,
  onRefresh,
  edges = ['top'],
}: {
  children: ReactNode;
  refreshing?: boolean;
  onRefresh?: () => void;
  edges?: ('top' | 'bottom')[];
}) {
  const p = usePalette();
  return (
    <SafeAreaView edges={edges} style={{ flex: 1, backgroundColor: p.bg }}>
      <ScrollView
        contentContainerStyle={{ paddingBottom: space.xxxl }}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          onRefresh ? (
            <RefreshControl
              refreshing={!!refreshing}
              onRefresh={onRefresh}
              tintColor={p.text}
              colors={[p.text]}
              progressBackgroundColor={p.bg}
            />
          ) : undefined
        }>
        <View style={styles.page}>
          {Children.toArray(children).map((child, i) => (
            <Enter key={isValidElement(child) ? child.key : i} index={i} style={styles.section}>
              {child}
            </Enter>
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

/** Page title with an optional quiet line under it and an action on the right. */
export function Header({ title, sub, action }: { title: string; sub?: string; action?: ReactNode }) {
  return (
    <View style={styles.header}>
      <View style={{ flex: 1, gap: 4 }}>
        <T variant="title">{title}</T>
        {sub ? <T tone="secondary">{sub}</T> : null}
      </View>
      {action}
    </View>
  );
}

/** Things that belong together, held only by spacing. */
export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[{ gap: space.lg }, style]}>{children}</View>;
}

/** Rows under one ink rule, like a printed timetable. */
export function List({ children }: { children: ReactNode }) {
  const p = usePalette();
  const items = Children.toArray(children).filter(Boolean);
  return (
    <View style={{ borderTopWidth: 2, borderColor: p.text }}>
      {items.map((child, i) => (
        <Fragment key={i}>
          {i > 0 ? <View style={[styles.divider, { backgroundColor: p.line }]} /> : null}
          {child}
        </Fragment>
      ))}
    </View>
  );
}

export function ListRow({
  title,
  sub,
  leading,
  trailing,
  onPress,
  chevron,
}: {
  title: ReactNode;
  sub?: ReactNode;
  leading?: ReactNode;
  trailing?: ReactNode;
  onPress?: () => void;
  chevron?: boolean;
}) {
  const p = usePalette();
  const content = (
    <View style={styles.row}>
      {leading}
      <View style={{ flex: 1, gap: 2 }}>
        {typeof title === 'string' ? (
          <T variant="label" numberOfLines={2}>
            {title}
          </T>
        ) : (
          title
        )}
        {typeof sub === 'string' ? (
          <T variant="small" tone="secondary" numberOfLines={3}>
            {sub}
          </T>
        ) : (
          sub
        )}
      </View>
      {trailing}
      {chevron ? <Icon name="chevron-forward" size={16} /> : null}
    </View>
  );
  if (!onPress) return content;
  return (
    <Pressable
      accessibilityRole="button"
      android_ripple={{ color: p.raised }}
      onPress={() => {
        haptic.tap();
        onPress();
      }}
      style={({ pressed }) => pressed && Platform.OS !== 'android' && { backgroundColor: p.raised }}>
      {content}
    </Pressable>
  );
}

/** A course code on its own colour, the way it reads on a class card. */
export function CourseTag({ code, color, off }: { code?: string; color?: string | null; off?: boolean }) {
  const p = usePalette();
  const c = off ? { bg: p.raised, ink: p.text2 } : cover(color);
  return (
    <View style={[styles.tag, { backgroundColor: c.bg }]}>
      <Text numberOfLines={1} style={{ fontFamily: font.display, fontSize: 17, lineHeight: 20, color: c.ink }}>
        {code || '–'}
      </Text>
    </View>
  );
}

/** Placeholder rows shown while the first copy of something loads. */
export function Skeleton({ rows = 3, height = 72 }: { rows?: number; height?: number }) {
  const p = usePalette();
  const t = useSharedValue(1);
  useEffect(() => {
    t.set(withRepeat(withTiming(0.45, { duration: 800 }), -1, true));
  }, [t]);
  const style = useAnimatedStyle(() => ({ opacity: t.get() }));
  return (
    <Animated.View accessibilityLabel="Loading" entering={FadeIn.delay(150)} style={{ gap: space.sm }}>
      {Array.from({ length: rows }, (_, i) => (
        <Animated.View key={i} style={[{ height, borderRadius: radius.lg, backgroundColor: p.raised }, style]} />
      ))}
    </Animated.View>
  );
}

export function Button({
  title,
  onPress,
  kind = 'primary',
  icon,
  loading,
  disabled,
  style,
  containerStyle,
}: {
  title: string;
  onPress: () => void;
  kind?: 'primary' | 'secondary' | 'danger' | 'ghost' | 'inverse';
  icon?: IconName;
  loading?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  containerStyle?: StyleProp<ViewStyle>;
}) {
  const p = usePalette();
  const bg = { primary: p.primary, secondary: p.raised, danger: p.raised, ghost: 'transparent', inverse: '#FFFFFF' }[kind];
  const fg = { primary: p.onPrimary, secondary: p.text, danger: p.danger, ghost: p.text, inverse: '#121212' }[kind];
  const off = disabled || loading;
  return (
    <Press
      accessibilityRole="button"
      accessibilityState={{ disabled: !!off, busy: !!loading }}
      onPress={onPress}
      disabled={off}
      containerStyle={containerStyle}
      style={[
        styles.button,
        { backgroundColor: bg },
        off && !loading && { opacity: 0.45 },
        kind === 'ghost' && { minHeight: 40, paddingHorizontal: space.sm },
        style,
      ]}>
      {loading ? (
        <ActivityIndicator color={fg} />
      ) : (
        <>
          {icon ? <Ionicons name={icon} size={18} color={fg} /> : null}
          <Text style={[text.label, { color: fg }, kind === 'ghost' && { textDecorationLine: 'underline' }]}>{title}</Text>
        </>
      )}
    </Press>
  );
}

/** The quiet caption above an input or a segmented control. */
export function Label({ children }: { children: string }) {
  return (
    <T variant="small" tone="secondary" style={{ fontFamily: font.medium }}>
      {children}
    </T>
  );
}

export function Field({
  label,
  hint,
  error,
  mono,
  ...input
}: TextInputProps & { label: string; hint?: string; error?: string | null; mono?: boolean }) {
  const p = usePalette();
  const [focused, setFocused] = useState(false);
  return (
    <View style={{ gap: 6 }}>
      <Label>{label}</Label>
      <TextInput
        placeholderTextColor={p.muted}
        selectionColor={p.now}
        {...input}
        onFocus={(e) => {
          setFocused(true);
          input.onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocused(false);
          input.onBlur?.(e);
        }}
        style={[
          styles.input,
          { backgroundColor: p.raised, borderColor: error ? p.danger : focused ? p.text : p.raised, color: p.text },
          mono && { fontFamily: font.displayMedium, fontSize: 21, letterSpacing: 0.5 },
          input.multiline && { minHeight: 96, textAlignVertical: 'top', paddingTop: space.md },
          input.style,
        ]}
      />
      {error ? (
        <T variant="small" color={p.danger}>
          {error}
        </T>
      ) : hint ? (
        <T variant="small" tone="secondary">
          {hint}
        </T>
      ) : null}
    </View>
  );
}

/** Options set as words over a rule, with the heavy part of the rule sliding to the chosen one. */
export function Segmented<V extends string | number>({
  options,
  value,
  onChange,
}: {
  options: { label: string; value: V }[];
  value: V;
  onChange: (v: V) => void;
}) {
  const p = usePalette();
  const [width, setWidth] = useState(0);
  const each = width / options.length;
  const index = Math.max(
    0,
    options.findIndex((o) => o.value === value),
  );
  const x = useSharedValue(index);
  useEffect(() => {
    x.set(withSpring(index, SPRING));
  }, [index, x]);
  const bar = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() * each }] }));
  return (
    <View
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      style={{ flexDirection: 'row', borderBottomWidth: 1, borderColor: p.line }}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable
            key={String(o.value)}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
            onPress={() => {
              if (!on) haptic.select();
              onChange(o.value);
            }}
            style={styles.segment}>
            <Text numberOfLines={1} style={[text.heading, { fontSize: 21, color: on ? p.text : p.muted }]}>
              {o.label}
            </Text>
          </Pressable>
        );
      })}
      {width ? <Animated.View style={[styles.segmentBar, { width: each, backgroundColor: p.text }, bar]} /> : null}
    </View>
  );
}

/** A short status at the end of a row. Just words: weight and colour carry it. */
export function Badge({ label, tone = 'neutral' }: { label: string; tone?: 'neutral' | 'danger' | 'strong' }) {
  const p = usePalette();
  const color = { neutral: p.muted, danger: p.danger, strong: p.text }[tone];
  return <Text style={[text.meta, { color, fontFamily: tone === 'neutral' ? font.medium : font.semibold }]}>{label}</Text>;
}

/** A code to read aloud or copy off a screen, as large as the width allows. */
export function BigCode({ code, color }: { code: string; color?: string }) {
  const p = usePalette();
  return (
    <View style={{ flexDirection: 'row' }} accessible accessibilityLabel={code.split('').join(' ')}>
      {code.split('').map((c, i) => (
        <Text
          key={i}
          allowFontScaling={false}
          style={{ flex: 1, textAlign: 'center', fontFamily: font.display, fontSize: 72, lineHeight: 76, color: color ?? p.text }}>
          {c}
        </Text>
      ))}
    </View>
  );
}

export function Section({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  return (
    <View style={{ gap: space.md }}>
      <View style={styles.sectionHead}>
        <T variant="heading">{title}</T>
        {action}
      </View>
      {children}
    </View>
  );
}

/** Nothing here yet, said plainly, with what fills it. */
export function Empty({ title, body }: { title: string; body?: string }) {
  const p = usePalette();
  return (
    <View style={[styles.empty, { borderColor: p.text }]}>
      <T variant="label">{title}</T>
      {body ? <T tone="secondary">{body}</T> : null}
    </View>
  );
}

/** A message that needs reading now, in solid colour. */
export function Banner({ tone = 'warn', children }: { tone?: 'warn' | 'danger' | 'plain'; children: ReactNode }) {
  const p = usePalette();
  const [bg, fg] = { warn: ['#FFC21A', '#121212'], danger: ['#C2182B', '#FFFFFF'], plain: [p.raised, p.text] }[tone];
  return (
    <View style={[styles.banner, { backgroundColor: bg }]} accessibilityLiveRegion="polite">
      <T color={fg} style={{ fontFamily: font.medium }}>
        {children}
      </T>
    </View>
  );
}

export function Row({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[{ flexDirection: 'row', alignItems: 'center', gap: space.sm }, style]}>{children}</View>;
}

const styles = StyleSheet.create({
  page: { paddingHorizontal: space.xl, paddingTop: space.md, gap: 36, width: '100%', maxWidth: 720, alignSelf: 'center' },
  section: { gap: 36 },
  header: { flexDirection: 'row', alignItems: 'flex-end', gap: space.md, paddingTop: space.sm },
  divider: { height: StyleSheet.hairlineWidth },
  row: { minHeight: 60, flexDirection: 'row', alignItems: 'center', gap: space.lg, paddingVertical: 14 },
  tag: { width: 72, borderRadius: radius.sm, paddingHorizontal: 6, paddingVertical: 4, alignItems: 'center' },
  button: {
    minHeight: 52,
    paddingHorizontal: space.xl,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: space.sm,
  },
  input: {
    minHeight: 52,
    borderWidth: 2,
    borderRadius: radius.md,
    paddingHorizontal: space.md,
    fontSize: 16,
    fontFamily: font.regular,
  },
  segment: { flex: 1, minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  segmentBar: { position: 'absolute', left: 0, bottom: -1, height: 3 },
  sectionHead: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: space.md },
  empty: { borderTopWidth: 2, paddingTop: 14, gap: 2 },
  banner: { padding: space.lg, borderRadius: radius.md },
});
