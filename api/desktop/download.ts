const GITHUB_REPO = 'Amoozify/cadence';
const CACHE_TTL_MS = 10 * 60_000;
const NEGATIVE_CACHE_TTL_MS = 30_000;

export interface DesktopInstallerInfo {
  available: boolean;
  url: string | null;
  name: string | null;
  version: string | null;
  size: number | null;
  patchUrl?: string | null;
  patchName?: string | null;
  patchSize?: number | null;
  patchElectronMajor?: number | null;
  publishedAt?: string | null;
  reason?: string;
}

interface GitHubAsset {
  name?: string;
  browser_download_url?: string;
  size?: number;
}

interface GitHubRelease {
  tag_name?: string;
  draft?: boolean;
  prerelease?: boolean;
  published_at?: string;
  assets?: GitHubAsset[];
}

let cachedInfo: DesktopInstallerInfo | null = null;
let cachedAt = 0;
let lastGoodInfo: DesktopInstallerInfo | null = null;

interface ParsedSemver {
  major: number;
  minor: number;
  patch: number;
  isPrerelease: boolean;
  prerelease: string;
}

function parseSemverTag(raw: string | null | undefined): ParsedSemver | null {
  if (!raw || typeof raw !== 'string') return null;
  const clean = raw.trim().replace(/^v/i, '');
  const match = clean.match(/^(\d+)(?:\.(\d+))?(?:\.(\d+))?(?:-([0-9A-Za-z.-]+))?/);
  if (!match) return null;
  return {
    major: Number.parseInt(match[1] || '0', 10) || 0,
    minor: Number.parseInt(match[2] || '0', 10) || 0,
    patch: Number.parseInt(match[3] || '0', 10) || 0,
    isPrerelease: Boolean(match[4]),
    prerelease: match[4] || '',
  };
}

function compareSemverDesc(aRaw: string | null | undefined, bRaw: string | null | undefined): number {
  const a = parseSemverTag(aRaw);
  const b = parseSemverTag(bRaw);
  if (!a && !b) return 0;
  if (!a) return 1;
  if (!b) return -1;
  if (a.major !== b.major) return b.major - a.major;
  if (a.minor !== b.minor) return b.minor - a.minor;
  if (a.patch !== b.patch) return b.patch - a.patch;
  if (a.isPrerelease !== b.isPrerelease) return a.isPrerelease ? 1 : -1;
  return b.prerelease.localeCompare(a.prerelease);
}

function getDirectEnvUrl(): string | null {
  const raw =
    process.env.DESKTOP_DOWNLOAD_URL?.trim() ||
    process.env.VITE_DESKTOP_DOWNLOAD_URL?.trim() ||
    '';
  if (!raw) return null;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return null;
    }
    // Never redirect the user to a GitHub Releases HTML page
    if (
      parsed.hostname.toLowerCase() === 'github.com' &&
      /\/releases(\/latest)?\/?$/i.test(parsed.pathname)
    ) {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

function pickInstallerAsset(release: GitHubRelease | null | undefined): GitHubAsset | null {
  if (!release || release.draft || !Array.isArray(release.assets)) return null;
  const exes = release.assets.filter(
    (asset) =>
      typeof asset?.name === 'string' &&
      typeof asset?.browser_download_url === 'string' &&
      asset.name.toLowerCase().endsWith('.exe')
  );
  if (exes.length === 0) return null;
  return (
    exes.find((asset) => /setup/i.test(asset.name || '')) ||
    exes[0]
  );
}

function pickPatchAsset(
  release: GitHubRelease | null | undefined
): { asset: GitHubAsset; electronMajor: number | null } | null {
  if (!release || release.draft || !Array.isArray(release.assets)) return null;
  const patch = release.assets.find(
    (asset) =>
      typeof asset?.name === 'string' &&
      typeof asset?.browser_download_url === 'string' &&
      /\.asar\.gz$/i.test(asset.name)
  );
  if (!patch) return null;
  const match = patch.name?.match(/-e(\d+)-/i);
  const electronMajor = match ? Number.parseInt(match[1], 10) || null : null;
  return { asset: patch, electronMajor };
}

function buildInfoFromRelease(release: GitHubRelease | null | undefined): DesktopInstallerInfo | null {
  if (!release || release.draft) return null;
  const asset = pickInstallerAsset(release);
  const patch = pickPatchAsset(release);
  if (!asset?.browser_download_url && !patch?.asset.browser_download_url) {
    return null;
  }
  return {
    available: true,
    url: asset?.browser_download_url || patch?.asset.browser_download_url || null,
    name: asset?.name || patch?.asset.name || 'Voskchat-Setup.exe',
    version: release.tag_name || null,
    size: typeof asset?.size === 'number' ? asset.size : typeof patch?.asset.size === 'number' ? patch.asset.size : null,
    patchUrl: patch?.asset.browser_download_url || null,
    patchName: patch?.asset.name || null,
    patchSize: typeof patch?.asset.size === 'number' ? patch.asset.size : null,
    patchElectronMajor: patch?.electronMajor ?? null,
    publishedAt: release.published_at || null,
  };
}

/**
 * Fallback that avoids the GitHub REST API (60 req/hr unauthenticated per shared cloud IP)
 * by inspecting the 302 redirect on `/releases/latest` and verifying the `.exe` asset directly.
 */
async function resolveViaLatestRedirect(): Promise<DesktopInstallerInfo | null> {
  try {
    const res = await fetch(`https://github.com/${GITHUB_REPO}/releases/latest`, {
      method: 'HEAD',
      redirect: 'manual',
      headers: { 'User-Agent': 'Voskchat-Desktop-Resolver' },
      signal: AbortSignal.timeout(6000),
    });
    const loc = res.headers.get('location') || '';
    const match = loc.match(/\/releases\/tag\/([^/?#]+)/i);
    if (!match) return null;
    const tag = decodeURIComponent(match[1]);
    const cleanVer = tag.replace(/^v/i, '');
    const exeName = `Voskchat-Setup-${cleanVer}.exe`;
    const exeUrl = `https://github.com/${GITHUB_REPO}/releases/download/${encodeURIComponent(tag)}/${encodeURIComponent(exeName)}`;
    const headAsset = await fetch(exeUrl, {
      method: 'HEAD',
      redirect: 'manual',
      headers: { 'User-Agent': 'Voskchat-Desktop-Resolver' },
      signal: AbortSignal.timeout(6000),
    });
    if (headAsset.status === 200 || headAsset.status === 302 || headAsset.status === 301) {
      return {
        available: true,
        url: exeUrl,
        name: exeName,
        version: tag,
        size: null,
      };
    }
    return null;
  } catch {
    return null;
  }
}

export async function resolveDesktopInstaller(
  options: { bypassCache?: boolean } = {}
): Promise<DesktopInstallerInfo> {
  const directUrl = getDirectEnvUrl();
  if (directUrl) {
    let fileName = 'Voskchat-Setup.exe';
    try {
      const parsed = new URL(directUrl);
      const last = parsed.pathname.split('/').filter(Boolean).pop();
      if (last && last.toLowerCase().endsWith('.exe')) {
        fileName = decodeURIComponent(last);
      }
    } catch {
      // Keep default filename
    }
    return {
      available: true,
      url: directUrl,
      name: fileName,
      version: null,
      size: null,
    };
  }

  const now = Date.now();
  const ttl = cachedInfo?.available ? CACHE_TTL_MS : NEGATIVE_CACHE_TTL_MS;
  if (!options.bypassCache && cachedInfo && now - cachedAt < ttl) {
    return cachedInfo;
  }

  const headers: Record<string, string> = {
    Accept: 'application/vnd.github+json',
    'User-Agent': 'Voskchat-Desktop-Resolver',
    'Cache-Control': 'no-cache',
  };
  const ghToken = process.env.GITHUB_TOKEN?.trim();
  if (ghToken) {
    headers.Authorization = `Bearer ${ghToken}`;
  }

  try {
    let sawRateLimit = false;
    let sawApiError = false;
    let sawValidEmpty = false;
    const releasePool: GitHubRelease[] = [];

    const latestRes = await fetch(`https://api.github.com/repos/${GITHUB_REPO}/releases/latest`, {
      headers,
      cache: 'no-store',
      signal: AbortSignal.timeout(8000),
    });
    if (latestRes.ok) {
      const single = (await latestRes.json()) as GitHubRelease;
      if (single && typeof single === 'object') {
        releasePool.push(single);
      }
    } else if (latestRes.status === 403 || latestRes.status === 429) {
      sawRateLimit = true;
    } else if (latestRes.status === 404) {
      sawValidEmpty = true;
    } else {
      sawApiError = true;
    }

    const candidates: DesktopInstallerInfo[] = [];
    const pushRelease = (release: GitHubRelease) => {
      const built = buildInfoFromRelease(release);
      if (built) candidates.push(built);
    };
    releasePool.forEach(pushRelease);

    if (candidates.length === 0 && !sawRateLimit) {
      const listRes = await fetch(`https://api.github.com/repos/${GITHUB_REPO}/releases?per_page=15`, {
        headers,
        cache: 'no-store',
        signal: AbortSignal.timeout(8000),
      });
      if (listRes.ok) {
        const list = (await listRes.json()) as GitHubRelease[];
        if (Array.isArray(list)) {
          list.forEach(pushRelease);
          if (list.length === 0) sawValidEmpty = true;
        }
      } else if (listRes.status === 403 || listRes.status === 429) {
        sawRateLimit = true;
      } else if (listRes.status !== 404) {
        sawApiError = true;
      }
    }

    if (candidates.length > 0) {
      const seenTags = new Set<string>();
      const deduped = candidates.filter((c) => {
        const key = (c.version || c.url || '').toLowerCase();
        if (!key || seenTags.has(key)) return !key;
        seenTags.add(key);
        return true;
      });
      deduped.sort((a, b) => {
        const cmp = compareSemverDesc(a.version, b.version);
        if (cmp !== 0) return cmp;
        const tA = a.publishedAt ? Date.parse(a.publishedAt) || 0 : 0;
        const tB = b.publishedAt ? Date.parse(b.publishedAt) || 0 : 0;
        return tB - tA;
      });
      const best = deduped[0];
      cachedInfo = best;
      lastGoodInfo = best;
      cachedAt = now;
      return best;
    }

    // Fallback when the REST API is rate-limited or transiently failing
    if (sawRateLimit || sawApiError) {
      const fallback = await resolveViaLatestRedirect();
      if (fallback) {
        cachedInfo = fallback;
        lastGoodInfo = fallback;
        cachedAt = now;
        return fallback;
      }
      if (lastGoodInfo) {
        return lastGoodInfo;
      }
      return {
        available: false,
        url: null,
        name: null,
        version: null,
        size: null,
        reason: sawRateLimit ? 'rate_limited' : 'lookup_failed',
      };
    }

    const missing: DesktopInstallerInfo = {
      available: false,
      url: null,
      name: null,
      version: null,
      size: null,
      reason: sawValidEmpty ? 'no_release' : 'lookup_failed',
    };
    cachedInfo = missing;
    cachedAt = now;
    return missing;
  } catch {
    const fallback = await resolveViaLatestRedirect();
    if (fallback) {
      cachedInfo = fallback;
      lastGoodInfo = fallback;
      cachedAt = now;
      return fallback;
    }
    if (lastGoodInfo) {
      return lastGoodInfo;
    }
    return {
      available: false,
      url: null,
      name: null,
      version: null,
      size: null,
      reason: 'lookup_failed',
    };
  }
}

export async function GET(request: Request): Promise<Response> {
  const reqUrl = new URL(request.url);
  const wantMeta =
    reqUrl.searchParams.get('meta') === '1' ||
    reqUrl.searchParams.get('check') === '1';
  const bypassCache = reqUrl.searchParams.get('fresh') === '1';

  const info = await resolveDesktopInstaller({ bypassCache });

  if (wantMeta) {
    return Response.json(info, {
      status: 200,
      headers: {
        'Cache-Control': 'no-store, max-age=0',
      },
    });
  }

  if (info.available && info.url) {
    return new Response(null, {
      status: 302,
      headers: {
        Location: info.url,
        'Cache-Control': 'no-store',
      },
    });
  }

  return Response.json(
    {
      error: info.reason || 'no_release',
      message: 'No Windows .exe installer release is published yet.',
    },
    {
      status: 404,
      headers: {
        'Cache-Control': 'no-store',
      },
    }
  );
}
