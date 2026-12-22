import Ionicons from '@expo/vector-icons/Ionicons';
import { Children, Fragment, type ComponentProps, type ReactNode } from 'react';
import {
  ActivityIndicator,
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
import { SafeAreaView } from 'react-native-safe-area-context';

import { font, radius, space, usePalette } from '@/theme';

export type IconName = ComponentProps<typeof Ionicons>['name'];
export { Ionicons };

/** One icon size and the text-role colours. */
export function Icon({ name, color, size = 18 }: { name: IconName; color?: string; size?: 16 | 18 | 20 | 24 }) {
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
  title: { fontFamily: font.medium, fontSize: 26, lineHeight: 32 },
  heading: { fontFamily: font.medium, fontSize: 17, lineHeight: 24 },
  body: { fontFamily: font.regular, fontSize: 15, lineHeight: 22 },
  label: { fontFamily: font.medium, fontSize: 14, lineHeight: 20 },
  small: { fontFamily: font.regular, fontSize: 13, lineHeight: 18 },
  meta: { fontFamily: font.mono, fontSize: 12, lineHeight: 16, fontVariant: ['tabular-nums'] },
  figure: { fontFamily: font.monoMedium, fontSize: 36, lineHeight: 40, fontVariant: ['tabular-nums'] },
});

/** Scrollable page with safe-area padding and optional pull-to-refresh. */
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
        refreshControl={onRefresh ? <RefreshControl refreshing={!!refreshing} onRefresh={onRefresh} /> : undefined}>
        <View style={styles.page}>{children}</View>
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
  return (
    <Pressable onPress={onPress} style={({ pressed }) => pressed && { opacity: 0.7 }}>
      {body}
    </Pressable>
  );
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
    <Pressable onPress={onPress} style={({ pressed }) => pressed && { backgroundColor: p.raised }}>
      {content}
    </Pressable>
  );
}

/** Small coloured square marking a course. */
export function CourseDot({ color, size = 10 }: { color?: string | null; size?: number }) {
  const p = usePalette();
  return <View style={{ width: size, height: size, borderRadius: 3, backgroundColor: color ?? p.muted }} />;
}

export function Button({
  title,
  onPress,
  kind = 'primary',
  icon,
  loading,
  disabled,
  style,
}: {
  title: string;
  onPress: () => void;
  kind?: 'primary' | 'secondary' | 'danger' | 'ghost';
  icon?: IconName;
  loading?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const p = usePalette();
  const bg = { primary: p.primary, secondary: p.surface, danger: p.dangerSoft, ghost: 'transparent' }[kind];
  const fg = { primary: p.onPrimary, secondary: p.text, danger: p.danger, ghost: p.accent }[kind];
  const off = disabled || loading;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      disabled={off}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: bg, opacity: off ? 0.45 : 1, transform: [{ scale: pressed ? 0.98 : 1 }] },
        kind === 'secondary' && { borderWidth: StyleSheet.hairlineWidth, borderColor: p.line },
        kind === 'ghost' && { minHeight: 36, paddingHorizontal: space.sm },
        style,
      ]}>
      {loading ? (
        <ActivityIndicator color={fg} />
      ) : (
        <>
          {icon ? <Ionicons name={icon} size={18} color={fg} /> : null}
          <Text style={[text.label, { color: fg }]}>{title}</Text>
        </>
      )}
    </Pressable>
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
  return (
    <View style={{ gap: 6 }}>
      <Label>{label}</Label>
      <TextInput
        placeholderTextColor={p.muted}
        {...input}
        style={[
          styles.input,
          { backgroundColor: p.surface, borderColor: error ? p.danger : p.line, color: p.text },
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
  return (
    <View style={[styles.segmented, { backgroundColor: p.raised }]}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable
            key={String(o.value)}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
            onPress={() => onChange(o.value)}
            style={[styles.segment, on && { backgroundColor: p.surface, borderColor: p.line }]}>
            <Text style={[text.small, { color: on ? p.text : p.text2, fontFamily: on ? font.medium : font.regular }]}>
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
      <Text style={[text.meta, { color: fg, fontFamily: font.monoMedium }]}>{label}</Text>
    </View>
  );
}

/** Each character of a code in its own key, for codes read aloud in class. */
export function Keycaps({ code, size = 'md' }: { code: string; size?: 'md' | 'lg' }) {
  const p = usePalette();
  const lg = size === 'lg';
  return (
    <View style={{ flexDirection: 'row', justifyContent: lg ? 'center' : 'flex-start', gap: lg ? 8 : 6 }} accessibilityLabel={code.split('').join(' ')}>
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
      <Icon name={icon} size={20} />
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
      <T variant="small" color={fg} style={{ flex: 1 }}>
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
  header: { flexDirection: 'row', alignItems: 'flex-end', gap: space.md, paddingTop: space.sm },
  card: { borderRadius: radius.lg, borderWidth: StyleSheet.hairlineWidth, padding: space.lg, gap: space.sm },
  list: { borderRadius: radius.lg, borderWidth: StyleSheet.hairlineWidth, overflow: 'hidden' },
  divider: { height: StyleSheet.hairlineWidth, marginLeft: space.lg },
  row: { minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md, paddingHorizontal: space.lg },
  rowLeading: { width: 20, alignItems: 'center' },
  button: {
    minHeight: 44,
    paddingHorizontal: space.lg,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: space.sm,
  },
  input: {
    minHeight: 44,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: radius.md,
    paddingHorizontal: space.md,
    fontSize: 15,
    fontFamily: font.regular,
  },
  segmented: { flexDirection: 'row', borderRadius: radius.md, padding: 3, gap: 2 },
  segment: {
    flex: 1,
    minHeight: 34,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 7,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'transparent',
  },
  badge: { borderRadius: 4, paddingHorizontal: 6, paddingVertical: 2, alignSelf: 'flex-start' },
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
