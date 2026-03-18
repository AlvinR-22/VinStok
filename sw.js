// ═══════════════════════════════════════════════════════════════
// VinStock — Service Worker v6.0
// KHUSUS CACHE UI SHELL — TIDAK sentuh data Firebase
// ═══════════════════════════════════════════════════════════════

const CACHE_NAME = 'vinstock-v6';
const SHELL_ASSETS = [
  './',
  './index.html',
  './manifest.json',
  'https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,300;0,400;0,500;0,600;1,300;1,400&family=Jost:wght@300;400;500;600&display=swap',
  'https://www.gstatic.com/firebasejs/10.14.1/firebase-app-compat.js',
  'https://www.gstatic.com/firebasejs/10.14.1/firebase-database-compat.js'
];

// ── Install: cache UI shell ─────────────────────────────────
self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(CACHE_NAME).then(cache =>
      Promise.allSettled(
        SHELL_ASSETS.map(url => cache.add(url).catch(() => {}))
      )
    ).then(() => self.skipWaiting())
  );
});

// ── Activate: hapus cache lama ──────────────────────────────
self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

// ── Fetch strategy ──────────────────────────────────────────
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);

  // ★ JANGAN SENTUH Firebase — biarkan SDK handle sendiri
  if (url.hostname.includes('firebaseio.com') ||
      url.hostname.includes('firebase') ||
      url.hostname.includes('googleapis.com')) {
    return; // network langsung, SW tidak ikut campur
  }

  // HTML → Network-first (agar update masuk)
  if (e.request.mode === 'navigate' || url.pathname.endsWith('.html')) {
    e.respondWith(
      fetch(e.request)
        .then(resp => {
          caches.open(CACHE_NAME).then(c => c.put(e.request, resp.clone()));
          return resp;
        })
        .catch(() => caches.match(e.request) || caches.match('./index.html'))
    );
    return;
  }

  // Firebase SDK JS → cache-first (jarang berubah)
  if (url.hostname === 'www.gstatic.com') {
    e.respondWith(
      caches.match(e.request).then(cached =>
        cached || fetch(e.request).then(resp => {
          caches.open(CACHE_NAME).then(c => c.put(e.request, resp.clone()));
          return resp;
        })
      )
    );
    return;
  }

  // Google Fonts → cache-first
  if (url.hostname.includes('fonts.google') || url.hostname.includes('fonts.gstatic')) {
    e.respondWith(
      caches.match(e.request).then(cached =>
        cached || fetch(e.request).then(resp => {
          caches.open(CACHE_NAME).then(c => c.put(e.request, resp.clone()));
          return resp;
        })
      ).catch(() => caches.match(e.request))
    );
    return;
  }

  // Lainnya → network-first
  e.respondWith(
    fetch(e.request)
      .then(resp => {
        if (resp.ok) caches.open(CACHE_NAME).then(c => c.put(e.request, resp.clone()));
        return resp;
      })
      .catch(() => caches.match(e.request))
  );
});

// ── Messages ────────────────────────────────────────────────
self.addEventListener('message', e => {
  if (e.data?.action === 'skipWaiting') self.skipWaiting();
});

// ── Background Sync → kirim pesan ke client ─────────────────
self.addEventListener('sync', e => {
  if (e.tag === 'vinstock-sync') {
    e.waitUntil(
      self.clients.matchAll().then(clients =>
        clients.forEach(c => c.postMessage({ type: 'BACKGROUND_SYNC' }))
      )
    );
  }
});
