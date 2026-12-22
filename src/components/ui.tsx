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
import { font, radius, solid, space, usePalette } from '@/theme';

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
  title: { fontFamily: font.displayBold, fontSize: 30, lineHeight: 36, letterSpacing: -0.4 },
  heading: { fontFamily: font.display, fontSize: 20, lineHeight: 26 },
  body: { fontFamily: font.regular, fontSize: 15, lineHeight: 22 },
  label: { fontFamily: font.medium, fontSize: 14, lineHeight: 20 },
  small: { fontFamily: font.regular, fontSize: 13, lineHeight: 18 },
  meta: { fontFamily: font.regular, fontSize: 12, lineHeight: 16, fontVariant: ['tabular-nums'] },
  figure: { fontFamily: font.displayBold, fontSize: 56, lineHeight: 60, letterSpacing: -1.5, fontVariant: ['tabular-nums'] },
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
              tintColor={p.accent}
              colors={[p.accent]}
              progressBackgroundColor={p.surface}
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
      <View style={{ flex: 1, gap: 2 }}>
        <T variant="title">{title}</T>
        {sub ? <T tone="secondary">{sub}</T> : null}
      </View>
      {action}
    </View>
  );
}

export function Card({ children, style, onPress }: { children: ReactNode; style?: StyleProp<ViewStyle>; onPress?: () => void }) {
  const p = usePalette();
  const body = <View style={[styles.card, { backgroundColor: p.surface, borderColor: p.line }, style]}>{children}</View>;
  if (!onPress) return body;
  return <Press onPress={onPress}>{body}</Press>;
}

/** A grouped list: one surface, rows divided by hairlines. */
export function List({ children }: { children: ReactNode }) {
  const p = usePalette();
  const items = Children.toArray(children).filter(Boolean);
  return (
    <View style={[styles.list, { backgroundColor: p.surface, borderColor: p.line }]}>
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
  titleStyle,
}: {
  title: ReactNode;
  sub?: ReactNode;
  leading?: ReactNode;
  trailing?: ReactNode;
  onPress?: () => void;
  chevron?: boolean;
  titleStyle?: StyleProp<TextStyle>;
}) {
  const p = usePalette();
  const content = (
    <View style={styles.row}>
      {leading ? <View style={styles.rowLeading}>{leading}</View> : null}
      <View style={{ flex: 1, gap: 2 }}>
        {typeof title === 'string' ? (
          <T variant="label" numberOfLines={2} style={titleStyle}>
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

/** Small coloured square marking a course inside running text. */
export function CourseDot({ color, size = 10 }: { color?: string | null; size?: number }) {
  const p = usePalette();
  return <View style={{ width: size, height: size, borderRadius: 3, backgroundColor: color ?? p.muted }} />;
}

/** A course as a tile in its own colour, with its code split over two lines: CSC / 201. */
export function CourseTile({ code, color, size = 48, off }: { code?: string; color?: string | null; size?: number; off?: boolean }) {
  const p = usePalette();
  const [, top = '', bottom = ''] = /^\s*(\D{0,4})\D*(\d{0,4})/.exec(code ?? '') ?? [];
  const ink = off ? p.muted : '#FFFFFF';
  return (
    <View
      accessible
      accessibilityLabel={code}
      style={{
        width: size,
        height: size,
        borderRadius: size * 0.28,
        backgroundColor: off ? p.raised : solid(color),
        alignItems: 'center',
        justifyContent: 'center',
      }}>
      <Text
        allowFontScaling={false}
        style={{ fontFamily: font.semibold, fontSize: size * 0.22, lineHeight: size * 0.28, color: ink, opacity: 0.85 }}>
        {top.trim()}
      </Text>
      {bottom ? (
        <Text allowFontScaling={false} style={{ fontFamily: font.displayBold, fontSize: size * 0.35, lineHeight: size * 0.4, color: ink }}>
          {bottom}
        </Text>
      ) : null}
    </View>
  );
}

/**
 * A large block in a course's own colour, with the course prefix set huge
 * behind the content. The one loud thing on a screen.
 */
export function Hero({
  color,
  ghost,
  off,
  style,
  children,
}: {
  color?: string | null;
  ghost?: string;
  off?: boolean;
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
}) {
  const p = usePalette();
  return (
    <View style={[styles.hero, { backgroundColor: off ? p.raised : solid(color) }, style]}>
      {ghost ? (
        <Text
          accessible={false}
          importantForAccessibility="no"
          allowFontScaling={false}
          numberOfLines={1}
          style={[styles.ghost, { color: off ? p.text : '#FFFFFF', opacity: off ? 0.04 : 0.11 }]}>
          {ghost.replace(/[^A-Za-z].*$/, '')}
        </Text>
      ) : null}
      {children}
    </View>
  );
}

/** An icon in a soft round of its own colour. */
export function IconChip({ name, tone = 'accent' }: { name: IconName; tone?: 'accent' | 'now' | 'good' | 'quiet' }) {
  const p = usePalette();
  const [bg, fg] = {
    accent: [p.accentSoft, p.accent],
    now: [p.nowSoft, p.nowInk],
    good: [p.positiveSoft, p.positive],
    quiet: [p.raised, p.muted],
  }[tone];
  return (
    <View style={[styles.chip, { backgroundColor: bg }]}>
      <Icon name={name} size={20} color={fg} />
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
  const bg = { primary: p.primary, secondary: p.raised, danger: p.dangerSoft, ghost: 'transparent', inverse: '#FFFFFF' }[kind];
  const fg = { primary: p.onPrimary, secondary: p.text, danger: p.danger, ghost: p.accent, inverse: '#14162B' }[kind];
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
          <Text style={[text.label, { color: fg, fontSize: 15, fontFamily: font.semibold }]}>{title}</Text>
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
        selectionColor={p.accent}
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
          { backgroundColor: p.surface, borderColor: error ? p.danger : focused ? p.accent : p.line, color: p.text },
          mono && { fontFamily: font.mono, letterSpacing: 1 },
          input.multiline && { minHeight: 96, textAlignVertical: 'top', paddingTop: space.md },
          input.style,
        ]}
      />
      {error ? (
        <T variant="small" color={p.danger}>
          {error}
        </T>
      ) : hint ? (
        <T variant="small" tone="muted">
          {hint}
        </T>
      ) : null}
    </View>
  );
}

/** A row of mutually exclusive options. */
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
  const each = width ? (width - 6) / options.length : 0;
  const index = Math.max(
    0,
    options.findIndex((o) => o.value === value),
  );
  const x = useSharedValue(index);
  useEffect(() => {
    x.set(withSpring(index, SPRING));
  }, [index, x]);
  const thumb = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() * each }] }));
  return (
    <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} style={[styles.segmented, { backgroundColor: p.raised }]}>
      {each ? <Animated.View style={[styles.thumb, { width: each, backgroundColor: p.surface }, thumb]} /> : null}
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
            <Text numberOfLines={1} style={[text.small, { color: on ? p.accent : p.text2, fontFamily: on ? font.semibold : font.medium }]}>
              {o.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Badge({ label, tone = 'neutral' }: { label: string; tone?: 'neutral' | 'danger' | 'warn' | 'accent' }) {
  const p = usePalette();
  const [bg, fg] = {
    neutral: [p.raised, p.text2],
    danger: [p.dangerSoft, p.danger],
    warn: [p.warnSoft, p.warn],
    accent: [p.accentSoft, p.accent],
  }[tone];
  return (
    <View style={[styles.badge, { backgroundColor: bg }]}>
      <Text style={[text.meta, { color: fg, fontFamily: font.semibold }]}>{label}</Text>
    </View>
  );
}

/** Each character of a code in its own key, for codes read aloud in class. */
export function Keycaps({ code, size = 'md' }: { code: string; size?: 'md' | 'lg' }) {
  const p = usePalette();
  const lg = size === 'lg';
  return (
    <View
      style={{ flexDirection: 'row', justifyContent: lg ? 'center' : 'flex-start', gap: lg ? 8 : 6 }}
      accessibilityLabel={code.split('').join(' ')}>
      {code.split('').map((c, i) => (
        <View
          key={i}
          style={{
            // Large keys share the row so six of them fit the narrowest phone.
            ...(lg ? { flex: 1, maxWidth: 44 } : { width: 32 }),
            height: lg ? 52 : 40,
            borderRadius: radius.sm,
            borderWidth: StyleSheet.hairlineWidth,
            borderColor: p.line,
            backgroundColor: p.raised,
            borderBottomWidth: 2,
            alignItems: 'center',
            justifyContent: 'center',
          }}>
          <Text style={{ fontFamily: font.monoMedium, fontSize: lg ? 26 : 18, color: p.text }}>{c}</Text>
        </View>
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

export function Empty({ icon, title, body }: { icon: IconName; title: string; body?: string }) {
  const p = usePalette();
  return (
    <View style={[styles.empty, { backgroundColor: p.surface, borderColor: p.line }]}>
      <IconChip name={icon} />
      <View style={{ flex: 1, gap: 2 }}>
        <T variant="label">{title}</T>
        {body ? (
          <T variant="small" tone="secondary">
            {body}
          </T>
        ) : null}
      </View>
    </View>
  );
}

export function Banner({ tone = 'warn', children }: { tone?: 'warn' | 'danger' | 'accent'; children: ReactNode }) {
  const p = usePalette();
  const [bg, fg, icon] = {
    warn: [p.warnSoft, p.warn, 'time-outline'],
    danger: [p.dangerSoft, p.danger, 'alert-circle-outline'],
    accent: [p.accentSoft, p.accent, 'checkmark-circle-outline'],
  }[tone] as [string, string, IconName];
  return (
    <View style={[styles.banner, { backgroundColor: bg }]}>
      <Icon name={icon} color={fg} />
      <T variant="small" color={fg} style={{ flex: 1, fontFamily: font.medium }}>
        {children}
      </T>
    </View>
  );
}

export function Row({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[{ flexDirection: 'row', alignItems: 'center', gap: space.sm }, style]}>{children}</View>;
}

const styles = StyleSheet.create({
  page: { paddingHorizontal: space.xl, paddingTop: space.lg, gap: space.xxxl, width: '100%', maxWidth: 720, alignSelf: 'center' },
  section: { gap: space.xxxl },
  hero: { borderRadius: radius.xl, padding: space.xl, gap: space.md, overflow: 'hidden' },
  ghost: { position: 'absolute', right: -10, top: -34, fontFamily: font.displayBold, fontSize: 132, lineHeight: 160, letterSpacing: -6 },
  chip: { width: 40, height: 40, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  thumb: { position: 'absolute', top: 3, bottom: 3, left: 3, borderRadius: radius.md - 3 },
  header: { flexDirection: 'row', alignItems: 'flex-end', gap: space.md, paddingTop: space.sm },
  card: { borderRadius: radius.lg, borderWidth: StyleSheet.hairlineWidth, padding: space.lg, gap: space.sm },
  list: { borderRadius: radius.lg, borderWidth: StyleSheet.hairlineWidth, overflow: 'hidden' },
  divider: { height: StyleSheet.hairlineWidth, marginLeft: space.lg },
  row: { minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md, paddingHorizontal: space.lg },
  rowLeading: { minWidth: 24, alignItems: 'center' },
  button: {
    minHeight: 48,
    paddingHorizontal: space.lg,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: space.sm,
  },
  input: {
    minHeight: 48,
    borderWidth: 1,
    borderRadius: radius.md,
    paddingHorizontal: space.md,
    fontSize: 15,
    fontFamily: font.regular,
  },
  segmented: { flexDirection: 'row', borderRadius: radius.md, padding: 3 },
  segment: {
    flex: 1,
    minHeight: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badge: { borderRadius: 8, paddingHorizontal: 8, paddingVertical: 3, alignSelf: 'flex-start' },
  sectionHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 24 },
  empty: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    padding: space.lg,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
  },
  banner: { flexDirection: 'row', gap: space.sm, alignItems: 'flex-start', padding: space.md, borderRadius: radius.md },
});
