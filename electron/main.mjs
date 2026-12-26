// tick. desktop-app (Electron): start de lokale server in-process en toont hem in een eigen venster.
import { app, BrowserWindow, Tray, Menu, screen, shell, nativeImage, ipcMain, dialog, clipboard, ClipboardItem } from 'electron';
import updaterPkg from 'electron-updater';
import fs from 'node:fs/promises';
import { execFile } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { isAppUrl, backupDirFor, isClaudeUrl } from './urls.mjs';
import { toEnglish } from '../server/lang.js';

// Taal van het traymenu en de meldingen: volgt de app zelf, en tot die geladen is de taal van Windows
let uiLang = null;
const T = (s) => ((uiLang || (/^nl/i.test(app.getLocale()) ? 'nl' : 'en')) === 'en' ? toEnglish(s) : s);

const { autoUpdater } = updaterPkg;
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const RELEASES = 'https://github.com/yuus27/tick-rs/releases/latest';
// Auto-update werkt alleen in de geïnstalleerde versie (NSIS), niet in de portable .exe of bij desktop-testen
const CAN_UPDATE = () => app.isPackaged && !process.env.PORTABLE_EXECUTABLE_DIR;
const ROOT = path.resolve(__dirname, '..');
const ICON = path.join(ROOT, 'build', 'icon.png');
const TRAY = path.join(ROOT, 'build', 'tray.png');

// Zelfde naam als de geïnstalleerde app, zodat test- en installatieversie dezelfde datamap delen (%APPDATA%\\tick)
app.setName('tick');
// Draait tick. al? Dan stoppen we hier echt: zonder deze vlag startte een tweede server (op 5181) die de
// AI-koppeling naar zijn eigen poort liet wijzen en daarna afsloot.
const FIRST = app.requestSingleInstanceLock();
if (!FIRST) app.quit();
app.setAppUserModelId('nl.sensei.tick');

const USER = app.getPath('userData');
process.env.TICK_DATA_DIR = path.join(USER, 'data');
process.env.TICK_DESKTOP = '1';
// Gestart door de AI-koppeling (MCP-brug): alleen op de achtergrond in de tray, zonder venster
const START_HIDDEN = process.argv.includes('--hidden');

let win = null;
let mini = null; // klein venster van de quest helper
let tray = null;
let port = null;
let upd = { status: 'idle', version: null, progress: 0, error: null };

async function readJson(file, fallback) {
  try { return JSON.parse(await fs.readFile(file, 'utf8')); } catch { return fallback; }
}

// Eerste start: neem je data mee uit de browserversie (RSBuddy/data) als die naast de app staat.
async function migrate() {
  const target = process.env.TICK_DATA_DIR;
  try { await fs.access(target); return; } catch { /* nog niet aanwezig */ }
  await fs.mkdir(target, { recursive: true });
  // Bronnen: oudere testversie (%APPDATA%\\rsbuddy-tick) en de browserversie (RSBuddy/data)
  for (const src of [path.join(app.getPath('appData'), 'rsbuddy-tick', 'data'), path.join(ROOT, 'data')]) {
    try {
      const files = (await fs.readdir(src)).filter((f) => f.endsWith('.json'));
      if (!files.length) continue;
      for (const f of files) await fs.copyFile(path.join(src, f), path.join(target, f));
      break;
    } catch { /* bron bestaat niet */ }
  }
}

function show() {
  if (!win) return;
  if (win.isMinimized()) win.restore();
  win.show();
  win.focus();
}

async function createWindow() {
  const boundsFile = path.join(USER, 'window.json');
  const saved = await readJson(boundsFile, {});
  win = new BrowserWindow({
    width: saved.width || 1440,
    height: saved.height || 920,
    x: saved.x,
    y: saved.y,
    minWidth: 980,
    minHeight: 640,
    show: false,
    title: 'tick.',
    icon: ICON,
    backgroundColor: '#08090C',
    titleBarStyle: 'hidden',
    titleBarOverlay: { color: '#08090C', symbolColor: '#C4C9D1', height: 44 },
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      // Muziek mag starten zonder eerst te klikken (alleen als je hem zelf hebt aangezet)
      autoplayPolicy: 'no-user-gesture-required',
    },
  });
  win.webContents.on('did-finish-load', async () => { try { uiLang = await win.webContents.executeJavaScript('document.documentElement.lang'); refreshTray(); } catch { /* venster is al dicht */ } });
  if (saved.maximized) win.maximize();
  if (saved.onTop) win.setAlwaysOnTop(true, 'floating');
  win.once('ready-to-show', () => { if (!START_HIDDEN) win.show(); });

  const base = `http://localhost:${port}`;
  win.loadURL(base);
  // Externe links (wiki "↗", nieuwsposts) openen in je gewone browser
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//.test(url) && !isAppUrl(url, base)) shell.openExternal(url);
    return { action: 'deny' };
  });
  win.webContents.on('will-navigate', (e, url) => {
    if (!isAppUrl(url, base)) { e.preventDefault(); if (/^https?:\/\//.test(url)) shell.openExternal(url); }
  });
  win.webContents.on('before-input-event', (e, input) => {
    if (input.type !== 'keyDown') return;
    if (input.control && input.shift && input.key.toLowerCase() === 't') { toggleOnTop(); e.preventDefault(); }
    if (input.key === 'F5') { win.webContents.reload(); e.preventDefault(); }
    if (input.control && input.shift && input.key.toLowerCase() === 'i') { win.webContents.toggleDevTools(); e.preventDefault(); }
  });

  const save = async () => {
    if (!win) return;
    const b = win.getNormalBounds();
    await fs.writeFile(boundsFile, JSON.stringify({ ...b, maximized: win.isMaximized(), onTop: win.isAlwaysOnTop() })).catch(() => {});
  };
  win.on('close', save);
  win.on('closed', () => { win = null; mini?.close(); });
}

// Klein venster van de quest helper: altijd bovenop, ook boven een game in een randloos venster
async function openMini(title) {
  const t = String(title || '').slice(0, 200);
  if (!t || !port) return false;
  const base = `http://localhost:${port}`, url = `${base}/#/questmini/${encodeURIComponent(t)}`;
  if (mini) mini.destroy();
  const file = path.join(USER, 'quest-window.json'), saved = await readJson(file, {});
  // Staat de bewaarde plek nog op een scherm? (een losgekoppelde monitor mag het venster niet verstoppen)
  const seen = Number.isFinite(saved.x) && Number.isFinite(saved.y) && screen.getAllDisplays().some(({ workArea: a }) => saved.x + 80 > a.x && saved.x < a.x + a.width - 80 && saved.y >= a.y - 10 && saved.y < a.y + a.height - 60);
  const a = screen.getPrimaryDisplay().workArea, width = Math.min(720, Math.max(320, saved.width || 400));
  const w = new BrowserWindow({
    width, height: 360, x: seen ? saved.x : a.x + a.width - width - 24, y: seen ? saved.y : a.y + 24,
    minWidth: 320, minHeight: 160, frame: false, show: false, maximizable: false, minimizable: false, fullscreenable: false, skipTaskbar: true,
    title: `tick. ${t.replace(/^(train|bars):/, '')}`, icon: ICON, backgroundColor: '#0c1409',
    webPreferences: { preload: path.join(__dirname, 'preload.cjs'), contextIsolation: true, sandbox: true, nodeIntegration: false },
  });
  mini = w;
  w.setAlwaysOnTop(true, 'screen-saver');
  w.once('ready-to-show', () => w.showInactive());
  w.webContents.setWindowOpenHandler(({ url: u }) => { if (/^https?:\/\//.test(u) && !isAppUrl(u, base)) shell.openExternal(u); return { action: 'deny' }; });
  w.webContents.on('will-navigate', (e, u) => { if (!isAppUrl(u, base)) e.preventDefault(); });
  w.on('close', () => { const b = w.getBounds(); fs.writeFile(file, JSON.stringify({ x: b.x, y: b.y, width: b.width })).catch(() => {}); });
  w.on('closed', () => { if (mini === w) mini = null; });
  w.loadURL(url);
  return true;
}

function toggleOnTop() {
  if (!win) return false;
  const next = !win.isAlwaysOnTop();
  win.setAlwaysOnTop(next, 'floating');
  win.webContents.send('ontop', next);
  refreshTray();
  return next;
}

// ---------- updates via GitHub Releases ----------
function setUpd(patch) {
  upd = { ...upd, ...patch };
  win?.webContents.send('update', { ...upd, current: app.getVersion(), can: CAN_UPDATE() });
  refreshTray();
}
// GitHub geeft af en toe een tijdelijke fout (502/503/504, time-out). Dat is geen echte fout:
// stil een paar keer opnieuw proberen en pas daarna een begrijpelijke melding tonen.
const TRANSIENT = /\b5\d\d\b|timed? ?out|ETIMEDOUT|ECONNRESET|ECONNREFUSED|ENOTFOUND|EAI_AGAIN|net::ERR_|socket hang up/i;
let updRetrying = false;
const updError = (e) => {
  const msg = String(e?.message || e);
  if (TRANSIENT.test(msg)) return T(`GitHub reageert even niet (${(msg.match(/\b5\d\d\b/) || [T('geen verbinding')])[0]}). Probeer het over een paar minuten opnieuw; tick. zoekt ook zelf elke 4 uur.`);
  return msg.split('\n')[0].slice(0, 200);
};
async function checkUpdates(manual = false) {
  if (!CAN_UPDATE()) { if (manual) shell.openExternal(RELEASES); return; }
  const waits = [4000, 12000, 30000];
  for (let i = 0; ; i++) {
    try {
      updRetrying = i < waits.length;
      await autoUpdater.checkForUpdates();
      updRetrying = false;
      return;
    } catch (e) {
      if (i < waits.length && TRANSIENT.test(String(e?.message || e))) {
        setUpd({ status: 'checking', error: null });
        await new Promise((r) => setTimeout(r, waits[i]));
        continue;
      }
      updRetrying = false;
      setUpd({ status: 'error', error: updError(e) });
      return;
    }
  }
}
// Stil installeren (geen installatiewizard) en tick. daarna vanzelf weer openen.
// Alleen als tick. "voor alle gebruikers" is geïnstalleerd, vraagt Windows nog om toestemming (UAC).
const installNow = () => autoUpdater.quitAndInstall(true, true);

function setupUpdater() {
  if (!CAN_UPDATE()) return;
  // Niet via de GitHub-releasespagina (/releases/latest gaf vaak 504), maar rechtstreeks via de
  // downloadlink van de nieuwste release: die is veel betrouwbaarder. Zelfde bestanden (latest.yml + setup).
  autoUpdater.setFeedURL({ provider: 'generic', url: 'https://github.com/yuus27/tick-rs/releases/latest/download', useMultipleRangeRequest: false });
  autoUpdater.autoDownload = true;
  autoUpdater.autoInstallOnAppQuit = true;
  autoUpdater.on('checking-for-update', () => setUpd({ status: 'checking', error: null }));
  autoUpdater.on('update-available', (i) => setUpd({ status: 'downloading', version: i.version, progress: 0 }));
  autoUpdater.on('update-not-available', () => setUpd({ status: 'none' }));
  autoUpdater.on('download-progress', (p) => setUpd({ status: 'downloading', progress: Math.round(p.percent || 0) }));
  autoUpdater.on('error', (e) => { if (updRetrying && TRANSIENT.test(String(e?.message || e))) return; setUpd({ status: 'error', error: updError(e) }); });
  autoUpdater.on('update-downloaded', async (i) => {
    setUpd({ status: 'ready', version: i.version, progress: 100 });
    const r = await dialog.showMessageBox(win ?? undefined, {
      type: 'info', buttons: [T('Nu herstarten'), T('Later')], defaultId: 0, cancelId: 1,
      title: 'tick. update', message: T(`tick. ${i.version} staat klaar`),
      detail: T('Herstart nu: tick. werkt zichzelf op de achtergrond bij en opent daarna vanzelf weer. Of later: dan gebeurt het zodra je tick. afsluit. Je data blijft bewaard.'),
    });
    if (r.response === 0) installNow();
  });
  setTimeout(() => checkUpdates(), 6000);
  setInterval(() => checkUpdates(), 4 * 3600e3);
}
const updLabel = () => ({
  idle: T('Zoek naar updates'), none: T('Je hebt de nieuwste versie'), checking: T('Updates zoeken…'),
  downloading: T(`Update ${upd.version || ''} downloaden… ${upd.progress || 0}%`), ready: T(`Herstart voor ${upd.version}`), error: T('Update mislukt, opnieuw proberen'),
}[upd.status] || T('Zoek naar updates'));

function trayMenu() {
  return Menu.buildFromTemplate([
    { label: T('tick. openen'), click: show },
    { type: 'separator' },
    { label: T('Altijd bovenop (Ctrl+Shift+T)'), type: 'checkbox', checked: !!win?.isAlwaysOnTop(), click: toggleOnTop },
    { label: T('Start met Windows'), type: 'checkbox', checked: app.getLoginItemSettings().openAtLogin, click: (i) => app.setLoginItemSettings({ openAtLogin: i.checked }) },
    { label: 'Open in browser', click: () => shell.openExternal(`http://localhost:${port}`) },
    { label: T('Datamap openen'), click: () => shell.openPath(process.env.TICK_DATA_DIR) },
    { type: 'separator' },
    { label: T(`Versie ${app.getVersion()}`), enabled: false },
    CAN_UPDATE()
      ? { label: updLabel(), enabled: upd.status !== 'checking' && upd.status !== 'downloading', click: () => (upd.status === 'ready' ? installNow() : checkUpdates(true)) }
      : { label: T('Nieuwste versie op GitHub'), click: () => shell.openExternal(RELEASES) },
    { type: 'separator' },
    { label: T('Afsluiten'), click: () => app.quit() },
  ]);
}
function refreshTray() { if (tray) tray.setContextMenu(trayMenu()); }

function createTray() {
  tray = new Tray(nativeImage.createFromPath(TRAY));
  tray.setToolTip('tick.');
  tray.on('click', show);
  refreshTray();
}

ipcMain.handle('tick:ontop', () => toggleOnTop());
// Back-ups: een map kiezen (bijvoorbeeld in OneDrive) en de back-upmap openen
ipcMain.handle('tick:pickFolder', async () => {
  const r = await dialog.showOpenDialog(win, { title: T('Kies een map voor je back-ups'), properties: ['openDirectory', 'createDirectory'] });
  return r.canceled ? null : r.filePaths[0] || null;
});
ipcMain.handle('tick:openBackups', async (_e, which) => {
  let configuredDir = null;
  try { configuredDir = JSON.parse(await fs.readFile(path.join(process.env.TICK_DATA_DIR, 'backup.json'), 'utf8')).dir || null; } catch { /* geen eigen map */ }
  const dir = backupDirFor(which, { dataDir: process.env.TICK_DATA_DIR, configuredDir });
  await fs.mkdir(dir, { recursive: true }).catch(() => {});
  return shell.openPath(dir);
});
// Nieuw ontwerp: de vensterknoppen doorzichtig over het beeld in plaats van op een donker vlak (alleen Windows)
ipcMain.handle('tick:overlay', (_e, clear) => {
  try { win?.setTitleBarOverlay?.(clear === true ? { color: '#00000000', symbolColor: '#FFFFFF', height: 44 } : { color: '#08090C', symbolColor: '#C4C9D1', height: 44 }); } catch { /* geen overlay op dit systeem */ }
});
let shot = null;
ipcMain.handle('tick:shot', async () => {
  shot = win ? await win.webContents.capturePage() : null;
  if (!shot || shot.isEmpty()) { shot = null; return null; }
  return `data:image/jpeg;base64,${shot.resize({ width: 760 }).toJPEG(72).toString('base64')}`;
});
ipcMain.handle('tick:shot:copy', async () => {
  if (!shot) return false;
  await clipboard.write([new ClipboardItem({ 'image/png': new Blob([shot.toPNG()], { type: 'image/png' }) })]);
  return true;
});
ipcMain.handle('tick:quest', (_e, title) => openMini(title));
ipcMain.handle('tick:quest:close', () => { mini?.close(); });
ipcMain.handle('tick:quest:big', (_e, hash) => {
  if (win && /^#\/(?:quests|skills)\/[^/?#]+$/.test(String(hash))) win.webContents.executeJavaScript(`location.hash = ${JSON.stringify(String(hash))}`).catch(() => {});
  show();
  mini?.close();
});
ipcMain.handle('tick:quest:size', (_e, h) => {
  if (!mini || !Number.isFinite(h)) return;
  const b = mini.getBounds(), a = screen.getDisplayMatching(b).workArea, height = Math.round(Math.min(Math.max(h, 160), a.height - 20));
  if (Math.abs(b.height - height) > 1) mini.setBounds({ ...b, y: Math.max(a.y, Math.min(b.y, a.y + a.height - height)), height });
});
ipcMain.handle('tick:ontop:get', () => !!win?.isAlwaysOnTop());
// "Vraag AI": alleen een nieuwe chat in Claude of ChatGPT (zie isAiUrl), nooit een willekeurige URL van de pagina
ipcMain.handle('tick:openClaude', async (_e, url) => {
  if (!isClaudeUrl(url)) return false;
  await shell.openExternal(url);
  return true;
});
ipcMain.handle('tick:update:get', () => ({ ...upd, current: app.getVersion(), can: CAN_UPDATE() }));
ipcMain.handle('tick:update:check', () => checkUpdates(true));
ipcMain.handle('tick:update:install', () => { if (upd.status === 'ready') installNow(); });

app.on('second-instance', show);
app.on('window-all-closed', () => app.quit());

// ---------- draait het spel? (voor automatische sessies) ----------
// Elke 30 seconden de lijst met processen bekijken (Windows: tasklist). RS3 = rs2client.exe (de officiële client).
const GAME_PROCS = { rs3: ['rs2client.exe'] };
let games = { rs3: false, checked: false };
function pollGames() {
  if (process.platform !== 'win32') return;
  execFile('tasklist', ['/FO', 'CSV', '/NH'], { windowsHide: true, timeout: 15000, maxBuffer: 8 * 1024 * 1024 }, (err, out) => {
    if (err) return;
    const names = new Set(String(out).split(/\r?\n/).map((l) => (l.match(/^"([^"]+)"/) || [])[1]?.toLowerCase()).filter(Boolean));
    const next = { rs3: GAME_PROCS.rs3.some((n) => names.has(n)), checked: true };
    if (next.rs3 !== games.rs3 || !games.checked) { games = next; win?.webContents.send('games', games); }
  });
}
ipcMain.handle('tick:games:get', () => games);

// Start tick. niet, dan kan hij zich ook niet via het gewone scherm bijwerken. Daarom hier: is er een nieuwere versie, zet die er dan meteen op.
async function rescue() {
  if (!app.isPackaged) return;
  try {
    autoUpdater.setFeedURL({ provider: 'generic', url: 'https://github.com/yuus27/tick-rs/releases/latest/download', useMultipleRangeRequest: false });
    autoUpdater.on('error', () => {});
    autoUpdater.autoDownload = false;
    const found = await autoUpdater.checkForUpdates();
    if (!found?.isUpdateAvailable) return;
    await Promise.race([autoUpdater.downloadUpdate(), new Promise((_, no) => setTimeout(() => no(new Error('timeout')), 10 * 60_000))]);
    autoUpdater.quitAndInstall(true, true);
    await new Promise((r) => setTimeout(r, 15_000));
  } catch { /* dan blijft het bij de melding */ }
}

app.whenReady().then(async () => {
  if (!FIRST) return;
  try {
    await migrate();
    const { startServer } = await import(pathToFileURL(path.join(ROOT, 'server', 'index.js')).href);
    const r = await startServer({ port: 5180 });
    port = r.port;
    await createWindow();
    createTray();
    setupUpdater();
    pollGames();
    setInterval(pollGames, 30_000);
  } catch (e) {
    dialog.showErrorBox(T('tick. kon niet starten'), String(e?.message || e));
    await rescue();
    app.quit();
  }
});
