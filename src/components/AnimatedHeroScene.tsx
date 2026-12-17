import React, { useEffect, useState } from 'react';

type SpeakerId = 'leo' | 'maya' | 'chloe';

const SPEAKERS: SpeakerId[] = ['maya', 'leo', 'chloe'];

export const AnimatedHeroScene: React.FC = () => {
  const [activeSpeaker, setActiveSpeaker] = useState<SpeakerId>('maya');
  const [isPausedAuto, setIsPausedAuto] = useState(false);

  useEffect(() => {
    if (isPausedAuto) return;
    const timer = window.setInterval(() => {
      setActiveSpeaker((prev) => {
        const nextIdx = (SPEAKERS.indexOf(prev) + 1) % SPEAKERS.length;
        return SPEAKERS[nextIdx];
      });
    }, 3200);
    return () => window.clearInterval(timer);
  }, [isPausedAuto]);

  const handleSelectSpeaker = (id: SpeakerId) => {
    setActiveSpeaker(id);
    setIsPausedAuto(true);
  };

  return (
    <div
      className="relative aspect-video w-full select-none overflow-hidden bg-[#BCC4FF]"
      onMouseLeave={() => setIsPausedAuto(false)}
    >
      <svg
        viewBox="0 0 800 450"
        className="h-full w-full"
        role="img"
        aria-label="Animated cartoon friends talking and laughing in a voice studio"
      >
        <defs>
          <linearGradient id="wallGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#C9D0FF" />
            <stop offset="100%" stopColor="#B0B9FF" />
          </linearGradient>
          <linearGradient id="sunsetSky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#6D72DB" />
            <stop offset="55%" stopColor="#C084FC" />
            <stop offset="100%" stopColor="#FDBA74" />
          </linearGradient>
          <linearGradient id="deskTop" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#D7DDFF" />
            <stop offset="50%" stopColor="#ECEEFF" />
            <stop offset="100%" stopColor="#CDD4FF" />
          </linearGradient>
          <linearGradient id="waveRingGrad" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#38BDF8" />
            <stop offset="50%" stopColor="#48E58B" />
            <stop offset="100%" stopColor="#38BDF8" />
          </linearGradient>
        </defs>

        {/* Studio Room Backdrop */}
        <rect x="0" y="0" width="800" height="450" fill="url(#wallGrad)" />
        {/* Floor */}
        <rect x="0" y="340" width="800" height="110" fill="#8E98E8" stroke="#11131C" strokeWidth="2.5" />
        {/* Left & Right Corner Wall Lines */}
        <line x1="158" y1="0" x2="158" y2="340" stroke="#11131C" strokeWidth="2" opacity="0.35" />
        <line x1="650" y1="0" x2="650" y2="340" stroke="#11131C" strokeWidth="2" opacity="0.35" />

        {/* Acoustic Foam Panels (Left Wall) */}
        <g transform="translate(0, 72)" opacity="0.85">
          {[0, 1, 2].map((row) =>
            [0, 1].map((col) => (
              <rect
                key={`lf-${row}-${col}`}
                x={8 + col * 24}
                y={row * 42}
                width="20"
                height="36"
                rx="3"
                fill="#7D86C7"
                stroke="#11131C"
                strokeWidth="1.8"
              />
            ))
          )}
        </g>

        {/* Acoustic Foam Panels (Right Wall) */}
        <g transform="translate(705, 58)" opacity="0.85">
          {[0, 1, 2].map((row) =>
            [0, 1, 2].map((col) => (
              <rect
                key={`rf-${row}-${col}`}
                x={col * 28}
                y={row * 42}
                width="23"
                height="36"
                rx="3"
                fill="#7D86C7"
                stroke="#11131C"
                strokeWidth="1.8"
              />
            ))
          )}
        </g>

        {/* Sunset Window */}
        <g transform="translate(476, 48)">
          <rect
            x="0"
            y="0"
            width="136"
            height="170"
            rx="4"
            fill="url(#sunsetSky)"
            stroke="#11131C"
            strokeWidth="2.5"
          />
          {/* Drifting Sunset Clouds */}
          <g className="anim-cloud">
            <ellipse cx="42" cy="48" rx="22" ry="7" fill="#FDE68A" opacity="0.55" />
            <ellipse cx="96" cy="72" rx="26" ry="8" fill="#FBCFE8" opacity="0.5" />
          </g>
          {/* City Skyline */}
          <path
            d="M2,168 L2,126 L20,126 L20,114 L38,114 L38,132 L55,132 L55,105 L78,105 L78,136 L98,136 L98,120 L118,120 L118,134 L134,134 L134,168 Z"
            fill="#434987"
            opacity="0.7"
          />
          {/* Window Mullions */}
          <line x1="68" y1="0" x2="68" y2="170" stroke="#11131C" strokeWidth="2.5" />
          <line x1="0" y1="92" x2="136" y2="92" stroke="#11131C" strokeWidth="2.5" />
          {/* Windowsill */}
          <rect x="-6" y="168" width="148" height="9" rx="2" fill="#E0E4FF" stroke="#11131C" strokeWidth="2" />
          {/* Potted Plant on Sill */}
          <g transform="translate(96, 128)" className="anim-plant">
            <path d="M12,24 C6,14 2,6 9,4 C14,10 14,18 14,24 Z" fill="#48E58B" stroke="#11131C" strokeWidth="1.8" />
            <path d="M15,24 C15,12 18,0 24,2 C26,10 20,18 17,24 Z" fill="#2BB86C" stroke="#11131C" strokeWidth="1.8" />
            <path d="M17,24 C23,14 30,8 32,12 C28,18 22,22 18,24 Z" fill="#48E58B" stroke="#11131C" strokeWidth="1.8" />
            <polygon points="7,24 27,24 24,40 10,40" fill="#FDBA74" stroke="#11131C" strokeWidth="2" />
          </g>
        </g>

        {/* Bookshelf (Left) */}
        <g transform="translate(64, 72)">
          <rect x="0" y="0" width="94" height="270" rx="3" fill="#9E7B6D" stroke="#11131C" strokeWidth="2.5" />
          {/* Shelves */}
          {[58, 128, 198].map((sy) => (
            <rect key={sy} x="4" y={sy} width="86" height="8" fill="#7D5E52" stroke="#11131C" strokeWidth="1.8" />
          ))}
          {/* Top Books */}
          <rect x="10" y="16" width="12" height="42" fill="#4B55F6" stroke="#11131C" strokeWidth="1.8" />
          <rect x="22" y="22" width="11" height="36" fill="#48E58B" stroke="#11131C" strokeWidth="1.8" />
          <rect x="33" y="14" width="14" height="44" fill="#FF7A45" stroke="#11131C" strokeWidth="1.8" />
          <rect x="52" y="26" width="12" height="32" fill="#FACC15" stroke="#11131C" strokeWidth="1.8" />
          <rect x="64" y="19" width="13" height="39" fill="#38BDF8" stroke="#11131C" strokeWidth="1.8" />
          {/* Vinyl Record Shelf */}
          <circle cx="48" cy="96" r="24" fill="#2A304A" stroke="#11131C" strokeWidth="2" />
          <circle cx="48" cy="96" r="8" fill="#FF7A45" stroke="#11131C" strokeWidth="1.5" />
          {/* Plants on Top of Bookshelf */}
          <g transform="translate(4, -44)" className="anim-plant">
            <path d="M18,28 C8,18 6,6 13,5 C19,12 20,20 20,28 Z" fill="#48E58B" stroke="#11131C" strokeWidth="1.8" />
            <path d="M22,28 C21,14 27,2 34,5 C35,14 28,22 24,28 Z" fill="#2BB86C" stroke="#11131C" strokeWidth="1.8" />
            <polygon points="11,28 33,28 30,44 14,44" fill="#F59E0B" stroke="#11131C" strokeWidth="2" />
          </g>
          <g transform="translate(48, -36)" className="anim-plant" style={{ animationDelay: '-1.5s' }}>
            <path d="M16,22 C9,12 9,2 16,2 C23,2 23,12 16,22 Z" fill="#48E58B" stroke="#11131C" strokeWidth="1.8" />
            <polygon points="8,22 26,22 23,36 11,36" fill="#E0E4FF" stroke="#11131C" strokeWidth="2" />
          </g>
        </g>

        {/* Studio Monitor & Audio Mixer (Right) */}
        <g transform="translate(656, 198)">
          {/* Monitor Screen */}
          <rect x="4" y="0" width="118" height="84" rx="5" fill="#1E243B" stroke="#11131C" strokeWidth="2.5" />
          <rect x="11" y="7" width="104" height="66" rx="2" fill="#11172B" stroke="#11131C" strokeWidth="1.5" />
          {/* Live Animated Equalizer Bars on Monitor */}
          {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((idx) => (
            <rect
              key={`eq-${idx}`}
              x={19 + idx * 9}
              y={26 + (idx % 3) * 4}
              width="5"
              height={32 - (idx % 3) * 6}
              rx="2.5"
              fill={idx % 2 === 0 ? '#48E58B' : '#38BDF8'}
              className="anim-wave-bar"
              style={{ animationDelay: `${idx * 0.11}s` }}
            />
          ))}
          {/* Mixer Console Desk */}
          <polygon points="-24,104 128,104 136,158 -36,158" fill="#5D67A8" stroke="#11131C" strokeWidth="2.5" />
          <polygon points="-14,112 114,112 119,144 -20,144" fill="#2A304A" stroke="#11131C" strokeWidth="1.8" />
          {[0, 1, 2, 3, 4].map((f) => (
            <g key={`fader-${f}`} transform={`translate(${f * 22}, 117)`}>
              <line x1="6" y1="0" x2="6" y2="22" stroke="#94A3B8" strokeWidth="2" />
              <rect x="1" y={6 + (f % 2) * 6} width="10" height="6" rx="1" fill="#48E58B" stroke="#11131C" strokeWidth="1.2" />
            </g>
          ))}
        </g>

        {/* ================= CHARACTER 1: LEO (Left - Striped Shirt, Blue Headphones) ================= */}
        <g
          transform="translate(155, 168)"
          onClick={() => handleSelectSpeaker('leo')}
          onMouseEnter={() => handleSelectSpeaker('leo')}
          className="cursor-pointer"
        >
          {/* Active Speaker Aura */}
          {activeSpeaker === 'leo' && (
            <ellipse
              cx="65"
              cy="92"
              rx="66"
              ry="74"
              fill="#38BDF8"
              opacity="0.18"
              className="anim-ring"
            />
          )}
          <g className={activeSpeaker === 'leo' ? 'anim-bob' : 'anim-bob-alt'}>
            {/* Torso */}
            <path
              d="M28,125 C28,96 102,96 102,125 L108,186 L22,186 Z"
              fill="#24344D"
              stroke="#11131C"
              strokeWidth="2.5"
            />
            {/* Stripes on Shirt */}
            <path d="M27,138 L103,138" stroke="#E2E8F0" strokeWidth="4" />
            <path d="M25,154 L105,154" stroke="#E2E8F0" strokeWidth="4" />
            <path d="M24,170 L106,170" stroke="#E2E8F0" strokeWidth="4" />
            {/* Neck */}
            <rect x="57" y="88" width="16" height="18" rx="6" fill="#F2B892" stroke="#11131C" strokeWidth="2.2" />

            {/* Waving Hand near Headphones */}
            <g className="anim-hand-wave" style={{ animationDuration: activeSpeaker === 'leo' ? '1.2s' : '2.6s' }}>
              <path
                d="M94,146 L112,110 C115,103 125,106 122,115 L106,158 Z"
                fill="#24344D"
                stroke="#11131C"
                strokeWidth="2.4"
              />
              <circle cx="117" cy="105" r="9" fill="#F2B892" stroke="#11131C" strokeWidth="2.2" />
            </g>

            {/* Left Hand Holding Headphones */}
            <g className="anim-hand-gesture">
              <path
                d="M34,132 L16,96 C14,89 23,86 27,94 L42,126 Z"
                fill="#24344D"
                stroke="#11131C"
                strokeWidth="2.4"
              />
              <circle cx="19" cy="87" r="9" fill="#F2B892" stroke="#11131C" strokeWidth="2.2" />
            </g>

            {/* Head Group */}
            <g className={activeSpeaker === 'leo' ? 'anim-head-groove' : 'anim-head-nod'}>
              {/* Headphone Band */}
              <path
                d="M27,58 C27,16 103,16 103,58"
                fill="none"
                stroke="#2563EB"
                strokeWidth="8"
                strokeLinecap="round"
              />
              <path
                d="M27,58 C27,16 103,16 103,58"
                fill="none"
                stroke="#11131C"
                strokeWidth="2.5"
                strokeLinecap="round"
              />
              {/* Face */}
              <rect x="38" y="34" width="54" height="60" rx="26" fill="#F2B892" stroke="#11131C" strokeWidth="2.5" />
              {/* Hair */}
              <path
                d="M35,54 C32,26 56,18 76,24 C92,26 98,42 93,56 C86,44 74,40 58,42 C46,43 40,48 35,54 Z"
                fill="#1E2233"
                stroke="#11131C"
                strokeWidth="2.4"
              />
              {/* Eyes (Blink) */}
              <g className="anim-blink" style={{ animationDelay: '-0.8s' }}>
                <ellipse cx="55" cy="60" rx="3.2" ry="4" fill="#11131C" />
                <ellipse cx="75" cy="60" rx="3.2" ry="4" fill="#11131C" />
              </g>
              {/* Eyebrows */}
              <path d="M49,52 Q55,49 60,52" fill="none" stroke="#11131C" strokeWidth="2.2" strokeLinecap="round" />
              <path d="M70,52 Q75,49 81,52" fill="none" stroke="#11131C" strokeWidth="2.2" strokeLinecap="round" />
              {/* Laughing / Talking Mouth */}
              {activeSpeaker === 'leo' ? (
                <ellipse
                  cx="65"
                  cy="76"
                  rx="8.5"
                  ry="6.5"
                  fill="#991B1B"
                  stroke="#11131C"
                  strokeWidth="2"
                  className="anim-talk"
                />
              ) : (
                <path
                  d="M55,74 Q65,83 75,74 Z"
                  fill="#FFFFFF"
                  stroke="#11131C"
                  strokeWidth="2"
                />
              )}
              {/* Headphone Ear Cups */}
              <rect x="24" y="49" width="14" height="28" rx="7" fill="#3B82F6" stroke="#11131C" strokeWidth="2.4" />
              <rect x="92" y="49" width="14" height="28" rx="7" fill="#3B82F6" stroke="#11131C" strokeWidth="2.4" />
            </g>
          </g>
        </g>

        {/* ================= CHARACTER 2: MAYA (Center - Orange Sweater, Curly Puffs, Cyan Headphones) ================= */}
        <g
          transform="translate(324, 134)"
          onClick={() => handleSelectSpeaker('maya')}
          onMouseEnter={() => handleSelectSpeaker('maya')}
          className="cursor-pointer"
        >
          {activeSpeaker === 'maya' && (
            <ellipse
              cx="74"
              cy="96"
              rx="74"
              ry="84"
              fill="#48E58B"
              opacity="0.18"
              className="anim-ring"
            />
          )}
          <g className={activeSpeaker === 'maya' ? 'anim-bob' : 'anim-bob-alt'}>
            {/* Curly Hair Back Puffs */}
            <circle cx="42" cy="48" r="21" fill="#181A28" stroke="#11131C" strokeWidth="2.4" />
            <circle cx="106" cy="48" r="21" fill="#181A28" stroke="#11131C" strokeWidth="2.4" />
            <circle cx="54" cy="28" r="18" fill="#181A28" stroke="#11131C" strokeWidth="2.4" />
            <circle cx="94" cy="28" r="18" fill="#181A28" stroke="#11131C" strokeWidth="2.4" />

            {/* Torso / Orange Sweater */}
            <path
              d="M36,142 C36,112 112,112 112,142 L116,220 L32,220 Z"
              fill="#FF7A45"
              stroke="#11131C"
              strokeWidth="2.5"
            />
            {/* Collar */}
            <path d="M58,118 Q74,128 90,118" fill="none" stroke="#11131C" strokeWidth="2.2" />
            {/* Neck */}
            <rect x="66" y="102" width="16" height="19" rx="6" fill="#9E6244" stroke="#11131C" strokeWidth="2.2" />

            {/* Animated Speaking / Gesturing Right Arm */}
            <g className="anim-hand-wave" style={{ animationDuration: activeSpeaker === 'maya' ? '1.35s' : '2.7s' }}>
              <path
                d="M108,144 L142,116 C148,111 155,119 148,127 L115,162 Z"
                fill="#FF7A45"
                stroke="#11131C"
                strokeWidth="2.4"
              />
              <circle cx="150" cy="116" r="9.5" fill="#9E6244" stroke="#11131C" strokeWidth="2.2" />
            </g>

            {/* Left Arm resting toward desk */}
            <g className="anim-hand-gesture">
              <path
                d="M40,144 L18,184 C15,191 25,196 30,189 L49,154 Z"
                fill="#FF7A45"
                stroke="#11131C"
                strokeWidth="2.4"
              />
              <circle cx="23" cy="191" r="9" fill="#9E6244" stroke="#11131C" strokeWidth="2.2" />
            </g>

            {/* Head Group */}
            <g className={activeSpeaker === 'maya' ? 'anim-head-groove' : 'anim-head-nod'}>
              {/* Headphone Band */}
              <path
                d="M36,68 C36,22 112,22 112,68"
                fill="none"
                stroke="#06B6D4"
                strokeWidth="8"
                strokeLinecap="round"
              />
              <path
                d="M36,68 C36,22 112,22 112,68"
                fill="none"
                stroke="#11131C"
                strokeWidth="2.4"
                strokeLinecap="round"
              />
              {/* Face */}
              <rect x="46" y="42" width="56" height="64" rx="28" fill="#9E6244" stroke="#11131C" strokeWidth="2.5" />
              {/* Curly Bangs */}
              <path
                d="M44,62 C44,36 104,36 104,62 C92,50 82,48 74,53 C64,48 52,51 44,62 Z"
                fill="#181A28"
                stroke="#11131C"
                strokeWidth="2.2"
              />
              {/* Eyes */}
              <g className="anim-blink" style={{ animationDelay: '-2.1s' }}>
                <ellipse cx="64" cy="70" rx="3.4" ry="4.2" fill="#11131C" />
                <ellipse cx="84" cy="70" rx="3.4" ry="4.2" fill="#11131C" />
                <circle cx="65" cy="68.5" r="1.1" fill="#FFFFFF" />
                <circle cx="85" cy="68.5" r="1.1" fill="#FFFFFF" />
              </g>
              {/* Talking / Smiling Mouth */}
              {activeSpeaker === 'maya' ? (
                <ellipse
                  cx="74"
                  cy="88"
                  rx="8.5"
                  ry="6"
                  fill="#7F1D1D"
                  stroke="#11131C"
                  strokeWidth="2"
                  className="anim-talk"
                />
              ) : (
                <path
                  d="M65,86 Q74,94 83,86"
                  fill="none"
                  stroke="#11131C"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                />
              )}
              {/* Headphone Cups */}
              <rect x="31" y="57" width="15" height="30" rx="7.5" fill="#22D3EE" stroke="#11131C" strokeWidth="2.4" />
              <rect x="102" y="57" width="15" height="30" rx="7.5" fill="#22D3EE" stroke="#11131C" strokeWidth="2.4" />
            </g>
          </g>
        </g>

        {/* ================= CHARACTER 3: CHLOE (Right - Blonde, Green Headphones) ================= */}
        <g
          transform="translate(502, 174)"
          onClick={() => handleSelectSpeaker('chloe')}
          onMouseEnter={() => handleSelectSpeaker('chloe')}
          className="cursor-pointer"
        >
          {activeSpeaker === 'chloe' && (
            <ellipse
              cx="66"
              cy="88"
              rx="66"
              ry="72"
              fill="#FF7A45"
              opacity="0.18"
              className="anim-ring"
            />
          )}
          <g className={activeSpeaker === 'chloe' ? 'anim-bob' : 'anim-bob-alt'}>
            {/* Long Blonde Hair Back */}
            <path
              d="M36,48 C28,82 28,118 42,134 L94,134 C108,118 108,82 100,48 Z"
              fill="#FCD34D"
              stroke="#11131C"
              strokeWidth="2.4"
            />
            {/* Torso */}
            <path
              d="M32,122 C32,96 100,96 100,122 L106,184 L26,184 Z"
              fill="#5B65DC"
              stroke="#11131C"
              strokeWidth="2.5"
            />
            {/* Pattern Accents on Top */}
            <circle cx="52" cy="136" r="3" fill="#FDE047" />
            <circle cx="78" cy="144" r="3" fill="#48E58B" />
            <circle cx="62" cy="158" r="3" fill="#FDE047" />
            {/* Neck */}
            <rect x="58" y="88" width="16" height="16" rx="6" fill="#FDE2C8" stroke="#11131C" strokeWidth="2.2" />

            {/* Expressive Left Hand toward Mic */}
            <g className="anim-hand-gesture" style={{ animationDuration: activeSpeaker === 'chloe' ? '1.3s' : '2.5s' }}>
              <path
                d="M36,136 L6,120 C0,117 -2,127 5,131 L30,149 Z"
                fill="#5B65DC"
                stroke="#11131C"
                strokeWidth="2.4"
              />
              <circle cx="1" cy="122" r="9" fill="#FDE2C8" stroke="#11131C" strokeWidth="2.2" />
            </g>

            {/* Head Group */}
            <g className={activeSpeaker === 'chloe' ? 'anim-head-groove' : 'anim-head-nod'}>
              {/* Headphone Band */}
              <path
                d="M28,56 C28,15 104,15 104,56"
                fill="none"
                stroke="#22C55E"
                strokeWidth="8"
                strokeLinecap="round"
              />
              <path
                d="M28,56 C28,15 104,15 104,56"
                fill="none"
                stroke="#11131C"
                strokeWidth="2.4"
                strokeLinecap="round"
              />
              {/* Face */}
              <rect x="39" y="34" width="54" height="58" rx="26" fill="#FDE2C8" stroke="#11131C" strokeWidth="2.5" />
              {/* Blonde Bangs */}
              <path
                d="M37,54 C38,28 92,26 95,54 C84,42 74,40 62,45 C52,43 44,48 37,54 Z"
                fill="#FCD34D"
                stroke="#11131C"
                strokeWidth="2.2"
              />
              {/* Eyes */}
              <g className="anim-blink" style={{ animationDelay: '-1.4s' }}>
                <ellipse cx="55" cy="60" rx="3.2" ry="4" fill="#11131C" />
                <ellipse cx="75" cy="60" rx="3.2" ry="4" fill="#11131C" />
              </g>
              {/* Talking / Smiling Mouth */}
              {activeSpeaker === 'chloe' ? (
                <ellipse
                  cx="64"
                  cy="76"
                  rx="8"
                  ry="5.5"
                  fill="#991B1B"
                  stroke="#11131C"
                  strokeWidth="2"
                  className="anim-talk"
                />
              ) : (
                <path
                  d="M55,74 Q64,82 73,74"
                  fill="none"
                  stroke="#11131C"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                />
              )}
              {/* Headphone Cups */}
              <rect x="25" y="48" width="14" height="27" rx="7" fill="#48E58B" stroke="#11131C" strokeWidth="2.4" />
              <rect x="93" y="48" width="14" height="27" rx="7" fill="#48E58B" stroke="#11131C" strokeWidth="2.4" />
            </g>
          </g>
        </g>

        {/* ================= STUDIO DESK & BOOM MIC ================= */}
        <g transform="translate(0, 342)">
          <rect x="220" y="0" width="368" height="22" rx="6" fill="url(#deskTop)" stroke="#11131C" strokeWidth="2.5" />
          <rect x="234" y="22" width="340" height="86" fill="#9DA7EA" stroke="#11131C" strokeWidth="2.5" />
          {/* Glowing Audio Tablet on Desk */}
          <polygon points="348,2 446,2 456,16 338,16" fill="#3B82F6" stroke="#11131C" strokeWidth="2" />
          <polygon points="356,5 438,5 443,12 351,12" fill="#93C5FD" />
        </g>

        {/* Articulated Boom Arm & Studio Mic */}
        <g>
          <path
            d="M272,344 L318,274 L394,264"
            fill="none"
            stroke="#11131C"
            strokeWidth="7"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M272,344 L318,274 L394,264"
            fill="none"
            stroke="#64748B"
            strokeWidth="3.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {/* Mic Capsule */}
          <rect x="386" y="242" width="22" height="36" rx="11" fill="#FF7A45" stroke="#11131C" strokeWidth="2.4" />
          <rect x="389" y="246" width="16" height="16" rx="8" fill="#38BDF8" stroke="#11131C" strokeWidth="1.8" />
        </g>

        {/* ================= LIVE ANIMATED SOUNDWAVE RING ================= */}
        <g transform="translate(397, 294)">
          <ellipse
            cx="0"
            cy="0"
            rx="168"
            ry="32"
            fill="none"
            stroke="url(#waveRingGrad)"
            strokeWidth="3"
            strokeDasharray="10 6"
            className="anim-ring"
          />
          {/* Animated Equalizer Spike Bars along the Sound Ring */}
          {[-120, -96, -72, -48, -24, 0, 24, 48, 72, 96, 120].map((bx, i) => (
            <rect
              key={`ringbar-${bx}`}
              x={bx - 3}
              y={10 - (i % 3) * 4}
              width="6"
              height={16 + ((i * 7) % 14)}
              rx="3"
              fill={i % 2 === 0 ? '#48E58B' : '#38BDF8'}
              stroke="#11131C"
              strokeWidth="1.4"
              className="anim-wave-bar"
              style={{ animationDelay: `${i * 0.08}s` }}
            />
          ))}
        </g>

        {/* ================= FLOATING ANIMATED COMIC BADGES ================= */}
        {/* Blue Mic Icon */}
        <g transform="translate(274, 88)" className="anim-float">
          <circle cx="20" cy="20" r="19" fill="#4B55F6" stroke="#11131C" strokeWidth="2.2" />
          <rect x="15" y="10" width="10" height="13" rx="5" fill="#FFFFFF" />
          <path d="M12,20 C12,25 28,25 28,20 M20,25 L20,30" fill="none" stroke="#FFFFFF" strokeWidth="2.2" strokeLinecap="round" />
        </g>

        {/* Green Waveform Badge */}
        <g transform="translate(368, 36)" className="anim-float" style={{ animationDelay: '-1.1s' }}>
          <circle cx="23" cy="23" r="22" fill="#48E58B" stroke="#11131C" strokeWidth="2.2" />
          {[-10, -5, 0, 5, 10].map((dx, i) => (
            <rect
              key={`bw-${dx}`}
              x={21.5 + dx}
              y={14 + (i % 2) * 3}
              width="3"
              height={18 - (i % 2) * 6}
              rx="1.5"
              fill="#11131C"
              className="anim-wave-bar"
              style={{ animationDelay: `${i * 0.14}s` }}
            />
          ))}
        </g>

        {/* Orange Headphones Badge */}
        <g transform="translate(460, 56)" className="anim-float" style={{ animationDelay: '-2.2s' }}>
          <circle cx="20" cy="20" r="19" fill="#FF7A45" stroke="#11131C" strokeWidth="2.2" />
          <path d="M11,22 C11,13 29,13 29,22" fill="none" stroke="#FFFFFF" strokeWidth="2.6" strokeLinecap="round" />
          <rect x="9" y="19" width="5" height="9" rx="2.5" fill="#FFFFFF" />
          <rect x="26" y="19" width="5" height="9" rx="2.5" fill="#FFFFFF" />
        </g>

        {/* Mint Chat Bubble (Left) */}
        <g transform="translate(216, 152)" className="anim-float" style={{ animationDelay: '-0.6s' }}>
          <rect x="0" y="0" width="38" height="27" rx="8" fill="#48E58B" stroke="#11131C" strokeWidth="2" />
          <circle cx="11" cy="13.5" r="2.3" fill="#11131C" />
          <circle cx="19" cy="13.5" r="2.3" fill="#11131C" />
          <circle cx="27" cy="13.5" r="2.3" fill="#11131C" />
        </g>

        {/* Blue Chat Bubble (Right) */}
        <g transform="translate(510, 126)" className="anim-float" style={{ animationDelay: '-1.8s' }}>
          <rect x="0" y="0" width="40" height="28" rx="8" fill="#3B82F6" stroke="#11131C" strokeWidth="2" />
          <circle cx="12" cy="14" r="2.4" fill="#FFFFFF" />
          <circle cx="20" cy="14" r="2.4" fill="#FFFFFF" />
          <circle cx="28" cy="14" r="2.4" fill="#FFFFFF" />
        </g>

        {/* Foreground Right Potted Plant */}
        <g transform="translate(716, 336)" className="anim-plant" style={{ animationDelay: '-2.4s' }}>
          <path d="M22,64 C4,44 2,20 14,16 C24,26 26,48 26,64 Z" fill="#48E58B" stroke="#11131C" strokeWidth="2.2" />
          <path d="M28,64 C24,36 32,4 44,8 C48,24 38,48 32,64 Z" fill="#2BB86C" stroke="#11131C" strokeWidth="2.2" />
          <path d="M32,64 C44,42 58,28 62,36 C56,48 44,58 35,64 Z" fill="#48E58B" stroke="#11131C" strokeWidth="2.2" />
          <polygon points="10,64 52,64 46,104 16,104" fill="#434987" stroke="#11131C" strokeWidth="2.4" />
        </g>
      </svg>

      {/* Interactive Speaker Switcher */}
      <div
        role="group"
        aria-label="Spotlight speaker"
        className="pointer-events-auto absolute bottom-2.5 left-1/2 flex -translate-x-1/2 items-center gap-1 rounded-xl border-2 border-[#11131C] bg-[#ECEEFF]/95 p-1 shadow-[2px_2px_0px_#11131C]"
      >
        {(
          [
            { id: 'leo', name: 'Leo' },
            { id: 'maya', name: 'Maya' },
            { id: 'chloe', name: 'Chloe' },
          ] as const
        ).map((member) => {
          const active = activeSpeaker === member.id;
          return (
            <button
              key={member.id}
              type="button"
              onClick={() => handleSelectSpeaker(member.id)}
              className={`rounded-lg px-2.5 py-0.5 text-[11px] font-extrabold transition-colors whitespace-nowrap shrink-0 ${
                active
                  ? 'bg-[#4B55F6] text-white'
                  : 'text-[#2A304A] hover:bg-[#D0D6FF]'
              }`}
            >
              {member.name}
            </button>
          );
        })}
      </div>
    </div>
  );
};
