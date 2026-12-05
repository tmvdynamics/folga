/* Folga — faz o app abrir sem internet.
   Os SEUS DADOS não ficam aqui: ficam no aparelho (localStorage) e nunca são apagados por este arquivo.
   Com internet, o app sempre busca a versão mais nova do site; sem internet, usa a última guardada. */
const CACHE = 'folga-v4';
const ARQUIVOS = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ARQUIVOS.map(u => new Request(u, { cache:'reload' })))));
  self.skipWaiting();
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

// rede primeiro (pega atualização), com limite de 4 s; se falhar, usa a cópia guardada
function redePrimeiro(req){
  // no-cache: sempre confere com o servidor (evita esperar até 10 min pela atualização)
  const rede = fetch(req.mode === 'navigate' ? req.url : req, { cache:'no-cache' }).then(r => {
    if (r.ok){ const cp = r.clone(); caches.open(CACHE).then(c => c.put(req, cp)); }
    return r;
  });
  const limite = new Promise((_, nao) => setTimeout(() => nao(new Error('lento')), 4000));
  return Promise.race([rede, limite]).catch(() =>
    caches.match(req, { ignoreSearch:true }).then(r => r || caches.match('./index.html')).then(r => r || rede));
}
// fonte do Google: guarda a primeira vez e reaproveita
function cachePrimeiro(req){
  return caches.match(req).then(r => r || fetch(req).then(res => {
    const cp = res.clone(); caches.open(CACHE).then(c => c.put(req, cp)); return res;
  }));
}
self.addEventListener('fetch', e => {
  const req = e.request; if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin === location.origin) e.respondWith(redePrimeiro(req));
  else if (/(^|\.)fonts\.(googleapis|gstatic)\.com$/.test(url.hostname)) e.respondWith(cachePrimeiro(req));
});
