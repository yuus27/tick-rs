// Rooktest voor tick.: loopt alle pagina's langs voor OSRS en RS3, op desktop en mobiel, tegen de testserver
// (node --import ./tests/mock.mjs server/index.js). Faalt bij JavaScript-fouten, foutschermen, horizontaal
// scrollen op mobiel en kapotte kern-API's.
//   TICK_URL=http://localhost:5177 node tests/e2e.mjs
import { chromium } from 'playwright';
import fs from 'node:fs/promises';
import { ACCOUNTS, DATA } from './fixtures/accounts.mjs';
import { OSRS_DATA } from './fixtures/osrs.mjs';

const BASE = process.env.TICK_URL || 'http://localhost:5177';
const ROUTES = ['', 'cape', 'lodestones', 'bosses', 'bosses/hermod', 'bosses/kq', 'bosses/collection', 'patch', 'titles', 'map?x=3228&y=3148&t=Mijn', 'progress', 'play', 'path', 'radar', 'ge', 'market', 'wealth', 'quests', "quests/Cook's Assistant", 'skills', 'skills/Mining', 'skills/Attack', 'wiki', 'wiki/Abyssal whip', 'map', 'money', 'pvm', 'gear', 'diaries', 'goals', 'sessions', 'tools', 'settings', 'diag', 'invention', 'archaeology', 'clues', 'questroute', 'wrapped', 'bars', 'house', 'ask', 'ask?q=Kan%20ik%20Nex%20aan', 'combat', 'bosses/vorkath'];
const SKIP = { rs3: ['diaries', 'combat', 'bosses/vorkath'], osrs: ['bars', 'house', 'cape', 'lodestones', 'bosses/hermod', 'patch', 'titles'] };
const failures = [];
const fail = (where, msg) => { failures.push(`${where}: ${msg}`); console.log(`  ✗ ${where}: ${msg}`); };

async function api(path, opts = {}) {
  const r = await fetch(BASE + path, { ...opts, headers: { 'X-Tick': '1', 'Content-Type': 'application/json', ...(opts.headers || {}) } });
  return { status: r.status, body: await r.json().catch(() => null) };
}
const put = (key, value) => api(`/api/store/${key}`, { method: 'PUT', body: JSON.stringify(value) });

async function seed(game, look = {}) {
  await put('settings', { ...look, game, osrsName: 'Speler', rs3Name: 'Speler', accounts: { osrs: [{ name: 'Speler' }], rs3: [{ name: 'Speler' }] }, seenVersion: '99.0.0', onboarded: true, notify: false });
}

// Dezelfde pagina's voor elk soort account: van een nieuwe speler tot maxed. Vindt onzin die je alleen bij zo'n account ziet.
const ACC_ROUTES = ['', 'quests', 'questroute', 'path', 'bosses', 'bosses/zuk', 'pvm', 'titles', 'play', 'goals', 'gear', 'skills', 'skills/Mining', 'progress', 'diaries', 'cape', 'archaeology', 'invention', 'bars', 'house', 'ask'];
async function accountPages(browser) {
  for (const [name, make] of Object.entries(ACCOUNTS)) {
    console.log(`Account: ${name}`);
    await seed('rs3'); await put('rs3log', {}); await put('quests', {});
    const player = make(), ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    await ctx.route(/\/api\/rs3\/player\//, (r) => r.fulfill({ json: player }));
    await ctx.route(/\/api\/rs3\/data\/quests/, (r) => r.fulfill({ json: { quests: DATA.quests, gone: [] } }));
    await ctx.route(/\/api\/rs3\/data\/ach/, (r) => r.fulfill({ json: { achievements: DATA.ach } }));
    const p = await ctx.newPage(), T = `account ${name}`;
    let at = '';
    p.on('pageerror', (e) => fail(T, `#/${at} JS-fout: ${String(e.message || e).slice(0, 160)}`));
    for (at of ACC_ROUTES) {
      await p.goto(`${BASE}/#/${at}`); await p.waitForSelector('.content .page', { timeout: 15000 }).catch(() => fail(T, `#/${at} laadt niet`));
      await p.waitForFunction(() => !document.querySelector('.content [aria-busy=true], .content .skel'), null, { timeout: 8000 }).catch(() => {});
      await p.waitForTimeout(250);
      const txt = await p.evaluate(() => document.querySelector('.content .page')?.innerText || '');
      const bad = txt.match(/.{0,40}\b(?:NaN|undefined|Infinity|null|\[object)\b.{0,40}/);
      if (bad) fail(T, `#/${at} toont "${bad[0].trim()}"`);
      for (const m of txt.matchAll(/(?<!points gaan )van (\d{2,3}) naar (\d{2,3})/g)) if (Number(m[2]) > 120 || Number(m[2]) < Number(m[1])) fail(T, `#/${at} toont "${m[0]}"`);
      if (name === 'maxed' && ['', 'quests', 'questroute', 'path', 'bosses', 'pvm'].includes(at)) { const x = txt.match(/.{0,30}(?:Je mist (?:nog|voor)|Nog \d+ quests te gaan).{0,40}/); if (x) fail(T, `#/${at} toont "${x[0].trim()}"`); }
    }
    if (name === 'maxed') {
      await p.goto(`${BASE}/#/quests`); if (await p.waitForFunction(() => /Alle quests gedaan/.test(document.querySelector('.content .page')?.innerText || ''), null, { timeout: 8000 }).catch(() => null) == null) fail(T, 'zegt niet dat alle quests gedaan zijn');
      await p.goto(`${BASE}/#/cape`); if (await p.waitForFunction(() => /Je hebt alles/.test(document.querySelector('.content .page')?.innerText || ''), null, { timeout: 8000 }).catch(() => null) == null) fail(T, 'Comp cape zegt niet dat alles gehaald is');
      await p.goto(`${BASE}/#/quests`); await p.waitForSelector('.wr-foot button');
      // Klopt dit niet?: bericht zonder RSN, tenzij je dat aanzet
      await p.click('.wr-foot button'); await p.waitForSelector('.wr pre', { state: 'attached', timeout: 5000 }).catch(() => fail(T, 'het venster "Klopt dit niet?" opent niet'));
      await p.waitForFunction(() => /bosses verslagen/.test(document.querySelector('.wr pre')?.textContent || ''), null, { timeout: 8000 }).catch(() => fail(T, 'het bericht mist wat tick. dacht'));
      const rep = await p.textContent('.wr pre');
      if (/Speler/.test(rep)) fail(T, 'RSN staat in het bericht zonder toestemming');
      if (/viel tick/.test(rep)) fail(T, `onterechte melding: ${rep.split('zelf op')[1].slice(0, 160)}`);
      await p.click('.wr .toggle'); if (!/RSN: Speler/.test(await p.textContent('.wr pre'))) fail(T, 'RSN meesturen werkt niet');
      await p.keyboard.press('Escape'); if (await p.locator('.wr').count()) fail(T, 'Escape sluit het venster niet');
    }
    await ctx.close();
  }
}

async function apiChecks() {
  console.log('API');
  const h = await api('/api/health');
  if (h.status !== 200 || !h.body?.ok) fail('/api/health', `status ${h.status}`);
  const t = await api('/api/rs3/training');
  if (t.status !== 200 || Object.keys(t.body?.skills || {}).length < 29) fail('/api/rs3/training', `status ${t.status}, ${Object.keys(t.body?.skills || {}).length} skills`);
  const w = await put('goals', [{ id: 'e2e', type: 'skill', game: 'rs3', skill: 'Attack', level: 70 }]);
  const r = await api('/api/store/goals');
  if (w.status !== 200 || r.body?.[0]?.id !== 'e2e') fail('/api/store', 'schrijven en teruglezen klopt niet');
  await put('goals', []);
  const tp = await api('/api/osrs/teleports');
  if (tp.status !== 200 || (tp.body?.teleports || []).length < 100) fail('/api/osrs/teleports', `status ${tp.status}`);
  const mp = await api('/api/osrs/mappoints');
  if (mp.status !== 200 || !(mp.body?.points || []).length) fail('/api/osrs/mappoints', `status ${mp.status}`);
  const mp3 = await api('/api/rs3/mappoints');
  const rs3keys = new Set((mp3.body?.points || []).map((x) => x[0]));
  if (mp3.status !== 200 || !rs3keys.has('rs3_bank') || !rs3keys.has('rs3_shop') || !rs3keys.has('rs3_tele') || mp3.body?.layers?.rs3_shop !== 'shop') fail('/api/rs3/mappoints', `kreeg ${JSON.stringify(mp3.body).slice(0, 160)}`);
  const lc = await api('/api/osrs/locate?page=' + encodeURIComponent('Lumbridge Swamp mine'));
  if (lc.body?.x !== 3228) fail('/api/osrs/locate', `kreeg ${JSON.stringify(lc.body)}`);
  const rt = await api('/api/osrs/route', { method: 'POST', body: JSON.stringify({ to: [3228, 3148, 0], levels: { Magic: 1 } }) });
  if (rt.status !== 200 || rt.body?.options?.[0]?.steps?.[0]?.name !== 'Lumbridge Home Teleport') fail('/api/osrs/route', `kreeg ${JSON.stringify(rt.body).slice(0, 160)}`);
  for (const [n, k, min] of [['gear', 'items', 10], ['recipes', 'recipes', 5], ['disassembly', 'items', 3], ['arch', 'hotspots', 2], ['clues', 'clues', 3], ['ach', 'achievements', 4], ['quests', 'quests', 5], ['updates', 'updates', 2], ['titles', 'titles', 3]]) {
    const r = await api('/api/rs3/data/' + n);
    if (r.status !== 200 || !((r.body?.[k] || []).length >= min)) fail('/api/rs3/data/' + n, `status ${r.status}, ${JSON.stringify(r.body).slice(0, 120)}`);
  }
  const gd = await api('/api/rs3/data/gear');
  if (JSON.stringify(gd.body?.items?.find((x) => x.n === 'Death guard (tier 90)')?.r) !== '[["Necromancy",90],["Prayer",60]]') fail('/api/rs3/data/gear', 'draag-eisen ontbreken');
  if (!gd.body?.drops?.['Bandos chestplate'] || !gd.body?.make?.['Rune platebody'] || !gd.body?.shops?.['Rune platebody'] || gd.body?.shops?.['Mithril platebody'] || !gd.body?.usage?.['Torva platebody']) fail('/api/rs3/data/gear', 'herkomst of gebruikskosten ontbreken');
  const sl = await api('/api/rs3/slayer/chaeldar');
  if (sl.status !== 200 || sl.body?.master !== 'Chaeldar' || sl.body?.tasks?.length !== 4 || JSON.stringify(sl.body.tasks[1].xp) !== '[161.2,161.2]' || sl.body.from !== 'wiki') fail('/api/rs3/slayer', `status ${sl.status}, ${JSON.stringify(sl.body).slice(0, 160)}`);
  if ((await api('/api/rs3/slayer/Iemand')).status !== 404) fail('/api/rs3/slayer', 'onbekende master geeft geen 404');
  // AI-koppeling (MCP): alle tools en snelle vragen, lezen werkt, toevoegen alleen met de schakelaar
  await seed('rs3');
  await api('/api/mcp/config', { method: 'POST', body: JSON.stringify({ enabled: true, write: false }) });
  const mi = (await api('/api/mcp/info')).body;
  let rid = 0;
  const rpc = async (method, params) => (await fetch(BASE + '/api/mcp', { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + mi.token }, body: JSON.stringify({ jsonrpc: '2.0', id: ++rid, method, params }) })).json();
  const tl = await rpc('tools/list');
  const names = (tl.result?.tools || []).map((x) => x.name);
  if (names.length < 48 || !names.includes('complete_goal') || !names.includes('remove_goal')) fail('mcp tools/list', `maar ${names.length} tools`);
  const pl = await rpc('prompts/list');
  if ((pl.result?.prompts || []).length < 6) fail('mcp prompts/list', JSON.stringify(pl).slice(0, 120));
  const pg = await rpc('prompts/get', { name: 'skill_plan', arguments: { skill: 'Herblore' } });
  if (!/Herblore naar level 99/.test(pg.result?.messages?.[0]?.content?.text || '')) fail('mcp prompts/get', JSON.stringify(pg).slice(0, 160));
  const reads = [['rs3_today', { minutes: 60 }, '"quests":{"quest"'], ['rs3_bosses', {}, 'Giant mole'], ['rs3_quest_route', {}, 'estimatedMinutes'], ['rs3_where', { what: 'runite' }, 'Yanille'], ['rs3_patch_impact', {}, 'Whip Rebalance'], ['rs3_titles', {}, 'thenQuests'], ['rs3_gear_advice', {}, 'slots'], ['rs3_necro_gear', {}, 'Death guard (tier 80)'], ['rs3_ghostly_ink', {}, 'Regular ghostly ink'], ['rs3_slayer_tasks', {}, 'averageSlayerXpPerTask'], ['rs3_xp_cost', { skill: 'Herblore' }, 'cheapestPath'], ['rs3_invention', { component: 'Living components' }, 'cheapest'], ['rs3_archaeology', {}, 'bestHotspots'], ['rs3_clue', { text: 'real na' }, 'Ranael'], ['rs3_achievements', { status: 'all' }, 'categories'], ['progress_compare', {}, 'period'], ['activity_log', {}, 'events'], ['get_notifications', {}, 'notifications'], ['map_search', { query: 'bank' }, 'results'], ['map_route', { from: 'Lumbridge', to: '3165,3485' }, 'options']];
  for (const [n, args, want] of reads) {
    const r = await rpc('tools/call', { name: n, arguments: args });
    const txt = r.result?.content?.[0]?.text || '';
    if (r.result?.isError || !txt.includes(want)) fail('mcp ' + n, txt.slice(0, 160));
  }
  const off = await rpc('tools/call', { name: 'add_map_pin', arguments: { name: 'x', place: '3200,3200' } });
  if (!off.result?.isError) fail('mcp add_map_pin', 'werkte terwijl toevoegen uit staat');
  await api('/api/mcp/config', { method: 'POST', body: JSON.stringify({ write: true }) });
  const on = await rpc('tools/call', { name: 'add_map_pin', arguments: { name: 'Test-pin', place: '3200,3200' } });
  const pins = (await api('/api/store/pins')).body;
  if (on.result?.isError || !pins?.rs3?.some((x) => x.name === 'Test-pin')) fail('mcp add_map_pin', (on.result?.content?.[0]?.text || '').slice(0, 160));
  await put('pins', {});
  // Rechten per onderwerp: de oude schakelaar zet alles aan; daarna alleen kaartpins uit
  const pinfo = (await api('/api/mcp/info')).body;
  if (!pinfo?.perms || !Object.values(pinfo.perms).every(Boolean) || (pinfo.topics || []).length !== 7) fail('mcp perms', JSON.stringify(pinfo?.perms || null).slice(0, 160));
  await api('/api/mcp/config', { method: 'POST', body: JSON.stringify({ perms: { pins: false } }) });
  const nopin = await rpc('tools/call', { name: 'add_map_pin', arguments: { name: 'x', place: '3200,3200' } });
  if (!nopin.result?.isError || !/Map pins/.test(nopin.result?.content?.[0]?.text || '')) fail('mcp perms pins', (nopin.result?.content?.[0]?.text || '').slice(0, 160));
  // Doelen: een plan toevoegen, afvinken, heropenen en verwijderen
  const call = async (name, args) => { const r = await rpc('tools/call', { name, arguments: args }); return { err: r.result?.isError, txt: r.result?.content?.[0]?.text || '' }; };
  const goalsNow = async () => (await api('/api/store/goals')).body || [];
  const ag = await call('add_goal', { type: 'plan', title: 'Tier 60-deathwarden-robes', steps: ['7x Ensouled cloth', '5x Ensouled thread', '125 Spirit rune', 'Crafting 55', 'Defence 60 om te dragen'] });
  let gl = await goalsNow();
  const tg = gl.find((g) => g.title === 'Tier 60-deathwarden-robes');
  if (ag.err || !tg || tg.steps?.length !== 5 || tg.steps[0].qty !== 7 || tg.steps[3].skill !== 'Crafting' || tg.steps[3].level !== 55) fail('mcp add_goal plan', (ag.txt + JSON.stringify(tg || null)).slice(0, 200));
  else {
    const c1 = await call('complete_goal', { id: tg.id });
    if (c1.err || !(await goalsNow()).find((g) => g.id === tg.id)?.doneAt) fail('mcp complete_goal', c1.txt.slice(0, 160));
    const c2 = await call('complete_goal', { id: tg.id, undo: true });
    if (c2.err || (await goalsNow()).find((g) => g.id === tg.id)?.doneAt) fail('mcp complete_goal undo', c2.txt.slice(0, 160));
    const us = await call('update_goal_steps', { id: tg.id, done: ['Ensouled cloth'], add: ['Naar de bank'] });
    const ug = (await goalsNow()).find((g) => g.id === tg.id);
    if (us.err || !ug?.steps[0].done || ug.steps.length !== 6) fail('mcp update_goal_steps', us.txt.slice(0, 160));
    const tb = await call('tick_rs3_bosses', { names: ['Vorago'] });
    if (tb.err || !(await api('/api/store/rs3log')).body?.['rs3:speler']?.bosses?.includes('vorago')) fail('mcp tick_rs3_bosses', tb.txt.slice(0, 160));
    const tu = await call('tick_rs3_bosses', { names: ['Vorago'], undo: true });
    if (tu.err || (await api('/api/store/rs3log')).body?.['rs3:speler']?.bosses?.includes('vorago')) fail('mcp tick_rs3_bosses undo', tu.txt.slice(0, 160));
    const rm = await call('remove_goal', { id: tg.id });
    if (rm.err || (await goalsNow()).some((g) => g.id === tg.id)) fail('mcp remove_goal', rm.txt.slice(0, 160));
    const bad = await call('remove_goal', { id: 'bestaat-niet' });
    if (!bad.err) fail('mcp remove_goal', 'geen fout bij een onbekend id');
    const log = (await api('/api/store/ailog')).body || [];
    if (!log.some((e) => e.tool === 'remove_goal' && e.topic === 'goals' && e.id && e.value?.op === 'remove')) fail('mcp ailog', JSON.stringify(log[0] || null).slice(0, 200));
  }
  await api('/api/mcp/config', { method: 'POST', body: JSON.stringify({ enabled: false, write: false }) });
  if (!failures.some((f) => f.startsWith('mcp'))) console.log(`  AI-koppeling: ${names.length} tools, ${pl.result.prompts.length} snelle vragen`);
  const b = await api('/api/backup');
  if (b.status !== 200) fail('/api/backup', `status ${b.status}`);
  else console.log(`  opslag: ${b.body.storage.kind}`);
}

async function pages(browser, game, mobile, look) {
  const where = `${game}${mobile ? ' mobiel' : ''}${look ? ` (legacy, ${look.theme} · ${look.base})` : ''}`;
  console.log(`Pagina's: ${where}`);
  await seed(game, look);
  const ctx = await browser.newContext(mobile ? { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } : { viewport: { width: 1440, height: 1000 } });
  const pg = await ctx.newPage();
  // Geen echte afbeeldingen of externe verzoeken in de test
  await pg.route('**/*', (route) => {
    const u = route.request().url();
    const data = u.match(/\/api\/osrs\/data\/(\w+)/)?.[1]; if (data && OSRS_DATA[data]) return route.fulfill({ json: OSRS_DATA[data] });
    if (u.includes('/images/') || !u.startsWith(BASE)) return route.fulfill({ status: 404, body: '' });
    return route.continue();
  });
  let current = '';
  pg.on('pageerror', (e) => fail(`${where} #/${current}`, `JS-fout: ${String(e.message || e).slice(0, 200)}`));
  pg.on('console', (m) => {
    if (m.type() !== 'error') return;
    const t = m.text();
    if (/Failed to load resource|404|net::ERR/i.test(t)) return;
    fail(`${where} #/${current}`, `console: ${t.slice(0, 200)}`);
  });
  for (const r of ROUTES) {
    if (SKIP[game].includes(r)) continue;
    current = r;
    await pg.goto(`${BASE}/#/${r}`);
    try { await pg.waitForSelector('.page', { timeout: 15000 }); } catch { fail(`${where} #/${r}`, 'pagina laadt niet'); continue; }
    // Wachten tot de pagina klaar is met laden, niet een vaste tijd
    await pg.waitForFunction(() => !document.querySelector('.content [aria-busy=true], .content .skel'), null, { timeout: 4000 }).catch(() => {});
    await pg.waitForTimeout(250);
    const crashed = await pg.locator('.page > .card:only-child', { hasText: 'Dat lukte niet' }).count().catch(() => 0);
    if (crashed) fail(`${where} #/${r}`, 'foutscherm zichtbaar');
    if (mobile) {
      const sw = await pg.evaluate(() => document.documentElement.scrollWidth);
      if (sw > 392) fail(`${where} #/${r}`, `horizontaal scrollen (${sw}px breed)`);
    }
  }
  // OSRS: een clue plakken geeft het antwoord, en Ask tick. kent de bosses van Old School
  if (game === 'osrs' && !look) {
    current = 'clues'; await pg.goto(`${BASE}/#/clues`); await pg.fill('.cd textarea', 'TEST ANAGRAM');
    await pg.waitForSelector('text=Antwoord: 7', { timeout: 8000 }).catch(() => fail(`${where} #/clues`, 'geeft geen antwoord op een clue'));
    current = 'ask'; await pg.goto(`${BASE}/#/ask?q=${encodeURIComponent('Hoe versla ik Vorkath?')}`);
    await pg.waitForSelector('text=Zo versla je Vorkath', { timeout: 15000 }).catch(() => fail(`${where} #/ask`, 'kent Vorkath niet'));
  }
  // RS3: ook het Necromancy-tabblad van de Gear-pagina
  if (game === 'rs3') {
    current = 'gear (necromancy)';
    await api('/api/store/gear', { method: 'PUT', body: JSON.stringify({ rs3: { tab: 'necro' } }) });
    await pg.goto(`${BASE}/#/gear`);
    await pg.reload();
    try { await pg.waitForSelector('text=Deathwarden', { timeout: 15000 }); } catch { fail(`${where} #/gear`, 'Necromancy-tabblad laadt niet'); }
    if (mobile) { const sw = await pg.evaluate(() => document.documentElement.scrollWidth); if (sw > 392) fail(`${where} #/gear (necromancy)`, `horizontaal scrollen (${sw}px breed)`); }
    await api('/api/store/gear', { method: 'PUT', body: JSON.stringify({}) });
    // Action bars: een toets kiezen wordt bewaard, en W blijft van de camera
    current = 'bars';
    await pg.goto(`${BASE}/#/bars?s=Magic`);
    try {
      const until = async (ok, what) => { for (let k = 0; k < 40; k++) { if (ok(JSON.stringify(await api('/api/store/bars')))) return; await pg.waitForTimeout(150); } fail(`${where} #/bars`, what); };
      await pg.waitForSelector('.ab-pair:not(.busy) .ab-row li', { timeout: 20000 });
      await pg.locator('[data-tab=own]').click(); 
      if (await pg.locator('.ab-pair article').count() !== 2 || await pg.locator('.ab-grp button').count() < 40) fail(`${where} #/bars`, 'niet alle abilities of bars staan er');
      await until((x) => /"style":"Magic"/.test(x), 'style niet bewaard');
      // Aanklikken wat je hebt wordt bewaard en geeft nieuwe bars
      await pg.locator('.ab-grp button.no').first().click(); await until((x) => /"own":\["/.test(x), 'unlock niet bewaard');
      await pg.locator('.ab-grp button.have').first().click(); await until((x) => /"no":\["/.test(x), 'uitzetten niet bewaard'); await pg.waitForSelector('.ab-pair:not(.busy)', { timeout: 20000 });
      // Standaard de sterkste bar met het moment per toets; niets drukken is één klik
      await pg.goto(`${BASE}/#/bars?s=Necromancy`); await pg.locator('[data-tab=when]').click(); await pg.locator('.ab-when li').first().waitFor({ timeout: 20000 }); if (!(await pg.locator('.ab-when .go').count())) fail(`${where} #/bars`, 'moment per toets ontbreekt');
      await pg.locator('.ab-two .ab-seg .btn').first().click(); await pg.locator('.ab-when').waitFor({ state: 'detached', timeout: 8000 }); if (await pg.locator('.ab-board').count()) fail(`${where} #/bars`, 'toetsen staan er nog terwijl je niets drukt');
      await pg.locator('.ab-two .ab-seg .btn').last().click(); await pg.locator('.ab-safe .btn').first().click(); await pg.locator('[data-tab=keys]').click(); await pg.locator('.ab-board').waitFor({ timeout: 8000 });
      if (await pg.locator('.ab-board').count()) { await pg.locator('.ab-board').scrollIntoViewIfNeeded(); await pg.waitForTimeout(500); await pg.keyboard.press('w'); for (let k = 0; k < 6; k++) { await pg.keyboard.press('g'); await pg.waitForTimeout(400); if (/:"G"/.test(JSON.stringify(await api('/api/store/bars')))) break; await pg.locator('.ab-board').scrollIntoViewIfNeeded(); } await until((x) => /:"G"/.test(x) && !/:"W"/.test(x), 'toets niet goed bewaard'); }
      await pg.locator('.ab-go .primary').click({ timeout: 20000 }); await pg.waitForSelector('.ab-stage.play', { timeout: 4000 }); await pg.locator('.ab-go .primary').click();
    } catch (e) { fail(`${where} #/bars`, String(e.message).slice(0, 160)); }
    try {
      await pg.locator('[data-tab=keys]').click(); await pg.locator('.ab-tip .btn.primary').click({ timeout: 15000 }); let ok = false; for (let k = 0; k < 40 && !ok; k++) { ok = /"keys"/.test(JSON.stringify(await api('/api/store/bars'))); if (!ok) await pg.waitForTimeout(150); }
      if (!ok) fail(`${where} #/bars`, 'handige toetsen niet bewaard');
      await pg.locator('.ab-tip .btn').last().click(); for (let k = 0; k < 40 && ok; k++) { ok = /"keys"/.test(JSON.stringify(await api('/api/store/bars'))); if (ok) await pg.waitForTimeout(150); }
      if (ok) fail(`${where} #/bars`, 'reset van de toetsen werkt niet');
    } catch (e) { fail(`${where} #/bars toetsen`, String(e.message).slice(0, 160)); }
    await api('/api/store/bars', { method: 'PUT', body: JSON.stringify({}) });
    // House planner: afvinken wat er staat wordt bewaard, en het level schuift de plattegrond mee
    current = 'house';
    await pg.goto(`${BASE}/#/house`);
    try {
      await pg.waitForSelector('.hp-top .hp-lv input', { timeout: 20000 }); await pg.locator('.hp-top .hp-lv input').fill('110');
      await pg.waitForSelector('.hp-map button', { timeout: 8000 }); if (await pg.locator('.hp-map button').count() < 25) fail(`${where} #/house`, 'plattegrond mist meubels'); await pg.locator('[data-tab=build]').click(); await pg.waitForSelector('.hp-build input', { timeout: 8000 });
      await pg.locator('.hp-build input').first().click(); let ok = false; for (let k = 0; k < 40 && !ok; k++) { ok = /Grandmaster portal nexus/.test(JSON.stringify(await api('/api/store/house'))); if (!ok) await pg.waitForTimeout(150); }
      if (!ok) fail(`${where} #/house`, 'vinkje niet bewaard');
      await pg.locator('[data-tab=plan]').click(); await pg.locator('#hp-plan .hp-seg .btn').nth(1).click(); await pg.waitForSelector('.hp-map.big .zone', { timeout: 5000 }); await pg.locator('[data-tab=build]').click(); await pg.waitForSelector('.hp-rooms details', { timeout: 5000 }); await pg.locator('[data-tab=tele]').click(); await pg.locator('.hp-steps input').first().click(); await pg.waitForSelector('.hp-steps input:checked', { timeout: 5000 });
      if (mobile) { const sw = await pg.evaluate(() => document.documentElement.scrollWidth); if (sw > 392) fail(`${where} #/house (per skill)`, `horizontaal scrollen (${sw}px breed)`); }
    } catch (e) { fail(`${where} #/house`, String(e.message).slice(0, 160)); }
    await api('/api/store/house', { method: 'PUT', body: JSON.stringify({}) });
  }
  await ctx.close();
}

// Eén onderdeel: E2E_PART=gear node tests/e2e.mjs. Zonder: alles achter elkaar. tests/run.mjs verdeelt ze over meerdere testservers.
const part = (n) => !process.env.E2E_PART || process.env.E2E_PART.split(',').includes(n);
const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH, args: ['--no-sandbox'] } : {});
try {
  if (part('api')) await apiChecks();
  // Het ontwerp dat iedereen standaard krijgt: alle pagina's, beide games, ook mobiel
  if (part('osrs')) await pages(browser, 'osrs', false);
  if (part('osrs-mobiel')) await pages(browser, 'osrs', true);
  if (part('rs3')) await pages(browser, 'rs3', false);
  if (part('rs3-mobiel')) await pages(browser, 'rs3', true);
  if (part('accounts')) await accountPages(browser);
  // Legacy layout, ook met een licht en een minimaal thema
  if (part('oud-osrs')) await pages(browser, 'osrs', false, { ui: 'v2', theme: 'ingame', base: 'dag' });
  if (part('oud-rs3')) await pages(browser, 'rs3', false, { ui: 'v2', theme: 'ingame', base: 'nacht' });
  if (part('oud-osrs-mobiel')) await pages(browser, 'osrs', true, { ui: 'v2', theme: 'ingame', base: 'nacht' });
  if (part('oud-rs3-mobiel')) await pages(browser, 'rs3', true, { ui: 'v2', theme: 'strak', base: 'schemer', accent: 'robijn' });
  // Kaart: elke lens heeft zijn eigen paneel, en een plek openen laat zien hoe je er komt
  await seed('rs3');
  if (part('kaart')) {
    const mp = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    mp.on('pageerror', (e) => fail('kaart', `JS-fout: ${String(e.message || e).slice(0, 200)}`));
    await mp.goto(`${BASE}/#/map`);
    for (const [l, sel] of [['Quests', '.ml[aria-label="Quests op de kaart"]'], ['Bosses', '.ml[aria-label="Bosses op de kaart"] .ml-row b'], ['Reizen', '.ml[aria-label="Reizen"]'], ['Alles', '.tk-layer'], ['Voor jou', '.ml[aria-label="Voor jou op de kaart"]'], ['Skilling', '.ml .ml-row']]) {
      await mp.click(`.tk-lens button:text-is("${l}")`, { timeout: 15000 }).catch(() => fail('kaart', `lens ${l} ontbreekt`));
      if (await mp.waitForSelector(sel, { timeout: 15000 }).catch(() => null) == null) fail('kaart', `lens ${l} toont niets`);
    }
    await mp.click('.ml .ml-row:not([disabled])').catch(() => {});
    if (await mp.waitForSelector('.tk-how .tk-opt', { timeout: 10000 }).catch(() => null) == null) fail('kaart', 'een skillplek openen toont geen route');
    await mp.goto(`${BASE}/#/bosses/mole`);
    if (await mp.waitForSelector('.pm-side li', { timeout: 15000 }).catch(() => null) == null) fail('kaart', 'boss heeft geen "Zo kom je er"');
    await mp.close();
  }
  // Twee apparaten tegelijk open: allebei een goal erbij, en allebei zien ze ze alle twee
  if (part('apparaten')) {
    await seed('rs3'); await put('goals', []);
    const open = async (width) => { const c = await browser.newContext({ viewport: { width, height: 900 } }), p = await c.newPage(); p.on('pageerror', (e) => fail('twee apparaten', `JS-fout: ${String(e.message || e).slice(0, 200)}`)); await p.goto(`${BASE}/#/skills/${width > 800 ? 'Mining' : 'Fishing'}`); await p.getByRole('button', { name: /goal/i }).first().waitFor({ timeout: 20000 }); return p; };
    const pc = await open(1440), tel = await open(390);
    await Promise.all([pc, tel].map((p) => p.getByRole('button', { name: /goal/i }).first().click()));
    await pc.waitForTimeout(2500);
    const got = ((await (await fetch(`${BASE}/api/store/goals`)).json()) || []).map((g) => g.skill).sort().join();
    if (got !== 'Fishing,Mining') fail('twee apparaten', `opgeslagen goals: ${got || 'geen'}`);
    for (const p of [pc, tel]) { await p.evaluate(() => { location.hash = '#/goals'; }); await p.waitForTimeout(1500); const t = await p.locator('body').innerText(); if (!t.includes('Mining') || !t.includes('Fishing')) fail('twee apparaten', 'een goal van het andere apparaat ontbreekt op het scherm'); await p.context().close(); }
    await put('goals', []);
  }
  // Dynamisch Overzicht: tegels, "niet vandaag", eigen plek per pagina, en de sfeer aan en uit
  if (part('overzicht')) {
    await seed('rs3'); await put('rs3log', {});
    const hp = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    hp.on('pageerror', (e) => fail('overzicht', `JS-fout: ${String(e.message || e).slice(0, 200)}`));
    const need = async (sel, what) => { if (await hp.waitForSelector(sel, { timeout: 15000 }).catch(() => null) == null) fail('overzicht', what); };
    const scene = () => hp.locator('.v3-place').getAttribute('data-scene');
    const saved = await api('/api/store/sessions'); await put('sessions', { active: null, history: [] });
    await hp.goto(`${BASE}/#/`); await hp.reload();
    await need('.v3-ideas button', 'geen tegels'); await need('.dp-row button', 'geen plan voor vandaag'); await hp.locator('.dp-row button').last().click(); if (!(await hp.locator('.dp-why dd').count())) fail('overzicht', 'een stap heeft geen reden'); await hp.waitForTimeout(2500);
    if (await hp.locator('.v3-ideas button').count() !== 4) fail('overzicht', 'er horen vier tegels te staan');
    const before = await scene(), title = await hp.textContent('.v3-lead h1');
    await hp.click('.v3-ideas button:not(.on)'); await hp.waitForTimeout(700);
    if (await scene() === before || await hp.textContent('.v3-lead h1') === title) fail('overzicht', 'een andere tegel verandert plek of titel niet');
    const name = await hp.textContent('.v3-ideas button.on b');
    await hp.click('.v3-lead button:text-is("Niet vandaag")'); await hp.waitForTimeout(700);
    if ((await hp.locator('.v3-ideas button b').allTextContents()).includes(name)) fail('overzicht', '"Niet vandaag" laat het idee staan');
    if (await hp.locator('.v3-place canvas').count() !== 1) fail('overzicht', 'geen deeltjes bij Beweging aan');
    await hp.goto(`${BASE}/#/bosses/kril`); await need('.v3-place[data-scene="boss:kril"]', 'een boss krijgt niet zijn eigen plek');
    await hp.goto(`${BASE}/#/skills/Magic`); await need('.v3-place[data-scene="skill:Magic"]', 'een skill krijgt niet zijn eigen plek');
    await hp.goto(`${BASE}/#/settings?deel=look`); await need('[aria-label="Beweging"]', 'geen schakelaar voor beweging');
    for (const l of ['Beweging', 'Seizoenen']) await hp.click(`[aria-label="${l}"]`);
    await hp.goto(`${BASE}/#/`); await need('.v3-place[data-season="uit"]', 'seizoenen gaan niet uit');
    if (await hp.locator('.v3-place canvas').count()) fail('overzicht', 'deeltjes blijven bij Beweging uit');
    await hp.close(); await put('sessions', saved.body || { active: null, history: [] });
  }
  // Wrapped als verhaal, Sessions als logboek, Titles als kleedkamer
  // Flips in stappen, watchlist in groepen en de echte kosten van een bond
  if (part('flips')) {
    await seed('rs3'); await put('journal', []); await put('watchgroups', { osrs: [], rs3: [] }); await put('watchlist', { osrs: [], rs3: [{ id: 4151, name: 'Abyssal whip', below: 5 }, { id: 536, name: 'Dragon bones' }] });
    const fp = await browser.newPage({ viewport: { width: 1440, height: 900 } }); fp.on('pageerror', (e) => fail('flips', `JS-fout: ${String(e.message || e).slice(0, 200)}`));
    const see = (sel, what) => fp.locator(sel).first().waitFor({ timeout: 15000 }).catch(() => fail('flips', what)), click = (name, exact = true) => fp.getByRole('button', { name, exact }).first().click({ timeout: 15000 }), store = async (k) => { await fp.waitForTimeout(900); return (await api(`/api/store/${k}`)).body; };
    await fp.goto(`${BASE}/#/ge?item=29492`); await see('.gd-facts dt:text-is("Tradeable maken")', 'bond: de 10% staat er niet'); const fx = await fp.locator('.gd-top').innerText(); if (!/13\.100\.000/.test(fx) || !/141\.800\.000/.test(fx) || !/geen GE-tax/.test(fx)) fail('flips', `bond rekent verkeerd: ${fx.slice(0, 300)}`);
    await click('Plan als flip'); await see('.fl-card .on:text-is("Gepland")', 'flip begint niet bij Gepland');
    await fp.getByLabel('Koop voor', { exact: true }).fill('120000000'); await fp.keyboard.press('Enter');
    for (const [b, on] of [['Koopbod geplaatst', 'Kopen'], ['Gekocht, nu verkopen', 'Verkopen']]) { await click(b); await see(`.fl-card .on:text-is("${on}")`, `stap ${on} komt niet`); }
    await click('Stap terug'); await see('.fl-card .on:text-is("Kopen")', 'stap terug werkt niet'); await click('Gekocht, nu verkopen'); await click('Verkocht'); await see('.fl table td:text-is("Bond")', 'klare flip staat niet in de lijst');
    { const j = (await store('journal'))?.[0]; if (j?.step !== 'done' || j.buy !== 120000000 || j.guide !== 131000000) fail('flips', `opgeslagen flip klopt niet: ${JSON.stringify(j)}`); }
    await fp.getByRole('button', { name: /^Watchlist/ }).first().click(); await click('+ Nieuwe groep'); await fp.locator('.wg form input').fill('Nachtflips'); await click('Maak groep'); await fp.getByRole('button', { name: /^Alles/ }).first().click();
    await fp.getByLabel('Groep van Abyssal whip').last().selectOption('Nachtflips'); await see('.wg-sec h3:has-text("Nachtflips")', 'groep staat niet in de lijst');
    { const w = (await store('watchlist'))?.rs3; if (w?.find((x) => x.id === 4151)?.g !== 'Nachtflips' || w.find((x) => x.id === 4151).below !== 5) fail('flips', `groep niet bewaard: ${JSON.stringify(w)}`); }
    await fp.getByRole('button', { name: /^Nachtflips/ }).first().click(); await click('Hernoem groep'); await fp.locator('.wg form input').fill('Dagflips'); await click('Hernoem'); await fp.waitForTimeout(300); if (await fp.locator('.gd-list > li').count() !== 1) fail('flips', 'hernoemde groep is leeg');
    await click('Verwijder groep'); { const w = (await store('watchlist'))?.rs3, g = (await api('/api/store/watchgroups')).body?.rs3; if (w?.length !== 2 || w.some((x) => x.g) || g?.length) fail('flips', `groep weghalen: ${JSON.stringify([w, g])}`); }
    await put('journal', []); await put('watchlist', { osrs: [], rs3: [] }); await fp.close();
  }
  if (part('logboek')) {
    await seed('rs3'); await put('rs3log', {});
    const F = JSON.parse(await fs.readFile(new URL('./fixtures/logbook.json', import.meta.url), 'utf8'));
    const saved = await api('/api/store/sessions'); await put('sessions', { active: null, history: F.history }); await put('advlog', { 'rs3:speler': F.log });
    const lp = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    lp.on('pageerror', (e) => fail('logboek', `JS-fout: ${String(e.message || e).slice(0, 200)}`));
    const need = async (sel, what) => { if (await lp.waitForSelector(sel, { timeout: 15000 }).catch(() => null) == null) fail('logboek', what); };
    await lp.goto(`${BASE}/#/wrapped`); await need('.wst-stage[data-chapter="begin"]', 'Wrapped begint niet');
    const n = await lp.locator('.wst-segs button').count(); if (n !== 9) fail('logboek', `Wrapped heeft ${n} hoofdstukken`);
    for (let k = 1; k < n; k++) { await lp.keyboard.press('ArrowRight'); await lp.waitForTimeout(150); const t = await lp.locator('.wst-stage').innerText(); if (/undefined|NaN|null/.test(t)) fail('logboek', `hoofdstuk ${k}: ${t.slice(0, 120)}`); }
    await need('.wst-stage[data-chapter="poster"]', 'Wrapped eindigt niet bij de poster');
    for (const [f, size] of [['Staand', '1080x1350'], ['Liggend', '1600x1000']]) {
      await lp.click(`.wst-pick button:text-is("${f}")`);
      const [d] = await Promise.all([lp.waitForEvent('download', { timeout: 30000 }).catch(() => null), lp.click('.wst-post .btn.primary')]);
      if (!d) { fail('logboek', `poster ${f} wordt niet opgeslagen`); continue; }
      const b = await fs.readFile(await d.path()); if (`${b.readUInt32BE(16)}x${b.readUInt32BE(20)}` !== size) fail('logboek', `poster ${f} heeft de verkeerde maat`);
      if (process.env.POSTER_DIR) await fs.writeFile(`${process.env.POSTER_DIR}/poster-${f}.png`, b);
      await lp.waitForTimeout(400);
    }
    await lp.goto(`${BASE}/#/sessions`); await need('.lb-line .ev', 'geen tijdlijn bij een sessie');
    const first = await lp.textContent('.lb-hero h1'); await lp.locator('.lb-board button').nth(6).click(); await lp.waitForTimeout(500);
    if (await lp.textContent('.lb-hero h1') === first) fail('logboek', 'een blok opent geen andere sessie');
    const before = (await api('/api/store/sessions')).body.history.length; await lp.click('.lb-hero .btn.ghost'); await lp.click('.lb-hero .btn.ghost'); await lp.waitForTimeout(1500);
    if ((await api('/api/store/sessions')).body.history.length !== before - 1) fail('logboek', 'verwijderen werkt niet');
    await lp.click('.lb-hero button:text-is("Start sessie")'); await need('.lb-hero[data-session="live"] .lb-time', 'een sessie start niet'); await lp.click('.lb-hero button:text-is("Stop sessie")'); await need('.lb-hero button:text-is("Start sessie")', 'een sessie stopt niet');
    await lp.goto(`${BASE}/#/titles`); await need('.tw-wear h1', 'geen title op je naam'); await lp.waitForTimeout(800);
    await lp.click('.tw-all .wst-pick button'); await need('.tw-all .tw-mine button', 'een groep toont geen titles');
    const old = await lp.textContent('.tw-wear h1'), other = lp.locator('.tw-all .tw-mine button[aria-pressed="false"]').first(); await other.click(); await lp.waitForTimeout(300);
    if (await lp.textContent('.tw-wear h1') === old) fail('logboek', 'een title passen werkt niet');
    await put('advlog', {}); await put('sessions', { active: null, history: [] });
    for (const r of ['wrapped', 'sessions']) { await lp.goto(`${BASE}/#/${r}`); await lp.reload(); await need('.empty, .lb-hero', `${r} zonder sessies is leeg`); }
    await lp.close(); await put('sessions', saved.body || { active: null, history: [] });
  }
  // Goals, Play now en Progress in het nieuwe ontwerp
  if (part('goals')) {
    const F = JSON.parse(await fs.readFile(new URL('./fixtures/logbook.json', import.meta.url), 'utf8'));
    const keep = {}; for (const k of ['goals', 'advlog', 'sessions', 'settings']) keep[k] = (await api(`/api/store/${k}`)).body;
    await put('settings', { ...keep.settings, game: 'rs3', ui: 'v3' }); await put('sessions', { active: null, history: F.history }); await put('advlog', { 'rs3:speler': F.log }); await put('goals', []);
    const gp = await browser.newPage({ viewport: { width: 1440, height: 900 } }); const errs = []; gp.on('pageerror', (e) => errs.push(e.message));
    const goals = async () => { await gp.waitForTimeout(1500); return (await api('/api/store/goals')).body || []; };
    await gp.goto(`${BASE}/#/goals`); await gp.getByRole('button', { name: 'Zelf iets kiezen' }).click(); await gp.locator('.gw-new button', { hasText: 'Magic' }).click(); await gp.locator('.gw-lvl input').fill('99'); await gp.getByRole('button', { name: 'Zet dit goal' }).click();
    if (!(await goals()).some((g) => g.type === 'skill' && g.skill === 'Magic' && g.level === 99)) fail('goals v3', 'skillgoal niet opgeslagen');
    await gp.getByRole('button', { name: 'Nieuw goal' }).click(); await gp.locator('.gw-dlg .wst-pick button', { hasText: 'Boss' }).click(); await gp.locator('.gw-new button').first().click();
    if (!(await goals()).some((g) => g.type === 'plan' && /^Versla /.test(g.title))) fail('goals v3', 'bossgoal niet opgeslagen');
    if (await gp.locator('.gw-wall button').count() !== 2) fail('goals v3', 'niet elk goal staat aan de muur');
    await gp.locator('.gw-wall button', { hasText: 'Magic 99' }).click(); if (await gp.locator('.gw-wall button[aria-pressed="true"]').getAttribute('aria-label').then((x) => !x.includes('Magic'))) fail('goals v3', 'kiezen werkt niet');
    await gp.getByRole('button', { name: 'Vink af' }).click(); if (!(await goals()).some((g) => g.skill === 'Magic' && g.doneAt)) fail('goals v3', 'afvinken werkt niet');
    await gp.goto(`${BASE}/#/play`); await gp.locator('.fm-strip > div').first().waitFor({ timeout: 30000 }); const n = await gp.locator('.fm-strip > div').count();
    await gp.locator('.fm-strip .tp button', { hasText: 'Weg' }).first().click(); await gp.waitForTimeout(400); await gp.locator('.fm-strip input').first().check(); if (!n || !(await gp.locator('.fm-strip .done').count())) fail('play v3', 'weg of gedaan werkt niet');
    for (const t of ['Questen', 'Bossen', 'Rustig', 'Geld verdienen']) { await gp.locator('.fm .wst-pick button', { hasText: t }).first().click(); await gp.waitForTimeout(300); if (!(await gp.locator('.fm-strip > div').count()) && !(await gp.locator('.fm-none').count())) fail('play v3', `leeg bij ${t}`); }
    // Zonder metingen: je laatste speeldag. Met metingen: hoe je dag, week of maand ging.
    const xh = (await api('/api/store/xphist')).body || {}; await gp.goto('about:blank'); await put('xphist', {});
    await gp.goto(`${BASE}/#/progress`); await gp.locator('.dw h1').waitFor({ timeout: 20000 }).catch(() => fail('progress v3', 'leeg zonder metingen')); if (!(await gp.locator('.dw-staat div').count())) fail('progress v3', 'je stand ontbreekt');
    { const sk = (await api('/api/rs3/player/Speler')).body?.skills || [], xp = Object.fromEntries(sk.filter((x) => x.name !== 'Overall').map((x) => [x.name, Math.round((x.xp || 0) * 0.97)])); await gp.goto('about:blank'); await put('xphist', { ...xh, 'rs3:speler': { hourly: [], daily: [{ d: new Date(Date.now() - 864e5).toISOString().slice(0, 10), t: Date.now() - 3 * 36e5, xp }] } }); }
    await gp.goto(`${BASE}/#/progress`); await gp.locator('.pd h1').waitFor({ timeout: 20000 });
    for (const t of ['Dag', 'Maand', 'Week']) { await gp.locator('.pd .wst-pick button', { hasText: t }).click(); await gp.waitForTimeout(200); if (!(await gp.locator('.pd h1').textContent())?.trim()) fail('progress v3', `geen conclusie bij ${t}`); }
    await gp.locator('.nx-more summary').click(); if (!(await gp.locator('.nx-more .rsp > *').count())) fail('progress v3', 'meer cijfers is leeg');
    if (errs.length) fail('today v3', errs[0]);
    await gp.close(); for (const k of Object.keys(keep)) await put(k, keep[k] ?? (k === 'goals' ? [] : {}));
  }
  // Gear, PvM en Quests in het nieuwe ontwerp
  if (part('gear')) {
    const F = JSON.parse(await fs.readFile(new URL('./fixtures/logbook.json', import.meta.url), 'utf8'));
    const keep = {}; for (const k of ['goals', 'advlog', 'settings', 'gear', 'rs3log']) keep[k] = (await api(`/api/store/${k}`)).body;
    await put('settings', { ...keep.settings, game: 'rs3', ui: 'v3' }); await put('advlog', { 'rs3:speler': F.log }); await put('goals', []); await put('gear', {}); await put('rs3log', {});
    const ap = await browser.newPage({ viewport: { width: 1440, height: 900 } }); const errs = []; ap.on('pageerror', (e) => errs.push(e.message));
    await ap.goto(`${BASE}/#/gear`); await ap.locator('.mq-info h1').waitFor({ timeout: 30000 });
    for (const t of ['Melee', 'Ranged', 'Magic', 'Hybrid', 'Power', 'Necromancy']) { await ap.locator('.mq .wst-pick button', { hasText: t }).first().click(); await ap.waitForTimeout(250); if (!(await ap.locator('.mq-info h1').textContent())) fail('gear v3', `leeg bij ${t}`); }
    if (!(await ap.locator('.mq-doll button').count())) fail('gear v3', 'geen slots'); await ap.locator('.mq-doll button:not(.leeg)').last().click();
    const own = await ap.locator('.mq-info h1').textContent(); await ap.locator('.mq-info button', { hasText: 'Dit heb ik' }).click(); await ap.waitForTimeout(1500);
    if (!(await api('/api/store/rs3log')).body?.['rs3:speler']?.own?.includes(own)) fail('gear v3', 'heb ik wordt niet bewaard');
    for (const [slot, item] of [['necklace', 'Amulet of fury (t)'], ['cape', 'Obsidian cape']]) {
      await ap.locator(`.mq-doll button[aria-label^="${slot}: kies"]`).click(); await ap.locator('.mq-choose input').fill(item.slice(0, 9)); await ap.locator('.mq-choose li button', { hasText: item }).click(); await ap.waitForTimeout(400);
      if ((await ap.locator('.mq-info h1').textContent()) !== item) fail('gear v3', `${item} kiezen werkt niet`);
    }
    await ap.waitForTimeout(1200); await ap.reload(); await ap.locator('.mq-doll button[aria-label="cape: Obsidian cape"]').waitFor({ timeout: 20000 }).catch(() => fail('gear v3', 'je cape is na herladen weg'));
    await ap.goto(`${BASE}/#/pvm`); await ap.locator('.hl-hall a').first().waitFor({ timeout: 20000 }); if (!(await ap.locator('.hl-run > div').count())) fail('pvm v3', 'geen laatste kills'); if (!(await ap.locator('.nx-more').count())) fail('pvm v3', 'log ontbreekt');
    await ap.goto(`${BASE}/#/quests`); await ap.locator('.qw-wall a').first().waitFor({ timeout: 20000 });
    for (const t of ['Binnen een half uur', 'Beste volgorde']) { await ap.locator('.qw .wst-pick button', { hasText: t }).click(); await ap.waitForTimeout(250); }
    await ap.getByRole('button', { name: 'Alle quests als lijst' }).click(); await ap.locator('.ql-row').first().waitFor({ timeout: 20000 });
    if ((await ap.locator('.ql-bar button').count()) !== 4) fail('questlijst', 'balk mist een vak');
    await ap.locator('.ql-row').first().click(); if (!(await ap.locator('.ql-open .btn.primary').count())) fail('questlijst', 'openklappen werkt niet');
    await ap.locator('.ql-sk button').first().click(); if (!(await ap.locator('.ql-say').count())) fail('questlijst', 'filter op skill werkt niet'); await ap.locator('.ql-say button').click();
    await ap.getByLabel('Volgorde').selectOption('kort'); await ap.getByLabel('Zoek een quest of serie').fill('zzzz'); if (await ap.locator('.ql-row').count()) fail('questlijst', 'zoeken werkt niet'); await ap.getByLabel('Zoek een quest of serie').fill('');
    await ap.getByRole('button', { name: 'Terug naar de beelden' }).click(); if (!(await ap.locator('.qw-wall a').count())) fail('quests v3', 'terug werkt niet');
    if (errs.length) fail('adventure v3', errs[0]);
    await ap.close(); for (const k of Object.keys(keep)) await put(k, keep[k] ?? (k === 'goals' ? [] : {}));
  }
  // Money making, Wealth en skill guide in het nieuwe ontwerp
  if (part('money')) {
    const keep = {}; for (const k of ['goals', 'settings', 'wealth']) keep[k] = (await api(`/api/store/${k}`)).body;
    await put('settings', { ...keep.settings, game: 'rs3', ui: 'v3' }); await put('goals', []);
    await put('wealth', { 'rs3:speler': { cash: 50e6, cashAt: Date.now() - 864e5, holdings: [], hist: [{ d: '2026-01-01', t: Date.now() - 7 * 864e5, total: 40e6, cash: 40e6, items: 0 }] } });
    const mp = await browser.newPage({ viewport: { width: 1440, height: 900 } }); const errs = []; mp.on('pageerror', (e) => errs.push(e.message));
    await mp.goto(`${BASE}/#/money`); await mp.locator('.pu h1').first().waitFor({ timeout: 30000 }); for (const t of ['Film erbij', 'Half opletten', 'Vol erin', 'Alles']) { await mp.locator('.pu > .wst-pick button', { hasText: t }).click(); await mp.waitForTimeout(250); }
    await mp.locator('.nx-more summary').last().click(); if (!(await mp.locator('.nx-more input[aria-label="Zoek methode"]').isVisible())) fail('money v3', 'lijst met eisen ontbreekt');
    await mp.goto(`${BASE}/#/wealth`); await mp.locator('.bk-top h1').waitFor({ timeout: 20000 }); await mp.waitForTimeout(1500); if (!/50M/.test(await mp.locator('.bk-top h1').textContent())) fail('wealth v3', 'verkeerd bedrag');
    await mp.locator('#va-more summary').click(); await mp.locator('#va-more input[aria-label="Je cash nu"]').fill('60m'); await mp.locator('#va-more button', { hasText: 'Opslaan' }).first().click(); await mp.waitForTimeout(1500);
    const bank = async () => (await api('/api/store/wealth')).body?.['rs3:speler'] || {};
    if ((await bank()).cash !== 60e6) fail('wealth v3', 'cash wordt niet bewaard');
    // Bank tellen met een screenshot van de wealth evaluator (hier nagetekend), dan een duur item apart en de prijscontrole
    {
      const rows = [['Backpack', 1284500], ['Worn equipment', 14310200], ['Bank', 46918740], ['Grand exchange offers', 2400000], ['Money pouch', 38204116]], sum = rows.reduce((t, r) => t + r[1], 0), en = (n) => n.toLocaleString('en-US');
      const ep = await browser.newPage({ viewport: { width: 420, height: 330 } });
      await ep.setContent(`<body style="margin:0;background:#0b1218;color:#e8dcc0;font:16px Arial;padding:14px"><b>Wealth Evaluator</b>${[...rows, ['Total', sum]].map(([n, x]) => `<div style="display:flex;justify-content:space-between;padding:6px 0"><span>${n}:</span><span>${en(x)}</span></div>`).join('')}</body>`);
      const png = await ep.screenshot(); await ep.close();
      await mp.locator('.bk-brief button').first().click(); await mp.locator('.bk-tel input[type=file]').setInputFiles({ name: 'bank.png', mimeType: 'image/png', buffer: png });
      await mp.locator('.bk-rows').waitFor({ timeout: 45000 }).catch(() => fail('bank v3', 'de screenshot wordt niet gelezen'));
      if (!/Klopt dit/.test(await mp.locator('.bk-tel h2').textContent())) fail('bank v3', 'de bedragen op de screenshot kloppen niet met het totaal');
      await mp.getByRole('button', { name: 'Klopt, opslaan' }).click(); await mp.waitForTimeout(1500); let bw = await bank();
      if (bw.cash !== 38204116 || bw.other !== sum - 38204116) fail('bank v3', `verkeerd geteld: ${bw.cash} en ${bw.other}`);
      const item = (await mp.evaluate(async () => { const m = await fetch('/api/rs3/prices/mapping', { headers: { 'x-tick': '1' } }).then((r) => r.json()); const a = m.data || m; return a.map((x) => x.name); }).catch(() => [])).find((n) => /^Abyssal whip$/.test(n)) || 'Abyssal whip';
      await mp.locator('.bk-form input[aria-label="Item"]').fill(item); await mp.locator('.bk-form button').click(); await mp.waitForTimeout(1500); bw = await bank();
      if (!bw.holdings?.length || !(bw.other < sum - 38204116)) fail('bank v3', 'een duur item gaat niet van de rest af');
      if (!bw.checks?.length) fail('bank v3', 'de prijs wordt niet naast de GE gelegd');
      await mp.locator('.bk-ge button', { hasText: 'Elk uur' }).click(); await mp.waitForTimeout(1200); if ((await api('/api/store/settings')).body?.priceHours !== 1) fail('bank v3', 'hoe vaak controleren wordt niet bewaard');
      await mp.locator('.bk-items li button').first().click(); await mp.waitForTimeout(1500); bw = await bank(); if (bw.holdings?.length || bw.other !== sum - 38204116) fail('bank v3', 'weghalen telt niet terug bij de rest');
    }
    // Calculators voor elke skill
    await mp.goto(`${BASE}/#/tools`); await mp.locator('.cq-zin select').waitFor({ timeout: 20000 });
    const all = await mp.locator('.cq-zin select option').allTextContents(); if (all.length !== 29) fail('tools v3', `${all.length} skills`);
    for (const k of all) { await mp.locator('.cq-zin select').selectOption(k); await mp.waitForTimeout(220); if (!(await mp.locator('.cq-keus button').count()) && !(await mp.locator('.cq .bk-tip').count()) && !/hebt het hoogste|Dat heb je al/.test(await mp.locator('.cq-nu').textContent())) fail('tools v3', `niks te zien bij ${k}`); }
    await mp.goto(`${BASE}/#/tools?skill=Mining`); await mp.waitForTimeout(500); if ((await mp.locator('.cq-zin select').inputValue()) !== 'Mining') fail('tools v3', 'de link vanaf een skill werkt niet');
    // Klein venster tijdens het trainen
    { const tp = await browser.newPage({ viewport: { width: 380, height: 420 } }); tp.on('pageerror', (e) => errs.push(e.message)); await tp.goto(`${BASE}/#/questmini/train%3AMining`); await tp.locator('.tm main h1').waitFor({ timeout: 20000 }).catch(() => fail('train mini', 'blijft leeg')); await tp.close(); }
    // Wiki zonder zoekterm, Goals en Progress zonder gegevens
    await mp.goto(`${BASE}/#/wiki`); await mp.locator('.wd-zoek input').waitFor({ timeout: 20000 }); if (!(await mp.locator('.wd-rij a, .wd-muur a').count())) fail('wiki v3', 'startpagina is leeg');
    await mp.locator('.wd-zoek input').fill('Abyssal whip'); await mp.locator('.wd-zoek button').click(); await mp.waitForTimeout(800); if (!/wiki\/|q=/.test(mp.url())) fail('wiki v3', 'zoeken doet niks');
    await mp.goto(`${BASE}/#/goals`); await mp.locator('.page h1').first().waitFor({ timeout: 20000 }); await mp.getByRole('button', { name: 'Doe ik' }).first().click({ timeout: 20000 }).catch(() => fail('goals v3', 'geen voorstellen zonder goals')); await mp.waitForTimeout(1500);
    if (!(await api('/api/store/goals')).body?.length) fail('goals v3', 'een voorstel wordt geen goal');
    await put('goals', []);
    await mp.goto(`${BASE}/#/skills/Necromancy`); await mp.locator('.sp-hero h1').waitFor({ timeout: 20000 }); if (!(await mp.locator('.sp-road .nu').count())) fail('skill v3', 'je plek op de weg ontbreekt');
    await mp.locator('.sp-hero button', { hasText: 'als goal' }).click(); await mp.waitForTimeout(1500); if (!(await api('/api/store/goals')).body?.some((g) => g.skill === 'Necromancy')) fail('skill v3', 'goal niet opgeslagen');
    if (errs.length) fail('money v3', errs[0]);
    await mp.close(); for (const k of Object.keys(keep)) await put(k, keep[k] ?? (k === 'goals' ? [] : {}));
  }
  // Settings, Unlocks, Clues en Achievements in het nieuwe ontwerp
  if (part('settings')) {
    await seed('rs3');
    const keep = {}; for (const k of ['goals', 'settings', 'pathway']) keep[k] = (await api(`/api/store/${k}`)).body;
    await put('settings', { ...keep.settings, game: 'rs3', ui: 'v3' }); await put('goals', []); await put('pathway', {});
    const up = await browser.newPage({ viewport: { width: 1440, height: 900 } }); const errs = []; up.on('pageerror', (e) => errs.push(e.message)); up.on('console', (m) => { if (/same key/.test(m.text())) errs.push(m.text()); });
    await up.goto(`${BASE}/#/settings`); await up.locator('.pf-hd h1').waitFor({ timeout: 20000 });
    for (const g of ['Uiterlijk', 'Geluid en meldingen', 'Levels en GE-tax', 'AI', 'Telefoon', 'Back-ups en updates', 'Account']) { await up.locator('.pf-grid nav button', { has: up.locator(`b:text-is("${g}")`) }).click(); if (!(await up.locator('.pf-pane h2').first().textContent()).includes(g)) fail('settings v3', `groep ${g} opent niet`); }
    await up.locator('.pf-hd input').fill('seizoen'); await up.locator('.pf-pane [aria-label="Seizoenen"]').click(); await up.waitForTimeout(1200);
    const st = (await api('/api/store/settings')).body; if (JSON.stringify(st) === JSON.stringify({ ...keep.settings, game: 'rs3', ui: 'v3' })) fail('settings v3', 'een gevonden instelling wordt niet bewaard');
    await up.goto(`${BASE}/#/ask`); await up.locator('.mind form input:enabled').waitFor({ timeout: 30000 }); await up.locator('.mind form input').fill('Kan ik Nex aan?'); await up.keyboard.press('Enter'); await up.locator('.mind .rest .nx').waitFor({ timeout: 15000 }).catch(() => fail('ask', 'geen antwoord op een vraag')); if (!/Nex/.test(await up.locator('.mind article h2').innerText())) fail('ask', 'het antwoord gaat niet over Nex');
    // Wat tick. zelf niet weet leest hij op de wiki, met de bron erbij; een kopje openen en doorvragen blijven bij die pagina
    const lees = async (q) => { const n = await up.locator('.mind article').count(); await up.locator('.mind form input').fill(q); await up.keyboard.press('Enter'); await up.locator('.mind article').nth(n).locator('.rest .ft').waitFor({ timeout: 15000 }).catch(() => fail('ask', `geen antwoord op ${q}`)); return up.locator('.mind article').nth(n).innerText(); };
    { const t = await lees('wat zijn de laatste questen dat ik heb gedaan?'); if (!/Dit zijn je laatste quests|Je laatste quest was/.test(t) || !/Plague's End/.test(t)) fail('ask', `laatste quests: ${t.slice(0, 200)}`); if (!/"base":\["/.test(JSON.stringify((await api('/api/store/seen')).body))) fail('ask', 'tick. onthoudt niet wanneer quests erbij kwamen'); }
    if (!/Double XP[\s\S]*RuneScape Wiki[\s\S]*twice the experience/.test(await lees('hoe werkt double xp'))) fail('ask', 'de wiki wordt niet gelezen');
    if (!/48 hours/.test(await lees('en hoe lang duurt dat?'))) fail('ask', 'doorvragen op een wiki-antwoord werkt niet');
    await up.locator('.mind-wk .nx button', { hasText: 'Tips' }).first().click(); await up.locator('.mind-wk .src b', { hasText: 'Tips' }).first().waitFor({ timeout: 15000 }).catch(() => fail('ask', 'een kopje van de wiki opent niet'));
    { const n = await up.locator('.mind article').count(); await up.locator('.mind form input').fill('hoe werkt double xp", en daarna "wanneer duurt dat 48 uur?'); await up.keyboard.press('Enter'); await up.waitForFunction((k) => document.querySelectorAll('.mind article .rest .ft').length >= k, n + 2, { timeout: 20000 }).catch(() => fail('ask', 'twee vragen in een zin worden niet allebei beantwoord')); }
    await lees('flurbel de zwompert kwakkel'); if (!((await api('/api/store/askmiss')).body || []).some((x) => /flurbel/.test(x.q)) && (await up.waitForTimeout(1500), !((await api('/api/store/askmiss')).body || []).some((x) => /flurbel/.test(x.q)))) fail('ask', 'een vraag zonder antwoord wordt niet bewaard');
    // Een gesprek overleeft het verversen van je account, ook als dat mislukt (viel om op mind.K)
    // Weg van de pagina en weer terug, met een antwoord vol quests in beeld: dit gaf "Cannot read properties of null (reading 'K')"
    await up.locator('.mind form input').fill('welke quests kan ik nu doen'); await up.keyboard.press('Enter'); await up.locator('.mind article:last-child li').first().waitFor({ timeout: 15000 });
    await up.evaluate(() => { location.hash = '#/goals'; }); await up.locator('.mind').waitFor({ state: 'detached', timeout: 10000 }); await up.evaluate(() => { location.hash = '#/ask'; }); await up.locator('.mind article li').first().waitFor({ timeout: 15000 }).catch(() => fail('ask', `terug op de pagina valt hij om: ${errs[0] || 'geen gesprek'}`)); await up.locator('.mind form input:enabled').waitFor({ timeout: 20000 }).catch(() => {});
    const vast = async (wat) => { await up.waitForTimeout(1500); if (!(await up.locator('.mind article h2').count()) || errs.length) fail('ask', `${wat}: het gesprek is weg ${errs[0] || ''}`); };
    await up.route(/\/api\/rs3\/player\//, async (r) => { await new Promise((ok) => setTimeout(ok, 700)); await r.continue(); }); await up.locator('.top button:has(svg)').last().evaluate(() => 0); await up.evaluate(() => window.dispatchEvent(new Event('focus')));
    for (const b of await up.locator('.top button[aria-label*="erver"], .top button[title*="erver"]').all()) await b.click({ timeout: 3000 }).catch(() => {}); await vast('tijdens verversen');
    await up.unroute(/\/api\/rs3\/player\//); await up.route(/\/api\/rs3\/player\//, (r) => r.fulfill({ status: 502, json: { error: 'stuk' } })); for (const b of await up.locator('.top button[aria-label*="erver"], .top button[title*="erver"]').all()) await b.click({ timeout: 3000 }).catch(() => {}); await vast('na een mislukte verversing'); await up.unroute(/\/api\/rs3\/player\//);
    // Dezelfde vragen via de zoekbalk bovenin, vanaf een andere pagina en vanaf Ask tick. zelf
    const zoek = async (q, re) => { const i = up.locator('.top .search input'); await i.click(); await i.fill(q); await up.waitForTimeout(700); await up.keyboard.press('Enter'); await up.waitForFunction((v) => document.querySelector('.mind article:last-child h3')?.textContent === v && document.querySelector('.mind article:last-child .rest .nx'), q, { timeout: 20000 }).catch(() => fail('zoekbalk', `geen antwoord op "${q}"`)); const h = await up.locator('.mind article:last-child h2').innerText().catch(() => ''); if (!re.test(h)) fail('zoekbalk', `"${q}" gaf: ${h}`); };
    await up.goto(`${BASE}/#/goals`); await up.locator('.page h1').first().waitFor({ timeout: 20000 });
    await zoek('xp farm mining', /Mining/); await zoek('welke lodestones moet ik nog', /lodestones/i); await zoek('drop table nex', /Droptabel van Nex/); await zoek('beste slayer master', /Slayer/);
    await up.locator('.top .search input').fill('Abyssal whip'); await up.waitForTimeout(1200); await up.keyboard.press('Enter'); await up.waitForTimeout(600); if (!/wiki/.test(up.url())) fail('zoekbalk', 'een itemnaam gaat niet meer naar de wiki');
    await up.goto(`${BASE}/#/ask`); await up.locator('.mind form input:enabled').waitFor({ timeout: 30000 });
    const vraag = async (q, css, wat) => { await up.locator('.mind form input').fill(q); await up.keyboard.press('Enter'); await up.locator(`.mind article:last-child ${css}`).first().waitFor({ timeout: 20000 }).catch(() => fail('ask', wat)); };
    await vraag("quest guide haunted mine", '.mind-gd ol.st li', 'geen stappen bij een quest guide');
    await vraag('zet mining 90 als doel', '.rest > .btn.primary', 'geen knop om een goal te zetten'); await up.locator('.mind article:last-child .rest > .btn.primary').click(); await up.waitForTimeout(1200); if (!(await api('/api/store/goals')).body?.some((g) => g.skill === 'Mining' && g.level === 90)) fail('ask', 'goal niet opgeslagen'); await put('goals', []);
    await up.goto(`${BASE}/#/radar`); await up.locator('.un-range').waitFor({ timeout: 30000 }); await up.locator('.un-route h2').first().waitFor({ timeout: 20000 });
    const t0 = await up.locator('.un-main h1').textContent(); await up.locator('.un-range').press('Home'); if (await up.locator('.un-main h1').textContent() === t0) fail('unlocks', 'de schuif doet niets');
    await up.locator('.un-range').press('End'); await up.locator('.un-main button', { hasText: 'als goal' }).click(); await up.waitForTimeout(1200); if (!(await api('/api/store/goals')).body?.length) fail('unlocks', 'goal niet opgeslagen');
    const step = await up.locator('.un-two h2').first().textContent(); await up.locator('.un-route button', { hasText: 'Gedaan' }).click(); await up.waitForTimeout(1200); if (await up.locator('.un-two h2').first().textContent() === step) fail('unlocks', '"Gedaan" gaat niet naar de volgende stap');
    await up.goto(`${BASE}/#/path`); await up.locator('.un-range').waitFor({ timeout: 20000 });
    await up.goto(`${BASE}/#/clues`); await up.locator('.cd textarea').fill('AN EARL'); await up.locator('.cd-ans').waitFor({ timeout: 20000 }).catch(() => fail('clues v3', 'anagram niet gevonden'));
    for (const [n, sel] of [['Een kaart', '.cd-maps'], ['Een kompas', '.cd-needle'], ['Een scan', '.cd-side select']]) { await up.click(`.cd .wst-pick button:text-is("${n}")`); if (await up.locator(sel).first().waitFor({ timeout: 5000 }).catch(() => 1) === 1) fail('clues v3', `${n} opent niet`); }
    await up.goto(`${BASE}/#/diaries`); await up.locator('.ar h1').waitFor({ timeout: 20000 });
    if (await up.locator('.ar-list input').count()) { const h = await up.locator('.ar h1').textContent(); await up.locator('.ar-list input').first().click(); await up.waitForTimeout(600); if (await up.locator('.ar h1').textContent() === h) fail('achievements v3', 'afvinken verandert niets'); await up.locator('.ar-list input').first().click(); await up.waitForTimeout(900); } else fail('achievements v3', 'geen rondje');
    if (errs.length) fail('settings en co v3', errs[0]);
    await up.close(); for (const k of Object.keys(keep)) await put(k, keep[k] ?? (k === 'goals' ? [] : {}));
  }
  // tick. beweegt mee: startscherm volgt je sessie, band na een level, verslag, voorgesteld goal, alle bosses op de ladder
  if (part('beweegt')) {
    const keep = {}; for (const k of ['goals', 'advlog', 'sessions', 'settings']) keep[k] = (await api(`/api/store/${k}`)).body;
    await seed('rs3'); const st = (await api('/api/store/settings')).body; await put('settings', { ...st, game: 'rs3', ui: 'v3' }); await put('goals', []);
    const lp = await browser.newPage({ viewport: { width: 1440, height: 900 } }); const errs = []; lp.on('pageerror', (e) => errs.push(e.message));
    const need = async (sel, what) => { if (await lp.waitForSelector(sel, { timeout: 20000 }).catch(() => null) == null) fail('beweegt mee', what); };
    await lp.goto(`${BASE}/#/`); await lp.reload(); await need('.v3-hero h1', 'geen startscherm');
    const pl = await lp.evaluate(() => fetch('/api/rs3/player/Speler', { headers: { 'x-tick': '1' } }).then((r) => r.json()));
    const now = Date.now(), iso = (m) => new Date(now - m * 60e3).toISOString(), me = Object.fromEntries((pl.skills || []).map((x) => [x.name, { level: x.level, xp: x.xp }]));
    const sk = 'Hunter', lv = me[sk].level, was = { ...me, [sk]: { level: lv - 3, xp: me[sk].xp - 9000 } };
    const kill = { type: 'rs_plog_npc_defeat', date: iso(4), text: 'I killed 7 Kalphite Queens.', details: '' }, up = { type: 'rs_plog_levelup_count', date: iso(3), text: `Levelled up ${sk}.`, details: `I levelled my ${sk} skill, I am now level ${lv}.` };
    const go = async (sessions, log) => { await lp.goto('about:blank'); await lp.waitForTimeout(300); /* een open venster doet mee met wat je opslaat */ await put('sessions', sessions); await put('advlog', { 'rs3:speler': log }); await lp.goto(`${BASE}/#/`); await lp.reload(); };
    const active = { game: 'rs3', rsn: 'Speler', startedAt: now - 40 * 60e3, snap: { skills: was, done: [], journalIds: [] } };
    await go({ active, history: [] }, [up]); await need('[data-act="skill"]', 'een skill trainen verandert het startscherm niet'); await need('.lv-strip .ok', 'geen strook met levels'); await need('.lv-band strong', 'geen band na een level');
    if (!(await lp.locator('.lv-band b').textContent())?.trim()) fail('beweegt mee', 'de band zegt niets');
    await go({ active: { ...active, snap: { ...active.snap, skills: me } }, history: [] }, [{ ...kill, date: iso(1) }]); await need('[data-act="boss"]', 'een boss verandert het startscherm niet'); await need('.v3-place[data-scene="boss:kq"]', 'de boss krijgt niet zijn eigen plek');
    if ((await lp.locator('.lv-n').textContent()) !== '7×') fail('beweegt mee', 'de teller klopt niet');
    const ses = { id: 'e2e', game: 'rs3', start: now - 60 * 60e3, end: now - 2 * 60e3, xp: 9000, levels: 3, quests: [], skills: [{ skill: sk, xp: 9000, from: lv - 3, to: lv }] };
    await go({ active: null, history: [ses] }, [kill, up]); await need('.lv-rep h1', 'geen verslag na afloop'); if ((await lp.locator('.lv-film li').count()) < 2) fail('beweegt mee', 'het verslag is leeg');
    const dl = lp.waitForEvent('download', { timeout: 30000 }).catch(() => null); await lp.getByRole('button', { name: 'Bewaar als plaatje' }).click(); if (!(await dl)) fail('beweegt mee', 'het plaatje wordt niet bewaard');
    await need('.lv-goals .nw', 'geen voorgesteld goal'); await lp.locator('.lv-goals .nw .primary').click(); await lp.waitForTimeout(1500);
    if (!((await api('/api/store/goals')).body || []).some((g) => g.type === 'skill' && g.skill === sk && g.level > lv)) fail('beweegt mee', 'het voorgestelde goal is niet opgeslagen');
    await lp.getByRole('button', { name: 'Wat nu?' }).click(); await need('.v3-ideas button', 'na het verslag komen de ideeën niet terug'); await lp.reload(); await need('.v3-ideas button', 'het verslag komt terug na sluiten');
    await lp.goto(`${BASE}/#/bosses`); await need('.bb-det h2', 'geen oordeel op de ladder'); if ((await lp.locator('.bb-cards button, .bb-names button, .bl-line > li').count()) !== 62) fail('bosses', 'niet alle bosses staan op de ladder');
    if (await lp.locator('.bb-names button').count()) { const t = lp.locator('.bb-names button').first(), n = (await t.evaluate((e) => e.firstChild.textContent)).trim(); await t.click(); if ((await lp.textContent('.bb-det h2')).trim() !== n) fail('bosses', 'een boss aanklikken opent hem niet'); }
    // Lodestones: kiezen, opslaan, en daarna de kaart met wat je nog kunt halen
    await put('lodestones', {}); await lp.goto(`${BASE}/#/lodestones`); await lp.reload(); await need('.lo-pick button', 'geen lodestones om te kiezen');
    for (const n of ['Taverley', 'Lumbridge']) await lp.click(`.lo-pick button:text-is("${n}")`); await lp.click('text=Klaar, dit zijn ze'); await need('.lo-list li', 'geen lijst met wat je nu kunt halen'); await lp.waitForTimeout(700);
    if ((await api('/api/store/lodestones')).body?.['rs3:speler']?.length !== 2) fail('lodestones', 'je keuze wordt niet bewaard');
    await lp.locator('.lo-list li', { hasText: 'Burthorpe' }).getByRole('button', { name: 'Heb ik' }).click(); await lp.waitForTimeout(700);
    if ((await api('/api/store/lodestones')).body?.['rs3:speler']?.length !== 3) fail('lodestones', '"Heb ik" wordt niet bewaard'); await put('lodestones', {});
    for (const b of ['ivar', 'croesus', 'mimic', 'gate', 'amascut']) { await lp.goto(`${BASE}/#/bosses/${b}`); await need('.bl-hero h1', `${b} opent niet`); await lp.waitForTimeout(500); }
    if (errs.length) fail('beweegt mee', errs[0]);
    await lp.close(); for (const k of Object.keys(keep)) await put(k, keep[k] ?? (k === 'goals' ? [] : {}));
  }
  // Quest helper: stappen afvinken, de hele quest, het kleine venster en de voortgang die bewaard blijft
  if (part('questhelper')) {
    await seed('rs3'); await put('questprog', {});
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const q = await ctx.newPage(), T = 'quest helper';
    q.on('pageerror', (e) => fail(T, `JS-fout: ${String(e.message || e).slice(0, 200)}`));
    const url = `${BASE}/#/quests/${encodeURIComponent('The Old Mill')}`;
    const at = async (pg, sel, re, what) => { const ok = await pg.waitForFunction(([s, r]) => new RegExp(r).test(document.querySelector(s)?.textContent || ''), [sel, re], { timeout: 12000 }).catch(() => null); if (!ok) fail(T, what); };
    await q.goto(url); await at(q, '.qh-hero p', '5 stappen', 'geen stappen gevonden');
    await q.click('.qh-pack button').catch(() => fail(T, 'geen spullen om af te vinken'));
    await q.click('.qh-hero .primary'); await at(q, '.qh-tx h1', 'Old Bramble', 'stap 1 opent niet');
    if (await q.locator('.qh-tx .qh-chat li').count() !== 2) fail(T, 'chatkeuzes kloppen niet');
    await q.keyboard.press('Enter'); await at(q, '.qh-k', 'Stap 2 van 5', 'Enter gaat niet naar de volgende stap');
    const m = await ctx.newPage(); m.on('pageerror', (e) => fail(T, `JS-fout klein venster: ${String(e.message || e).slice(0, 200)}`));
    await m.goto(`${BASE}/#/questmini/${encodeURIComponent('The Old Mill')}`); await at(m, '.qm header', 'Stap 2 van 5', 'klein venster begint niet op dezelfde stap');
    await m.click('.qm .primary'); await at(q, '.qh-k', 'Stap 3 van 5', 'het grote venster loopt niet mee met het kleine');
    await q.click('.qh-top button:text-is("Hele quest")'); await q.waitForSelector('.qh-all .ck');
    if (await q.locator('.qh-all .ck').count() !== 5 || await q.locator('.qh-all .ck[aria-pressed=true]').count() !== 2) fail(T, 'de hele quest klopt niet');
    await q.click('.qh-all .ck >> nth=4'); await q.click('.qh-gap .btn').catch(() => fail(T, 'geen vraag over de stappen ervoor'));
    await q.waitForTimeout(700);
    if (Object.values((await api('/api/store/questprog')).body || {})[0]?.['the old mill']?.d?.length !== 5) fail(T, 'de voortgang wordt niet bewaard');
    await ctx.close(); await put('questprog', {});
  }
  // Kleine kaart op de pagina zelf, en terug naar waar je was
  if (part('minikaart')) {
    const T = 'kaart en terug', w = await browser.newPage({ viewport: { width: 1280, height: 850 }, locale: 'nl-NL' }); w.on('pageerror', (e) => fail(T, String(e.message).slice(0, 160)));
    await w.goto(`${BASE}/#/bosses/jad`); await w.click('text=Kaart van binnen', { timeout: 15000 }).catch(() => fail(T, 'geen kaart van binnen bij Jad')); await w.waitForSelector('.mp', { timeout: 5000 }).catch(() => fail(T, 'de kleine kaart gaat niet open'));
    if (!/#\/bosses\/jad$/.test(w.url())) fail(T, 'je wordt van de pagina gestuurd');
    await w.keyboard.press('Escape'); if (await w.locator('.mp').count()) fail(T, 'Escape sluit de kaart niet');
    await w.goto(`${BASE}/#/titles`); await w.waitForTimeout(1500); await w.evaluate(() => window.scrollTo(0, 300)); await w.waitForTimeout(400); const was = await w.evaluate(() => window.scrollY);
    await w.evaluate(() => { window.location.hash = '/gear'; }); await w.waitForTimeout(1200); if (await w.evaluate(() => window.scrollY) > 2) fail(T, 'een nieuwe pagina begint niet bovenaan');
    await w.goBack(); await w.waitForTimeout(2200); const nu = await w.evaluate(() => window.scrollY); if (was < 50 || Math.abs(nu - was) > 4) fail(T, `terug op ${nu} in plaats van ${was}`);
    await w.close();
  }
  // Eerste start: naam zoeken, kiezen waar je zin in hebt en meteen op de goede pagina uitkomen; ook zonder account en in het Engels
  if (part('start')) {
    const T = 'eerste start', blank = () => put('settings', { ui: 'v3', seenVersion: '99.0.0' }), saved = async () => (await api('/api/store/settings')).body || {};
    const open = async (locale) => { const x = await browser.newPage({ viewport: { width: 1280, height: 850 }, locale }); x.on('pageerror', (e) => fail(T, String(e.message).slice(0, 160))); await x.goto(`${BASE}/`); await x.waitForSelector('.wl form input', { timeout: 9000 }).catch(() => fail(T, `het scherm verschijnt niet (${locale})`)); return x; };
    await blank(); await put('wealth', {});
    const e = await open('en-GB');
    if (!/RuneScape name/.test(await e.textContent('.wl h1'))) fail(T, 'een Engelse browser krijgt geen Engels');
    await e.click('.wl-lang button[lang=nl]'); await e.waitForSelector('.wl h1:has-text("Hoe heet je")', { timeout: 9000 }).catch(() => fail(T, 'wisselen naar Nederlands werkt niet'));
    await e.click('.wl-lang button[lang=en]'); await e.waitForSelector('.wl h1:has-text("RuneScape name")', { timeout: 9000 }).catch(() => fail(T, 'wisselen naar Engels werkt niet'));
    await e.click('.wl-skip:has-text("just started")'); await e.click('.wl .btn.primary'); await e.waitForSelector('.wl-kol button', { timeout: 15000 }).catch(() => fail(T, 'zonder account zijn er geen voorstellen'));
    await e.click('.wl-kol button >> nth=-1'); await e.click('.wl .btn.primary'); await e.waitForTimeout(1200);
    if (await e.locator('.wl').count()) fail(T, 'het scherm gaat niet dicht zonder account');
    { const s = await saved(); if (s.lang !== 'en' || !s.welcomed || s.rs3Name) fail(T, `zonder account klopt niet wat er bewaard is: ${JSON.stringify(s).slice(0, 160)}`); }
    for (const [r, re] of [['', /Good (morning|afternoon|evening|night)|Overview/], ['quests', /Quest route/], ['settings', /Appearance/], ['tools', /Calculators/]]) { await e.goto(`${BASE}/#/${r}`); await e.waitForTimeout(900); const t = await e.innerText('body'); if (!re.test(t) || /\b(je hebt|niet|Bekijk|Verder)\b/.test(t)) fail('engels', `#/${r}: nog Nederlands of leeg: ${(/.{0,40}\b(je hebt|niet|Bekijk|Verder)\b.{0,40}/.exec(t) || [''])[0]}`); }
    await e.close(); await blank();
    const w = await open('nl-NL'), need = (x, m) => w.waitForSelector(x, { timeout: 9000 }).catch(() => fail(T, m));
    await w.fill('.wl form input:not([type=radio])', 'Speler'); await w.click('.wl form .btn.primary');
    await need('.wl-sk li', 'je account komt niet in beeld'); await w.click('.wl .btn.primary'); await need('.wl-kol button', 'er zijn geen voorstellen');
    await w.click('.wl-kol button >> nth=-1'); await need('.wl-when', 'je keuze opent niet'); await w.click('.wl .btn.primary'); await w.waitForTimeout(1500);
    if (await w.locator('.wl').count()) fail(T, 'het scherm gaat niet dicht');
    { const s = await saved(); if (s.rs3Name !== 'Speler' || s.lang !== 'nl') fail(T, 'je naam of taal is niet bewaard'); }
    await w.goto(`${BASE}/#/questroute`); await need('.rw-film button', 'quest route toont geen quests'); await w.click('.rw .wst-pick button:text-is("Half uur")');
    await w.goto(`${BASE}/#/invention`); if (await w.locator('.iv-need input').count()) { await w.fill('.iv-need input', '40'); if (!/Koop/.test(await w.textContent('.iv-buy'))) fail('invention', 'geen boodschappenlijst'); }
    await w.close(); await seed('rs3');
  }
  // Boss prep: stijl kiezen, gear afvinken en een drop in je collection zetten blijft bewaard
  if (part('bossprep')) {
    await seed('rs3'); await put('rs3log', {}); await put('gear', {});
    const bp = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    bp.on('pageerror', (e) => fail('boss prep', `JS-fout: ${String(e.message || e).slice(0, 200)}`));
    const need = async (sel, what) => { if (await bp.waitForSelector(sel, { timeout: 15000 }).catch(() => null) == null) fail('boss prep', what); };
    const log = async () => { await bp.waitForTimeout(1500); return (await api('/api/store/rs3log')).body?.['rs3:speler'] || {}; };
    await bp.goto(`${BASE}/#/bosses/mole`);
    await need('.bp-verdict', 'geen oordeel'); await need('.bp-slot', 'geen pop met gear');
    await bp.click('.bp-dollnote .btn').catch(() => fail('boss prep', 'kan het voorstel niet afvinken'));
    if (!(await log()).own?.length) fail('boss prep', 'gear afvinken wordt niet bewaard');
    await bp.click('.bp-slot').catch(() => {}); await need('.bp-picklist input', 'de keuzelijst opent niet');
    await bp.click('.bp-styles button:not(.on):not([disabled])'); await bp.waitForTimeout(1500);
    if (!(await api('/api/store/gear')).body?.rs3?.bossStyle) fail('boss prep', 'gekozen stijl wordt niet bewaard');
    await bp.click('.bp-coll:not([disabled])').catch(() => fail('boss prep', 'geen collection log'));
    if ((await log()).coll?.[0] !== 'mole:Abyssal whip') fail('boss prep', 'collection wordt niet bewaard');
    await bp.goto(`${BASE}/#/bosses/hermod`); await bp.waitForSelector('.bp-verdict');
    if (await bp.locator('.bp-styles button[disabled]').count() !== 3) fail('boss prep', 'Hermod moet drie stijlen doorstrepen');
    await bp.goto(`${BASE}/#/bosses/collection`); await need('.bp-wall button', 'de collection-wand is leeg');
    await bp.click('#bp-cur button:text-is("Ik heb alles")').catch(() => fail('boss prep', 'knop voor een heel log ontbreekt'));
    if (await bp.waitForSelector('#bp-cur button:text-is("Toch niet alles")', { timeout: 5000 }).catch(() => null) == null) fail('boss prep', 'heel log afvinken werkt niet');
    await bp.click('#bp-cur button:text-is("Toch niet alles")').catch(() => {});
    await bp.waitForTimeout(400); await bp.click('#bp-cur .bp-coll:not([disabled])').catch(() => {});
    for (const t of ['Bijna compleet', 'Pets']) { await bp.click(`.bp-styles button:text-is("${t}")`); await need('.bp-coll', `filter ${t} is leeg`); }
    await bp.close();
  }
  if (part('schakelaar')) {
    await seed('rs3');
    const pg = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    await pg.goto(`${BASE}/#/`);
    // Standaard het nieuwe ontwerp; de schakelaar in Instellingen zet het oude aan, en de zijbalk brengt je terug
    if (await pg.waitForSelector('.v3-nav', { timeout: 8000 }).catch(() => null) == null) fail('ontwerp', 'het nieuwe ontwerp is niet de standaard');
    await pg.goto(`${BASE}/#/settings?deel=look`);
    await pg.click('[aria-label="Legacy layout"]');
    if (await pg.waitForSelector('aside.side', { timeout: 8000 }).catch(() => null) == null) fail('ontwerp', 'Legacy layout schakelt niet in');
    await pg.click('text=Naar het nieuwe ontwerp');
    if (await pg.waitForSelector('.v3-nav', { timeout: 8000 }).catch(() => null) == null) fail('ontwerp', 'kan niet terug naar het nieuwe ontwerp');
    await pg.close();
  }
} finally {
  await browser.close();
}
if (failures.length) {
  console.log(`\n${failures.length} probleem/problemen gevonden`);
  process.exit(1);
}
console.log('\n✓ Alles in orde');
