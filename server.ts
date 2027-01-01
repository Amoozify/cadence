import 'dotenv/config';
import express from 'express';
import type { Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { registerR2Routes } from './server/r2.ts';
import { registerTurnRoutes } from './server/turn.ts';
import { attachRealtimeWebSocketHub } from './server/realtime.ts';
import { registerRolesRoutes } from './server/rolesRoutes.ts';
import { supabaseProxyMiddleware } from './server/supabaseProxy.ts';
import {
  resolveMusicDaily,
  resolveMusicHome,
  resolveMusicRandom,
  resolveMusicRequest,
} from './api/music.ts';
import {
  DAILYMOTION_ID_RE,
  TMDB_ID_RE,
  resolveHlsProxy,
  resolveMovieDetail,
  resolveMoviesCatalog,
  resolveSeasonEpisodes,
  resolveTrailerHls,
} from './api/movies.ts';
import {
  getConfiguredPipedInstances,
  resolveYouTubeSearch,
  resolveYouTubeStreams,
  resolveYouTubeSuggestions,
  resolveYouTubeThumbProxy,
  resolveYouTubeTrending,
} from './api/youtube.ts';
import { resolveDesktopInstaller } from './api/desktop/download.ts';
import { fetchProxiedGameCover, resolveGameCover } from './api/game-cover.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

interface GiphyImageVariant {
  url?: string;
  webp?: string;
  width?: string;
  height?: string;
}

interface GiphyApiRecord {
  id: string;
  title?: string;
  images?: {
    fixed_width?: GiphyImageVariant;
    fixed_width_downsampled?: GiphyImageVariant;
    original?: GiphyImageVariant;
  };
}

interface GiphyGifItem {
  id: string;
  title: string;
  url: string;
  previewUrl: string;
  width: number;
  height: number;
}

function mapGiphyItems(records: GiphyApiRecord[] | undefined): GiphyGifItem[] {
  if (!Array.isArray(records)) return [];
  const items: GiphyGifItem[] = [];
  for (const rec of records) {
    const fixedWidth = rec.images?.fixed_width;
    const downsampled = rec.images?.fixed_width_downsampled;
    const original = rec.images?.original;
    const url = fixedWidth?.url || original?.url || '';
    const previewUrl =
      downsampled?.webp ||
      downsampled?.url ||
      fixedWidth?.webp ||
      fixedWidth?.url ||
      original?.url ||
      '';
    if (!url || !previewUrl) continue;
    const width = Number(fixedWidth?.width || downsampled?.width || 200) || 200;
    const height = Number(fixedWidth?.height || downsampled?.height || 150) || 150;
    items.push({
      id: rec.id,
      title: (rec.title || 'GIF').trim() || 'GIF',
      url,
      previewUrl,
      width,
      height,
    });
  }
  return items;
}

async function fetchFromGiphy(
  endpoint: 'trending' | 'search',
  params: Record<string, string>
): Promise<{ items: GiphyGifItem[]; totalCount: number }> {
  const apiKey = process.env.GIPHY_API_KEY?.trim();
  if (!apiKey) {
    const err = new Error('GIPHY API key is not configured on the server.');
    (err as Error & { statusCode?: number }).statusCode = 503;
    throw err;
  }

  const url = new URL(`https://api.giphy.com/v1/gifs/${endpoint}`);
  url.searchParams.set('api_key', apiKey);
  url.searchParams.set('rating', 'pg-13');
  url.searchParams.set('bundle', 'messaging_non_clips');
  for (const [k, v] of Object.entries(params)) {
    url.searchParams.set(k, v);
  }

  const upstream = await fetch(url.toString(), {
    headers: { Accept: 'application/json' },
    signal: AbortSignal.timeout(10000),
  });
  if (!upstream.ok) {
    const err = new Error(`GIPHY upstream error (${upstream.status})`);
    (err as Error & { statusCode?: number }).statusCode = upstream.status;
    throw err;
  }

  const payload = (await upstream.json()) as {
    data?: GiphyApiRecord[];
    pagination?: { total_count?: number };
  };

  return {
    items: mapGiphyItems(payload.data),
    totalCount: Number(payload.pagination?.total_count ?? 0),
  };
}

async function startServer() {
  const app = express();
  app.use('/api/supabase', supabaseProxyMiddleware);
  app.use(express.json());

  app.get('/api/giphy/trending', async (req: Request, res: Response) => {
    try {
      const limitNum = Math.min(
        36,
        Math.max(1, Number.parseInt(String(req.query.limit ?? '24'), 10) || 24)
      );
      const offsetNum = Math.max(
        0,
        Number.parseInt(String(req.query.offset ?? '0'), 10) || 0
      );
      const result = await fetchFromGiphy('trending', {
        limit: String(limitNum),
        offset: String(offsetNum),
      });
      res.json(result);
    } catch (err) {
      const status =
        (err as Error & { statusCode?: number }).statusCode || 502;
      res.status(status).json({
        error:
          err instanceof Error ? err.message : 'Failed to load trending GIFs',
      });
    }
  });

  app.get('/api/giphy/search', async (req: Request, res: Response) => {
    try {
      const q = String(req.query.q ?? '').trim();
      if (!q) {
        const limitNum = Math.min(
          36,
          Math.max(1, Number.parseInt(String(req.query.limit ?? '24'), 10) || 24)
        );
        const offsetNum = Math.max(
          0,
          Number.parseInt(String(req.query.offset ?? '0'), 10) || 0
        );
        const result = await fetchFromGiphy('trending', {
          limit: String(limitNum),
          offset: String(offsetNum),
        });
        res.json(result);
        return;
      }

      const limitNum = Math.min(
        36,
        Math.max(1, Number.parseInt(String(req.query.limit ?? '24'), 10) || 24)
      );
      const offsetNum = Math.max(
        0,
        Number.parseInt(String(req.query.offset ?? '0'), 10) || 0
      );
      const result = await fetchFromGiphy('search', {
        q,
        limit: String(limitNum),
        offset: String(offsetNum),
        lang: 'en',
      });
      res.json(result);
    } catch (err) {
      const status =
        (err as Error & { statusCode?: number }).statusCode || 502;
      res.status(status).json({
        error: err instanceof Error ? err.message : 'Failed to search GIFs',
      });
    }
  });

  interface CustomEmojiItem {
    id: string;
    name: string;
    url: string;
    animated: boolean;
    category: string;
    source: 'emoji.gg' | '7tv' | 'ffz';
    faves: number;
    author: string;
  }

  const EMOJI_GG_CATEGORIES: Record<number, string> = {
    1: 'Original Style',
    2: 'TV / Movie',
    3: 'Meme',
    4: 'Anime',
    5: 'Celebrity',
    6: 'Blobs',
    7: 'Thinking',
    8: 'Animated',
    10: 'Gaming',
    11: 'Letters',
    12: 'Other',
    13: 'Pepe',
    14: 'Logos',
    15: 'Cute',
    16: 'Utility',
    17: 'Animals',
    18: 'Recolors',
    19: 'Flags',
    20: 'Hearts',
    21: 'Pixel Art',
    22: 'Reactions',
    23: 'Aesthetic',
  };

  interface CustomEmojiCatalog {
    items: CustomEmojiItem[];
    categories: string[];
    fetchedAt: number;
    ffzTotal: number;
    stvTotal: number;
    stvAnimatedTotal: number;
  }

  let customEmojiCache: CustomEmojiCatalog | null = null;
  let customEmojiLoadPromise: Promise<CustomEmojiCatalog> | null = null;

  async function fetch7tvPage(
    query: string,
    page: number,
    limit: number,
    animatedOnly = false
  ): Promise<{ items: CustomEmojiItem[]; count: number }> {
    try {
      const safeLimit = Math.min(100, Math.max(1, limit));
      const safePage = Math.min(100, Math.max(1, page));
      const gql = animatedOnly
        ? `query($q: String!, $page: Int!, $limit: Int!) {
            emotes(query: $q, limit: $limit, page: $page, filter: { animated: true }, sort: { value: "popularity", order: DESCENDING }) {
              count
              items {
                id
                name
                animated
                owner { username }
                host { url files { name format } }
              }
            }
          }`
        : `query($q: String!, $page: Int!, $limit: Int!) {
            emotes(query: $q, limit: $limit, page: $page, sort: { value: "popularity", order: DESCENDING }) {
              count
              items {
                id
                name
                animated
                owner { username }
                host { url files { name format } }
              }
            }
          }`;
      const res = await fetch('https://7tv.io/v3/gql', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          query: gql,
          variables: { q: query, page: safePage, limit: safeLimit },
        }),
        signal: AbortSignal.timeout(9000),
      });
      if (!res.ok) return { items: [], count: 0 };
      const json = (await res.json()) as {
        data?: {
          emotes?: {
            count?: number;
            items?: Array<{
              id?: string;
              name?: string;
              animated?: boolean;
              owner?: { username?: string };
              host?: { url?: string; files?: Array<{ name?: string; format?: string }> };
            }>;
          };
        };
      };
      const rawItems = json.data?.emotes?.items ?? [];
      const count = Math.max(0, Number(json.data?.emotes?.count ?? 0) || 0);
      const out: CustomEmojiItem[] = [];
      for (const item of rawItems) {
        if (!item?.id || !item?.name || !item.host?.url) continue;
        const baseUrl = item.host.url.startsWith('//')
          ? `https:${item.host.url}`
          : item.host.url;
        const files = item.host.files ?? [];
        const chosen =
          files.find((f) => f.name === '2x.webp') ??
          files.find((f) => f.name === '2x.gif') ??
          files.find((f) => f.name === '1x.webp') ??
          files.find((f) => f.name?.startsWith('2x')) ??
          files[0];
        const fileName = chosen?.name || (item.animated ? '2x.gif' : '2x.webp');
        out.push({
          id: `7tv_${item.id}`,
          name: item.name.replace(/[^\w.-]/g, '_').slice(0, 40) || 'emote',
          url: `${baseUrl}/${fileName}`,
          animated: Boolean(item.animated),
          category: item.animated ? 'Animated' : 'Reactions',
          source: '7tv',
          faves: 750,
          author: item.owner?.username || '7TV Creator',
        });
      }
      return { items: out, count };
    } catch {
      return { items: [], count: 0 };
    }
  }

  async function fetchFfzPage(
    query: string,
    page: number,
    perPage: number
  ): Promise<{ items: CustomEmojiItem[]; total: number }> {
    try {
      const safePerPage = Math.min(200, Math.max(10, perPage));
      const safePage = Math.max(1, page);
      const url = new URL('https://api.frankerfacez.com/v1/emoticons');
      url.searchParams.set('page', String(safePage));
      url.searchParams.set('per_page', String(safePerPage));
      url.searchParams.set('sort', 'count-desc');
      if (query.trim()) {
        url.searchParams.set('q', query.trim());
      }
      const res = await fetch(url.toString(), {
        headers: { Accept: 'application/json' },
        signal: AbortSignal.timeout(9000),
      });
      if (!res.ok) return { items: [], total: 0 };
      const json = (await res.json()) as {
        _total?: number;
        emoticons?: Array<{
          id?: number;
          name?: string;
          public?: boolean;
          hidden?: boolean;
          usage_count?: number;
          owner?: { display_name?: string; name?: string };
          urls?: Record<string, string>;
          animated?: Record<string, string>;
        }>;
      };
      const total = Math.max(0, Number(json._total ?? 0) || 0);
      const rawItems = json.emoticons ?? [];
      const out: CustomEmojiItem[] = [];
      for (const item of rawItems) {
        if (!item?.id || !item?.name || item.hidden) continue;
        const animUrls = item.animated ?? {};
        const staticUrls = item.urls ?? {};
        const isAnimated = Boolean(animUrls['2'] || animUrls['1'] || animUrls['4']);
        const rawUrl = isAnimated
          ? animUrls['2'] || animUrls['1'] || animUrls['4']
          : staticUrls['2'] || staticUrls['1'] || staticUrls['4'];
        if (!rawUrl) continue;
        const fullUrl = rawUrl.startsWith('//') ? `https:${rawUrl}` : rawUrl;
        if (!fullUrl.startsWith('https://')) continue;
        out.push({
          id: `ffz_${item.id}`,
          name: item.name.replace(/[^\w.-]/g, '_').slice(0, 40) || 'emote',
          url: fullUrl,
          animated: isAnimated,
          category: isAnimated ? 'Animated' : 'Meme',
          source: 'ffz',
          faves: Number(item.usage_count ?? 0) || 300,
          author: item.owner?.display_name || item.owner?.name || 'FFZ Creator',
        });
      }
      return { items: out, total };
    } catch {
      return { items: [], total: 0 };
    }
  }

  async function loadCustomEmojiCatalog(): Promise<CustomEmojiCatalog> {
    if (customEmojiCache && Date.now() - customEmojiCache.fetchedAt < 30 * 60 * 1000) {
      return customEmojiCache;
    }
    if (customEmojiLoadPromise) return customEmojiLoadPromise;

    customEmojiLoadPromise = (async () => {
      const emojiGgPromise = fetch('https://emoji.gg/api', {
        headers: { Accept: 'application/json' },
        signal: AbortSignal.timeout(12000),
      })
        .then(async (r) => (r.ok ? ((await r.json()) as Array<Record<string, unknown>>) : []))
        .catch(() => [] as Array<Record<string, unknown>>);

      // Fetch real 7TV popular pages (limit <= 100!) + animated sample + FFZ top pages + emoji.gg
      const stvStaticPages = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
      const stvAnimPages = [1, 2, 3, 4, 5];
      const ffzPages = [1, 2, 3, 4, 5];

      const [rawGg, stvResults, stvAnimResults, ffzResults] = await Promise.all([
        emojiGgPromise,
        Promise.all(stvStaticPages.map((p) => fetch7tvPage('', p, 100, false))),
        Promise.all(stvAnimPages.map((p) => fetch7tvPage('', p, 100, true))),
        Promise.all(ffzPages.map((p) => fetchFfzPage('', p, 200))),
      ]);

      const items: CustomEmojiItem[] = [];
      const seenUrls = new Set<string>();

      for (const rec of rawGg) {
        const catNum = Number(rec.category ?? 12);
        if (catNum === 9) continue; // Exclude NSFW
        const url = typeof rec.image === 'string' ? rec.image.trim() : '';
        if (!url || !url.startsWith('https://') || seenUrls.has(url)) continue;
        seenUrls.add(url);
        const title =
          typeof rec.title === 'string' && rec.title.trim()
            ? rec.title.trim()
            : 'emoji';
        items.push({
          id: `gg_${String(rec.id ?? title)}`,
          name: title,
          url,
          animated: url.toLowerCase().endsWith('.gif') || catNum === 8,
          category: EMOJI_GG_CATEGORIES[catNum] || 'Other',
          source: 'emoji.gg',
          faves: Number(rec.faves ?? 0) || 0,
          author:
            typeof rec.submitted_by === 'string' && rec.submitted_by.trim()
              ? rec.submitted_by.trim()
              : 'Community',
        });
      }

      let stvTotal = 0;
      for (const page of stvResults) {
        if (page.count > stvTotal) stvTotal = page.count;
        for (const item of page.items) {
          if (seenUrls.has(item.url)) continue;
          seenUrls.add(item.url);
          items.push(item);
        }
      }

      let stvAnimatedTotal = 0;
      for (const page of stvAnimResults) {
        if (page.count > stvAnimatedTotal) stvAnimatedTotal = page.count;
        for (const item of page.items) {
          if (seenUrls.has(item.url)) continue;
          seenUrls.add(item.url);
          items.push(item);
        }
      }

      let ffzTotal = 0;
      for (const page of ffzResults) {
        if (page.total > ffzTotal) ffzTotal = page.total;
        for (const item of page.items) {
          if (seenUrls.has(item.url)) continue;
          seenUrls.add(item.url);
          items.push(item);
        }
      }

      const catSet = new Set<string>();
      for (const item of items) {
        catSet.add(item.category);
      }
      const categories = Array.from(catSet).sort((a, b) => a.localeCompare(b));
      const next: CustomEmojiCatalog = {
        items,
        categories,
        fetchedAt: Date.now(),
        ffzTotal,
        stvTotal,
        stvAnimatedTotal,
      };
      if (items.length > 0) {
        customEmojiCache = next;
      }
      customEmojiLoadPromise = null;
      return next;
    })();

    return customEmojiLoadPromise;
  }

  // Lazy-load the Super Emoji catalog on first /api/custom-emojis request
  // to avoid firing 21 concurrent external fetches during server startup.

  app.get('/api/custom-emojis', async (req: Request, res: Response) => {
    try {
      const q = String(req.query.q ?? '').trim();
      const category = String(req.query.category ?? '').trim();
      const sort = String(req.query.sort ?? 'featured').trim();
      const limit = Math.min(
        96,
        Math.max(12, Number.parseInt(String(req.query.limit ?? '48'), 10) || 48)
      );
      const offset = Math.max(
        0,
        Number.parseInt(String(req.query.offset ?? '0'), 10) || 0
      );

      const catalog = await loadCustomEmojiCatalog();
      const combinedCatalogSize = Math.max(
        catalog.items.length,
        catalog.ffzTotal + catalog.stvTotal + 5000
      );
      const isAllCat = !category || category === 'All';
      const isAnimatedCat = category === 'Animated';

      let pool = catalog.items;
      if (!isAllCat) {
        if (isAnimatedCat) {
          pool = pool.filter((e) => e.animated);
        } else {
          pool = pool.filter((e) => e.category === category);
        }
      }

      if (q) {
        const lowerQ = q.toLowerCase();
        const localMatches = pool.filter(
          (e) =>
            e.name.toLowerCase().includes(lowerQ) ||
            e.category.toLowerCase().includes(lowerQ) ||
            e.author.toLowerCase().includes(lowerQ)
        );
        if (isAllCat || isAnimatedCat) {
          const livePage = Math.max(1, Math.floor(offset / 100) + 1);
          const [stvLive, ffzLive] = await Promise.all([
            livePage <= 100
              ? fetch7tvPage(q, livePage, 100, isAnimatedCat)
              : Promise.resolve({ items: [], count: 0 }),
            isAnimatedCat
              ? Promise.resolve({ items: [], total: 0 })
              : fetchFfzPage(q, livePage, 100),
          ]);
          const seen = new Set(localMatches.map((m) => m.url));
          const merged = [
            ...localMatches,
            ...stvLive.items.filter((s) => !seen.has(s.url) && (seen.add(s.url), true)),
            ...ffzLive.items.filter((s) => !seen.has(s.url) && (seen.add(s.url), true)),
          ];
          const liveTotal = Math.max(
            merged.length,
            stvLive.count + ffzLive.total
          );
          const slice =
            offset < merged.length
              ? merged.slice(offset, offset + limit)
              : [...stvLive.items, ...ffzLive.items].slice(0, limit);
          res.json({
            items: slice,
            totalCount: liveTotal,
            catalogSize: combinedCatalogSize,
            categories: catalog.categories,
          });
          return;
        }
        pool = localMatches;
      }

      if (sort === 'popular') {
        pool = pool.slice().sort((a, b) => b.faves - a.faves);
      } else if (sort === 'animated') {
        pool = pool
          .slice()
          .sort((a, b) => Number(b.animated) - Number(a.animated) || b.faves - a.faves);
      }

      // Deep live pagination beyond warmed cache (streams real FFZ 334K+ & 7TV 1.76M+ emotes!)
      if (!q && (isAllCat || isAnimatedCat) && offset >= pool.length) {
        const extraOffset = offset - pool.length;
        if (isAnimatedCat || sort === 'animated') {
          const stvPage = Math.floor(extraOffset / 100) + 6;
          if (stvPage <= 100) {
            const stvExtra = await fetch7tvPage('', stvPage, 100, true);
            const inPageIdx = extraOffset % 100;
            const totalAvail = Math.max(
              pool.length + 10000,
              catalog.stvAnimatedTotal || pool.length
            );
            res.json({
              items: stvExtra.items.slice(inPageIdx, inPageIdx + limit),
              totalCount: totalAvail,
              catalogSize: combinedCatalogSize,
              categories: catalog.categories,
            });
            return;
          }
        }
        const ffzPage = Math.floor(extraOffset / 200) + 6;
        const ffzExtra = await fetchFfzPage('', ffzPage, 200);
        const inPageIdx = extraOffset % 200;
        const totalAvail = isAnimatedCat
          ? Math.max(pool.length, catalog.stvAnimatedTotal)
          : Math.max(pool.length, catalog.ffzTotal + catalog.items.length - 1000);
        res.json({
          items: ffzExtra.items.slice(inPageIdx, inPageIdx + limit),
          totalCount: totalAvail,
          catalogSize: combinedCatalogSize,
          categories: catalog.categories,
        });
        return;
      }

      const slice = pool.slice(offset, offset + limit);
      const effectiveTotal =
        !q && isAnimatedCat
          ? Math.max(pool.length, catalog.stvAnimatedTotal)
          : !q && isAllCat
          ? Math.max(pool.length, catalog.ffzTotal + catalog.stvTotal + 5000)
          : pool.length;

      res.json({
        items: slice,
        totalCount: effectiveTotal,
        catalogSize: combinedCatalogSize,
        categories: catalog.categories,
      });
    } catch (err) {
      res.status(502).json({
        error:
          err instanceof Error ? err.message : 'Failed to load custom emojis',
      });
    }
  });

  app.get('/api/giphy/media', async (req: Request, res: Response) => {
    try {
      const rawUrl = String(req.query.url ?? '').trim();
      let parsed: URL | null = null;
      try {
        const u = new URL(rawUrl);
        const host = u.hostname.toLowerCase();
        if (
          u.protocol === 'https:' &&
          (host === 'giphy.com' ||
            host.endsWith('.giphy.com') ||
            host === 'giphy.io' ||
            host.endsWith('.giphy.io') ||
            host === 'tenor.com' ||
            host.endsWith('.tenor.com') ||
            host === 'emoji.gg' ||
            host.endsWith('.emoji.gg') ||
            host === '7tv.app' ||
            host.endsWith('.7tv.app') ||
            host === 'frankerfacez.com' ||
            host.endsWith('.frankerfacez.com'))
        ) {
          parsed = u;
        }
      } catch {
        parsed = null;
      }

      if (!parsed) {
        res.status(400).json({ error: 'Invalid or unsupported media URL.' });
        return;
      }

      const upstream = await fetch(parsed.toString(), {
        headers: {
          Accept: 'image/gif,image/webp,image/png,image/*;q=0.9,*/*;q=0.8',
        },
        redirect: 'follow',
        signal: AbortSignal.timeout(12000),
      });

      if (!upstream.ok) {
        res
          .status(upstream.status || 502)
          .json({ error: `Failed to fetch media (${upstream.status})` });
        return;
      }

      const contentType = upstream.headers.get('content-type') || 'image/gif';
      if (!contentType.toLowerCase().startsWith('image/')) {
        res.status(415).json({ error: 'Upstream response is not an image.' });
        return;
      }

      const buf = Buffer.from(await upstream.arrayBuffer());
      res.setHeader('Content-Type', contentType);
      res.setHeader('Cache-Control', 'public, max-age=86400');
      res.send(buf);
    } catch (err) {
      res.status(502).json({
        error:
          err instanceof Error ? err.message : 'Unable to proxy GIF media.',
      });
    }
  });

  registerR2Routes(app);
  registerTurnRoutes(app);
  registerRolesRoutes(app);

  app.get('/api/ping', (_req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');
    res.status(204).end();
  });

  app.head('/api/ping', (_req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');
    res.status(204).end();
  });

  app.get('/api/music', async (req: Request, res: Response) => {
    try {
      const mode = String(req.query.mode ?? 'trending');
      if (mode === 'home') {
        const home = await resolveMusicHome();
        res.setHeader('Cache-Control', 'public, max-age=300');
        res.json(home);
        return;
      }
      if (mode === 'daily') {
        const daily = await resolveMusicDaily();
        res.setHeader('Cache-Control', 'public, max-age=600');
        res.json(daily);
        return;
      }
      if (mode === 'random') {
        const limit = Number.parseInt(String(req.query.limit ?? '16'), 10) || 16;
        const seed =
          Number.parseInt(String(req.query.seed ?? Date.now()), 10) || Date.now();
        const excludeRaw = String(req.query.exclude ?? '');
        const excludeIds = excludeRaw
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean);
        const tracks = await resolveMusicRandom({ excludeIds, limit, seed });
        res.setHeader('Cache-Control', 'no-store');
        res.json({ tracks });
        return;
      }
      const genre = String(req.query.genre ?? 'All');
      const q = String(req.query.q ?? '');
      const limit = Number.parseInt(String(req.query.limit ?? '24'), 10) || 24;
      const fullOnly = String(req.query.full ?? '') === '1';
      const tracks = await resolveMusicRequest({ mode, genre, q, limit, fullOnly });
      res.setHeader('Cache-Control', 'public, max-age=120');
      res.json({ tracks });
    } catch (err) {
      res.status(502).json({
        error: err instanceof Error ? err.message : 'Music lookup failed.',
        tracks: [],
      });
    }
  });

  app.get('/api/movies', async (req: Request, res: Response) => {
    try {
      const mode = String(req.query.mode ?? 'catalog');
      if (mode === 'trailer_hls') {
        const vid = String(req.query.vid ?? '').trim();
        if (!DAILYMOTION_ID_RE.test(vid)) {
          res.status(400).json({ error: 'Invalid video id.' });
          return;
        }
        const manifest = await resolveTrailerHls(vid);
        if (!manifest) {
          res.status(404).json({ error: 'Trailer stream unavailable.' });
          return;
        }
        res.setHeader('Content-Type', manifest.contentType);
        res.setHeader('Cache-Control', 'no-store');
        res.send(manifest.body);
        return;
      }
      if (mode === 'hls_proxy') {
        const targetUrl = String(req.query.url ?? '').trim();
        const proxied = await resolveHlsProxy(targetUrl);
        if (!proxied) {
          res.status(400).json({ error: 'Invalid or disallowed stream URL.' });
          return;
        }
        res.setHeader('Content-Type', proxied.contentType);
        res.setHeader('Cache-Control', 'public, max-age=120');
        res.status(proxied.status).send(proxied.data);
        return;
      }
      if (mode === 'season') {
        const id = String(req.query.id ?? '').trim();
        const season = Number.parseInt(String(req.query.season ?? '1'), 10) || 1;
        if (!TMDB_ID_RE.test(id)) {
          res.status(400).json({ error: 'Invalid TMDB series id.' });
          return;
        }
        const episodes = await resolveSeasonEpisodes({ id, season });
        res.setHeader('Cache-Control', 'public, max-age=900');
        res.json({ episodes });
        return;
      }
      if (mode === 'detail') {
        const id = String(req.query.id ?? '').trim();
        const type = String(req.query.type ?? 'movie').trim();
        if (!TMDB_ID_RE.test(id)) {
          res.status(400).json({ error: 'Invalid TMDB title id.' });
          return;
        }
        const detail = await resolveMovieDetail({ type, id });
        if (!detail) {
          res.status(404).json({ error: 'Title not found.' });
          return;
        }
        res.setHeader('Cache-Control', 'public, max-age=900');
        res.json({ detail });
        return;
      }

      const type = String(req.query.type ?? 'movie');
      const genre = String(req.query.genre ?? 'All');
      const q = String(req.query.q ?? '');
      const skip = Number.parseInt(String(req.query.skip ?? '0'), 10) || 0;
      const data = await resolveMoviesCatalog({ type, genre, q, skip });
      res.setHeader('Cache-Control', 'public, max-age=300');
      res.json(data);
    } catch (err) {
      const status = (err as Error & { statusCode?: number }).statusCode || 502;
      const code = (err as Error & { code?: string }).code;
      res.status(status).json({
        error: err instanceof Error ? err.message : 'TMDB lookup failed.',
        code,
        items: [],
      });
    }
  });

  app.get('/api/youtube', async (req: Request, res: Response) => {
    try {
      const mode = String(req.query.mode ?? 'trending').trim().toLowerCase();
      const instance = String(req.query.instance ?? '').trim() || undefined;

      if (mode === 'instances') {
        res.setHeader('Cache-Control', 'public, max-age=300');
        res.json({ instances: getConfiguredPipedInstances() });
        return;
      }

      if (mode === 'thumb') {
        const targetUrl = String(req.query.url ?? '').trim();
        const proxied = await resolveYouTubeThumbProxy(targetUrl);
        if (!proxied) {
          res.status(400).json({ error: 'Invalid or disallowed thumbnail URL.' });
          return;
        }
        res.setHeader('Content-Type', proxied.contentType);
        res.setHeader('Content-Security-Policy', "default-src 'none'");
        res.setHeader('X-Content-Type-Options', 'nosniff');
        res.setHeader('Cache-Control', 'public, max-age=86400');
        res.status(proxied.status).send(proxied.data);
        return;
      }

      if (mode === 'suggestions') {
        const q = String(req.query.q ?? '');
        const result = await resolveYouTubeSuggestions({ q, instance });
        res.setHeader('Cache-Control', 'public, max-age=120');
        res.json(result);
        return;
      }

      if (mode === 'search') {
        const q = String(req.query.q ?? '');
        const filter = String(req.query.filter ?? 'videos');
        const nextpage = String(req.query.nextpage ?? '').trim() || undefined;
        const result = await resolveYouTubeSearch({ q, filter, nextpage, instance });
        res.setHeader('Cache-Control', 'public, max-age=120');
        res.json(result);
        return;
      }

      if (mode === 'streams') {
        const id = String(req.query.id ?? '');
        const result = await resolveYouTubeStreams({ id, instance });
        res.setHeader('Cache-Control', 'public, max-age=60');
        res.json(result);
        return;
      }

      const region = String(req.query.region ?? 'US');
      const result = await resolveYouTubeTrending({ region, instance });
      res.setHeader('Cache-Control', 'public, max-age=180');
      res.json(result);
    } catch (err) {
      const status = (err as Error & { statusCode?: number }).statusCode || 502;
      const code = (err as Error & { code?: string }).code;
      res.status(status).json({
        error: err instanceof Error ? err.message : 'Piped lookup failed.',
        code,
        instances: getConfiguredPipedInstances(),
      });
    }
  });

  app.get('/api/desktop/download', async (req: Request, res: Response) => {
    const wantMeta =
      String(req.query.meta ?? '') === '1' ||
      String(req.query.check ?? '') === '1';
    const bypassCache = String(req.query.fresh ?? '') === '1';
    const info = await resolveDesktopInstaller({ bypassCache });
    if (wantMeta) {
      res.setHeader(
        'Cache-Control',
        info.available ? 'public, max-age=60' : 'no-store, max-age=0'
      );
      res.json(info);
      return;
    }
    if (info.available && info.url) {
      res.setHeader('Cache-Control', 'no-store');
      res.redirect(302, info.url);
      return;
    }
    res.setHeader('Cache-Control', 'no-store');
    res.status(info.reason === 'rate_limited' ? 503 : 404).json({
      error: info.reason || 'no_release',
      message:
        info.reason === 'rate_limited'
          ? 'GitHub download lookup is temporarily rate-limited. Please try again in a moment.'
          : 'No Windows .exe installer release is published yet.',
    });
  });

  app.get('/api/game-cover', async (req: Request, res: Response) => {
    const wantsProxy = String(req.query.proxy ?? '') === '1';
    if (wantsProxy) {
      const targetUrl = typeof req.query.url === 'string' ? req.query.url.trim() : '';
      if (!targetUrl) {
        res.status(400).json({ error: 'Missing cover URL.' });
        return;
      }
      const proxied = await fetchProxiedGameCover(targetUrl);
      if (proxied.status !== 200 || !proxied.body) {
        res.status(proxied.status).json({ error: proxied.error || 'Cover proxy failed.' });
        return;
      }
      res.setHeader('Content-Type', proxied.contentType || 'image/jpeg');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Cache-Control', 'public, max-age=86400');
      res.send(proxied.body);
      return;
    }

    const name = typeof req.query.name === 'string' ? req.query.name.trim() : '';
    if (!name) {
      res.status(400).json({ error: 'Missing game name.' });
      return;
    }
    const result = await resolveGameCover(name);
    res.setHeader(
      'Cache-Control',
      result.coverUrl ? 'public, max-age=86400' : 'no-store, max-age=0'
    );
    res.json(result);
  });

  app.all('/api/*', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'API route not found.' });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  const port = Number(process.env.PORT) || 3000;
  const httpServer = app.listen(port, '0.0.0.0', () => {
    console.log(`Voskchat server listening on http://0.0.0.0:${port}`);
  });
  attachRealtimeWebSocketHub(httpServer);
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
