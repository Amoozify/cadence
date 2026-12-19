import React, { useEffect, useState } from 'react';
import { Mic, MicOff, MonitorUp, Radio, Volume2 } from 'lucide-react';
import { CARTOON_AVATAR_PRESETS } from '../utils/onboardingValidation';

interface VoiceParticipant {
  id: string;
  name: string;
  handle: string;
  role: string;
  avatar: string;
  initials: string;
  accentHex: string;
  bubbleBg: string;
  line: string;
  isMutedListener?: boolean;
  isScreenSharing?: boolean;
  tileOffsetClass: string;
}

const PARTICIPANTS: VoiceParticipant[] = [
  {
    id: 'toon-1',
    name: 'Alex',
    handle: '@alex',
    role: 'Host',
    avatar: CARTOON_AVATAR_PRESETS[0]?.image ?? '',
    initials: 'AX',
    accentHex: '#818CF8',
    bubbleBg: 'bg-[#EEF2FF] text-[#11131C]',
    line: 'Yo everyone, hopping into the lounge—put on some lofi!',
    isScreenSharing: true,
    tileOffsetClass: 'lg:translate-y-4',
  },
  {
    id: 'toon-2',
    name: 'Elena',
    handle: '@elena',
    role: 'Artist',
    avatar: CARTOON_AVATAR_PRESETS[1]?.image ?? '',
    initials: 'EL',
    accentHex: '#48E58B',
    bubbleBg: 'bg-[#DCFCE7] text-[#11131C]',
    line: 'Just finished sketching the new frame pack, check my screen!',
    tileOffsetClass: 'lg:-translate-y-2',
  },
  {
    id: 'toon-3',
    name: 'Marcus',
    handle: '@marcus',
    role: 'DJ',
    avatar: CARTOON_AVATAR_PRESETS[2]?.image ?? '',
    initials: 'MR',
    accentHex: '#FDE047',
    bubbleBg: 'bg-[#FEF9C3] text-[#11131C]',
    line: 'Running /play hiphop on the 24/7 bot right now.',
    tileOffsetClass: 'lg:-translate-y-5',
  },
  {
    id: 'toon-4',
    name: 'Sora',
    handle: '@sora',
    role: 'Dev',
    avatar: CARTOON_AVATAR_PRESETS[3]?.image ?? '',
    initials: 'SR',
    accentHex: '#FB923C',
    bubbleBg: 'bg-[#FFEDD5] text-[#11131C]',
    line: 'Audio is super crisp today—ready for the next match?',
    tileOffsetClass: 'lg:-translate-y-2',
  },
  {
    id: 'toon-5',
    name: 'Liam',
    handle: '@liam',
    role: 'Mod',
    avatar: CARTOON_AVATAR_PRESETS[4]?.image ?? '',
    initials: 'LK',
    accentHex: '#38BDF8',
    bubbleBg: 'bg-[#E0F2FE] text-[#11131C]',
    line: 'Drop a reaction in chat if you want a Vcoin gift round!',
    isMutedListener: true,
    tileOffsetClass: 'lg:translate-y-4',
  },
];

const EQ_HEIGHTS = [10, 18, 13, 22, 15, 20, 12, 17, 9, 16];

export const AnimatedHeroScene: React.FC = () => {
  const [activeId, setActiveId] = useState<string>(PARTICIPANTS[2].id);
  const [isPausedAuto, setIsPausedAuto] = useState(false);
  const [failedAvatars, setFailedAvatars] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (isPausedAuto) return;
    const timer = window.setInterval(() => {
      setActiveId((prev) => {
        const idx = PARTICIPANTS.findIndex((p) => p.id === prev);
        const nextIdx = (idx + 1) % PARTICIPANTS.length;
        return PARTICIPANTS[nextIdx].id;
      });
    }, 3400);
    return () => window.clearInterval(timer);
  }, [isPausedAuto]);

  const activeSpeaker =
    PARTICIPANTS.find((p) => p.id === activeId) ?? PARTICIPANTS[0];

  const handleSelect = (id: string) => {
    setActiveId(id);
    setIsPausedAuto(true);
  };

  return (
    <div
      className="relative w-full select-none overflow-hidden bg-[#181D31] text-[#F1F4FF]"
      onMouseLeave={() => setIsPausedAuto(false)}
      role="region"
      aria-label="Live voice hangout preview with five friends talking together"
    >
      {/* Subtle studio dot grid backdrop */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-[0.16]"
        style={{
          backgroundImage:
            'radial-gradient(circle at 1px 1px, #A5AEFF 1px, transparent 0)',
          backgroundSize: '26px 26px',
        }}
      />

      {/* Soft ambient light behind active stage */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-10 mx-auto h-56 w-3/4 rounded-full opacity-20 blur-3xl transition-colors duration-300"
        style={{ backgroundColor: activeSpeaker.accentHex }}
      />

      <div className="relative z-10 flex min-h-[380px] flex-col justify-between p-5 sm:min-h-[420px] sm:p-7">
        {/* Subtle room metadata row */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-[#B8C1E6]">
          <div className="flex items-center gap-2">
            <Volume2 className="h-4 w-4 text-[#48E58B]" />
            <span className="font-display text-sm font-extrabold text-white">
              General Lounge
            </span>
            <span aria-hidden="true" className="text-[#56608A]">
              ·
            </span>
            <span className="tabular-nums text-[#9AA5D1]">
              {PARTICIPANTS.length} in voice
            </span>
          </div>

          <div className="flex items-center gap-2 text-[#9AA5D1]">
            <Radio className="h-3.5 w-3.5 text-[#48E58B]" />
            <span>Lo-Fi Bot spinning</span>
          </div>
        </div>

        {/* Active conversation speech bubble stage */}
        <div className="mt-5 flex min-h-[60px] items-center justify-center px-2">
          <div
            key={activeSpeaker.id}
            className={`relative max-w-xl rounded-2xl border-2 border-[#11131C] px-4 py-2.5 text-center text-sm font-bold shadow-[3px_3px_0px_#06070C] transition-transform duration-200 sm:text-[15px] ${activeSpeaker.bubbleBg}`}
          >
            <span className="mr-1.5 font-display font-extrabold text-[#4B55F6]">
              {activeSpeaker.name}:
            </span>
            <span>&ldquo;{activeSpeaker.line}&rdquo;</span>
          </div>
        </div>

        {/* 5 Character Voice Stage */}
        <div className="my-6 grid grid-cols-2 items-center gap-4 sm:grid-cols-3 lg:grid-cols-5 lg:gap-5">
          {PARTICIPANTS.map((person) => {
            const isSpeaking = person.id === activeSpeaker.id;
            const showFallback = !person.avatar || failedAvatars[person.id];

            return (
              <button
                key={person.id}
                type="button"
                aria-pressed={isSpeaking}
                aria-label={`Pass the mic to ${person.name}`}
                onClick={() => handleSelect(person.id)}
                onMouseEnter={() => handleSelect(person.id)}
                className={`group relative flex flex-col items-center rounded-2xl border-2 p-3.5 text-center transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#48E58B] sm:p-4 ${
                  person.tileOffsetClass
                } ${
                  isSpeaking
                    ? 'z-20 -translate-y-1.5 scale-[1.04] border-[#48E58B] bg-[#252C48] shadow-[4px_4px_0px_#06070C]'
                    : 'border-[#323A5C] bg-[#1E243B]/90 opacity-90 shadow-[2px_2px_0px_#0B0E18] hover:-translate-y-0.5 hover:border-[#6B77B5] hover:opacity-100'
                }`}
              >
                {/* Avatar circle with live speaking ring */}
                <div className="relative">
                  {isSpeaking && (
                    <span
                      aria-hidden="true"
                      className="anim-ring pointer-events-none absolute -inset-2 rounded-full border-2 border-[#48E58B]/75"
                    />
                  )}
                  <div
                    className={`relative h-20 w-20 overflow-hidden rounded-full border-[3px] transition-transform duration-200 sm:h-24 sm:w-24 ${
                      isSpeaking
                        ? 'anim-bob border-[#48E58B] shadow-[0_0_0_3px_rgba(72,229,139,0.22)]'
                        : 'border-[#11131C] group-hover:scale-[1.03]'
                    }`}
                    style={{ backgroundColor: person.accentHex }}
                  >
                    {showFallback ? (
                      <div className="flex h-full w-full items-center justify-center font-display text-2xl font-extrabold text-[#11131C]">
                        {person.initials}
                      </div>
                    ) : (
                      <img
                        src={person.avatar}
                        alt={`${person.name} cartoon avatar`}
                        referrerPolicy="no-referrer"
                        onError={() =>
                          setFailedAvatars((prev) => ({
                            ...prev,
                            [person.id]: true,
                          }))
                        }
                        className="h-full w-full object-cover"
                      />
                    )}
                  </div>

                  {/* Functional mic / live indicator */}
                  <span
                    className={`absolute -right-0.5 -bottom-0.5 flex h-7 w-7 items-center justify-center rounded-full border-2 border-[#11131C] shadow-[1px_1px_0px_#06070C] ${
                      isSpeaking
                        ? 'bg-[#48E58B] text-[#11131C]'
                        : person.isMutedListener
                          ? 'bg-[#FB7185] text-[#11131C]'
                          : 'bg-[#2C3454] text-[#CBD3F2]'
                    }`}
                  >
                    {isSpeaking ? (
                      <Mic className="h-3.5 w-3.5" />
                    ) : person.isMutedListener ? (
                      <MicOff className="h-3.5 w-3.5" />
                    ) : (
                      <Mic className="h-3.5 w-3.5" />
                    )}
                  </span>
                </div>

                {/* Character name & role */}
                <div className="mt-3 flex flex-col items-center gap-0.5">
                  <span className="whitespace-nowrap font-display text-sm font-extrabold text-white">
                    {person.name}
                  </span>
                  <span className="whitespace-nowrap text-[11px] font-semibold text-[#9AA5D1]">
                    {isSpeaking
                      ? 'Speaking'
                      : person.isScreenSharing
                        ? 'Sharing'
                        : person.isMutedListener
                          ? 'Muted'
                          : person.role}
                  </span>
                </div>

                {/* Compact equalizer strip for active speaker */}
                <div className="mt-2 flex h-4 items-end justify-center gap-1">
                  {isSpeaking ? (
                    [0, 1, 2, 3, 4].map((idx) => (
                      <span
                        key={idx}
                        className="anim-wave-bar w-1 rounded-full bg-[#48E58B]"
                        style={{
                          height: `${8 + (idx % 3) * 4}px`,
                          animationDelay: `${idx * 0.12}s`,
                        }}
                      />
                    ))
                  ) : person.isScreenSharing ? (
                    <span className="inline-flex items-center gap-1 text-[10px] font-bold text-[#A5AEFF]">
                      <MonitorUp className="h-3 w-3" />
                      <span>Live</span>
                    </span>
                  ) : (
                    <span className="h-1 w-8 rounded-full bg-[#323A5C]" />
                  )}
                </div>
              </button>
            );
          })}
        </div>

        {/* Bottom live waveform & interactive speaker selector */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
          <div className="flex items-center gap-2.5">
            <div className="flex h-6 items-end gap-1" aria-hidden="true">
              {EQ_HEIGHTS.map((h, i) => (
                <span
                  key={i}
                  className="anim-wave-bar w-1 rounded-full"
                  style={{
                    height: `${h}px`,
                    backgroundColor:
                      i % 2 === 0 ? '#48E58B' : activeSpeaker.accentHex,
                    animationDelay: `${i * 0.09}s`,
                  }}
                />
              ))}
            </div>
            <span className="text-xs font-bold text-[#CBD3F2]">
              {activeSpeaker.name} has the mic
            </span>
          </div>

          <div
            role="group"
            aria-label="Choose speaking character"
            className="flex flex-wrap items-center gap-1 rounded-xl border-2 border-[#323A5C] bg-[#131728] p-1"
          >
            {PARTICIPANTS.map((person) => {
              const active = person.id === activeSpeaker.id;
              return (
                <button
                  key={person.id}
                  type="button"
                  onClick={() => handleSelect(person.id)}
                  className={`shrink-0 whitespace-nowrap rounded-lg px-2.5 py-1 text-[11px] font-extrabold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#48E58B] ${
                    active
                      ? 'bg-[#48E58B] text-[#11131C]'
                      : 'text-[#B8C1E6] hover:bg-[#242B46] hover:text-white'
                  }`}
                >
                  {person.name}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
