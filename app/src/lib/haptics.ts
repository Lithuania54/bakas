// Small, quiet feedback for choices. Web has no haptics, so these are no-ops there.
import * as Haptics from 'expo-haptics';

const on = process.env.EXPO_OS !== 'web';
/** a choice changed: fuel, card, star, vote, stepper */
export const tick = () => { if (on) Haptics.selectionAsync().catch(() => {}); };
/** something was saved: alert set, comment posted */
export const done = () => { if (on) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {}); };
