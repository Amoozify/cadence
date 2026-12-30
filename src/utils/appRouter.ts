import { AppView, CenterDestination, DiscordServer, MemberPresence } from '../types/voice';

export interface ParsedAppRoute {
  view: AppView;
  navMode: 'home' | 'server';
  destination: CenterDestination;
  serverId: string | null;
  matched: boolean;
}

const HOME_DEST_ROUTES: Record<string, CenterDestination['kind']> = {
  '/shop': 'shop',
  '/quests': 'quests',
  '/voskplus': 'voskplus',
  '/music': 'music',
  '/movies': 'movies',
  '/games': 'games',
  '/world': 'world',
  '/explore': 'explore',
  '/admin': 'admin',
};

function normalizePath(pathname: string): string {
  const cleaned = (pathname || '/').replace(/\/+$/, '');
  return cleaned || '/';
}

function safeDecode(segment: string): string {
  try {
    return decodeURIComponent(segment);
  } catch {
    return segment;
  }
}

export function parseAppRoute(pathname: string, search: string): ParsedAppRoute {
  const path = normalizePath(pathname);
  const params = new URLSearchParams(search || '');
  const worldCode = params.get('world')?.trim();

  if (path === '/login' || path === '/auth') {
    return {
      view: 'auth',
      navMode: 'home',
      destination: { kind: 'friends' },
      serverId: null,
      matched: true,
    };
  }

  if (path === '/onboarding' || params.get('onboarding') === '1') {
    return {
      view: 'onboarding',
      navMode: 'home',
      destination: { kind: 'friends' },
      serverId: null,
      matched: true,
    };
  }

  if (path === '/channels/@me' || path === '/channels') {
    return {
      view: 'app',
      navMode: 'home',
      destination: { kind: 'friends' },
      serverId: null,
      matched: true,
    };
  }

  if (path.startsWith('/channels/@me/')) {
    const peerUid = safeDecode(path.slice('/channels/@me/'.length).split('/')[0] || '');
    if (peerUid) {
      return {
        view: 'app',
        navMode: 'home',
        destination: { kind: 'dm', peerUid },
        serverId: null,
        matched: true,
      };
    }
    return {
      view: 'app',
      navMode: 'home',
      destination: { kind: 'friends' },
      serverId: null,
      matched: true,
    };
  }

  if (path.startsWith('/channels/')) {
    const rest = path.slice('/channels/'.length).split('/').filter(Boolean);
    const serverId = rest[0] ? safeDecode(rest[0]) : '';
    const channelId = rest[1] ? safeDecode(rest[1]) : '';
    if (serverId && channelId) {
      return {
        view: 'app',
        navMode: 'server',
        destination: { kind: 'text', serverId, channelId },
        serverId,
        matched: true,
      };
    }
    if (serverId) {
      return {
        view: 'app',
        navMode: 'server',
        destination: { kind: 'friends' },
        serverId,
        matched: true,
      };
    }
  }

  const lowerPath = path.toLowerCase();
  const homeKind = HOME_DEST_ROUTES[lowerPath];
  if (homeKind) {
    return {
      view: 'app',
      navMode: 'home',
      destination: { kind: homeKind } as CenterDestination,
      serverId: null,
      matched: true,
    };
  }

  if (worldCode) {
    return {
      view: params.get('autostart') === '1' ? 'app' : 'landing',
      navMode: 'home',
      destination: { kind: 'world' },
      serverId: null,
      matched: true,
    };
  }

  if (params.get('autostart') === '1') {
    return {
      view: 'app',
      navMode: 'home',
      destination: { kind: 'friends' },
      serverId: null,
      matched: false,
    };
  }

  return {
    view: 'landing',
    navMode: 'home',
    destination: { kind: 'friends' },
    serverId: null,
    matched: path === '/',
  };
}

export function buildAppPath(view: AppView, destination: CenterDestination): string {
  if (view === 'landing') return '/';
  if (view === 'auth') return '/login';
  if (view === 'onboarding') return '/onboarding';

  switch (destination.kind) {
    case 'friends':
      return '/channels/@me';
    case 'dm':
      return `/channels/@me/${encodeURIComponent(destination.peerUid)}`;
    case 'text':
    case 'voice':
      return `/channels/${encodeURIComponent(destination.serverId)}/${encodeURIComponent(destination.channelId)}`;
    case 'shop':
      return '/shop';
    case 'quests':
      return '/quests';
    case 'voskplus':
      return '/voskplus';
    case 'music':
      return '/music';
    case 'movies':
      return '/movies';
    case 'games':
      return '/games';
    case 'world':
      return '/world';
    case 'explore':
      return '/explore';
    case 'admin':
      return '/admin';
    default:
      return '/channels/@me';
  }
}

export function buildAppPageTitle(
  view: AppView,
  destination: CenterDestination,
  servers: DiscordServer[],
  members: MemberPresence[]
): string {
  if (view === 'landing') return 'Voskchat — Voice & Community Chat';
  if (view === 'auth') return 'Log In — Voskchat';
  if (view === 'onboarding') return 'Setup Profile — Voskchat';

  switch (destination.kind) {
    case 'friends':
      return 'Friends — Voskchat';
    case 'shop':
      return 'Shop — Voskchat';
    case 'quests':
      return 'Quests — Voskchat';
    case 'voskplus':
      return 'Vosk+ — Voskchat';
    case 'music':
      return 'Music — Voskchat';
    case 'movies':
      return 'Movies — Voskchat';
    case 'games':
      return 'Games — Voskchat';
    case 'world':
      return 'Vosk World — Voskchat';
    case 'explore':
      return 'Explore — Voskchat';
    case 'admin':
      return 'Admin Panel — Voskchat';
    case 'dm': {
      const peer = members.find((m) => m.uid === destination.peerUid);
      return peer ? `@${peer.displayName} — Voskchat` : 'Direct Message — Voskchat';
    }
    case 'text': {
      const srv = servers.find((s) => s.id === destination.serverId);
      const ch = srv?.textChannels.find((c) => c.id === destination.channelId);
      if (ch && srv) return `#${ch.name} · ${srv.name} — Voskchat`;
      return srv ? `${srv.name} — Voskchat` : 'Voskchat';
    }
    case 'voice': {
      const srv = servers.find((s) => s.id === destination.serverId);
      const ch = srv?.voiceChannels.find((c) => c.id === destination.channelId);
      if (ch && srv) return `${ch.name} · ${srv.name} — Voskchat`;
      return srv ? `${srv.name} — Voskchat` : 'Voskchat';
    }
    default:
      return 'Voskchat';
  }
}
