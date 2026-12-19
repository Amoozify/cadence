const NO_STORE_HEADERS: Record<string, string> = {
  'Cache-Control': 'no-store, no-cache, must-revalidate, max-age=0',
  Pragma: 'no-cache',
  Expires: '0',
};

export async function GET(): Promise<Response> {
  return new Response(null, {
    status: 204,
    headers: NO_STORE_HEADERS,
  });
}

export async function HEAD(): Promise<Response> {
  return new Response(null, {
    status: 204,
    headers: NO_STORE_HEADERS,
  });
}
