// Minimale, veilige brug tussen de app en het Electron-venster.
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('tick', {
  desktop: true,
  toggleOnTop: () => ipcRenderer.invoke('tick:ontop'),
  isOnTop: () => ipcRenderer.invoke('tick:ontop:get'),
  overlay: (clear) => ipcRenderer.invoke('tick:overlay', clear === true),
  pickFolder: () => ipcRenderer.invoke('tick:pickFolder'),
  openBackups: (dir) => ipcRenderer.invoke('tick:openBackups', dir),
  // Opent een nieuwe chat in Claude (web of desktopapp); de hoofdkant controleert de link
  openClaude: (url) => ipcRenderer.invoke('tick:openClaude', url),
  // Quest helper: klein venster dat boven je game blijft
  questMini: (title) => ipcRenderer.invoke('tick:quest', String(title || '')),
  questBig: (hash) => ipcRenderer.invoke('tick:quest:big', String(hash || '')),
  questSize: (h) => ipcRenderer.invoke('tick:quest:size', Number(h) || 0),
  questClose: () => ipcRenderer.invoke('tick:quest:close'),
  // Klopt dit niet?: foto van het venster (een kleine versie voor in beeld), en de grote naar het klembord
  shot: () => ipcRenderer.invoke('tick:shot'),
  shotCopy: () => ipcRenderer.invoke('tick:shot:copy'),
  update: {
    get: () => ipcRenderer.invoke('tick:update:get'),
    check: () => ipcRenderer.invoke('tick:update:check'),
    install: () => ipcRenderer.invoke('tick:update:install'),
    on: (cb) => {
      const h = (_e, v) => cb(v);
      ipcRenderer.on('update', h);
      return () => ipcRenderer.removeListener('update', h);
    },
  },
  // Draait het spel? { rs3: true|false, checked } — voor automatische sessies
  games: {
    get: () => ipcRenderer.invoke('tick:games:get'),
    on: (cb) => {
      const h = (_e, v) => cb(v);
      ipcRenderer.on('games', h);
      return () => ipcRenderer.removeListener('games', h);
    },
  },
  onOnTop: (cb) => {
    const h = (_e, v) => cb(!!v);
    ipcRenderer.on('ontop', h);
    return () => ipcRenderer.removeListener('ontop', h);
  },
});
