'use strict';

// Regenerar con mantenimiento-plan-dep/sellar-pwa.cjs después de modificar recursos.
const RELEASE = '0196a472ac732c42e7eaa157';
const FILES = /* precache:start */ {
  "index.html": "78149b6de310f517e49894f560bdc5fd27b1894366af9ac356722b6a90df5a0f",
  "manifest.json": "df32ce49e02c329f706e85ff9444a24634114eca8ce403a9f4d8c72c17009db5",
  "icons/icon-192.png": "80ca6ca490fa2e72685dc48d1977889d6553c8d4d2abb0496942850d3c7e237d",
  "icons/icon-512.png": "07be183f25f062c7b2fea114379af70783a665da58875f48d54e3c0befa23c9f",
  "icons/apple-touch-icon.png": "f130b15b26154a4f4382bdeeeadaa248aebf06eeb256809a0d4e25962738aebf"
} /* precache:end */;
const scope = new URL(self.registration.scope);
const prefix = 'plan-dep:assets:' + scope.href + ':';
const cacheName = prefix + RELEASE;
const resources = new Map(Object.entries(FILES).map(([path,hash]) => [new URL(path,scope).href,hash]));
const home = new URL('index.html',scope).href;

async function verifiedResponse(url,expectedHash) {
  const response = await fetch(url,{cache:'reload',mode:'same-origin',credentials:'same-origin',redirect:'error'});
  if (!response.ok) throw new Error('Archivo de distribución no disponible: ' + new URL(url).pathname);
  const data = await response.clone().arrayBuffer();
  const hash = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',data)),
    byte => byte.toString(16).padStart(2,'0')).join('');
  if (hash !== expectedHash) throw new Error('La distribución no coincide con esta versión: ' + new URL(url).pathname);
  return [url,response];
}

self.addEventListener('install',event => {
  event.waitUntil((async () => {
    // Verifica el conjunto completo antes de abrir la caché de la versión.
    const verified = await Promise.all([...resources].map(([url,hash]) => verifiedResponse(url,hash)));
    const cache = await caches.open(cacheName);
    await Promise.all(verified.map(([url,response]) => cache.put(url,response)));
  })().catch(error => {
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
      const [,response] = await verifiedResponse(target,resources.get(target));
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
      const cache = await caches.open(cacheName);
      const urls = [...resources.keys()];
      const missing = async () => {
        const available = await Promise.all(urls.map(url => cache.match(url)));
        return urls.filter((url,index) => !available[index]);
      };
      const absent = await missing();
      if (type === 'PLAN_DEP_OFFLINE_REPAIR') {
        await Promise.allSettled(absent.map(async url => {
          const [,response] = await verifiedResponse(url,resources.get(url));
          await cache.put(url,response);
        }));
      }
      const remaining = type === 'PLAN_DEP_OFFLINE_REPAIR' ? await missing() : absent;
      event.ports[0].postMessage({offlineReady:remaining.length === 0,missing:remaining.length,total:urls.length});
    } catch {
      event.ports[0].postMessage({offlineReady:false,unavailable:true});
    }
  })());
});
