import { initApp } from './app';
import { registerSW } from 'virtual:pwa-register';

initApp();

registerSW({
  onNeedRefresh() {
    if (confirm('New version available. Reload to update?')) {
      window.location.reload();
    }
  },
  onOfflineReady() {
    console.info('Forex Scanner ready for offline use.');
  },
});
