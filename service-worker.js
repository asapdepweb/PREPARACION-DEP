'use strict';

// Regenerar con mantenimiento-plan-dep/sellar-pwa.cjs después de modificar recursos.
const RELEASE = '12300d29752dca23a2bf40a0';
const FILES = /* precache:start */ {
  "index.html": "f77a6057d669cc534b2d48c49bb38d8e0917a4176b5e7a68da2bceeac898060c",
  "manifest.json": "4d460aa28d53abf4fa8c13d3b3617e609e767d29e784dbb7c0f73652c2c66eab",
  "icon-192.png": "80ca6ca490fa2e72685dc48d1977889d6553c8d4d2abb0496942850d3c7e237d",
  "icon-512.png": "07be183f25f062c7b2fea114379af70783a665da58875f48d54e3c0befa23c9f",
  "apple-touch-icon-v3.png": "2503cc237fab654cd7903d0c620d951deeec1628bfb5dc218bc5fc3238bef927",
  "plan-dep-icon-1024.png": "0cb33ed0ebc2b6b84e839e60f07ee27266640a744f27c16be14c7caec0c536f0"
} /* precache:end */;
const scope = new URL(self.registration.scope);
const prefix = 'plan-dep:assets:' + scope.href + ':';
const cacheName = prefix + RELEASE;
const resources = new Map(Object.entries(FILES).map(([path,hash]) => [new URL(path,scope).href,hash]));
const home = new URL('index.html',scope).href;
const assetName = url => new URL(url).pathname.slice(scope.pathname.length);

async function verifiedResponse(url,expectedHash) {
  const name = assetName(url);
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(),10000);
  let response,bytes;
  try {
    response = await fetch(url,{cache:'reload',mode:'same-origin',credentials:'same-origin',signal:controller.signal});
    if (response.ok) bytes = await response.arrayBuffer();
  } catch {
    throw new Error(name + ': falló la descarga');
  } finally {
    clearTimeout(timeout);
  }
  if (!response.ok) throw new Error(name + ': HTTP ' + response.status);
  if (response.url !== url && !(url === home && response.url === scope.href)) {
    throw new Error(name + ': redirección a otra ruta');
  }
  const data = /\.(html|json)$/.test(name) ?
    new TextEncoder().encode(new TextDecoder().decode(bytes).replace(/\r\n?/g,'\n')) : bytes;
  const hash = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',data)),
    byte => byte.toString(16).padStart(2,'0')).join('');
  if (hash !== expectedHash) throw new Error(name + ': contenido distinto de la versión publicada');
  const headers = new Headers(response.headers);
  for (const field of ['content-encoding','content-length','vary']) headers.delete(field);
  return new Response(data,{status:200,headers});
}

async function openReleaseCache() {
  try { return await caches.open(cacheName); }
  catch { throw new Error('El navegador no permitió abrir el almacenamiento offline'); }
}
async function cacheResource(cache,url) {
  const response = await verifiedResponse(url,resources.get(url));
  try { await cache.put(url,response); }
  catch { throw new Error(assetName(url) + ': el navegador rechazó el guardado en caché'); }
}
async function previousShellAvailable() {
  if (!self.registration.active) return false;
  const previous = (await caches.keys()).filter(name => name.startsWith(prefix) && name !== cacheName);
  const found = await Promise.all(previous.map(async name => (await caches.open(name)).match(home)));
  return found.some(Boolean);
}
async function cacheExtras(cache,urls) {
  const results = await Promise.allSettled(urls.map(url => cacheResource(cache,url)));
  return results.filter(result => result.status === 'rejected').map(result => result.reason.message);
}
async function installRelease() {
  const cache = await openReleaseCache();
  await cacheResource(cache,home);
  const extras = [...resources.keys()].filter(url => url !== home);
  const failures = await cacheExtras(cache,extras);
  // La primera instalación puede abrir el HTML sin los iconos. Si ya hay una
  // página utilizable en caché, una publicación incompleta no la reemplaza.
  if (failures.length && await previousShellAvailable()) throw new Error(failures.join(' · '));
}
self.addEventListener('install',event => {
  event.waitUntil(installRelease().catch(async error => {
    const clients = await self.clients.matchAll({type:'window',includeUncontrolled:true}).catch(() => []);
    for (const client of clients) {
      if (client.url.startsWith(scope.href)) client.postMessage({type:'PLAN_DEP_INSTALL_ERROR',detail:error.message});
    }
    console.error('Plan DEP: fallo al preparar la copia offline.',error);
    throw error;
  }));
});

self.addEventListener('activate',event => {
  event.waitUntil((async () => {
    // La activación normal espera a que las ventanas de la versión anterior se cierren.
    const old = (await caches.keys()).filter(name => name.startsWith(prefix) && name !== cacheName);
    await Promise.allSettled(old.map(name => caches.delete(name)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch',event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== scope.origin) return;
  const clean = url.origin + url.pathname;
  const isHome = request.mode === 'navigate' && (clean === scope.href || clean === home);
  const target = isHome ? home : clean;
  if (!resources.has(target)) return;
  event.respondWith((async () => {
    try {
      const cache = await caches.open(cacheName);
      const cached = await cache.match(target);
      if (cached) return cached;
      // Si el navegador descartó un archivo, solo repón bytes de esta misma versión.
      const response = await verifiedResponse(target,resources.get(target));
      await cache.put(target,response.clone());
      return response;
    } catch {
      return new Response('La copia sin conexión de Plan DEP no está disponible. Vuelve a abrir la app con Internet.',{
        status:503,headers:{'Content-Type':'text/plain; charset=utf-8','Cache-Control':'no-store'}
      });
    }
  })());
});

self.addEventListener('message',event => {
  const type = event.data?.type;
  if (!['PLAN_DEP_OFFLINE_STATUS','PLAN_DEP_OFFLINE_REPAIR'].includes(type) || !event.ports.length ||
      !event.source?.url?.startsWith(scope.href)) return;
  event.waitUntil((async () => {
    try {
      const cache = await openReleaseCache();
      const urls = [...resources.keys()];
      const missing = async () => {
        const available = await Promise.all(urls.map(url => cache.match(url)));
        return urls.filter((url,index) => !available[index]);
      };
      const absent = await missing();
      const repair = type === 'PLAN_DEP_OFFLINE_REPAIR';
      const failures = repair ? await cacheExtras(cache,absent) : [];
      const remaining = repair ? await missing() : absent;
      event.ports[0].postMessage({release:RELEASE,offlineReady:!remaining.includes(home),missing:remaining.map(assetName),failures});
    } catch (error) {
      event.ports[0].postMessage({offlineReady:false,unavailable:true,failures:[error.message]});
    }
  })());
});
