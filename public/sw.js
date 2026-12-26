// Keeps the app's own files so it opens without internet. Live data (/api) is never cached.
const CACHE = "classroom-v9";
const SHELL = ["/", "/logo.svg", "/manifest.webmanifest", "/icons/icon-192.png", "/icons/icon-512.png"];

// read the page (and its stylesheets) to find the files it needs, save them, drop old ones
async function cacheShell(page) {
  const cache = await caches.open(CACHE);
  const html = await page.clone().text();
  const assets = new Set(html.match(/\/_next\/static\/[^"'\\\s)]+\.(?:js|css|woff2)/g));
  for (const css of [...assets].filter(a => a.endsWith(".css"))) {
    const text = await (await fetch(css)).text();
    for (const font of text.match(/\/_next\/static\/media\/[^"')]+\.woff2/g) || []) assets.add(font);
  }
  await Promise.all([...assets, ...SHELL.slice(1)].map(async url => (await cache.match(url)) || cache.add(url)));
  await cache.put("/", page);
  const keep = new Set([...assets, ...SHELL].map(u => new URL(u, location.origin).href));
  for (const req of await cache.keys()) if (!keep.has(req.url)) await cache.delete(req);
}

self.addEventListener("install", e => {
  e.waitUntil(fetch("/", { cache: "reload" }).then(cacheShell).then(() => self.skipWaiting()));
});

self.addEventListener("activate", e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener("fetch", e => {
  const { request } = e;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== location.origin || url.pathname.startsWith("/api/")) return;

  if (request.mode === "navigate") {
    // newest page when online, saved page when not
    e.respondWith(fetch(request).then(res => {
      if (res.ok && url.pathname === "/") e.waitUntil(cacheShell(res.clone()).catch(() => {}));
      return res;
    }).catch(() => caches.match("/")));
    return;
  }
  if (url.pathname.startsWith("/_next/static/")) {
    e.respondWith(caches.match(request).then(hit => hit || fetch(request)));
    return;
  }
  e.respondWith(fetch(request).catch(() => caches.match(request)));
});
