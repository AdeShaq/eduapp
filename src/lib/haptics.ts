import { Platform, TurboModuleRegistry } from 'react-native';

type Presets = typeof import('react-native-pulsar').Presets;

// Pulsar throws as soon as it is imported where its native half is missing: in a
// browser, or in a build made before it was added. Those simply don't vibrate.
let presets: Presets | null = null;
if (Platform.OS !== 'web' && TurboModuleRegistry.get('RNPulsar')) {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  presets = (require('react-native-pulsar') as { Presets: Presets }).Presets;
}

const play = (pick: (p: Presets) => () => void) => () => {
  if (presets) pick(presets)();
};

/** Each kind of thing in the app has its own feel, so the hand learns them apart. */
export const haptic = {
  /** A button going down. */
  tap: play((p) => p.System.impactLight),
  /** Moving between choices: tabs, days, slider stops. */
  select: play((p) => p.System.selection),
  /** A card leaving the deck. */
  flick: play((p) => p.flick),
  /** A card or sheet coming to rest. */
  settle: play((p) => p.System.impactSoft),
  /** A rubber stamp landing. */
  stamp: play((p) => p.stamp),
  success: play((p) => p.System.notificationSuccess),
  error: play((p) => p.System.notificationError),
};
