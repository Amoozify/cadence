const ALLOWED_GIPHY_HOSTS = [
  'giphy.com',
  '.giphy.com',
  'giphy.io',
  '.giphy.io',
  'tenor.com',
  '.tenor.com',
  'emoji.gg',
  '.emoji.gg',
  '7tv.app',
  '.7tv.app',
  'frankerfacez.com',
  '.frankerfacez.com',
];

function isAllowedGiphyMediaUrl(rawUrl: string): URL | null {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:') return null;
    const host = parsed.hostname.toLowerCase();
    const allowed = ALLOWED_GIPHY_HOSTS.some((suffix) =>
      suffix.startsWith('.') ? host.endsWith(suffix) : host === suffix
    );
    return allowed ? parsed : null;
  } catch {
    return null;
  }
}

export async function GET(request: Request): Promise<Response> {
  try {
    const reqUrl = new URL(request.url);
    const targetRaw = reqUrl.searchParams.get('url') ?? '';
    const targetUrl = isAllowedGiphyMediaUrl(targetRaw);
    if (!targetUrl) {
      return Response.json(
        { error: 'Invalid or unsupported media URL.' },
        { status: 400 }
      );
    }

    const upstream = await fetch(targetUrl.toString(), {
      headers: {
        Accept: 'image/gif,image/webp,image/png,image/*;q=0.9,*/*;q=0.8',
      },
      redirect: 'follow',
      signal: AbortSignal.timeout(12000),
    });

    if (!upstream.ok || !upstream.body) {
      return Response.json(
        { error: `Failed to fetch media (${upstream.status})` },
        { status: upstream.status || 502 }
      );
    }

    const contentType = upstream.headers.get('content-type') || 'image/gif';
    if (!contentType.toLowerCase().startsWith('image/')) {
      return Response.json(
        { error: 'Upstream response is not an image.' },
        { status: 415 }
      );
    }

    return new Response(upstream.body, {
      status: 200,
      headers: {
        'Content-Type': contentType,
        'Cache-Control': 'public, max-age=86400, s-maxage=86400',
      },
    });
  } catch (err) {
    return Response.json(
      {
        error:
          err instanceof Error ? err.message : 'Unable to proxy GIF media.',
      },
      { status: 502 }
    );
  }
}
