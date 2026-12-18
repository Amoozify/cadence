import 'dotenv/config';
import express from 'express';
import type { Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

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
    source: 'emoji.gg' | '7tv';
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

  let customEmojiCache: {
    items: CustomEmojiItem[];
    categories: string[];
    fetchedAt: number;
  } | null = null;
  let customEmojiLoadPromise: Promise<{
    items: CustomEmojiItem[];
    categories: string[];
    fetchedAt: number;
  }> | null = null;

  async function fetch7tvPage(
    query: string,
    page: number,
    limit: number
  ): Promise<CustomEmojiItem[]> {
    try {
      const gql = `query($q: String!, $page: Int!, $limit: Int!) {
        emotes(query: $q, limit: $limit, page: $page, sort: { value: "popularity", order: DESCENDING }) {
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
        body: JSON.stringify({ query: gql, variables: { q: query, page, limit } }),
        signal: AbortSignal.timeout(9000),
      });
      if (!res.ok) return [];
      const json = (await res.json()) as {
        data?: {
          emotes?: {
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
          faves: 500,
          author: item.owner?.username || '7TV Creator',
        });
      }
      return out;
    } catch {
      return [];
    }
  }

  async function loadCustomEmojiCatalog(): Promise<{
    items: CustomEmojiItem[];
    categories: string[];
    fetchedAt: number;
  }> {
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

      // Fetch 10 pages x 500 = 5,000 popular 7TV emotes + ~5,300 SFW emoji.gg = 10,000+ custom emojis!
      const pageNumbers = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
      const stvPromise = Promise.all(pageNumbers.map((p) => fetch7tvPage('', p, 500)));

      const [rawGg, stvPages] = await Promise.all([emojiGgPromise, stvPromise]);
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

      for (const page of stvPages) {
        for (const item of page) {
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
      const next = { items, categories, fetchedAt: Date.now() };
      if (items.length > 0) {
        customEmojiCache = next;
      }
      customEmojiLoadPromise = null;
      return next;
    })();

    return customEmojiLoadPromise;
  }

  // Warm the 10,000+ Super Emoji catalog in background
  void loadCustomEmojiCatalog().catch(() => undefined);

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
      let pool = catalog.items;

      if (category && category !== 'All') {
        if (category === 'Animated') {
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
        if (localMatches.length < 36 && (!category || category === 'All' || category === 'Animated')) {
          const liveStv = await fetch7tvPage(q, 1, 60);
          const filteredStv =
            category === 'Animated' ? liveStv.filter((e) => e.animated) : liveStv;
          const seen = new Set(localMatches.map((m) => m.url));
          pool = [
            ...localMatches,
            ...filteredStv.filter((s) => !seen.has(s.url)),
          ];
        } else {
          pool = localMatches;
        }
      }

      if (sort === 'popular') {
        pool = pool.slice().sort((a, b) => b.faves - a.faves);
      } else if (sort === 'animated') {
        pool = pool
          .slice()
          .sort((a, b) => Number(b.animated) - Number(a.animated) || b.faves - a.faves);
      }

      const slice = pool.slice(offset, offset + limit);
      res.json({
        items: slice,
        totalCount: pool.length,
        catalogSize: catalog.items.length,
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
            host.endsWith('.7tv.app'))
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
  app.listen(port, '0.0.0.0', () => {
    console.log(`Voskchat server listening on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
