import { useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import Animated, { ZoomIn } from 'react-native-reanimated';

import { font, radius, usePalette } from '@/theme';

import { stock, useWell } from './material';
import { EASE } from './motion';

const LENGTH = 6;

/** Six boxes for a course or check-in code. One hidden input holds the text, so paste and autofill work. */
export function CodeInput({
  label,
  value,
  onChange,
  onSubmit,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  onSubmit: () => void;
}) {
  const p = usePalette();
  const well = useWell();
  const [focused, setFocused] = useState(false);
  return (
    <View>
      <View style={styles.row} accessible={false}>
        {Array.from({ length: LENGTH }, (_, i) => {
          const char = value[i];
          const active = focused && i === Math.min(value.length, LENGTH - 1);
          return (
            <View
              key={i}
              style={[styles.box, char ? [well, stock(p.text)] : well, { borderColor: active ? (char ? p.now : p.text) : 'transparent' }]}>
              {char ? (
                <Animated.View key={char} entering={ZoomIn.duration(180).easing(EASE)}>
                  <Text allowFontScaling={false} style={[styles.char, { color: p.bg }]}>
                    {char}
                  </Text>
                </Animated.View>
              ) : null}
            </View>
          );
        })}
      </View>
      <TextInput
        accessibilityLabel={label}
        value={value}
        onChangeText={(t) =>
          onChange(
            t
              .replace(/[^a-z0-9]/gi, '')
              .toUpperCase()
              .slice(0, LENGTH),
          )
        }
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        onSubmitEditing={onSubmit}
        autoCapitalize="characters"
        autoCorrect={false}
        autoComplete="off"
        caretHidden
        style={styles.input}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 6 },
  box: { flex: 1, height: 68, borderWidth: 2, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  char: { fontFamily: font.display, fontSize: 42, lineHeight: 46 },
  // Covers the boxes so a tap anywhere focuses it. Nearly clear rather than hidden, or Android ignores touches.
  input: { ...StyleSheet.absoluteFill, opacity: 0.02, fontSize: 16 },
});
