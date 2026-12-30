const {
  app,
  BrowserWindow,
  Menu,
  Tray,
  desktopCapturer,
  ipcMain,
  nativeImage,
  session,
  shell,
} = require('electron');
const fs = require('fs');
const path = require('path');
const { createGameDetector } = require('./gameDetector.cjs');

const DEFAULT_APP_URL = 'https://cadence-pi-sage.vercel.app';
const LEGACY_APP_URLS = new Set([
  'https://ais-pre-vkvqsqxfjknubtcvci3nrg-588454772292.europe-west2.run.app',
]);
const DEV_APP_URL = 'http://localhost:3000';
const PARTITION = 'persist:voskchat';
const ALLOWED_PERMISSIONS = new Set([
  'media',
  'mediaKeySystem',
  'audioCapture',
  'videoCapture',
  'display-capture',
  'notifications',
  'clipboard-read',
  'clipboard-sanitized-write',
  'fullscreen',
  'speaker-selection',
]);

let mainWindow = null;
let tray = null;
let gameDetector = null;
let isQuitting = false;

function readConfigFile() {
  try {
    const raw = fs.readFileSync(path.join(__dirname, 'config.json'), 'utf8');
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function getUserOverridePath() {
  return path.join(app.getPath('userData'), 'server-url.json');
}

function sanitizeHttpUrl(candidate) {
  if (typeof candidate !== 'string') return null;
  const trimmed = candidate.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
    return parsed.toString().replace(/\/+$/, '');
  } catch {
    return null;
  }
}

function resolveAppUrl() {
  if (process.argv.includes('--dev')) {
    return DEV_APP_URL;
  }
  const envUrl = sanitizeHttpUrl(process.env.VOSKCHAT_APP_URL);
  if (envUrl) return envUrl;

  try {
    const overridePath = getUserOverridePath();
    if (fs.existsSync(overridePath)) {
      const parsed = JSON.parse(fs.readFileSync(overridePath, 'utf8'));
      const savedUrl = sanitizeHttpUrl(parsed?.appUrl);
      if (savedUrl && !LEGACY_APP_URLS.has(savedUrl)) return savedUrl;
    }
  } catch {
    // Ignore malformed override file
  }

  const config = readConfigFile();
  return sanitizeHttpUrl(config.appUrl) || DEFAULT_APP_URL;
}

function getOrigin(url) {
  try {
    return new URL(url).origin;
  } catch {
    return '';
  }
}

function getIconPath() {
  const ico = path.join(__dirname, 'build', 'icon.ico');
  const png = path.join(__dirname, 'build', 'icon.png');
  if (process.platform === 'win32' && fs.existsSync(ico)) return ico;
  if (fs.existsSync(png)) return png;
  return undefined;
}

function isSameAppOrigin(targetUrl, appUrl) {
  try {
    const t = new URL(targetUrl);
    const a = new URL(appUrl);
    return t.origin === a.origin;
  } catch {
    return false;
  }
}

function configurePermissions(appUrl) {
  const appSession = session.fromPartition(PARTITION);
  const trustedOrigin = getOrigin(appUrl);

  appSession.setPermissionRequestHandler((webContents, permission, callback, details) => {
    const requestUrl = details?.requestingUrl || webContents.getURL();
    const requestOrigin = getOrigin(requestUrl);
    const isTrusted = !requestOrigin || requestOrigin === trustedOrigin;
    callback(Boolean(isTrusted && ALLOWED_PERMISSIONS.has(permission)));
  });

  appSession.setPermissionCheckHandler((webContents, permission, requestingOrigin) => {
    const origin = requestingOrigin || getOrigin(webContents?.getURL() || '');
    const isTrusted = !origin || origin === trustedOrigin;
    return Boolean(isTrusted && ALLOWED_PERMISSIONS.has(permission));
  });

  appSession.setDisplayMediaRequestHandler(
    async (_request, callback) => {
      try {
        const sources = await desktopCapturer.getSources({
          types: ['screen', 'window'],
          thumbnailSize: { width: 320, height: 180 },
        });
        const primaryScreen =
          sources.find((s) => s.id.startsWith('screen:')) || sources[0];
        if (primaryScreen) {
          callback({ video: primaryScreen, audio: 'loopback' });
        } else {
          callback({});
        }
      } catch {
        callback({});
      }
    },
    { useSystemPicker: true }
  );
}

function loadOfflineFallback(win, appUrl, reason) {
  const query = {
    url: appUrl,
    reason: reason || 'Could not reach the Voskchat server.',
  };
  win.loadFile(path.join(__dirname, 'offline.html'), { query }).catch(() => undefined);
}

function loadLiveApp(win, appUrl) {
  if (!win || win.isDestroyed()) return;
  configurePermissions(appUrl);
  const appSession = session.fromPartition(PARTITION);
  // Clear only HTTP disk cache so newly deployed web updates load immediately
  // without logging the user out (cookies/localStorage/IndexedDB are preserved).
  appSession
    .clearCache()
    .catch(() => undefined)
    .finally(() => {
      if (!win || win.isDestroyed()) return;
      win.loadURL(appUrl).catch((err) => {
        loadOfflineFallback(win, appUrl, err?.message);
      });
    });
}

function createMainWindow() {
  const appUrl = resolveAppUrl();
  configurePermissions(appUrl);

  const iconPath = getIconPath();

  mainWindow = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 940,
    minHeight: 620,
    title: 'Voskchat',
    icon: iconPath,
    backgroundColor: '#0F111A',
    frame: false,
    titleBarStyle: process.platform === 'darwin' ? 'hiddenInset' : 'hidden',
    autoHideMenuBar: true,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      partition: PARTITION,
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: true,
    },
  });

  const emitWindowState = () => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send(
        'vosk:window-maximized-changed',
        mainWindow.isMaximized() || mainWindow.isFullScreen()
      );
    }
  };
  mainWindow.on('maximize', emitWindowState);
  mainWindow.on('unmaximize', emitWindowState);
  mainWindow.on('enter-full-screen', emitWindowState);
  mainWindow.on('leave-full-screen', emitWindowState);

  mainWindow.once('ready-to-show', () => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.show();
    }
  });

  mainWindow.on('close', (event) => {
    if (!isQuitting && tray) {
      event.preventDefault();
      mainWindow.hide();
    }
  });

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    const currentAppUrl = resolveAppUrl();
    if (isSameAppOrigin(url, currentAppUrl)) {
      return { action: 'allow' };
    }
    if (sanitizeHttpUrl(url)) {
      void shell.openExternal(url);
    }
    return { action: 'deny' };
  });

  mainWindow.webContents.on('will-navigate', (event, targetUrl) => {
    const currentAppUrl = resolveAppUrl();
    if (targetUrl.startsWith('file://')) return;
    if (!isSameAppOrigin(targetUrl, currentAppUrl)) {
      // Allow Firebase/Google/Supabase OAuth popups or redirects cleanly
      const host = (() => {
        try {
          return new URL(targetUrl).hostname.toLowerCase();
        } catch {
          return '';
        }
      })();
      const isAuthHost =
        host.endsWith('google.com') ||
        host.endsWith('firebaseapp.com') ||
        host.endsWith('supabase.co') ||
        host.endsWith('googleapis.com');
      if (!isAuthHost && sanitizeHttpUrl(targetUrl)) {
        event.preventDefault();
        void shell.openExternal(targetUrl);
      }
    }
  });

  mainWindow.webContents.on(
    'did-fail-load',
    (_event, errorCode, errorDescription, validatedURL, isMainFrame) => {
      if (!isMainFrame) return;
      // Ignore ERR_ABORTED (-3) caused by redirects
      if (errorCode === -3) return;
      if (validatedURL && validatedURL.startsWith('file://')) return;
      loadOfflineFallback(mainWindow, resolveAppUrl(), errorDescription);
    }
  );

  mainWindow.webContents.on('before-input-event', (event, input) => {
    if (input.type !== 'keyDown') return;
    const isReloadKey =
      input.key === 'F5' ||
      ((input.control || input.meta) && input.key.toLowerCase() === 'r');
    if (isReloadKey) {
      event.preventDefault();
      loadLiveApp(mainWindow, resolveAppUrl());
    }
  });

  loadLiveApp(mainWindow, appUrl);
}

function createTray() {
  const iconPath = getIconPath();
  if (!iconPath) return;

  const rawIcon = nativeImage.createFromPath(iconPath);
  const trayIcon =
    process.platform === 'win32'
      ? rawIcon
      : rawIcon.resize({ width: 18, height: 18 });

  tray = new Tray(trayIcon);
  tray.setToolTip('Voskchat');

  const menu = Menu.buildFromTemplate([
    {
      label: 'Open Voskchat',
      click: () => {
        if (!mainWindow) {
          createMainWindow();
          return;
        }
        if (mainWindow.isMinimized()) mainWindow.restore();
        mainWindow.show();
        mainWindow.focus();
      },
    },
    {
      label: 'Reload',
      click: () => {
        if (mainWindow && !mainWindow.isDestroyed()) {
          loadLiveApp(mainWindow, resolveAppUrl());
        }
      },
    },
    {
      label: 'Open in Browser',
      click: () => {
        void shell.openExternal(resolveAppUrl());
      },
    },
    { type: 'separator' },
    {
      label: 'Quit Voskchat',
      click: () => {
        isQuitting = true;
        app.quit();
      },
    },
  ]);

  tray.setContextMenu(menu);
  tray.on('double-click', () => {
    if (!mainWindow) {
      createMainWindow();
      return;
    }
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.show();
    mainWindow.focus();
  });
}

function registerIpc() {
  ipcMain.handle('vosk:window-minimize', () => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.minimize();
    }
    return true;
  });
  ipcMain.handle('vosk:window-toggle-maximize', () => {
    if (!mainWindow || mainWindow.isDestroyed()) return false;
    if (mainWindow.isFullScreen()) {
      mainWindow.setFullScreen(false);
      return false;
    }
    if (mainWindow.isMaximized()) {
      mainWindow.unmaximize();
      return false;
    }
    mainWindow.maximize();
    return true;
  });
  ipcMain.handle('vosk:window-is-maximized', () => {
    if (!mainWindow || mainWindow.isDestroyed()) return false;
    return mainWindow.isMaximized() || mainWindow.isFullScreen();
  });
  ipcMain.handle('vosk:window-close', () => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.close();
    }
    return true;
  });
  ipcMain.handle('vosk:get-app-url', () => resolveAppUrl());
  ipcMain.handle('vosk:get-version', () => app.getVersion());
  ipcMain.handle('vosk:get-game-activity', () =>
    gameDetector ? gameDetector.getActivity() : null
  );
  ipcMain.handle('vosk:get-activity-sharing', () =>
    gameDetector ? gameDetector.isEnabled() : true
  );
  ipcMain.handle('vosk:set-activity-sharing', (_event, enabled) =>
    gameDetector ? gameDetector.setEnabled(Boolean(enabled)) : false
  );
  ipcMain.handle('vosk:get-custom-games', () =>
    gameDetector ? gameDetector.getCustomGames() : {}
  );
  ipcMain.handle('vosk:add-custom-game', (_event, exeName, title) =>
    gameDetector
      ? gameDetector.addCustomGame(exeName, title)
      : { ok: false, error: 'Detector not ready.' }
  );
  ipcMain.handle('vosk:remove-custom-game', (_event, exeName) =>
    gameDetector
      ? gameDetector.removeCustomGame(exeName)
      : { ok: false, customGames: {} }
  );
  ipcMain.handle('vosk:retry-connect', () => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      loadLiveApp(mainWindow, resolveAppUrl());
    }
    return true;
  });
  ipcMain.handle('vosk:set-app-url', (_event, nextUrl) => {
    const clean = sanitizeHttpUrl(nextUrl);
    if (!clean) {
      return { ok: false, error: 'Please enter a valid http:// or https:// URL.' };
    }
    try {
      fs.writeFileSync(
        getUserOverridePath(),
        JSON.stringify({ appUrl: clean }, null, 2),
        'utf8'
      );
      if (mainWindow && !mainWindow.isDestroyed()) {
        loadLiveApp(mainWindow, clean);
      }
      return { ok: true, appUrl: clean };
    } catch (err) {
      return { ok: false, error: err?.message || 'Could not save server URL.' };
    }
  });
}

const gotSingleInstanceLock = app.requestSingleInstanceLock();
if (!gotSingleInstanceLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.show();
      mainWindow.focus();
    }
  });

  app.setAppUserModelId('com.voskchat.desktop');

  app.whenReady().then(() => {
    Menu.setApplicationMenu(null);
    gameDetector = createGameDetector({
      userDataDir: app.getPath('userData'),
      onChange: (activity) => {
        if (mainWindow && !mainWindow.isDestroyed()) {
          mainWindow.webContents.send('vosk:game-activity', activity);
        }
      },
    });
    registerIpc();
    createTray();
    createMainWindow();
    gameDetector.start();

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) {
        createMainWindow();
      } else if (mainWindow) {
        mainWindow.show();
      }
    });
  });

  app.on('before-quit', () => {
    isQuitting = true;
    if (gameDetector) {
      gameDetector.stop();
    }
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin' && isQuitting) {
      app.quit();
    }
  });
}
