import { Platform, Share } from 'react-native';

import { toast } from '@/components/toast';

/** Opens the share sheet. Most computers have none, so there the text is copied instead. */
export async function shareText(message: string) {
  try {
    if (Platform.OS === 'web' && !navigator.share) {
      await navigator.clipboard.writeText(message);
      toast('Copied. Paste it where you need it');
    } else {
      await Share.share({ message });
    }
  } catch (e) {
    // Closing the browser's share sheet counts as an error there.
    if (!(e instanceof Error && e.name === 'AbortError')) toast('Could not share that', 'bad');
  }
}
