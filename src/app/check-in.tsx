import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';

import { Form, useSubmit } from '@/components/forms';
import { Banner, Button, Screen, T } from '@/components/ui';
import { cleanCode, CodeInput } from '@/components/code-input';
import { ClassCard } from '@/components/class-card';
import { Scanner } from '@/components/scanner';
import { Sparks, Stamp } from '@/components/stamp';
import { toast } from '@/components/toast';
import { redeemCode, type CodeKind } from '@/lib/codes';
import { goBack } from '@/lib/nav';
import { getSession } from '@/lib/data';
import { time } from '@/lib/dates';
import { useNow } from '@/lib/useNow';
import type { ClassSession } from '@/lib/types';
import { cover, space } from '@/theme';

/** Scan or type a code: to check in to a class or, opened with `for=join`, to join a course. */
export default function CheckIn() {
  const params = useLocalSearchParams<{ for?: string; code?: string }>();
  const joining = params.for === 'join';
  // Filled in when the phone's own camera opened the QR code.
  const [code, setCode] = useState(() => cleanCode(params.code ?? ''));
  const now = useNow(10_000);
  const [done, setDone] = useState<ClassSession | null>(null);

  const use = async (value: string, kind: CodeKind) => {
    const r = await redeemCode(value, kind);
    if (r.kind === 'join') {
      toast(`You joined ${r.course.code}`);
      router.replace(`/course/${r.course.id}`);
      return;
    }
    // The check-in answer has no course on it; the card needs its name and colour.
    setDone(await getSession(r.session.id).catch(() => r.session));
  };

  const scanned = useRef<{ kind: CodeKind; code: string } | null>(null);
  const { busy, error, submit } = useSubmit(async () => {
    const scan = scanned.current;
    scanned.current = null;
    await use(scan?.code ?? code, scan?.kind ?? (joining ? 'join' : 'checkin'));
  });

  if (done) {
    return (
      <Screen edges={['bottom']}>
        <View style={{ gap: space.xxl }}>
          <ClassCard
            s={done}
            now={now}
            still
            stamp={<Stamp land delay={450} label="Present" detail={time(new Date().toISOString())} color={cover(done.course?.color).ink} />}
          />
          <View pointerEvents="none" style={styles.sparks}>
            <Sparks delay={540} reach={150} />
          </View>
          <View style={{ gap: 4 }}>
            <T variant="title">You’re checked in</T>
            <T tone="secondary">Your attendance is recorded</T>
          </View>
        </View>
        <Button title="Done" onPress={() => goBack('/')} />
      </Screen>
    );
  }

  return (
    <Screen edges={['bottom']}>
      <Stack.Screen options={{ title: joining ? 'Join a course' : 'Check in' }} />
      <Form>
        <T tone="secondary">
          {joining
            ? 'Scan your lecturer’s course QR code, or type the 6-character code.'
            : 'Scan the QR code on the lecturer’s screen, or type the 6-character code.'}
        </T>
        {error ? <Banner tone="danger">{error}</Banner> : null}
        {Platform.OS !== 'web' ? (
          <Scanner
            onScan={(scan) => {
              scanned.current = scan;
              setCode(scan.code);
              submit();
            }}
          />
        ) : null}
        <CodeInput label={joining ? 'Course code' : 'Check-in code'} value={code} onChange={setCode} onSubmit={submit} />
        <Button
          title={joining ? 'Join course' : 'Check in'}
          onPress={submit}
          loading={busy}
          disabled={code.length !== 6}
          kind={Platform.OS === 'web' || code.length === 6 ? 'primary' : 'secondary'}
        />
      </Form>
    </Screen>
  );
}

const styles = StyleSheet.create({
  // Centred on where the stamp lands.
  sparks: { position: 'absolute', right: 84, top: 222, width: 1, height: 1 },
});
