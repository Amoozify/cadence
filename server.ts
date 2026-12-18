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
            host.endsWith('.tenor.com'))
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
