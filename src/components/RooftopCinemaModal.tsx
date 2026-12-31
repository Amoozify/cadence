import React, { useMemo, useState } from 'react';
import {
  Clapperboard,
  Film,
  Moon,
  Pause,
  Play,
  Sparkles,
  Sun,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { DiscordServer, MemberPresence } from '../types/voice';
import { DecoratedAvatar } from './AvatarDecorationFrame';

const SCREEN_PRESETS = [
  {
    id: 'midnight_drive',
    title: 'Starlight Synth Odyssey',
    genre: 'Ambient Sci-Fi Short',
    duration: '12:40',
    gradient: 'linear-gradient(135deg, #0f172a 0%, #312e81 42%, #be185d 78%, #f59e0b 100%)',
    quote: '“Under a million tiny pixels, the city never really sleeps.”',
  },
  {
    id: 'rainy_rooftop',
    title: 'Midnight Ramen Club',
    genre: 'Cozy Slice of Life',
    duration: '08:15',
    gradient: 'linear-gradient(135deg, #09203f 0%, #537895 50%, #f43f5e 100%)',
    quote: '“Warm broth, neon reflections, and old friends on the terrace.”',
  },
  {
    id: 'horizon_run',
    title: 'Sunset Horizon Drift',
    genre: 'Retro Anime Loop',
    duration: '15:00',
    gradient: 'linear-gradient(135deg, #1a1033 0%, #6d28d9 45%, #ec4899 75%, #fde047 100%)',
    quote: '“Hold onto the dusk before the credits start rolling.”',
  },
];

const BLANKET_SEATS = [
  { id: 'front_left', label: 'Plaid Blanket L', color: '#FF6B9E', x: 22, y: 78 },
  { id: 'front_mid', label: 'Golden Blanket', color: '#FDE047', x: 50, y: 80 },
  { id: 'front_right', label: 'Mint Blanket R', color: '#48E58B', x: 78, y: 78 },
  { id: 'back_left', label: 'Indigo Quilt', color: '#818CF8', x: 35, y: 69 },
  { id: 'back_right', label: 'Coral Rug', color: '#FB923C', x: 65, y: 69 },
];

const SNACKS = ['🍿', '🥤', '🧣', '✨', '🍕', '❤️'];

const SKYLINE_BUILDINGS = [
  { w: 7, h: 34, left: 0, wins: 6 },
  { w: 8, h: 52, left: 6, wins: 10 },
  { w: 6, h: 28, left: 13, wins: 4 },
  { w: 9, h: 62, left: 18, wins: 12 },
  { w: 7, h: 40, left: 26, wins: 8 },
  { w: 10, h: 48, left: 32, wins: 9 },
  { w: 6, h: 30, left: 41, wins: 5 },
  { w: 9, h: 58, left: 46, wins: 11 },
  { w: 8, h: 36, left: 54, wins: 6 },
  { w: 11, h: 68, left: 61, wins: 14 },
  { w: 7, h: 42, left: 71, wins: 8 },
  { w: 9, h: 54, left: 77, wins: 10 },
  { w: 8, h: 38, left: 85, wins: 7 },
  { w: 10, h: 50, left: 92, wins: 9 },
];

interface RooftopCinemaModalProps {
  server: DiscordServer;
  selfMember: MemberPresence;
  members: MemberPresence[];
  onClose: () => void;
}

export const RooftopCinemaModal: React.FC<RooftopCinemaModalProps> = ({
  server,
  selfMember,
  members,
  onClose,
}) => {
  const [activeReelId, setActiveReelId] = useState(SCREEN_PRESETS[0].id);
  const [customVideoUrl, setCustomVideoUrl] = useState('');
  const [loadedVideoUrl, setLoadedVideoUrl] = useState('');
  const [isPlaying, setIsPlaying] = useState(true);
  const [isMuted, setIsMuted] = useState(false);
  const [lightsDimmed, setLightsDimmed] = useState(true);
  const [selfSeatId, setSelfSeatId] = useState(BLANKET_SEATS[1].id);
  const [floatingSnacks, setFloatingSnacks] = useState<Array<{ id: string; emoji: string; left: number }>>([]);

  const activeReel = SCREEN_PRESETS.find((r) => r.id === activeReelId) ?? SCREEN_PRESETS[0];

  const stars = useMemo(
    () =>
      Array.from({ length: 42 }).map((_, i) => ({
        left: `${(i * 23 + 7) % 98}%`,
        top: `${(i * 17 + 5) % 44}%`,
        size: i % 5 === 0 ? 3 : 2,
        delay: `${(i % 7) * 0.45}s`,
      })),
    []
  );

  const viewers = useMemo(() => {
    const others = members
      .filter((m) => m.uid !== selfMember.uid && !m.isBot && m.status !== 'offline')
      .slice(0, 4);
    const otherSeats = BLANKET_SEATS.filter((s) => s.id !== selfSeatId);
    return others.map((m, i) => ({ member: m, seat: otherSeats[i % otherSeats.length] }));
  }, [members, selfMember.uid, selfSeatId]);

  const selfSeat = BLANKET_SEATS.find((s) => s.id === selfSeatId) ?? BLANKET_SEATS[1];

  const tossSnack = (emoji: string) => {
    const id = `snk_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`;
    setFloatingSnacks((prev) => [...prev.slice(-10), { id, emoji, left: 20 + Math.random() * 60 }]);
    window.setTimeout(() => {
      setFloatingSnacks((prev) => prev.filter((s) => s.id !== id));
    }, 2200);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Virtual Rooftop Cinema"
      onClick={onClose}
      className="fixed inset-0 z-[132] flex items-center justify-center bg-[#060711]/88 p-3 backdrop-blur-sm sm:p-5"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="ink-card flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-3xl bg-[#0D1021] text-white"
      >
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-[#2B314E] bg-[#12162B] px-4 py-3">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl border-2 border-[#11131C] bg-[#FDE047] text-[#11131C] shadow-[2px_2px_0_#000]">
              <Clapperboard className="h-5 w-5" />
            </span>
            <div>
              <h2 className="font-display text-base font-extrabold text-white">
                {server.name} · Starlight Rooftop Cinema
              </h2>
              <p className="text-[11px] font-semibold text-[#94A3B8]">
                Click any picnic blanket to switch seats · {viewers.length + 1} watching under the stars
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setLightsDimmed((v) => !v)}
              className="inline-flex h-8 items-center gap-1 rounded-xl border-2 border-[#353D5E] bg-[#1E2338] px-2.5 text-xs font-extrabold text-[#FDE047]"
            >
              {lightsDimmed ? <Moon className="h-3.5 w-3.5" /> : <Sun className="h-3.5 w-3.5" />}
              <span className="hidden sm:inline">{lightsDimmed ? 'Starlight' : 'City Glow'}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close cinema"
              className="flex h-8 w-8 items-center justify-center rounded-xl border-2 border-[#11131C] bg-[#F43F5E] text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Rooftop Scene */}
        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto p-3 sm:p-4">
          <div
            className="relative aspect-[16/9] w-full overflow-hidden rounded-2xl border-[3px] border-[#11131C] shadow-[4px_4px_0_#000]"
            style={{
              background: lightsDimmed
                ? 'linear-gradient(180deg, #06091A 0%, #141B3E 48%, #2B2455 72%, #191B2C 100%)'
                : 'linear-gradient(180deg, #1E1B4B 0%, #4C1D95 45%, #DB2777 72%, #1F2937 100%)',
            }}
          >
            {/* Twinkling Starfield */}
            {stars.map((s, idx) => (
              <span
                key={idx}
                className="vosk-star-twinkle pointer-events-none absolute rounded-full bg-white"
                style={{
                  left: s.left,
                  top: s.top,
                  width: s.size,
                  height: s.size,
                  animationDelay: s.delay,
                }}
              />
            ))}

            {/* Glowing Crescent Moon */}
            <div className="pointer-events-none absolute right-[10%] top-[8%] h-12 w-12 rounded-full bg-[#FEF08A] shadow-[0_0_32px_rgba(254,240,138,0.85)]">
              <div
                className="absolute -right-1 -top-1 h-10 w-10 rounded-full"
                style={{ backgroundColor: lightsDimmed ? '#0B0F26' : '#311E68' }}
              />
            </div>

            {/* Layered City Skyline Silhouette */}
            <div className="pointer-events-none absolute inset-x-0 bottom-[28%] h-[42%]">
              {SKYLINE_BUILDINGS.map((b, i) => (
                <div
                  key={i}
                  className="absolute bottom-0 border-x border-t border-[#1E293B]/60 bg-[#0A0D1B]"
                  style={{ left: `${b.left}%`, width: `${b.w}%`, height: `${b.h * 1.45}%` }}
                >
                  <div className="grid grid-cols-2 gap-1 p-1.5 opacity-80">
                    {Array.from({ length: Math.min(8, b.wins) }).map((_, wIdx) => (
                      <span
                        key={wIdx}
                        className="h-1.5 w-full rounded-[1px]"
                        style={{
                          backgroundColor:
                            (i + wIdx) % 4 === 0
                              ? '#FDE047'
                              : (i + wIdx) % 3 === 0
                              ? '#38BDF8'
                              : 'rgba(255,255,255,0.08)',
                        }}
                      />
                    ))}
                  </div>
                </div>
              ))}
            </div>

            {/* Animated Projector Beam Cone */}
            {isPlaying && (
              <div
                className="vosk-projector-flicker pointer-events-none absolute bottom-[6%] left-1/2 h-[68%] w-[72%] -translate-x-1/2"
                style={{
                  background:
                    'linear-gradient(180deg, rgba(254,240,138,0.16) 0%, rgba(255,255,255,0.05) 70%, rgba(255,255,255,0) 100%)',
                  clipPath: 'polygon(14% 0%, 86% 0%, 54% 100%, 46% 100%)',
                }}
              />
            )}

            {/* Giant Rooftop Theater Screen */}
            <div className="absolute left-1/2 top-[11%] flex aspect-[16/8.6] w-[62%] -translate-x-1/2 flex-col overflow-hidden rounded-xl border-[4px] border-[#11131C] bg-black shadow-[0_0_45px_rgba(75,85,246,0.45)]">
              {loadedVideoUrl ? (
                <video
                  src={loadedVideoUrl}
                  autoPlay={isPlaying}
                  muted={isMuted}
                  controls
                  loop
                  playsInline
                  className="h-full w-full object-contain"
                />
              ) : (
                <div
                  className="relative flex h-full w-full flex-col items-center justify-center p-4 text-center"
                  style={{ background: activeReel.gradient }}
                >
                  <Film className="mb-2 h-8 w-8 text-white/90 drop-shadow" />
                  <span className="rounded-full border border-white/40 bg-black/40 px-2.5 py-0.5 font-mono text-[9px] font-black uppercase tracking-widest">
                    {isPlaying ? 'NOW SCREENING' : 'PAUSED'} · {activeReel.genre}
                  </span>
                  <h3 className="mt-2 font-display text-lg font-black text-white drop-shadow sm:text-2xl">
                    {activeReel.title}
                  </h3>
                  <p className="mt-1 max-w-md text-[11px] font-semibold italic text-white/90 sm:text-xs">
                    {activeReel.quote}
                  </p>
                  <div className="mt-3 flex items-center gap-2 font-mono text-[10px] font-bold text-[#FDE047]">
                    <Sparkles className="h-3.5 w-3.5" />
                    <span>Runtime {activeReel.duration} · Rooftop Edition</span>
                  </div>
                </div>
              )}
            </div>

            {/* Rooftop Brick Terrace Floor */}
            <div
              className="absolute inset-x-0 bottom-0 top-[62%] border-t-[3px] border-[#11131C]"
              style={{
                background: 'linear-gradient(180deg, #1E2235 0%, #141726 100%)',
                backgroundImage:
                  'linear-gradient(90deg, rgba(255,255,255,0.04) 1px, transparent 1px)',
                backgroundSize: '42px 100%',
              }}
            />

            {/* Picnic Blankets (clickable seats!) */}
            {BLANKET_SEATS.map((seat) => {
              const isMine = seat.id === selfSeatId;
              return (
                <button
                  key={seat.id}
                  type="button"
                  onClick={() => setSelfSeatId(seat.id)}
                  title={`Sit on ${seat.label}`}
                  className={`absolute -translate-x-1/2 -translate-y-1/2 cursor-pointer rounded-xl border-[3px] border-[#11131C] shadow-[3px_3px_0_#000] transition hover:scale-105 ${
                    isMine ? 'ring-2 ring-white' : ''
                  }`}
                  style={{
                    left: `${seat.x}%`,
                    top: `${seat.y}%`,
                    width: '18%',
                    height: '13%',
                    backgroundColor: seat.color,
                    backgroundImage:
                      'repeating-linear-gradient(45deg, rgba(255,255,255,0.22) 0px, rgba(255,255,255,0.22) 6px, transparent 6px, transparent 12px)',
                  }}
                />
              );
            })}

            {/* Other Viewers Sitting */}
            {viewers.map(({ member, seat }) => (
              <div
                key={member.uid}
                className="pointer-events-none absolute -translate-x-1/2 -translate-y-[85%] flex flex-col items-center"
                style={{ left: `${seat.x}%`, top: `${seat.y}%` }}
              >
                <DecoratedAvatar
                  src={member.avatar}
                  alt={member.displayName}
                  decorationId={member.avatarDecoration}
                  sizeClass="h-8 w-8"
                  imgClassName="border-2 border-[#11131C] bg-white"
                />
                <span className="mt-0.5 rounded bg-black/75 px-1 text-[8px] font-bold text-white">
                  {member.displayName}
                </span>
              </div>
            ))}

            {/* Self Avatar */}
            <div
              className="pointer-events-none absolute -translate-x-1/2 -translate-y-[90%] flex flex-col items-center transition-all duration-300"
              style={{ left: `${selfSeat.x}%`, top: `${selfSeat.y}%`, zIndex: 15 }}
            >
              <DecoratedAvatar
                src={selfMember.avatar}
                alt={selfMember.displayName}
                decorationId={selfMember.avatarDecoration}
                sizeClass="h-10 w-10"
                imgClassName="border-[3px] border-[#48E58B] bg-white shadow-[0_0_12px_rgba(72,229,139,0.7)]"
              />
              <span className="mt-0.5 rounded-full bg-[#48E58B] px-1.5 text-[9px] font-black text-[#11131C]">
                You
              </span>
            </div>

            {/* Tiny Projector Booth at bottom center */}
            <div className="pointer-events-none absolute bottom-1.5 left-1/2 flex h-6 w-12 -translate-x-1/2 items-center justify-center rounded-md border-2 border-[#11131C] bg-[#334155]">
              <span className={`h-2.5 w-2.5 rounded-full ${isPlaying ? 'bg-[#FDE047] shadow-[0_0_10px_#FDE047]' : 'bg-[#64748B]'}`} />
            </div>

            {/* Floating Snack / Reaction Bursts */}
            {floatingSnacks.map((s) => (
              <span
                key={s.id}
                style={{ left: `${s.left}%`, bottom: '18%' }}
                className="vosk-reaction-rise pointer-events-none absolute -translate-x-1/2 text-3xl"
              >
                {s.emoji}
              </span>
            ))}
          </div>

          {/* Controls Deck */}
          <div className="mt-3 grid grid-cols-1 gap-3 lg:grid-cols-[1fr_auto]">
            <div className="flex flex-wrap items-center gap-2 rounded-2xl border-2 border-[#2B314E] bg-[#14182D] p-2.5">
              <button
                type="button"
                onClick={() => setIsPlaying((v) => !v)}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border-2 border-[#11131C] bg-[#48E58B] px-3 text-xs font-extrabold text-[#11131C]"
              >
                {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                <span>{isPlaying ? 'Pause' : 'Play'}</span>
              </button>
              <button
                type="button"
                onClick={() => setIsMuted((v) => !v)}
                className="flex h-9 w-9 items-center justify-center rounded-xl border-2 border-[#353D5E] bg-[#1E2338] text-white"
              >
                {isMuted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
              </button>
              {SCREEN_PRESETS.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => {
                    setLoadedVideoUrl('');
                    setActiveReelId(r.id);
                    setIsPlaying(true);
                  }}
                  className={`rounded-xl border px-2.5 py-1.5 text-[11px] font-extrabold transition ${
                    activeReelId === r.id && !loadedVideoUrl
                      ? 'border-[#FDE047] bg-[#FDE047] text-[#11131C]'
                      : 'border-[#353D5E] bg-[#1E2338] text-[#CBD3F2] hover:text-white'
                  }`}
                >
                  {r.title}
                </button>
              ))}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (customVideoUrl.trim()) {
                    setLoadedVideoUrl(customVideoUrl.trim());
                    setIsPlaying(true);
                  }
                }}
                className="flex min-w-[200px] flex-1 items-center gap-1.5"
              >
                <input
                  value={customVideoUrl}
                  onChange={(e) => setCustomVideoUrl(e.target.value)}
                  placeholder="Paste direct .mp4 / .webm / .mkv URL..."
                  className="h-9 min-w-0 flex-1 rounded-xl border border-[#353D5E] bg-[#0B0E1D] px-2.5 text-xs font-semibold text-white placeholder-[#64748B] focus:border-[#48E58B] focus:outline-none"
                />
                <button
                  type="submit"
                  className="h-9 rounded-xl bg-[#4B55F6] px-3 text-[11px] font-extrabold text-white"
                >
                  Load
                </button>
              </form>
            </div>

            <div className="flex items-center justify-center gap-1.5 rounded-2xl border-2 border-[#2B314E] bg-[#14182D] px-3 py-2">
              <span className="mr-1 font-mono text-[9px] font-black uppercase text-[#94A3B8]">
                Snacks:
              </span>
              {SNACKS.map((em) => (
                <button
                  key={em}
                  type="button"
                  onClick={() => tossSnack(em)}
                  className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border border-[#353D5E] bg-[#1E2338] text-lg transition hover:-translate-y-0.5 hover:bg-[#2B3252]"
                >
                  {em}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
