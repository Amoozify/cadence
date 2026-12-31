export interface GameCoverResult {
  name: string;
  coverUrl: string | null;
  fallbackUrl: string | null;
  proxyUrl?: string | null;
  matchedTitle?: string;
  source?: 'steam' | 'wikipedia';
}

interface CacheEntry {
  result: GameCoverResult;
  expiresAt: number;
}

const HIT_TTL_MS = 24 * 60 * 60 * 1000;
const MISS_TTL_MS = 2 * 60 * 1000;
const MAX_CACHE_ENTRIES = 500;
const MAX_PROXY_IMAGE_BYTES = 5 * 1024 * 1024;
const ALLOWED_IMAGE_HOSTS = new Set([
  'shared.akamai.steamstatic.com',
  'cdn.akamai.steamstatic.com',
  'cdn.cloudflare.steamstatic.com',
  'steamcdn-a.akamaihd.net',
  'shared.fastly.steamstatic.com',
  'upload.wikimedia.org',
  'thumb.wikimedia.org',
]);
const coverCache = new Map<string, CacheEntry>();

function buildProxyUrl(rawUrl: string | null): string | null {
  if (!rawUrl || !isAllowedGameCoverUrl(rawUrl)) return null;
  return `/api/game-cover?proxy=1&url=${encodeURIComponent(rawUrl)}`;
}

export function isAllowedGameCoverUrl(value: unknown): value is string {
  if (!isSafeHttpsUrl(value)) return false;
  try {
    const parsed = new URL(value.trim());
    return ALLOWED_IMAGE_HOSTS.has(parsed.hostname.toLowerCase());
  } catch {
    return false;
  }
}

export async function fetchProxiedGameCover(
  rawUrl: string
): Promise<{ status: number; contentType?: string; body?: Buffer; error?: string }> {
  if (!isAllowedGameCoverUrl(rawUrl)) {
    return { status: 400, error: 'Unsupported cover image host.' };
  }
  try {
    const res = await fetch(rawUrl.trim(), {
      redirect: 'manual',
      headers: {
        Accept: 'image/avif,image/webp,image/apng,image/*,*/*;q=0.8',
        'User-Agent': 'Voskchat/1.0',
      },
      signal: AbortSignal.timeout(6500),
    });
    if (!res.ok) {
      return { status: 502, error: 'Upstream cover image failed.' };
    }
    const contentType = res.headers.get('content-type') || '';
    if (!contentType.toLowerCase().startsWith('image/')) {
      return { status: 502, error: 'Upstream response is not an image.' };
    }
    const contentLength = Number(res.headers.get('content-length') || '0');
    if (contentLength > MAX_PROXY_IMAGE_BYTES) {
      return { status: 413, error: 'Cover image too large.' };
    }
    const arr = await res.arrayBuffer();
    if (arr.byteLength === 0 || arr.byteLength > MAX_PROXY_IMAGE_BYTES) {
      return { status: 502, error: 'Invalid cover image size.' };
    }
    return {
      status: 200,
      contentType,
      body: Buffer.from(arr),
    };
  } catch {
    return { status: 502, error: 'Failed to fetch cover image.' };
  }
}

function normalizeTitle(input: string): string {
  return input
    .toLowerCase()
    .replace(/['’®™:–—-]/g, ' ')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function isSafeHttpsUrl(value: unknown): value is string {
  if (typeof value !== 'string' || !value.trim()) return false;
  try {
    const parsed = new URL(value.trim());
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

const PENALTY_TERMS = [
  'soundtrack',
  'ost',
  'artbook',
  'art book',
  'collector set',
  'dlc',
  'bundle',
  'upgrade',
  'season pass',
  'expansion',
  'demo',
  'playtest',
  'wallpaper',
  'starter pack',
  'coin',
  'skins',
];

function scoreCandidate(queryNorm: string, candidateName: string): number {
  const candNorm = normalizeTitle(candidateName);
  if (!candNorm) return -1000;

  let score = 0;
  if (candNorm === queryNorm) {
    score += 120;
  } else if (candNorm.startsWith(`${queryNorm} `) || candNorm.startsWith(queryNorm)) {
    score += 65;
  } else if (candNorm.includes(queryNorm)) {
    score += 35;
  }

  const qTokens = queryNorm.split(' ').filter(Boolean);
  const cTokens = new Set(candNorm.split(' ').filter(Boolean));
  let overlap = 0;
  for (const t of qTokens) {
    if (cTokens.has(t)) overlap += 1;
  }
  if (qTokens.length > 0) {
    score += Math.round((overlap / qTokens.length) * 40);
  }
  if (overlap === 0 && score < 30) {
    score -= 80;
  }

  // Prefer shorter/cleaner base titles over long editions
  score -= Math.max(0, candNorm.length - queryNorm.length) * 0.4;

  const lowerCand = candidateName.toLowerCase();
  for (const term of PENALTY_TERMS) {
    if (lowerCand.includes(term) && !queryNorm.includes(term)) {
      score -= 60;
    }
  }

  return score;
}

interface SteamSearchItem {
  id?: number;
  name?: string;
  tiny_image?: string;
}

async function lookupSteamCover(query: string, queryNorm: string): Promise<GameCoverResult | null> {
  const searchUrl = new URL('https://store.steampowered.com/api/storesearch/');
  searchUrl.searchParams.set('term', query);
  searchUrl.searchParams.set('l', 'english');
  searchUrl.searchParams.set('cc', 'US');

  const res = await fetch(searchUrl.toString(), {
    headers: {
      Accept: 'application/json',
      'User-Agent': 'Voskchat/1.0',
    },
    signal: AbortSignal.timeout(5500),
  });
  if (!res.ok) return null;

  const data = (await res.json()) as { items?: SteamSearchItem[] };
  const items = Array.isArray(data?.items) ? data.items : [];
  if (items.length === 0) return null;

  let bestItem: SteamSearchItem | null = null;
  let bestScore = -Infinity;
  for (const item of items.slice(0, 10)) {
    if (!item?.id || !item?.name) continue;
    const score = scoreCandidate(queryNorm, item.name);
    if (score > bestScore) {
      bestScore = score;
      bestItem = item;
    }
  }

  if (!bestItem || !bestItem.id || bestScore < 45) return null;

  const tinyUrl = isSafeHttpsUrl(bestItem.tiny_image) ? bestItem.tiny_image : null;
  let headerUrl: string | null = null;

  try {
    const detailsRes = await fetch(
      `https://store.steampowered.com/api/appdetails?appids=${encodeURIComponent(String(bestItem.id))}&filters=basic`,
      {
        headers: {
          Accept: 'application/json',
          'User-Agent': 'Voskchat/1.0',
        },
        signal: AbortSignal.timeout(4500),
      }
    );
    if (detailsRes.ok) {
      const detailsJson = (await detailsRes.json()) as Record<
        string,
        { success?: boolean; data?: { header_image?: string; capsule_imagev5?: string } }
      >;
      const entry = detailsJson?.[String(bestItem.id)];
      if (entry?.success && entry.data) {
        if (isSafeHttpsUrl(entry.data.header_image)) {
          headerUrl = entry.data.header_image;
        } else if (isSafeHttpsUrl(entry.data.capsule_imagev5)) {
          headerUrl = entry.data.capsule_imagev5;
        }
      }
    }
  } catch {
    // Fall back to tiny_image from storesearch
  }

  const appIdEncoded = encodeURIComponent(String(bestItem.id));
  const cdnHeaderUrl = `https://cdn.cloudflare.steamstatic.com/steam/apps/${appIdEncoded}/header.jpg`;
  const cdnLibraryUrl = `https://cdn.cloudflare.steamstatic.com/steam/apps/${appIdEncoded}/library_600x900.jpg`;

  let libraryAvailable = false;
  try {
    const libRes = await fetch(cdnLibraryUrl, {
      method: 'HEAD',
      headers: { 'User-Agent': 'Voskchat/1.0' },
      signal: AbortSignal.timeout(2500),
    });
    libraryAvailable = libRes.ok;
  } catch {
    libraryAvailable = false;
  }

  const wideCoverUrl = headerUrl || tinyUrl || cdnHeaderUrl;
  const coverUrl = libraryAvailable ? cdnLibraryUrl : wideCoverUrl;
  const fallbackUrl =
    coverUrl !== wideCoverUrl
      ? wideCoverUrl
      : coverUrl !== cdnHeaderUrl
      ? cdnHeaderUrl
      : tinyUrl && tinyUrl !== coverUrl
      ? tinyUrl
      : null;

  return {
    name: query,
    coverUrl,
    fallbackUrl,
    proxyUrl: buildProxyUrl(coverUrl),
    matchedTitle: bestItem.name,
    source: 'steam',
  };
}

interface WikiPage {
  title?: string;
  index?: number;
  thumbnail?: { source?: string };
}

async function lookupWikipediaCover(query: string, queryNorm: string): Promise<GameCoverResult | null> {
  const wikiUrl = new URL('https://en.wikipedia.org/w/api.php');
  wikiUrl.searchParams.set('action', 'query');
  wikiUrl.searchParams.set('generator', 'search');
  wikiUrl.searchParams.set('gsrsearch', `${query} video game`);
  wikiUrl.searchParams.set('gsrlimit', '5');
  wikiUrl.searchParams.set('prop', 'pageimages');
  wikiUrl.searchParams.set('piprop', 'thumbnail');
  wikiUrl.searchParams.set('pithumbsize', '360');
  wikiUrl.searchParams.set('format', 'json');
  wikiUrl.searchParams.set('origin', '*');

  const res = await fetch(wikiUrl.toString(), {
    headers: {
      Accept: 'application/json',
      'User-Agent': 'Voskchat/1.0',
    },
    signal: AbortSignal.timeout(5000),
  });
  if (!res.ok) return null;

  const data = (await res.json()) as { query?: { pages?: Record<string, WikiPage> } };
  const pages = Object.values(data?.query?.pages || {}).sort(
    (a, b) => (a.index ?? 99) - (b.index ?? 99)
  );

  for (const page of pages) {
    if (!page.title || !isSafeHttpsUrl(page.thumbnail?.source)) continue;
    const score = scoreCandidate(queryNorm, page.title);
    if (score >= 50) {
      return {
        name: query,
        coverUrl: page.thumbnail.source,
        fallbackUrl: null,
        proxyUrl: buildProxyUrl(page.thumbnail.source),
        matchedTitle: page.title,
        source: 'wikipedia',
      };
    }
  }

  return null;
}

function setCachedResult(key: string, result: GameCoverResult): void {
  if (coverCache.size >= MAX_CACHE_ENTRIES) {
    const firstKey = coverCache.keys().next().value;
    if (firstKey) coverCache.delete(firstKey);
  }
  coverCache.set(key, {
    result,
    expiresAt: Date.now() + (result.coverUrl ? HIT_TTL_MS : MISS_TTL_MS),
  });
}

export async function resolveGameCover(rawName: string): Promise<GameCoverResult> {
  const name = String(rawName || '')
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/\.exe$/i, '')
    .trim()
    .slice(0, 80);
  const queryNorm = normalizeTitle(name);
  if (!name || !queryNorm) {
    return { name, coverUrl: null, fallbackUrl: null, proxyUrl: null };
  }

  const cached = coverCache.get(queryNorm);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.result;
  }

  let found: GameCoverResult | null = null;
  try {
    found = await lookupSteamCover(name, queryNorm);
  } catch {
    found = null;
  }

  if (!found) {
    try {
      found = await lookupWikipediaCover(name, queryNorm);
    } catch {
      found = null;
    }
  }

  const result: GameCoverResult = found ?? {
    name,
    coverUrl: null,
    fallbackUrl: null,
  };
  setCachedResult(queryNorm, result);
  return result;
}

export async function GET(request: Request): Promise<Response> {
  const reqUrl = new URL(request.url);
  const wantsProxy = reqUrl.searchParams.get('proxy') === '1';

  if (wantsProxy) {
    const targetUrl = (reqUrl.searchParams.get('url') || '').trim();
    if (!targetUrl) {
      return Response.json({ error: 'Missing cover URL.' }, { status: 400 });
    }
    const proxied = await fetchProxiedGameCover(targetUrl);
    if (proxied.status !== 200 || !proxied.body) {
      return Response.json(
        { error: proxied.error || 'Cover proxy failed.' },
        { status: proxied.status }
      );
    }
    return new Response(new Uint8Array(proxied.body), {
      status: 200,
      headers: {
        'Content-Type': proxied.contentType || 'image/jpeg',
        'X-Content-Type-Options': 'nosniff',
        'Cache-Control': 'public, s-maxage=86400, stale-while-revalidate=604800',
      },
    });
  }

  const name = (reqUrl.searchParams.get('name') || '').trim();
  if (!name) {
    return Response.json({ error: 'Missing game name.' }, { status: 400 });
  }

  const result = await resolveGameCover(name);
  return Response.json(result, {
    status: 200,
    headers: {
      'Cache-Control': result.coverUrl
        ? 'public, s-maxage=86400, stale-while-revalidate=604800'
        : 'no-store, max-age=0',
    },
  });
}
