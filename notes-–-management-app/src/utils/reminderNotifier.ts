export function supportsNotifications(): boolean {
  return typeof window !== 'undefined' && 'Notification' in window;
}

export function getNotificationPermission(): NotificationPermission | 'unsupported' {
  if (!supportsNotifications()) return 'unsupported';
  return Notification.permission;
}

export async function requestNotificationPermission(): Promise<NotificationPermission | 'unsupported'> {
  if (!supportsNotifications()) return 'unsupported';
  if (Notification.permission === 'granted') return 'granted';
  return await Notification.requestPermission();
}

export function sendReminderNotification(title: string, body: string): void {
  if (!supportsNotifications() || Notification.permission !== 'granted') return;
  try {
    new Notification(`Reminder: ${title || 'Untitled Note'}`, {
      body: body || 'Your note reminder is due now.',
    });
  } catch {
    // Ignore notification errors in restricted frames
  }
}
