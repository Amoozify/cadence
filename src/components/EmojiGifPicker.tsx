import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Clock, Film, Link2, Search, Smile, Upload, X } from 'lucide-react';
import {
  ALL_EMOJIS,
  ANIMATED_REACTION_STICKERS,
  DISCORD_EMOJI_CATEGORIES,
  EmojiEntry,
  ReactionSticker,
} from '../utils/discordEmojiPack';

const RECENT_STORAGE_KEY = 'cadence_recent_emojis';
const DEFAULT_RECENTS = ['😂', '🔥', '❤️', '👍', '💀', '😭', '🙌', '🥳'];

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
    <span
      className={`inline-block select-none ${animClass} ${
        size === 'sm' ? 'text-2xl' : 'text-3xl'
      }`}
    >
      {sticker.emoji}
    </span>
  );
};

interface EmojiGifPickerProps {
  initialTab?: 'emoji' | 'gif';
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
  const [tab, setTab] = useState<'emoji' | 'gif'>(
    reactionMode ? 'emoji' : initialTab
  );
  const [query, setQuery] = useState('');
  const [gifUrlInput, setGifUrlInput] = useState('');
  const [activeCategoryId, setActiveCategoryId] = useState<string>('recent');
  const [hoveredEmoji, setHoveredEmoji] = useState<EmojiEntry | null>(
    DISCORD_EMOJI_CATEGORIES[0].emojis[7]
  );
  const [recentEmojis, setRecentEmojis] = useState<string[]>(loadRecentEmojis);

  const rootRef = useRef<HTMLDivElement | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const sectionRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const gifInputRef = useRef<HTMLInputElement | null>(null);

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

  return (
    <div
      ref={rootRef}
      role="dialog"
      aria-label="Emoji and GIF picker"
      className="flex h-[410px] w-[340px] max-w-[calc(100vw-24px)] flex-col overflow-hidden rounded-2xl border-2 border-[#11131C] bg-[#ECEEFF] shadow-[5px_5px_0px_#11131C] dark:border-[#323958] dark:bg-[#1E2336] dark:shadow-[5px_5px_0px_#06070C] sm:w-[390px]"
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
                <span>GIFs &amp; Stickers</span>
              </button>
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
            onChange={(e) => setQuery(e.target.value)}
            placeholder={
              tab === 'emoji'
                ? 'Search emojis (e.g. fire, heart, laugh, iran)...'
                : 'Search animated stickers...'
            }
            className="min-w-0 flex-1 bg-transparent text-xs font-semibold text-[#11131C] placeholder:text-[#64748B] focus:outline-none dark:text-[#F1F4FF] dark:placeholder:text-[#8E98C2]"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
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
                className={`flex h-7 w-7 items-center justify-center rounded-lg text-sm transition-colors ${
                  activeCategoryId === cat.id && !query
                    ? 'bg-[#4B55F6] ring-2 ring-[#11131C] dark:ring-[#8B95FF]'
                    : 'hover:bg-[#ECEEFF] dark:hover:bg-[#242A42]'
                }`}
              >
                {cat.icon}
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
                    <div className="grid grid-cols-8 gap-0.5">
                      {filteredEmojis.map((item) => (
                        <button
                          key={`${item.name}-${item.emoji}`}
                          type="button"
                          onMouseEnter={() => setHoveredEmoji(item)}
                          onClick={() => handlePickEmoji(item)}
                          className="flex h-8 w-8 items-center justify-center rounded-lg text-xl transition-transform hover:scale-110 hover:bg-[#D8DCFF] dark:hover:bg-[#2C3352]"
                          title={`:${item.name}:`}
                        >
                          {item.emoji}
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
                    <div className="grid grid-cols-8 gap-0.5">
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
                            className="flex h-8 w-8 items-center justify-center rounded-lg text-xl transition-transform hover:scale-110 hover:bg-[#D8DCFF] dark:hover:bg-[#2C3352]"
                          >
                            {emoji}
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
                      <div className="grid grid-cols-8 gap-0.5">
                        {cat.emojis.map((item) => (
                          <button
                            key={`${cat.id}-${item.name}-${item.emoji}`}
                            type="button"
                            onMouseEnter={() => setHoveredEmoji(item)}
                            onClick={() => handlePickEmoji(item)}
                            className="flex h-8 w-8 items-center justify-center rounded-lg text-xl transition-transform hover:scale-110 hover:bg-[#D8DCFF] dark:hover:bg-[#2C3352]"
                            title={`:${item.name}:`}
                          >
                            {item.emoji}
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
              <span className="text-xl leading-none">
                {hoveredEmoji?.emoji ?? '😀'}
              </span>
              <span className="truncate font-mono text-xs font-extrabold text-[#11131C] dark:text-[#F1F4FF]">
                :{hoveredEmoji?.name ?? 'grinning'}:
              </span>
            </div>
          </div>
        </div>
      ) : (
        /* GIFs & Animated Reaction Stickers Tab */
        <div className="flex min-h-0 flex-1 flex-col p-2.5">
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

          <div className="mb-2 flex flex-col gap-1.5">
            {onUploadGifFile && (
              <button
                type="button"
                onClick={() => gifInputRef.current?.click()}
                className="ink-btn flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#48E58B] py-1.5 text-xs font-extrabold text-[#11131C]"
              >
                <Upload className="h-3.5 w-3.5" />
                <span>Upload .GIF from Device</span>
              </button>
            )}

            {onSendGifUrl && (
              <form onSubmit={handleGifUrlSubmit} className="flex items-center gap-1.5">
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
          </div>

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
