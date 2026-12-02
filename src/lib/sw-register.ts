/**
 * Registers the Gita Service Worker with HTTP cache bypass (`updateViaCache: 'none'`),
 * checks for updates on focus/resume/online/interval, and reloads immediately when a
 * newly deployed worker claims the client.
 */
export function setupServiceWorkerAutoUpdate(options?: { onSyncMessage?: () => void }): void {
  if ((location.protocol !== 'http:' && location.protocol !== 'https:') || !('serviceWorker' in navigator)) return;

  const hadController = Boolean(navigator.serviceWorker.controller);
  const triggerReload = () => {
    if (!hadController) return;
    try {
      const prev = Number(sessionStorage.getItem('gita_sw_reloaded_at') || '0');
      if (Date.now() - prev < 5000) return;
      sessionStorage.setItem('gita_sw_reloaded_at', String(Date.now()));
    } catch {}
    location.reload();
  };

  navigator.serviceWorker.addEventListener('controllerchange', triggerReload);

  if (options?.onSyncMessage) {
    navigator.serviceWorker.addEventListener('message', (e) => {
      if (e.data && e.data.type === 'GITA_OFFLINE_SYNC') options.onSyncMessage!();
    });
  }

  let regRef: ServiceWorkerRegistration | null = null;
  const checkForUpdate = () => {
    regRef?.update().catch(() => {});
  };

  navigator.serviceWorker
    .register('./sw.js', { scope: './', updateViaCache: 'none' })
    .then((reg) => {
      regRef = reg;
      checkForUpdate();
    })
    .catch(() => {});

  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) checkForUpdate();
  });
  window.addEventListener('pageshow', checkForUpdate);
  window.addEventListener('online', checkForUpdate);
  window.setInterval(() => {
    if (!document.hidden) checkForUpdate();
  }, 180000);
}
