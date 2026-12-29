import * as Haptics from 'expo-haptics';

export function triggerLightHaptic(): void {
  void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
}

export function triggerSuccessHaptic(): void {
  void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
}

export function triggerSelectionHaptic(): void {
  void Haptics.selectionAsync().catch(() => {});
}
