import { Capacitor } from '@capacitor/core';

// Keep all three links in one text field. Several share targets discard the
// rest of the message when a separate URL is also supplied.
export async function shareGameMessage(text: string, copyOnly = false) {
  try {
    if (!copyOnly && Capacitor.isNativePlatform() && Capacitor.isPluginAvailable('Share')) {
      const { Share } = await import('@capacitor/share');
      await Share.share({ title: 'EventBliss', text });
      return 'opened';
    }
    if (!copyOnly && navigator.share) {
      await navigator.share({ title: 'EventBliss', text });
      return 'opened';
    }
    await navigator.clipboard.writeText(text);
    return 'copied';
  } catch (error) {
    // Dismissing a share sheet must never copy the invitation behind the user's back.
    if (error instanceof Error && (error.name === 'AbortError' || /cancel/i.test(error.message))) return 'cancelled';
    return 'failed';
  }
}
