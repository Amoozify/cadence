import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Clock,
  Film,
  Flame,
  Link2,
  Loader2,
  Lock,
  RefreshCw,
  Search,
  Smile,
  Sparkles,
  Star,
  Upload,
  X,
  Zap,
} from 'lucide-react';
import {
  ALL_EMOJIS,
  ANIMATED_REACTION_STICKERS,
  DISCORD_EMOJI_CATEGORIES,
  EmojiEntry,
  ReactionSticker,
} from '../utils/discordEmojiPack';
import {
  encodeCustomEmojiToken,
  isProxiedGifCdnUrl,
  parseCustomEmojiToken,
  toProxiedMediaUrl,
} from '../utils/chatPayloads';
import { TwemojiIcon } from './Twemoji';

const RECENT_STORAGE_KEY = 'cadence_recent_emojis';
const FAVORITE_SUPER_EMOJIS_KEY = 'cadence_favorite_super_emojis_v1';
const DEFAULT_RECENTS = ['😂', '🔥', '❤️', '👍', '💀', '😭', '🙌', '🥳'];

const GIPHY_QUICK_CATEGORIES = [
  { id: 'trending', label: 'Trending', query: '' },
  { id: 'reactions', label: 'Reactions', query: 'reaction' },
  { id: 'funny', label: 'Funny', query: 'funny' },
  { id: 'gaming', label: 'Gaming', query: 'gaming' },
  { id: 'hype', label: 'Hype', query: 'hype excited' },
  { id: 'love', label: 'Love', query: 'love heart' },
  { id: 'cat', label: 'Cat', query: 'cat' },
  { id: 'anime', label: 'Anime', query: 'anime' },
  { id: 'dance', label: 'Dance', query: 'dance' },
  { id: 'agree', label: 'Agree', query: 'yes agree' },
] as const;

interface GiphyGifItem {
  id: string;
  title: string;
  url: string;
  previewUrl: string;
  width: number;
  height: number;
}

export interface SuperEmojiItem {
  id: string;
  name: string;
  url: string;
  animated: boolean;
  category: string;
  source: 'emoji.gg' | '7tv' | 'ffz';
  faves: number;
  author: string;
}

type SuperSortMode = 'favorites' | 'featured' | 'popular' | 'animated';

function loadFavoriteSuperEmojis(): SuperEmojiItem[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(FAVORITE_SUPER_EMOJIS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (x): x is SuperEmojiItem =>
          Boolean(x) &&
          typeof x.id === 'string' &&
          typeof x.name === 'string' &&
          typeof x.url === 'string' &&
          x.url.startsWith('https://')
      )
      .slice(0, 200);
  } catch {
    return [];
  }
}

function saveFavoriteSuperEmojis(items: SuperEmojiItem[]): void {
  try {
    window.localStorage.setItem(
      FAVORITE_SUPER_EMOJIS_KEY,
      JSON.stringify(items.slice(0, 200))
    );
  } catch {
    // Ignore storage error
  }
}

function loadRecentEmojis(): string[] {
  if (typeof window === 'undefined') return DEFAULT_RECENTS;
  try {
    const raw = window.localStorage.getItem(RECENT_STORAGE_KEY);
    if (!raw) return DEFAULT_RECENTS;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed.slice(0, 16).map(String);
    }
  } catch {
    // Ignore storage error
  }
  return DEFAULT_RECENTS;
}

function saveRecentEmoji(emoji: string): string[] {
  const current = loadRecentEmojis().filter((e) => e !== emoji);
  const next = [emoji, ...current].slice(0, 16);
  try {
    window.localStorage.setItem(RECENT_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage error
  }
  return next;
}

export const StickerMotionIcon: React.FC<{
  sticker: ReactionSticker;
  size?: 'sm' | 'md';
}> = ({ sticker, size = 'md' }) => {
  const animClass =
    sticker.animation === 'bounce'
      ? 'cadence-stk-bounce'
      : sticker.animation === 'shake'
      ? 'cadence-stk-shake'
      : sticker.animation === 'pulse'
      ? 'cadence-stk-pulse'
      : 'cadence-stk-float';

  return (
    <span className={`inline-flex items-center justify-center select-none ${animClass}`}>
      <TwemojiIcon
        emoji={sticker.emoji}
        className={size === 'sm' ? 'h-7 w-7' : 'h-9 w-9'}
      />
    </span>
  );
};

const GiphyPreviewThumb: React.FC<{
  url: string;
  alt: string;
}> = ({ url, alt }) => {
  const canProxy = isProxiedGifCdnUrl(url);
  const [stage, setStage] = useState<'proxy' | 'direct'>(
    canProxy ? 'proxy' : 'direct'
  );

  useEffect(() => {
    setStage(isProxiedGifCdnUrl(url) ? 'proxy' : 'direct');
  }, [url]);

  const src = stage === 'proxy' && canProxy ? toProxiedMediaUrl(url) : url;

  return (
    <img
      src={src}
      alt={alt}
      loading="lazy"
      referrerPolicy="no-referrer"
      onError={() => {
        if (stage === 'proxy') {
          setStage('direct');
        }
      }}
      className="h-full w-full object-cover transition-transform duration-150 group-hover:scale-105"
    />
  );
};

const SuperEmojiThumb: React.FC<{
  url: string;
  name: string;
  className?: string;
}> = ({ url, name, className = 'h-7 w-7' }) => {
  const [stage, setStage] = useState<'direct' | 'proxy' | 'failed'>('direct');

  useEffect(() => {
    setStage('direct');
  }, [url]);

  if (stage === 'failed') {
    return (
      <span className="truncate font-mono text-[9px] font-bold text-[#64748B] dark:text-[#94A3B8]">
        :{name}:
      </span>
    );
  }

  return (
    <img
      src={stage === 'proxy' ? toProxiedMediaUrl(url) : url}
      alt={`:${name}:`}
      loading="lazy"
      referrerPolicy="no-referrer"
      onError={() =>
        setStage((cur) => (cur === 'direct' ? 'proxy' : 'failed'))
      }
      className={`object-contain select-none ${className}`}
    />
  );
};

interface EmojiGifPickerProps {
  initialTab?: 'emoji' | 'super' | 'gif' | 'sticker';
  reactionMode?: boolean;
  superLocked?: boolean;
  superLockedMessage?: string;
  onSelectEmoji: (emoji: string) => void;
  onSelectSticker?: (sticker: ReactionSticker) => void;
  onSendGifUrl?: (gifUrl: string) => void;
  onUploadGifFile?: (file: File) => void;
  onClose: () => void;
}

export const EmojiGifPicker: React.FC<EmojiGifPickerProps> = ({
  initialTab = 'emoji',
  reactionMode = false,
  superLocked = false,
  superLockedMessage = 'Vosk+ badge required to post Super Emojis.',
  onSelectEmoji,
  onSelectSticker,
  onSendGifUrl,
  onUploadGifFile,
  onClose,
}) => {
  const [tab, setTab] = useState<'emoji' | 'super' | 'gif' | 'sticker'>(
    reactionMode && (initialTab === 'gif' || initialTab === 'sticker')
      ? 'emoji'
      : initialTab
  );
  const [query, setQuery] = useState('');
  const [gifUrlInput, setGifUrlInput] = useState('');
  const [showPasteLink, setShowPasteLink] = useState(false);
  const [activeCategoryId, setActiveCategoryId] = useState<string>('recent');
  const [hoveredEmoji, setHoveredEmoji] = useState<EmojiEntry | null>(
    DISCORD_EMOJI_CATEGORIES[0].emojis[7]
  );
  const [recentEmojis, setRecentEmojis] = useState<string[]>(loadRecentEmojis);

  // Live GIPHY state
  const [gifs, setGifs] = useState<GiphyGifItem[]>([]);
  const [gifsLoading, setGifsLoading] = useState(false);
  const [gifsLoadingMore, setGifsLoadingMore] = useState(false);
  const [gifsError, setGifsError] = useState<string | null>(null);
  const [activeGifChip, setActiveGifChip] = useState<string>('trending');
  const [gifHasMore, setGifHasMore] = useState(false);

  // 10,000+ Super Emojis Vault state
  const [superEmojis, setSuperEmojis] = useState<SuperEmojiItem[]>([]);
  const [superCategories, setSuperCategories] = useState<string[]>([]);
  const [superTotalCount, setSuperTotalCount] = useState(0);
  const [superCatalogSize, setSuperCatalogSize] = useState(0);
  const [superCategory, setSuperCategory] = useState<string>('All');
  const [superSort, setSuperSort] = useState<SuperSortMode>('featured');
  const [superLoading, setSuperLoading] = useState(false);
  const [superLoadingMore, setSuperLoadingMore] = useState(false);
  const [superError, setSuperError] = useState<string | null>(null);
  const [hoveredSuperEmoji, setHoveredSuperEmoji] =
    useState<SuperEmojiItem | null>(null);
  const [favoriteSuperEmojis, setFavoriteSuperEmojis] = useState<SuperEmojiItem[]>(
    loadFavoriteSuperEmojis
  );

  const favoriteIdSet = useMemo(
    () => new Set(favoriteSuperEmojis.map((f) => f.url)),
    [favoriteSuperEmojis]
  );

  const toggleFavoriteSuperEmoji = useCallback(
    (item: SuperEmojiItem, event?: React.MouseEvent) => {
      event?.stopPropagation();
      event?.preventDefault();
      setFavoriteSuperEmojis((prev) => {
        const exists = prev.some((f) => f.url === item.url);
        const next = exists
          ? prev.filter((f) => f.url !== item.url)
          : [item, ...prev.filter((f) => f.url !== item.url)].slice(0, 200);
        saveFavoriteSuperEmojis(next);
        return next;
      });
    },
    []
  );

  const filteredFavoriteSuperEmojis = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return favoriteSuperEmojis;
    return favoriteSuperEmojis.filter(
      (f) =>
        f.name.toLowerCase().includes(q) ||
        f.category.toLowerCase().includes(q) ||
        f.author.toLowerCase().includes(q)
    );
  }, [favoriteSuperEmojis, query]);

  const rootRef = useRef<HTMLDivElement | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const gifScrollRef = useRef<HTMLDivElement | null>(null);
  const superScrollRef = useRef<HTMLDivElement | null>(null);
  const sectionRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const gifInputRef = useRef<HTMLInputElement | null>(null);
  const gifFetchControllerRef = useRef<AbortController | null>(null);
  const superFetchControllerRef = useRef<AbortController | null>(null);

  useEffect(() => {
    setTab(
      reactionMode && (initialTab === 'gif' || initialTab === 'sticker')
        ? 'emoji'
        : initialTab
    );
  }, [initialTab, reactionMode]);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    const handleMouseDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    window.addEventListener('mousedown', handleMouseDown);
    return () => {
      window.removeEventListener('keydown', handleKey);
      window.removeEventListener('mousedown', handleMouseDown);
    };
  }, [onClose]);

  const loadGiphyGifs = useCallback(
    async (searchTerm: string, offset = 0, append = false) => {
      if (!append) {
        gifFetchControllerRef.current?.abort();
      }
      const controller = new AbortController();
      if (!append) {
        gifFetchControllerRef.current = controller;
        setGifsLoading(true);
        setGifsError(null);
      } else {
        setGifsLoadingMore(true);
      }

      try {
        const clean = searchTerm.trim();
        const limit = 24;
        const endpoint = clean
          ? `/api/giphy/search?q=${encodeURIComponent(clean)}&limit=${limit}&offset=${offset}`
          : `/api/giphy/trending?limit=${limit}&offset=${offset}`;
        const res = await fetch(endpoint, { signal: controller.signal });
        const rawText = await res.text();
        let data: { items?: GiphyGifItem[]; error?: string } | null = null;
        if (rawText) {
          try {
            data = JSON.parse(rawText) as {
              items?: GiphyGifItem[];
              error?: string;
            };
          } catch {
            data = null;
          }
        }
        if (!res.ok) {
          if (!data && res.status === 404) {
            throw new Error(
              'GIF search endpoint (/api/giphy) is unavailable. Make sure the server is running and GIPHY_API_KEY is configured.'
            );
          }
          throw new Error(
            data?.error ||
              `GIF service returned an unexpected response (${res.status}).`
          );
        }
        if (!data || !Array.isArray(data.items)) {
          throw new Error(
            'GIF service returned an invalid response. Please retry or check server GIPHY_API_KEY.'
          );
        }
        const items = data.items;
        setGifHasMore(items.length >= limit);
        if (append) {
          setGifs((prev) => {
            const seen = new Set(prev.map((g) => g.id));
            return [...prev, ...items.filter((g) => !seen.has(g.id))];
          });
        } else {
          setGifs(items);
          gifScrollRef.current?.scrollTo({ top: 0 });
        }
      } catch (err) {
        if ((err as { name?: string })?.name === 'AbortError') return;
        if (!append) {
          setGifsError(
            err instanceof Error ? err.message : 'Unable to reach GIPHY right now.'
          );
        }
      } finally {
        if (!append) {
          setGifsLoading(false);
        } else {
          setGifsLoadingMore(false);
        }
      }
    },
    []
  );

  const loadSuperEmojis = useCallback(
    async (
      searchTerm: string,
      category: string,
      sortMode: SuperSortMode,
      offset = 0,
      append = false
    ) => {
      if (!append) {
        superFetchControllerRef.current?.abort();
      }
      const controller = new AbortController();
      if (!append) {
        superFetchControllerRef.current = controller;
        setSuperLoading(true);
        setSuperError(null);
      } else {
        setSuperLoadingMore(true);
      }

      try {
        const limit = 64;
        const params = new URLSearchParams({
          q: searchTerm.trim(),
          category,
          sort: sortMode,
          offset: String(offset),
          limit: String(limit),
        });
        const res = await fetch(`/api/custom-emojis?${params.toString()}`, {
          signal: controller.signal,
        });
        const data = (await res.json().catch(() => null)) as {
          items?: SuperEmojiItem[];
          totalCount?: number;
          catalogSize?: number;
          categories?: string[];
          error?: string;
        } | null;

        if (!res.ok || !data || !Array.isArray(data.items)) {
          throw new Error(
            data?.error || 'Could not load the Super Emoji Vault right now.'
          );
        }

        setSuperTotalCount(data.totalCount ?? data.items.length);
        setSuperCatalogSize(data.catalogSize ?? data.totalCount ?? data.items.length);
        if (Array.isArray(data.categories) && data.categories.length > 0) {
          setSuperCategories(data.categories);
        }

        if (append) {
          setSuperEmojis((prev) => {
            const seen = new Set(prev.map((e) => e.id));
            return [...prev, ...data.items!.filter((e) => !seen.has(e.id))];
          });
        } else {
          setSuperEmojis(data.items);
          setHoveredSuperEmoji(data.items[0] ?? null);
          superScrollRef.current?.scrollTo({ top: 0 });
        }
      } catch (err) {
        if ((err as { name?: string })?.name === 'AbortError') return;
        if (!append) {
          setSuperError(
            err instanceof Error
              ? err.message
              : 'Unable to load 100,000+ Super Emojis.'
          );
        }
      } finally {
        if (!append) {
          setSuperLoading(false);
        } else {
          setSuperLoadingMore(false);
        }
      }
    },
    []
  );

  useEffect(() => {
    if (tab !== 'gif' || reactionMode) return;
    const trimmed = query.trim();
    const timer = window.setTimeout(
      () => {
        void loadGiphyGifs(trimmed, 0, false);
      },
      trimmed ? 280 : 0
    );
    return () => {
      window.clearTimeout(timer);
    };
  }, [tab, query, reactionMode, loadGiphyGifs]);

  useEffect(() => {
    if (tab !== 'super' || superSort === 'favorites') return;
    const trimmed = query.trim();
    const timer = window.setTimeout(
      () => {
        void loadSuperEmojis(trimmed, superCategory, superSort, 0, false);
      },
      trimmed ? 220 : 0
    );
    return () => {
      window.clearTimeout(timer);
    };
  }, [tab, query, superCategory, superSort, loadSuperEmojis]);

  useEffect(() => {
    return () => {
      gifFetchControllerRef.current?.abort();
      superFetchControllerRef.current?.abort();
    };
  }, []);

  const handlePickEmoji = (entry: EmojiEntry) => {
    setRecentEmojis(saveRecentEmoji(entry.emoji));
    onSelectEmoji(entry.emoji);
  };

  const handlePickRecent = (emoji: string) => {
    setRecentEmojis(saveRecentEmoji(emoji));
    onSelectEmoji(emoji);
  };

  const [superLockPulse, setSuperLockPulse] = useState(false);

  const handlePickSuperEmoji = (item: SuperEmojiItem) => {
    if (superLocked) {
      setSuperLockPulse(true);
      window.setTimeout(() => setSuperLockPulse(false), 600);
      return;
    }
    const token = encodeCustomEmojiToken(item.name, item.url);
    setRecentEmojis(saveRecentEmoji(token));
    onSelectEmoji(token);
  };

  const filteredEmojis = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return null;
    return ALL_EMOJIS.filter(
      (item) =>
        item.name.toLowerCase().includes(q) ||
        item.keywords.toLowerCase().includes(q)
    );
  }, [query]);

  const filteredStickers = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return ANIMATED_REACTION_STICKERS;
    return ANIMATED_REACTION_STICKERS.filter(
      (s) =>
        s.label.toLowerCase().includes(q) ||
        s.sublabel.toLowerCase().includes(q) ||
        s.emoji.includes(q)
    );
  }, [query]);

  const jumpToCategory = (catId: string) => {
    setActiveCategoryId(catId);
    setQuery('');
    const el = sectionRefs.current[catId];
    if (el && scrollContainerRef.current) {
      scrollContainerRef.current.scrollTo({
        top: el.offsetTop - 8,
        behavior: 'smooth',
      });
    }
  };

  const handleGifUrlSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = gifUrlInput.trim();
    if (!clean) return;
    if (!/^https?:\/\//i.test(clean)) return;
    onSendGifUrl?.(clean);
    setGifUrlInput('');
    onClose();
  };

  const handleSelectGifChip = (chipId: string, chipQuery: string) => {
    setActiveGifChip(chipId);
    setQuery(chipQuery);
  };

  return (
    <div
      ref={rootRef}
      role="dialog"
      aria-label="Emoji and GIF picker"
      className="flex h-[445px] max-h-[min(445px,62dvh)] w-[360px] max-w-[calc(100vw-24px)] flex-col overflow-hidden rounded-2xl border-2 border-[#11131C] bg-[#ECEEFF] shadow-[5px_5px_0px_#11131C] dark:border-[#323958] dark:bg-[#1E2336] dark:shadow-[5px_5px_0px_#06070C] sm:w-[432px]"
    >
      {/* Top Tabs + Search Header */}
      <div className="shrink-0 border-b-2 border-[#11131C] bg-[#D8DCFF] px-3 pt-2.5 pb-2 dark:border-[#323958] dark:bg-[#171B2A]">
        <div className="mb-2 flex items-center justify-between gap-2">
          <div className="flex min-w-0 flex-wrap items-center gap-1 rounded-xl border-2 border-[#11131C] bg-[#ECEEFF] p-0.5 dark:border-[#353D5E] dark:bg-[#242A42]">
            <button
              type="button"
              onClick={() => setTab('emoji')}
              className={`flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-extrabold transition-colors ${
                tab === 'emoji'
                  ? 'bg-[#4B55F6] text-white'
                  : 'text-[#11131C] hover:bg-[#DCE0FF] dark:text-[#CBD3F2] dark:hover:bg-[#2C3352]'
              }`}
            >
              <Smile className="h-3.5 w-3.5" />
              <span>Emoji</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('super')}
              className={`flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-extrabold transition-colors ${
                tab === 'super'
                  ? 'bg-gradient-to-r from-[#6D28D9] to-[#EC4899] text-white'
                  : 'text-[#11131C] hover:bg-[#DCE0FF] dark:text-[#CBD3F2] dark:hover:bg-[#2C3352]'
              }`}
            >
              {superLocked ? (
                <Lock className="h-3.5 w-3.5" />
              ) : (
                <Zap className="h-3.5 w-3.5" />
              )}
              <span>Super</span>
              <span className="rounded bg-black/20 px-1 font-mono text-[9px] font-extrabold leading-tight">
                {superLocked ? 'V+' : '10K+'}
              </span>
            </button>
            {!reactionMode && (
              <>
                <button
                  type="button"
                  onClick={() => setTab('gif')}
                  className={`flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-extrabold transition-colors ${
                    tab === 'gif'
                      ? 'bg-[#4B55F6] text-white'
                      : 'text-[#11131C] hover:bg-[#DCE0FF] dark:text-[#CBD3F2] dark:hover:bg-[#2C3352]'
                  }`}
                >
                  <Film className="h-3.5 w-3.5" />
                  <span>GIFs</span>
                </button>
                <button
                  type="button"
                  onClick={() => setTab('sticker')}
                  className={`flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-extrabold transition-colors ${
                    tab === 'sticker'
                      ? 'bg-[#4B55F6] text-white'
                      : 'text-[#11131C] hover:bg-[#DCE0FF] dark:text-[#CBD3F2] dark:hover:bg-[#2C3352]'
                  }`}
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>Stickers</span>
                </button>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close picker"
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border-[1.5px] border-[#11131C] bg-white text-[#11131C] hover:bg-[#FFE4E8] dark:border-[#353D5E] dark:bg-[#242A42] dark:text-[#F1F4FF] dark:hover:bg-[#3A1924]"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="flex items-center gap-2 rounded-xl border-2 border-[#11131C] bg-white px-2.5 py-1.5 dark:border-[#353D5E] dark:bg-[#151928]">
          <Search className="h-3.5 w-3.5 shrink-0 text-[#4B5270] dark:text-[#8E98C2]" />
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => {
              const val = e.target.value;
              setQuery(val);
              if (tab === 'gif') {
                setActiveGifChip(val.trim() ? '' : 'trending');
              }
            }}
            placeholder={
              tab === 'emoji'
                ? 'Search emojis (e.g. fire, heart, laugh, iran)...'
                : tab === 'super'
                ? 'Search 100,000+ Super Emojis (pepe, cat, hype, gg)...'
                : tab === 'gif'
                ? 'Search GIPHY (e.g. cat, gg, dance, laugh)...'
                : 'Search animated stickers...'
            }
            className="min-w-0 flex-1 bg-transparent text-xs font-semibold text-[#11131C] placeholder:text-[#64748B] focus:outline-none dark:text-[#F1F4FF] dark:placeholder:text-[#8E98C2]"
          />
          {query && (
            <button
              type="button"
              onClick={() => {
                setQuery('');
                if (tab === 'gif') setActiveGifChip('trending');
              }}
              aria-label="Clear search"
              className="text-[#4B5270] hover:text-[#11131C] dark:text-[#8E98C2] dark:hover:text-[#F1F4FF]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Main Content */}
      {tab === 'emoji' ? (
        <div className="flex min-h-0 flex-1">
          {/* Discord Left Category Rail */}
          <nav
            aria-label="Emoji categories"
            className="flex w-10 shrink-0 flex-col items-center gap-1 overflow-y-auto border-r-2 border-[#11131C]/15 bg-[#D8DCFF]/75 py-2 dark:border-[#323958] dark:bg-[#171B2A]"
          >
            <button
              type="button"
              onClick={() => jumpToCategory('recent')}
              title="Recently Used"
              aria-label="Recently Used"
              className={`flex h-7 w-7 items-center justify-center rounded-lg text-sm transition-colors ${
                activeCategoryId === 'recent' && !query
                  ? 'bg-[#4B55F6] text-white'
                  : 'text-[#3B4260] hover:bg-[#ECEEFF] dark:text-[#8E98C2] dark:hover:bg-[#242A42]'
              }`}
            >
              <Clock className="h-3.5 w-3.5" />
            </button>
            {DISCORD_EMOJI_CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => jumpToCategory(cat.id)}
                title={cat.label}
                aria-label={cat.label}
                className={`flex h-7 w-7 items-center justify-center rounded-lg transition-colors ${
                  activeCategoryId === cat.id && !query
                    ? 'bg-[#4B55F6] ring-2 ring-[#11131C] dark:ring-[#8B95FF]'
                    : 'hover:bg-[#ECEEFF] dark:hover:bg-[#242A42]'
                }`}
              >
                <TwemojiIcon emoji={cat.icon} className="h-[18px] w-[18px]" />
              </button>
            ))}
          </nav>

          {/* Emoji Grid */}
          <div className="flex min-w-0 flex-1 flex-col">
            <div
              ref={scrollContainerRef}
              className="relative min-h-0 flex-1 overflow-y-auto px-2.5 py-2"
            >
              {filteredEmojis ? (
                <div>
                  <p className="mb-1.5 px-1 font-mono text-[10px] font-extrabold uppercase tracking-wider text-[#3B4260] dark:text-[#8E98C2]">
                    Search Results · {filteredEmojis.length}
                  </p>
                  {filteredEmojis.length === 0 ? (
                    <div className="py-8 text-center">
                      <p className="text-xs font-semibold text-[#4B5270] dark:text-[#8E98C2]">
                        No standard emoji matches found.
                      </p>
                      <button
                        type="button"
                        onClick={() => setTab('super')}
                        className="mt-2 inline-flex items-center gap-1 rounded-lg bg-gradient-to-r from-[#6D28D9] to-[#EC4899] px-3 py-1.5 text-[11px] font-extrabold text-white"
                      >
                        <Zap className="h-3 w-3" />
                        <span>Search &ldquo;{query.trim()}&rdquo; in Super (10K+)</span>
                      </button>
                    </div>
                  ) : (
                    <div className="grid grid-cols-8 gap-1">
                      {filteredEmojis.map((item) => (
                        <button
                          key={`${item.name}-${item.emoji}`}
                          type="button"
                          onMouseEnter={() => setHoveredEmoji(item)}
                          onClick={() => handlePickEmoji(item)}
                          className="flex h-9 w-9 items-center justify-center rounded-lg transition-transform hover:scale-110 hover:bg-[#D8DCFF] dark:hover:bg-[#2C3352]"
                          title={`:${item.name}:`}
                        >
                          <TwemojiIcon emoji={item.emoji} className="h-6 w-6" />
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              ) : (
                <div className="space-y-3">
                  {/* Recently Used */}
                  <div
                    ref={(el) => {
                      sectionRefs.current.recent = el;
                    }}
                  >
                    <p className="mb-1 px-1 font-mono text-[10px] font-extrabold uppercase tracking-wider text-[#3B4260] dark:text-[#8E98C2]">
                      Frequently Used
                    </p>
                    <div className="grid grid-cols-8 gap-1">
                      {recentEmojis.map((emoji) => {
                        const custom = parseCustomEmojiToken(emoji);
                        const found = custom
                          ? null
                          : ALL_EMOJIS.find((e) => e.emoji === emoji);
                        return (
                          <button
                            key={`recent-${emoji}`}
                            type="button"
                            onMouseEnter={() =>
                              setHoveredEmoji(
                                custom
                                  ? { emoji, name: custom.name, keywords: '' }
                                  : found ?? { emoji, name: 'emoji', keywords: '' }
                              )
                            }
                            onClick={() => handlePickRecent(emoji)}
                            title={custom ? `:${custom.name}:` : found ? `:${found.name}:` : undefined}
                            className="flex h-9 w-9 items-center justify-center rounded-lg transition-transform hover:scale-110 hover:bg-[#D8DCFF] dark:hover:bg-[#2C3352]"
                          >
                            <TwemojiIcon emoji={emoji} className="h-6 w-6" />
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* All Discord Categories */}
                  {DISCORD_EMOJI_CATEGORIES.map((cat) => (
                    <div
                      key={cat.id}
                      ref={(el) => {
                        sectionRefs.current[cat.id] = el;
                      }}
                    >
                      <p className="sticky top-0 z-10 mb-1 rounded bg-[#ECEEFF]/95 px-1 py-0.5 font-mono text-[10px] font-extrabold uppercase tracking-wider text-[#3B4260] dark:bg-[#1E2336]/95 dark:text-[#8E98C2]">
                        {cat.label}
                      </p>
                      <div className="grid grid-cols-8 gap-1">
                        {cat.emojis.map((item) => (
                          <button
                            key={`${cat.id}-${item.name}-${item.emoji}`}
                            type="button"
                            onMouseEnter={() => setHoveredEmoji(item)}
                            onClick={() => handlePickEmoji(item)}
                            className="flex h-9 w-9 items-center justify-center rounded-lg transition-transform hover:scale-110 hover:bg-[#D8DCFF] dark:hover:bg-[#2C3352]"
                            title={`:${item.name}:`}
                          >
                            <TwemojiIcon emoji={item.emoji} className="h-6 w-6" />
                          </button>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Discord-style Bottom Preview Bar */}
            <div className="flex h-10 shrink-0 items-center justify-between gap-2 border-t-2 border-[#11131C]/15 bg-[#D8DCFF] px-3 dark:border-[#323958] dark:bg-[#171B2A]">
              <div className="flex min-w-0 items-center gap-2">
                <TwemojiIcon
                  emoji={hoveredEmoji?.emoji ?? '😀'}
                  className="h-6 w-6"
                />
                <span className="truncate font-mono text-xs font-extrabold text-[#11131C] dark:text-[#F1F4FF]">
                  :{hoveredEmoji?.name ?? 'grinning'}:
                </span>
              </div>
              <button
                type="button"
                onClick={() => setTab('super')}
                className="shrink-0 rounded-md border border-[#11131C]/30 bg-white/80 px-2 py-0.5 font-mono text-[10px] font-extrabold text-[#6D28D9] hover:bg-white dark:border-[#353D5E] dark:bg-[#242A42] dark:text-[#C4B5FD]"
              >
                +10,000 Super
              </button>
            </div>
          </div>
        </div>
      ) : tab === 'super' ? (
        /* 10,000+ Super Emojis Vault Tab (Works for Chat & Reactions!) */
        <div className="flex min-h-0 flex-1 flex-col">
          {/* Sort Chips + Category Selector */}
          <div className="flex shrink-0 flex-wrap items-center justify-between gap-1.5 border-b border-[#11131C]/12 bg-[#E4E7FF] px-2.5 py-2 dark:border-[#323958] dark:bg-[#191E30]">
            <div className="flex flex-wrap items-center gap-1">
              {(
                [
                  { id: 'featured', label: 'Featured', Icon: Sparkles },
                  { id: 'popular', label: 'Popular', Icon: Flame },
                  { id: 'animated', label: 'Animated', Icon: Zap },
                  { id: 'favorites', label: 'Favorites', Icon: Star },
                ] as const
              ).map((chip) => {
                const active = superSort === chip.id;
                const Icon = chip.Icon;
                const isFavChip = chip.id === 'favorites';
                return (
                  <button
                    key={chip.id}
                    type="button"
                    onClick={() => setSuperSort(chip.id)}
                    className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-extrabold transition-colors ${
                      active
                        ? isFavChip
                          ? 'border-[#11131C] bg-[#FDE047] text-[#11131C] shadow-[1.5px_1.5px_0px_#11131C] dark:border-[#FACC15] dark:shadow-none'
                          : 'border-[#11131C] bg-gradient-to-r from-[#6D28D9] to-[#EC4899] text-white shadow-[1.5px_1.5px_0px_#11131C] dark:border-[#A78BFA] dark:shadow-none'
                        : 'border-[#11131C]/20 bg-white/85 text-[#2E344D] hover:bg-white dark:border-[#353D5E] dark:bg-[#232940] dark:text-[#CBD3F2] dark:hover:bg-[#2D3553]'
                    }`}
                  >
                    <Icon
                      className={`h-3 w-3 ${
                        isFavChip
                          ? active
                            ? 'fill-[#11131C] text-[#11131C]'
                            : favoriteSuperEmojis.length > 0
                            ? 'fill-[#FACC15] text-[#F59E0B]'
                            : ''
                          : ''
                      }`}
                    />
                    <span>{chip.label}</span>
                    {isFavChip && favoriteSuperEmojis.length > 0 && (
                      <span
                        className={`rounded-full px-1 font-mono text-[9px] tabular-nums ${
                          active
                            ? 'bg-[#11131C]/15 text-[#11131C]'
                            : 'bg-[#FDE047]/25 text-[#B45309] dark:text-[#FDE047]'
                        }`}
                      >
                        {favoriteSuperEmojis.length}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {superSort !== 'favorites' && (
              <select
                aria-label="Filter Super Emojis by category"
                value={superCategory}
                onChange={(e) => setSuperCategory(e.target.value)}
                className="max-w-[126px] rounded-lg border-[1.5px] border-[#11131C]/25 bg-white px-2 py-1 text-[11px] font-bold text-[#11131C] focus:border-[#4B55F6] focus:outline-none dark:border-[#353D5E] dark:bg-[#151928] dark:text-[#F1F4FF]"
              >
                <option value="All">All Categories</option>
                <option value="Animated">Animated Only</option>
                {superCategories
                  .filter((c) => c !== 'Animated')
                  .map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
              </select>
            )}
          </div>

          {/* Super Emoji Vosk+ Lock Banner */}
          {superLocked && (
            <div
              className={`mx-2.5 mt-2 flex items-center gap-2 rounded-xl border border-[#EC4899]/50 bg-gradient-to-r from-[#6D28D9]/20 via-[#A855F7]/20 to-[#EC4899]/20 px-3 py-2 text-[11px] font-bold text-[#11131C] transition-transform dark:text-[#F5D0FE] ${
                superLockPulse ? 'scale-[1.02] ring-2 ring-[#EC4899]' : ''
              }`}
            >
              <Lock className="h-3.5 w-3.5 shrink-0 text-[#EC4899]" />
              <span className="leading-snug">{superLockedMessage}</span>
            </div>
          )}

          {/* Super Emoji Grid */}
          <div
            ref={superScrollRef}
            className="min-h-0 flex-1 overflow-y-auto px-2.5 py-2"
          >
            {superSort === 'favorites' ? (
              filteredFavoriteSuperEmojis.length === 0 ? (
                <div className="flex h-full flex-col items-center justify-center gap-2 px-4 text-center">
                  <Star className="h-7 w-7 text-[#F59E0B] dark:text-[#FDE047]" />
                  <p className="text-xs font-extrabold text-[#11131C] dark:text-[#F1F4FF]">
                    {favoriteSuperEmojis.length === 0
                      ? 'No favorite Super Emojis yet'
                      : `No favorites matched “${query.trim()}”`}
                  </p>
                  <p className="max-w-[240px] text-[11px] font-semibold text-[#4B5270] dark:text-[#8E98C2]">
                    {favoriteSuperEmojis.length === 0
                      ? 'Hover any Super Emoji and click the star icon to save it here.'
                      : 'Try clearing the search box to see all your favorites.'}
                  </p>
                  {favoriteSuperEmojis.length === 0 && (
                    <button
                      type="button"
                      onClick={() => setSuperSort('featured')}
                      className="mt-1 rounded-lg border border-[#11131C] bg-[#FDE047] px-2.5 py-1 text-[11px] font-extrabold text-[#11131C]"
                    >
                      Browse Super Emojis
                    </button>
                  )}
                </div>
              ) : (
                <>
                  <div className="mb-1.5 flex items-center justify-between px-0.5">
                    <span className="font-mono text-[10px] font-extrabold uppercase tracking-wider text-[#3B4260] dark:text-[#8E98C2]">
                      {filteredFavoriteSuperEmojis.length} Favorite
                      {filteredFavoriteSuperEmojis.length === 1 ? '' : 's'}
                    </span>
                    <span className="font-mono text-[10px] font-bold text-[#B45309] dark:text-[#FDE047]">
                      {reactionMode ? 'Click to react' : 'Click to insert'}
                    </span>
                  </div>
                  <div className="grid grid-cols-6 gap-1.5">
                    {filteredFavoriteSuperEmojis.map((item) => (
                      <div
                        key={`fav-${item.url}`}
                        className="group relative"
                      >
                        <button
                          type="button"
                          onMouseEnter={() => setHoveredSuperEmoji(item)}
                          onClick={() => handlePickSuperEmoji(item)}
                          title={`:${item.name}: (${item.category})`}
                          className="relative flex h-12 w-full items-center justify-center rounded-xl border border-transparent bg-white/60 p-1.5 transition-all hover:scale-105 hover:border-[#F59E0B] hover:bg-white dark:bg-[#242A42]/80 dark:hover:border-[#FDE047] dark:hover:bg-[#2D3554]"
                        >
                          <SuperEmojiThumb
                            url={item.url}
                            name={item.name}
                            className="h-8 w-8"
                          />
                          {item.animated && (
                            <span
                              aria-hidden="true"
                              className="absolute right-1 top-1 h-1.5 w-1.5 rounded-full bg-[#EC4899]"
                            />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={(e) => toggleFavoriteSuperEmoji(item, e)}
                          aria-label={`Remove :${item.name}: from favorites`}
                          title="Remove from favorites"
                          className="absolute -left-0.5 -top-0.5 z-10 flex h-4 w-4 items-center justify-center rounded-full border border-[#11131C]/40 bg-[#FDE047] text-[#11131C] opacity-0 transition-opacity hover:scale-110 group-hover:opacity-100"
                        >
                          <Star className="h-2.5 w-2.5 fill-[#11131C]" />
                        </button>
                      </div>
                    ))}
                  </div>
                </>
              )
            ) : superLoading ? (
              <div className="grid grid-cols-6 gap-1.5">
                {Array.from({ length: 24 }).map((_, idx) => (
                  <div
                    key={idx}
                    className="h-12 animate-pulse rounded-xl border border-[#11131C]/15 bg-[#D8DCFF] dark:border-[#323958] dark:bg-[#262C44]"
                  />
                ))}
              </div>
            ) : superError ? (
              <div className="flex h-full flex-col items-center justify-center gap-2 px-4 text-center">
                <p className="text-xs font-bold text-[#E11D48] dark:text-[#FB7185]">
                  {superError}
                </p>
                <button
                  type="button"
                  onClick={() =>
                    void loadSuperEmojis(
                      query.trim(),
                      superCategory,
                      superSort,
                      0,
                      false
                    )
                  }
                  className="inline-flex items-center gap-1.5 rounded-xl border-2 border-[#11131C] bg-[#4B55F6] px-3 py-1.5 text-xs font-extrabold text-white"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  <span>Retry</span>
                </button>
              </div>
            ) : superEmojis.length === 0 ? (
              <div className="flex h-full flex-col items-center justify-center gap-1.5 px-4 text-center">
                <Zap className="h-6 w-6 text-[#6D28D9] dark:text-[#C4B5FD]" />
                <p className="text-xs font-bold text-[#3B4260] dark:text-[#CBD3F2]">
                  No Super Emojis matched &ldquo;{query.trim()}&rdquo;
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setQuery('');
                    setSuperCategory('All');
                    setSuperSort('featured');
                  }}
                  className="mt-1 rounded-lg bg-[#6D28D9] px-2.5 py-1 text-[11px] font-extrabold text-white"
                >
                  Reset Filters
                </button>
              </div>
            ) : (
              <>
                <div className="mb-1.5 flex items-center justify-between px-0.5">
                  <span className="font-mono text-[10px] font-extrabold uppercase tracking-wider text-[#3B4260] dark:text-[#8E98C2]">
                    Showing {superEmojis.length.toLocaleString()} of{' '}
                    {superTotalCount.toLocaleString()}
                  </span>
                  <span className="font-mono text-[10px] font-bold text-[#6D28D9] dark:text-[#C4B5FD]">
                    {reactionMode ? 'Click to react' : 'Click to insert'}
                  </span>
                </div>

                <div className="grid grid-cols-6 gap-1.5">
                  {superEmojis.map((item) => {
                    const isFav = favoriteIdSet.has(item.url);
                    return (
                      <div key={item.id} className="group relative">
                        <button
                          type="button"
                          onMouseEnter={() => setHoveredSuperEmoji(item)}
                          onClick={() => handlePickSuperEmoji(item)}
                          title={`:${item.name}: (${item.category})`}
                          className="relative flex h-12 w-full items-center justify-center rounded-xl border border-transparent bg-white/60 p-1.5 transition-all hover:scale-105 hover:border-[#6D28D9] hover:bg-white dark:bg-[#242A42]/80 dark:hover:border-[#A78BFA] dark:hover:bg-[#2D3554]"
                        >
                          <SuperEmojiThumb
                            url={item.url}
                            name={item.name}
                            className="h-8 w-8"
                          />
                          {item.animated && (
                            <span
                              aria-hidden="true"
                              className="absolute right-1 top-1 h-1.5 w-1.5 rounded-full bg-[#EC4899]"
                            />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={(e) => toggleFavoriteSuperEmoji(item, e)}
                          aria-label={
                            isFav
                              ? `Remove :${item.name}: from favorites`
                              : `Add :${item.name}: to favorites`
                          }
                          title={isFav ? 'Remove favorite' : 'Add to favorites'}
                          className={`absolute -left-0.5 -top-0.5 z-10 flex h-4 w-4 items-center justify-center rounded-full border transition-all hover:scale-110 ${
                            isFav
                              ? 'border-[#11131C]/50 bg-[#FDE047] text-[#11131C] opacity-100'
                              : 'border-[#11131C]/20 bg-white/95 text-[#64748B] opacity-0 group-hover:opacity-100 dark:border-[#353D5E] dark:bg-[#151928] dark:text-[#FDE047]'
                          }`}
                        >
                          <Star
                            className={`h-2.5 w-2.5 ${isFav ? 'fill-[#11131C]' : ''}`}
                          />
                        </button>
                      </div>
                    );
                  })}
                </div>

                {superEmojis.length < superTotalCount && (
                  <div className="mt-2.5 flex justify-center pb-1">
                    <button
                      type="button"
                      disabled={superLoadingMore}
                      onClick={() =>
                        void loadSuperEmojis(
                          query.trim(),
                          superCategory,
                          superSort,
                          superEmojis.length,
                          true
                        )
                      }
                      className="inline-flex items-center gap-1.5 rounded-xl border-2 border-[#11131C] bg-white px-3 py-1 text-xs font-extrabold text-[#11131C] hover:bg-[#D8DCFF] disabled:opacity-60 dark:border-[#353D5E] dark:bg-[#242A42] dark:text-[#F1F4FF] dark:hover:bg-[#2E3654]"
                    >
                      {superLoadingMore ? (
                        <>
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          <span>Loading...</span>
                        </>
                      ) : (
                        <span>
                          Load more ({(superTotalCount - superEmojis.length).toLocaleString()} left)
                        </span>
                      )}
                    </button>
                  </div>
                )}
              </>
            )}
          </div>

          {/* Super Emoji Preview Footer */}
          <div className="flex h-11 shrink-0 items-center justify-between gap-2 border-t-2 border-[#11131C]/15 bg-[#D8DCFF] px-3 dark:border-[#323958] dark:bg-[#171B2A]">
            {hoveredSuperEmoji ? (
              <div className="flex min-w-0 flex-1 items-center gap-2">
                <SuperEmojiThumb
                  url={hoveredSuperEmoji.url}
                  name={hoveredSuperEmoji.name}
                  className="h-7 w-7 shrink-0"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span className="truncate font-mono text-xs font-extrabold text-[#11131C] dark:text-[#F1F4FF]">
                      :{hoveredSuperEmoji.name}:
                    </span>
                    {hoveredSuperEmoji.animated && (
                      <span className="shrink-0 rounded bg-[#EC4899] px-1 py-0.2 font-mono text-[8px] font-extrabold text-white">
                        GIF
                      </span>
                    )}
                  </div>
                  <p className="truncate text-[10px] font-semibold text-[#4B5270] dark:text-[#8E98C2]">
                    {hoveredSuperEmoji.category} · by {hoveredSuperEmoji.author}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={(e) => toggleFavoriteSuperEmoji(hoveredSuperEmoji, e)}
                  aria-label={
                    favoriteIdSet.has(hoveredSuperEmoji.url)
                      ? 'Remove from favorites'
                      : 'Add to favorites'
                  }
                  title={
                    favoriteIdSet.has(hoveredSuperEmoji.url)
                      ? 'Remove from favorites'
                      : 'Add to favorites'
                  }
                  className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border transition-colors ${
                    favoriteIdSet.has(hoveredSuperEmoji.url)
                      ? 'border-[#11131C]/40 bg-[#FDE047] text-[#11131C]'
                      : 'border-[#11131C]/20 bg-white/80 text-[#64748B] hover:text-[#F59E0B] dark:border-[#353D5E] dark:bg-[#242A42] dark:text-[#CBD3F2]'
                  }`}
                >
                  <Star
                    className={`h-3.5 w-3.5 ${
                      favoriteIdSet.has(hoveredSuperEmoji.url)
                        ? 'fill-[#11131C]'
                        : ''
                    }`}
                  />
                </button>
              </div>
            ) : (
              <span className="text-xs font-bold text-[#3B4260] dark:text-[#8E98C2]">
                Super Emoji Vault
              </span>
            )}

            <span className="shrink-0 rounded-md border border-[#11131C]/20 bg-white/85 px-2 py-0.5 font-mono text-[9px] font-extrabold text-[#6D28D9] dark:border-[#353D5E] dark:bg-[#242A42] dark:text-[#C4B5FD]">
              {superCatalogSize > 0
                ? `${superCatalogSize.toLocaleString()} Pack`
                : '100,000+ Pack'}
            </span>
          </div>
        </div>
      ) : tab === 'gif' ? (
        /* Live GIPHY GIFs Tab */
        <div className="flex min-h-0 flex-1 flex-col">
          <input
            ref={gifInputRef}
            type="file"
            accept=".gif,image/gif"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file && onUploadGifFile) {
                onUploadGifFile(file);
                onClose();
              }
              e.target.value = '';
            }}
          />

          {/* Quick Category Chips */}
          <div className="flex shrink-0 items-center gap-1.5 overflow-x-auto border-b border-[#11131C]/10 bg-[#E4E7FF] px-2.5 py-2 dark:border-[#323958] dark:bg-[#191E30]">
            {GIPHY_QUICK_CATEGORIES.map((chip) => {
              const isSelected =
                activeGifChip === chip.id ||
                (chip.query !== '' &&
                  query.trim().toLowerCase() === chip.query.toLowerCase()) ||
                (chip.id === 'trending' && !query.trim());
              return (
                <button
                  key={chip.id}
                  type="button"
                  onClick={() => handleSelectGifChip(chip.id, chip.query)}
                  className={`shrink-0 rounded-lg border px-2.5 py-1 text-[11px] font-extrabold transition-colors ${
                    isSelected
                      ? 'border-[#11131C] bg-[#4B55F6] text-white shadow-[1.5px_1.5px_0px_#11131C] dark:border-[#8B95FF] dark:shadow-none'
                      : 'border-[#11131C]/20 bg-white/80 text-[#2E344D] hover:bg-white dark:border-[#353D5E] dark:bg-[#232940] dark:text-[#CBD3F2] dark:hover:bg-[#2D3553]'
                  }`}
                >
                  {chip.label}
                </button>
              );
            })}
          </div>

          {/* GIF Results Grid */}
          <div
            ref={gifScrollRef}
            className="min-h-0 flex-1 overflow-y-auto px-2.5 py-2"
          >
            {gifsLoading ? (
              <div className="grid grid-cols-2 gap-2">
                {Array.from({ length: 6 }).map((_, idx) => (
                  <div
                    key={idx}
                    className="h-24 animate-pulse rounded-xl border-2 border-[#11131C]/20 bg-[#D8DCFF] dark:border-[#323958] dark:bg-[#262C44]"
                  />
                ))}
              </div>
            ) : gifsError ? (
              <div className="flex h-full flex-col items-center justify-center gap-2 px-4 text-center">
                <p className="text-xs font-bold text-[#E11D48] dark:text-[#FB7185]">
                  {gifsError}
                </p>
                <button
                  type="button"
                  onClick={() => void loadGiphyGifs(query.trim(), 0, false)}
                  className="inline-flex items-center gap-1.5 rounded-xl border-2 border-[#11131C] bg-[#4B55F6] px-3 py-1.5 text-xs font-extrabold text-white shadow-[2px_2px_0px_#11131C] dark:border-[#353D5E] dark:shadow-none"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  <span>Retry</span>
                </button>
              </div>
            ) : gifs.length === 0 ? (
              <div className="flex h-full flex-col items-center justify-center gap-1.5 px-4 text-center">
                <Film className="h-6 w-6 text-[#4B5270] dark:text-[#8E98C2]" />
                <p className="text-xs font-bold text-[#3B4260] dark:text-[#CBD3F2]">
                  No GIFs found for &ldquo;{query.trim()}&rdquo;
                </p>
                <button
                  type="button"
                  onClick={() => handleSelectGifChip('trending', '')}
                  className="mt-1 rounded-lg bg-[#4B55F6] px-2.5 py-1 text-[11px] font-extrabold text-white"
                >
                  Show Trending GIFs
                </button>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-2 gap-2">
                  {gifs.map((gif) => (
                    <button
                      key={gif.id}
                      type="button"
                      onClick={() => {
                        onSendGifUrl?.(gif.url);
                        onClose();
                      }}
                      title={gif.title}
                      className="group relative h-24 w-full overflow-hidden rounded-xl border-2 border-[#11131C] bg-[#151928] text-left shadow-[2px_2px_0px_#11131C] transition-transform hover:-translate-y-0.5 dark:border-[#323958] dark:shadow-[2px_2px_0px_#06070C]"
                    >
                      <GiphyPreviewThumb url={gif.previewUrl} alt={gif.title} />
                      <span className="pointer-events-none absolute inset-x-0 bottom-0 truncate bg-gradient-to-t from-black/85 via-black/45 to-transparent px-2 pt-4 pb-1 text-[10px] font-bold text-white opacity-0 transition-opacity group-hover:opacity-100">
                        {gif.title}
                      </span>
                    </button>
                  ))}
                </div>

                {gifHasMore && (
                  <div className="mt-2.5 flex justify-center pb-1">
                    <button
                      type="button"
                      disabled={gifsLoadingMore}
                      onClick={() =>
                        void loadGiphyGifs(query.trim(), gifs.length, true)
                      }
                      className="inline-flex items-center gap-1.5 rounded-xl border-2 border-[#11131C] bg-white px-3 py-1 text-xs font-extrabold text-[#11131C] hover:bg-[#D8DCFF] disabled:opacity-60 dark:border-[#353D5E] dark:bg-[#242A42] dark:text-[#F1F4FF] dark:hover:bg-[#2E3654]"
                    >
                      {gifsLoadingMore ? (
                        <>
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          <span>Loading...</span>
                        </>
                      ) : (
                        <span>Load more GIFs</span>
                      )}
                    </button>
                  </div>
                )}
              </>
            )}
          </div>

          {/* Expandable Paste Link Row + Footer Actions */}
          <div className="shrink-0 border-t-2 border-[#11131C]/15 bg-[#D8DCFF] px-2.5 py-2 dark:border-[#323958] dark:bg-[#171B2A]">
            {showPasteLink && onSendGifUrl && (
              <form
                onSubmit={handleGifUrlSubmit}
                className="mb-2 flex items-center gap-1.5"
              >
                <div className="flex min-w-0 flex-1 items-center gap-1.5 rounded-xl border-2 border-[#11131C] bg-white px-2.5 py-1 dark:border-[#353D5E] dark:bg-[#151928]">
                  <Link2 className="h-3.5 w-3.5 shrink-0 text-[#4B5270] dark:text-[#8E98C2]" />
                  <input
                    type="url"
                    value={gifUrlInput}
                    onChange={(e) => setGifUrlInput(e.target.value)}
                    placeholder="Paste GIF link (https://...gif)"
                    className="min-w-0 flex-1 bg-transparent text-xs font-semibold text-[#11131C] placeholder:text-[#64748B] focus:outline-none dark:text-[#F1F4FF] dark:placeholder:text-[#8E98C2]"
                  />
                </div>
                <button
                  type="submit"
                  disabled={!gifUrlInput.trim()}
                  className="ink-btn shrink-0 rounded-xl bg-[#4B55F6] px-2.5 py-1 text-xs font-extrabold text-white disabled:opacity-45"
                >
                  Send
                </button>
              </form>
            )}

            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                {onUploadGifFile && (
                  <button
                    type="button"
                    onClick={() => gifInputRef.current?.click()}
                    className="inline-flex items-center gap-1 rounded-lg border-[1.5px] border-[#11131C] bg-[#48E58B] px-2 py-1 text-[11px] font-extrabold text-[#11131C] hover:brightness-95"
                  >
                    <Upload className="h-3 w-3" />
                    <span>Upload .GIF</span>
                  </button>
                )}
                {onSendGifUrl && (
                  <button
                    type="button"
                    onClick={() => setShowPasteLink((v) => !v)}
                    className={`inline-flex items-center gap-1 rounded-lg border-[1.5px] px-2 py-1 text-[11px] font-extrabold transition-colors ${
                      showPasteLink
                        ? 'border-[#11131C] bg-[#4B55F6] text-white dark:border-[#8B95FF]'
                        : 'border-[#11131C]/30 bg-white text-[#11131C] hover:bg-[#ECEEFF] dark:border-[#353D5E] dark:bg-[#242A42] dark:text-[#F1F4FF] dark:hover:bg-[#2E3654]'
                    }`}
                  >
                    <Link2 className="h-3 w-3" />
                    <span>Paste URL</span>
                  </button>
                )}
              </div>

              <span className="font-mono text-[10px] font-extrabold uppercase tracking-wider text-[#3B4260] dark:text-[#8E98C2]">
                Powered by GIPHY
              </span>
            </div>
          </div>
        </div>
      ) : (
        /* Animated Reaction Stickers Tab */
        <div className="flex min-h-0 flex-1 flex-col p-2.5">
          <p className="mb-1.5 px-0.5 font-mono text-[10px] font-extrabold uppercase tracking-wider text-[#3B4260] dark:text-[#8E98C2]">
            Animated Reaction Stickers · Click to Send
          </p>

          <div className="grid min-h-0 flex-1 auto-rows-max grid-cols-2 gap-2 overflow-y-auto pr-0.5">
            {filteredStickers.map((stk) => (
              <button
                key={stk.id}
                type="button"
                onClick={() => {
                  onSelectSticker?.(stk);
                  onClose();
                }}
                className={`group flex items-center gap-2.5 rounded-xl border-2 border-[#11131C] bg-gradient-to-br ${stk.bgClass} p-2.5 text-left text-white shadow-[2px_2px_0px_#11131C] transition-transform hover:-translate-y-0.5 dark:border-[#07090E] dark:shadow-[2px_2px_0px_#06070C]`}
              >
                <StickerMotionIcon sticker={stk} size="sm" />
                <div className="min-w-0">
                  <p className="truncate font-display text-xs font-extrabold">
                    {stk.label}
                  </p>
                  <p className="truncate text-[10px] font-semibold text-white/85">
                    {stk.sublabel}
                  </p>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
