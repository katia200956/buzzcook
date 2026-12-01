import { Platform } from 'react-native';

// The hummingbird that public/index.html shows while the site loads. Once the app is ready it stays
// for a moment (so it is seen, not flashed), then fades out and is removed. Nothing to do on the phone
// app: there the native launch screen plays this part.
export function hideBoot() {
  if (Platform.OS !== 'web' || typeof document === 'undefined') return;
  const el = document.getElementById('boot');
  if (!el) return;
  const since = Date.now() - ((window as any).__bootAt ?? 0);
  setTimeout(() => {
    el.classList.add('out');
    setTimeout(() => el.remove(), 420);
  }, Math.max(0, 1300 - since));
}
