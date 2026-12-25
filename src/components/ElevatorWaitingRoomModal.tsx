import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowUpDown,
  Bell,
  DoorOpen,
  Music2,
  Pause,
  Play,
  Sparkles,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { DiscordServer, MemberPresence } from '../types/voice';
import { DecoratedAvatar } from './AvatarDecorationFrame';

const FLOORS = ['B2', 'B1', 'L', '2', '5', '9', '12', 'PH', '☁️'];

const MUZAK_TRACKS = [
  { id: 'bossa', name: 'Lobby Bossa Nova', chord: [261.63, 329.63, 392.0, 493.88], wave: 'triangle' as OscillatorType, ms: 640 },
  { id: 'cloud_rhodes', name: 'Cloud 9 Rhodes', chord: [220.0, 261.63, 329.63, 440.0], wave: 'sine' as OscillatorType, ms: 780 },
  { id: 'brass_muzak', name: 'Retro Brass Muzak', chord: [196.0, 246.94, 293.66, 392.0], wave: 'sine' as OscillatorType, ms: 560 },
];

const WAITING_TRIVIA = [
  'Fun fact: The first elevator music playlist started in the 1930s to calm sky-high passengers.',
  'Pro tip: Pop all 12 bubbles on the right panel while the host unlocks the event room.',
  'Did you know? A gentle bell ding before doors open reduces waiting stress by half.',
  'Psst: You can invite friends from the server header while riding to the penthouse.',
];

interface ElevatorWaitingRoomModalProps {
  server: DiscordServer;
  selfMember: MemberPresence;
  members: MemberPresence[];
  canHost: boolean;
  onEnterRoom?: () => void;
  onClose: () => void;
}

export const ElevatorWaitingRoomModal: React.FC<ElevatorWaitingRoomModalProps> = ({
  server,
  selfMember,
  members,
  canHost,
  onEnterRoom,
  onClose,
}) => {
  const [floorIdx, setFloorIdx] = useState(2);
  const [doorsOpen, setDoorsOpen] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(false);
  const [trackId, setTrackId] = useState(MUZAK_TRACKS[0].id);
  const [hostNote, setHostNote] = useState('Host is setting up the event room — hang tight!');
  const [bellFlash, setBellFlash] = useState(false);
  const [bubbles, setBubbles] = useState<boolean[]>(Array(12).fill(false));
  const [triviaIdx, setTriviaIdx] = useState(0);

  const audioCtxRef = useRef<AudioContext | null>(null);
  const timerRef = useRef<number | null>(null);

  const activeTrack = MUZAK_TRACKS.find((t) => t.id === trackId) ?? MUZAK_TRACKS[0];

  // Auto ride floor indicator
  useEffect(() => {
    if (doorsOpen) return;
    const id = window.setInterval(() => {
      setFloorIdx((prev) => (prev + 1) % FLOORS.length);
    }, 3400);
    return () => window.clearInterval(id);
  }, [doorsOpen]);

  // Rotate trivia cards
  useEffect(() => {
    const id = window.setInterval(() => {
      setTriviaIdx((prev) => (prev + 1) % WAITING_TRIVIA.length);
    }, 6500);
    return () => window.clearInterval(id);
  }, []);

  // Real Web Audio Elevator Bossa / Rhodes Synthesizer
  useEffect(() => {
    const stopAll = () => {
      if (timerRef.current) {
        window.clearInterval(timerRef.current);
        timerRef.current = null;
      }
      if (audioCtxRef.current) {
        void audioCtxRef.current.close().catch(() => undefined);
        audioCtxRef.current = null;
      }
    };

    if (!playing || muted) {
      stopAll();
      return stopAll;
    }

    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AudioCtx();
      audioCtxRef.current = ctx;
      let step = 0;

      const playChordNote = () => {
        if (!audioCtxRef.current) return;
        const now = ctx.currentTime;
        const base = activeTrack.chord[step % activeTrack.chord.length];
        step += 1;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = activeTrack.wave;
        osc.frequency.setValueAtTime(base, now);
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.exponentialRampToValueAtTime(0.04, now + 0.05);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.72);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.75);
      };

      playChordNote();
      timerRef.current = window.setInterval(playChordNote, activeTrack.ms);
    } catch {
      // Ignore autoplay blocks
    }

    return stopAll;
  }, [playing, muted, activeTrack]);

  const ringElevatorBell = () => {
    setBellFlash(true);
    window.setTimeout(() => setBellFlash(false), 600);
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(1318.5, ctx.currentTime);
      gain.gain.setValueAtTime(0.08, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.65);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.68);
      window.setTimeout(() => void ctx.close().catch(() => undefined), 750);
    } catch {
      // Ignore
    }
  };

  const waitingGuests = [
    selfMember,
    ...members.filter((m) => m.uid !== selfMember.uid && !m.isBot && m.status !== 'offline').slice(0, 4),
  ];

  const allPopped = bubbles.every(Boolean);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Elevator Music Waiting Room"
      onClick={onClose}
      className="fixed inset-0 z-[132] flex items-center justify-center bg-[#090B14]/82 p-3 backdrop-blur-sm sm:p-5"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="ink-card flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-3xl bg-[#FEF3C7] text-[#11131C] dark:bg-[#191D2E] dark:text-white"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-2 border-b-2 border-[#11131C] bg-[#F59E0B] px-5 py-3 text-[#11131C]">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl border-2 border-[#11131C] bg-white text-[#11131C] shadow-[2px_2px_0_#11131C]">
              <ArrowUpDown className="h-5 w-5" />
            </span>
            <div>
              <h2 className="font-display text-base font-extrabold">
                {server.name} · Elevator Waiting Lobby
              </h2>
              <p className="text-[11px] font-bold opacity-85">
                Chill with smooth lobby muzak while the host opens the private event room
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close elevator lobby"
            className="flex h-8 w-8 items-center justify-center rounded-xl border-2 border-[#11131C] bg-[#F43F5E] text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="grid min-h-0 flex-1 grid-cols-1 gap-4 overflow-y-auto p-4 md:grid-cols-[1.25fr_1fr]">
          {/* Brass Elevator Doors Scene */}
          <div className="flex flex-col gap-3">
            {/* LED Floor Readout */}
            <div className="flex items-center justify-between rounded-2xl border-[3px] border-[#11131C] bg-[#11131C] px-4 py-2 text-[#FDE047] shadow-[3px_3px_0_#11131C]">
              <span className="font-mono text-[10px] font-black uppercase tracking-widest text-[#94A3B8]">
                {doorsOpen ? 'DOOR OPEN · ARRIVED' : 'ASCENDING TO EVENT'}
              </span>
              <span className="rounded-lg border border-[#FDE047]/40 bg-black px-3 py-0.5 font-mono text-lg font-black tracking-widest">
                {doorsOpen ? '★' : FLOORS[floorIdx]}
              </span>
            </div>

            {/* Animated Sliding Doors Frame */}
            <div className="relative h-64 overflow-hidden rounded-2xl border-[3px] border-[#11131C] bg-gradient-to-br from-[#4B55F6] via-[#7C3AED] to-[#FF6B9E] shadow-[4px_4px_0_#11131C]">
              {/* Behind the Doors: Event Room Preview */}
              <div className="absolute inset-0 flex flex-col items-center justify-center p-4 text-center text-white">
                <Sparkles className="h-9 w-9 text-[#FDE047]" />
                <h3 className="mt-2 font-display text-xl font-black drop-shadow">
                  Private Event Lounge Ready!
                </h3>
                <p className="mt-1 text-xs font-bold text-white/90">
                  Welcome inside, step right through!
                </p>
                {onEnterRoom && (
                  <button
                    type="button"
                    onClick={() => {
                      onEnterRoom();
                      onClose();
                    }}
                    className="ink-btn mt-4 rounded-xl bg-[#48E58B] px-5 py-2 text-xs font-extrabold text-[#11131C]"
                  >
                    Step Inside Event →
                  </button>
                )}
              </div>

              {/* Left Sliding Brass Door */}
              <div
                className={`absolute inset-y-0 left-0 w-1/2 border-r-[3px] border-[#11131C] bg-gradient-to-r from-[#D97706] via-[#F59E0B] to-[#FBBF24] transition-transform duration-700 ease-in-out ${
                  doorsOpen ? '-translate-x-full' : 'translate-x-0'
                }`}
              >
                <div className="m-4 h-[calc(100%-2rem)] rounded-xl border-2 border-[#78350F]/40 bg-white/10" />
              </div>

              {/* Right Sliding Brass Door */}
              <div
                className={`absolute inset-y-0 right-0 w-1/2 border-l-[3px] border-[#11131C] bg-gradient-to-l from-[#D97706] via-[#F59E0B] to-[#FBBF24] transition-transform duration-700 ease-in-out ${
                  doorsOpen ? 'translate-x-full' : 'translate-x-0'
                }`}
              >
                <div className="m-4 h-[calc(100%-2rem)] rounded-xl border-2 border-[#78350F]/40 bg-white/10" />
              </div>

              {/* Waiting Guests Avatars Overlay while closed */}
              {!doorsOpen && (
                <div className="absolute inset-x-0 bottom-3 flex flex-col items-center gap-2 px-3">
                  <div className="flex -space-x-2">
                    {waitingGuests.map((m) => (
                      <DecoratedAvatar
                        key={m.uid}
                        src={m.avatar}
                        alt={m.displayName}
                        decorationId={m.avatarDecoration}
                        sizeClass="h-10 w-10"
                        imgClassName="border-2 border-[#11131C] bg-white shadow-[2px_2px_0_#11131C]"
                      />
                    ))}
                  </div>
                  <span className="rounded-full border-2 border-[#11131C] bg-white/95 px-3 py-0.5 text-[11px] font-black text-[#11131C] shadow-[2px_2px_0_#11131C]">
                    {waitingGuests.length} waiting in cab
                  </span>
                </div>
              )}
            </div>

            {/* Host Note Banner */}
            <div className="rounded-2xl border-2 border-[#11131C] bg-white p-3 dark:border-[#353D5E] dark:bg-[#242A42]">
              <p className="font-mono text-[9px] font-black uppercase text-[#64748B]">
                Host Status Board
              </p>
              {canHost ? (
                <input
                  value={hostNote}
                  onChange={(e) => setHostNote(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#11131C]/20 bg-[#F5F6FF] px-2.5 py-1.5 text-xs font-bold text-[#11131C] focus:outline-none dark:bg-[#16192A] dark:text-white"
                />
              ) : (
                <p className="mt-1 text-xs font-extrabold">{hostNote}</p>
              )}
            </div>
          </div>

          {/* Right Controls: Muzak + Buttons + Bubble Wrap */}
          <div className="flex flex-col gap-3">
            {/* Elevator Music Deck */}
            <div className="rounded-2xl border-2 border-[#11131C] bg-white p-3.5 shadow-[3px_3px_0_#11131C] dark:border-[#353D5E] dark:bg-[#242A42]">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 font-display text-xs font-extrabold">
                  <Music2 className="h-4 w-4 text-[#4B55F6]" />
                  Elevator Muzak
                </span>
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={() => setPlaying((v) => !v)}
                    className="flex h-7 items-center gap-1 rounded-lg border border-[#11131C] bg-[#48E58B] px-2 text-[10px] font-black text-[#11131C]"
                  >
                    {playing ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
                    {playing ? 'Pause' : 'Play'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setMuted((v) => !v)}
                    className="flex h-7 w-7 items-center justify-center rounded-lg border border-[#11131C] bg-[#ECEEFF] text-[#11131C]"
                  >
                    {muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
                  </button>
                </div>
              </div>
              <div className="mt-2.5 flex flex-col gap-1.5">
                {MUZAK_TRACKS.map((tr) => (
                  <button
                    key={tr.id}
                    type="button"
                    onClick={() => {
                      setTrackId(tr.id);
                      setPlaying(true);
                    }}
                    className={`rounded-lg border border-[#11131C] px-2.5 py-1.5 text-left text-[11px] font-extrabold ${
                      trackId === tr.id
                        ? 'bg-[#4B55F6] text-white'
                        : 'bg-[#F5F6FF] text-[#11131C] dark:bg-[#16192A] dark:text-white'
                    }`}
                  >
                    ♪ {tr.name}
                  </button>
                ))}
              </div>
            </div>

            {/* Interactive Elevator Panel Buttons */}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={ringElevatorBell}
                className={`ink-btn flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-extrabold ${
                  bellFlash ? 'bg-[#FDE047] text-[#11131C]' : 'bg-white text-[#11131C]'
                }`}
              >
                <Bell className="h-4 w-4" />
                Ring Bell
              </button>
              <button
                type="button"
                onClick={() => {
                  ringElevatorBell();
                  setDoorsOpen((v) => !v);
                }}
                className={`ink-btn flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-extrabold ${
                  doorsOpen ? 'bg-[#48E58B] text-[#11131C]' : 'bg-[#4B55F6] text-white'
                }`}
              >
                <DoorOpen className="h-4 w-4" />
                {doorsOpen ? 'Close Doors' : canHost ? 'Open Room' : 'Peek Door'}
              </button>
            </div>

            {/* Fidget Bubble Wrap Mini-Activity */}
            <div className="rounded-2xl border-2 border-[#11131C] bg-white p-3 dark:border-[#353D5E] dark:bg-[#242A42]">
              <div className="mb-2 flex items-center justify-between">
                <span className="font-mono text-[10px] font-black uppercase text-[#64748B]">
                  Waiting Bubble Wrap
                </span>
                {allPopped && (
                  <button
                    type="button"
                    onClick={() => setBubbles(Array(12).fill(false))}
                    className="rounded bg-[#48E58B] px-1.5 py-0.5 text-[9px] font-black text-[#11131C]"
                  >
                    Fresh Sheet!
                  </button>
                )}
              </div>
              <div className="grid grid-cols-6 gap-1.5">
                {bubbles.map((popped, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() =>
                      setBubbles((prev) => prev.map((b, idx) => (idx === i ? true : b)))
                    }
                    className={`h-8 rounded-full border-2 border-[#11131C] transition ${
                      popped
                        ? 'scale-90 bg-[#E2E8F0] opacity-50'
                        : 'bg-gradient-to-br from-[#BAE6FD] to-[#38BDF8] shadow-[1.5px_1.5px_0_#11131C] hover:scale-105'
                    }`}
                  />
                ))}
              </div>
            </div>

            {/* Rotating Trivia Tidbit */}
            <p className="rounded-xl border border-[#11131C]/20 bg-white/75 p-2.5 text-[11px] font-bold italic text-[#475569] dark:bg-[#16192A] dark:text-[#CBD5E1]">
              💡 {WAITING_TRIVIA[triviaIdx]}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
