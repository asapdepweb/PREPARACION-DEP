'use strict';

const assert = require('node:assert/strict');
const {createServer} = require('node:http');
const {execFileSync} = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const {chromium,devices} = require(process.env.DEP_PLAYWRIGHT || 'playwright');

const source = path.resolve(__dirname,'..','hyrox-app');
const app = fs.existsSync(source) ? source : path.resolve(__dirname,'..','publicar');
const temp = fs.mkdtempSync(path.join(path.dirname(app),'.pwa-qa-'));
const replacement = path.join(temp,'replacement');
const profile = path.join(temp,'profile');
const mount = '/plan/';
const mainKey = 'mi-plan-hyrox-2027:v1:' + mount;
const recoveryKey = mainKey + ':recovery';
const legacyKey = mainKey.slice(0,-1);
const mime = {'.html':'text/html; charset=utf-8','.js':'text/javascript','.json':'application/json','.png':'image/png'};
const permitted = new Set(['index.html','manifest.json','service-worker.js','icon-192.png',
  'icon-512.png','apple-touch-icon.png']);
const seed = JSON.stringify({
  version:1,
  runs:[{id:'carrera-anterior',date:'2026-12-15',km:1.5,pace:390}],
  gym:[{date:'2026-12-15',name:'Press banca con barra',basis:'total',sets:[{weight:100,unit:'lb',reps:8}]}],
  routines:{'2026-12-15':[{name:'Sentadilla personal',sets:3,basis:'total',min:8,max:10,rir:2,rest:90}]},
  preferenceExample:{display:'original'}
},null,2) + '\n';
const prior = JSON.stringify({version:1,runs:[],gym:[],routines:{}}) + '\n';
let serving = app;
let broken = false;
let rejectedDownloads = 0;
const serverRequests = [];

const server = createServer((request,response) => {
  const url = new URL(request.url,'http://localhost');
  const relative = url.pathname.slice(mount.length) || 'index.html';
  serverRequests.push(url.pathname);
  if (!url.pathname.startsWith(mount) || !permitted.has(relative)) return response.writeHead(404).end();
  if (broken && relative === 'icon-512.png') {
    rejectedDownloads++;
    return response.writeHead(503).end('Simulated incomplete deployment');
  }
  response.writeHead(200,{'Content-Type':mime[path.extname(relative)],'Cache-Control':'no-store'});
  response.end(fs.readFileSync(path.join(serving,relative)));
});

async function persistent() {
  return chromium.launchPersistentContext(profile,{
    ...devices['iPhone 13'],
    executablePath:process.env.DEP_CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    headless:true
  });
}
async function pageWithClock(context) {
  const page = context.pages()[0] ?? await context.newPage();
  page.setDefaultTimeout(8500);
  page.on('dialog',dialog => dialog.accept());
  await page.clock.setFixedTime(new Date('2026-12-15T16:00:00Z'));
  return page;
}
async function offlineReady(page) {
  await page.getByText('Lista para usarse sin conexión.',{exact:true}).waitFor().catch(async error => {
    const details = await page.evaluate(async () => {
      const registration = await navigator.serviceWorker.getRegistration();
      return {notice:document.getElementById('pwa-state')?.textContent, controller:navigator.serviceWorker.controller?.scriptURL,
        waiting:registration?.waiting?.state, active:registration?.active?.state, installing:registration?.installing?.state,
        caches:await caches.keys(),online:navigator.onLine};
    });
    console.error('Offline diagnostics:',details,'HTTP requests:',serverRequests);
    throw error;
  });
}
const button = (page,name) => page.getByRole('button',{name,exact:true});
const readKeys = page => page.evaluate(keys => keys.map(key => localStorage.getItem(key)),[mainKey,legacyKey,recoveryKey]);
const backup = text => ({name:'plan-dep.json',mimeType:'application/json',buffer:Buffer.from(text)});

async function main() {
  fs.cpSync(app,replacement,{recursive:true});
  const nextPage = path.join(replacement,'index.html');
  fs.writeFileSync(nextPage,fs.readFileSync(nextPage,'utf8').replace('<body>','<body data-release-test="2">'));
  execFileSync(process.execPath,[path.join(__dirname,'sellar-pwa.cjs'),replacement]);
  await new Promise(resolve => server.listen(0,'127.0.0.1',resolve));
  const url = 'http://127.0.0.1:' + server.address().port + mount;
  let context = await persistent();
  try {
    let page = await pageWithClock(context);
    context.on('console',message => { if (message.type() === 'error' && !message.page()) console.error('Worker:',message.text()); });
    const runtimeErrors = [];
    page.on('pageerror',error => runtimeErrors.push(error.message));
    page.on('console',message => { if (message.type() === 'error') console.error(message.text()); });
    await page.goto(url);
    await offlineReady(page);
    await page.evaluate(({mainKey,legacyKey,recoveryKey,seed,prior}) => {
      localStorage.setItem(mainKey,seed);
      localStorage.setItem(legacyKey,prior);
      localStorage.setItem(recoveryKey,prior);
    },{mainKey,legacyKey,recoveryKey,seed,prior});
    await page.reload();
    await offlineReady(page);
    const cdp = await context.newCDPSession(page);
    assert.deepEqual((await cdp.send('Page.getInstallabilityErrors')).installabilityErrors,[]);
    const manifest = JSON.parse((await cdp.send('Page.getAppManifest')).data);
    assert.equal(manifest.display,'standalone');
    assert.equal(manifest.start_url,'./');
    assert.deepEqual(manifest.icons.map(icon => icon.sizes),['192x192','512x512']);
    assert.deepEqual(manifest.icons.map(icon => icon.src),['./icon-192.png','./icon-512.png']);
    assert.equal(await page.locator('link[rel="apple-touch-icon"]').getAttribute('href'),'./apple-touch-icon.png');
    assert.deepEqual(await readKeys(page),[seed,prior,prior]);
    assert.ok(await page.evaluate(() => navigator.serviceWorker.controller.scriptURL.endsWith('/plan/service-worker.js')));
    const policyRestricted = await page.evaluate(async () => {
      const result = new Promise(resolve => {
        const timeout = setTimeout(() => resolve(false),1500);
        document.addEventListener('securitypolicyviolation',event => {
          clearTimeout(timeout);
          resolve(event.effectiveDirective === 'script-src-elem' && event.blockedURI === 'inline');
        },{once:true});
      });
      const probe = document.createElement('script');
      probe.textContent = 'document.documentElement.dataset.policyProbe = "executed";';
      document.head.append(probe);
      return await result && !document.documentElement.dataset.policyProbe;
    });
    assert.ok(policyRestricted);

    await context.setOffline(true);
    let response = await page.goto(url + 'index.html?apertura=offline');
    assert.ok(response.fromServiceWorker());
    await offlineReady(page);
    assert.match(await page.locator('#view').innerText(),/Calendario del día/);
    assert.match(await page.locator('#global-km').innerText(),/1.5 km/);
    await page.locator('.storage summary').click();
    const downloadReady = page.waitForEvent('download');
    await button(page,'Exportar JSON').click();
    const download = await downloadReady;
    assert.equal(fs.readFileSync(await download.path(),'utf8'),seed);
    assert.match(await page.locator('#last-export').innerText(),/Última exportación solicitada/);
    assert.deepEqual(await readKeys(page),[seed,prior,prior]);

    await page.locator('#backup-file').setInputFiles(backup('{"version":2,"runs":[]}'));
    await page.getByText(/El respaldo tiene datos inválidos/).waitFor();
    assert.deepEqual(await readKeys(page),[seed,prior,prior]);
    await page.locator('#backup-file').setInputFiles(backup(seed));
    await page.locator('#backup-apply').click();
    await page.getByText('El respaldo coincide con los registros de esta app.',{exact:true}).waitFor();
    assert.deepEqual(await readKeys(page),[seed,prior,prior]);

    await button(page,'Running').click();
    await page.locator('[name=km]').fill('2');
    await page.locator('[name=pace]').fill('06:30');
    await button(page,'Guardar actividad').click();
    await page.getByText('Actividad guardada. Totales actualizados.',{exact:true}).waitFor();
    assert.equal(await page.locator('#global-km').innerText(),'3.5 km');
    await button(page,'Gimnasio').click();
    const lift = page.locator('.exercise').first();
    await lift.locator(':scope > summary').click();
    const set = lift.locator('[data-position="1"]');
    await set.locator('input[data-unit=lb]').fill('105');
    await set.locator('input.reps').fill('9');
    await page.reload();
    await page.getByText(/Recuperaste un borrador/).waitFor();
    assert.equal(await set.locator('input[data-unit=lb]').inputValue(),'105');
    assert.equal(await set.locator('input.reps').inputValue(),'9');
    await lift.getByRole('button',{name:'Guardar series',exact:true}).click();
    await page.getByText('Series guardadas.',{exact:true}).waitFor();
    await lift.locator('.movement-history summary').click();
    await lift.locator('.movement-history').getByText(/105 lb \| 47.63 kg/).waitFor();
    const beforeUpdate = await readKeys(page);
    assert.equal(JSON.parse(beforeUpdate[0]).gym[0].sets[0].weight,105);
    assert.equal(JSON.parse(beforeUpdate[0]).gym[0].sets[0].reps,9);
    assert.equal(JSON.parse(beforeUpdate[0]).routines['2026-12-15'][0].name,'Sentadilla personal');
    assert.equal(JSON.parse(beforeUpdate[0]).preferenceExample.display,'original');
    assert.deepEqual(runtimeErrors,[]);

    await context.setOffline(false);
    await page.evaluate(async () => {
      const name = (await caches.keys()).find(key => key.startsWith('plan-dep:assets:'));
      await (await caches.open(name)).delete(new URL('./apple-touch-icon.png',location.href));
      window.dispatchEvent(new Event('pageshow'));
    });
    await page.getByText(/Faltan 1 de 5 archivos/).waitFor();
    await page.locator('#pwa-repair').click();
    await offlineReady(page);
    assert.deepEqual(await readKeys(page),beforeUpdate);

    // Simula un despliegue con archivos incongruentes. El worker activo debe seguir sirviendo la app anterior.
    serving = replacement;
    broken = true;
    await context.setOffline(false);
    await page.evaluate(async () => {
      const registration = await navigator.serviceWorker.getRegistration();
      await registration.update().catch(() => {});
    });
    assert.ok(rejectedDownloads > 0);
    assert.equal(await page.evaluate(async () => Boolean((await navigator.serviceWorker.getRegistration()).waiting)),false);
    await context.setOffline(true);
    response = await page.goto(url);
    assert.ok(response.fromServiceWorker());
    assert.equal(await page.locator('body').getAttribute('data-release-test'),null);
    assert.deepEqual(await readKeys(page),beforeUpdate);

    broken = false;
    await context.setOffline(false);
    await page.evaluate(async () => (await navigator.serviceWorker.getRegistration()).update());
    await page.waitForFunction(async () => Boolean((await navigator.serviceWorker.getRegistration())?.waiting));
    assert.equal(await page.locator('body').getAttribute('data-release-test'),null);
    assert.deepEqual(await readKeys(page),beforeUpdate);
    await button(page,'Running').click();
    await page.locator('[name=km]').fill('0.75');
    await page.locator('[name=pace]').fill('07:00');
    await context.close();

    context = await persistent();
    await context.setOffline(true);
    page = await pageWithClock(context);
    response = await page.goto(url);
    assert.ok(response.fromServiceWorker());
    await offlineReady(page);
    assert.equal(await page.locator('body').getAttribute('data-release-test'),'2');
    assert.deepEqual(await readKeys(page),beforeUpdate);
    assert.equal(await page.locator('[name=km]').inputValue(),'0.75');
    await button(page,'Descartar borrador').click();

    // Una importación explícita funciona en modo offline y conserva una copia anterior.
    await page.locator('#backup-file').setInputFiles(backup(seed));
    await page.getByRole('heading',{name:'Vista previa del respaldo'}).waitFor();
    assert.match(await page.locator('#backup-summary').innerText(),/2026-12-15/);
    assert.deepEqual(await readKeys(page),beforeUpdate);
    await page.locator('#backup-cancel').click();
    assert.deepEqual(await readKeys(page),beforeUpdate);
    await page.locator('#backup-file').setInputFiles(backup(seed));
    await page.locator('#backup-apply').click();
    await page.getByText(/Respaldo restaurado/).waitFor();
    assert.deepEqual(await readKeys(page),[seed,prior,beforeUpdate[0]]);
    await page.reload();
    assert.equal(await page.locator('#global-km').innerText(),'1.5 km');
    await offlineReady(page);
    console.log('PASS PWA: manifest instalable, cacheada, guardado e importación sin red, actualización incompleta rechazada, versión nueva y reapertura con perfil persistente.');
  } finally {
    await context.close();
  }
}

main().catch(error => { console.error(error); process.exitCode = 1; }).finally(() => {
  server.close();
  for (const child of ['replacement','profile']) {
    const target = path.resolve(temp,child);
    if (path.dirname(target) !== temp) throw new Error('Unexpected temporary cleanup path');
    fs.rmSync(target,{recursive:true,force:true,maxRetries:3,retryDelay:200});
  }
  fs.rmdirSync(temp);
});
