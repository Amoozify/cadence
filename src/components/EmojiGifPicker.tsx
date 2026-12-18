import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Clock,
  Film,
  Link2,
  Loader2,
  RefreshCw,
  Search,
  Smile,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import {
  ALL_EMOJIS,
  ANIMATED_REACTION_STICKERS,
  DISCORD_EMOJI_CATEGORIES,
  EmojiEntry,
  ReactionSticker,
} from '../utils/discordEmojiPack';
import { isProxiedGifCdnUrl, toProxiedMediaUrl } from '../utils/chatPayloads';
import { TwemojiIcon } from './Twemoji';

const RECENT_STORAGE_KEY = 'cadence_recent_emojis';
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

interface EmojiGifPickerProps {
  initialTab?: 'emoji' | 'gif' | 'sticker';
  reactionMode?: boolean;
  onSelectEmoji: (emoji: string) => void;
  onSelectSticker?: (sticker: ReactionSticker) => void;
  onSendGifUrl?: (gifUrl: string) => void;
  onUploadGifFile?: (file: File) => void;
  onClose: () => void;
}

export const EmojiGifPicker: React.FC<EmojiGifPickerProps> = ({
  initialTab = 'emoji',
  reactionMode = false,
  onSelectEmoji,
  onSelectSticker,
  onSendGifUrl,
  onUploadGifFile,
  onClose,
}) => {
  const [tab, setTab] = useState<'emoji' | 'gif' | 'sticker'>(
    reactionMode ? 'emoji' : initialTab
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

  const rootRef = useRef<HTMLDivElement | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const gifScrollRef = useRef<HTMLDivElement | null>(null);
  const sectionRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const gifInputRef = useRef<HTMLInputElement | null>(null);
  const gifFetchControllerRef = useRef<AbortController | null>(null);

  useEffect(() => {
    setTab(reactionMode ? 'emoji' : initialTab);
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
    return () => {
      gifFetchControllerRef.current?.abort();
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
      className="flex h-[435px] w-[350px] max-w-[calc(100vw-24px)] flex-col overflow-hidden rounded-2xl border-2 border-[#11131C] bg-[#ECEEFF] shadow-[5px_5px_0px_#11131C] dark:border-[#323958] dark:bg-[#1E2336] dark:shadow-[5px_5px_0px_#06070C] sm:w-[410px]"
    >
      {/* Top Tabs + Search Header */}
      <div className="shrink-0 border-b-2 border-[#11131C] bg-[#D8DCFF] px-3 pt-2.5 pb-2 dark:border-[#323958] dark:bg-[#171B2A]">
        <div className="mb-2 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1 rounded-xl border-2 border-[#11131C] bg-[#ECEEFF] p-0.5 dark:border-[#353D5E] dark:bg-[#242A42]">
            <button
              type="button"
              onClick={() => setTab('emoji')}
              className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-extrabold transition-colors ${
                tab === 'emoji'
                  ? 'bg-[#4B55F6] text-white'
                  : 'text-[#11131C] hover:bg-[#DCE0FF] dark:text-[#CBD3F2] dark:hover:bg-[#2C3352]'
              }`}
            >
              <Smile className="h-3.5 w-3.5" />
              <span>Emoji</span>
            </button>
            {!reactionMode && (
              <>
                <button
                  type="button"
                  onClick={() => setTab('gif')}
                  className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-extrabold transition-colors ${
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
                  className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-extrabold transition-colors ${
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
            className="flex h-7 w-7 items-center justify-center rounded-lg border-[1.5px] border-[#11131C] bg-white text-[#11131C] hover:bg-[#FFE4E8] dark:border-[#353D5E] dark:bg-[#242A42] dark:text-[#F1F4FF] dark:hover:bg-[#3A1924]"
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
                    <p className="py-8 text-center text-xs font-semibold text-[#4B5270] dark:text-[#8E98C2]">
                      No matching emojis found.
                    </p>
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
                        const found = ALL_EMOJIS.find((e) => e.emoji === emoji);
                        return (
                          <button
                            key={`recent-${emoji}`}
                            type="button"
                            onMouseEnter={() =>
                              setHoveredEmoji(
                                found ?? { emoji, name: 'emoji', keywords: '' }
                              )
                            }
                            onClick={() => handlePickRecent(emoji)}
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
            <div className="flex h-10 shrink-0 items-center gap-2 border-t-2 border-[#11131C]/15 bg-[#D8DCFF] px-3 dark:border-[#323958] dark:bg-[#171B2A]">
              <TwemojiIcon
                emoji={hoveredEmoji?.emoji ?? '😀'}
                className="h-6 w-6"
              />
              <span className="truncate font-mono text-xs font-extrabold text-[#11131C] dark:text-[#F1F4FF]">
                :{hoveredEmoji?.name ?? 'grinning'}:
              </span>
            </div>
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
