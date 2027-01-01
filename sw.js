// Marche sans internet : l'appli est gardée sur le téléphone, mise à jour en arrière-plan
const CACHE = 'payecheck-v15';
const FILES = ['./', 'index.html', 'style.css?v=15', 'lot2.js?v=15', 'lot3.js?v=15', 'lot4.js?v=15', 'lot5.js?v=15', 'lot6.js?v=15', 'lot7.js?v=15', 'lot8.js?v=15', 'lot9.js?v=15', 'lot10.js?v=15', 'lot11.js?v=15', 'lot12.js?v=15', 'lot13.js?v=15', 'lot14.js?v=15', 'droits.js?v=15', 'app.js?v=15', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES))); self.skipWaiting(); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k))))); self.clients.claim(); });
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  // Page : d'abord internet (dernière version), sinon la copie gardée
  if (e.request.mode === 'navigate') {
    e.respondWith(fetch(e.request).then(r => { const cp = r.clone(); caches.open(CACHE).then(c => c.put('./', cp)); return r; }).catch(() => caches.match('./')));
    return;
  }
  e.respondWith(caches.match(e.request).then(hit => {
    const net = fetch(e.request).then(r => { if (r && r.ok && (r.type === 'basic' || r.type === 'cors')) { const cp = r.clone(); caches.open(CACHE).then(c => c.put(e.request, cp)); } return r; }).catch(() => hit);
    return hit || net;
  }));
});
