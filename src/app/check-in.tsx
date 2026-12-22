import { CameraView, useCameraPermissions } from 'expo-camera';
import { useRef, useState } from 'react';
import { Platform, View } from 'react-native';

import { Form, useSubmit } from '@/components/forms';
import { Banner, Button, Card, Field, Icon, Row, Screen, T } from '@/components/ui';
import { goBack } from '@/lib/nav';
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
        <Card style={{ borderRadius: radius.xl, padding: space.xl, gap: space.md }}>
          <Row>
            <Icon name="checkmark-circle" size={24} color={p.positive} />
            <T variant="heading">You’re checked in</T>
          </Row>
          <T tone="secondary">Your attendance has been recorded.</T>
        </Card>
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
          <View style={{ height: 320, borderRadius: radius.lg, overflow: 'hidden' }}>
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
          placeholder="H4KX9P"
          mono
          onSubmitEditing={submit}
        />
        <Button title="Check in" onPress={submit} loading={busy} disabled={code.trim().length !== 6} />
      </Form>
    </Screen>
  );
}
