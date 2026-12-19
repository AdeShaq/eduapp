import { CameraView, useCameraPermissions } from 'expo-camera';
import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { Platform, View } from 'react-native';

import { useSubmit } from '@/components/forms';
import { Banner, Button, Card, Field, Ionicons, Row, Screen, T } from '@/components/ui';
import { checkIn } from '@/lib/data';
import { errorMessage } from '@/lib/supabase';
import type { ClassSession } from '@/lib/types';
import { radius, space, usePalette } from '@/theme';

const PREFIX = 'eduapp:checkin:';

export default function CheckIn() {
  const p = usePalette();
  const [code, setCode] = useState('');
  const [scanning, setScanning] = useState(false);
  const [done, setDone] = useState<ClassSession | null>(null);
  const [permission, requestPermission] = useCameraPermissions();
  const handled = useRef(false);

  const { busy, error, setError, submit } = useSubmit(async () => {
    const s = await checkIn(code);
    setDone(s);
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
        <Card style={{ alignItems: 'center', gap: space.sm, paddingVertical: space.xl }}>
          <Ionicons name="checkmark-circle" size={48} color={p.accent} />
          <T variant="heading">You’re checked in</T>
          <T muted>Your attendance has been recorded.</T>
        </Card>
        <Button title="Done" onPress={() => router.back()} />
      </Screen>
    );
  }

  return (
    <Screen edges={['bottom']}>
      <T muted>Scan the QR code on the lecturer’s screen, or type the 6-character code.</T>
      {error ? <Banner tone="danger">{error}</Banner> : null}

      {scanning ? (
        <View style={{ height: 320, borderRadius: radius.md, overflow: 'hidden' }}>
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
                .then(setDone)
                .catch((e) => setError(errorMessage(e)));
            }}
          />
        </View>
      ) : Platform.OS !== 'web' ? (
        <Button title="Scan QR code" icon="scan-outline" kind="secondary" onPress={startScan} />
      ) : null}

      <Field
        label="Code"
        value={code}
        onChangeText={(t) => setCode(t.toUpperCase())}
        autoCapitalize="characters"
        autoCorrect={false}
        maxLength={6}
        placeholder="e.g. H4KX9P"
        onSubmitEditing={submit}
      />
      <Row>
        <Button title="Check in" onPress={submit} loading={busy} disabled={code.trim().length !== 6} style={{ flex: 1 }} />
      </Row>
    </Screen>
  );
}
