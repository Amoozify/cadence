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
      signal: AbortSignal.timeout(7000),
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
      signal: AbortSignal.timeout(7000),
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
      signal: AbortSignal.timeout(7000),
    })
      .then(async (r) => (r.ok ? ((await r.json()) as Array<Record<string, unknown>>) : []))
      .catch(() => [] as Array<Record<string, unknown>>);

    // Keep cold-start fanout lean for serverless execution budgets while still warming rich variety
    const [rawGg, stvResults, stvAnimResults, ffzResults] = await Promise.all([
      emojiGgPromise,
      Promise.all([1, 2, 3].map((p) => fetch7tvPage('', p, 100, false))),
      Promise.all([1, 2].map((p) => fetch7tvPage('', p, 100, true))),
      Promise.all([1, 2].map((p) => fetchFfzPage('', p, 200))),
    ]);

    const items: CustomEmojiItem[] = [];
    const seenUrls = new Set<string>();

    for (const rec of rawGg) {
      const catNum = Number(rec.category ?? 12);
      if (catNum === 9) continue;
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

export async function GET(request: Request): Promise<Response> {
  try {
    const reqUrl = new URL(request.url);
    const q = (reqUrl.searchParams.get('q') ?? '').trim();
    const category = (reqUrl.searchParams.get('category') ?? '').trim();
    const sort = (reqUrl.searchParams.get('sort') ?? 'featured').trim();
    const limit = Math.min(
      96,
      Math.max(12, Number.parseInt(reqUrl.searchParams.get('limit') ?? '48', 10) || 48)
    );
    const offset = Math.max(
      0,
      Number.parseInt(reqUrl.searchParams.get('offset') ?? '0', 10) || 0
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
        const liveTotal = Math.max(merged.length, stvLive.count + ffzLive.total);
        const slice =
          offset < merged.length
            ? merged.slice(offset, offset + limit)
            : [...stvLive.items, ...ffzLive.items].slice(0, limit);
        return Response.json(
          {
            items: slice,
            totalCount: liveTotal,
            catalogSize: combinedCatalogSize,
            categories: catalog.categories,
          },
          {
            headers: {
              'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=600',
            },
          }
        );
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

    if (!q && (isAllCat || isAnimatedCat) && offset >= pool.length) {
      const extraOffset = offset - pool.length;
      if (isAnimatedCat || sort === 'animated') {
        const stvPage = Math.floor(extraOffset / 100) + 3;
        if (stvPage <= 100) {
          const stvExtra = await fetch7tvPage('', stvPage, 100, true);
          const inPageIdx = extraOffset % 100;
          const totalAvail = Math.max(
            pool.length + 10000,
            catalog.stvAnimatedTotal || pool.length
          );
          return Response.json(
            {
              items: stvExtra.items.slice(inPageIdx, inPageIdx + limit),
              totalCount: totalAvail,
              catalogSize: combinedCatalogSize,
              categories: catalog.categories,
            },
            {
              headers: {
                'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=600',
              },
            }
          );
        }
      }
      const ffzPage = Math.floor(extraOffset / 200) + 3;
      const ffzExtra = await fetchFfzPage('', ffzPage, 200);
      const inPageIdx = extraOffset % 200;
      const totalAvail = isAnimatedCat
        ? Math.max(pool.length, catalog.stvAnimatedTotal)
        : Math.max(pool.length, catalog.ffzTotal + catalog.items.length - 400);
      return Response.json(
        {
          items: ffzExtra.items.slice(inPageIdx, inPageIdx + limit),
          totalCount: totalAvail,
          catalogSize: combinedCatalogSize,
          categories: catalog.categories,
        },
        {
          headers: {
            'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=600',
          },
        }
      );
    }

    const slice = pool.slice(offset, offset + limit);
    const effectiveTotal =
      !q && isAnimatedCat
        ? Math.max(pool.length, catalog.stvAnimatedTotal)
        : !q && isAllCat
        ? Math.max(pool.length, catalog.ffzTotal + catalog.stvTotal + 5000)
        : pool.length;

    return Response.json(
      {
        items: slice,
        totalCount: effectiveTotal,
        catalogSize: combinedCatalogSize,
        categories: catalog.categories,
      },
      {
        headers: {
          'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=600',
        },
      }
    );
  } catch (err) {
    return Response.json(
      {
        error:
          err instanceof Error ? err.message : 'Failed to load custom emojis',
      },
      { status: 502 }
    );
  }
}
