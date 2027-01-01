import { startApp } from './ui/game.js';

startApp(document.querySelector('#app'));

// Hors ligne : le service worker garde l'application en cache (uniquement en http, https ou localhost).
if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
