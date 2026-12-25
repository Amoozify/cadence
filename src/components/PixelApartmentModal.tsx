import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Disc3,
  Home,
  Palette,
  Pause,
  Play,
  Plus,
  Send,
  StickyNote,
  Trash2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { DiscordServer, MemberPresence } from '../types/voice';
import {
  ApartmentThemeId,
  DEFAULT_APARTMENT_THEME_META,
  FurnitureKey,
  addApartmentNote,
  deleteApartmentNote,
  getApartmentState,
  subscribeHangoutStore,
  updateApartmentState,
} from '../lib/hangoutFeaturesStore';
import { DecoratedAvatar } from './AvatarDecorationFrame';

const JUKEBOX_TRACKS = [
  { id: 'lofi_rain', title: 'Midnight Lo-Fi Chords', bpm: 78, freqs: [220, 261.63, 329.63, 392.0], wave: 'triangle' as OscillatorType, color: '#4B55F6' },
  { id: 'sunset_synth', title: 'Sunset Synthwave', bpm: 96, freqs: [174.61, 220, 261.63, 329.63], wave: 'sine' as OscillatorType, color: '#FF6B9E' },
  { id: 'neon_arcade', title: '8-Bit Arcade Loop', bpm: 120, freqs: [261.63, 329.63, 392.0, 523.25], wave: 'square' as OscillatorType, color: '#48E58B' },
  { id: 'rooftop_breeze', title: 'Acoustic Porch Drift', bpm: 68, freqs: [196.0, 246.94, 293.66, 369.99], wave: 'sine' as OscillatorType, color: '#FDE047' },
];

const NOTE_COLORS = ['#FEF08A', '#FBCFE8', '#BBF7D0', '#BAE6FD', '#DDD6FE'];

const SEATS: Array<{ id: string; label: string; x: number; y: number }> = [
  { id: 'couch_left', label: 'Sofa Left', x: 28, y: 58 },
  { id: 'couch_mid', label: 'Sofa Center', x: 38, y: 58 },
  { id: 'couch_right', label: 'Sofa Right', x: 48, y: 58 },
  { id: 'beanbag', label: 'Beanbag', x: 74, y: 74 },
  { id: 'rug_spot', label: 'Rug Cushion', x: 44, y: 78 },
];

const FURNITURE_OPTIONS: Array<{ key: FurnitureKey; label: string; emoji: string }> = [
  { key: 'couch', label: 'Plush Sofa', emoji: '🛋️' },
  { key: 'lamp', label: 'Glow Lamp', emoji: '🪔' },
  { key: 'plant', label: 'Bonsai Plant', emoji: '🪴' },
  { key: 'arcade', label: 'Arcade Cab', emoji: '🕹️' },
  { key: 'catbed', label: 'Sleepy Cat', emoji: '🐱' },
  { key: 'fairylights', label: 'Fairy Lights', emoji: '✨' },
  { key: 'bookshelf', label: 'Bookshelf', emoji: '📚' },
];

const EMOTES = ['👋', '☕', '🎵', '😴', '✨', '🔥', '😂'];

interface PixelApartmentModalProps {
  server: DiscordServer;
  selfMember: MemberPresence;
  members: MemberPresence[];
  onClose: () => void;
}

export const PixelApartmentModal: React.FC<PixelApartmentModalProps> = ({
  server,
  selfMember,
  members,
  onClose,
}) => {
  const [, setTick] = useState(0);
  const [sideTab, setSideTab] = useState<'notes' | 'jukebox' | 'decor'>('notes');
  const [noteDraft, setNoteDraft] = useState('');
  const [noteColor, setNoteColor] = useState(NOTE_COLORS[0]);
  const [selfEmote, setSelfEmote] = useState<string | null>(null);
  const [jukeboxMuted, setJukeboxMuted] = useState(false);

  const audioCtxRef = useRef<AudioContext | null>(null);
  const synthTimerRef = useRef<number | null>(null);
  const roomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => subscribeHangoutStore(() => setTick((n) => n + 1)), []);

  const room = getApartmentState(server.id);
  const themeMeta = DEFAULT_APARTMENT_THEME_META[room.theme];
  const activeTrack =
    JUKEBOX_TRACKS.find((t) => t.id === room.activeJukeboxId) ?? JUKEBOX_TRACKS[0];

  // Ambient Web Audio chord jukebox loop
  useEffect(() => {
    const stopLoop = () => {
      if (synthTimerRef.current) {
        window.clearInterval(synthTimerRef.current);
        synthTimerRef.current = null;
      }
      if (audioCtxRef.current) {
        void audioCtxRef.current.close().catch(() => undefined);
        audioCtxRef.current = null;
      }
    };

    if (!room.jukeboxPlaying || jukeboxMuted) {
      stopLoop();
      return stopLoop;
    }

    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AudioCtx();
      audioCtxRef.current = ctx;
      let step = 0;

      const triggerNote = () => {
        if (!audioCtxRef.current) return;
        const now = ctx.currentTime;
        const f = activeTrack.freqs[step % activeTrack.freqs.length];
        step += 1;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        const lp = ctx.createBiquadFilter();
        osc.type = activeTrack.wave;
        osc.frequency.setValueAtTime(f, now);
        lp.type = 'lowpass';
        lp.frequency.value = activeTrack.wave === 'square' ? 920 : 1200;
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.exponentialRampToValueAtTime(0.045, now + 0.08);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.85);
        osc.connect(lp);
        lp.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.9);
      };

      triggerNote();
      synthTimerRef.current = window.setInterval(triggerNote, Math.round((60 / activeTrack.bpm) * 1000));
    } catch {
      // Ignore Web Audio blocks
    }

    return stopLoop;
  }, [room.jukeboxPlaying, room.activeJukeboxId, jukeboxMuted, activeTrack]);

  // Arrow keys / WASD movement
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        document.activeElement?.tagName === 'INPUT' ||
        document.activeElement?.tagName === 'TEXTAREA'
      ) {
        return;
      }
      const step = 4.5;
      let dx = 0;
      let dy = 0;
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') dx = -step;
      else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') dx = step;
      else if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') dy = -step;
      else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') dy = step;
      else return;
      e.preventDefault();
      const cur = getApartmentState(server.id);
      updateApartmentState(server.id, {
        selfPos: {
          x: Math.max(10, Math.min(90, cur.selfPos.x + dx)),
          y: Math.max(46, Math.min(88, cur.selfPos.y + dy)),
        },
        selfSeat: null,
      });
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [server.id]);

  // Friends visiting the room (deterministic cozy positions)
  const roomGuests = useMemo(() => {
    return members
      .filter((m) => m.uid !== selfMember.uid && !m.isBot && m.status !== 'offline')
      .slice(0, 5)
      .map((m, i) => {
        const spots = [
          { x: 28, y: 58, seat: 'Sofa' },
          { x: 48, y: 58, seat: 'Sofa' },
          { x: 74, y: 74, seat: 'Beanbag' },
          { x: 64, y: 63, seat: null },
          { x: 20, y: 76, seat: null },
        ];
        return { member: m, ...spots[i % spots.length] };
      });
  }, [members, selfMember.uid]);

  const handleFloorClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = roomRef.current?.getBoundingClientRect();
    if (!rect) return;
    const x = Math.max(10, Math.min(90, ((e.clientX - rect.left) / rect.width) * 100));
    const y = Math.max(46, Math.min(88, ((e.clientY - rect.top) / rect.height) * 100));
    updateApartmentState(server.id, { selfPos: { x, y }, selfSeat: null });
  };

  const sitAtSeat = (seat: (typeof SEATS)[number], e: React.MouseEvent) => {
    e.stopPropagation();
    updateApartmentState(server.id, {
      selfPos: { x: seat.x, y: seat.y },
      selfSeat: seat.label,
    });
  };

  const triggerEmote = (emoji: string) => {
    setSelfEmote(emoji);
    window.setTimeout(() => setSelfEmote((cur) => (cur === emoji ? null : cur)), 2600);
  };

  const handleAddNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteDraft.trim()) return;
    addApartmentNote(server.id, {
      authorName: selfMember.displayName,
      authorUid: selfMember.uid,
      text: noteDraft.trim().slice(0, 120),
      color: noteColor,
    });
    setNoteDraft('');
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Pixel Apartment Hangout"
      onClick={onClose}
      className="fixed inset-0 z-[130] flex items-center justify-center bg-[#0B0D14]/80 p-3 backdrop-blur-sm sm:p-5"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="ink-card flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-3xl bg-[#ECEEFF] dark:bg-[#16192A]"
      >
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-[#11131C] bg-white px-4 py-3 dark:border-[#323958] dark:bg-[#1B1F33]">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl border-2 border-[#11131C] bg-[#FF6B9E] text-[#11131C] shadow-[2px_2px_0_#11131C]">
              <Home className="h-5 w-5" />
            </span>
            <div>
              <h2 className="font-display text-base font-extrabold text-[#11131C] dark:text-white">
                {server.name} · Pixel Apartment
              </h2>
              <p className="text-[11px] font-semibold text-[#64748B] dark:text-[#94A3B8]">
                Click the floor or use WASD / Arrows to walk · Click a couch to sit · {roomGuests.length + 1} hanging out
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {EMOTES.map((em) => (
              <button
                key={em}
                type="button"
                onClick={() => triggerEmote(em)}
                title={`Pop ${em}`}
                className="flex h-8 w-8 items-center justify-center rounded-xl border-2 border-[#11131C] bg-[#FEF08A] text-sm shadow-[1.5px_1.5px_0_#11131C] transition hover:-translate-y-0.5 dark:border-[#353D5E] dark:bg-[#242A42]"
              >
                {em}
              </button>
            ))}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close apartment"
              className="ml-1 flex h-8 w-8 items-center justify-center rounded-xl border-2 border-[#11131C] bg-[#F43F5E] text-white shadow-[1.5px_1.5px_0_#11131C]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden lg:flex-row">
          {/* Interactive 2D Pixel Room Canvas */}
          <div className="relative flex flex-1 flex-col p-3">
            <div
              ref={roomRef}
              onClick={handleFloorClick}
              className="relative aspect-[16/10] w-full cursor-crosshair select-none overflow-hidden rounded-2xl border-[3px] border-[#11131C] shadow-[4px_4px_0_#11131C] dark:border-[#353D5E]"
              style={{ backgroundColor: room.wallColor }}
            >
              {/* Back Wall Pixel Window */}
              <div
                className="absolute left-[14%] top-[8%] h-[26%] w-[24%] overflow-hidden rounded-xl border-[3px] border-[#11131C]"
                style={{ backgroundColor: themeMeta.sky }}
              >
                <div className="absolute right-3 top-2.5 h-6 w-6 rounded-full bg-[#FEF08A] shadow-[0_0_14px_#FEF08A]" />
                <div className="absolute inset-x-0 top-1/2 h-[3px] bg-[#11131C]" />
                <div className="absolute inset-y-0 left-1/2 w-[3px] bg-[#11131C]" />
              </div>

              {/* Fairy Lights */}
              {room.furniture.fairylights && (
                <div className="pointer-events-none absolute inset-x-4 top-2 flex justify-around">
                  {Array.from({ length: 11 }).map((_, idx) => (
                    <span
                      key={idx}
                      className="h-2.5 w-2.5 rounded-full border border-[#11131C] shadow-[0_0_8px_#FDE047]"
                      style={{
                        backgroundColor: idx % 3 === 0 ? '#FDE047' : idx % 3 === 1 ? '#FF6B9E' : '#48E58B',
                        transform: `translateY(${idx % 2 === 0 ? 0 : 6}px)`,
                      }}
                    />
                  ))}
                </div>
              )}

              {/* Wall Corkboard Notes Preview */}
              <div className="absolute right-[10%] top-[9%] grid h-[25%] w-[28%] grid-cols-2 gap-1.5 rounded-xl border-[3px] border-[#11131C] bg-[#B07D4F] p-2">
                {room.notes.slice(0, 4).map((n) => (
                  <div
                    key={n.id}
                    className="overflow-hidden rounded border border-[#11131C] p-1 text-[8px] font-extrabold leading-tight text-[#11131C] shadow-[1px_1px_0_#11131C]"
                    style={{ backgroundColor: n.color }}
                  >
                    <span className="line-clamp-2">{n.text}</span>
                  </div>
                ))}
              </div>

              {/* Floor with Checkered Pixel Grain */}
              <div
                className="absolute inset-x-0 bottom-0 top-[42%] border-t-[3px] border-[#11131C]"
                style={{
                  backgroundColor: themeMeta.floor,
                  backgroundImage:
                    'linear-gradient(90deg, rgba(17,19,28,0.08) 1px, transparent 1px), linear-gradient(rgba(17,19,28,0.08) 1px, transparent 1px)',
                  backgroundSize: '36px 24px',
                }}
              />

              {/* Cozy Rug */}
              <div
                onClick={(e) => sitAtSeat(SEATS[4], e)}
                title="Sit on rug cushion"
                className="absolute bottom-[10%] left-[24%] h-[28%] w-[44%] cursor-pointer rounded-2xl border-[3px] border-[#11131C] opacity-90 shadow-[3px_3px_0_rgba(17,19,28,0.35)]"
                style={{ backgroundColor: room.rugColor }}
              >
                <div className="h-full w-full rounded-xl border-2 border-dashed border-white/50" />
              </div>

              {/* Bookshelf */}
              {room.furniture.bookshelf && (
                <div className="pointer-events-none absolute left-[45%] top-[14%] flex h-[28%] w-[13%] flex-col justify-between rounded-t-lg border-[3px] border-[#11131C] bg-[#8D5B4C] p-1">
                  {[0, 1, 2].map((row) => (
                    <div key={row} className="flex h-[28%] items-end gap-0.5 border-b-2 border-[#11131C] pb-0.5">
                      <span className="h-[85%] w-2 rounded-t-xs bg-[#FDE047] border border-[#11131C]" />
                      <span className="h-full w-2.5 rounded-t-xs bg-[#48E58B] border border-[#11131C]" />
                      <span className="h-[75%] w-2 rounded-t-xs bg-[#4B55F6] border border-[#11131C]" />
                      <span className="h-[90%] w-2 rounded-t-xs bg-[#FF6B9E] border border-[#11131C]" />
                    </div>
                  ))}
                </div>
              )}

              {/* Sofa / Couch (clickable seats!) */}
              {room.furniture.couch && (
                <div className="absolute left-[20%] top-[46%] flex h-[20%] w-[36%] items-end">
                  <div className="relative h-full w-full rounded-2xl border-[3px] border-[#11131C] bg-[#4B55F6] shadow-[3px_3px_0_#11131C]">
                    <div className="absolute inset-x-2 top-1.5 h-[42%] rounded-xl border-2 border-[#11131C] bg-[#6366F1]" />
                    <div className="absolute inset-x-2 bottom-2 grid h-[38%] grid-cols-3 gap-1">
                      {SEATS.slice(0, 3).map((seat) => (
                        <button
                          key={seat.id}
                          type="button"
                          onClick={(e) => sitAtSeat(seat, e)}
                          title={`Sit: ${seat.label}`}
                          className="cursor-pointer rounded-lg border-2 border-[#11131C] bg-[#818CF8] transition hover:bg-[#FDE047]"
                        />
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* Glow Lamp */}
              {room.furniture.lamp && (
                <div className="pointer-events-none absolute left-[10%] top-[32%] flex flex-col items-center">
                  <div className="h-8 w-10 rounded-t-full border-[3px] border-[#11131C] bg-[#FDE047] shadow-[0_0_24px_rgba(253,224,71,0.75)]" />
                  <div className="h-14 w-2 bg-[#11131C]" />
                  <div className="h-2.5 w-8 rounded-full border-2 border-[#11131C] bg-[#475569]" />
                </div>
              )}

              {/* Bonsai Plant */}
              {room.furniture.plant && (
                <div className="pointer-events-none absolute bottom-[12%] left-[8%] flex flex-col items-center">
                  <span className="text-3xl drop-shadow-[2px_2px_0_#11131C]">🪴</span>
                </div>
              )}

              {/* Arcade Cabinet */}
              {room.furniture.arcade && (
                <div className="pointer-events-none absolute right-[10%] top-[30%] flex flex-col items-center">
                  <div className="flex h-20 w-12 flex-col items-center rounded-t-xl border-[3px] border-[#11131C] bg-[#1E1B4B] p-1 shadow-[3px_3px_0_#11131C]">
                    <div className="h-7 w-full rounded border-2 border-[#11131C] bg-[#48E58B] text-center font-mono text-[6px] font-black leading-6 text-[#11131C]">
                      PLAY
                    </div>
                    <div className="mt-1.5 flex gap-1">
                      <span className="h-2 w-2 rounded-full bg-[#FF6B9E]" />
                      <span className="h-2 w-2 rounded-full bg-[#FDE047]" />
                    </div>
                  </div>
                </div>
              )}

              {/* Interactive Jukebox */}
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  updateApartmentState(server.id, { jukeboxPlaying: !room.jukeboxPlaying });
                  setSideTab('jukebox');
                }}
                title="Click to toggle Jukebox"
                className="absolute right-[24%] top-[33%] flex h-16 w-12 cursor-pointer flex-col items-center justify-between rounded-t-full border-[3px] border-[#11131C] bg-[#F43F5E] p-1.5 shadow-[3px_3px_0_#11131C] transition hover:-translate-y-0.5"
              >
                <Disc3
                  className={`h-5 w-5 text-[#FDE047] ${room.jukeboxPlaying ? 'animate-spin' : ''}`}
                />
                <span className="rounded bg-[#11131C] px-1 font-mono text-[6px] font-black text-white">
                  {room.jukeboxPlaying ? 'ON' : 'OFF'}
                </span>
              </button>

              {/* Beanbag seat */}
              <button
                type="button"
                onClick={(e) => sitAtSeat(SEATS[3], e)}
                title="Sit on Beanbag"
                className="absolute bottom-[16%] right-[19%] h-12 w-16 cursor-pointer rounded-[45%] border-[3px] border-[#11131C] bg-[#FDE047] shadow-[3px_3px_0_#11131C] transition hover:scale-105"
              />

              {/* Sleepy Cat */}
              {room.furniture.catbed && (
                <div className="pointer-events-none absolute bottom-[10%] right-[8%] flex flex-col items-center">
                  <span className="rounded-full border-2 border-[#11131C] bg-[#FBCFE8] px-2 py-0.5 text-xl shadow-[2px_2px_0_#11131C]">
                    🐱
                  </span>
                </div>
              )}

              {/* Visiting Friends */}
              {roomGuests.map(({ member, x, y, seat }) => (
                <div
                  key={member.uid}
                  className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center transition-all duration-500"
                  style={{ left: `${x}%`, top: `${y}%` }}
                >
                  <span className="mb-0.5 rounded-full border border-[#11131C] bg-white px-1.5 py-0.2 text-[9px] font-extrabold text-[#11131C] shadow-[1px_1px_0_#11131C]">
                    {member.displayName}
                    {seat ? ` · ${seat}` : ''}
                  </span>
                  <DecoratedAvatar
                    src={member.avatar}
                    alt={member.displayName}
                    decorationId={member.avatarDecoration}
                    sizeClass="h-9 w-9"
                    imgClassName="border-2 border-[#11131C] bg-white shadow-[2px_2px_0_#11131C]"
                  />
                </div>
              ))}

              {/* Self Controllable Avatar */}
              <div
                className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center transition-all duration-200 ease-out"
                style={{ left: `${room.selfPos.x}%`, top: `${room.selfPos.y}%`, zIndex: 20 }}
              >
                {selfEmote && (
                  <span className="mb-0.5 animate-bounce rounded-full border-2 border-[#11131C] bg-white px-2 py-0.5 text-base shadow-[2px_2px_0_#11131C]">
                    {selfEmote}
                  </span>
                )}
                <span className="mb-0.5 rounded-full border-2 border-[#11131C] bg-[#48E58B] px-2 py-0.5 text-[9px] font-black text-[#11131C] shadow-[1px_1px_0_#11131C]">
                  You{room.selfSeat ? ` · ${room.selfSeat}` : ''}
                </span>
                <DecoratedAvatar
                  src={selfMember.avatar}
                  alt={selfMember.displayName}
                  decorationId={selfMember.avatarDecoration}
                  sizeClass="h-11 w-11"
                  imgClassName="border-[3px] border-[#11131C] bg-white shadow-[3px_3px_0_#11131C]"
                />
              </div>
            </div>

            {/* Bottom Now Playing Jukebox Bar */}
            <div className="mt-2.5 flex items-center justify-between gap-2 rounded-2xl border-2 border-[#11131C] bg-white px-3.5 py-2 shadow-[2px_2px_0_#11131C] dark:border-[#323958] dark:bg-[#1B1F33]">
              <div className="flex min-w-0 items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => updateApartmentState(server.id, { jukeboxPlaying: !room.jukeboxPlaying })}
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border-2 border-[#11131C] bg-[#48E58B] text-[#11131C] shadow-[1.5px_1.5px_0_#11131C]"
                >
                  {room.jukeboxPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                </button>
                <div className="min-w-0">
                  <p className="truncate font-display text-xs font-extrabold text-[#11131C] dark:text-white">
                    Jukebox: {activeTrack.title}
                  </p>
                  <p className="text-[10px] font-bold text-[#64748B]">
                    {room.jukeboxPlaying ? `Playing ambient loop · ${activeTrack.bpm} BPM` : 'Paused · Click Play to spin'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setJukeboxMuted((m) => !m)}
                aria-label={jukeboxMuted ? 'Unmute jukebox' : 'Mute jukebox'}
                className="flex h-8 w-8 items-center justify-center rounded-xl border-2 border-[#11131C] bg-[#ECEEFF] text-[#11131C] dark:border-[#353D5E] dark:bg-[#242A42] dark:text-white"
              >
                {jukeboxMuted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
              </button>
            </div>
          </div>

          {/* Right Controls Sidebar */}
          <div className="flex w-full shrink-0 flex-col border-t-2 border-[#11131C] bg-white dark:border-[#323958] dark:bg-[#1B1F33] lg:w-72 lg:border-l-2 lg:border-t-0">
            <div className="grid grid-cols-3 border-b-2 border-[#11131C] dark:border-[#323958]">
              {[
                { id: 'notes' as const, label: 'Notes', icon: StickyNote },
                { id: 'jukebox' as const, label: 'Jukebox', icon: Disc3 },
                { id: 'decor' as const, label: 'Decor', icon: Palette },
              ].map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setSideTab(id)}
                  className={`flex items-center justify-center gap-1 py-2.5 text-xs font-extrabold transition ${
                    sideTab === id
                      ? 'bg-[#4B55F6] text-white'
                      : 'text-[#4B5270] hover:bg-[#ECEEFF] dark:text-[#94A3B8] dark:hover:bg-[#242A42]'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{label}</span>
                </button>
              ))}
            </div>

            <div className="flex-1 overflow-y-auto p-3">
              {sideTab === 'notes' && (
                <div className="space-y-3">
                  <form onSubmit={handleAddNote} className="space-y-2">
                    <textarea
                      rows={2}
                      maxLength={120}
                      value={noteDraft}
                      onChange={(e) => setNoteDraft(e.target.value)}
                      placeholder="Drop a sticky note on the wall..."
                      className="w-full rounded-xl border-2 border-[#11131C] bg-[#F5F6FF] p-2 text-xs font-semibold text-[#11131C] focus:outline-none dark:border-[#353D5E] dark:bg-[#111524] dark:text-white"
                    />
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex gap-1">
                        {NOTE_COLORS.map((c) => (
                          <button
                            key={c}
                            type="button"
                            onClick={() => setNoteColor(c)}
                            className={`h-5 w-5 rounded-full border-2 border-[#11131C] ${
                              noteColor === c ? 'scale-110 ring-2 ring-[#4B55F6]' : ''
                            }`}
                            style={{ backgroundColor: c }}
                          />
                        ))}
                      </div>
                      <button
                        type="submit"
                        className="ink-btn inline-flex items-center gap-1 rounded-lg bg-[#48E58B] px-2.5 py-1 text-[11px] font-extrabold text-[#11131C]"
                      >
                        <Send className="h-3 w-3" />
                        Pin Note
                      </button>
                    </div>
                  </form>

                  <div className="space-y-2">
                    {room.notes.map((n) => (
                      <div
                        key={n.id}
                        className="rounded-xl border-2 border-[#11131C] p-2.5 text-[#11131C] shadow-[2px_2px_0_#11131C]"
                        style={{ backgroundColor: n.color }}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[10px] font-black">{n.authorName}</span>
                          <button
                            type="button"
                            onClick={() => deleteApartmentNote(server.id, n.id)}
                            aria-label="Delete note"
                            className="rounded p-0.5 hover:bg-black/10"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>
                        <p className="mt-1 text-xs font-bold leading-snug">{n.text}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {sideTab === 'jukebox' && (
                <div className="space-y-2">
                  <p className="text-[11px] font-bold text-[#64748B] dark:text-[#94A3B8]">
                    Pick an ambient synth vinyl to spin for the room:
                  </p>
                  {JUKEBOX_TRACKS.map((tr) => {
                    const active = room.activeJukeboxId === tr.id;
                    return (
                      <button
                        key={tr.id}
                        type="button"
                        onClick={() =>
                          updateApartmentState(server.id, {
                            activeJukeboxId: tr.id,
                            jukeboxPlaying: true,
                          })
                        }
                        className={`flex w-full items-center justify-between gap-2 rounded-xl border-2 border-[#11131C] px-3 py-2.5 text-left transition shadow-[2px_2px_0_#11131C] ${
                          active
                            ? 'bg-[#11131C] text-white'
                            : 'bg-[#ECEEFF] text-[#11131C] hover:bg-white dark:border-[#353D5E] dark:bg-[#242A42] dark:text-white'
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          <span
                            className="flex h-7 w-7 items-center justify-center rounded-lg border border-[#11131C]"
                            style={{ backgroundColor: tr.color }}
                          >
                            <Disc3 className="h-4 w-4 text-[#11131C]" />
                          </span>
                          <div>
                            <p className="text-xs font-extrabold">{tr.title}</p>
                            <p className="font-mono text-[10px] opacity-75">{tr.bpm} BPM</p>
                          </div>
                        </div>
                        {active && room.jukeboxPlaying ? (
                          <span className="rounded-full bg-[#48E58B] px-1.5 py-0.5 text-[9px] font-black text-[#11131C]">
                            LIVE
                          </span>
                        ) : (
                          <Plus className="h-3.5 w-3.5 opacity-60" />
                        )}
                      </button>
                    );
                  })}
                </div>
              )}

              {sideTab === 'decor' && (
                <div className="space-y-4">
                  <div>
                    <p className="mb-1.5 font-mono text-[10px] font-black uppercase text-[#64748B]">
                      Room Theme
                    </p>
                    <div className="grid grid-cols-2 gap-1.5">
                      {(Object.keys(DEFAULT_APARTMENT_THEME_META) as ApartmentThemeId[]).map((tid) => {
                        const meta = DEFAULT_APARTMENT_THEME_META[tid];
                        const picked = room.theme === tid;
                        return (
                          <button
                            key={tid}
                            type="button"
                            onClick={() =>
                              updateApartmentState(server.id, {
                                theme: tid,
                                wallColor: meta.wall,
                                rugColor: meta.rug,
                              })
                            }
                            className={`rounded-xl border-2 border-[#11131C] px-2 py-2 text-xs font-extrabold shadow-[2px_2px_0_#11131C] ${
                              picked
                                ? 'bg-[#48E58B] text-[#11131C]'
                                : 'bg-[#ECEEFF] text-[#11131C] dark:border-[#353D5E] dark:bg-[#242A42] dark:text-white'
                            }`}
                          >
                            {meta.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <p className="mb-1.5 font-mono text-[10px] font-black uppercase text-[#64748B]">
                      Furniture & Props
                    </p>
                    <div className="space-y-1.5">
                      {FURNITURE_OPTIONS.map((f) => {
                        const enabled = room.furniture[f.key];
                        return (
                          <button
                            key={f.key}
                            type="button"
                            onClick={() =>
                              updateApartmentState(server.id, {
                                furniture: { ...room.furniture, [f.key]: !enabled },
                              })
                            }
                            className={`flex w-full items-center justify-between rounded-xl border-2 border-[#11131C] px-3 py-1.5 text-xs font-bold ${
                              enabled
                                ? 'bg-[#FEF08A] text-[#11131C]'
                                : 'bg-[#ECEEFF] text-[#64748B] opacity-70 dark:border-[#353D5E] dark:bg-[#242A42]'
                            }`}
                          >
                            <span>
                              {f.emoji} {f.label}
                            </span>
                            <span className="font-mono text-[10px] font-black">
                              {enabled ? 'ON' : 'OFF'}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
