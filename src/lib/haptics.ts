import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

type Kind = 'press' | 'select' | 'longPress' | 'error';

const { AndroidHaptics, ImpactFeedbackStyle, NotificationFeedbackType } = Haptics;

// On Android these go through the view's own haptic feedback, so they follow
// the system touch-vibration setting.
const ANDROID: Record<Kind, Haptics.AndroidHaptics> = {
  press: AndroidHaptics.Context_Click,
  select: AndroidHaptics.Clock_Tick,
  longPress: AndroidHaptics.Long_Press,
  error: AndroidHaptics.Reject,
};

const OTHER: Record<Kind, () => Promise<void>> = {
  press: () => Haptics.impactAsync(ImpactFeedbackStyle.Light),
  select: () => Haptics.selectionAsync(),
  longPress: () => Haptics.impactAsync(ImpactFeedbackStyle.Medium),
  error: () => Haptics.notificationAsync(NotificationFeedbackType.Error),
};

/** Fire-and-forget touch feedback. Never throws where haptics are missing. */
export function haptic(kind: Kind) {
  const run =
    Platform.OS === 'android' ? Haptics.performAndroidHapticsAsync(ANDROID[kind]) : OTHER[kind]();
  run.catch(() => undefined);
}
