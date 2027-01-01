import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';

// Joue sw.js dans un faux environnement de worker : précache, nettoyage des anciens caches, hors ligne.
function boot({ online = true, stores = {} } = {}) {
  const listeners = {};
  const open = (name) => (stores[name] ??= new Map());
  const caches = {
    open: async (name) => {
      const m = open(name);
      return {
        addAll: async (urls) => urls.forEach((u) => m.set(u.url, `body:${u.url}`)),
        match: async (req) => m.get(typeof req === 'string' ? new URL(req, 'http://x/').href : req.url),
        put: async (req, res) => m.set(req.url, res),
        keys: async () => [...m.keys()],
      };
    },
    keys: async () => Object.keys(stores),
    delete: async (k) => delete stores[k],
  };
  const self = { addEventListener: (t, f) => (listeners[t] = f), skipWaiting: async () => {}, clients: { claim: async () => {} } };
  const fetch = async () => { if (!online) throw new Error('hors ligne'); return { ok: true, clone() { return this; } }; };
  const Request = class { constructor(u) { this.url = new URL(u, 'http://x/').href; } };
  vm.runInNewContext(readFileSync(new URL('../../../sw.js', import.meta.url), 'utf8'), { self, caches, fetch, Request, location: { origin: 'http://x' }, URL, Promise });
  const run = async (type, ev) => { let p; listeners[type]({ ...ev, waitUntil: (x) => (p = x), respondWith: (x) => (p = x) }); return p; };
  return { run, stores };
}

test('installation : précache complet ; activation : purge des anciens caches', async () => {
  const sw = boot({ stores: { 'hexrect-ancien': new Map(), autre: new Map() } });
  await sw.run('install', {});
  const name = Object.keys(sw.stores).find((k) => k.startsWith('hexrect-') && k !== 'hexrect-ancien');
  assert.ok(sw.stores[name].size >= 12);
  await sw.run('activate', {});
  assert.deepEqual(Object.keys(sw.stores).sort(), [name, 'autre'].sort());
});

test('hors ligne : le jeu et les règles sont servis depuis le cache', async () => {
  const sw = boot({ online: false });
  await sw.run('install', {});
  for (const u of ['http://x/index.html', 'http://x/dist/hexrect.js', 'http://x/regles.html']) {
    const res = await sw.run('fetch', { request: { method: 'GET', url: u } });
    assert.ok(String(res).startsWith('body:'), u);
  }
  assert.equal(await sw.run('fetch', { request: { method: 'POST', url: 'http://x/index.html' } }), undefined);
});
