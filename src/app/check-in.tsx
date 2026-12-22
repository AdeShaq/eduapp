import { CameraView, useCameraPermissions } from 'expo-camera';
import { useRef, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';

import { Form, useSubmit } from '@/components/forms';
import { Banner, Button, Screen, T } from '@/components/ui';
import { CodeInput } from '@/components/code-input';
import { SuccessMark } from '@/components/success';
import { haptic } from '@/lib/haptics';
import { goBack } from '@/lib/nav';
import { checkIn } from '@/lib/data';
import { errorMessage } from '@/lib/supabase';
import type { ClassSession } from '@/lib/types';
import { radius, space } from '@/theme';

const PREFIX = 'eduapp:checkin:';

export default function CheckIn() {
  const [code, setCode] = useState('');
  const [scanning, setScanning] = useState(false);
  const [done, setDone] = useState<ClassSession | null>(null);
  const [permission, requestPermission] = useCameraPermissions();
  const handled = useRef(false);

  const finish = (s: ClassSession) => {
    haptic.success();
    setDone(s);
  };

  const { busy, error, setError, submit } = useSubmit(async () => {
    finish(await checkIn(code));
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
        <View style={{ alignItems: 'center', gap: space.lg, paddingTop: 72, paddingBottom: space.xxl }}>
          <SuccessMark />
          <View style={{ alignItems: 'center', gap: 4 }}>
            <T variant="title">You’re checked in</T>
            <T tone="secondary">Your attendance has been recorded</T>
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
          <Button title="Scan QR code" icon="scan-outline" onPress={startScan} />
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
  aim: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  frame: { width: 220, height: 220, borderRadius: radius.xl, borderWidth: 4, borderColor: '#FFFFFF' },
});
