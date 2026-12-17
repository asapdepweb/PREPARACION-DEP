const assert = require('node:assert/strict');
const { readFileSync, existsSync } = require('node:fs');
const path = require('node:path');
const { chromium, devices } = require(process.env.DEP_PLAYWRIGHT || 'playwright');
const source = path.resolve(__dirname,'..','hyrox-app','index.html');
const html = readFileSync(existsSync(source) ? source : path.resolve(__dirname,'..','publicar','index.html'),'utf8');
const start = new Date('2026-12-15T17:00:00Z');
const origin = 'https://plan-dep.test';
const url = origin + '/prep/';
const oldKey = 'mi-plan-hyrox-2027:v1:/prep/';
const legacy = {
  version:1,
  runs:[{id:'old-run',date:'2026-12-15',km:1.5,pace:390}],
  gym:[{date:'2026-12-15',name:'Press banca con barra',basis:'total',sets:[{unit:'lb',weight:100,reps:8}]}],
  routines:{}
};

async function makePage(context, at = url) {
  const page = await context.newPage();
  page.setDefaultTimeout(4500);
  page.on('dialog', dialog => dialog.accept());
  await page.clock.setFixedTime(start);
  await page.goto(at);
  return page;
}
const button = (page,name) => page.getByRole('button',{name,exact:true});
const nav = (page,name) => button(page,name).click();
const date = async (page,value) => {
  const picker = page.locator('#selected-date');
  await picker.fill(value);
  await picker.dispatchEvent('change');
};
const stored = page => page.evaluate(() => JSON.parse(localStorage.getItem(STORAGE_KEY)));
const stats = async (page,weekly,global) => {
  assert.equal(await page.locator('#weekly-km').innerText(),weekly + ' km');
  assert.equal(await page.locator('#global-km').innerText(),global + ' km');
};
async function fillRun(page,km,type = 'independent',pace = '06:30') {
  await page.locator('[name=type]').selectOption(type);
  await page.locator('[name=km]').fill(km);
  await page.locator('[name=pace]').fill(pace);
}
async function submitRun(page) {
  await button(page,'Guardar actividad').click();
  await page.getByText('Actividad guardada. Totales actualizados.',{exact:true}).waitFor();
}
function backupFile(data) {
  return { name:'respaldo.json', mimeType:'application/json', buffer:Buffer.from(JSON.stringify(data)) };
}
function watchErrors(context) {
  const errors = [];
  context.on('page', page => page.on('pageerror', error => errors.push(error.message)));
  return errors;
}

async function core(browser) {
  const context = await browser.newContext({...devices['iPhone 13'],viewport:{width:320,height:650}});
  await context.route(origin + '/**', route => route.fulfill({body:html,contentType:'text/html'}));
  const errors = watchErrors(context);
  const page = await makePage(context);
  await page.evaluate(({key,data}) => localStorage.setItem(key,JSON.stringify(data)),{key:oldKey,data:legacy});
  await page.reload();
  await stats(page,1.5,1.5);
  assert.equal(await page.title(),'Plan DEP');
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth),320);
  await nav(page,'Running');
  await fillRun(page,',5');
  await nav(page,'Gimnasio');
  await nav(page,'Running');
  assert.equal(await page.locator('[name=km]').inputValue(),',5');
  await submitRun(page);
  await stats(page,2,2);
  assert.equal((await stored(page)).version,2);
  assert.equal((await stored(page)).gym[0].sets[0].position,1);

  const other = await makePage(context);
  await nav(other,'Running');
  await fillRun(page,'3');
  await fillRun(other,'4');
  await Promise.all([button(page,'Guardar actividad').click(),button(other,'Guardar actividad').click()]);
  await page.waitForFunction(() => state.runs.length === 4);
  await other.waitForFunction(() => state.runs.length === 4);
  await stats(page,9,9);
  await page.locator('.edit-run[data-id=old-run]').click();
  await page.locator('[name=km]').fill('2');
  await other.locator('.edit-run[data-id=old-run]').click();
  await other.locator('[name=km]').fill('2.5');
  await submitRun(other);
  await button(page,'Guardar actividad').click();
  await page.getByText(/La actividad cambió en otra pestaña/).waitFor();
  assert.equal(await page.locator('[name=km]').inputValue(),'2');
  await button(page,'Cancelar').click();
  await stats(page,10,10);

  await date(page,'2026-12-09');
  await fillRun(page,'9');
  await submitRun(page);
  await stats(page,0,10);
  await date(page,'2027-03-20');
  await fillRun(page,'5');
  await submitRun(page);
  await stats(page,0,10);
  await date(page,'2027-03-19');
  await fillRun(page,'8','event','');
  await submitRun(page);
  await stats(page,0,10);
  await date(page,'2026-12-28');
  await fillRun(page,'9.999');
  await submitRun(page);
  await stats(page,9.999,20);
  assert.equal(await page.locator('progress').getAttribute('value'),'99');
  await page.getByText('Falta menos de 0.01 km',{exact:true}).first().waitFor();
  await page.locator('.select-week[data-date="2026-12-07"]').click();
  assert.equal(await page.locator('#selected-date').inputValue(),'2026-12-28');
  assert.equal(await page.locator('#weekly-km').innerText(),'0 km');

  await date(page,'2026-12-22');
  await nav(page,'Gimnasio');
  let exercise = page.locator('.exercise').first();
  await exercise.locator(':scope > summary').click();
  await exercise.locator('.compare').getByText(/100 lb \| 45.36 kg/).waitFor();
  const series2 = exercise.locator('[data-position="2"]');
  await series2.locator('[data-unit="kg"]').last().fill('50');
  await series2.locator('.reps').fill('8');
  assert.deepEqual(await series2.locator('.weight').evaluateAll(nodes => nodes.map(node => node.dataset.unit)),['lb','kg']);
  await nav(page,'Running');
  await nav(page,'Gimnasio');
  assert.equal(await series2.locator('input[data-unit="kg"]').inputValue(),'50');
  await exercise.getByRole('button',{name:'Guardar series',exact:true}).click();
  await page.getByText('Series guardadas.',{exact:true}).waitFor();
  assert.equal(await exercise.locator('[data-position="1"] input[data-unit="kg"]').inputValue(),'');
  assert.equal(await series2.locator('input[data-unit="kg"]').inputValue(),'50');
  await exercise.getByText(/Serie 2: 110.23 lb \| 50 kg/).waitFor();
  assert.equal((await stored(page)).gym.find(entry => entry.date === '2026-12-22').sets[0].position,2);
  assert.equal(await page.evaluate(() => document.activeElement.tagName),'SUMMARY');
  await exercise.getByRole('button',{name:'Copiar pesos de la última sesión',exact:true}).click();
  assert.equal(await exercise.locator('[data-position="1"] input[data-unit="lb"]').inputValue(),'100');

  await date(page,'2027-01-19');
  await page.locator('[name=exercise]').fill('Press de pie');
  await page.locator('[name=variant]').fill('Polea');
  await page.locator('#custom-form [name=min]').fill('8');
  await button(page,'Agregar ejercicio').click();
  await page.getByText('Ejercicio agregado.',{exact:true}).waitFor();
  await page.locator('.exercise summary').first().click();
  await button(page,'Editar ejercicio').click();
  await page.locator('[name=exercise]').fill('Press de pie unilateral');
  await button(page,'Guardar ejercicio').click();
  await page.getByText(/Ejercicio actualizado/).waitFor();
  await page.locator('.exercise summary').first().waitFor();
  assert.match(await page.locator('.exercise summary').first().innerText(),/Press de pie unilateral/);
  await page.locator('.exercise summary').first().click();
  if (!await button(page,'Retirar de la rutina').isVisible()) await page.locator('.exercise summary').first().click();
  await button(page,'Retirar de la rutina').click();
  await page.getByText('Ejercicio retirado de la rutina.',{exact:true}).waitFor();

  await page.locator('.storage summary').click();
  const downloadReady = page.waitForEvent('download');
  await button(page,'Exportar JSON').click();
  const download = await downloadReady;
  const snapshot = JSON.parse(readFileSync(await download.path(),'utf8'));
  assert.equal(snapshot.version,2);
  await page.locator('#backup-file').setInputFiles(backupFile(legacy));
  await page.locator('#backup-apply').click();
  await page.getByText(/Respaldo restaurado/).waitFor();
  assert.equal((await stored(page)).runs.length,1);
  assert.equal(JSON.parse(await page.evaluate(() => localStorage.getItem(RECOVERY_KEY))).runs.length,snapshot.runs.length);
  await page.locator('#backup-file').setInputFiles(backupFile(snapshot));
  await page.locator('#backup-apply').click();
  await page.waitForFunction(expected => state.runs.length === expected,snapshot.runs.length);
  assert.deepEqual(errors,[]);
  await context.close();
  console.log('core: migration, concurrent writes and conflict, drafts, weeks, category, gym, custom routines, focus and backups');
}

async function boundary(browser) {
  const context = await browser.newContext({...devices['iPhone 13']});
  await context.route(origin + '/**', route => route.fulfill({body:html,contentType:'text/html'}));
  await context.addInitScript(() => Object.defineProperty(navigator,'locks',{value:undefined}));
  const page = await makePage(context);
  const other = await makePage(context);
  await nav(page,'Running');
  await nav(other,'Running');
  await fillRun(page,'3');
  await fillRun(other,'4');
  await Promise.all([button(page,'Guardar actividad').click(),button(other,'Guardar actividad').click()]);
  await page.waitForFunction(() => state.runs.length === 2).catch(async error => {
    console.error('Fallback notices:',await page.locator('#status').textContent(),await other.locator('#status').textContent());
    throw error;
  });
  await stats(page,7,7);
  await page.clock.setFixedTime(new Date('2026-12-16T06:02:00Z'));
  await page.evaluate(() => refreshDate());
  assert.equal(await page.locator('#selected-date').inputValue(),'2026-12-16');
  await fillRun(page,'1');
  await page.clock.setFixedTime(new Date('2026-12-17T06:02:00Z'));
  await page.evaluate(() => refreshDate());
  assert.equal(await page.locator('#selected-date').inputValue(),'2026-12-16');
  assert.equal(await page.locator('[name=km]').inputValue(),'1');
  const valid = await page.evaluate(() => {
    const routines = {'2026-12-16':Array.from({length:101},(_,i) => ({
      name:'Ejercicio '+i, sets:1, basis:'total', min:8, max:null, rir:null, rest:null
    }))};
    const data = readBackup(JSON.stringify({version:1,runs:[],gym:[],routines}));
    return data.routines['2026-12-16'].length === 101 && data.routines['2026-12-16'][0].max === 8;
  });
  assert.ok(valid);
  const limit = await page.evaluate(() => weekStats('9999-12-31').end);
  assert.equal(limit,'+010000-01-02');
  await context.close();
  console.log('boundary: IndexedDB write-lock fallback, overnight date rollover and legacy 101-exercise recovery');
}

(async () => {
  const browser = await chromium.launch({executablePath:process.env.DEP_CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe'});
  try { await core(browser); await boundary(browser); }
  finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
