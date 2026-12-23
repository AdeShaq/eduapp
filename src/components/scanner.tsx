import { CameraView, useCameraPermissions } from 'expo-camera';
import { useRef, useState } from 'react';
import { Linking, StyleSheet, View } from 'react-native';

import { parseScan, type CodeKind } from '@/lib/codes';
import { radius, space } from '@/theme';

import { Banner, Button } from './ui';

/** A button that opens the camera and hands back the first EduAPP code it sees. */
export function Scanner({ onScan }: { onScan: (scan: { kind: CodeKind; code: string }) => void }) {
  const [permission, requestPermission] = useCameraPermissions();
  const [scanning, setScanning] = useState(false);
  const [problem, setProblem] = useState<'denied' | 'camera' | 'other-code' | null>(null);
  const handled = useRef(false);

  async function start() {
    setProblem(null);
    if (!permission?.granted && !(await requestPermission()).granted) {
      setProblem('denied');
      return;
    }
    handled.current = false;
    setScanning(true);
  }

  return (
    <View style={{ gap: space.lg }}>
      {problem === 'denied' ? (
        <Banner tone="danger">EduAPP can’t use the camera. Allow it in your phone’s settings, or type the code</Banner>
      ) : problem === 'camera' ? (
        <Banner tone="danger">The camera didn’t start. Try again, or type the code</Banner>
      ) : problem === 'other-code' ? (
        <Banner>That QR code isn’t from EduAPP. Point the camera at the one on your lecturer’s screen</Banner>
      ) : null}
      {scanning ? (
        <View style={styles.camera}>
          <CameraView
            style={{ flex: 1 }}
            facing="back"
            barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
            onMountError={() => {
              setScanning(false);
              setProblem('camera');
            }}
            onBarcodeScanned={({ data }) => {
              if (handled.current) return;
              const scan = parseScan(data);
              if (!scan) {
                setProblem('other-code');
                return;
              }
              handled.current = true;
              setScanning(false);
              setProblem(null);
              onScan(scan);
            }}
          />
          <View pointerEvents="none" style={styles.aim}>
            <View style={styles.frame} />
          </View>
        </View>
      ) : problem === 'denied' && permission?.canAskAgain === false ? (
        <Button title="Open settings" onPress={() => Linking.openSettings()} />
      ) : (
        <Button title="Scan QR code" icon="qr-code-outline" onPress={start} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  camera: { height: 340, borderRadius: radius.xl, overflow: 'hidden' },
  aim: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  frame: { width: 220, height: 220, borderRadius: radius.xl, borderWidth: 4, borderColor: '#FFFFFF' },
});
