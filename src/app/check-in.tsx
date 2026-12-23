import { CameraView, useCameraPermissions } from 'expo-camera';
import { useRef, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';

import { Form, useSubmit } from '@/components/forms';
import { Banner, Button, Screen, T } from '@/components/ui';
import { CodeInput } from '@/components/code-input';
import { ClassCard } from '@/components/class-card';
import { Sparks, Stamp } from '@/components/stamp';
import { haptic } from '@/lib/haptics';
import { goBack } from '@/lib/nav';
import { checkIn, getSession } from '@/lib/data';
import { time } from '@/lib/dates';
import { useNow } from '@/lib/useNow';
import { errorMessage } from '@/lib/supabase';
import type { ClassSession } from '@/lib/types';
import { cover, radius, space } from '@/theme';

const PREFIX = 'eduapp:checkin:';

export default function CheckIn() {
  const [code, setCode] = useState('');
  const [scanning, setScanning] = useState(false);
  const now = useNow(10_000);
  const [done, setDone] = useState<ClassSession | null>(null);
  const [permission, requestPermission] = useCameraPermissions();
  const handled = useRef(false);

  const finish = async (s: ClassSession) => {
    // The check-in answer has no course on it; the card needs its name and colour.
    setDone(await getSession(s.id).catch(() => s));
    // Lands with the stamp.
    setTimeout(haptic.success, 520);
  };

  const { busy, error, setError, submit } = useSubmit(async () => {
    await finish(await checkIn(code));
  });

  async function startScan() {
    if (!permission?.granted) {
      const res = await requestPermission();
      if (!res.granted) return;
    }
    handled.current = false;
    setScanning(true);
  }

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
      <Form>
        <T tone="secondary">Scan the QR code on the lecturer’s screen, or type the 6-character code.</T>
        {error ? <Banner tone="danger">{error}</Banner> : null}

        {scanning ? (
          <View style={{ height: 340, borderRadius: radius.xl, overflow: 'hidden' }}>
            <CameraView
              style={{ flex: 1 }}
              facing="back"
              barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
              onBarcodeScanned={({ data }) => {
                if (handled.current || !data.startsWith(PREFIX)) return;
                handled.current = true;
                setScanning(false);
                const scanned = data.slice(PREFIX.length);
                setCode(scanned);
                checkIn(scanned)
                  .then(finish)
                  .catch((e) => setError(errorMessage(e)));
              }}
            />
            <View pointerEvents="none" style={styles.aim}>
              <View style={styles.frame} />
            </View>
          </View>
        ) : Platform.OS !== 'web' ? (
          <Button title="Scan QR code" onPress={startScan} />
        ) : null}

        <CodeInput label="Check-in code" value={code} onChange={setCode} onSubmit={submit} />
        <Button
          title="Check in"
          onPress={submit}
          loading={busy}
          disabled={code.length !== 6}
          kind={Platform.OS === 'web' || scanning ? 'primary' : 'secondary'}
        />
      </Form>
    </Screen>
  );
}

const styles = StyleSheet.create({
  // Centred on where the stamp lands.
  sparks: { position: 'absolute', right: 84, top: 212, width: 1, height: 1 },
  aim: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  frame: { width: 220, height: 220, borderRadius: radius.xl, borderWidth: 4, borderColor: '#FFFFFF' },
});
