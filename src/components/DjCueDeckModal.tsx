import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Disc3,
  Headphones,
  Pause,
  Play,
  Plus,
  Trash2,
  Volume2,
  X,
  Zap,
} from 'lucide-react';

interface CueTrack {
  id: string;
  title: string;
  artist: string;
  bpm: number;
  baseFreq: number;
  wave: OscillatorType;
  accent: string;
}

const INITIAL_QUEUE: CueTrack[] = [
  { id: 't1', title: 'Neon Rooftop Groove', artist: 'Kairo', bpm: 118, baseFreq: 220.0, wave: 'triangle', accent: '#48E58B' },
  { id: 't2', title: 'Velvet Rain Loop', artist: 'Mina Beats', bpm: 92, baseFreq: 196.0, wave: 'sine', accent: '#38BDF8' },
  { id: 't3', title: 'Electric Midnight', artist: 'Pulse Unit', bpm: 126, baseFreq: 261.63, wave: 'sawtooth', accent: '#FF6B9E' },
  { id: 't4', title: 'Cloud Nine Tape', artist: 'Sora', bpm: 84, baseFreq: 174.61, wave: 'triangle', accent: '#FDE047' },
];

interface DjCueDeckModalProps {
  roomName: string;
  onClose: () => void;
}

export const DjCueDeckModal: React.FC<DjCueDeckModalProps> = ({ roomName, onClose }) => {
  const [queue, setQueue] = useState<CueTrack[]>(INITIAL_QUEUE.slice(1));
  const [deckA, setDeckA] = useState<CueTrack>(INITIAL_QUEUE[0]);
  const [deckB, setDeckB] = useState<CueTrack>(INITIAL_QUEUE[1]);
  const [playingA, setPlayingA] = useState(false);
  const [playingCueB, setPlayingCueB] = useState(false);
  const [crossfader, setCrossfader] = useState(0); // 0 = A (Room), 100 = B (Next)
  const [headphoneMix, setHeadphoneMix] = useState(80); // private cue preview level
  const [eqLow, setEqLow] = useState(0);
  const [eqMid, setEqMid] = useState(0);
  const [eqHigh, setEqHigh] = useState(0);
  const [dropFlash, setDropFlash] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newArtist, setNewArtist] = useState('');
  const [newBpm, setNewBpm] = useState(112);

  const cueCtxRef = useRef<AudioContext | null>(null);
  const cueTimerRef = useRef<number | null>(null);

  // Silent private headphone cue preview synthesizer (Deck B)
  useEffect(() => {
    const stopCue = () => {
      if (cueTimerRef.current) {
        window.clearInterval(cueTimerRef.current);
        cueTimerRef.current = null;
      }
      if (cueCtxRef.current) {
        void cueCtxRef.current.close().catch(() => undefined);
        cueCtxRef.current = null;
      }
    };

    if (!playingCueB) {
      stopCue();
      return stopCue;
    }

    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AudioCtx();
      cueCtxRef.current = ctx;

      const lowFilter = ctx.createBiquadFilter();
      lowFilter.type = 'lowshelf';
      lowFilter.frequency.value = 240;
      lowFilter.gain.value = eqLow;

      const midFilter = ctx.createBiquadFilter();
      midFilter.type = 'peaking';
      midFilter.frequency.value = 1100;
      midFilter.gain.value = eqMid;

      const highFilter = ctx.createBiquadFilter();
      highFilter.type = 'highshelf';
      highFilter.frequency.value = 3200;
      highFilter.gain.value = eqHigh;

      const master = ctx.createGain();
      master.gain.value = (headphoneMix / 100) * 0.08;

      lowFilter.connect(midFilter);
      midFilter.connect(highFilter);
      highFilter.connect(master);
      master.connect(ctx.destination);

      const scale = [1, 1.189, 1.498, 1.335];
      let step = 0;

      const beat = () => {
        if (!cueCtxRef.current) return;
        const now = ctx.currentTime;
        const osc = ctx.createOscillator();
        const env = ctx.createGain();
        osc.type = deckB.wave;
        osc.frequency.setValueAtTime(deckB.baseFreq * scale[step % scale.length], now);
        step += 1;
        env.gain.setValueAtTime(0.001, now);
        env.gain.exponentialRampToValueAtTime(1, now + 0.025);
        env.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
        osc.connect(env);
        env.connect(lowFilter);
        osc.start(now);
        osc.stop(now + 0.3);
      };

      beat();
      cueTimerRef.current = window.setInterval(beat, Math.max(240, Math.round((60 / deckB.bpm) * 1000)));
    } catch {
      // Ignore autoplay errors
    }

    return stopCue;
  }, [playingCueB, deckB, headphoneMix, eqLow, eqMid, eqHigh]);

  const handleDropToRoom = () => {
    setPlayingCueB(false);
    setDeckA(deckB);
    setPlayingA(true);
    setCrossfader(0);
    setDropFlash(true);
    window.setTimeout(() => setDropFlash(false), 650);
    const remaining = queue.filter((t) => t.id !== deckB.id);
    setQueue(remaining);
    if (remaining[0]) setDeckB(remaining[0]);
  };

  const addCustomTrack = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    const item: CueTrack = {
      id: `trk_${Date.now()}`,
      title: newTitle.trim(),
      artist: newArtist.trim() || 'Guest DJ',
      bpm: Math.max(60, Math.min(180, newBpm)),
      baseFreq: 185 + Math.random() * 110,
      wave: 'triangle',
      accent: '#A78BFA',
    };
    setQueue((prev) => [...prev, item]);
    setNewTitle('');
    setNewArtist('');
  };

  const moveQueueItem = (idx: number, dir: -1 | 1) => {
    const nextIdx = idx + dir;
    if (nextIdx < 0 || nextIdx >= queue.length) return;
    setQueue((prev) => {
      const copy = [...prev];
      const [moved] = copy.splice(idx, 1);
      copy.splice(nextIdx, 0, moved);
      return copy;
    });
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Live DJ Cue Deck"
      onClick={onClose}
      className="fixed inset-0 z-[135] flex items-center justify-center bg-[#070812]/85 p-3 backdrop-blur-sm sm:p-5"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`ink-card flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-3xl bg-[#111528] text-white transition ${
          dropFlash ? 'ring-4 ring-[#48E58B]' : ''
        }`}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-2 border-b-2 border-[#2B314E] bg-[#161B33] px-5 py-3">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl border-2 border-[#11131C] bg-[#48E58B] text-[#11131C]">
              <Headphones className="h-5 w-5" />
            </span>
            <div>
              <h2 className="font-display text-base font-extrabold">
                Live DJ Cue Deck · {roomName}
              </h2>
              <p className="text-[11px] font-semibold text-[#94A3B8]">
                Preview queued tracks silently in your headphones before dropping them to the room
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close DJ Cue Deck"
            className="flex h-8 w-8 items-center justify-center rounded-xl border-2 border-[#11131C] bg-[#F43F5E] text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-4">
          {/* Dual Decks Row */}
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {/* Deck A: Live Room Output */}
            <div className="rounded-2xl border-2 border-[#4B55F6] bg-[#191F3A] p-4 shadow-[3px_3px_0_#000]">
              <div className="flex items-center justify-between">
                <span className="rounded-full bg-[#4B55F6] px-2.5 py-0.5 font-mono text-[10px] font-black uppercase">
                  Deck A · Live Room
                </span>
                <span className="font-mono text-xs font-black text-[#48E58B]">{deckA.bpm} BPM</span>
              </div>
              <div className="mt-3 flex items-center gap-3">
                <div
                  className={`flex h-16 w-16 shrink-0 items-center justify-center rounded-full border-4 border-[#11131C] ${
                    playingA ? 'animate-spin' : ''
                  }`}
                  style={{ background: `radial-gradient(circle, #11131C 26%, ${deckA.accent} 28%, #11131C 92%)` }}
                >
                  <Disc3 className="h-5 w-5 text-white" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-display text-sm font-extrabold">{deckA.title}</p>
                  <p className="truncate text-xs font-semibold text-[#94A3B8]">{deckA.artist}</p>
                  <div className="mt-2 flex h-5 items-end gap-1">
                    {Array.from({ length: 18 }).map((_, i) => (
                      <span
                        key={i}
                        className="flex-1 rounded-t bg-[#48E58B]"
                        style={{
                          height: `${playingA ? 25 + ((i * 37) % 70) : 20}%`,
                          opacity: playingA ? 0.95 : 0.35,
                        }}
                      />
                    ))}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPlayingA((v) => !v)}
                className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-xl border-2 border-[#11131C] bg-[#4B55F6] py-2 text-xs font-extrabold text-white"
              >
                {playingA ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                {playingA ? 'Pause Room Deck' : 'Play Room Deck'}
              </button>
            </div>

            {/* Deck B: Private Headphone Cue Preview */}
            <div className="rounded-2xl border-2 border-[#FF6B9E] bg-[#241830] p-4 shadow-[3px_3px_0_#000]">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1 rounded-full bg-[#FF6B9E] px-2.5 py-0.5 font-mono text-[10px] font-black uppercase text-[#11131C]">
                  <Headphones className="h-3 w-3" />
                  Deck B · Private Cue
                </span>
                <span className="font-mono text-xs font-black text-[#FDE047]">{deckB.bpm} BPM</span>
              </div>
              <div className="mt-3 flex items-center gap-3">
                <div
                  className={`flex h-16 w-16 shrink-0 items-center justify-center rounded-full border-4 border-[#11131C] ${
                    playingCueB ? 'animate-spin' : ''
                  }`}
                  style={{ background: `radial-gradient(circle, #11131C 26%, ${deckB.accent} 28%, #11131C 92%)` }}
                >
                  <Disc3 className="h-5 w-5 text-white" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-display text-sm font-extrabold">{deckB.title}</p>
                  <p className="truncate text-xs font-semibold text-[#CBD5E1]">{deckB.artist}</p>
                  <p className="mt-1 font-mono text-[10px] font-bold text-[#FF6B9E]">
                    {playingCueB ? 'Only you hear this cue in headphones' : 'Ready to pre-listen silently'}
                  </p>
                </div>
              </div>
              <div className="mt-3 grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setPlayingCueB((v) => !v)}
                  className={`flex items-center justify-center gap-1.5 rounded-xl border-2 border-[#11131C] py-2 text-xs font-extrabold ${
                    playingCueB ? 'bg-[#FDE047] text-[#11131C]' : 'bg-[#FF6B9E] text-[#11131C]'
                  }`}
                >
                  <Headphones className="h-3.5 w-3.5" />
                  {playingCueB ? 'Stop Cue' : 'Cue Preview'}
                </button>
                <button
                  type="button"
                  onClick={handleDropToRoom}
                  className="flex items-center justify-center gap-1.5 rounded-xl border-2 border-[#11131C] bg-[#48E58B] py-2 text-xs font-extrabold text-[#11131C]"
                >
                  <Zap className="h-3.5 w-3.5" />
                  Drop to Room!
                </button>
              </div>
            </div>
          </div>

          {/* Mixer Strip: Crossfader + Headphone Cue Mix + 3-Band EQ */}
          <div className="grid grid-cols-1 gap-3 rounded-2xl border-2 border-[#2B314E] bg-[#161B33] p-4 md:grid-cols-2">
            <div className="space-y-3">
              <div>
                <div className="mb-1 flex justify-between font-mono text-[10px] font-black">
                  <span className="text-[#4B55F6]">DECK A (ROOM)</span>
                  <span>CROSSFADER {crossfader}%</span>
                  <span className="text-[#FF6B9E]">DECK B (CUE)</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={crossfader}
                  onChange={(e) => setCrossfader(Number(e.target.value))}
                  className="w-full accent-[#48E58B]"
                />
              </div>
              <div>
                <div className="mb-1 flex justify-between font-mono text-[10px] font-black text-[#CBD5E1]">
                  <span className="inline-flex items-center gap-1">
                    <Volume2 className="h-3 w-3" /> Headphone Cue Level
                  </span>
                  <span>{headphoneMix}%</span>
                </div>
                <input
                  type="range"
                  min={10}
                  max={100}
                  value={headphoneMix}
                  onChange={(e) => setHeadphoneMix(Number(e.target.value))}
                  className="w-full accent-[#FF6B9E]"
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2">
              {[
                { label: 'LOW', val: eqLow, set: setEqLow },
                { label: 'MID', val: eqMid, set: setEqMid },
                { label: 'HIGH', val: eqHigh, set: setEqHigh },
              ].map((band) => (
                <div key={band.label} className="flex flex-col items-center rounded-xl border border-[#2B314E] bg-[#0F1326] p-2">
                  <span className="font-mono text-[9px] font-black text-[#94A3B8]">{band.label}</span>
                  <input
                    type="range"
                    min={-12}
                    max={12}
                    value={band.val}
                    onChange={(e) => band.set(Number(e.target.value))}
                    className="my-2 w-full accent-[#FDE047]"
                  />
                  <span className="font-mono text-[10px] font-bold text-[#FDE047]">
                    {band.val > 0 ? `+${band.val}` : band.val} dB
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Up Next Queue */}
          <div className="rounded-2xl border-2 border-[#2B314E] bg-[#161B33] p-3.5">
            <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono text-[10px] font-black uppercase text-[#94A3B8]">
                Up Next Queue ({queue.length})
              </span>
              <form onSubmit={addCustomTrack} className="flex flex-wrap items-center gap-1.5">
                <input
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="Track title..."
                  className="h-7 rounded-lg border border-[#353D5E] bg-[#0F1326] px-2 text-xs text-white focus:outline-none"
                />
                <input
                  value={newArtist}
                  onChange={(e) => setNewArtist(e.target.value)}
                  placeholder="Artist..."
                  className="h-7 w-24 rounded-lg border border-[#353D5E] bg-[#0F1326] px-2 text-xs text-white focus:outline-none"
                />
                <input
                  type="number"
                  min={60}
                  max={180}
                  value={newBpm}
                  onChange={(e) => setNewBpm(Number(e.target.value))}
                  className="h-7 w-16 rounded-lg border border-[#353D5E] bg-[#0F1326] px-1.5 text-xs text-white"
                />
                <button
                  type="submit"
                  className="inline-flex h-7 items-center gap-1 rounded-lg bg-[#48E58B] px-2 text-[11px] font-extrabold text-[#11131C]"
                >
                  <Plus className="h-3.5 w-3.5" /> Add
                </button>
              </form>
            </div>

            <div className="space-y-1.5">
              {queue.map((t, idx) => (
                <div
                  key={t.id}
                  className="flex items-center justify-between gap-2 rounded-xl border border-[#2B314E] bg-[#0F1326] px-3 py-2"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span
                      className="h-3 w-3 shrink-0 rounded-full"
                      style={{ backgroundColor: t.accent }}
                    />
                    <div className="min-w-0">
                      <p className="truncate text-xs font-extrabold">{t.title}</p>
                      <p className="text-[10px] font-semibold text-[#94A3B8]">
                        {t.artist} · {t.bpm} BPM
                      </p>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        setDeckB(t);
                        setPlayingCueB(true);
                      }}
                      className="rounded-lg bg-[#FF6B9E] px-2 py-1 text-[10px] font-black text-[#11131C]"
                    >
                      Cue
                    </button>
                    <button
                      type="button"
                      onClick={() => moveQueueItem(idx, -1)}
                      aria-label="Move up"
                      className="rounded p-1 hover:bg-white/10"
                    >
                      <ArrowUp className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => moveQueueItem(idx, 1)}
                      aria-label="Move down"
                      className="rounded p-1 hover:bg-white/10"
                    >
                      <ArrowDown className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setQueue((prev) => prev.filter((item) => item.id !== t.id))}
                      aria-label="Remove"
                      className="rounded p-1 text-[#FDA4AF] hover:bg-white/10"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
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
