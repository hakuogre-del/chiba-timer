/* HYROX サーキットタイマー — オフライン用
   CACHE の値はデプロイのたびに index.html の中身から自動生成される。
   手でバージョンを上げる必要はない。                                    */
const CACHE  = 'circuit-katsudoki-30-45-20261219-v1';
const ASSETS = ['index.html', 'manifest.json', 'icon-192.png', 'icon-512.png'];

/* 保存に1つでも失敗したら install を失敗させる。
   そうすれば古いSWと古いキャッシュがそのまま残り、オフライン起動は壊れない。 */
self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const c = await caches.open(CACHE);
    for (const a of ASSETS) {
      const res = await fetch(a, { cache: 'reload' });
      if (!res || !res.ok) throw new Error('取得失敗: ' + a);
      await c.put(a, res);
    }
    await self.skipWaiting();   // 全部そろったときだけ有効化に進む
  })());
});

/* 新しいキャッシュに本体が入っていることを確かめてから、古いものを消す */
self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    const c  = await caches.open(CACHE);
    const ok = await c.match('index.html');
    if (ok) {
      const keys = await caches.keys();
      await Promise.all(keys.filter(k => k.startsWith('circuit-katsudoki-30-45-') && k !== CACHE).map(k => caches.delete(k)));
    }
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  let url; try { url = new URL(req.url); } catch (err) { return; }
  if (url.origin !== self.location.origin) return;   // 外部（フォント等）は素通し

  // ページを開く操作は index.html を返す。
  const navi = req.mode === 'navigate' || url.pathname.endsWith('/');
  const key  = navi ? 'index.html' : req;

  // ページ本体（index.html）はネットを先に見る。新しい版を出したらすぐ届くように（10/14）。
  // 変わっていなければサーバーは「変更なし」だけ返すので速い。つながらない・遅いとき（6秒）は保存してある版を出す。
  if (navi) {
    e.respondWith((async () => {
      try {
        const ctl = new AbortController();
        const t = setTimeout(() => ctl.abort(), 6000);
        const res = await fetch(req, { cache: 'no-cache', signal: ctl.signal });
        clearTimeout(t);
        if (res && res.ok && res.type === 'basic') {
          const copy = res.clone();
          caches.open(CACHE).then(c => c.put(key, copy)).catch(() => {});
          return res;
        }
        throw new Error('bad response');
      } catch (err) {
        const hit = (await caches.match(key, { ignoreSearch: true })) || (await caches.match('index.html'));
        if (hit) return hit;
        return new Response(
          '<meta charset="utf-8"><body style="font:16px sans-serif;padding:2em">' +
          'オフラインです。一度Wi-Fiにつないでから開き直してください。</body>',
          { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } }
        );
      }
    })());
    return;
  }

  e.respondWith((async () => {
    const hit = await caches.match(key, { ignoreSearch: true });
    if (hit) {
      // 裏で取り直して次回に備える（失敗しても表示中のものには影響しない）
      fetch(req).then(res => {
        if (res && res.ok && res.type === 'basic') {
          const copy = res.clone();
          caches.open(CACHE).then(c => c.put(key, copy)).catch(() => {});
        }
      }).catch(() => {});
      return hit;
    }
    try {
      const res = await fetch(req);
      if (res && res.ok && res.type === 'basic') {
        const copy = res.clone();
        caches.open(CACHE).then(c => c.put(key, copy)).catch(() => {});
      }
      return res;
    } catch (err) {
      // ここで undefined を返すと真っ白になるので、必ず何かを返す
      const fb = (await caches.match('index.html')) || (await caches.match('./'));
      if (fb) return fb;
      return new Response(
        '<meta charset="utf-8"><body style="font:16px sans-serif;padding:2em">' +
        'オフラインです。一度Wi-Fiにつないでから開き直してください。</body>',
        { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } }
      );
    }
  })());
});
