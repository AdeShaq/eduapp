import { router, type Href } from 'expo-router';

/**
 * Goes back when there is a screen to go back to, otherwise replaces the
 * current screen with `fallback`. A page opened directly (a deep link, a
 * refreshed browser tab, a notification tap) has no history, and a bare
 * router.back() there does nothing.
 */
export function goBack(fallback: Href) {
  if (router.canGoBack()) router.back();
  else router.replace(fallback);
}
