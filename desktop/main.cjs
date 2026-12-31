const {
  app,
  BrowserWindow,
  Menu,
  Tray,
  desktopCapturer,
  ipcMain,
  nativeImage,
  screen,
  session,
  shell,
} = require('electron');
const { spawn } = require('child_process');
const fs = require('fs');
const http = require('http');
const https = require('https');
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

const SPLASH_MIN_VISIBLE_MS = 2200;
const SPLASH_MAX_WAIT_MS = 12000;
const UPDATE_CHECK_DELAY_MS = 4000;
const UPDATE_CHECK_INTERVAL_MS = 5 * 60 * 1000;
const GITHUB_LATEST_RELEASE_API =
  'https://api.github.com/repos/Amoozify/cadence/releases/latest';

let mainWindow = null;
let splashWindow = null;
let splashShownAt = 0;
let splashRevealTimer = null;
let splashFallbackTimer = null;
let mainWindowRevealed = false;
let mainContentReady = false;
let updateCheckDelayTimer = null;
let updateCheckInterval = null;
let isDownloadingUpdate = false;
let dismissedUpdateVersion = null;
let updateState = {
  state: 'idle',
  currentVersion: null,
  version: null,
  name: null,
  size: null,
  url: null,
  progress: 0,
  received: 0,
  total: 0,
  error: null,
};
let tray = null;
let gameDetector = null;
let isQuitting = false;
let toastWindow = null;
let toastWindowReady = false;
let toastPendingPayloads = [];
let toastItems = new Map();
const TOAST_WIDTH = 340;
const TOAST_CARD_HEIGHT = 74;
const TOAST_GAP = 8;
const TOAST_PADDING = 16;
const TOAST_MAX_STACK = 4;
const TOAST_DURATION_MS = 6000;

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

function clearSplashTimers() {
  if (splashRevealTimer) {
    clearTimeout(splashRevealTimer);
    splashRevealTimer = null;
  }
  if (splashFallbackTimer) {
    clearTimeout(splashFallbackTimer);
    splashFallbackTimer = null;
  }
}

function closeSplashWindow() {
  if (splashWindow && !splashWindow.isDestroyed()) {
    splashWindow.destroy();
  }
  splashWindow = null;
}

function revealMainWindow() {
  if (mainWindowRevealed) return;
  mainWindowRevealed = true;
  clearSplashTimers();

  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.show();
    mainWindow.focus();
    mainWindow.webContents.send('vosk:main-window-revealed');
  }

  // Keep splash alive for one brief beat so the main window paints over it cleanly.
  setTimeout(() => {
    closeSplashWindow();
  }, 120);

  scheduleDesktopUpdateChecks();
}

function normalizeVersionTag(raw) {
  if (typeof raw !== 'string') return '';
  return raw.trim().replace(/^v/i, '');
}

function parseSemver(raw) {
  const clean = normalizeVersionTag(raw);
  const match = clean.match(/^(\d+)(?:\.(\d+))?(?:\.(\d+))?/);
  if (!match) return null;
  return [
    Number.parseInt(match[1] || '0', 10) || 0,
    Number.parseInt(match[2] || '0', 10) || 0,
    Number.parseInt(match[3] || '0', 10) || 0,
  ];
}

function isNewerVersion(candidate, current) {
  const a = parseSemver(candidate);
  const b = parseSemver(current);
  if (!a || !b) return false;
  for (let i = 0; i < 3; i += 1) {
    if (a[i] > b[i]) return true;
    if (a[i] < b[i]) return false;
  }
  return false;
}

function isAllowedUpdateUrl(urlStr, appUrl) {
  try {
    const parsed = new URL(urlStr);
    const host = parsed.hostname.toLowerCase();
    if (parsed.protocol === 'https:') {
      if (
        host === 'github.com' ||
        host.endsWith('.githubusercontent.com') ||
        host === 'api.github.com'
      ) {
        return true;
      }
      const appOrigin = getOrigin(appUrl);
      return Boolean(appOrigin && parsed.origin === appOrigin);
    }
    if (parsed.protocol === 'http:' && (host === 'localhost' || host === '127.0.0.1')) {
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

function getUpdateSnapshot() {
  return {
    ...updateState,
    currentVersion: app.getVersion(),
    dismissed:
      Boolean(updateState.version) &&
      dismissedUpdateVersion === updateState.version,
  };
}

function broadcastUpdateState(patch) {
  updateState = {
    ...updateState,
    ...patch,
    currentVersion: app.getVersion(),
  };
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('vosk:update-status', getUpdateSnapshot());
  }
}

function fetchJsonWithRedirects(urlStr, headers = {}, redirectsLeft = 5) {
  return new Promise((resolve, reject) => {
    let parsed;
    try {
      parsed = new URL(urlStr);
    } catch (err) {
      reject(err);
      return;
    }
    const client = parsed.protocol === 'https:' ? https : http;
    const req = client.get(
      parsed,
      {
        headers: {
          Accept: 'application/json',
          'User-Agent': 'Voskchat-Desktop-Updater',
          ...headers,
        },
        timeout: 10000,
      },
      (res) => {
        const status = res.statusCode || 0;
        if (
          status >= 300 &&
          status < 400 &&
          res.headers.location &&
          redirectsLeft > 0
        ) {
          res.resume();
          const nextUrl = new URL(res.headers.location, parsed).toString();
          fetchJsonWithRedirects(nextUrl, headers, redirectsLeft - 1)
            .then(resolve)
            .catch(reject);
          return;
        }
        if (status < 200 || status >= 300) {
          res.resume();
          reject(new Error(`Update server returned HTTP ${status}`));
          return;
        }
        let body = '';
        res.setEncoding('utf8');
        res.on('data', (chunk) => {
          body += chunk;
          if (body.length > 2 * 1024 * 1024) {
            req.destroy(new Error('Update metadata too large.'));
          }
        });
        res.on('end', () => {
          try {
            resolve(JSON.parse(body));
          } catch (err) {
            reject(err);
          }
        });
      }
    );
    req.on('timeout', () => {
      req.destroy(new Error('Update check timed out.'));
    });
    req.on('error', reject);
  });
}

function pickExeAssetFromRelease(release) {
  if (!release || release.draft || !Array.isArray(release.assets)) return null;
  const exes = release.assets.filter(
    (asset) =>
      typeof asset?.name === 'string' &&
      typeof asset?.browser_download_url === 'string' &&
      asset.name.toLowerCase().endsWith('.exe')
  );
  if (exes.length === 0) return null;
  return exes.find((a) => /setup/i.test(a.name)) || exes[0];
}

async function fetchLatestDesktopReleaseInfo() {
  const appUrl = resolveAppUrl();
  try {
    const meta = await fetchJsonWithRedirects(`${appUrl}/api/desktop/download?meta=1`);
    if (meta && meta.available && meta.url && meta.version) {
      return {
        url: String(meta.url),
        version: String(meta.version),
        name: String(meta.name || 'Voskchat-Setup.exe'),
        size: typeof meta.size === 'number' ? meta.size : null,
      };
    }
  } catch {
    // Fall through to direct GitHub Releases check
  }

  try {
    const release = await fetchJsonWithRedirects(GITHUB_LATEST_RELEASE_API, {
      Accept: 'application/vnd.github+json',
    });
    const asset = pickExeAssetFromRelease(release);
    if (asset && release.tag_name) {
      return {
        url: String(asset.browser_download_url),
        version: String(release.tag_name),
        name: String(asset.name || 'Voskchat-Setup.exe'),
        size: typeof asset.size === 'number' ? asset.size : null,
      };
    }
  } catch {
    // Offline or no releases yet
  }
  return null;
}

async function checkForDesktopUpdate() {
  if (isDownloadingUpdate || updateState.state === 'installing') {
    return getUpdateSnapshot();
  }
  const currentVersion = app.getVersion();
  const latest = await fetchLatestDesktopReleaseInfo();
  const appUrl = resolveAppUrl();

  if (
    latest &&
    isNewerVersion(latest.version, currentVersion) &&
    isAllowedUpdateUrl(latest.url, appUrl)
  ) {
    broadcastUpdateState({
      state: 'available',
      version: latest.version,
      name: latest.name,
      size: latest.size,
      url: latest.url,
      progress: 0,
      received: 0,
      total: latest.size || 0,
      error: null,
    });
  } else if (updateState.state !== 'error') {
    broadcastUpdateState({
      state: 'up-to-date',
      version: latest?.version || currentVersion,
      name: null,
      size: null,
      url: null,
      progress: 0,
      received: 0,
      total: 0,
      error: null,
    });
  }
  return getUpdateSnapshot();
}

function downloadFileWithRedirects(
  urlStr,
  destPath,
  appUrl,
  onProgress,
  redirectsLeft = 6
) {
  return new Promise((resolve, reject) => {
    if (!isAllowedUpdateUrl(urlStr, appUrl)) {
      reject(new Error('Blocked untrusted update URL.'));
      return;
    }
    const parsed = new URL(urlStr);
    const client = parsed.protocol === 'https:' ? https : http;
    const req = client.get(
      parsed,
      {
        headers: { 'User-Agent': 'Voskchat-Desktop-Updater' },
        timeout: 60000,
      },
      (res) => {
        const status = res.statusCode || 0;
        if (
          status >= 300 &&
          status < 400 &&
          res.headers.location &&
          redirectsLeft > 0
        ) {
          res.resume();
          const nextUrl = new URL(res.headers.location, parsed).toString();
          downloadFileWithRedirects(
            nextUrl,
            destPath,
            appUrl,
            onProgress,
            redirectsLeft - 1
          )
            .then(resolve)
            .catch(reject);
          return;
        }
        if (status < 200 || status >= 300) {
          res.resume();
          reject(new Error(`Download failed (HTTP ${status}).`));
          return;
        }

        const total = Number.parseInt(String(res.headers['content-length'] || '0'), 10) || 0;
        let received = 0;
        let lastEmit = 0;
        const fileStream = fs.createWriteStream(destPath);

        res.on('data', (chunk) => {
          received += chunk.length;
          const now = Date.now();
          if (now - lastEmit >= 120 || (total > 0 && received >= total)) {
            lastEmit = now;
            onProgress(received, total);
          }
        });

        res.pipe(fileStream);

        fileStream.on('finish', () => {
          fileStream.close(() => {
            if (received < 100 * 1024) {
              fs.unlink(destPath, () => undefined);
              reject(new Error('Downloaded installer looks incomplete.'));
              return;
            }
            resolve({ destPath, received });
          });
        });

        fileStream.on('error', (err) => {
          fs.unlink(destPath, () => undefined);
          reject(err);
        });
      }
    );

    req.on('timeout', () => {
      req.destroy(new Error('Download timed out.'));
    });
    req.on('error', (err) => {
      fs.unlink(destPath, () => undefined);
      reject(err);
    });
  });
}

async function downloadAndInstallUpdate() {
  if (isDownloadingUpdate || updateState.state === 'installing') {
    return { ok: false, error: 'Update is already in progress.' };
  }
  const targetUrl = updateState.url;
  const targetVersion = updateState.version;
  const appUrl = resolveAppUrl();
  if (!targetUrl || !targetVersion || !isAllowedUpdateUrl(targetUrl, appUrl)) {
    return { ok: false, error: 'No valid update available.' };
  }

  if (process.platform !== 'win32') {
    void shell.openExternal(targetUrl);
    return { ok: true, openedExternally: true };
  }

  isDownloadingUpdate = true;
  dismissedUpdateVersion = null;
  const rawName = path.basename(updateState.name || `Voskchat-Setup-${normalizeVersionTag(targetVersion)}.exe`);
  const safeName = rawName.replace(/[^a-zA-Z0-9._-]/g, '_') || 'Voskchat-Setup.exe';
  const installerName = safeName.toLowerCase().endsWith('.exe') ? safeName : `${safeName}.exe`;
  const destPath = path.join(app.getPath('temp'), installerName);

  broadcastUpdateState({
    state: 'downloading',
    progress: 0,
    received: 0,
    total: updateState.size || 0,
    error: null,
  });

  try {
    await downloadFileWithRedirects(targetUrl, destPath, appUrl, (received, total) => {
      const effectiveTotal = total || updateState.size || 0;
      const pct =
        effectiveTotal > 0
          ? Math.min(99, Math.round((received / effectiveTotal) * 100))
          : 0;
      broadcastUpdateState({
        state: 'downloading',
        progress: pct,
        received,
        total: effectiveTotal,
        error: null,
      });
    });

    broadcastUpdateState({
      state: 'installing',
      progress: 100,
      error: null,
    });

    // Launch NSIS installer silently in place and relaunch Voskchat cleanly.
    const child = spawn(destPath, ['/S', '--updated', '--force-run'], {
      detached: true,
      stdio: 'ignore',
      windowsHide: true,
    });
    child.unref();

    setTimeout(() => {
      isQuitting = true;
      app.quit();
    }, 650);

    return { ok: true };
  } catch (err) {
    isDownloadingUpdate = false;
    broadcastUpdateState({
      state: 'error',
      progress: 0,
      error: err?.message || 'Could not download update.',
    });
    return { ok: false, error: err?.message || 'Could not download update.' };
  }
}

function clearUpdateTimers() {
  if (updateCheckDelayTimer) {
    clearTimeout(updateCheckDelayTimer);
    updateCheckDelayTimer = null;
  }
  if (updateCheckInterval) {
    clearInterval(updateCheckInterval);
    updateCheckInterval = null;
  }
}

function scheduleDesktopUpdateChecks() {
  clearUpdateTimers();
  updateCheckDelayTimer = setTimeout(() => {
    updateCheckDelayTimer = null;
    void checkForDesktopUpdate();
  }, UPDATE_CHECK_DELAY_MS);
  updateCheckInterval = setInterval(() => {
    void checkForDesktopUpdate();
  }, UPDATE_CHECK_INTERVAL_MS);
}

function scheduleRevealMainWindow(immediate = false) {
  if (mainWindowRevealed) return;
  if (immediate) {
    revealMainWindow();
    return;
  }
  if (splashRevealTimer) return;
  const elapsed = splashShownAt ? Date.now() - splashShownAt : SPLASH_MIN_VISIBLE_MS;
  const remaining = Math.max(0, SPLASH_MIN_VISIBLE_MS - elapsed);
  splashRevealTimer = setTimeout(() => {
    splashRevealTimer = null;
    revealMainWindow();
  }, remaining);
}

function createSplashWindow() {
  closeSplashWindow();
  mainWindowRevealed = false;
  mainContentReady = false;
  splashShownAt = Date.now();

  splashWindow = new BrowserWindow({
    width: 328,
    height: 348,
    title: 'Voskchat',
    icon: getIconPath(),
    frame: false,
    transparent: true,
    resizable: false,
    movable: true,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    skipTaskbar: true,
    alwaysOnTop: true,
    center: true,
    hasShadow: false,
    show: false,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  splashWindow.once('ready-to-show', () => {
    if (splashWindow && !splashWindow.isDestroyed() && !mainWindowRevealed) {
      splashShownAt = Date.now();
      splashWindow.show();
      splashWindow.focus();
    }
  });

  splashWindow.on('closed', () => {
    splashWindow = null;
  });

  splashWindow.loadFile(path.join(__dirname, 'splash.html')).catch(() => {
    revealMainWindow();
  });

  splashFallbackTimer = setTimeout(() => {
    revealMainWindow();
  }, SPLASH_MAX_WAIT_MS);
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
    backgroundColor: '#14151D',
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
    mainContentReady = true;
    scheduleRevealMainWindow(false);
  });

  mainWindow.webContents.once('did-finish-load', () => {
    if (!mainContentReady) {
      mainContentReady = true;
      setTimeout(() => {
        scheduleRevealMainWindow(false);
      }, 300);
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
      scheduleRevealMainWindow(true);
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
        if (!mainWindowRevealed && splashWindow && !splashWindow.isDestroyed()) {
          splashWindow.show();
          splashWindow.focus();
          return;
        }
        if (!mainWindow) {
          createSplashWindow();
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
    if (!mainWindowRevealed && splashWindow && !splashWindow.isDestroyed()) {
      splashWindow.show();
      splashWindow.focus();
      return;
    }
    if (!mainWindow) {
      createSplashWindow();
      createMainWindow();
      return;
    }
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.show();
    mainWindow.focus();
  });
}

function sanitizeToastAvatar(raw) {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 100000) return '';
  if (
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://') ||
    trimmed.startsWith('data:image/')
  ) {
    return trimmed;
  }
  return '';
}

function computeToastWindowHeight(count) {
  const safeCount = Math.max(1, Math.min(TOAST_MAX_STACK, count));
  return safeCount * TOAST_CARD_HEIGHT + (safeCount - 1) * TOAST_GAP + TOAST_PADDING;
}

function positionToastWindow(count) {
  if (!toastWindow || toastWindow.isDestroyed()) return;
  const display = screen.getPrimaryDisplay();
  const area = display?.workArea || { x: 0, y: 0, width: 1280, height: 720 };
  const height = computeToastWindowHeight(count || toastItems.size || 1);
  const x = Math.round(area.x + area.width - TOAST_WIDTH - 12);
  const y = Math.round(area.y + area.height - height - 12);
  toastWindow.setBounds({ x, y, width: TOAST_WIDTH, height }, false);
}

function clearItemTimer(entry) {
  if (entry && entry.timer) {
    clearTimeout(entry.timer);
    entry.timer = null;
  }
}

function scheduleItemAutoHide(id, ms) {
  const entry = toastItems.get(id);
  if (!entry) return;
  clearItemTimer(entry);
  entry.remainingMs = Math.max(800, ms);
  entry.timerStartedAt = Date.now();
  entry.timer = setTimeout(() => {
    entry.timer = null;
    if (!entry.hovered) {
      dismissDesktopToastItem(id, false);
    }
  }, entry.remainingMs);
}

function dismissDesktopToastItem(id, immediate = false) {
  const entry = toastItems.get(id);
  if (entry) {
    clearItemTimer(entry);
    toastItems.delete(id);
  }
  if (!toastWindow || toastWindow.isDestroyed()) return;
  if (!immediate) {
    toastWindow.webContents.send('vosk:toast-remove', id);
  }
  if (toastItems.size === 0 && toastPendingPayloads.length === 0) {
    const hideDelay = immediate ? 0 : 280;
    setTimeout(() => {
      if (
        toastWindow &&
        !toastWindow.isDestroyed() &&
        toastItems.size === 0 &&
        toastPendingPayloads.length === 0
      ) {
        toastWindow.hide();
      }
    }, hideDelay);
  } else if (toastItems.size > 0) {
    setTimeout(() => {
      if (toastWindow && !toastWindow.isDestroyed() && toastItems.size > 0) {
        positionToastWindow(toastItems.size);
      }
    }, immediate ? 0 : 270);
  }
}

function closeToastWindow() {
  for (const entry of toastItems.values()) {
    clearItemTimer(entry);
  }
  toastItems.clear();
  toastPendingPayloads = [];
  if (toastWindow && !toastWindow.isDestroyed()) {
    toastWindow.destroy();
  }
  toastWindow = null;
  toastWindowReady = false;
}

function ensureToastWindow() {
  if (toastWindow && !toastWindow.isDestroyed()) return toastWindow;
  toastWindowReady = false;
  toastWindow = new BrowserWindow({
    width: TOAST_WIDTH,
    height: computeToastWindowHeight(1),
    frame: false,
    transparent: true,
    resizable: false,
    movable: false,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    skipTaskbar: true,
    alwaysOnTop: true,
    focusable: false,
    hasShadow: false,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'notification-preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  toastWindow.setAlwaysOnTop(true, 'screen-saver');
  try {
    toastWindow.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  } catch {
    // Ignore on platforms where not supported
  }

  toastWindow.webContents.once('did-finish-load', () => {
    toastWindowReady = true;
    if (toastPendingPayloads.length > 0 && toastWindow && !toastWindow.isDestroyed()) {
      const batch = toastPendingPayloads.slice();
      toastPendingPayloads = [];
      batch.forEach((item) => dispatchToastPayload(item));
    }
  });

  toastWindow.on('closed', () => {
    for (const entry of toastItems.values()) {
      clearItemTimer(entry);
    }
    toastItems.clear();
    toastPendingPayloads = [];
    toastWindow = null;
    toastWindowReady = false;
  });

  toastWindow.loadFile(path.join(__dirname, 'notification.html')).catch(() => undefined);
  return toastWindow;
}

function dispatchToastPayload(payload) {
  if (!toastWindow || toastWindow.isDestroyed()) return;
  if (toastItems.has(payload.id)) return;

  while (toastItems.size >= TOAST_MAX_STACK) {
    const oldestKey = toastItems.keys().next().value;
    if (!oldestKey) break;
    const oldestEntry = toastItems.get(oldestKey);
    clearItemTimer(oldestEntry);
    toastItems.delete(oldestKey);
  }

  toastItems.set(payload.id, {
    payload,
    timer: null,
    hovered: false,
    remainingMs: payload.durationMs || TOAST_DURATION_MS,
    timerStartedAt: Date.now(),
  });

  positionToastWindow(toastItems.size);
  toastWindow.setAlwaysOnTop(true, 'screen-saver');
  toastWindow.webContents.send('vosk:toast-add', payload);
  toastWindow.showInactive();
  scheduleItemAutoHide(payload.id, payload.durationMs || TOAST_DURATION_MS);
}

function showDesktopToast(rawPayload) {
  if (!rawPayload || typeof rawPayload !== 'object') return false;
  const payload = {
    id: String(rawPayload.id || Date.now()).slice(0, 120),
    kind: rawPayload.kind === 'channel' ? 'channel' : 'dm',
    authorUid: String(rawPayload.authorUid || '').slice(0, 128),
    authorName: String(rawPayload.authorName || 'Voskchat').slice(0, 80),
    authorAvatar: sanitizeToastAvatar(rawPayload.authorAvatar),
    authorStatus:
      rawPayload.authorStatus === 'idle' ||
      rawPayload.authorStatus === 'dnd' ||
      rawPayload.authorStatus === 'offline'
        ? rawPayload.authorStatus
        : 'online',
    contextLabel: String(rawPayload.contextLabel || 'Direct Message').slice(0, 80),
    preview: String(rawPayload.preview || 'Sent a message').slice(0, 180),
    serverId: rawPayload.serverId ? String(rawPayload.serverId).slice(0, 128) : null,
    channelId: rawPayload.channelId ? String(rawPayload.channelId).slice(0, 128) : null,
    durationMs: TOAST_DURATION_MS,
  };

  const win = ensureToastWindow();
  if (!win) return false;
  if (!toastWindowReady) {
    if (!toastPendingPayloads.some((item) => item.id === payload.id)) {
      toastPendingPayloads.push(payload);
      if (toastPendingPayloads.length > TOAST_MAX_STACK) {
        toastPendingPayloads.shift();
      }
    }
    return true;
  }
  dispatchToastPayload(payload);
  return true;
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
  ipcMain.handle('vosk:is-main-window-revealed', () => mainWindowRevealed);
  ipcMain.handle('vosk:window-close', () => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.close();
    }
    return true;
  });
  ipcMain.handle('vosk:get-app-url', () => resolveAppUrl());
  ipcMain.handle('vosk:get-version', () => app.getVersion());
  ipcMain.handle('vosk:get-update-status', () => getUpdateSnapshot());
  ipcMain.handle('vosk:check-for-update', () => checkForDesktopUpdate());
  ipcMain.handle('vosk:install-update', () => downloadAndInstallUpdate());
  ipcMain.handle('vosk:dismiss-update', () => {
    if (updateState.version) {
      dismissedUpdateVersion = updateState.version;
    }
    broadcastUpdateState({});
    return true;
  });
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
  ipcMain.handle('vosk:is-window-focused', () => {
    if (!mainWindow || mainWindow.isDestroyed()) return false;
    return mainWindow.isVisible() && !mainWindow.isMinimized() && mainWindow.isFocused();
  });
  ipcMain.handle('vosk:show-notification', (_event, payload) =>
    showDesktopToast(payload)
  );
  ipcMain.on('vosk:toast-click', (_event, id) => {
    const entry = id ? toastItems.get(String(id)) : null;
    const clicked = entry ? entry.payload : null;
    if (id) {
      dismissDesktopToastItem(String(id), false);
    }
    if (mainWindow && !mainWindow.isDestroyed()) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.show();
      mainWindow.focus();
      if (clicked) {
        mainWindow.webContents.send('vosk:notification-clicked', {
          kind: clicked.kind,
          authorUid: clicked.authorUid,
          serverId: clicked.serverId,
          channelId: clicked.channelId,
        });
      }
    }
  });
  ipcMain.on('vosk:toast-dismiss', (_event, id) => {
    if (id) {
      dismissDesktopToastItem(String(id), false);
    }
  });
  ipcMain.on('vosk:toast-hover', (_event, id, hovered) => {
    if (!id) return;
    const entry = toastItems.get(String(id));
    if (!entry) return;
    entry.hovered = Boolean(hovered);
    if (entry.hovered) {
      if (entry.timer) {
        const elapsed = Date.now() - entry.timerStartedAt;
        entry.remainingMs = Math.max(800, entry.remainingMs - elapsed);
        clearItemTimer(entry);
      }
    } else if (toastWindow && !toastWindow.isDestroyed() && toastWindow.isVisible()) {
      scheduleItemAutoHide(String(id), entry.remainingMs);
    }
  });
  ipcMain.on('vosk:toast-count', (_event, count) => {
    if (!toastWindow || toastWindow.isDestroyed()) return;
    const n = Math.max(0, Number(count) || 0);
    if (n === 0 && toastItems.size === 0 && toastPendingPayloads.length === 0) {
      toastWindow.hide();
    } else if (n > 0) {
      positionToastWindow(n);
    }
  });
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
    if (!mainWindowRevealed && splashWindow && !splashWindow.isDestroyed()) {
      splashWindow.show();
      splashWindow.focus();
      return;
    }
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
    createSplashWindow();
    createMainWindow();
    gameDetector.start();

    app.on('activate', () => {
      if (!mainWindowRevealed && splashWindow && !splashWindow.isDestroyed()) {
        splashWindow.show();
        splashWindow.focus();
      } else if (BrowserWindow.getAllWindows().length === 0) {
        createSplashWindow();
        createMainWindow();
      } else if (mainWindow && mainWindowRevealed) {
        mainWindow.show();
      }
    });
  });

  app.on('before-quit', () => {
    isQuitting = true;
    clearSplashTimers();
    clearUpdateTimers();
    closeSplashWindow();
    closeToastWindow();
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
