const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('voskDesktop', {
  isDesktop: true,
  platform: process.platform,
  electronMajor: Number.parseInt((process.versions.electron || '').split('.')[0] || '0', 10) || null,
  getAppUrl: () => ipcRenderer.invoke('vosk:get-app-url'),
  setAppUrl: (nextUrl) => ipcRenderer.invoke('vosk:set-app-url', nextUrl),
  retryConnect: () => ipcRenderer.invoke('vosk:retry-connect'),
  getVersion: () => ipcRenderer.invoke('vosk:get-version'),
  minimizeWindow: () => ipcRenderer.invoke('vosk:window-minimize'),
  toggleMaximizeWindow: () => ipcRenderer.invoke('vosk:window-toggle-maximize'),
  isWindowMaximized: () => ipcRenderer.invoke('vosk:window-is-maximized'),
  closeWindow: () => ipcRenderer.invoke('vosk:window-close'),
  onWindowMaximizedChange: (callback) => {
    if (typeof callback !== 'function') return () => {};
    const handler = (_event, isMaximized) => callback(Boolean(isMaximized));
    ipcRenderer.on('vosk:window-maximized-changed', handler);
    return () => ipcRenderer.removeListener('vosk:window-maximized-changed', handler);
  },
  isSplashRevealed: () => ipcRenderer.invoke('vosk:is-main-window-revealed'),
  onMainWindowRevealed: (callback) => {
    if (typeof callback !== 'function') return () => {};
    const handler = () => callback();
    ipcRenderer.on('vosk:main-window-revealed', handler);
    return () => ipcRenderer.removeListener('vosk:main-window-revealed', handler);
  },
  getUpdateStatus: () => ipcRenderer.invoke('vosk:get-update-status'),
  checkForUpdate: () => ipcRenderer.invoke('vosk:check-for-update'),
  installUpdate: (candidate) => ipcRenderer.invoke('vosk:install-update', candidate ?? null),
  dismissUpdate: () => ipcRenderer.invoke('vosk:dismiss-update'),
  onUpdateStatus: (callback) => {
    if (typeof callback !== 'function') return () => {};
    const handler = (_event, status) => callback(status);
    ipcRenderer.on('vosk:update-status', handler);
    return () => ipcRenderer.removeListener('vosk:update-status', handler);
  },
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
  getDisplaySources: () => ipcRenderer.invoke('vosk:get-display-sources'),
  selectDisplaySource: (payload) =>
    ipcRenderer.invoke('vosk:select-display-source', payload),
  clearDisplaySource: () => ipcRenderer.invoke('vosk:clear-display-source'),
  isWindowFocused: () => ipcRenderer.invoke('vosk:is-window-focused'),
  showNotification: (payload) =>
    ipcRenderer.invoke('vosk:show-notification', payload),
  onNotificationClick: (callback) => {
    if (typeof callback !== 'function') return () => {};
    const handler = (_event, payload) => callback(payload);
    ipcRenderer.on('vosk:notification-clicked', handler);
    return () => ipcRenderer.removeListener('vosk:notification-clicked', handler);
  },
  onNotificationReply: (callback) => {
    if (typeof callback !== 'function') return () => {};
    const handler = (_event, payload) => callback(payload);
    ipcRenderer.on('vosk:notification-reply', handler);
    return () => ipcRenderer.removeListener('vosk:notification-reply', handler);
  },
  getAutoLaunch: () => ipcRenderer.invoke('vosk:get-auto-launch'),
  setAutoLaunch: (enabled) =>
    ipcRenderer.invoke('vosk:set-auto-launch', Boolean(enabled)),
  onAutoLaunchChange: (callback) => {
    if (typeof callback !== 'function') return () => {};
    const handler = (_event, enabled) => callback(Boolean(enabled));
    ipcRenderer.on('vosk:auto-launch-changed', handler);
    return () => ipcRenderer.removeListener('vosk:auto-launch-changed', handler);
  },
  onNotificationMute: (callback) => {
    if (typeof callback !== 'function') return () => {};
    const handler = (_event, payload) => callback(payload);
    ipcRenderer.on('vosk:notification-mute', handler);
    return () => ipcRenderer.removeListener('vosk:notification-mute', handler);
  },
});
