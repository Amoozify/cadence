const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('voskDesktop', {
  isDesktop: true,
  platform: process.platform,
  getAppUrl: () => ipcRenderer.invoke('vosk:get-app-url'),
  setAppUrl: (nextUrl) => ipcRenderer.invoke('vosk:set-app-url', nextUrl),
  retryConnect: () => ipcRenderer.invoke('vosk:retry-connect'),
  getVersion: () => ipcRenderer.invoke('vosk:get-version'),
  getGameActivity: () => ipcRenderer.invoke('vosk:get-game-activity'),
  onGameActivity: (callback) => {
    if (typeof callback !== 'function') return () => {};
    const handler = (_event, activity) => callback(activity ?? null);
    ipcRenderer.on('vosk:game-activity', handler);
    return () => ipcRenderer.removeListener('vosk:game-activity', handler);
  },
  getActivitySharing: () => ipcRenderer.invoke('vosk:get-activity-sharing'),
  setActivitySharing: (enabled) =>
    ipcRenderer.invoke('vosk:set-activity-sharing', Boolean(enabled)),
  getCustomGames: () => ipcRenderer.invoke('vosk:get-custom-games'),
  addCustomGame: (exeName, title) =>
    ipcRenderer.invoke('vosk:add-custom-game', exeName, title),
  removeCustomGame: (exeName) =>
    ipcRenderer.invoke('vosk:remove-custom-game', exeName),
});
