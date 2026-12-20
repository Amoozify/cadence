import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BellOff,
  BellRing,
  Dices,
  Lock,
  Search,
  Square,
  Star,
  Volume2,
  X,
} from 'lucide-react';
import {
  SOUNDBOARD_CATALOG,
  SOUNDBOARD_CATEGORIES,
  SoundboardCategory,
  SoundboardPad,
  pickRandomSoundboardPad,
} from '../utils/soundboardCatalog';
import { soundboardEngine } from '../utils/soundboardEngine';

const FAVS_STORAGE_KEY = 'cadence_soundboard_favorites_v1';

function loadFavoritePadIds(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(FAVS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((x): x is string => typeof x === 'string')
      : [];
  } catch {
    return [];
  }
}

export interface SoundboardPopoverProps {
  onPlayPad: (pad: SoundboardPad) => void;
  onStopAll: () => void;
  volume: number;
  onChangeVolume: (vol: number) => void;
  soundboardMutedAll: boolean;
  onToggleMuteAll: () => void;
  restrictedReason?: string | null;
  onClose: () => void;
}

type FilterTab = 'All' | 'Favorites' | SoundboardCategory;

export const SoundboardPopover: React.FC<SoundboardPopoverProps> = ({
  onPlayPad,
  onStopAll,
  volume,
  onChangeVolume,
  soundboardMutedAll,
  onToggleMuteAll,
  restrictedReason = null,
  onClose,
}) => {
  const [search, setSearch] = useState('');
  const [activeTab, setActiveTab] = useState<FilterTab>('All');
  const [favoriteIds, setFavoriteIds] = useState<string[]>(() =>
    loadFavoritePadIds()
  );
  const [visibleCount, setVisibleCount] = useState(72);
  const [lastTriggeredId, setLastTriggeredId] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    soundboardEngine.unlock();
    const mp3Urls = SOUNDBOARD_CATALOG.map((p) => p.mp3Url).filter(
      (u): u is string => Boolean(u)
    );
    if (mp3Urls.length > 0) {
      soundboardEngine.preloadMp3Urls(mp3Urls);
    }
  }, []);

  const favoriteSet = useMemo(() => new Set(favoriteIds), [favoriteIds]);

  const toggleFavorite = (padId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setFavoriteIds((prev) => {
      const next = prev.includes(padId)
        ? prev.filter((id) => id !== padId)
        : [padId, ...prev];
      try {
        window.localStorage.setItem(FAVS_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };

  useEffect(() => {
    setVisibleCount(72);
    if (scrollRef.current) {
      scrollRef.current.scrollTop = 0;
    }
  }, [activeTab, search]);

  const filteredPads = useMemo(() => {
    const q = search.trim().toLowerCase();
    return SOUNDBOARD_CATALOG.filter((pad) => {
      if (activeTab === 'Favorites' && !favoriteSet.has(pad.id)) {
        return false;
      }
      if (
        activeTab !== 'All' &&
        activeTab !== 'Favorites' &&
        pad.category !== activeTab
      ) {
        return false;
      }
      if (!q) return true;
      return (
        pad.name.toLowerCase().includes(q) ||
        pad.category.toLowerCase().includes(q) ||
        (pad.keywords && pad.keywords.toLowerCase().includes(q))
      );
    });
  }, [activeTab, favoriteSet, search]);

  const visiblePads = useMemo(
    () => filteredPads.slice(0, visibleCount),
    [filteredPads, visibleCount]
  );

  const handleTrigger = (pad: SoundboardPad) => {
    setLastTriggeredId(pad.id);
    onPlayPad(pad);
    window.setTimeout(() => {
      setLastTriggeredId((cur) => (cur === pad.id ? null : cur));
    }, 550);
  };

  const handleScroll = (e: React.UIEvent<HTMLDivElement>) => {
    const el = e.currentTarget;
    if (
      el.scrollTop + el.clientHeight >= el.scrollHeight - 140 &&
      visibleCount < filteredPads.length
    ) {
      setVisibleCount((v) => Math.min(filteredPads.length, v + 96));
    }
  };

  return (
    <div
      role="dialog"
      aria-label="Voice Soundboard"
      className="ink-card absolute bottom-[calc(100%+12px)] left-1/2 z-50 flex max-h-[430px] w-[min(95vw,560px)] -translate-x-1/2 flex-col overflow-hidden rounded-2xl border-2 border-[#11131C] bg-[#ECEEFF] text-[#11131C] shadow-[6px_6px_0px_#11131C] dark:border-[#353D5E] dark:bg-[#191E30] dark:text-[#F1F4FF] dark:shadow-[6px_6px_0px_#06070C]"
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-[#11131C] bg-white/80 px-3 py-2.5 dark:border-[#323958] dark:bg-[#21273D]">
        <div className="flex items-center gap-2">
          <span className="font-display text-sm font-black">Soundboard</span>
          <span className="rounded-lg border border-[#11131C] bg-[#4B55F6] px-1.5 py-0.5 font-mono text-[10px] font-extrabold text-white dark:border-[#07090E]">
            {SOUNDBOARD_CATALOG.length.toLocaleString()}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {/* Incoming Volume */}
          <div className="flex items-center gap-1.5 rounded-lg border border-[#11131C]/20 bg-[#ECEEFF] px-2 py-1 dark:border-[#353D5E] dark:bg-[#171B2B]">
            <Volume2 className="h-3.5 w-3.5 text-[#4B55F6] dark:text-[#8B95FF]" />
            <input
              type="range"
              min={0}
              max={100}
              step={5}
              value={volume}
              onChange={(e) => onChangeVolume(Number(e.target.value))}
              aria-label="Soundboard volume"
              className="h-1.5 w-16 cursor-pointer accent-[#4B55F6]"
            />
          </div>

          {/* Global Mute Incoming Soundboard */}
          <button
            type="button"
            onClick={onToggleMuteAll}
            aria-pressed={soundboardMutedAll}
            title={
              soundboardMutedAll
                ? 'Unmute incoming soundboard audio'
                : 'Mute all incoming soundboard audio'
            }
            className={`flex items-center gap-1 rounded-lg border-[1.5px] px-2 py-1 text-[11px] font-extrabold transition-colors ${
              soundboardMutedAll
                ? 'border-[#11131C] bg-[#F43F5E] text-white dark:border-[#07090E]'
                : 'border-[#11131C]/25 bg-white text-[#11131C] hover:bg-[#DFE4FF] dark:border-[#353D5E] dark:bg-[#242A42] dark:text-[#F1F4FF]'
            }`}
          >
            {soundboardMutedAll ? (
              <BellOff className="h-3.5 w-3.5" />
            ) : (
              <BellRing className="h-3.5 w-3.5" />
            )}
            <span>{soundboardMutedAll ? 'Muted' : 'Mute'}</span>
          </button>

          {/* Random Sound */}
          <button
            type="button"
            disabled={Boolean(restrictedReason)}
            onClick={() => handleTrigger(pickRandomSoundboardPad())}
            title="Play random soundboard pad"
            className={`flex items-center gap-1 rounded-lg border-[1.5px] border-[#11131C] px-2 py-1 text-[11px] font-extrabold transition-colors dark:border-[#353D5E] ${
              restrictedReason
                ? 'cursor-not-allowed bg-[#D0D5EA] text-[#64748B] opacity-70 dark:bg-[#1E2336]'
                : 'bg-[#48E58B] text-[#11131C] hover:bg-[#34D87B]'
            }`}
          >
            <Dices className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Random</span>
          </button>

          {/* Stop Currently Playing */}
          <button
            type="button"
            onClick={onStopAll}
            title="Stop playing sound"
            aria-label="Stop soundboard playback"
            className="flex h-7 w-7 items-center justify-center rounded-lg border-[1.5px] border-[#11131C]/25 bg-white text-[#11131C] hover:bg-[#FFE4E8] hover:text-[#E11D48] dark:border-[#353D5E] dark:bg-[#242A42] dark:text-[#F1F4FF]"
          >
            <Square className="h-3 w-3 fill-current" />
          </button>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close soundboard"
            className="flex h-7 w-7 items-center justify-center rounded-lg text-[#4B5270] hover:bg-[#D8DCFF] hover:text-[#11131C] dark:text-[#9CA6C9] dark:hover:bg-[#313958] dark:hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Moderation / Restriction Notice */}
      {restrictedReason && (
        <div className="flex items-center gap-2 border-b-2 border-[#11131C]/15 bg-[#FFE4E8] px-3 py-1.5 text-[11px] font-bold text-[#9F1239] dark:border-[#6B2137] dark:bg-[#3A1924] dark:text-[#FDA4AF]">
          <Lock className="h-3.5 w-3.5 shrink-0" />
          <span>{restrictedReason}</span>
        </div>
      )}

      {/* Search & Category Tabs */}
      <div className="space-y-2 border-b border-[#11131C]/15 px-3 py-2 dark:border-white/10">
        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#4B5270] dark:text-[#8E98C2]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search 1,050+ sounds (Honk, Booo, KFC, Airhorn, Cat, 808...)"
            aria-label="Search soundboard"
            className="h-8 w-full rounded-xl border-2 border-[#11131C]/30 bg-white pl-8 pr-7 text-xs font-semibold text-[#11131C] placeholder:text-[#64748B] focus:border-[#4B55F6] focus:outline-none dark:border-[#353D5E] dark:bg-[#131724] dark:text-[#F1F4FF]"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              aria-label="Clear soundboard search"
              className="absolute right-2 top-1/2 -translate-y-1/2 text-[#4B5270] hover:text-[#11131C] dark:text-[#8E98C2]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-1 overflow-x-auto pb-0.5">
          {(
            ['All', 'Favorites', ...SOUNDBOARD_CATEGORIES] as FilterTab[]
          ).map((tab) => {
            const active = activeTab === tab;
            return (
              <button
                key={tab}
                type="button"
                onClick={() => setActiveTab(tab)}
                className={`shrink-0 rounded-lg border px-2 py-1 text-[11px] font-extrabold transition-colors ${
                  active
                    ? 'border-[#11131C] bg-[#4B55F6] text-white dark:border-[#8B95FF]'
                    : 'border-[#11131C]/15 bg-white/80 text-[#2A304A] hover:bg-white dark:border-[#323958] dark:bg-[#242A42] dark:text-[#CBD3F2]'
                }`}
              >
                {tab === 'Favorites' ? `★ Favs (${favoriteIds.length})` : tab}
              </button>
            );
          })}
        </div>
      </div>

      {/* Sound Pads Grid */}
      <div
        ref={scrollRef}
        onScroll={handleScroll}
        className="min-h-0 flex-1 overflow-y-auto p-2.5"
      >
        {filteredPads.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-10 text-center">
            <p className="font-display text-sm font-extrabold">
              {activeTab === 'Favorites'
                ? 'No favorite sound pads yet'
                : 'No sound pads match your search'}
            </p>
            <p className="mt-1 text-xs font-medium text-[#4B5270] dark:text-[#8E98C2]">
              {activeTab === 'Favorites'
                ? 'Click the star on any pad to pin it here.'
                : 'Try searching Honk, Booo, KFC, Laser, or switch to All.'}
            </p>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
              {visiblePads.map((pad) => {
                const isFav = favoriteSet.has(pad.id);
                const isPlaying = lastTriggeredId === pad.id;
                return (
                  <div
                    key={pad.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => {
                      if (!restrictedReason) handleTrigger(pad);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        if (!restrictedReason) handleTrigger(pad);
                      }
                    }}
                    aria-disabled={Boolean(restrictedReason)}
                    className={`group relative flex items-center gap-2 rounded-xl border-2 px-2.5 py-2 text-left transition-all select-none ${
                      restrictedReason
                        ? 'cursor-not-allowed border-[#11131C]/20 bg-white/40 opacity-60 dark:border-[#323958] dark:bg-[#1E2336]'
                        : isPlaying
                        ? 'scale-[0.98] cursor-pointer border-[#11131C] bg-[#48E58B] text-[#11131C] shadow-[1px_1px_0px_#11131C] dark:border-[#07090E]'
                        : 'cursor-pointer border-[#11131C]/25 bg-white hover:-translate-y-0.5 hover:border-[#11131C] hover:shadow-[2px_2px_0px_#11131C] dark:border-[#323958] dark:bg-[#242A42] dark:hover:border-[#8B95FF]'
                    }`}
                  >
                    <span
                      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-[#11131C]/20 text-sm"
                      style={{ backgroundColor: `${pad.accentColor}22` }}
                    >
                      {pad.emoji}
                    </span>
                    <div className="min-w-0 flex-1 pr-3">
                      <p className="truncate text-[11px] font-extrabold leading-tight">
                        {pad.name}
                      </p>
                      <p className="truncate font-mono text-[9px] font-bold opacity-70">
                        {pad.mp3Url
                          ? 'MP3 CLIP'
                          : pad.mp3Remix
                          ? 'MEME REMIX'
                          : pad.category.split(' ')[0]}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => toggleFavorite(pad.id, e)}
                      aria-label={isFav ? `Unpin ${pad.name}` : `Pin ${pad.name}`}
                      className={`absolute right-1.5 top-1.5 rounded p-0.5 transition-opacity ${
                        isFav
                          ? 'text-[#F59E0B] opacity-100'
                          : 'text-[#64748B] opacity-0 group-hover:opacity-100 hover:text-[#F59E0B]'
                      }`}
                    >
                      <Star
                        className={`h-3 w-3 ${isFav ? 'fill-current' : ''}`}
                      />
                    </button>
                  </div>
                );
              })}
            </div>

            {visibleCount < filteredPads.length && (
              <div className="mt-3 flex justify-center">
                <button
                  type="button"
                  onClick={() =>
                    setVisibleCount((v) =>
                      Math.min(filteredPads.length, v + 120)
                    )
                  }
                  className="rounded-xl border-2 border-[#11131C] bg-white px-3 py-1.5 text-xs font-extrabold text-[#11131C] shadow-[2px_2px_0px_#11131C] hover:bg-[#48E58B] dark:border-[#353D5E] dark:bg-[#242A42] dark:text-[#F1F4FF]"
                >
                  Load more ({filteredPads.length - visibleCount} remaining)
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};
