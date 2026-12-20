import React, { useState } from 'react';
import {
  ArrowUpRight,
  Check,
  Copy,
  Globe,
  Play,
} from 'lucide-react';

const URL_EXTRACT_RE = /https?:\/\/[^\s<>"'`)\]]+/gi;

export function extractEmbedUrlsFromText(text: string, limit = 2): string[] {
  if (!text) return [];
  // Never create external link preview cards for inline custom emoji tokens
  const stripped = text.replace(/\[\[ce:[^|\]]+\|https:\/\/[^\]\s]+\]\]/g, ' ');
  const matches = stripped.match(URL_EXTRACT_RE);
  if (!matches) return [];
  const seen = new Set<string>();
  const out: string[] = [];

  for (const raw of matches) {
    const cleaned = raw.replace(/[.,!?;:]+$/, '');
    try {
      const parsed = new URL(cleaned);
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') continue;
      // Skip internal GIF/emote CDN links or Vosk invite codes handled separately
      const inviteParam = parsed.searchParams.get('invite');
      if (inviteParam && /^[a-zA-Z0-9_-]{4,24}$/.test(inviteParam)) {
        continue;
      }
      const host = parsed.hostname.toLowerCase();
      if (
        host.endsWith('giphy.com') ||
        host.endsWith('giphy.io') ||
        host.endsWith('tenor.com') ||
        host.endsWith('emoji.gg') ||
        host.endsWith('7tv.app') ||
        host.endsWith('frankerfacez.com')
      ) {
        continue;
      }
      const key = parsed.toString();
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(key);
      if (out.length >= limit) break;
    } catch {
      // Ignore malformed URLs
    }
  }
  return out;
}

interface BrandMeta {
  id: string;
  name: string;
  tagline: string;
  accent: string;
  gradient: string;
  textColor: string;
  badgeText: string;
  logo: React.ReactNode;
  thumbnailUrl?: string;
}

function getYouTubeId(url: URL): string | null {
  const host = url.hostname.toLowerCase().replace(/^www\./, '');
  if (host === 'youtu.be') {
    const seg = url.pathname.split('/').filter(Boolean)[0];
    return seg && /^[a-zA-Z0-9_-]{6,15}$/.test(seg) ? seg : null;
  }
  if (host.includes('youtube.com')) {
    const v = url.searchParams.get('v');
    if (v && /^[a-zA-Z0-9_-]{6,15}$/.test(v)) return v;
    const parts = url.pathname.split('/').filter(Boolean);
    if ((parts[0] === 'shorts' || parts[0] === 'embed' || parts[0] === 'live') && parts[1]) {
      return parts[1];
    }
  }
  return null;
}

function formatReadablePath(url: URL): { title: string; subtitle: string } {
  const host = url.hostname.replace(/^www\./i, '');
  const parts = url.pathname.split('/').filter(Boolean);
  if (parts.length === 0) {
    return { title: host, subtitle: 'Open website link' };
  }

  if (host.includes('instagram.com')) {
    if (parts[0] === 'reel' || parts[0] === 'reels') {
      return {
        title: `Instagram Reel${parts[1] ? ` · ${parts[1].slice(0, 12)}` : ''}`,
        subtitle: 'Watch this Reel on Instagram',
      };
    }
    if (parts[0] === 'p') {
      return {
        title: `Instagram Post${parts[1] ? ` · ${parts[1].slice(0, 12)}` : ''}`,
        subtitle: 'View post on Instagram',
      };
    }
    return {
      title: `@${parts[0]}`,
      subtitle: 'Instagram profile',
    };
  }

  if (host.includes('github.com')) {
    if (parts.length >= 2) {
      return {
        title: `${parts[0]}/${parts[1]}`,
        subtitle: parts[2] ? `github.com · ${parts[2]}` : 'GitHub Repository',
      };
    }
    return { title: `@${parts[0]}`, subtitle: 'GitHub Profile' };
  }

  if (host.includes('reddit.com')) {
    if (parts[0] === 'r' && parts[1]) {
      const slug = parts[4] ? decodeURIComponent(parts[4]).replace(/[_-]+/g, ' ') : '';
      return {
        title: slug ? slug.slice(0, 60) : `r/${parts[1]}`,
        subtitle: `Reddit · r/${parts[1]}`,
      };
    }
    return { title: 'Reddit Post', subtitle: 'Open discussion on Reddit' };
  }

  if (host.includes('discord.gg') || host.includes('discord.com')) {
    return {
      title: parts[0] === 'invite' && parts[1] ? `Invite · ${parts[1]}` : parts[0] || 'Discord Server',
      subtitle: 'Open link on Discord',
    };
  }

  if (host === 'x.com' || host.includes('twitter.com')) {
    return {
      title: parts[0] ? `@${parts[0]}` : 'Post on X',
      subtitle: parts[1] === 'status' ? 'View post on X' : 'X (Twitter) profile',
    };
  }

  if (host.includes('open.spotify.com')) {
    return {
      title: parts[0] ? `Spotify ${parts[0][0].toUpperCase()}${parts[0].slice(1)}` : 'Spotify Track',
      subtitle: 'Listen on Spotify',
    };
  }

  if (host.includes('tiktok.com')) {
    return {
      title: parts[0]?.startsWith('@') ? parts[0] : 'TikTok Video',
      subtitle: 'Watch on TikTok',
    };
  }

  if (host === 't.me' || host.includes('telegram.me')) {
    return {
      title: parts[0] ? `@${parts[0]}` : 'Telegram',
      subtitle: 'Open channel or chat on Telegram',
    };
  }

  if (host.includes('twitch.tv')) {
    return {
      title: parts[0] ? `${parts[0]}` : 'Twitch Stream',
      subtitle: 'Watch on Twitch',
    };
  }

  const last = decodeURIComponent(parts[parts.length - 1] || '')
    .replace(/[-_]+/g, ' ')
    .slice(0, 56);
  return {
    title: last || host,
    subtitle: `${host}/${parts.slice(0, 2).join('/')}`,
  };
}

function resolveBrandMeta(url: URL): BrandMeta {
  const host = url.hostname.toLowerCase().replace(/^www\./, '');

  if (host.includes('instagram.com')) {
    return {
      id: 'instagram',
      name: 'Instagram',
      tagline: 'Photo & Reels',
      accent: '#E1306C',
      gradient: 'linear-gradient(135deg, #F58529 0%, #DD2A7B 52%, #8134AF 100%)',
      textColor: '#FFFFFF',
      badgeText: 'IG REEL',
      logo: (
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.1">
          <rect x="3" y="3" width="18" height="18" rx="5" />
          <circle cx="12" cy="12" r="4" />
          <circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
        </svg>
      ),
    };
  }

  if (host === 'youtu.be' || host.includes('youtube.com')) {
    const ytId = getYouTubeId(url);
    return {
      id: 'youtube',
      name: 'YouTube',
      tagline: 'Video Platform',
      accent: '#FF0033',
      gradient: 'linear-gradient(135deg, #FF0033 0%, #B91C1C 100%)',
      textColor: '#FFFFFF',
      badgeText: ytId ? 'VIDEO' : 'YOUTUBE',
      thumbnailUrl: ytId ? `https://i.ytimg.com/vi/${ytId}/hqdefault.jpg` : undefined,
      logo: (
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor">
          <path d="M21.8 8.001a2.75 2.75 0 0 0-1.94-1.946C18.15 5.6 12 5.6 12 5.6s-6.15 0-7.86.455A2.75 2.75 0 0 0 2.2 8.001 28.8 28.8 0 0 0 1.75 12a28.8 28.8 0 0 0 .45 3.999 2.75 2.75 0 0 0 1.94 1.946c1.71.455 7.86.455 7.86.455s6.15 0 7.86-.455a2.75 2.75 0 0 0 1.94-1.946c.303-1.32.453-2.659.45-3.999a28.8 28.8 0 0 0-.45-3.999ZM10 15.1V8.9l5.3 3.1-5.3 3.1Z" />
        </svg>
      ),
    };
  }

  if (host.includes('reddit.com')) {
    return {
      id: 'reddit',
      name: 'Reddit',
      tagline: 'Community Thread',
      accent: '#FF4500',
      gradient: 'linear-gradient(135deg, #FF571A 0%, #CC3700 100%)',
      textColor: '#FFFFFF',
      badgeText: 'REDDIT',
      logo: (
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor">
          <circle cx="12" cy="13.5" r="6.5" />
          <circle cx="9.6" cy="12.8" r="1.1" fill="#11131C" />
          <circle cx="14.4" cy="12.8" r="1.1" fill="#11131C" />
          <path d="M9.2 15.8c.8.8 4.8.8 5.6 0" stroke="#11131C" strokeWidth="1.2" strokeLinecap="round" fill="none" />
          <path d="M12 7l1.3-3.5 3 .7" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" fill="none" />
          <circle cx="17.2" cy="4.3" r="1.3" />
        </svg>
      ),
    };
  }

  if (host.includes('github.com')) {
    return {
      id: 'github',
      name: 'GitHub',
      tagline: 'Code & Repos',
      accent: '#9CA6FF',
      gradient: 'linear-gradient(135deg, #24292F 0%, #0D1117 100%)',
      textColor: '#FFFFFF',
      badgeText: 'REPO',
      logo: (
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor">
          <path d="M12 2a10 10 0 0 0-3.16 19.49c.5.09.68-.22.68-.48v-1.7c-2.78.6-3.37-1.18-3.37-1.18-.45-1.15-1.11-1.46-1.11-1.46-.9-.62.07-.6.07-.6 1 .07 1.53 1.03 1.53 1.03.89 1.52 2.34 1.08 2.91.83.09-.65.35-1.09.63-1.34-2.22-.25-4.55-1.11-4.55-4.95 0-1.09.39-1.99 1.03-2.69-.1-.25-.45-1.27.1-2.65 0 0 .84-.27 2.75 1.02a9.6 9.6 0 0 1 5 0c1.91-1.29 2.75-1.02 2.75-1.02.55 1.38.2 2.4.1 2.65.64.7 1.03 1.6 1.03 2.69 0 3.85-2.34 4.7-4.57 4.94.36.31.68.92.68 1.85v2.75c0 .27.18.58.69.48A10 10 0 0 0 12 2Z" />
        </svg>
      ),
    };
  }

  if (host.includes('discord.gg') || host.includes('discord.com')) {
    return {
      id: 'discord',
      name: 'Discord',
      tagline: 'Community Chat',
      accent: '#5865F2',
      gradient: 'linear-gradient(135deg, #5865F2 0%, #3C45A5 100%)',
      textColor: '#FFFFFF',
      badgeText: 'DISCORD',
      logo: (
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor">
          <path d="M19.54 5.3A16.3 16.3 0 0 0 15.5 4c-.18.31-.38.73-.52 1.06a15.2 15.2 0 0 0-5.96 0A10.7 10.7 0 0 0 8.5 4a16.3 16.3 0 0 0-4.05 1.3C1.9 9.15 1.2 12.9 1.55 16.6A16.4 16.4 0 0 0 6.5 19.1c.4-.55.76-1.13 1.06-1.75a10.6 10.6 0 0 1-1.67-.8c.14-.1.28-.2.4-.31a11.7 11.7 0 0 0 11.42 0c.13.11.27.22.4.31-.54.32-1.1.59-1.67.8.3.62.66 1.2 1.06 1.75a16.3 16.3 0 0 0 4.95-2.5c.41-4.29-.7-8-2.91-11.3ZM8.7 14.32c-.98 0-1.79-.9-1.79-2s.79-2 1.79-2c1 0 1.8.9 1.79 2 0 1.1-.79 2-1.79 2Zm6.6 0c-.98 0-1.79-.9-1.79-2s.79-2 1.79-2c1 0 1.8.9 1.79 2 0 1.1-.79 2-1.79 2Z" />
        </svg>
      ),
    };
  }

  if (host === 'x.com' || host.includes('twitter.com')) {
    return {
      id: 'x',
      name: 'X',
      tagline: 'Social Feed',
      accent: '#38BDF8',
      gradient: 'linear-gradient(135deg, #1E293B 0%, #090D16 100%)',
      textColor: '#FFFFFF',
      badgeText: 'POST',
      logo: (
        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="currentColor">
          <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
        </svg>
      ),
    };
  }

  if (host.includes('spotify.com')) {
    return {
      id: 'spotify',
      name: 'Spotify',
      tagline: 'Music & Podcasts',
      accent: '#1DB954',
      gradient: 'linear-gradient(135deg, #1DB954 0%, #15803D 100%)',
      textColor: '#0A0F0C',
      badgeText: 'MUSIC',
      logo: (
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor">
          <path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm4.58 14.42a.62.62 0 0 1-.86.2c-2.35-1.44-5.32-1.76-8.8-.96a.62.62 0 1 1-.28-1.22c3.82-.87 7.1-.5 9.74 1.12.29.18.38.57.2.86Zm1.22-2.72a.78.78 0 0 1-1.07.26c-2.69-1.65-6.8-2.13-9.99-1.16a.78.78 0 1 1-.45-1.49c3.64-1.1 8.16-.57 11.25 1.33.36.22.48.7.26 1.06Zm.1-2.83C14.68 8.95 9.35 8.77 6.26 9.71a.93.93 0 1 1-.54-1.78c3.54-1.07 9.43-.87 13.15 1.34a.93.93 0 0 1-.97 1.6Z" />
        </svg>
      ),
    };
  }

  if (host.includes('tiktok.com')) {
    return {
      id: 'tiktok',
      name: 'TikTok',
      tagline: 'Short Video',
      accent: '#25F4EE',
      gradient: 'linear-gradient(135deg, #11131C 0%, #2B1037 55%, #FE2C55 100%)',
      textColor: '#FFFFFF',
      badgeText: 'TIKTOK',
      logo: (
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor">
          <path d="M16.6 5.82A4.28 4.28 0 0 1 15.54 3h-3.09v12.4a2.59 2.59 0 1 1-1.82-2.48V9.77a5.68 5.68 0 1 0 4.91 5.63V9.1a7.34 7.34 0 0 0 4.28 1.37V7.38a4.27 4.27 0 0 1-3.22-1.56Z" />
        </svg>
      ),
    };
  }

  if (host.includes('google.')) {
    return {
      id: 'google',
      name: 'Google',
      tagline: 'Search & Web',
      accent: '#4285F4',
      gradient: 'linear-gradient(135deg, #4285F4 0%, #34A853 55%, #FBBC05 100%)',
      textColor: '#FFFFFF',
      badgeText: 'GOOGLE',
      logo: (
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor">
          <path d="M21.35 11.1h-9.18v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27 3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10 5.35 0 9.25-3.67 9.25-9.09 0-1.15-.15-1.81-.15-1.81Z" />
        </svg>
      ),
    };
  }

  if (host === 't.me' || host.includes('telegram.')) {
    return {
      id: 'telegram',
      name: 'Telegram',
      tagline: 'Messenger',
      accent: '#26A5E4',
      gradient: 'linear-gradient(135deg, #2AABEE 0%, #229ED9 100%)',
      textColor: '#FFFFFF',
      badgeText: 'TG',
      logo: (
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor">
          <path d="m20.67 4.24-2.85 13.45c-.22.96-.78 1.2-1.57.75l-4.35-3.2-2.1 2.02c-.23.23-.43.43-.88.43l.31-4.43 8.07-7.29c.35-.31-.08-.49-.54-.18L6.7 12.06 2.4 10.72c-.93-.29-.95-.93.2-1.38L19.4 2.86c.78-.29 1.46.18 1.27 1.38Z" />
        </svg>
      ),
    };
  }

  if (host.includes('twitch.tv')) {
    return {
      id: 'twitch',
      name: 'Twitch',
      tagline: 'Live Streaming',
      accent: '#9146FF',
      gradient: 'linear-gradient(135deg, #9146FF 0%, #6441A5 100%)',
      textColor: '#FFFFFF',
      badgeText: 'LIVE',
      logo: (
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor">
          <path d="M4.2 3 3 6.2V19h4.5v2.5L10 19h3.6L21 11.6V3H4.2Zm15 7.8-3 3h-4l-2.6 2.6v-2.6H6.2V4.8h13v6ZM15.5 7h1.8v4.5h-1.8V7Zm-4.5 0h1.8v4.5H11V7Z" />
        </svg>
      ),
    };
  }

  return {
    id: 'web',
    name: host,
    tagline: 'External Link',
    accent: '#4B55F6',
    gradient: 'linear-gradient(135deg, #4B55F6 0%, #2F379E 100%)',
    textColor: '#FFFFFF',
    badgeText: 'LINK',
    logo: <Globe className="h-5 w-5" />,
  };
}

const FaviconOrLogo: React.FC<{
  domain: string;
  isGeneric: boolean;
  fallbackLogo: React.ReactNode;
}> = ({ domain, isGeneric, fallbackLogo }) => {
  const [failed, setFailed] = useState(false);

  if (!isGeneric || failed) {
    return <>{fallbackLogo}</>;
  }

  return (
    <img
      src={`https://www.google.com/s2/favicons?domain=${encodeURIComponent(domain)}&sz=64`}
      alt={domain}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className="h-5 w-5 rounded object-contain"
    />
  );
};

interface LinkEmbedCardProps {
  url: string;
}

export const LinkEmbedCard: React.FC<LinkEmbedCardProps> = ({ url }) => {
  const [copied, setCopied] = useState(false);
  const [thumbFailed, setThumbFailed] = useState(false);

  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return null;
  }

  const brand = resolveBrandMeta(parsed);
  const info = formatReadablePath(parsed);
  const domain = parsed.hostname.replace(/^www\./i, '');

  const handleCopy = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    navigator.clipboard?.writeText(url).catch(() => {});
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  };

  return (
    <div
      className="group mt-2 w-full max-w-[332px] overflow-hidden rounded-[22px] border-2 border-[#11131C] bg-[#16192A] text-white shadow-[4px_4px_0px_#06070C] transition-all duration-150 hover:-translate-y-0.5 hover:shadow-[5px_6px_0px_#06070C] dark:border-[#323958]"
    >
      {/* Top cartoon accent bar */}
      <div
        className="flex items-center justify-between gap-2 border-b-2 border-[#11131C] px-3 py-2"
        style={{ background: brand.gradient, color: brand.textColor }}
      >
        <div className="flex min-w-0 items-center gap-2">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border-2 border-[#11131C] bg-black/25 backdrop-blur-xs">
            <FaviconOrLogo
              domain={domain}
              isGeneric={brand.id === 'web'}
              fallbackLogo={brand.logo}
            />
          </span>
          <div className="min-w-0">
            <p className="truncate font-display text-xs font-extrabold leading-tight">
              {brand.name}
            </p>
            <p className="truncate text-[10px] font-bold opacity-85">
              {brand.tagline}
            </p>
          </div>
        </div>

        <span className="shrink-0 rounded-lg border-2 border-[#11131C] bg-black/30 px-2 py-0.5 font-mono text-[9px] font-extrabold tracking-wider uppercase text-white">
          {brand.badgeText}
        </span>
      </div>

      {/* Optional YouTube video preview thumbnail */}
      {brand.thumbnailUrl && !thumbFailed && (
        <a
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          className="relative block aspect-video w-full overflow-hidden border-b-2 border-[#11131C] bg-black"
        >
          <img
            src={brand.thumbnailUrl}
            alt={info.title}
            loading="lazy"
            referrerPolicy="no-referrer"
            onError={() => setThumbFailed(true)}
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
          />
          <span className="absolute inset-0 flex items-center justify-center bg-black/20">
            <span className="flex h-12 w-12 items-center justify-center rounded-full border-2 border-[#11131C] bg-[#FF0033] text-white shadow-[3px_3px_0px_#06070C]">
              <Play className="ml-0.5 h-5 w-5 fill-current" />
            </span>
          </span>
        </a>
      )}

      {/* Body */}
      <div className="p-3">
        <a
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          className="block focus:outline-none"
        >
          <p
            dir="auto"
            className="line-clamp-2 font-display text-[13px] font-extrabold leading-snug text-white group-hover:text-[#FDE047]"
          >
            {info.title}
          </p>
          <p className="mt-0.5 truncate text-[11px] font-semibold text-[#94A3B8]">
            {info.subtitle}
          </p>
        </a>

        <div className="mt-3 flex items-center gap-2">
          <a
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-8 flex-1 items-center justify-center gap-1.5 rounded-xl border-2 border-[#11131C] px-3 text-[11px] font-extrabold text-[#11131C] shadow-[2px_2px_0px_#06070C] transition-all hover:brightness-105 active:translate-x-[1px] active:translate-y-[1px] active:shadow-none"
            style={{ backgroundColor: brand.accent === '#9CA6FF' ? '#FDE047' : '#48E58B' }}
          >
            <span>Open {brand.id === 'web' ? 'Link' : brand.name}</span>
            <ArrowUpRight className="h-3.5 w-3.5 stroke-[2.5]" />
          </a>

          <button
            type="button"
            onClick={handleCopy}
            title="Copy link"
            aria-label="Copy link"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border-2 border-[#11131C] bg-[#242A44] text-[#CBD3F2] shadow-[2px_2px_0px_#06070C] transition-all hover:bg-[#31395C] hover:text-white active:translate-x-[1px] active:translate-y-[1px] active:shadow-none"
          >
            {copied ? (
              <Check className="h-3.5 w-3.5 text-[#48E58B]" />
            ) : (
              <Copy className="h-3.5 w-3.5" />
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
