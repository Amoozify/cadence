const GITHUB_REPO = 'Amoozify/cadence';
const CACHE_TTL_MS = 60_000;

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

export async function resolveDesktopInstaller(): Promise<DesktopInstallerInfo> {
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
  if (cachedInfo && now - cachedAt < CACHE_TTL_MS) {
    return cachedInfo;
  }

  const headers: Record<string, string> = {
    Accept: 'application/vnd.github+json',
    'User-Agent': 'Voskchat-Desktop-Resolver',
  };

  try {
    const latestRes = await fetch(
      `https://api.github.com/repos/${GITHUB_REPO}/releases/latest`,
      { headers, signal: AbortSignal.timeout(8000) }
    );

    if (latestRes.ok) {
      const release = (await latestRes.json()) as GitHubRelease;
      const asset = pickInstallerAsset(release);
      if (asset?.browser_download_url) {
        const patch = pickPatchAsset(release);
        const info: DesktopInstallerInfo = {
          available: true,
          url: asset.browser_download_url,
          name: asset.name || 'Voskchat-Setup.exe',
          version: release.tag_name || null,
          size: typeof asset.size === 'number' ? asset.size : null,
          patchUrl: patch?.asset.browser_download_url || null,
          patchName: patch?.asset.name || null,
          patchSize: typeof patch?.asset.size === 'number' ? patch.asset.size : null,
          patchElectronMajor: patch?.electronMajor ?? null,
          publishedAt: release.published_at || null,
        };
        cachedInfo = info;
        cachedAt = now;
        return info;
      }
    }

    const listRes = await fetch(
      `https://api.github.com/repos/${GITHUB_REPO}/releases?per_page=5`,
      { headers, signal: AbortSignal.timeout(8000) }
    );

    if (listRes.ok) {
      const releases = (await listRes.json()) as GitHubRelease[];
      if (Array.isArray(releases)) {
        for (const release of releases) {
          const asset = pickInstallerAsset(release);
          if (asset?.browser_download_url) {
            const patch = pickPatchAsset(release);
            const info: DesktopInstallerInfo = {
              available: true,
              url: asset.browser_download_url,
              name: asset.name || 'Voskchat-Setup.exe',
              version: release.tag_name || null,
              size: typeof asset.size === 'number' ? asset.size : null,
              patchUrl: patch?.asset.browser_download_url || null,
              patchName: patch?.asset.name || null,
              patchSize: typeof patch?.asset.size === 'number' ? patch.asset.size : null,
              patchElectronMajor: patch?.electronMajor ?? null,
              publishedAt: release.published_at || null,
            };
            cachedInfo = info;
            cachedAt = now;
            return info;
          }
        }
      }
    }

    const missing: DesktopInstallerInfo = {
      available: false,
      url: null,
      name: null,
      version: null,
      size: null,
      reason: 'no_release',
    };
    cachedInfo = missing;
    cachedAt = now;
    return missing;
  } catch {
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

  const info = await resolveDesktopInstaller();

  if (wantMeta) {
    return Response.json(info, {
      status: 200,
      headers: {
        'Cache-Control': 'public, max-age=60',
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
