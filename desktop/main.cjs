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
let rawFs = fs;
try {
  rawFs = require('original-fs');
} catch {
  rawFs = fs;
}
const http = require('http');
const https = require('https');
const path = require('path');
const zlib = require('zlib');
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
const GITHUB_RELEASES_LIST_API =
  'https://api.github.com/repos/Amoozify/cadence/releases?per_page=30';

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
  isPatch: false,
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
let toastDesiredHeight = 0;
const toastFocusIds = new Set();
const TOAST_WIDTH = 376;
const TOAST_CARD_HEIGHT = 104;
const TOAST_GAP = 8;
const TOAST_PADDING = 16;
const TOAST_MAX_STACK = 4;
const TOAST_DURATION_MS = 6500;
let pendingSelectedDisplaySource = null;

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

function getDesktopPrefsPath() {
  return path.join(app.getPath('userData'), 'desktop-prefs.json');
}

function readDesktopPrefs() {
  try {
    const prefsPath = getDesktopPrefsPath();
    if (!fs.existsSync(prefsPath)) return {};
    const parsed = JSON.parse(fs.readFileSync(prefsPath, 'utf8'));
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function writeDesktopPrefs(nextPrefs) {
  try {
    fs.writeFileSync(
      getDesktopPrefsPath(),
      JSON.stringify(nextPrefs, null, 2),
      'utf8'
    );
  } catch {
    // Ignore prefs write errors
  }
}

function isAutoLaunchPlatformSupported() {
  return process.platform === 'win32' || process.platform === 'darwin';
}

function getAutoLaunchEnabled() {
  const prefs = readDesktopPrefs();
  if (typeof prefs.autoLaunch === 'boolean') {
    return prefs.autoLaunch;
  }
  if (app.isPackaged && isAutoLaunchPlatformSupported()) {
    try {
      const settings = app.getLoginItemSettings({ path: app.getPath('exe') });
      if (typeof settings?.openAtLogin === 'boolean') {
        return settings.openAtLogin;
      }
    } catch {
      // Ignore login item read errors
    }
  }
  return true;
}

function applyAutoLaunchSetting(enabled, persist = true) {
  const nextEnabled = Boolean(enabled);
  if (persist) {
    const prev = readDesktopPrefs();
    writeDesktopPrefs({ ...prev, autoLaunch: nextEnabled });
  }
  if (app.isPackaged && isAutoLaunchPlatformSupported()) {
    try {
      app.setLoginItemSettings({
        openAtLogin: nextEnabled,
        path: app.getPath('exe'),
      });
    } catch {
      // Ignore login item write errors
    }
  }
  if (typeof refreshTrayMenu === 'function') {
    refreshTrayMenu();
  }
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('vosk:auto-launch-changed', nextEnabled);
  }
  return nextEnabled;
}

function syncInitialAutoLaunch() {
  const prefs = readDesktopPrefs();
  const desired = typeof prefs.autoLaunch === 'boolean' ? prefs.autoLaunch : true;
  if (typeof prefs.autoLaunch !== 'boolean') {
    writeDesktopPrefs({ ...prefs, autoLaunch: desired });
  }
  if (app.isPackaged && isAutoLaunchPlatformSupported()) {
    try {
      app.setLoginItemSettings({
        openAtLogin: desired,
        path: app.getPath('exe'),
      });
    } catch {
      // Ignore login item sync errors
    }
  }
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

  appSession.setDisplayMediaRequestHandler(async (_request, callback) => {
    try {
      const selected = pendingSelectedDisplaySource;
      pendingSelectedDisplaySource = null;
      if (!selected || !selected.id || Date.now() > selected.expiresAt) {
        callback({});
        return;
      }
      const sources = await desktopCapturer.getSources({
        types: ['screen', 'window'],
        thumbnailSize: { width: 1, height: 1 },
      });
      const matched = sources.find((s) => s.id === selected.id);
      if (!matched) {
        callback({});
        return;
      }
      const response = { video: matched };
      if (
        selected.withAudio &&
        (process.platform === 'win32' || process.platform === 'darwin')
      ) {
        response.audio = 'loopback';
      }
      callback(response);
    } catch {
      callback({});
    }
  });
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
    if (mainWindow.isMinimized()) mainWindow.restore();
    if (process.platform === 'win32') {
      mainWindow.setAlwaysOnTop(true);
    }
    mainWindow.show();
    mainWindow.moveTop();
    mainWindow.focus();
    if (process.platform === 'win32') {
      mainWindow.setAlwaysOnTop(false);
    }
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
        timeout: 15000,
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

function getCurrentElectronMajor() {
  return Number.parseInt((process.versions.electron || '').split('.')[0] || '0', 10) || null;
}

function canApplyAsarDeltaPatch(patchElectronMajor) {
  if (!app.isPackaged) return false;
  const targetAsarPath = path.join(process.resourcesPath, 'app.asar');
  if (!rawFs.existsSync(targetAsarPath)) return false;
  const currentMajor = getCurrentElectronMajor();
  if (patchElectronMajor && currentMajor && Number(patchElectronMajor) !== currentMajor) {
    return false;
  }
  return true;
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

function pickPatchAssetFromRelease(release) {
  if (!release || release.draft || !Array.isArray(release.assets)) return null;
  const patch = release.assets.find(
    (asset) =>
      typeof asset?.name === 'string' &&
      typeof asset?.browser_download_url === 'string' &&
      /\.asar\.gz$/i.test(asset.name)
  );
  if (!patch) return null;
  const match = patch.name.match(/-e(\d+)-/i);
  const electronMajor = match ? Number.parseInt(match[1], 10) || null : null;
  return { asset: patch, electronMajor };
}

function buildReleaseCandidate(version, exeAsset, patchInfo) {
  const patchCompatible =
    Boolean(patchInfo?.url) && canApplyAsarDeltaPatch(patchInfo?.electronMajor ?? null);
  if (patchCompatible) {
    return {
      url: String(patchInfo.url),
      version: String(version),
      name: String(patchInfo.name || 'Voskchat-Patch.asar.gz'),
      size: typeof patchInfo.size === 'number' ? patchInfo.size : null,
      isPatch: true,
      electronMajor: patchInfo.electronMajor ?? null,
    };
  }
  if (!exeAsset?.url) return null;
  return {
    url: String(exeAsset.url),
    version: String(version),
    name: String(exeAsset.name || 'Voskchat-Setup.exe'),
    size: typeof exeAsset.size === 'number' ? exeAsset.size : null,
    isPatch: false,
    electronMajor: null,
  };
}

function pickHigherReleaseCandidate(currentBest, nextCandidate, appUrl) {
  if (!nextCandidate || !nextCandidate.url || !nextCandidate.version) return currentBest;
  if (!isAllowedUpdateUrl(nextCandidate.url, appUrl)) return currentBest;
  if (!currentBest) return nextCandidate;
  if (isNewerVersion(nextCandidate.version, currentBest.version)) return nextCandidate;
  if (
    !isNewerVersion(currentBest.version, nextCandidate.version) &&
    nextCandidate.isPatch &&
    !currentBest.isPatch
  ) {
    return nextCandidate;
  }
  return currentBest;
}

async function fetchLatestDesktopReleaseInfo() {
  const appUrl = resolveAppUrl();
  let best = null;

  const [metaRes, latestRes, listRes] = await Promise.allSettled([
    fetchJsonWithRedirects(`${appUrl}/api/desktop/download?meta=1&t=${Date.now()}`, {
      'Cache-Control': 'no-cache',
    }),
    fetchJsonWithRedirects(GITHUB_LATEST_RELEASE_API, {
      Accept: 'application/vnd.github+json',
      'Cache-Control': 'no-cache',
    }),
    fetchJsonWithRedirects(GITHUB_RELEASES_LIST_API, {
      Accept: 'application/vnd.github+json',
      'Cache-Control': 'no-cache',
    }),
  ]);

  if (metaRes.status === 'fulfilled' && metaRes.value) {
    const meta = metaRes.value;
    if (meta.available && meta.url && meta.version) {
      const candidate = buildReleaseCandidate(
        meta.version,
        {
          url: meta.url,
          name: meta.name,
          size: typeof meta.size === 'number' ? meta.size : null,
        },
        meta.patchUrl
          ? {
              url: meta.patchUrl,
              name: meta.patchName,
              size: typeof meta.patchSize === 'number' ? meta.patchSize : null,
              electronMajor:
                typeof meta.patchElectronMajor === 'number' ? meta.patchElectronMajor : null,
            }
          : null
      );
      best = pickHigherReleaseCandidate(best, candidate, appUrl);
    }
  }

  const ghReleases = [];
  if (latestRes.status === 'fulfilled' && latestRes.value && typeof latestRes.value === 'object') {
    ghReleases.push(latestRes.value);
  }
  if (listRes.status === 'fulfilled' && Array.isArray(listRes.value)) {
    ghReleases.push(...listRes.value);
  }

  for (const release of ghReleases) {
    const asset = pickExeAssetFromRelease(release);
    const patch = pickPatchAssetFromRelease(release);
    if ((asset || patch) && release.tag_name) {
      const candidate = buildReleaseCandidate(
        release.tag_name,
        asset
          ? {
              url: asset.browser_download_url,
              name: asset.name,
              size: typeof asset.size === 'number' ? asset.size : null,
            }
          : null,
        patch
          ? {
              url: patch.asset.browser_download_url,
              name: patch.asset.name,
              size: typeof patch.asset.size === 'number' ? patch.asset.size : null,
              electronMajor: patch.electronMajor,
            }
          : null
      );
      best = pickHigherReleaseCandidate(best, candidate, appUrl);
    }
  }

  return best;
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
      isPatch: Boolean(latest.isPatch),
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
      isPatch: false,
      progress: 0,
      received: 0,
      total: 0,
      error: null,
    });
  }
  return getUpdateSnapshot();
}

function isValidWindowsExecutable(filePath) {
  let fd;
  try {
    fd = fs.openSync(filePath, 'r');
    const header = Buffer.alloc(2);
    const bytesRead = fs.readSync(fd, header, 0, 2, 0);
    return bytesRead === 2 && header[0] === 0x4d && header[1] === 0x5a;
  } catch {
    return false;
  } finally {
    if (fd !== undefined) {
      try {
        fs.closeSync(fd);
      } catch {
        // Ignore close errors
      }
    }
  }
}

function isValidAsarBuffer(buf) {
  if (!Buffer.isBuffer(buf) || buf.length < 4096) return false;
  try {
    const headerSizeField = buf.readUInt32LE(0);
    const jsonSize = buf.readUInt32LE(12);
    return headerSizeField === 4 && jsonSize > 10 && jsonSize < buf.length && buf[16] === 0x7b;
  } catch {
    return false;
  }
}

function downloadFileWithRedirects(
  urlStr,
  destPath,
  appUrl,
  onProgress,
  options = {},
  redirectsLeft = 8
) {
  const minBytes = typeof options.minBytes === 'number' ? options.minBytes : 512 * 1024;
  const verifyType = options.verifyType === 'asar-gz' ? 'asar-gz' : 'exe';

  return new Promise((resolve, reject) => {
    if (!isAllowedUpdateUrl(urlStr, appUrl)) {
      reject(new Error('Blocked untrusted update URL.'));
      return;
    }
    const parsed = new URL(urlStr);
    const client = parsed.protocol === 'https:' ? https : http;
    const partPath = `${destPath}.part`;
    let settled = false;

    const cleanupPart = () => {
      try {
        if (rawFs.existsSync(partPath)) rawFs.unlinkSync(partPath);
      } catch {
        // Ignore cleanup errors
      }
    };

    const fail = (err, fileStream) => {
      if (settled) return;
      settled = true;
      if (fileStream) {
        try {
          fileStream.destroy();
        } catch {
          // Ignore destroy errors
        }
      }
      cleanupPart();
      reject(err);
    };

    const req = client.get(
      parsed,
      {
        headers: { 'User-Agent': 'Voskchat-Desktop-Updater' },
        timeout: 90000,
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
            options,
            redirectsLeft - 1
          )
            .then(resolve)
            .catch(reject);
          return;
        }
        if (status < 200 || status >= 300) {
          res.resume();
          fail(new Error(`Download failed (HTTP ${status}).`));
          return;
        }

        const total = Number.parseInt(String(res.headers['content-length'] || '0'), 10) || 0;
        let received = 0;
        let lastEmit = 0;
        let streamAborted = false;
        cleanupPart();
        const fileStream = rawFs.createWriteStream(partPath);

        res.on('data', (chunk) => {
          received += chunk.length;
          const now = Date.now();
          if (now - lastEmit >= 120 || (total > 0 && received >= total)) {
            lastEmit = now;
            onProgress(received, total);
          }
        });

        res.on('aborted', () => {
          streamAborted = true;
          fail(new Error('Update download was interrupted. Please retry.'), fileStream);
        });

        res.on('error', (err) => {
          streamAborted = true;
          fail(err, fileStream);
        });

        res.pipe(fileStream);

        fileStream.on('finish', () => {
          if (settled || streamAborted) return;
          fileStream.close(() => {
            if (settled) return;
            if (received < minBytes || (total > 0 && received !== total)) {
              fail(new Error('Downloaded update was incomplete. Please retry.'));
              return;
            }
            if (verifyType === 'asar-gz') {
              try {
                const gzData = rawFs.readFileSync(partPath);
                const asarData = zlib.gunzipSync(gzData);
                if (!isValidAsarBuffer(asarData)) {
                  fail(new Error('Downloaded update patch was corrupted.'));
                  return;
                }
                if (rawFs.existsSync(destPath)) {
                  rawFs.unlinkSync(destPath);
                }
                rawFs.writeFileSync(destPath, asarData);
                cleanupPart();
              } catch {
                fail(new Error('Could not unpack update patch.'));
                return;
              }
            } else {
              if (!isValidWindowsExecutable(partPath)) {
                fail(new Error('Downloaded file is not a valid Windows installer.'));
                return;
              }
              try {
                if (rawFs.existsSync(destPath)) {
                  rawFs.unlinkSync(destPath);
                }
                rawFs.renameSync(partPath, destPath);
              } catch (renameErr) {
                fail(renameErr);
                return;
              }
            }
            settled = true;
            resolve({ destPath, received });
          });
        });

        fileStream.on('error', (err) => {
          fail(err, fileStream);
        });
      }
    );

    req.on('timeout', () => {
      req.destroy(new Error('Download timed out. Please retry.'));
    });
    req.on('error', (err) => {
      fail(err);
    });
  });
}

function getPowerShellExePath() {
  const full = path.join(
    process.env.SystemRoot || 'C:\\Windows',
    'System32',
    'WindowsPowerShell',
    'v1.0',
    'powershell.exe'
  );
  return rawFs.existsSync(full) ? full : 'powershell.exe';
}

function buildCleanUpdaterEnv(extraEnv = {}) {
  const cleanEnv = { ...process.env, ...extraEnv };
  delete cleanEnv.ELECTRON_RUN_AS_NODE;
  delete cleanEnv.ELECTRON_NO_ASAR;
  return cleanEnv;
}

function appendUpdaterLog(line) {
  try {
    const logPath = path.join(app.getPath('temp'), 'voskchat-updater.log');
    const stamp = new Date().toISOString().replace('T', ' ').slice(0, 19);
    rawFs.appendFileSync(logPath, `[${stamp}] ${line}\r\n`, 'utf8');
  } catch {
    // Ignore log write errors
  }
}

function spawnDetachedPowerShellFile(scriptPath, extraEnv = {}) {
  const psExe = getPowerShellExePath();
  const args = [
    '-NoProfile',
    '-NonInteractive',
    '-ExecutionPolicy',
    'Bypass',
    '-WindowStyle',
    'Hidden',
    '-File',
    scriptPath,
  ];
  return new Promise((resolve, reject) => {
    try {
      const child = spawn(psExe, args, {
        detached: true,
        stdio: 'ignore',
        windowsHide: true,
        env: buildCleanUpdaterEnv(extraEnv),
      });
      let settled = false;
      child.once('error', (err) => {
        if (settled) return;
        settled = true;
        reject(err);
      });
      child.once('spawn', () => {
        if (settled) return;
        settled = true;
        child.unref();
        resolve(child.pid);
      });
    } catch (err) {
      reject(err);
    }
  });
}

function launchWindowsSilentUpdater(installerPath) {
  // Exact electron-updater NsisUpdater.ts flag triad:
  // --updated marks update mode, /S runs silently, --force-run forces relaunch after /S.
  const args = ['--updated', '/S', '--force-run'];
  appendUpdaterLog(`Launching NSIS installer directly: ${installerPath} ${args.join(' ')}`);
  return new Promise((resolve, reject) => {
    try {
      const child = spawn(installerPath, args, {
        detached: true,
        stdio: 'ignore',
        env: buildCleanUpdaterEnv(),
      });
      let settled = false;
      child.once('error', (err) => {
        if (settled) return;
        settled = true;
        appendUpdaterLog(`Direct NSIS spawn error: ${err?.message || err}`);
        try {
          const tempDir = app.getPath('temp');
          const scriptPath = path.join(tempDir, `voskchat-apply-exe-${process.pid}.ps1`);
          const logPath = path.join(tempDir, 'voskchat-updater.log');
          const psScript = [
            "$ErrorActionPreference = 'Continue'",
            '$inst = $env:VOSK_INSTALLER_PATH',
            '$log = $env:VOSK_LOG_FILE',
            'function Write-Log($msg) {',
            '  try { Add-Content -LiteralPath $log -Value ("[" + (Get-Date -Format "yyyy-MM-dd HH:mm:ss") + "] " + $msg) -Encoding UTF8 } catch {}',
            '}',
            'try {',
            '  Write-Log ("Elevated NSIS launch: " + $inst)',
            "  Start-Process -FilePath $inst -ArgumentList @('--updated', '/S', '--force-run') -Verb RunAs",
            '} catch {',
            '  Write-Log ("Elevated NSIS error: " + $_.Exception.Message)',
            '}',
            'Remove-Item -LiteralPath $PSCommandPath -Force -ErrorAction SilentlyContinue',
          ].join('\r\n');
          rawFs.writeFileSync(scriptPath, `\uFEFF${psScript}`, 'utf8');
          spawnDetachedPowerShellFile(scriptPath, {
            VOSK_INSTALLER_PATH: installerPath,
            VOSK_LOG_FILE: logPath,
          })
            .then((pid) => {
              appendUpdaterLog(`Elevated NSIS helper spawned ok pid=${pid}`);
              resolve({ startedFlagPath: null, mode: 'exe-elevated' });
            })
            .catch((elevErr) => {
              appendUpdaterLog(`Elevated NSIS helper error: ${elevErr?.message || elevErr}`);
              reject(elevErr);
            });
        } catch (elevErr) {
          reject(elevErr);
        }
      });
      child.once('spawn', () => {
        if (settled) return;
        settled = true;
        appendUpdaterLog(`Direct NSIS spawned ok pid=${child.pid}`);
        child.unref();
        resolve({ startedFlagPath: null, mode: 'exe-direct' });
      });
    } catch (err) {
      appendUpdaterLog(`Direct NSIS sync throw: ${err?.message || err}`);
      reject(err);
    }
  });
}

function buildAsarPatchPowerShellScript() {
  return [
    "$ErrorActionPreference = 'Continue'",
    '$targetPid = [int]$env:VOSK_TARGET_PID',
    '$srcAsar = $env:VOSK_SRC_ASAR',
    '$dstAsar = $env:VOSK_DST_ASAR',
    '$exePath = $env:VOSK_EXE_PATH',
    '$logFile = $env:VOSK_LOG_FILE',
    '$startedFlag = $env:VOSK_STARTED_FLAG',
    'function Write-Log($msg) {',
    '  try { Add-Content -LiteralPath $logFile -Value ("[" + (Get-Date -Format "yyyy-MM-dd HH:mm:ss") + "] " + $msg) -Encoding UTF8 } catch {}',
    '}',
    "try { [System.IO.File]::WriteAllText($startedFlag, 'ok') } catch {}",
    'Write-Log ("ASAR helper start pid=" + $targetPid + " src=" + $srcAsar + " dst=" + $dstAsar + " exe=" + $exePath)',
    'for ($i = 0; $i -lt 40; $i++) {',
    '  $alive = $false',
    '  try { $null = [System.Diagnostics.Process]::GetProcessById($targetPid); $alive = $true } catch {}',
    '  if (-not $alive) { break }',
    '  Start-Sleep -Milliseconds 250',
    '}',
    'if ($exePath) {',
    '  try {',
    '    Get-Process -ErrorAction SilentlyContinue | Where-Object { $_.Path -eq $exePath } | Stop-Process -Force -ErrorAction SilentlyContinue',
    '  } catch {}',
    '}',
    'Get-Process -Name Voskchat -ErrorAction SilentlyContinue | Stop-Process -Force -ErrorAction SilentlyContinue',
    'Start-Sleep -Milliseconds 500',
    '$srcLen = 0',
    'if ($srcAsar -and (Test-Path -LiteralPath $srcAsar)) {',
    '  try { $srcLen = (Get-Item -LiteralPath $srcAsar).Length } catch {}',
    '}',
    'Write-Log ("Staging size bytes=" + $srcLen)',
    '$copied = $false',
    'if ($srcLen -gt 4096) {',
    '  for ($attempt = 0; $attempt -lt 15; $attempt++) {',
    '    try {',
    '      if (Test-Path -LiteralPath $dstAsar) {',
    '        $item = Get-Item -LiteralPath $dstAsar -Force -ErrorAction SilentlyContinue',
    '        if ($item -and $item.IsReadOnly) { $item.IsReadOnly = $false }',
    '      }',
    '      [System.IO.File]::Copy($srcAsar, $dstAsar, $true)',
    '      $dstLen = (Get-Item -LiteralPath $dstAsar).Length',
    '      if ($dstLen -eq $srcLen) {',
    '        $copied = $true',
    '        Write-Log ("Copy verified attempt=" + $attempt + " bytes=" + $dstLen)',
    '        break',
    '      }',
    '    } catch {',
    '      Write-Log ("Copy retry " + $attempt + " error: " + $_.Exception.Message)',
    '      Get-Process -Name Voskchat -ErrorAction SilentlyContinue | Stop-Process -Force -ErrorAction SilentlyContinue',
    '      Start-Sleep -Milliseconds 350',
    '    }',
    '  }',
    '  if (-not $copied) {',
    '    $elevScript = $null',
    '    try {',
    '      $psExe = Join-Path $PSHome "powershell.exe"',
    '      if (-not (Test-Path -LiteralPath $psExe)) { $psExe = "powershell.exe" }',
    '      $elevScript = Join-Path $env:TEMP ("voskchat-elev-copy-" + $targetPid + ".ps1")',
    '      $es = $srcAsar.Replace("\'", "\'\'")',
    '      $ed = $dstAsar.Replace("\'", "\'\'")',
    '      $elevLines = @(',
    "        \"`$ErrorActionPreference = 'Stop'\",",
    '        "if (Test-Path -LiteralPath \'$ed\') { `$it = Get-Item -LiteralPath \'$ed\' -Force -ErrorAction SilentlyContinue; if (`$it -and `$it.IsReadOnly) { `$it.IsReadOnly = `$false } }",',
    '        "[System.IO.File]::Copy(\'$es\', \'$ed\', `$true)"',
    '      )',
    '      [System.IO.File]::WriteAllText($elevScript, ($elevLines -join "`r`n"), (New-Object System.Text.UTF8Encoding($true)))',
    "      $ep = Start-Process -FilePath $psExe -ArgumentList @('-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-WindowStyle', 'Hidden', '-File', $elevScript) -Verb RunAs -PassThru -Wait",
    '      $dstLen = 0',
    '      try { $dstLen = (Get-Item -LiteralPath $dstAsar).Length } catch {}',
    '      $copied = ($ep -and $ep.ExitCode -eq 0 -and $dstLen -eq $srcLen)',
    '      Write-Log ("Elevated copy exit=" + $ep.ExitCode + " dstBytes=" + $dstLen + " verified=" + $copied)',
    '    } catch {',
    '      Write-Log ("Elevated copy error: " + $_.Exception.Message)',
    '    } finally {',
    '      if ($elevScript) { Remove-Item -LiteralPath $elevScript -Force -ErrorAction SilentlyContinue }',
    '    }',
    '  }',
    '} else {',
    '  Write-Log "Staging file missing or too small; skipping copy"',
    '}',
    'Start-Sleep -Milliseconds 350',
    '$launchExe = $null',
    '$candidates = @(',
    '  $exePath,',
    "  (Join-Path $env:LOCALAPPDATA 'Programs\\Voskchat\\Voskchat.exe'),",
    "  (Join-Path $env:ProgramFiles 'Voskchat\\Voskchat.exe'),",
    "  (Join-Path ${env:ProgramFiles(x86)} 'Voskchat\\Voskchat.exe')",
    ')',
    'foreach ($c in $candidates) {',
    '  if ($c -and (Test-Path -LiteralPath $c)) {',
    '    $launchExe = $c',
    '    break',
    '  }',
    '}',
    'Write-Log ("Relaunch target=" + $launchExe)',
    'if ($launchExe) {',
    '  $launchDir = Split-Path -Parent $launchExe',
    '  $exeName = [System.IO.Path]::GetFileNameWithoutExtension($launchExe)',
    '  try {',
    "    $p1 = Start-Process -FilePath $launchExe -WorkingDirectory $launchDir -ArgumentList '--updated-relaunch' -PassThru",
    '    Write-Log ("Start-Process with arg pid=" + $p1.Id)',
    '  } catch {',
    '    Write-Log ("Start-Process with arg error: " + $_.Exception.Message)',
    '  }',
    '  Start-Sleep -Milliseconds 1800',
    '  if (-not (Get-Process -Name $exeName -ErrorAction SilentlyContinue)) {',
    '    try {',
    '      $p2 = Start-Process -FilePath $launchExe -WorkingDirectory $launchDir -PassThru',
    '      Write-Log ("Fallback Start-Process plain pid=" + $p2.Id)',
    '    } catch {',
    '      Write-Log ("Fallback Start-Process plain error: " + $_.Exception.Message)',
    '    }',
    '    Start-Sleep -Milliseconds 1800',
    '  }',
    '  if (-not (Get-Process -Name $exeName -ErrorAction SilentlyContinue)) {',
    '    try {',
    '      Start-Process -FilePath "explorer.exe" -ArgumentList (\'"\' + $launchExe + \'"\')',
    '      Write-Log "Fallback explorer.exe invoked"',
    '    } catch {',
    '      Write-Log ("Fallback explorer.exe error: " + $_.Exception.Message)',
    '    }',
    '  }',
    '}',
    'if ($copied -and $srcAsar) { Remove-Item -LiteralPath $srcAsar -Force -ErrorAction SilentlyContinue }',
    'if ($startedFlag) { Remove-Item -LiteralPath $startedFlag -Force -ErrorAction SilentlyContinue }',
    'Write-Log ("ASAR helper done copied=" + $copied)',
    'Remove-Item -LiteralPath $PSCommandPath -Force -ErrorAction SilentlyContinue',
  ].join('\r\n');
}

function launchWindowsAsarPatchUpdater(newAsarPath, targetAsarPath) {
  const tempDir = app.getPath('temp');
  const scriptPath = path.join(tempDir, `voskchat-apply-patch-${process.pid}.ps1`);
  const logPath = path.join(tempDir, 'voskchat-updater.log');
  const startedFlag = path.join(tempDir, `voskchat-updater-${process.pid}.started`);
  const currentExe = app.isPackaged ? app.getPath('exe') : '';

  try {
    if (rawFs.existsSync(startedFlag)) rawFs.unlinkSync(startedFlag);
  } catch {
    // Ignore stale flag cleanup errors
  }

  rawFs.writeFileSync(scriptPath, `\uFEFF${buildAsarPatchPowerShellScript()}`, 'utf8');
  appendUpdaterLog(`Spawning plain PS1 ASAR patch helper: script=${scriptPath} dst=${targetAsarPath}`);

  return spawnDetachedPowerShellFile(scriptPath, {
    VOSK_TARGET_PID: String(process.pid),
    VOSK_SRC_ASAR: newAsarPath,
    VOSK_DST_ASAR: targetAsarPath,
    VOSK_EXE_PATH: currentExe,
    VOSK_LOG_FILE: logPath,
    VOSK_STARTED_FLAG: startedFlag,
  })
    .then((pid) => {
      appendUpdaterLog(`Plain PS1 ASAR helper spawned ok pid=${pid}`);
      return { startedFlagPath: startedFlag, mode: 'asar-ps1-file' };
    })
    .catch((err) => {
      appendUpdaterLog(`Plain PS1 ASAR helper spawn error: ${err?.message || err}`);
      throw err;
    });
}

function launchWindowsCmdPatchFallback(newAsarPath, targetAsarPath) {
  const tempDir = app.getPath('temp');
  const scriptPath = path.join(tempDir, `voskchat-apply-patch-${process.pid}.cmd`);
  const startedFlag = path.join(tempDir, `voskchat-updater-cmd-${process.pid}.started`);
  const currentExe = app.isPackaged ? app.getPath('exe') : '';

  try {
    if (rawFs.existsSync(startedFlag)) rawFs.unlinkSync(startedFlag);
  } catch {
    // Ignore stale flag cleanup errors
  }

  const cmdLines = [
    '@echo off',
    'setlocal',
    '> "%VOSK_STARTED_FLAG%" echo ok',
    'for /l %%i in (1,1,12) do (',
    '  tasklist /FI "PID eq %VOSK_TARGET_PID%" 2>nul | find "%VOSK_TARGET_PID%" >nul',
    '  if errorlevel 1 goto :do_copy',
    '  ping -n 2 127.0.0.1 >nul',
    ')',
    ':do_copy',
    'taskkill /F /IM Voskchat.exe >nul 2>&1',
    'ping -n 2 127.0.0.1 >nul',
    'for /l %%a in (1,1,10) do (',
    '  copy /Y "%VOSK_SRC_ASAR%" "%VOSK_DST_ASAR%" >nul 2>&1 && goto :relaunch',
    '  taskkill /F /IM Voskchat.exe >nul 2>&1',
    '  ping -n 2 127.0.0.1 >nul',
    ')',
    ':relaunch',
    'if exist "%VOSK_EXE_PATH%" start "" "%VOSK_EXE_PATH%" --updated-relaunch',
    'del /F /Q "%VOSK_SRC_ASAR%" >nul 2>&1',
    'del /F /Q "%VOSK_STARTED_FLAG%" >nul 2>&1',
    'del /F /Q "%~f0" >nul 2>&1',
  ];

  rawFs.writeFileSync(scriptPath, `${cmdLines.join('\r\n')}\r\n`, 'utf8');
  appendUpdaterLog(`Spawning CMD ASAR patch fallback: script=${scriptPath} dst=${targetAsarPath}`);

  return new Promise((resolve, reject) => {
    try {
      const cmdExe = process.env.ComSpec || 'cmd.exe';
      const child = spawn(cmdExe, ['/d', '/c', scriptPath], {
        detached: true,
        stdio: 'ignore',
        windowsHide: true,
        env: buildCleanUpdaterEnv({
          VOSK_TARGET_PID: String(process.pid),
          VOSK_SRC_ASAR: newAsarPath,
          VOSK_DST_ASAR: targetAsarPath,
          VOSK_EXE_PATH: currentExe,
          VOSK_STARTED_FLAG: startedFlag,
        }),
      });
      let settled = false;
      child.once('error', (err) => {
        if (settled) return;
        settled = true;
        appendUpdaterLog(`CMD ASAR fallback spawn error: ${err?.message || err}`);
        reject(err);
      });
      child.once('spawn', () => {
        if (settled) return;
        settled = true;
        child.unref();
        appendUpdaterLog(`CMD ASAR fallback spawned ok pid=${child.pid}`);
        resolve({ startedFlagPath: startedFlag, mode: 'asar-cmd-file' });
      });
    } catch (err) {
      appendUpdaterLog(`CMD ASAR fallback sync throw: ${err?.message || err}`);
      reject(err);
    }
  });
}

async function downloadAndInstallUpdate(candidate = null) {
  if (isDownloadingUpdate || updateState.state === 'installing') {
    return { ok: false, error: 'Update is already in progress.' };
  }

  const appUrl = resolveAppUrl();
  const currentVersion = app.getVersion();

  if (!updateState.url || !updateState.version) {
    await checkForDesktopUpdate();
  }

  let targetUrl = updateState.url;
  let targetVersion = updateState.version;
  let targetName = updateState.name;
  let targetSize = updateState.size;
  let targetIsPatch = Boolean(
    updateState.isPatch || (targetUrl && /\.asar\.gz(\?|$)/i.test(targetUrl))
  );

  if (
    candidate &&
    typeof candidate === 'object' &&
    typeof candidate.url === 'string' &&
    typeof candidate.version === 'string' &&
    isAllowedUpdateUrl(candidate.url, appUrl) &&
    isNewerVersion(candidate.version, currentVersion)
  ) {
    const candidateIsPatch = Boolean(
      candidate.isPatch || /\.asar\.gz(\?|$)/i.test(candidate.url)
    );
    const shouldUseCandidate =
      !targetUrl ||
      !targetVersion ||
      !isNewerVersion(targetVersion, currentVersion) ||
      isNewerVersion(candidate.version, targetVersion) ||
      (!isNewerVersion(targetVersion, candidate.version) &&
        candidateIsPatch &&
        !targetIsPatch &&
        canApplyAsarDeltaPatch(candidate.electronMajor ?? null));

    if (shouldUseCandidate) {
      targetUrl = candidate.url;
      targetVersion = candidate.version;
      targetName = typeof candidate.name === 'string' ? candidate.name : null;
      targetSize = typeof candidate.size === 'number' ? candidate.size : null;
      targetIsPatch =
        candidateIsPatch && canApplyAsarDeltaPatch(candidate.electronMajor ?? null);
      broadcastUpdateState({
        state: 'available',
        version: targetVersion,
        name: targetName,
        size: targetSize,
        url: targetUrl,
        isPatch: targetIsPatch,
        progress: 0,
        received: 0,
        total: targetSize || 0,
        error: null,
      });
    }
  }

  if (!targetUrl || !targetVersion || !isAllowedUpdateUrl(targetUrl, appUrl)) {
    broadcastUpdateState({
      state: 'error',
      progress: 0,
      error: 'No valid update found right now. Please try again.',
    });
    return { ok: false, error: 'No valid update available.' };
  }

  if (process.platform !== 'win32') {
    void shell.openExternal(targetUrl);
    return { ok: true, openedExternally: true };
  }

  isDownloadingUpdate = true;
  dismissedUpdateVersion = null;
  const cleanVer = normalizeVersionTag(targetVersion) || 'latest';
  let destPath;
  let displayName;
  let downloadOptions;

  if (targetIsPatch && canApplyAsarDeltaPatch(null)) {
    displayName = targetName || `Voskchat-Patch-${cleanVer}.asar.gz`;
    destPath = path.join(app.getPath('temp'), `voskchat-update-${cleanVer}.asar.staging`);
    downloadOptions = { minBytes: 8 * 1024, verifyType: 'asar-gz' };
  } else {
    targetIsPatch = false;
    const rawName = path.basename(targetName || `Voskchat-Setup-${cleanVer}.exe`);
    const safeName = rawName.replace(/[^a-zA-Z0-9._-]/g, '_') || 'Voskchat-Setup.exe';
    displayName = safeName.toLowerCase().endsWith('.exe') ? safeName : `${safeName}.exe`;
    destPath = path.join(app.getPath('temp'), displayName);
    downloadOptions = { minBytes: 512 * 1024, verifyType: 'exe' };
  }

  broadcastUpdateState({
    state: 'downloading',
    version: targetVersion,
    name: displayName,
    size: targetSize || updateState.size || null,
    url: targetUrl,
    isPatch: targetIsPatch,
    progress: 0,
    received: 0,
    total: targetSize || updateState.size || 0,
    error: null,
  });

  try {
    await downloadFileWithRedirects(
      targetUrl,
      destPath,
      appUrl,
      (received, total) => {
        const effectiveTotal = total || targetSize || updateState.size || 0;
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
      },
      downloadOptions
    );

    broadcastUpdateState({
      state: 'installing',
      progress: 100,
      error: null,
    });

    let launchInfo;
    if (targetIsPatch) {
      const targetAsarPath = path.join(process.resourcesPath, 'app.asar');
      launchInfo = await launchWindowsAsarPatchUpdater(destPath, targetAsarPath);
    } else {
      launchInfo = await launchWindowsSilentUpdater(destPath);
    }
    const startedFlagPath = launchInfo?.startedFlagPath ?? null;

    const triggerSelfExit = () => {
      isQuitting = true;
      clearSplashTimers();
      clearUpdateTimers();
      closeSplashWindow();
      closeToastWindow();
      if (tray) {
        try {
          tray.destroy();
        } catch {
          // Ignore tray cleanup errors
        }
        tray = null;
      }
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.destroy();
      }
      try {
        app.releaseSingleInstanceLock();
      } catch {
        // Ignore lock release errors
      }
      app.quit();
      setTimeout(() => {
        app.exit(0);
      }, 1500);
    };

    if (!startedFlagPath) {
      setTimeout(() => {
        triggerSelfExit();
      }, 450);
    } else {
      const waitForFlag = (flagPath, timeoutMs, onConfirmed, onTimeout) => {
        const waitStartedAt = Date.now();
        const tick = () => {
          if (rawFs.existsSync(flagPath)) {
            onConfirmed();
            return;
          }
          if (Date.now() - waitStartedAt >= timeoutMs) {
            onTimeout();
            return;
          }
          setTimeout(tick, 150);
        };
        setTimeout(tick, 250);
      };

      const failHelper = () => {
        isDownloadingUpdate = false;
        broadcastUpdateState({
          state: 'error',
          progress: 0,
          error: 'Could not start update helper. Please retry.',
        });
      };

      waitForFlag(
        startedFlagPath,
        12000,
        () => {
          appendUpdaterLog('Patch helper confirmed running; exiting app for swap.');
          triggerSelfExit();
        },
        () => {
          appendUpdaterLog('PS1 patch helper did not confirm within 12s; trying CMD fallback.');
          if (!targetIsPatch) {
            failHelper();
            return;
          }
          const targetAsarPath = path.join(process.resourcesPath, 'app.asar');
          launchWindowsCmdPatchFallback(destPath, targetAsarPath)
            .then((cmdInfo) => {
              waitForFlag(
                cmdInfo.startedFlagPath,
                5000,
                () => {
                  appendUpdaterLog('CMD fallback confirmed running; exiting app for swap.');
                  triggerSelfExit();
                },
                () => {
                  appendUpdaterLog('CMD fallback did not confirm within 5s; aborting auto-exit.');
                  failHelper();
                }
              );
            })
            .catch(() => {
              failHelper();
            });
        }
      );
    }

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

function refreshTrayMenu() {
  if (!tray) return;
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
      label: 'Open on PC Startup',
      type: 'checkbox',
      checked: getAutoLaunchEnabled(),
      enabled: isAutoLaunchPlatformSupported(),
      click: (menuItem) => {
        applyAutoLaunchSetting(Boolean(menuItem.checked), true);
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
  refreshTrayMenu();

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
  if (!trimmed || trimmed.length > 500000) return '';
  if (
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://') ||
    trimmed.startsWith('data:image/')
  ) {
    return trimmed;
  }
  if (trimmed.startsWith('/')) {
    try {
      return new URL(trimmed, resolveAppUrl()).toString();
    } catch {
      return '';
    }
  }
  return '';
}

function computeToastWindowHeight(count) {
  const safeCount = Math.max(1, Math.min(TOAST_MAX_STACK, count));
  const fallback = safeCount * TOAST_CARD_HEIGHT + (safeCount - 1) * TOAST_GAP + TOAST_PADDING;
  return Math.max(fallback, toastDesiredHeight || 0);
}

function positionToastWindow(count) {
  if (!toastWindow || toastWindow.isDestroyed()) return;
  const display = screen.getPrimaryDisplay();
  const area = display?.workArea || { x: 0, y: 0, width: 1280, height: 720 };
  const rawHeight = computeToastWindowHeight(count || toastItems.size || 1);
  const height = Math.max(96, Math.min(Math.max(240, area.height - 24), rawHeight));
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
    if (!entry.hovered && !entry.focused) {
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
  toastFocusIds.delete(String(id));
  if (toastFocusIds.size === 0 && toastWindow && !toastWindow.isDestroyed()) {
    try {
      toastWindow.setFocusable(false);
    } catch {
      // Ignore on unsupported platforms
    }
  }
  if (!toastWindow || toastWindow.isDestroyed()) return;
  if (!immediate) {
    toastWindow.webContents.send('vosk:toast-remove', id);
  }
  if (toastItems.size === 0 && toastPendingPayloads.length === 0) {
    toastDesiredHeight = 0;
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
  toastFocusIds.clear();
  toastDesiredHeight = 0;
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
    focused: false,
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
  const kind =
    rawPayload.kind === 'channel'
      ? 'channel'
      : rawPayload.kind === 'game'
        ? 'game'
        : 'dm';
  const payload = {
    id: String(rawPayload.id || Date.now()).slice(0, 120),
    kind,
    authorUid: String(rawPayload.authorUid || '').slice(0, 128),
    authorName: String(rawPayload.authorName || 'Voskchat').slice(0, 80),
    authorAvatar: sanitizeToastAvatar(rawPayload.authorAvatar),
    authorStatus:
      rawPayload.authorStatus === 'idle' ||
      rawPayload.authorStatus === 'dnd' ||
      rawPayload.authorStatus === 'offline'
        ? rawPayload.authorStatus
        : 'online',
    contextLabel: String(
      rawPayload.contextLabel || (kind === 'game' ? 'Playing' : 'Direct Message')
    ).slice(0, 80),
    preview: String(rawPayload.preview || 'Sent a message').slice(0, 240),
    gameName:
      kind === 'game' && rawPayload.gameName
        ? String(rawPayload.gameName).slice(0, 80)
        : '',
    gameCoverUrl:
      kind === 'game' ? sanitizeToastAvatar(rawPayload.gameCoverUrl) : '',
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
  ipcMain.handle('vosk:get-auto-launch', () => ({
    supported: isAutoLaunchPlatformSupported(),
    enabled: getAutoLaunchEnabled(),
  }));
  ipcMain.handle('vosk:set-auto-launch', (_event, enabled) => {
    const next = applyAutoLaunchSetting(Boolean(enabled), true);
    return {
      ok: true,
      supported: isAutoLaunchPlatformSupported(),
      enabled: next,
    };
  });
  ipcMain.handle('vosk:get-update-status', () => getUpdateSnapshot());
  ipcMain.handle('vosk:check-for-update', () => checkForDesktopUpdate());
  ipcMain.handle('vosk:install-update', (_event, candidate) =>
    downloadAndInstallUpdate(candidate)
  );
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
  ipcMain.handle('vosk:get-display-sources', async () => {
    try {
      const sources = await desktopCapturer.getSources({
        types: ['window', 'screen'],
        thumbnailSize: { width: 480, height: 270 },
        fetchWindowIcons: true,
      });
      return sources
        .filter((s) => {
          if (!s || !s.id) return false;
          if (s.id.startsWith('window:') && !String(s.name || '').trim()) {
            return false;
          }
          return true;
        })
        .map((s) => ({
          id: s.id,
          name: String(s.name || (s.id.startsWith('screen:') ? 'Screen' : 'Window')),
          kind: s.id.startsWith('screen:') ? 'screen' : 'window',
          thumbnail: s.thumbnail && !s.thumbnail.isEmpty() ? s.thumbnail.toDataURL() : '',
          appIcon: s.appIcon && !s.appIcon.isEmpty() ? s.appIcon.toDataURL() : '',
        }));
    } catch {
      return [];
    }
  });
  ipcMain.handle('vosk:select-display-source', (_event, payload) => {
    if (!payload || typeof payload.sourceId !== 'string' || !payload.sourceId.trim()) {
      pendingSelectedDisplaySource = null;
      return { ok: false };
    }
    pendingSelectedDisplaySource = {
      id: payload.sourceId.trim(),
      withAudio: payload.withAudio !== false,
      expiresAt: Date.now() + 15000,
    };
    return { ok: true };
  });
  ipcMain.handle('vosk:clear-display-source', () => {
    pendingSelectedDisplaySource = null;
    return true;
  });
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
    if (entry.hovered || entry.focused) {
      if (entry.timer) {
        const elapsed = Date.now() - entry.timerStartedAt;
        entry.remainingMs = Math.max(800, entry.remainingMs - elapsed);
        clearItemTimer(entry);
      }
    } else if (toastWindow && !toastWindow.isDestroyed() && toastWindow.isVisible()) {
      scheduleItemAutoHide(String(id), entry.remainingMs);
    }
  });
  ipcMain.on('vosk:toast-focus', (_event, id, active) => {
    const key = id ? String(id) : '';
    const isActive = Boolean(active);
    if (key) {
      const entry = toastItems.get(key);
      if (entry) {
        entry.focused = isActive;
        if (isActive) {
          if (entry.timer) {
            const elapsed = Date.now() - entry.timerStartedAt;
            entry.remainingMs = Math.max(1500, entry.remainingMs - elapsed);
            clearItemTimer(entry);
          }
        } else if (!entry.hovered && toastWindow && !toastWindow.isDestroyed() && toastWindow.isVisible()) {
          scheduleItemAutoHide(key, Math.max(2500, entry.remainingMs));
        }
      }
      if (isActive) {
        toastFocusIds.add(key);
      } else {
        toastFocusIds.delete(key);
      }
    }
    if (toastWindow && !toastWindow.isDestroyed()) {
      try {
        if (toastFocusIds.size > 0) {
          toastWindow.setFocusable(true);
          toastWindow.focus();
        } else {
          toastWindow.setFocusable(false);
        }
      } catch {
        // Ignore on platforms where setFocusable is unsupported
      }
    }
  });
  ipcMain.on('vosk:toast-reply', (_event, payload) => {
    if (!payload || typeof payload !== 'object') return;
    const text = typeof payload.text === 'string' ? payload.text.trim().slice(0, 2000) : '';
    if (!text) return;
    const id = payload.id ? String(payload.id) : '';
    if (id) {
      toastFocusIds.delete(id);
    }
    if (toastFocusIds.size === 0 && toastWindow && !toastWindow.isDestroyed()) {
      try {
        toastWindow.setFocusable(false);
      } catch {
        // Ignore
      }
    }
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('vosk:notification-reply', {
        id,
        kind: payload.kind === 'channel' ? 'channel' : 'dm',
        authorUid: payload.authorUid ? String(payload.authorUid).slice(0, 128) : '',
        serverId: payload.serverId ? String(payload.serverId).slice(0, 128) : null,
        channelId: payload.channelId ? String(payload.channelId).slice(0, 128) : null,
        text,
      });
    }
  });
  ipcMain.on('vosk:toast-mute', (_event, payload) => {
    if (!payload || typeof payload !== 'object') return;
    const scope =
      payload.scope === '1h' || payload.scope === 'forever' ? payload.scope : 'thread';
    if (mainWindow && !mainWindow.isDestroyed()) {
      const muteKind =
        payload.kind === 'channel'
          ? 'channel'
          : payload.kind === 'game'
            ? 'game'
            : 'dm';
      mainWindow.webContents.send('vosk:notification-mute', {
        scope,
        kind: muteKind,
        authorUid: payload.authorUid ? String(payload.authorUid).slice(0, 128) : '',
        authorName: payload.authorName ? String(payload.authorName).slice(0, 80) : '',
        contextLabel: payload.contextLabel ? String(payload.contextLabel).slice(0, 80) : '',
        serverId: payload.serverId ? String(payload.serverId).slice(0, 128) : null,
        channelId: payload.channelId ? String(payload.channelId).slice(0, 128) : null,
      });
    }
  });
  ipcMain.on('vosk:toast-resize', (_event, height) => {
    if (!toastWindow || toastWindow.isDestroyed()) return;
    const parsed = Math.ceil(Number(height) || 0);
    if (parsed > 0) {
      toastDesiredHeight = parsed;
      if (toastItems.size > 0) {
        positionToastWindow(toastItems.size);
      }
    }
  });
  ipcMain.on('vosk:toast-count', (_event, count) => {
    if (!toastWindow || toastWindow.isDestroyed()) return;
    const n = Math.max(0, Number(count) || 0);
    if (n === 0 && toastItems.size === 0 && toastPendingPayloads.length === 0) {
      toastDesiredHeight = 0;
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

let gotSingleInstanceLock = app.requestSingleInstanceLock();
const isRelaunchArg =
  process.argv.includes('--updated-relaunch') || process.argv.includes('--updated');
if (!gotSingleInstanceLock && isRelaunchArg) {
  for (let retry = 0; retry < 12 && !gotSingleInstanceLock; retry += 1) {
    try {
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 350);
    } catch {
      break;
    }
    gotSingleInstanceLock = app.requestSingleInstanceLock();
  }
}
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
    syncInitialAutoLaunch();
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
    if (tray) {
      try {
        tray.destroy();
      } catch {
        // Ignore tray cleanup errors
      }
      tray = null;
    }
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
