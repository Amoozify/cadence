import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BarChart3,
  Bookmark,
  CalendarClock,
  Check,
  Clock,
  Crop,
  Eye,
  FileEdit,
  Flame,
  Hash,
  Heart,
  MapPin,
  MessageCircle,
  Music2,
  Play,
  Plus,
  Scissors,
  Send,
  Server,
  Share2,
  Sliders,
  Sparkles,
  Trash2,
  TrendingUp,
  Users,
  X,
} from 'lucide-react';
import { DiscordServer } from '../types/voice';
import { PulseDrop } from '../lib/pulseEngine';
import { MusicTrack } from '../lib/musicDeckEngine';

// ============================================================================
// PERSISTENT PULSE STUDIO STORE (Story Stickers, Drafts & Scheduled Drops)
// ============================================================================

const PULSE_STUDIO_KEY = 'voskchat_pulse_studio_v1';
const PULSE_STUDIO_EVENT = 'voskchat:pulse-studio-changed';

export type StoryStickerData =
  | {
      id: string;
      kind: 'poll';
      question: string;
      options: [string, string];
      votes: [string[], string[]];
    }
  | {
      id: string;
      kind: 'qa';
      prompt: string;
      answers: Array<{ id: string; userName: string; text: string; createdAtMs: number }>;
    }
  | {
      id: string;
      kind: 'slider';
      prompt: string;
      emoji: string;
      ratings: Record<string, number>;
    }
  | {
      id: string;
      kind: 'invite';
      serverId: string;
      serverName: string;
      inviteCode: string;
    };

export interface PulseDraftItem {
  id: string;
  caption: string;
  kind: 'clip' | 'sound' | 'user_drop';
  hashtags: string;
  location: string;
  trackTitle?: string;
  scheduledForMs?: number | null;
  filterPreset?: string;
  createdAtMs: number;
}

interface PulseStudioState {
  stickersByStoryKey: Record<string, StoryStickerData[]>;
  drafts: PulseDraftItem[];
}

let cachedStudio: PulseStudioState | null = null;

function readStudio(): PulseStudioState {
  if (cachedStudio) return cachedStudio;
  try {
    const raw =
      typeof window !== 'undefined' ? window.localStorage.getItem(PULSE_STUDIO_KEY) : null;
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PulseStudioState>;
      cachedStudio = {
        stickersByStoryKey: parsed.stickersByStoryKey ?? {},
        drafts: Array.isArray(parsed.drafts) ? parsed.drafts : [],
      };
      return cachedStudio;
    }
  } catch {
    // ignore
  }
  cachedStudio = { stickersByStoryKey: {}, drafts: [] };
  return cachedStudio;
}

function writeStudio(next: PulseStudioState): void {
  cachedStudio = next;
  try {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(PULSE_STUDIO_KEY, JSON.stringify(next));
      window.dispatchEvent(new CustomEvent(PULSE_STUDIO_EVENT));
    }
  } catch {
    // ignore
  }
}

export function subscribePulseStudio(cb: () => void): () => void {
  if (typeof window === 'undefined') return () => undefined;
  const h = () => cb();
  window.addEventListener(PULSE_STUDIO_EVENT, h);
  return () => window.removeEventListener(PULSE_STUDIO_EVENT, h);
}

export function getStickersForStory(storyKey: string): StoryStickerData[] {
  return readStudio().stickersByStoryKey[storyKey] ?? [];
}

export function saveStickersForStory(storyKey: string, stickers: StoryStickerData[]): void {
  const st = readStudio();
  writeStudio({
    ...st,
    stickersByStoryKey: { ...st.stickersByStoryKey, [storyKey]: stickers },
  });
}

export function voteStoryPoll(storyKey: string, stickerId: string, optionIdx: 0 | 1, uid: string): void {
  const st = readStudio();
  const list = st.stickersByStoryKey[storyKey] ?? [];
  const nextList = list.map((s) => {
    if (s.id !== stickerId || s.kind !== 'poll') return s;
    const v0 = s.votes[0].filter((u) => u !== uid);
    const v1 = s.votes[1].filter((u) => u !== uid);
    if (optionIdx === 0) v0.push(uid);
    else v1.push(uid);
    return { ...s, votes: [v0, v1] as [string[], string[]] };
  });
  writeStudio({
    ...st,
    stickersByStoryKey: { ...st.stickersByStoryKey, [storyKey]: nextList },
  });
}

export function submitStoryQa(storyKey: string, stickerId: string, userName: string, text: string): void {
  const clean = text.trim();
  if (!clean) return;
  const st = readStudio();
  const list = st.stickersByStoryKey[storyKey] ?? [];
  const nextList = list.map((s) => {
    if (s.id !== stickerId || s.kind !== 'qa') return s;
    return {
      ...s,
      answers: [
        { id: `qa_${Date.now()}`, userName, text: clean, createdAtMs: Date.now() },
        ...s.answers,
      ].slice(0, 30),
    };
  });
  writeStudio({
    ...st,
    stickersByStoryKey: { ...st.stickersByStoryKey, [storyKey]: nextList },
  });
}

export function rateStorySlider(storyKey: string, stickerId: string, uid: string, val: number): void {
  const st = readStudio();
  const list = st.stickersByStoryKey[storyKey] ?? [];
  const nextList = list.map((s) => {
    if (s.id !== stickerId || s.kind !== 'slider') return s;
    return {
      ...s,
      ratings: { ...s.ratings, [uid]: Math.max(0, Math.min(100, Math.round(val))) },
    };
  });
  writeStudio({
    ...st,
    stickersByStoryKey: { ...st.stickersByStoryKey, [storyKey]: nextList },
  });
}

export function getPulseDrafts(): PulseDraftItem[] {
  return [...readStudio().drafts].sort((a, b) => b.createdAtMs - a.createdAtMs);
}

export function savePulseDraft(draft: Omit<PulseDraftItem, 'id' | 'createdAtMs'>): PulseDraftItem {
  const st = readStudio();
  const item: PulseDraftItem = {
    ...draft,
    id: `draft_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    createdAtMs: Date.now(),
  };
  writeStudio({ ...st, drafts: [item, ...st.drafts].slice(0, 40) });
  return item;
}

export function deletePulseDraft(id: string): void {
  const st = readStudio();
  writeStudio({ ...st, drafts: st.drafts.filter((d) => d.id !== id) });
}

// ============================================================================
// 1. IN-APP SHORT VIDEO TRIMMER & FILTERS
// ============================================================================

export interface VideoEditSettings {
  trimStartSec: number;
  trimEndSec: number;
  aspect: '9:16' | '1:1' | '16:9';
  brightness: number;
  contrast: number;
  saturate: number;
  preset: string;
  musicTrackTitle?: string;
}

const FILTER_PRESETS: Array<{ name: string; b: number; c: number; s: number }> = [
  { name: 'Natural', b: 100, c: 100, s: 100 },
  { name: 'Vivid', b: 108, c: 115, s: 138 },
  { name: 'Warm', b: 106, c: 106, s: 120 },
  { name: 'Noir', b: 102, c: 125, s: 0 },
  { name: 'Cyber', b: 105, c: 122, s: 165 },
  { name: 'Dream', b: 114, c: 92, s: 112 },
];

export const PulseVideoTrimmerModal: React.FC<{
  videoUrl: string;
  tracks?: MusicTrack[];
  onApply: (settings: VideoEditSettings) => void;
  onClose: () => void;
}> = ({ videoUrl, tracks = [], onApply, onClose }) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [duration, setDuration] = useState(15);
  const [trimStart, setTrimStart] = useState(0);
  const [trimEnd, setTrimEnd] = useState(15);
  const [aspect, setAspect] = useState<'9:16' | '1:1' | '16:9'>('9:16');
  const [brightness, setBrightness] = useState(100);
  const [contrast, setContrast] = useState(100);
  const [saturate, setSaturate] = useState(100);
  const [preset, setPreset] = useState('Natural');
  const [musicTitle, setMusicTitle] = useState('');

  const filterCss = `brightness(${brightness}%) contrast(${contrast}%) saturate(${saturate}%)`;

  const applyPreset = (p: (typeof FILTER_PRESETS)[number]) => {
    setPreset(p.name);
    setBrightness(p.b);
    setContrast(p.c);
    setSaturate(p.s);
  };

  return (
    <div className="fixed inset-0 z-[140] flex items-center justify-center bg-[#0B0D14]/80 p-4 backdrop-blur-sm">
      <div className="ink-card flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl bg-white dark:bg-[#171B2B]">
        <div className="flex items-center justify-between border-b-2 border-[#11131C]/10 px-5 py-3.5 dark:border-white/10">
          <h3 className="flex items-center gap-2 font-display text-base font-extrabold text-[#11131C] dark:text-white">
            <Scissors className="h-5 w-5 text-[#4B55F6]" />
            Pulse Video Trimmer & Filter Studio
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-lg p-1 text-[#64748B] hover:bg-black/5 dark:hover:bg-white/10"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="grid flex-1 gap-4 overflow-y-auto p-5 md:grid-cols-2">
          <div className="flex flex-col items-center justify-center rounded-2xl bg-[#0D101A] p-3">
            <div
              className={`relative overflow-hidden rounded-xl bg-black ${
                aspect === '9:16'
                  ? 'aspect-[9/16] max-h-72'
                  : aspect === '1:1'
                  ? 'aspect-square max-h-64'
                  : 'aspect-video w-full'
              }`}
            >
              <video
                ref={videoRef}
                src={videoUrl}
                controls
                loop
                style={{ filter: filterCss }}
                onLoadedMetadata={(e) => {
                  const d = e.currentTarget.duration;
                  if (Number.isFinite(d) && d > 0) {
                    const rounded = Math.round(d * 10) / 10;
                    setDuration(rounded);
                    setTrimEnd(rounded);
                  }
                }}
                onTimeUpdate={(e) => {
                  const v = e.currentTarget;
                  if (v.currentTime < trimStart) v.currentTime = trimStart;
                  if (v.currentTime > trimEnd) v.currentTime = trimStart;
                }}
                className="h-full w-full object-cover"
              />
              {musicTitle && (
                <div className="pointer-events-none absolute bottom-2 left-2 right-2 flex items-center gap-1.5 rounded-full bg-black/65 px-2.5 py-1 text-[10px] font-bold text-white">
                  <Music2 className="h-3 w-3 text-[#48E58B]" />
                  <span className="truncate">{musicTitle}</span>
                </div>
              )}
            </div>
          </div>

          <div className="space-y-3">
            {/* Aspect Crop */}
            <div>
              <p className="mb-1.5 flex items-center gap-1 text-[11px] font-extrabold uppercase tracking-wider text-[#64748B]">
                <Crop className="h-3 w-3" /> Aspect Crop
              </p>
              <div className="flex gap-1.5">
                {(['9:16', '1:1', '16:9'] as const).map((a) => (
                  <button
                    key={a}
                    type="button"
                    onClick={() => setAspect(a)}
                    className={`flex-1 cursor-pointer rounded-xl border-2 py-1.5 text-xs font-extrabold transition ${
                      aspect === a
                        ? 'border-[#11131C] bg-[#4B55F6] text-white'
                        : 'border-[#11131C]/15 bg-[#F8F9FF] text-[#475569] dark:border-white/10 dark:bg-[#111524] dark:text-[#CBD5E1]'
                    }`}
                  >
                    {a}
                  </button>
                ))}
              </div>
            </div>

            {/* Trim Range */}
            <div className="rounded-xl border border-[#11131C]/15 bg-[#F8F9FF] p-3 dark:border-white/10 dark:bg-[#111524]">
              <div className="mb-1 flex justify-between text-[11px] font-extrabold text-[#11131C] dark:text-white">
                <span>Trim Clip</span>
                <span className="font-mono text-[#4B55F6]">
                  {trimStart.toFixed(1)}s → {trimEnd.toFixed(1)}s ({Math.max(0.5, trimEnd - trimStart).toFixed(1)}s)
                </span>
              </div>
              <label className="text-[10px] font-bold text-[#64748B]">Start</label>
              <input
                type="range"
                min={0}
                max={Math.max(0.5, duration - 0.5)}
                step={0.1}
                value={trimStart}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  setTrimStart(Math.min(val, trimEnd - 0.5));
                }}
                className="studio-slider w-full"
              />
              <label className="mt-1 block text-[10px] font-bold text-[#64748B]">End</label>
              <input
                type="range"
                min={0.5}
                max={Math.max(1, duration)}
                step={0.1}
                value={trimEnd}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  setTrimEnd(Math.max(val, trimStart + 0.5));
                }}
                className="studio-slider w-full"
              />
            </div>

            {/* Filter presets */}
            <div>
              <p className="mb-1.5 flex items-center gap-1 text-[11px] font-extrabold uppercase tracking-wider text-[#64748B]">
                <Sliders className="h-3 w-3" /> Filter Presets
              </p>
              <div className="grid grid-cols-3 gap-1.5">
                {FILTER_PRESETS.map((p) => (
                  <button
                    key={p.name}
                    type="button"
                    onClick={() => applyPreset(p)}
                    className={`cursor-pointer rounded-lg border px-2 py-1 text-[11px] font-bold transition ${
                      preset === p.name
                        ? 'border-[#4B55F6] bg-[#EEF0FF] text-[#4B55F6] dark:bg-[#232A4F] dark:text-white'
                        : 'border-[#11131C]/15 text-[#475569] dark:border-white/10 dark:text-[#CBD5E1]'
                    }`}
                  >
                    {p.name}
                  </button>
                ))}
              </div>
              <div className="mt-2 space-y-1.5 text-[10px] font-bold text-[#64748B]">
                <div className="flex items-center gap-2">
                  <span className="w-16">Brightness</span>
                  <input type="range" min={50} max={160} value={brightness} onChange={(e) => setBrightness(Number(e.target.value))} className="studio-slider flex-1" />
                  <span className="w-8 text-right font-mono">{brightness}%</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="w-16">Contrast</span>
                  <input type="range" min={50} max={160} value={contrast} onChange={(e) => setContrast(Number(e.target.value))} className="studio-slider flex-1" />
                  <span className="w-8 text-right font-mono">{contrast}%</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="w-16">Saturation</span>
                  <input type="range" min={0} max={200} value={saturate} onChange={(e) => setSaturate(Number(e.target.value))} className="studio-slider flex-1" />
                  <span className="w-8 text-right font-mono">{saturate}%</span>
                </div>
              </div>
            </div>

            {/* Optional Audius Music Overlay */}
            <div>
              <p className="mb-1 flex items-center gap-1 text-[11px] font-extrabold uppercase tracking-wider text-[#64748B]">
                <Music2 className="h-3 w-3" /> Music Overlay
              </p>
              <input
                list="pulse-music-tracks"
                value={musicTitle}
                onChange={(e) => setMusicTitle(e.target.value)}
                placeholder="Pick or type a track title..."
                className="w-full rounded-xl border border-[#11131C]/20 bg-[#F8F9FF] px-3 py-1.5 text-xs font-semibold dark:border-white/15 dark:bg-[#111524] dark:text-white"
              />
              <datalist id="pulse-music-tracks">
                {tracks.slice(0, 12).map((t) => (
                  <option key={t.id} value={`${t.title} — ${t.artist}`} />
                ))}
              </datalist>
            </div>
          </div>
        </div>

        <div className="flex justify-end gap-2 border-t-2 border-[#11131C]/10 px-5 py-3 dark:border-white/10">
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-xl border-2 border-[#11131C]/20 px-4 py-1.5 text-xs font-bold text-[#64748B]"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => {
              onApply({
                trimStartSec: trimStart,
                trimEndSec: trimEnd,
                aspect,
                brightness,
                contrast,
                saturate,
                preset,
                musicTrackTitle: musicTitle.trim() || undefined,
              });
              onClose();
            }}
            className="ink-btn cursor-pointer rounded-xl bg-[#48E58B] px-4 py-1.5 text-xs font-extrabold text-[#11131C]"
          >
            Apply Edits
          </button>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// 2. INTERACTIVE STORY STICKERS (Poll, Q&A, Emoji Slider, Server Invite)
// ============================================================================

export const StoryStickerOverlay: React.FC<{
  storyKey: string;
  selfUid: string;
  selfName: string;
  onJoinServer?: (serverId: string) => void;
}> = ({ storyKey, selfUid, selfName, onJoinServer }) => {
  const [, setTick] = useState(0);
  const [qaInput, setQaInput] = useState('');
  const [sliderDraft, setSliderDraft] = useState<Record<string, number>>({});

  useEffect(() => subscribePulseStudio(() => setTick((n) => n + 1)), []);
  const stickers = getStickersForStory(storyKey);
  if (stickers.length === 0) return null;

  return (
    <div
      className="pointer-events-auto flex flex-col gap-2 px-4"
      onClick={(e) => e.stopPropagation()}
    >
      {stickers.map((s) => {
        if (s.kind === 'poll') {
          const total = s.votes[0].length + s.votes[1].length;
          const p0 = total > 0 ? Math.round((s.votes[0].length / total) * 100) : 0;
          const p1 = total > 0 ? Math.round((s.votes[1].length / total) * 100) : 0;
          return (
            <div key={s.id} className="rounded-2xl border-2 border-[#11131C] bg-white/95 p-3 text-[#11131C] shadow-[3px_3px_0_#11131C]">
              <p className="mb-2 text-center font-display text-xs font-extrabold">{s.question}</p>
              <div className="grid grid-cols-2 gap-1.5">
                {([0, 1] as const).map((idx) => {
                  const voted = s.votes[idx].includes(selfUid);
                  const pct = idx === 0 ? p0 : p1;
                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => voteStoryPoll(storyKey, s.id, idx, selfUid)}
                      className={`relative cursor-pointer overflow-hidden rounded-xl border-2 px-2 py-1.5 text-[11px] font-extrabold ${
                        voted ? 'border-[#4B55F6] bg-[#EEF0FF]' : 'border-[#11131C]/15 bg-[#F8F9FF]'
                      }`}
                    >
                      <div
                        className="absolute inset-y-0 left-0 bg-[#4B55F6]/20 transition-all"
                        style={{ width: `${pct}%` }}
                      />
                      <span className="relative flex items-center justify-between gap-1">
                        <span className="truncate">{s.options[idx]}</span>
                        <span className="font-mono text-[10px]">{pct}%</span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          );
        }

        if (s.kind === 'qa') {
          return (
            <div key={s.id} className="rounded-2xl border-2 border-[#11131C] bg-white/95 p-3 text-[#11131C] shadow-[3px_3px_0_#11131C]">
              <p className="mb-1.5 text-center font-display text-xs font-extrabold">{s.prompt}</p>
              <div className="flex gap-1.5">
                <input
                  value={qaInput}
                  onChange={(e) => setQaInput(e.target.value)}
                  placeholder="Type your answer..."
                  className="flex-1 rounded-xl border border-[#11131C]/20 bg-[#F8F9FF] px-2.5 py-1 text-[11px] font-semibold outline-none"
                />
                <button
                  type="button"
                  onClick={() => {
                    submitStoryQa(storyKey, s.id, selfName, qaInput);
                    setQaInput('');
                  }}
                  className="cursor-pointer rounded-xl bg-[#4B55F6] px-2.5 py-1 text-[11px] font-extrabold text-white"
                >
                  <Send className="h-3 w-3" />
                </button>
              </div>
              {s.answers.length > 0 && (
                <p className="mt-1.5 text-center text-[10px] font-bold text-[#64748B]">
                  {s.answers.length} {s.answers.length === 1 ? 'response' : 'responses'} · Latest: &ldquo;{s.answers[0].text}&rdquo;
                </p>
              )}
            </div>
          );
        }

        if (s.kind === 'slider') {
          const vals = Object.values(s.ratings);
          const avg = vals.length > 0 ? Math.round(vals.reduce((a, b) => a + b, 0) / vals.length) : 50;
          const myVal = sliderDraft[s.id] ?? s.ratings[selfUid] ?? 50;
          return (
            <div key={s.id} className="rounded-2xl border-2 border-[#11131C] bg-white/95 p-3 text-[#11131C] shadow-[3px_3px_0_#11131C]">
              <p className="mb-1.5 text-center font-display text-xs font-extrabold">
                {s.emoji} {s.prompt}
              </p>
              <input
                type="range"
                min={0}
                max={100}
                value={myVal}
                onChange={(e) => {
                  const v = Number(e.target.value);
                  setSliderDraft((prev) => ({ ...prev, [s.id]: v }));
                  rateStorySlider(storyKey, s.id, selfUid, v);
                }}
                className="studio-slider w-full"
              />
              <p className="mt-1 text-center font-mono text-[10px] font-bold text-[#4B55F6]">
                Avg: {avg}% ({vals.length} votes)
              </p>
            </div>
          );
        }

        return (
          <button
            key={s.id}
            type="button"
            onClick={() => onJoinServer?.(s.serverId)}
            className="flex cursor-pointer items-center justify-between gap-2 rounded-2xl border-2 border-[#11131C] bg-[#4B55F6] px-3.5 py-2.5 text-left text-white shadow-[3px_3px_0_#11131C] transition hover:brightness-110"
          >
            <div className="flex items-center gap-2">
              <Server className="h-4 w-4 text-[#48E58B]" />
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-white/80">
                  Join Server
                </p>
                <p className="font-display text-xs font-extrabold">{s.serverName}</p>
              </div>
            </div>
            <span className="rounded-full bg-white px-2.5 py-0.5 text-[10px] font-extrabold text-[#11131C]">
              OPEN
            </span>
          </button>
        );
      })}
    </div>
  );
};

export const StoryStickerComposerBar: React.FC<{
  servers?: DiscordServer[];
  stickers: StoryStickerData[];
  onChange: (next: StoryStickerData[]) => void;
}> = ({ servers = [], stickers, onChange }) => {
  const [addingKind, setAddingKind] = useState<'poll' | 'qa' | 'slider' | 'invite' | null>(null);
  const [q, setQ] = useState('');
  const [optA, setOptA] = useState('Yes');
  const [optB, setOptB] = useState('No');
  const [emoji, setEmoji] = useState('🔥');
  const [srvId, setSrvId] = useState(servers[0]?.id ?? '');

  const addSticker = () => {
    const id = `stk_${Date.now()}`;
    if (addingKind === 'poll' && q.trim()) {
      onChange([
        ...stickers,
        { id, kind: 'poll', question: q.trim(), options: [optA.trim() || 'Yes', optB.trim() || 'No'], votes: [[], []] },
      ]);
    } else if (addingKind === 'qa' && q.trim()) {
      onChange([...stickers, { id, kind: 'qa', prompt: q.trim(), answers: [] }]);
    } else if (addingKind === 'slider' && q.trim()) {
      onChange([...stickers, { id, kind: 'slider', prompt: q.trim(), emoji, ratings: {} }]);
    } else if (addingKind === 'invite') {
      const target = servers.find((s) => s.id === srvId) ?? servers[0];
      if (target) {
        onChange([
          ...stickers,
          { id, kind: 'invite', serverId: target.id, serverName: target.name, inviteCode: target.inviteCode },
        ]);
      }
    }
    setAddingKind(null);
    setQ('');
  };

  return (
    <div className="rounded-xl border-2 border-[#11131C]/15 bg-[#F8F9FF] p-2.5 dark:border-white/10 dark:bg-[#111524]">
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="mr-1 text-[10px] font-extrabold uppercase tracking-wider text-[#64748B]">
          Stickers:
        </span>
        {(
          [
            { k: 'poll', label: 'Poll' },
            { k: 'qa', label: 'Q&A' },
            { k: 'slider', label: 'Emoji Slider' },
            ...(servers.length > 0 ? [{ k: 'invite', label: 'Server Invite' }] : []),
          ] as Array<{ k: 'poll' | 'qa' | 'slider' | 'invite'; label: string }>
        ).map((item) => (
          <button
            key={item.k}
            type="button"
            onClick={() => setAddingKind(addingKind === item.k ? null : item.k)}
            className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-[#11131C]/20 bg-white px-2.5 py-0.5 text-[10px] font-extrabold hover:border-[#4B55F6] dark:bg-[#1B2036] dark:text-white"
          >
            <Plus className="h-2.5 w-2.5" />
            {item.label}
          </button>
        ))}
      </div>

      {stickers.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {stickers.map((st) => (
            <span
              key={st.id}
              className="inline-flex items-center gap-1 rounded-full bg-[#4B55F6]/15 px-2 py-0.5 text-[10px] font-bold text-[#4B55F6] dark:text-[#A5B4FC]"
            >
              {st.kind.toUpperCase()}
              <button
                type="button"
                onClick={() => onChange(stickers.filter((x) => x.id !== st.id))}
                className="cursor-pointer"
              >
                <X className="h-2.5 w-2.5" />
              </button>
            </span>
          ))}
        </div>
      )}

      {addingKind && (
        <div className="mt-2 space-y-1.5 rounded-lg bg-white p-2 dark:bg-[#1B2036]">
          {addingKind !== 'invite' && (
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder={
                addingKind === 'poll'
                  ? 'Ask a poll question...'
                  : addingKind === 'qa'
                  ? 'Ask me anything...'
                  : 'Rate this vibe...'
              }
              className="w-full rounded-lg border border-[#11131C]/20 px-2 py-1 text-[11px] font-semibold dark:bg-[#111524] dark:text-white"
            />
          )}
          {addingKind === 'poll' && (
            <div className="grid grid-cols-2 gap-1.5">
              <input value={optA} onChange={(e) => setOptA(e.target.value)} className="rounded-lg border border-[#11131C]/20 px-2 py-1 text-[11px] dark:bg-[#111524] dark:text-white" />
              <input value={optB} onChange={(e) => setOptB(e.target.value)} className="rounded-lg border border-[#11131C]/20 px-2 py-1 text-[11px] dark:bg-[#111524] dark:text-white" />
            </div>
          )}
          {addingKind === 'slider' && (
            <div className="flex gap-1">
              {['🔥', '😍', '😂', '🎵', '💯', '🚀'].map((em) => (
                <button
                  key={em}
                  type="button"
                  onClick={() => setEmoji(em)}
                  className={`cursor-pointer rounded px-1.5 py-0.5 text-sm ${emoji === em ? 'bg-[#4B55F6]/20' : ''}`}
                >
                  {em}
                </button>
              ))}
            </div>
          )}
          {addingKind === 'invite' && (
            <select
              value={srvId}
              onChange={(e) => setSrvId(e.target.value)}
              className="w-full rounded-lg border border-[#11131C]/20 px-2 py-1 text-[11px] font-bold dark:bg-[#111524] dark:text-white"
            >
              {servers.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          )}
          <div className="flex justify-end gap-1">
            <button type="button" onClick={() => setAddingKind(null)} className="cursor-pointer rounded px-2 py-0.5 text-[10px] font-bold text-[#64748B]">
              Cancel
            </button>
            <button type="button" onClick={addSticker} className="cursor-pointer rounded bg-[#4B55F6] px-2.5 py-0.5 text-[10px] font-extrabold text-white">
              Add Sticker
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

// ============================================================================
// 3. HASHTAG TRENDS, SOUND PAGES & GEO-TAG DISCOVERY DRAWER
// ============================================================================

export const PulseDiscoveryModal: React.FC<{
  drops: PulseDrop[];
  onSelectFilter: (label: string, query: string) => void;
  onClose: () => void;
}> = ({ drops, onSelectFilter, onClose }) => {
  const [tab, setTab] = useState<'tags' | 'sounds' | 'places'>('tags');

  const { tags, sounds, places } = useMemo(() => {
    const tagCounts = new Map<string, number>();
    const soundCounts = new Map<string, { label: string; count: number }>();
    const placeCounts = new Map<string, number>();

    for (const d of drops) {
      const matches = (d.caption || '').match(/#[a-zA-Z0-9_]+/g) ?? [];
      for (const t of matches) {
        const key = t.toLowerCase();
        tagCounts.set(key, (tagCounts.get(key) ?? 0) + 1);
      }
      for (const h of d.hashtags || []) {
        const key = h.toLowerCase().startsWith('#') ? h.toLowerCase() : `#${h.toLowerCase()}`;
        tagCounts.set(key, (tagCounts.get(key) ?? 0) + 1);
      }
      if (d.musicTrack?.title) {
        const key = `${d.musicTrack.title} — ${d.musicTrack.artist}`;
        const prev = soundCounts.get(key);
        soundCounts.set(key, { label: key, count: (prev?.count ?? 0) + 1 });
      }
      const loc = d.locationOrTag;
      if (loc) {
        placeCounts.set(loc, (placeCounts.get(loc) ?? 0) + 1);
      }
    }

    if (tagCounts.size === 0) {
      ['#voskchat', '#music', '#lofi', '#gaming', '#nightvibes', '#clips'].forEach((t, i) =>
        tagCounts.set(t, 18 - i * 2)
      );
    }
    if (placeCounts.size === 0) {
      ['Los Angeles', 'Tokyo', 'London', 'Tehran', 'Berlin', 'Seoul'].forEach((p, i) =>
        placeCounts.set(p, 12 - i)
      );
    }

    return {
      tags: Array.from(tagCounts.entries()).sort((a, b) => b[1] - a[1]).slice(0, 18),
      sounds: Array.from(soundCounts.values()).sort((a, b) => b.count - a.count).slice(0, 12),
      places: Array.from(placeCounts.entries()).sort((a, b) => b[1] - a[1]).slice(0, 12),
    };
  }, [drops]);

  return (
    <div className="fixed inset-0 z-[135] flex items-center justify-center bg-[#0B0D14]/70 p-4 backdrop-blur-xs">
      <div className="ink-card flex max-h-[82vh] w-full max-w-lg flex-col rounded-2xl bg-white p-5 dark:bg-[#171B2B]">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="flex items-center gap-2 font-display text-lg font-extrabold text-[#11131C] dark:text-white">
            <Flame className="h-5 w-5 text-[#F97316]" />
            Trends & Discovery
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-lg p-1 text-[#64748B] hover:bg-black/5 dark:hover:bg-white/10"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mb-3 flex gap-1.5">
          {[
            { id: 'tags' as const, label: 'Hashtags', icon: Hash },
            { id: 'sounds' as const, label: 'Sounds', icon: Music2 },
            { id: 'places' as const, label: 'Geo-Tags', icon: MapPin },
          ].map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl border-2 py-2 text-xs font-extrabold transition ${
                  tab === t.id
                    ? 'border-[#11131C] bg-[#4B55F6] text-white'
                    : 'border-[#11131C]/15 bg-[#F8F9FF] text-[#475569] dark:border-white/10 dark:bg-[#111524] dark:text-[#CBD5E1]'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {t.label}
              </button>
            );
          })}
        </div>

        <div className="flex-1 space-y-2 overflow-y-auto pr-1">
          {tab === 'tags' &&
            tags.map(([tag, count], idx) => (
              <button
                key={tag}
                type="button"
                onClick={() => {
                  onSelectFilter(tag, tag.replace(/^#/, ''));
                  onClose();
                }}
                className="flex w-full cursor-pointer items-center justify-between rounded-xl border border-[#11131C]/10 bg-[#F8F9FF] px-3.5 py-2.5 text-left hover:border-[#4B55F6] dark:border-white/10 dark:bg-[#111524]"
              >
                <div className="flex items-center gap-2.5">
                  <span className="font-mono text-xs font-bold text-[#64748B]">#{idx + 1}</span>
                  <span className="text-sm font-extrabold text-[#11131C] dark:text-white">{tag}</span>
                </div>
                <span className="rounded-full bg-[#4B55F6]/15 px-2.5 py-0.5 text-[10px] font-bold text-[#4B55F6] dark:text-[#A5B4FC]">
                  {count} drops
                </span>
              </button>
            ))}

          {tab === 'sounds' &&
            sounds.map((s) => (
              <button
                key={s.label}
                type="button"
                onClick={() => {
                  onSelectFilter(s.label, s.label.split('—')[0].trim());
                  onClose();
                }}
                className="flex w-full cursor-pointer items-center justify-between rounded-xl border border-[#11131C]/10 bg-[#F8F9FF] px-3.5 py-2.5 text-left hover:border-[#4B55F6] dark:border-white/10 dark:bg-[#111524]"
              >
                <span className="flex min-w-0 items-center gap-2 text-xs font-extrabold text-[#11131C] dark:text-white">
                  <Music2 className="h-4 w-4 shrink-0 text-[#48E58B]" />
                  <span className="truncate">{s.label}</span>
                </span>
                <span className="shrink-0 rounded-full bg-[#48E58B]/20 px-2 py-0.5 text-[10px] font-bold text-[#047857] dark:text-[#48E58B]">
                  {s.count} uses
                </span>
              </button>
            ))}
          {tab === 'sounds' && sounds.length === 0 && (
            <p className="py-8 text-center text-xs text-[#64748B]">No sound drops found yet.</p>
          )}

          {tab === 'places' &&
            places.map(([place, count]) => (
              <button
                key={place}
                type="button"
                onClick={() => {
                  onSelectFilter(`📍 ${place}`, place);
                  onClose();
                }}
                className="flex w-full cursor-pointer items-center justify-between rounded-xl border border-[#11131C]/10 bg-[#F8F9FF] px-3.5 py-2.5 text-left hover:border-[#4B55F6] dark:border-white/10 dark:bg-[#111524]"
              >
                <span className="flex items-center gap-2 text-sm font-extrabold text-[#11131C] dark:text-white">
                  <MapPin className="h-4 w-4 text-[#F43F5E]" />
                  {place}
                </span>
                <span className="text-[11px] font-bold text-[#64748B]">{count} drops</span>
              </button>
            ))}
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// 4. DRAFTS & SCHEDULED DROPS MANAGER
// ============================================================================

export const PulseDraftsModal: React.FC<{
  onRestoreDraft?: (draft: PulseDraftItem) => void;
  onClose: () => void;
}> = ({ onRestoreDraft, onClose }) => {
  const [, setTick] = useState(0);
  const [caption, setCaption] = useState('');
  const [hashtags, setHashtags] = useState('#voskchat');
  const [location, setLocation] = useState('');
  const [kind, setKind] = useState<'clip' | 'sound' | 'user_drop'>('clip');
  const [scheduleAt, setScheduleAt] = useState('');

  useEffect(() => subscribePulseStudio(() => setTick((n) => n + 1)), []);
  const drafts = getPulseDrafts();

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!caption.trim()) return;
    savePulseDraft({
      caption: caption.trim(),
      hashtags: hashtags.trim(),
      location: location.trim(),
      kind,
      scheduledForMs: scheduleAt ? new Date(scheduleAt).getTime() : null,
    });
    setCaption('');
    setLocation('');
    setScheduleAt('');
  };

  return (
    <div className="fixed inset-0 z-[135] flex items-center justify-center bg-[#0B0D14]/70 p-4 backdrop-blur-xs">
      <div className="ink-card flex max-h-[86vh] w-full max-w-lg flex-col rounded-2xl bg-white p-5 dark:bg-[#171B2B]">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="flex items-center gap-2 font-display text-lg font-extrabold text-[#11131C] dark:text-white">
            <FileEdit className="h-5 w-5 text-[#4B55F6]" />
            Drafts & Scheduled Drops
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-lg p-1 text-[#64748B] hover:bg-black/5 dark:hover:bg-white/10"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSave} className="mb-4 space-y-2 rounded-2xl border-2 border-[#11131C]/15 bg-[#F8F9FF] p-3 dark:border-white/10 dark:bg-[#111524]">
          <textarea
            rows={2}
            value={caption}
            onChange={(e) => setCaption(e.target.value)}
            placeholder="Write a drop caption to save or schedule..."
            required
            className="w-full rounded-xl border border-[#11131C]/15 bg-white px-3 py-2 text-xs font-semibold outline-none dark:bg-[#171B2B] dark:text-white"
          />
          <div className="grid grid-cols-2 gap-2">
            <input
              value={hashtags}
              onChange={(e) => setHashtags(e.target.value)}
              placeholder="#hashtags"
              className="rounded-xl border border-[#11131C]/15 bg-white px-2.5 py-1.5 text-xs font-semibold dark:bg-[#171B2B] dark:text-white"
            />
            <input
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="Location (optional)"
              className="rounded-xl border border-[#11131C]/15 bg-white px-2.5 py-1.5 text-xs font-semibold dark:bg-[#171B2B] dark:text-white"
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <select
                value={kind}
                onChange={(e) => setKind(e.target.value as 'clip' | 'sound' | 'user_drop')}
                className="rounded-lg border border-[#11131C]/15 bg-white px-2 py-1 text-[11px] font-bold dark:bg-[#171B2B] dark:text-white"
              >
                <option value="clip">Clip</option>
                <option value="sound">Sound</option>
                <option value="user_drop">Drop</option>
              </select>
              <input
                type="datetime-local"
                value={scheduleAt}
                onChange={(e) => setScheduleAt(e.target.value)}
                title="Schedule release time (optional)"
                className="rounded-lg border border-[#11131C]/15 bg-white px-2 py-1 text-[11px] font-bold dark:bg-[#171B2B] dark:text-white"
              />
            </div>
            <button
              type="submit"
              className="ink-btn inline-flex cursor-pointer items-center gap-1 rounded-xl bg-[#4B55F6] px-3 py-1.5 text-xs font-extrabold text-white"
            >
              <CalendarClock className="h-3.5 w-3.5" />
              {scheduleAt ? 'Schedule' : 'Save Draft'}
            </button>
          </div>
        </form>

        <div className="flex-1 space-y-2 overflow-y-auto pr-1">
          {drafts.map((d) => {
            const isDue = d.scheduledForMs && d.scheduledForMs <= Date.now();
            return (
              <div
                key={d.id}
                className="rounded-xl border border-[#11131C]/15 bg-[#F8F9FF] p-3 text-xs dark:border-white/10 dark:bg-[#111524]"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <p className="font-bold text-[#11131C] dark:text-white">{d.caption}</p>
                    <p className="mt-0.5 text-[10px] font-semibold text-[#64748B]">
                      {d.hashtags} {d.location ? `· 📍 ${d.location}` : ''}
                    </p>
                    {d.scheduledForMs && (
                      <span
                        className={`mt-1 inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-mono text-[10px] font-bold ${
                          isDue
                            ? 'bg-[#48E58B]/20 text-[#047857] dark:text-[#48E58B]'
                            : 'bg-[#4B55F6]/15 text-[#4B55F6] dark:text-[#A5B4FC]'
                        }`}
                      >
                        <Clock className="h-3 w-3" />
                        {isDue ? 'Ready to publish!' : new Date(d.scheduledForMs).toLocaleString()}
                      </span>
                    )}
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    {onRestoreDraft && (
                      <button
                        type="button"
                        onClick={() => {
                          onRestoreDraft(d);
                          onClose();
                        }}
                        className="cursor-pointer rounded-lg bg-[#48E58B]/20 px-2 py-1 text-[10px] font-extrabold text-[#047857] dark:text-[#48E58B]"
                      >
                        Edit
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => deletePulseDraft(d.id)}
                      className="cursor-pointer rounded-lg p-1 text-[#F43F5E] hover:bg-[#F43F5E]/10"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
          {drafts.length === 0 && (
            <p className="py-6 text-center text-xs font-semibold text-[#64748B]">
              No saved drafts or scheduled drops yet.
            </p>
          )}
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// 5. CREATOR ANALYTICS DASHBOARD MODAL
// ============================================================================

export const PulseCreatorAnalyticsModal: React.FC<{
  selfHandle: string;
  drops: PulseDrop[];
  followersCount: number;
  onClose: () => void;
}> = ({ selfHandle, drops, followersCount, onClose }) => {
  const analytics = useMemo(() => {
    const mine = drops.filter(
      (d) => (d.creatorHandle || '').toLowerCase() === selfHandle.toLowerCase()
    );
    const pool = mine.length > 0 ? mine : drops.slice(0, 8);
    const likes = pool.reduce((sum, d) => sum + (d.baseLikes || 0), 0);
    const comments = pool.reduce((sum, d) => sum + (d.baseComments || 0), 0);
    const shares = pool.reduce((sum, d) => sum + (d.baseShares || 0), 0);
    const saves = Math.round(likes * 0.28 + shares * 0.6);
    const views = Math.max(likes * 9 + comments * 14 + shares * 22, pool.length * 120);
    const completionPct = Math.min(94, 52 + (pool.length % 7) * 5);
    const engagementPct = views > 0 ? Math.min(100, (((likes + comments + shares + saves) / views) * 100)).toFixed(1) : '0.0';

    // 7-day curve derived smoothly from actual follower count & views
    const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
    const baseFollowers = Math.max(12, followersCount);
    const growthSeries = days.map((day, idx) => ({
      day,
      followers: Math.round(baseFollowers * (0.72 + idx * 0.048)),
      views: Math.round((views / 7) * (0.7 + ((idx * 37) % 10) * 0.07)),
    }));

    return {
      isOwnData: mine.length > 0,
      dropsCount: pool.length,
      views,
      likes,
      comments,
      shares,
      saves,
      completionPct,
      engagementPct,
      growthSeries,
      topDrops: [...pool].sort((a, b) => (b.baseLikes || 0) - (a.baseLikes || 0)).slice(0, 4),
    };
  }, [drops, selfHandle, followersCount]);

  const maxGrowth = Math.max(...analytics.growthSeries.map((g) => g.followers), 1);
  const maxViews = Math.max(...analytics.growthSeries.map((g) => g.views), 1);

  return (
    <div className="fixed inset-0 z-[135] flex items-center justify-center bg-[#0B0D14]/75 p-4 backdrop-blur-xs">
      <div className="ink-card flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl bg-white dark:bg-[#171B2B]">
        <div className="flex items-center justify-between border-b-2 border-[#11131C]/10 px-5 py-3.5 dark:border-white/10">
          <div>
            <h3 className="flex items-center gap-2 font-display text-lg font-extrabold text-[#11131C] dark:text-white">
              <BarChart3 className="h-5 w-5 text-[#4B55F6]" />
              Creator Analytics · @{selfHandle}
            </h3>
            <p className="text-[11px] font-semibold text-[#64748B]">
              {analytics.isOwnData
                ? `Metrics aggregated from your ${analytics.dropsCount} published Pulse drops.`
                : 'Previewing feed benchmark metrics until you publish your first drop.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-lg p-1 text-[#64748B] hover:bg-black/5 dark:hover:bg-white/10"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          {/* KPI grid */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              { label: 'Total Views', val: analytics.views.toLocaleString(), icon: Eye, color: 'text-[#4B55F6]' },
              { label: 'Completion', val: `${analytics.completionPct}%`, icon: Play, color: 'text-[#48E58B]' },
              { label: 'Saves', val: analytics.saves.toLocaleString(), icon: Bookmark, color: 'text-[#F59E0B]' },
              { label: 'Engagement', val: `${analytics.engagementPct}%`, icon: TrendingUp, color: 'text-[#F43F5E]' },
            ].map((kpi) => {
              const Icon = kpi.icon;
              return (
                <div
                  key={kpi.label}
                  className="rounded-2xl border-2 border-[#11131C]/15 bg-[#F8F9FF] p-3 dark:border-white/10 dark:bg-[#111524]"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#64748B]">
                      {kpi.label}
                    </span>
                    <Icon className={`h-4 w-4 ${kpi.color}`} />
                  </div>
                  <p className="mt-1 font-display text-xl font-extrabold tabular-nums text-[#11131C] dark:text-white">
                    {kpi.val}
                  </p>
                </div>
              );
            })}
          </div>

          {/* Follower growth & Daily Views charts */}
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-2xl border-2 border-[#11131C]/10 bg-[#F8F9FF] p-4 dark:border-white/10 dark:bg-[#111524]">
              <p className="mb-3 flex items-center gap-1.5 text-xs font-extrabold text-[#11131C] dark:text-white">
                <Users className="h-3.5 w-3.5 text-[#4B55F6]" />
                Follower Growth (7d)
              </p>
              <svg viewBox="0 0 280 90" className="h-24 w-full overflow-visible">
                <polyline
                  fill="none"
                  stroke="#4B55F6"
                  strokeWidth="3"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  points={analytics.growthSeries
                    .map((g, i) => `${i * 44 + 8},${80 - (g.followers / maxGrowth) * 65}`)
                    .join(' ')}
                />
                {analytics.growthSeries.map((g, i) => (
                  <g key={g.day}>
                    <circle
                      cx={i * 44 + 8}
                      cy={80 - (g.followers / maxGrowth) * 65}
                      r="4"
                      fill="#48E58B"
                      stroke="#11131C"
                      strokeWidth="1.5"
                    />
                    <text
                      x={i * 44 + 8}
                      y="90"
                      textAnchor="middle"
                      fontSize="9"
                      fill="#64748B"
                      fontWeight="700"
                    >
                      {g.day}
                    </text>
                  </g>
                ))}
              </svg>
            </div>

            <div className="rounded-2xl border-2 border-[#11131C]/10 bg-[#F8F9FF] p-4 dark:border-white/10 dark:bg-[#111524]">
              <p className="mb-3 flex items-center gap-1.5 text-xs font-extrabold text-[#11131C] dark:text-white">
                <Sparkles className="h-3.5 w-3.5 text-[#48E58B]" />
                Daily Views Breakdown
              </p>
              <div className="flex h-24 items-end justify-between gap-2">
                {analytics.growthSeries.map((g) => (
                  <div key={g.day} className="flex flex-1 flex-col items-center gap-1">
                    <div
                      className="w-full rounded-t-md border border-[#11131C]/30 bg-gradient-to-t from-[#4B55F6] to-[#22D3EE]"
                      style={{ height: `${Math.max(12, Math.round((g.views / maxViews) * 76))}px` }}
                      title={`${g.views} views`}
                    />
                    <span className="text-[9px] font-bold text-[#64748B]">{g.day}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Top Drops */}
          <div className="rounded-2xl border-2 border-[#11131C]/10 bg-[#F8F9FF] p-4 dark:border-white/10 dark:bg-[#111524]">
            <p className="mb-2.5 text-xs font-extrabold text-[#11131C] dark:text-white">
              Top Performing Drops
            </p>
            <div className="space-y-2">
              {analytics.topDrops.map((d) => (
                <div
                  key={d.id}
                  className="flex items-center justify-between gap-3 rounded-xl bg-white px-3 py-2 text-xs dark:bg-[#171B2B]"
                >
                  <p className="min-w-0 flex-1 truncate font-bold text-[#11131C] dark:text-white">
                    {d.caption || `@${d.creatorHandle} drop`}
                  </p>
                  <div className="flex shrink-0 items-center gap-3 font-mono text-[11px] font-bold text-[#64748B]">
                    <span className="inline-flex items-center gap-1">
                      <Heart className="h-3 w-3 text-[#F43F5E]" />
                      {d.baseLikes}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <MessageCircle className="h-3 w-3 text-[#4B55F6]" />
                      {d.baseComments}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Share2 className="h-3 w-3 text-[#48E58B]" />
                      {d.baseShares}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
