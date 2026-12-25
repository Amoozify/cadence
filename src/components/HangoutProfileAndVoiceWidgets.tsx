import React, { useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  Gamepad2,
  Mic,
  Plus,
  Sparkles,
  Star,
  Trash2,
  Tv,
  Wand2,
  X,
  Zap,
} from 'lucide-react';
import {
  MediaShelfItem,
  MediaShelfKind,
  TypingPersonalityId,
  deleteMediaShelfItem,
  getMediaShelf,
  getTypingPersonality,
  getVoiceChangerPrefs,
  incrementMediaShelfProgress,
  setTypingPersonality,
  subscribeHangoutStore,
  updateVoiceChangerPrefs,
  upsertMediaShelfItem,
} from '../lib/hangoutFeaturesStore';
import {
  VOICE_CHANGER_PRESETS,
  VoiceChangerSession,
  startVoiceChangerPreview,
} from '../lib/voiceChangerEngine';

// ============================================================================
// 1. LIVE "CURRENTLY READING / WATCHING / PLAYING" SHELF
// ============================================================================

const SHELF_META: Record<MediaShelfKind, { label: string; icon: React.FC<{ className?: string }>; bg: string; unit: string }> = {
  reading: { label: 'Reading', icon: BookOpen, bg: '#FEF08A', unit: 'pg' },
  watching: { label: 'Watching', icon: Tv, bg: '#BAE6FD', unit: 'ep' },
  playing: { label: 'Playing', icon: Gamepad2, bg: '#BBF7D0', unit: '%' },
};

export const MediaShelfCard: React.FC<{
  userUid: string;
  editable?: boolean;
  compact?: boolean;
  className?: string;
}> = ({ userUid, editable = false, compact = false, className = '' }) => {
  const [, setTick] = useState(0);
  const [adding, setAdding] = useState(false);
  const [kind, setKind] = useState<MediaShelfKind>('reading');
  const [title, setTitle] = useState('');
  const [creator, setCreator] = useState('');
  const [progress, setProgress] = useState(1);
  const [total, setTotal] = useState(12);
  const [rating, setRating] = useState(5);

  useEffect(() => subscribeHangoutStore(() => setTick((n) => n + 1)), []);

  const items = getMediaShelf(userUid);
  if (!editable && items.length === 0) return null;

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    upsertMediaShelfItem(userUid, {
      kind,
      title,
      creator,
      progress,
      total,
      unit: SHELF_META[kind].unit,
      rating,
    });
    setTitle('');
    setCreator('');
    setAdding(false);
  };

  return (
    <div
      className={`rounded-xl border-2 border-[#11131C] bg-white p-2.5 text-[#11131C] shadow-[2px_2px_0_#11131C] dark:border-[#323958] dark:bg-[#242A42] dark:text-[#F1F4FF] dark:shadow-[2px_2px_0_#06070C] ${className}`}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="font-mono text-[10px] font-black uppercase tracking-wider text-[#4B5270] dark:text-[#9CA6CF]">
          Now Reading · Watching · Playing
        </span>
        {editable && (
          <button
            type="button"
            onClick={() => setAdding((v) => !v)}
            className="inline-flex items-center gap-0.5 rounded-md border border-[#11131C] bg-[#48E58B] px-1.5 py-0.5 text-[9px] font-black text-[#11131C]"
          >
            {adding ? <X className="h-2.5 w-2.5" /> : <Plus className="h-2.5 w-2.5" />}
            <span>{adding ? 'Close' : 'Add'}</span>
          </button>
        )}
      </div>

      {adding && (
        <form onSubmit={handleSave} className="mt-2 space-y-1.5 rounded-lg border border-[#11131C]/20 bg-[#ECEEFF] p-2 dark:bg-[#16192A]">
          <div className="grid grid-cols-3 gap-1">
            {(['reading', 'watching', 'playing'] as MediaShelfKind[]).map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => {
                  setKind(k);
                  setTotal(k === 'playing' ? 100 : k === 'watching' ? 12 : 300);
                }}
                className={`rounded border border-[#11131C] py-0.5 text-[9px] font-black ${
                  kind === k ? 'bg-[#4B55F6] text-white' : 'bg-white text-[#11131C]'
                }`}
              >
                {SHELF_META[k].label}
              </button>
            ))}
          </div>
          <input
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Title (e.g. Dune, Hades II)"
            className="w-full rounded border border-[#11131C] bg-white px-2 py-1 text-[11px] font-bold text-[#11131C]"
          />
          <div className="grid grid-cols-3 gap-1">
            <input
              value={creator}
              onChange={(e) => setCreator(e.target.value)}
              placeholder="Author / Studio"
              className="col-span-1 rounded border border-[#11131C] bg-white px-1.5 py-1 text-[10px] font-semibold text-[#11131C]"
            />
            <input
              type="number"
              min={0}
              value={progress}
              onChange={(e) => setProgress(Number(e.target.value))}
              className="rounded border border-[#11131C] bg-white px-1.5 py-1 text-[10px] font-bold text-[#11131C]"
              placeholder="Now"
            />
            <input
              type="number"
              min={1}
              value={total}
              onChange={(e) => setTotal(Number(e.target.value))}
              className="rounded border border-[#11131C] bg-white px-1.5 py-1 text-[10px] font-bold text-[#11131C]"
              placeholder="Total"
            />
          </div>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-0.5">
              {[1, 2, 3, 4, 5].map((s) => (
                <button key={s} type="button" onClick={() => setRating(s)}>
                  <Star
                    className={`h-3.5 w-3.5 ${
                      s <= rating ? 'fill-[#F59E0B] text-[#F59E0B]' : 'text-[#94A3B8]'
                    }`}
                  />
                </button>
              ))}
            </div>
            <button
              type="submit"
              className="rounded border border-[#11131C] bg-[#4B55F6] px-2.5 py-0.5 text-[10px] font-black text-white"
            >
              Save
            </button>
          </div>
        </form>
      )}

      {items.length === 0 ? (
        <p className="mt-1.5 text-[10px] font-semibold text-[#64748B] dark:text-[#9CA6CF]">
          Share what book, show, or game you&apos;re into right now.
        </p>
      ) : (
        <div className={`mt-1.5 space-y-1.5 ${compact ? 'max-h-36 overflow-y-auto pr-0.5' : ''}`}>
          {items.map((item: MediaShelfItem) => {
            const meta = SHELF_META[item.kind];
            const Icon = meta.icon;
            const pct = Math.min(100, Math.round((item.progress / Math.max(1, item.total)) * 100));
            return (
              <div
                key={item.id}
                className="rounded-lg border-[1.5px] border-[#11131C] bg-[#F5F6FF] p-2 text-[#11131C] dark:border-[#353D5E] dark:bg-[#171B2A] dark:text-white"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-1.5">
                    <span
                      className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-[#11131C]"
                      style={{ backgroundColor: meta.bg }}
                    >
                      <Icon className="h-3.5 w-3.5 text-[#11131C]" />
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-[11px] font-extrabold leading-tight">
                        {item.title}
                      </p>
                      <div className="flex items-center gap-1">
                        {item.creator && (
                          <span className="truncate text-[9px] font-semibold text-[#64748B]">
                            {item.creator}
                          </span>
                        )}
                        <span className="inline-flex items-center text-[9px] font-black text-[#D97706]">
                          <Star className="mr-0.5 h-2.5 w-2.5 fill-[#F59E0B] text-[#F59E0B]" />
                          {item.rating}
                        </span>
                      </div>
                    </div>
                  </div>
                  {editable && (
                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        onClick={() =>
                          incrementMediaShelfProgress(userUid, item.id, item.kind === 'playing' ? 5 : 1)
                        }
                        className="rounded border border-[#11131C] bg-[#48E58B] px-1 py-0.2 font-mono text-[9px] font-black text-[#11131C]"
                      >
                        +{item.kind === 'playing' ? 5 : 1}
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteMediaShelfItem(userUid, item.id)}
                        aria-label="Remove item"
                        className="rounded p-0.5 text-[#E11D48] hover:bg-[#FFE4E8]"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  )}
                </div>
                <div className="mt-1.5 flex items-center gap-2">
                  <div className="h-2 flex-1 overflow-hidden rounded-full border border-[#11131C] bg-white dark:bg-[#242A42]">
                    <div
                      className="h-full transition-all duration-300"
                      style={{ width: `${pct}%`, backgroundColor: meta.bg }}
                    />
                  </div>
                  <span className="font-mono text-[9px] font-extrabold tabular-nums">
                    {item.progress}/{item.total} {item.unit}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

// ============================================================================
// 2. ANIMATED TYPING PERSONALITIES
// ============================================================================

const TYPING_STYLES: Array<{ id: TypingPersonalityId; label: string; emoji: string }> = [
  { id: 'bouncing', label: 'Bouncing Dots', emoji: '●' },
  { id: 'typewriter', label: 'Typewriter Clack', emoji: '⌨️' },
  { id: 'lightning', label: 'Lightning Sparks', emoji: '⚡' },
  { id: 'ghost', label: 'Ghost Float', emoji: '👻' },
];

export const TypingPersonalityBadge: React.FC<{ personality: TypingPersonalityId }> = ({
  personality,
}) => {
  if (personality === 'typewriter') {
    return (
      <span
        aria-hidden="true"
        className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[#11131C]/25 bg-[#FEF08A] px-2 py-0.5 font-mono text-[9px] font-black text-[#11131C]"
      >
        <span>clack</span>
        <span className="vosk-typewriter-cursor inline-block h-2.5 w-1 bg-[#11131C]" />
      </span>
    );
  }
  if (personality === 'lightning') {
    return (
      <span
        aria-hidden="true"
        className="inline-flex shrink-0 items-center gap-0.5 rounded-full border border-[#11131C]/25 bg-[#11131C] px-2 py-0.5 text-[#FDE047]"
      >
        <Zap className="vosk-lightning-spark h-3 w-3 fill-current" />
        <Zap className="vosk-lightning-spark h-2.5 w-2.5 fill-current" style={{ animationDelay: '0.18s' }} />
      </span>
    );
  }
  if (personality === 'ghost') {
    return (
      <span
        aria-hidden="true"
        className="vosk-ghost-float inline-flex shrink-0 items-center rounded-full border border-[#11131C]/25 bg-[#E0E7FF] px-1.5 py-0.5 text-[11px] leading-none"
      >
        👻
      </span>
    );
  }
  return (
    <span
      aria-hidden="true"
      className="inline-flex shrink-0 items-center gap-[3px] rounded-full border border-[#11131C]/20 bg-white/85 px-1.5 py-1 dark:border-[#353D5E] dark:bg-[#151928]"
    >
      <span className="vosk-typing-dot-1 h-1.5 w-1.5 rounded-full bg-[#4B55F6] dark:bg-[#48E58B]" />
      <span className="vosk-typing-dot-2 h-1.5 w-1.5 rounded-full bg-[#4B55F6] dark:bg-[#48E58B]" />
      <span className="vosk-typing-dot-3 h-1.5 w-1.5 rounded-full bg-[#4B55F6] dark:bg-[#48E58B]" />
    </span>
  );
};

export const TypingPersonalityPicker: React.FC = () => {
  const [, setTick] = useState(0);
  const [open, setOpen] = useState(false);

  useEffect(() => subscribeHangoutStore(() => setTick((n) => n + 1)), []);
  const current = getTypingPersonality();

  return (
    <div className="relative ml-auto shrink-0">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        title="Pick your typing animation personality"
        className="inline-flex items-center gap-1 rounded-full border border-[#11131C]/15 bg-white/75 px-2 py-0.5 text-[10px] font-bold text-[#4B5270] hover:border-[#4B55F6] hover:text-[#11131C] dark:border-[#353D5E] dark:bg-[#1D2235] dark:text-[#9CA6CF]"
      >
        <Sparkles className="h-2.5 w-2.5 text-[#4B55F6] dark:text-[#48E58B]" />
        <span className="hidden sm:inline">Typing FX</span>
      </button>
      {open && (
        <div className="absolute bottom-full right-0 z-40 mb-1.5 w-48 rounded-xl border-2 border-[#11131C] bg-white p-1.5 shadow-[3px_3px_0_#11131C] dark:border-[#353D5E] dark:bg-[#1B1F33]">
          <p className="px-2 py-1 font-mono text-[9px] font-black uppercase text-[#64748B]">
            Typing Personality
          </p>
          {TYPING_STYLES.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => {
                setTypingPersonality(s.id);
                setOpen(false);
              }}
              className={`flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-left text-[11px] font-extrabold ${
                current === s.id
                  ? 'bg-[#48E58B] text-[#11131C]'
                  : 'text-[#11131C] hover:bg-[#ECEEFF] dark:text-white dark:hover:bg-[#242A42]'
              }`}
            >
              <span>
                {s.emoji} {s.label}
              </span>
              {current === s.id && <span className="text-[9px]">ON</span>}
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

// ============================================================================
// 3. LIVE REACTION BURSTS ON VIDEO
// ============================================================================

export interface VideoReactionBurst {
  id: string;
  label: string;
  isWord: boolean;
  leftPct: number;
  bg?: string;
}

export const VIDEO_REACTION_PRESETS: Array<{ label: string; isWord: boolean; bg?: string }> = [
  { label: '❤️', isWord: false },
  { label: '🔥', isWord: false },
  { label: '⭐', isWord: false },
  { label: 'BOOM!', isWord: true, bg: '#F43F5E' },
  { label: 'GG!', isWord: true, bg: '#48E58B' },
  { label: 'W!', isWord: true, bg: '#FDE047' },
  { label: 'SHEESH!', isWord: true, bg: '#4B55F6' },
];

export const VideoReactionBurstsLayer: React.FC<{ bursts: VideoReactionBurst[] }> = ({
  bursts,
}) => {
  if (bursts.length === 0) return null;
  return (
    <div className="pointer-events-none absolute inset-0 z-30 overflow-hidden">
      {bursts.map((b) => (
        <span
          key={b.id}
          style={{ left: `${b.leftPct}%`, bottom: '18px', backgroundColor: b.isWord ? b.bg : undefined }}
          className={
            b.isWord
              ? 'vosk-comic-pop absolute -translate-x-1/2 rounded-xl border-[3px] border-[#11131C] px-2.5 py-1 font-display text-sm font-black tracking-wide text-white shadow-[3px_3px_0_#11131C]'
              : 'vosk-reaction-rise absolute -translate-x-1/2 text-3xl drop-shadow-[0_3px_4px_rgba(0,0,0,0.55)]'
          }
        >
          {b.label}
        </span>
      ))}
    </div>
  );
};

export const VideoReactionBar: React.FC<{
  onBurst: (preset: { label: string; isWord: boolean; bg?: string }) => void;
}> = ({ onBurst }) => (
  <div className="flex flex-wrap items-center justify-center gap-1.5 rounded-2xl border-2 border-[#11131C] bg-white/95 px-2.5 py-1.5 shadow-[2px_2px_0_#11131C] dark:border-[#353D5E] dark:bg-[#191E31]/95">
    <span className="mr-0.5 hidden font-mono text-[9px] font-black uppercase text-[#64748B] sm:inline">
      React:
    </span>
    {VIDEO_REACTION_PRESETS.map((p) => (
      <button
        key={p.label}
        type="button"
        onClick={() => onBurst(p)}
        style={p.isWord ? { backgroundColor: p.bg } : undefined}
        className={`cursor-pointer rounded-xl border-[1.5px] border-[#11131C] px-2 py-1 text-xs font-black shadow-[1.5px_1.5px_0_#11131C] transition hover:-translate-y-0.5 active:translate-y-0 ${
          p.isWord
            ? 'font-display text-[10px] tracking-wider text-white'
            : 'bg-[#ECEEFF] dark:bg-[#242A42]'
        }`}
      >
        {p.label}
      </button>
    ))}
  </div>
);

// ============================================================================
// 4. FUN VOICE CHANGER FILTERS MODAL
// ============================================================================

export const VoiceChangerModal: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const [, setTick] = useState(0);
  const [testing, setTesting] = useState(false);
  const [level, setLevel] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const sessionRef = useRef<VoiceChangerSession | null>(null);
  const rafRef = useRef<number | null>(null);

  useEffect(() => subscribeHangoutStore(() => setTick((n) => n + 1)), []);

  const prefs = getVoiceChangerPrefs();

  useEffect(() => {
    sessionRef.current?.setEffect(prefs.preset, prefs.intensity);
  }, [prefs.preset, prefs.intensity]);

  useEffect(() => {
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      sessionRef.current?.stop();
      sessionRef.current = null;
    };
  }, []);

  const togglePreview = async () => {
    if (testing) {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      sessionRef.current?.stop();
      sessionRef.current = null;
      setTesting(false);
      setLevel(0);
      return;
    }
    setError(null);
    try {
      const session = await startVoiceChangerPreview(prefs.preset, prefs.intensity);
      sessionRef.current = session;
      setTesting(true);
      const tickMeter = () => {
        if (!sessionRef.current) return;
        setLevel(sessionRef.current.getLevel());
        rafRef.current = requestAnimationFrame(tickMeter);
      };
      tickMeter();
    } catch {
      setError('Allow microphone access to preview voice changer effects.');
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Fun Voice Changer Filters"
      onClick={onClose}
      className="fixed inset-0 z-[135] flex items-center justify-center bg-[#0B0D14]/75 p-4 backdrop-blur-xs"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="ink-card flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-3xl bg-white dark:bg-[#171B2B]"
      >
        <div className="flex items-center justify-between border-b-2 border-[#11131C]/10 px-5 py-3.5 dark:border-white/10">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl border-2 border-[#11131C] bg-[#FF6B9E] text-[#11131C]">
              <Wand2 className="h-4 w-4" />
            </span>
            <div>
              <h3 className="font-display text-base font-extrabold text-[#11131C] dark:text-white">
                Voice Changer Studio
              </h3>
              <p className="text-[11px] font-semibold text-[#64748B]">
                Real-time Web Audio FX for goofy calls
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close voice changer"
            className="flex h-8 w-8 items-center justify-center rounded-xl border-2 border-[#11131C] bg-[#ECEEFF] text-[#11131C]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 overflow-y-auto p-5">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {VOICE_CHANGER_PRESETS.map((p) => {
              const selected = prefs.preset === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => updateVoiceChangerPrefs({ preset: p.id, enabled: p.id !== 'normal' })}
                  className={`flex flex-col items-start rounded-2xl border-2 border-[#11131C] p-3 text-left transition shadow-[2px_2px_0_#11131C] ${
                    selected
                      ? 'bg-[#48E58B] text-[#11131C] ring-2 ring-[#4B55F6]'
                      : 'bg-[#F5F6FF] text-[#11131C] hover:bg-white dark:border-[#353D5E] dark:bg-[#242A42] dark:text-white'
                  }`}
                >
                  <span className="text-2xl">{p.emoji}</span>
                  <span className="mt-1 font-display text-xs font-extrabold">{p.label}</span>
                  <span className="mt-0.5 text-[10px] font-semibold opacity-75">{p.tagline}</span>
                </button>
              );
            })}
          </div>

          <div className="rounded-2xl border-2 border-[#11131C] bg-[#ECEEFF] p-3 dark:border-[#353D5E] dark:bg-[#1E2338]">
            <div className="mb-1 flex items-center justify-between text-xs font-extrabold text-[#11131C] dark:text-white">
              <span>Effect Intensity</span>
              <span className="font-mono">{prefs.intensity}%</span>
            </div>
            <input
              type="range"
              min={10}
              max={100}
              value={prefs.intensity}
              onChange={(e) => updateVoiceChangerPrefs({ intensity: Number(e.target.value) })}
              className="w-full accent-[#4B55F6]"
            />
          </div>

          <div className="flex flex-col gap-2 rounded-2xl border-2 border-[#11131C] bg-[#11131C] p-3.5 text-white">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Mic className={`h-4 w-4 ${testing ? 'text-[#48E58B]' : 'text-[#94A3B8]'}`} />
                <span className="text-xs font-extrabold">
                  {testing ? 'Live FX Loopback Active' : 'Test Effect on Your Mic'}
                </span>
              </div>
              <button
                type="button"
                onClick={() => void togglePreview()}
                className={`rounded-xl border-2 border-white px-3 py-1.5 text-xs font-extrabold ${
                  testing ? 'bg-[#F43F5E] text-white' : 'bg-[#48E58B] text-[#11131C]'
                }`}
              >
                {testing ? 'Stop Preview' : 'Hear Myself'}
              </button>
            </div>
            <div className="h-2.5 overflow-hidden rounded-full bg-white/15">
              <div
                className="h-full bg-[#48E58B] transition-all duration-75"
                style={{ width: `${level}%` }}
              />
            </div>
            {error && <p className="text-[11px] font-bold text-[#FDA4AF]">{error}</p>}
          </div>
        </div>
      </div>
    </div>
  );
};
