export const SUPABASE_URL = 'https://xbspfygsljovbiwbabac.supabase.co';
export const SUPABASE_ANON_KEY = 'sb_publishable_Nn3l5t56ASoPHPZp0e3jNg_DcCYYBXN';

const SESSION_STORAGE_KEY = 'cadence_supabase_session';
const memoryFallback = new Map<string, string>();

export interface SupabaseUser {
  id: string;
  email: string;
  created_at?: string;
  user_metadata?: {
    full_name?: string;
  };
}

export interface SupabaseSession {
  access_token: string;
  refresh_token?: string;
  expires_at?: number;
  user: SupabaseUser;
}

type AuthChangeListener = (event: string, session: SupabaseSession | null) => void;
const authListeners = new Set<AuthChangeListener>();

function safeGetStorage(key: string): string | null {
  try {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      const tabValue = window.sessionStorage.getItem(key);
      if (tabValue) return tabValue;
    }
  } catch {
    // Ignore sessionStorage errors
  }
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const sharedValue = window.localStorage.getItem(key);
      if (sharedValue) {
        try {
          window.sessionStorage?.setItem(key, sharedValue);
        } catch {
          // Ignore sessionStorage errors
        }
        return sharedValue;
      }
    }
  } catch {
    // Fallback to memory storage
  }
  return memoryFallback.get(key) ?? null;
}

function safeSetStorage(key: string, value: string | null): void {
  try {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      if (value === null) {
        window.sessionStorage.removeItem(key);
      } else {
        window.sessionStorage.setItem(key, value);
      }
    }
  } catch {
    // Ignore sessionStorage errors
  }
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      if (value === null) {
        window.localStorage.removeItem(key);
      } else {
        window.localStorage.setItem(key, value);
      }
    }
  } catch {
    // Ignore storage quota/security errors
  }
  if (value === null) {
    memoryFallback.delete(key);
  } else {
    memoryFallback.set(key, value);
  }
}

function readStoredSession(): SupabaseSession | null {
  const raw = safeGetStorage(SESSION_STORAGE_KEY);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<SupabaseSession>;
    if (parsed && typeof parsed.access_token === 'string' && parsed.user?.id) {
      return parsed as SupabaseSession;
    }
  } catch {
    // Ignore corrupted session
  }
  return null;
}

function persistSession(session: SupabaseSession | null, event: string): void {
  safeSetStorage(SESSION_STORAGE_KEY, session ? JSON.stringify(session) : null);
  authListeners.forEach((listener) => {
    try {
      listener(event, session);
    } catch (err) {
      console.error('Auth listener error:', err);
    }
  });
}

let useDirectSupabaseFallback = false;

export function getSupabaseHttpBaseUrl(): string {
  if (
    !useDirectSupabaseFallback &&
    typeof window !== 'undefined' &&
    (window.location?.protocol === 'http:' ||
      window.location?.protocol === 'https:')
  ) {
    return `${window.location.origin}/api/supabase`;
  }
  return SUPABASE_URL;
}

export function buildSupabaseApiUrl(subpath: string): string {
  const cleanPath = subpath.replace(/^\/+/, '');
  return `${getSupabaseHttpBaseUrl()}/${cleanPath}`;
}

export async function safeFetch(
  url: string,
  init: RequestInit,
  timeoutMs = 10000
): Promise<Response> {
  const fn =
    typeof window !== 'undefined' && typeof window.fetch === 'function'
      ? window.fetch.bind(window)
      : fetch;
  if (typeof AbortController === 'undefined' || init.signal) {
    return fn(url, init);
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fn(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

export async function supabaseFetch(
  subpath: string,
  init: RequestInit,
  timeoutMs = 10000
): Promise<Response> {
  const cleanPath = subpath.replace(/^\/+/, '');
  const primaryUrl = buildSupabaseApiUrl(cleanPath);
  const res = await safeFetch(primaryUrl, init, timeoutMs);

  // If the hosting environment doesn't mount /api/supabase (e.g. static CDN), fall back to direct SUPABASE_URL
  if (!useDirectSupabaseFallback && primaryUrl.includes('/api/supabase/')) {
    const contentType = res.headers?.get?.('content-type') || '';
    if (res.status === 404 && !contentType.includes('application/json')) {
      useDirectSupabaseFallback = true;
      return safeFetch(`${SUPABASE_URL}/${cleanPath}`, init, timeoutMs);
    }
    if (res.status === 404 && contentType.includes('application/json')) {
      try {
        const clone = res.clone();
        const body = (await clone.json()) as { error?: string };
        if (body?.error === 'API route not found.') {
          useDirectSupabaseFallback = true;
          return safeFetch(`${SUPABASE_URL}/${cleanPath}`, init, timeoutMs);
        }
      } catch {
        // Ignore JSON clone errors
      }
    }
  }

  return res;
}

function extractAuthError(data: Record<string, unknown>, fallback: string): string {
  const raw =
    (typeof data.error_description === 'string' && data.error_description) ||
    (typeof data.msg === 'string' && data.msg) ||
    (typeof data.message === 'string' && data.message) ||
    (typeof data.error === 'string' && data.error) ||
    fallback;
  return raw;
}

let refreshInFlight: Promise<SupabaseSession | null> | null = null;

function decodeJwtExp(token: string): number | null {
  try {
    const parts = token.split('.');
    if (parts.length < 2) return null;
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4);
    const json = atob(padded);
    const payload = JSON.parse(json) as { exp?: unknown };
    return typeof payload.exp === 'number' ? payload.exp : null;
  } catch {
    return null;
  }
}

function isSessionExpiredOrSoon(session: SupabaseSession, bufferSec = 15): boolean {
  const exp =
    typeof session.expires_at === 'number'
      ? session.expires_at
      : decodeJwtExp(session.access_token);
  if (!exp) return false;
  const nowSec = Math.floor(Date.now() / 1000);
  return exp <= nowSec + bufferSec;
}

export const supabaseAuth = {
  getSession(): SupabaseSession | null {
    return readStoredSession();
  },

  async refreshSession(force = false): Promise<SupabaseSession | null> {
    const current = readStoredSession();
    if (!current) return null;
    if (!force && !isSessionExpiredOrSoon(current)) {
      return current;
    }
    if (!current.refresh_token) {
      if (isSessionExpiredOrSoon(current) || force) {
        persistSession(null, 'SIGNED_OUT');
        return null;
      }
      return current;
    }

    if (refreshInFlight) {
      return refreshInFlight;
    }

    refreshInFlight = (async () => {
      try {
        const res = await supabaseFetch(
          'auth/v1/token?grant_type=refresh_token',
          {
            method: 'POST',
            headers: {
              apikey: SUPABASE_ANON_KEY,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({ refresh_token: current.refresh_token }),
          }
        );

        if (!res.ok) {
          if (res.status === 400 || res.status === 401 || res.status === 403) {
            persistSession(null, 'SIGNED_OUT');
            return null;
          }
          return null;
        }

        const data = (await res.json()) as Record<string, unknown>;
        if (typeof data.access_token !== 'string' || !data.user) {
          persistSession(null, 'SIGNED_OUT');
          return null;
        }

        const refreshed = data as unknown as SupabaseSession;
        persistSession(refreshed, 'TOKEN_REFRESHED');
        return refreshed;
      } catch {
        return null;
      } finally {
        refreshInFlight = null;
      }
    })();

    return refreshInFlight;
  },

  async ensureFreshSession(): Promise<SupabaseSession | null> {
    const current = readStoredSession();
    if (!current) return null;
    if (isSessionExpiredOrSoon(current)) {
      const refreshed = await this.refreshSession(true);
      if (refreshed) return refreshed;
      // If refresh failed only due to transient network error, keep stored session if still present
      return readStoredSession();
    }
    return current;
  },

  async signIn(email: string, password: string): Promise<SupabaseSession> {
    const res = await supabaseFetch('auth/v1/token?grant_type=password', {
      method: 'POST',
      headers: {
        apikey: SUPABASE_ANON_KEY,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ email, password }),
    });
    const data = (await res.json()) as Record<string, unknown>;
    if (!res.ok) {
      throw new Error(extractAuthError(data, 'Invalid login credentials.'));
    }
    if (typeof data.access_token !== 'string' || !data.user) {
      throw new Error('Authentication did not return an active session.');
    }
    const session = data as unknown as SupabaseSession;
    persistSession(session, 'SIGNED_IN');
    return session;
  },

  async signUp(
    email: string,
    password: string
  ): Promise<{ session: SupabaseSession | null; needsEmailConfirmation: boolean }> {
    const redirectTo =
      typeof window !== 'undefined' && window.location?.origin
        ? `?redirect_to=${encodeURIComponent(window.location.origin)}`
        : '';
    const res = await supabaseFetch(`auth/v1/signup${redirectTo}`, {
      method: 'POST',
      headers: {
        apikey: SUPABASE_ANON_KEY,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ email, password }),
    });
    const data = (await res.json()) as Record<string, unknown>;
    if (!res.ok) {
      throw new Error(extractAuthError(data, 'Unable to create account.'));
    }

    // When email auto-confirm is ON, Supabase returns access_token + user.
    if (typeof data.access_token === 'string' && data.user) {
      const session = data as unknown as SupabaseSession;
      persistSession(session, 'SIGNED_IN');
      return { session, needsEmailConfirmation: false };
    }

    // When email confirmation is required, Supabase returns the User object without access_token.
    return { session: null, needsEmailConfirmation: true };
  },

  signOut(): void {
    persistSession(null, 'SIGNED_OUT');
  },
};

async function hydrateSessionFromHash(): Promise<SupabaseSession | null> {
  if (typeof window === 'undefined' || !window.location.hash) return null;
  const hash = window.location.hash.replace(/^#/, '');
  const params = new URLSearchParams(hash);
  const accessToken = params.get('access_token');
  if (!accessToken) return null;

  try {
    const res = await supabaseFetch('auth/v1/user', {
      method: 'GET',
      headers: {
        apikey: SUPABASE_ANON_KEY,
        Authorization: `Bearer ${accessToken}`,
      },
    });
    if (!res.ok) return null;
    const user = (await res.json()) as SupabaseUser;
    if (!user?.id) return null;
    const session: SupabaseSession = {
      access_token: accessToken,
      refresh_token: params.get('refresh_token') ?? undefined,
      user,
    };
    persistSession(session, 'SIGNED_IN');
    window.history.replaceState(
      {},
      '',
      `${window.location.pathname}${window.location.search}`
    );
    return session;
  } catch {
    return null;
  }
}

export const supabase = {
  auth: {
    signInWithPassword: async ({
      email,
      password,
    }: {
      email: string;
      password: string;
    }) => {
      try {
        const session = await supabaseAuth.signIn(email, password);
        return { data: { session, user: session.user }, error: null, needsEmailConfirmation: false };
      } catch (err: unknown) {
        return {
          data: { session: null, user: null },
          error: err instanceof Error ? err : new Error(String(err)),
          needsEmailConfirmation: false,
        };
      }
    },

    signUp: async ({ email, password }: { email: string; password: string }) => {
      try {
        const result = await supabaseAuth.signUp(email, password);
        return {
          data: {
            session: result.session,
            user: result.session?.user ?? null,
          },
          error: null,
          needsEmailConfirmation: result.needsEmailConfirmation,
        };
      } catch (err: unknown) {
        return {
          data: { session: null, user: null },
          error: err instanceof Error ? err : new Error(String(err)),
          needsEmailConfirmation: false,
        };
      }
    },

    signOut: async () => {
      const current = readStoredSession();
      if (current?.access_token) {
        void supabaseFetch('auth/v1/logout', {
          method: 'POST',
          headers: {
            apikey: SUPABASE_ANON_KEY,
            Authorization: `Bearer ${current.access_token}`,
          },
        }).catch(() => undefined);
      }
      supabaseAuth.signOut();
      return { error: null };
    },

    getSession: async () => {
      const fromHash = await hydrateSessionFromHash();
      if (fromHash) {
        return { data: { session: fromHash }, error: null };
      }
      const session = await supabaseAuth.ensureFreshSession();
      return { data: { session }, error: null };
    },

    onAuthStateChange: (callback: AuthChangeListener) => {
      authListeners.add(callback);
      return {
        data: {
          subscription: {
            unsubscribe: () => {
              authListeners.delete(callback);
            },
          },
        },
      };
    },
  },
};
