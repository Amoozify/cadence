import React, { useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  Gift,
  Headphones,
  MessageSquare,
  Mic,
  MicOff,
  MonitorUp,
  Moon,
  Music,
  Pause,
  Play,
  Radio,
  ReceiptText,
  Send,
  ShieldCheck,
  Snowflake,
  Sparkles,
  Sun,
  Trophy,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import {
  AVATAR_DECORATIONS,
  AvatarDecorationItem,
} from '../utils/avatarDecorations';
import { CARTOON_AVATAR_PRESETS } from '../utils/onboardingValidation';
import { ThemeMode } from '../utils/theme';
import { AnimatedHeroScene } from './AnimatedHeroScene';
import { CADENCE_LOGO_SRC } from './AppLoadingSplash';
import { AvatarDecorationOverlay } from './AvatarDecorationFrame';
import { SantaHatSvg } from './ChristmasThemeOverlay';
import { VcoinLogoIcon } from './QuestsView';

type ShowcaseTabId = 'voice' | 'music' | 'chat' | 'quests';

interface RadioBotPreview {
  id: string;
  handle: string;
  name: string;
  genre: string;
  channel: string;
  station: string;
  accentBg: string;
}

const RADIO_BOT_PREVIEWS: RadioBotPreview[] = [
  {
    id: 'lofi',
    handle: 'Lofi Bot',
    name: 'Vosk Lofi Bot',
    genre: 'Lofi Beats',
    channel: 'Chilling 24/7',
    station: 'lofiradio24.com · 24/7 Live Stream',
    accentBg: 'bg-[#48E58B] text-[#11131C]',
  },
  {
    id: 'hiphop',
    handle: 'Hip-Hop Bot',
    name: 'Vosk Hip-Hop Bot',
    genre: 'RnB & Hip-Hop',
    channel: 'Hip Hop 24/7',
    station: '2000 FM · 128 KBPS Live',
    accentBg: 'bg-[#FDE047] text-[#11131C]',
  },
  {
    id: 'rock',
    handle: 'Rock Bot',
    name: 'Vosk Rock Bot',
    genre: 'Hard Rock',
    channel: 'Rock 24/7',
    station: '181.FM The Rock! · 128 KBPS',
    accentBg: 'bg-[#FB923C] text-[#11131C]',
  },
  {
    id: 'pop',
    handle: 'Pop Bot',
    name: 'Vosk Pop Bot',
    genre: 'Pop Hits',
    channel: 'Pop Hits 24/7',
    station: '181.FM The Mix · 128 KBPS',
    accentBg: 'bg-[#F472B6] text-[#11131C]',
  },
  {
    id: 'metal',
    handle: 'Metal Bot',
    name: 'Vosk Metal Bot',
    genre: '80s Metal',
    channel: 'Metal 24/7',
    station: 'BESTNETRADIO · 128 KBPS',
    accentBg: 'bg-[#A5AEFF] text-[#11131C]',
  },
];

const FAQ_ITEMS = [
  {
    id: 'voice-sync',
    question: 'How fast do voice channels and room rosters update?',
    answer:
      'Voice occupancy, mute states, speaking indicators, and live screen shares sync across everyone in the server in under 100ms, and hovering any server icon previews active voice & stream counts.',
  },
  {
    id: 'music-bots',
    question: 'How do the 24/7 Music Bots and /play commands work?',
    answer:
      'Every server includes five always-on genre radio channels (Lofi, Hip-Hop, Rock, Pop, and Metal). In chat, type "/" to pick a bot and run /play, /join, or /leave with inline pill parameters.',
  },
  {
    id: 'vcoin-shop',
    question: 'How do I earn Vcoin and unlock animated avatar frames?',
    answer:
      'Claim your +200 Vcoin daily check-in, earn +100 Vcoin from an hour in voice channels, or receive Vcoin gift boxes from friends. Spend Vcoin in the Shop to equip 12 animated SVG avatar frames and inspect saved invoice receipts anytime in Settings.',
  },
  {
    id: 'themes',
    question: 'Can I switch between Light, Dark, and Christmas snow mode?',
    answer:
      'Yes! Voskchat ships with crisp neo-cartoon Light mode, Midnight Dark mode, and a toggleable festive Christmas overlay with twinkling garlands, snowfall, and a Santa hat for your mascot.',
  },
  {
    id: 'accounts',
    question: 'Are servers, friends, and purchases saved to my account?',
    answer:
      'Everything—your servers, channels, friend list, DMs, Vcoin balance, unlocked avatar frames, and shop invoice history—stays synced to your signed-in account across sessions.',
  },
];

interface LandingShowcaseSectionsProps {
  themeMode: ThemeMode;
  onToggleTheme?: () => void;
  christmasMode: boolean;
  onToggleChristmas?: () => void;
  onPrimaryAction: () => void;
  children?: React.ReactNode;
}

export const LandingShowcaseSections: React.FC<
  LandingShowcaseSectionsProps
> = ({
  themeMode,
  onToggleTheme,
  christmasMode,
  onToggleChristmas,
  onPrimaryAction,
  children,
}) => {
  const [activeTab, setActiveTab] = useState<ShowcaseTabId>('voice');

  // Interactive Voice Dock preview state
  const [isPreviewMuted, setIsPreviewMuted] = useState(false);
  const [isPreviewDeafened, setIsPreviewDeafened] = useState(false);
  const [isPreviewSharing, setIsPreviewSharing] = useState(true);

  // Interactive Music Bot preview state
  const [selectedBotId, setSelectedBotId] = useState<string>('lofi');
  const [isBotPlaying, setIsBotPlaying] = useState<boolean>(true);
  const [selectedSlashCmd, setSelectedSlashCmd] = useState<
    '/play' | '/join' | '/leave'
  >('/play');

  // Interactive Chat preview reactions state
  const [reactionCounts, setReactionCounts] = useState<Record<string, number>>({
    '🔥': 4,
    '🎧': 3,
    '🎄': 2,
  });
  const [userReacted, setUserReacted] = useState<Record<string, boolean>>({
    '🔥': true,
    '🎧': false,
    '🎄': false,
  });

  // Interactive Quest preview state
  const [previewDailyClaimed, setPreviewDailyClaimed] = useState(false);

  // Interactive Avatar + Decoration Playground state
  const avatarChoices = [
    { id: 'mascot', label: 'Vosk Mascot', image: CADENCE_LOGO_SRC },
    ...CARTOON_AVATAR_PRESETS,
  ];
  const [selectedAvatarId, setSelectedAvatarId] = useState<string>(
    CARTOON_AVATAR_PRESETS[0]?.id ?? 'mascot'
  );
  const [selectedDeco, setSelectedDeco] = useState<AvatarDecorationItem>(
    AVATAR_DECORATIONS[9] ?? AVATAR_DECORATIONS[0] // Neko Headset default
  );

  // Interactive FAQ state
  const [openFaqId, setOpenFaqId] = useState<string>('voice-sync');

  const activeBot =
    RADIO_BOT_PREVIEWS.find((b) => b.id === selectedBotId) ??
    RADIO_BOT_PREVIEWS[0];
  const selectedAvatar =
    avatarChoices.find((a) => a.id === selectedAvatarId) ?? avatarChoices[0];

  const handleToggleReaction = (emoji: string) => {
    setUserReacted((prev) => {
      const nextActive = !prev[emoji];
      setReactionCounts((counts) => ({
        ...counts,
        [emoji]: Math.max(0, (counts[emoji] ?? 0) + (nextActive ? 1 : -1)),
      }));
      return { ...prev, [emoji]: nextActive };
    });
  };

  return (
    <>
      {/* Interactive Cartoon Studio Showcase */}
      <section
        id="studio"
        className="mx-auto max-w-6xl px-4 pb-16 pt-2 sm:px-6"
      >
        <div className="mb-6 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div className="max-w-2xl">
            <p className="text-xs font-extrabold tracking-widest text-[#4B55F6] uppercase dark:text-[#8B95FF]">
              Interactive Preview · Try Every Corner
            </p>
            <h2 className="mt-2 font-display text-3xl font-extrabold tracking-tight text-[#11131C] dark:text-[#F1F4FF]">
              Step inside the cartoon workspace before you sign in
            </h2>
          </div>

          {/* 4-Tab Switcher */}
          <div
            role="tablist"
            aria-label="Voskchat workspace preview tabs"
            className="flex flex-wrap items-center gap-2"
          >
            {[
              { id: 'voice' as const, label: 'Voice Studio', icon: Volume2 },
              { id: 'music' as const, label: '24/7 Music Bots', icon: Music },
              {
                id: 'chat' as const,
                label: 'Chat & Gifts',
                icon: MessageSquare,
              },
              { id: 'quests' as const, label: 'Quests & Receipts', icon: Trophy },
            ].map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border-2 px-3.5 py-2 text-xs font-extrabold transition-transform hover:-translate-y-0.5 ${
                    isActive
                      ? 'border-[#11131C] bg-[#4B55F6] text-white shadow-[2px_2px_0px_#11131C] dark:border-[#8B95FF] dark:shadow-[2px_2px_0px_#06070C]'
                      : 'border-[#11131C] bg-[#ECEEFF] text-[#11131C] shadow-[2px_2px_0px_#11131C] dark:border-[#323958] dark:bg-[#242A42] dark:text-[#CBD3F2] dark:shadow-[2px_2px_0px_#06070C]'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Neo-Comic Workspace Frame */}
        <div className="overflow-hidden rounded-2xl border-2 border-[#11131C] bg-[#ECEEFF] shadow-[5px_5px_0px_#11131C] dark:border-[#323958] dark:bg-[#171B2A] dark:shadow-[5px_5px_0px_#06070C]">
          {/* Window Chrome */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-[#11131C] bg-[#D0D6FF] px-4 py-3 dark:border-[#323958] dark:bg-[#242A42]">
            <div className="flex items-center gap-2">
              <span className="h-3 w-3 rounded-full border border-[#11131C] bg-[#FB7185]" />
              <span className="h-3 w-3 rounded-full border border-[#11131C] bg-[#FDE047]" />
              <span className="h-3 w-3 rounded-full border border-[#11131C] bg-[#48E58B]" />
              <span className="ml-2 font-mono text-xs font-extrabold text-[#11131C] dark:text-[#F1F4FF]">
                voskchat://lounge/
                {activeTab === 'voice'
                  ? 'voice-general'
                  : activeTab === 'music'
                    ? '24-7-radio'
                    : activeTab === 'chat'
                      ? 'general-chat'
                      : 'vcoin-quests'}
              </span>
            </div>

            <span className="font-mono text-[11px] font-bold text-[#3B4260] dark:text-[#A5AEFF]">
              {activeTab === 'voice'
                ? 'Click any character inside the studio to pass the mic'
                : activeTab === 'music'
                  ? 'Click any radio bot & slash command below'
                  : activeTab === 'chat'
                    ? 'Click emoji reactions to react live'
                    : 'Try claiming your daily Vcoin preview'}
            </span>
          </div>

          {/* Tab 1: Voice Studio */}
          {activeTab === 'voice' && (
            <div>
              <AnimatedHeroScene />
              <div className="flex flex-wrap items-center justify-between gap-4 border-t-2 border-[#11131C] bg-[#ECEEFF] px-4 py-3.5 dark:border-[#323958] dark:bg-[#1E2336] sm:px-6">
                <div className="flex items-center gap-3">
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl border-2 border-[#11131C] bg-[#48E58B] text-[#11131C] shadow-[2px_2px_0px_#11131C]">
                    <Volume2 className="h-4 w-4" />
                  </span>
                  <div>
                    <p className="font-display text-sm font-extrabold text-[#11131C] dark:text-[#F1F4FF]">
                      Voice Connected · General Lounge
                    </p>
                    <p className="text-xs font-medium text-[#3B4260] dark:text-[#B8C1E6]">
                      Sub-100ms presence sync ·{' '}
                      {isPreviewSharing
                        ? 'Screen share live at 60fps'
                        : 'Audio call active'}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setIsPreviewMuted((v) => !v)}
                    className={`inline-flex items-center gap-1.5 rounded-xl border-2 border-[#11131C] px-3 py-1.5 text-xs font-extrabold shadow-[2px_2px_0px_#11131C] transition-transform hover:-translate-y-0.5 dark:border-[#353D5E] dark:shadow-[2px_2px_0px_#06070C] ${
                      isPreviewMuted
                        ? 'bg-[#FB7185] text-[#11131C]'
                        : 'bg-white text-[#11131C] dark:bg-[#242A42] dark:text-[#F1F4FF]'
                    }`}
                  >
                    {isPreviewMuted ? (
                      <MicOff className="h-3.5 w-3.5" />
                    ) : (
                      <Mic className="h-3.5 w-3.5 text-[#16A34A] dark:text-[#48E58B]" />
                    )}
                    <span>{isPreviewMuted ? 'Muted' : 'Mic On'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setIsPreviewDeafened((v) => !v)}
                    className={`inline-flex items-center gap-1.5 rounded-xl border-2 border-[#11131C] px-3 py-1.5 text-xs font-extrabold shadow-[2px_2px_0px_#11131C] transition-transform hover:-translate-y-0.5 dark:border-[#353D5E] dark:shadow-[2px_2px_0px_#06070C] ${
                      isPreviewDeafened
                        ? 'bg-[#FB7185] text-[#11131C]'
                        : 'bg-white text-[#11131C] dark:bg-[#242A42] dark:text-[#F1F4FF]'
                    }`}
                  >
                    {isPreviewDeafened ? (
                      <VolumeX className="h-3.5 w-3.5" />
                    ) : (
                      <Headphones className="h-3.5 w-3.5 text-[#4B55F6] dark:text-[#8B95FF]" />
                    )}
                    <span>{isPreviewDeafened ? 'Deafened' : 'Audio On'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setIsPreviewSharing((v) => !v)}
                    className={`inline-flex items-center gap-1.5 rounded-xl border-2 border-[#11131C] px-3 py-1.5 text-xs font-extrabold shadow-[2px_2px_0px_#11131C] transition-transform hover:-translate-y-0.5 dark:border-[#353D5E] dark:shadow-[2px_2px_0px_#06070C] ${
                      isPreviewSharing
                        ? 'bg-[#48E58B] text-[#11131C]'
                        : 'bg-white text-[#11131C] dark:bg-[#242A42] dark:text-[#F1F4FF]'
                    }`}
                  >
                    <MonitorUp className="h-3.5 w-3.5" />
                    <span>
                      {isPreviewSharing ? 'Sharing Screen' : 'Share Screen'}
                    </span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Tab 2: 24/7 Music Bots */}
          {activeTab === 'music' && (
            <div className="grid gap-6 p-5 sm:p-8 lg:grid-cols-12">
              <div className="space-y-3 lg:col-span-5">
                <p className="font-mono text-xs font-extrabold text-[#4B55F6] uppercase dark:text-[#8B95FF]">
                  5 Dedicated Radio Channels
                </p>
                {RADIO_BOT_PREVIEWS.map((bot) => {
                  const selected = bot.id === activeBot.id;
                  return (
                    <button
                      key={bot.id}
                      type="button"
                      onClick={() => {
                        setSelectedBotId(bot.id);
                        setIsBotPlaying(true);
                      }}
                      className={`flex w-full items-center justify-between gap-3 rounded-xl border-2 p-3 text-left transition-transform hover:-translate-y-0.5 ${
                        selected
                          ? 'border-[#11131C] bg-[#4B55F6] text-white shadow-[3px_3px_0px_#11131C] dark:border-[#8B95FF] dark:shadow-[3px_3px_0px_#06070C]'
                          : 'border-[#11131C] bg-white text-[#11131C] shadow-[2px_2px_0px_#11131C] dark:border-[#323958] dark:bg-[#242A42] dark:text-[#F1F4FF] dark:shadow-[2px_2px_0px_#06070C]'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <span
                          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border-2 border-[#11131C] ${bot.accentBg}`}
                        >
                          <Radio className="h-4 w-4" />
                        </span>
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-display text-sm font-extrabold">
                              {bot.name}
                            </span>
                            <span className="rounded border border-current px-1.5 py-0.5 font-mono text-[10px] font-extrabold uppercase opacity-85">
                              BOT
                            </span>
                          </div>
                          <p
                            className={`text-xs font-medium ${
                              selected
                                ? 'text-white/85'
                                : 'text-[#3B4260] dark:text-[#B8C1E6]'
                            }`}
                          >
                            #{bot.channel} · {bot.genre}
                          </p>
                        </div>
                      </div>
                      <Music className="h-4 w-4 shrink-0 opacity-80" />
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-col justify-between gap-5 lg:col-span-7">
                {/* Active Radio Player Card */}
                <div className="rounded-2xl border-2 border-[#11131C] bg-white p-6 shadow-[4px_4px_0px_#11131C] dark:border-[#323958] dark:bg-[#242A42] dark:shadow-[4px_4px_0px_#06070C]">
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div className="flex items-center gap-3.5">
                      <span
                        className={`flex h-12 w-12 items-center justify-center rounded-xl border-2 border-[#11131C] shadow-[2px_2px_0px_#11131C] ${activeBot.accentBg}`}
                      >
                        <Headphones className="h-6 w-6" />
                      </span>
                      <div>
                        <span className="font-mono text-[11px] font-extrabold text-[#4B55F6] uppercase dark:text-[#8B95FF]">
                          24/7 Live Radio Stream
                        </span>
                        <h3 className="font-display text-xl font-extrabold text-[#11131C] dark:text-[#F1F4FF]">
                          {activeBot.name}
                        </h3>
                        <p className="text-xs font-medium text-[#3B4260] dark:text-[#B8C1E6]">
                          {activeBot.station}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => setIsBotPlaying((p) => !p)}
                      className="inline-flex items-center gap-2 rounded-xl border-2 border-[#11131C] bg-[#48E58B] px-4 py-2 text-xs font-extrabold text-[#11131C] shadow-[2px_2px_0px_#11131C] transition-transform hover:-translate-y-0.5"
                    >
                      {isBotPlaying ? (
                        <>
                          <Pause className="h-3.5 w-3.5" />
                          <span>Playing</span>
                        </>
                      ) : (
                        <>
                          <Play className="h-3.5 w-3.5" />
                          <span>Paused</span>
                        </>
                      )}
                    </button>
                  </div>

                  {/* Cartoon Equalizer Bars */}
                  <div className="mt-6 flex h-16 items-end gap-2 rounded-xl border-2 border-[#11131C] bg-[#DCE0FF] px-4 py-3 dark:border-[#323958] dark:bg-[#171B2A]">
                    {[45, 82, 60, 95, 52, 88, 68, 92, 48, 78, 64, 86].map(
                      (heightPct, idx) => (
                        <div
                          key={idx}
                          className={`flex-1 rounded-t-md border border-[#11131C] bg-[#4B55F6] transition-transform duration-300 dark:border-[#8B95FF] dark:bg-[#48E58B] ${
                            isBotPlaying ? 'anim-wave' : ''
                          }`}
                          style={{
                            height: isBotPlaying ? `${heightPct}%` : '22%',
                            animationDelay: `${idx * -0.14}s`,
                          }}
                        />
                      )
                    )}
                  </div>
                </div>

                {/* Slash Command Inline Pill Composer Preview */}
                <div className="rounded-2xl border-2 border-[#11131C] bg-[#171B2A] p-5 text-[#F1F4FF] shadow-[4px_4px_0px_#11131C] dark:border-[#323958] dark:shadow-[4px_4px_0px_#06070C]">
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-3 text-xs">
                    <span className="font-mono font-extrabold text-[#A5AEFF]">
                      Discord-style Slash Commands in Chat
                    </span>
                    <div className="flex items-center gap-1.5">
                      {(['/play', '/join', '/leave'] as const).map((cmd) => (
                        <button
                          key={cmd}
                          type="button"
                          onClick={() => setSelectedSlashCmd(cmd)}
                          className={`rounded-lg border px-2 py-0.5 font-mono text-[11px] font-bold transition-colors ${
                            selectedSlashCmd === cmd
                              ? 'border-[#48E58B] bg-[#48E58B] text-[#11131C]'
                              : 'border-[#353D5E] bg-[#242A42] text-[#CBD3F2] hover:border-[#8B95FF]'
                          }`}
                        >
                          {cmd}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 rounded-xl border-2 border-[#353D5E] bg-[#0F111A] px-3.5 py-2.5 font-mono text-sm">
                    <span className="font-extrabold text-[#48E58B]">
                      {selectedSlashCmd}
                    </span>
                    <span className="inline-flex items-center gap-1.5 rounded-md border border-[#4B55F6] bg-[#242A42] px-2 py-0.5 text-xs font-bold text-[#F1F4FF]">
                      <span className="text-[#8B95FF]">station</span>
                      <span className="text-[#FDE047]">{activeBot.handle}</span>
                    </span>
                    {selectedSlashCmd === '/play' && (
                      <span className="inline-flex items-center gap-1.5 rounded-md border border-[#353D5E] bg-[#1E2336] px-2 py-0.5 text-xs font-bold text-[#CBD3F2]">
                        <span className="text-[#8B95FF]">query</span>
                        <span>{activeBot.genre}</span>
                      </span>
                    )}
                    <span className="ml-auto inline-flex items-center gap-1 rounded-lg bg-[#4B55F6] px-2.5 py-1 text-xs font-extrabold text-white">
                      <Send className="h-3 w-3" />
                      <span>Run</span>
                    </span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Tab 3: Chat, GIFs & Gifts */}
          {activeTab === 'chat' && (
            <div className="grid gap-6 p-5 sm:p-8 lg:grid-cols-12">
              <div className="space-y-4 lg:col-span-7">
                {/* Message 1 with Reply & Reactions */}
                <div className="rounded-2xl border-2 border-[#11131C] bg-white p-4 shadow-[3px_3px_0px_#11131C] dark:border-[#323958] dark:bg-[#242A42] dark:shadow-[3px_3px_0px_#06070C]">
                  <div className="mb-2 flex items-center gap-2 rounded-lg border border-[#11131C]/15 bg-[#ECEEFF] px-2.5 py-1 text-xs font-medium text-[#3B4260] dark:border-[#353D5E] dark:bg-[#171B2A] dark:text-[#B8C1E6]">
                    <span className="font-extrabold text-[#4B55F6] dark:text-[#8B95FF]">
                      @sora
                    </span>
                    <span className="truncate">
                      Anyone hopping into #working with lofi on?
                    </span>
                  </div>

                  <div className="flex items-start gap-3">
                    <img
                      src={CARTOON_AVATAR_PRESETS[0]?.image ?? CADENCE_LOGO_SRC}
                      alt="Alex avatar"
                      className="h-10 w-10 shrink-0 rounded-full border-2 border-[#11131C] object-cover"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-baseline gap-2">
                        <span className="font-display text-sm font-extrabold text-[#11131C] dark:text-[#F1F4FF]">
                          Alex
                        </span>
                        <span className="font-mono text-[11px] font-bold text-[#4B55F6] dark:text-[#8B95FF]">
                          Today at 12:41 PM
                        </span>
                      </div>
                      <p className="mt-1 text-sm font-medium text-[#2A304A] dark:text-[#CBD3F2]">
                        Already in! Just ran{' '}
                        <span className="rounded border border-[#11131C]/20 bg-[#DCE0FF] px-1.5 py-0.5 font-mono text-xs font-bold text-[#4B55F6] dark:border-[#353D5E] dark:bg-[#171B2A] dark:text-[#8B95FF]">
                          /play lofi
                        </span>{' '}
                        and sharing my screen now.
                      </p>

                      {/* Clickable Cartoon Reactions */}
                      <div className="mt-3 flex flex-wrap items-center gap-2">
                        {Object.entries(reactionCounts).map(
                          ([emoji, count]) => {
                            const active = userReacted[emoji];
                            return (
                              <button
                                key={emoji}
                                type="button"
                                onClick={() => handleToggleReaction(emoji)}
                                className={`inline-flex items-center gap-1.5 rounded-lg border-2 px-2.5 py-1 text-xs font-extrabold tabular-nums transition-transform hover:-translate-y-0.5 ${
                                  active
                                    ? 'border-[#11131C] bg-[#48E58B] text-[#11131C] shadow-[2px_2px_0px_#11131C]'
                                    : 'border-[#11131C] bg-[#ECEEFF] text-[#11131C] shadow-[1px_1px_0px_#11131C] dark:border-[#353D5E] dark:bg-[#171B2A] dark:text-[#F1F4FF]'
                                }`}
                              >
                                <span>{emoji}</span>
                                <span>{count}</span>
                              </button>
                            );
                          }
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Message 2: Vcoin Gift Box Embed */}
                <div className="rounded-2xl border-2 border-[#11131C] bg-white p-4 shadow-[3px_3px_0px_#11131C] dark:border-[#323958] dark:bg-[#242A42] dark:shadow-[3px_3px_0px_#06070C]">
                  <div className="flex items-start gap-3">
                    <img
                      src={CARTOON_AVATAR_PRESETS[1]?.image ?? CADENCE_LOGO_SRC}
                      alt="Elena avatar"
                      className="h-10 w-10 shrink-0 rounded-full border-2 border-[#11131C] object-cover"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-baseline gap-2">
                        <span className="font-display text-sm font-extrabold text-[#11131C] dark:text-[#F1F4FF]">
                          Elena
                        </span>
                        <span className="font-mono text-[11px] font-bold text-[#4B55F6] dark:text-[#8B95FF]">
                          Today at 12:43 PM
                        </span>
                      </div>
                      <div className="mt-2 flex flex-wrap items-center justify-between gap-3 rounded-xl border-2 border-[#11131C] bg-[#FEF3C7] p-3.5 text-[#11131C] shadow-[2px_2px_0px_#11131C] dark:border-[#F59E0B] dark:bg-[#2B2210] dark:text-[#FEF9C3]">
                        <div className="flex items-center gap-3">
                          <VcoinLogoIcon className="h-9 w-9 shrink-0" />
                          <div>
                            <p className="flex items-center gap-1.5 font-mono text-[11px] font-extrabold text-[#B45309] uppercase dark:text-[#FDE047]">
                              <Gift className="h-3.5 w-3.5" />
                              <span>Vcoin Gift Box</span>
                            </p>
                            <p className="font-display text-base font-extrabold tabular-nums">
                              +100 Vcoin Sent to @alex
                            </p>
                          </div>
                        </div>
                        <span className="rounded-lg border-2 border-[#11131C] bg-[#48E58B] px-2.5 py-1 font-mono text-[11px] font-extrabold text-[#11131C]">
                          GIFTED
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex flex-col justify-between gap-4 rounded-2xl border-2 border-[#11131C] bg-[#A5AEFF] p-6 text-[#11131C] shadow-[4px_4px_0px_#11131C] dark:border-[#3F4875] dark:bg-[#2C3561] dark:text-[#F1F4FF] dark:shadow-[4px_4px_0px_#06070C] lg:col-span-5">
                <div>
                  <span className="font-mono text-xs font-extrabold uppercase">
                    Expressive Real-Time Messaging
                  </span>
                  <h3 className="mt-2 font-display text-2xl font-extrabold">
                    Replies, GIFs, Stickers & Protected Deletes
                  </h3>
                  <ul className="mt-4 space-y-2.5 text-sm font-bold">
                    <li className="flex items-center gap-2">
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-[#11131C] dark:text-[#48E58B]" />
                      <span>Reply threads, pinned announcements & emojis</span>
                    </li>
                    <li className="flex items-center gap-2">
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-[#11131C] dark:text-[#48E58B]" />
                      <span>Built-in GIPHY search & animated cartoon stickers</span>
                    </li>
                    <li className="flex items-center gap-2">
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-[#11131C] dark:text-[#48E58B]" />
                      <span>Send Vcoin gift boxes inside DMs or channels</span>
                    </li>
                    <li className="flex items-center gap-2">
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-[#11131C] dark:text-[#48E58B]" />
                      <span>Confirmation prompt before deleting messages</span>
                    </li>
                  </ul>
                </div>

                <button
                  type="button"
                  onClick={onPrimaryAction}
                  className="inline-flex items-center justify-center gap-2 rounded-xl border-2 border-[#11131C] bg-[#48E58B] px-5 py-3 text-sm font-extrabold text-[#11131C] shadow-[3px_3px_0px_#11131C] transition-transform hover:-translate-y-0.5"
                >
                  <span>Start Chatting in Voskchat</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}

          {/* Tab 4: Quests & Receipts */}
          {activeTab === 'quests' && (
            <div className="grid gap-6 p-5 sm:p-8 lg:grid-cols-12">
              <div className="space-y-4 lg:col-span-6">
                <div className="rounded-2xl border-2 border-[#11131C] bg-white p-5 shadow-[3px_3px_0px_#11131C] dark:border-[#323958] dark:bg-[#242A42] dark:shadow-[3px_3px_0px_#06070C]">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <VcoinLogoIcon className="h-10 w-10 shrink-0" />
                      <div>
                        <p className="font-display text-base font-extrabold text-[#11131C] dark:text-[#F1F4FF]">
                          Daily Check-In Quest
                        </p>
                        <p className="text-xs font-medium text-[#3B4260] dark:text-[#B8C1E6]">
                          Claim every 24h for free shop Vcoin
                        </p>
                      </div>
                    </div>
                    <span className="font-mono text-sm font-extrabold tabular-nums text-[#B45309] dark:text-[#FDE047]">
                      +200 Vcoin
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => setPreviewDailyClaimed((c) => !c)}
                    className={`mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl border-2 border-[#11131C] px-4 py-2.5 text-xs font-extrabold shadow-[2px_2px_0px_#11131C] transition-transform hover:-translate-y-0.5 ${
                      previewDailyClaimed
                        ? 'bg-[#ECEEFF] text-[#11131C] dark:bg-[#171B2A] dark:text-[#48E58B]'
                        : 'bg-[#FDE047] text-[#11131C]'
                    }`}
                  >
                    {previewDailyClaimed ? (
                      <>
                        <CheckCircle2 className="h-4 w-4 text-[#16A34A] dark:text-[#48E58B]" />
                        <span>Claimed +200 Vcoin (Click to Reset Preview)</span>
                      </>
                    ) : (
                      <>
                        <Sparkles className="h-4 w-4" />
                        <span>Test Daily Reward Claim</span>
                      </>
                    )}
                  </button>
                </div>

                <div className="rounded-2xl border-2 border-[#11131C] bg-white p-5 shadow-[3px_3px_0px_#11131C] dark:border-[#323958] dark:bg-[#242A42] dark:shadow-[3px_3px_0px_#06070C]">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="font-display text-base font-extrabold text-[#11131C] dark:text-[#F1F4FF]">
                        Voice Hangout Hour
                      </p>
                      <p className="text-xs font-medium text-[#3B4260] dark:text-[#B8C1E6]">
                        Spend 60 minutes talking in any voice room
                      </p>
                    </div>
                    <span className="font-mono text-sm font-extrabold tabular-nums text-[#16A34A] dark:text-[#48E58B]">
                      +100 Vcoin
                    </span>
                  </div>
                  <div className="mt-3 h-3 w-full overflow-hidden rounded-full border-2 border-[#11131C] bg-[#DCE0FF] dark:border-[#353D5E] dark:bg-[#171B2A]">
                    <div className="h-full w-3/4 bg-[#48E58B]" />
                  </div>
                  <p className="mt-1.5 font-mono text-[11px] font-bold tabular-nums text-[#3B4260] dark:text-[#B8C1E6]">
                    45:00 / 60:00 completed
                  </p>
                </div>
              </div>

              {/* Comic Invoice Receipt Preview */}
              <div className="flex flex-col justify-between rounded-2xl border-2 border-[#11131C] bg-[#FEF3C7] p-6 text-[#11131C] shadow-[4px_4px_0px_#11131C] dark:border-[#F59E0B] dark:bg-[#242A42] dark:text-[#F1F4FF] dark:shadow-[4px_4px_0px_#06070C] lg:col-span-6">
                <div>
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 font-mono text-xs font-extrabold uppercase text-[#B45309] dark:text-[#FDE047]">
                      <ReceiptText className="h-4 w-4" />
                      <span>Instant Purchase Receipt</span>
                    </span>
                    <span className="rounded-lg border-2 border-[#11131C] bg-[#48E58B] px-2.5 py-0.5 font-mono text-[11px] font-extrabold text-[#11131C]">
                      PAID
                    </span>
                  </div>

                  <h3 className="mt-3 font-display text-2xl font-extrabold">
                    Every Shop Unlock Generates a Saved Invoice
                  </h3>
                  <p className="mt-1.5 text-sm font-medium text-[#3B4260] dark:text-[#B8C1E6]">
                    Celebrate each unlock with confetti bursts and inspect your
                    full invoice history anytime in User Settings.
                  </p>

                  <div className="mt-4 space-y-2 rounded-xl border-2 border-[#11131C] bg-white p-4 font-mono text-xs dark:border-[#323958] dark:bg-[#171B2A]">
                    <div className="flex justify-between">
                      <span className="text-[#3B4260] dark:text-[#B8C1E6]">
                        INVOICE ID
                      </span>
                      <span className="font-extrabold">VSK-9482-NEKO</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#3B4260] dark:text-[#B8C1E6]">
                        ITEM
                      </span>
                      <span className="font-extrabold">
                        Neko Headset (Cyber & Neon)
                      </span>
                    </div>
                    <div className="flex justify-between border-t border-dashed border-[#11131C]/25 pt-2 dark:border-[#323958]">
                      <span className="text-[#3B4260] dark:text-[#B8C1E6]">
                        TOTAL
                      </span>
                      <span className="font-extrabold tabular-nums text-[#B45309] dark:text-[#FDE047]">
                        120 Vcoin
                      </span>
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={onPrimaryAction}
                  className="mt-5 inline-flex items-center justify-center gap-2 rounded-xl border-2 border-[#11131C] bg-[#48E58B] px-5 py-3 text-sm font-extrabold text-[#11131C] shadow-[3px_3px_0px_#11131C] transition-transform hover:-translate-y-0.5"
                >
                  <span>Claim Your First Vcoin</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}
        </div>
      </section>

      {children}

      {/* Interactive Cartoon Avatar & Decoration Try-On */}
      <section
        id="avatar-shop"
        className="border-t-2 border-[#11131C] dark:border-[#323958]"
      >
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <div className="grid items-center gap-8 lg:grid-cols-12">
          {/* Live Animated Avatar Card */}
          <div className="lg:col-span-5">
            <div className="rounded-2xl border-2 border-[#11131C] bg-[#ECEEFF] p-6 shadow-[4px_4px_0px_#11131C] dark:border-[#323958] dark:bg-[#171B2A] dark:shadow-[4px_4px_0px_#06070C]">
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs font-extrabold text-[#4B55F6] uppercase dark:text-[#8B95FF]">
                  Live Avatar Try-On
                </span>
                <span className="inline-flex items-center gap-1 font-mono text-xs font-extrabold tabular-nums text-[#B45309] dark:text-[#FDE047]">
                  <VcoinLogoIcon className="h-4 w-4" />
                  <span>{selectedDeco.price} Vcoin</span>
                </span>
              </div>

              {/* Centered Avatar + Animated SVG Overlay */}
              <div className="my-8 flex flex-col items-center justify-center">
                <div className="relative h-28 w-28 sm:h-32 sm:w-32">
                  {christmasMode && (
                    <SantaHatSvg className="pointer-events-none absolute -top-6 -right-3 z-30 h-11 w-12 rotate-[16deg]" />
                  )}
                  <img
                    src={selectedAvatar.image}
                    alt={selectedAvatar.label}
                    className="h-full w-full rounded-full border-2 border-[#11131C] bg-white object-cover shadow-[3px_3px_0px_#11131C] dark:border-[#353D5E]"
                  />
                  <AvatarDecorationOverlay decorationId={selectedDeco.id} />
                  <span
                    aria-hidden="true"
                    className="absolute right-1 bottom-1 z-20 h-5 w-5 rounded-full border-2 border-[#11131C] bg-[#48E58B]"
                  />
                </div>

                <h3 className="mt-6 font-display text-2xl font-extrabold text-[#11131C] dark:text-[#F1F4FF]">
                  {selectedDeco.name}
                </h3>
                <p className="mt-1 font-mono text-xs font-bold text-[#4B55F6] dark:text-[#8B95FF]">
                  {selectedDeco.category} · Previewing on {selectedAvatar.label}
                </p>
                <p className="mt-2 max-w-sm text-center text-sm font-medium text-[#3B4260] dark:text-[#B8C1E6]">
                  {selectedDeco.description}
                </p>
              </div>

              <button
                type="button"
                onClick={onPrimaryAction}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl border-2 border-[#11131C] bg-[#48E58B] px-5 py-3 text-sm font-extrabold text-[#11131C] shadow-[3px_3px_0px_#11131C] transition-transform hover:-translate-y-0.5"
              >
                <span>Open Avatar Shop in App</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Right Picker Grid */}
          <div className="space-y-6 lg:col-span-7">
            <div>
              <p className="text-xs font-extrabold tracking-widest text-[#4B55F6] uppercase dark:text-[#8B95FF]">
                Avatar Shop · 12 Animated Frames
              </p>
              <h2 className="mt-2 font-display text-3xl font-extrabold tracking-tight text-[#11131C] dark:text-[#F1F4FF]">
                Mix cartoon avatars with animated comic frames
              </h2>
              <p className="mt-2 text-sm leading-relaxed font-medium text-[#3B4260] dark:text-[#B8C1E6]">
                Click any character and frame below to preview how your profile
                shines inside servers, voice rooms, and direct messages.
              </p>
            </div>

            {/* Step 1: Character Picker */}
            <div>
              <p className="mb-2.5 font-mono text-xs font-extrabold text-[#11131C] uppercase dark:text-[#CBD3F2]">
                1. Pick a Cartoon Character
              </p>
              <div className="flex flex-wrap items-center gap-3">
                {avatarChoices.map((avatar) => {
                  const isSelected = avatar.id === selectedAvatar.id;
                  return (
                    <button
                      key={avatar.id}
                      type="button"
                      onClick={() => setSelectedAvatarId(avatar.id)}
                      title={avatar.label}
                      className={`group flex items-center gap-2 rounded-xl border-2 px-3 py-2 text-xs font-extrabold transition-transform hover:-translate-y-0.5 ${
                        isSelected
                          ? 'border-[#11131C] bg-[#4B55F6] text-white shadow-[2px_2px_0px_#11131C] dark:border-[#8B95FF]'
                          : 'border-[#11131C] bg-[#ECEEFF] text-[#11131C] shadow-[2px_2px_0px_#11131C] dark:border-[#323958] dark:bg-[#242A42] dark:text-[#F1F4FF] dark:shadow-[2px_2px_0px_#06070C]'
                      }`}
                    >
                      <img
                        src={avatar.image}
                        alt={avatar.label}
                        className="h-7 w-7 rounded-full border border-[#11131C] bg-white object-cover"
                      />
                      <span>{avatar.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Step 2: Frame Picker */}
            <div>
              <p className="mb-2.5 font-mono text-xs font-extrabold text-[#11131C] uppercase dark:text-[#CBD3F2]">
                2. Try an Animated Frame
              </p>
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                {AVATAR_DECORATIONS.map((deco) => {
                  const active = deco.id === selectedDeco.id;
                  return (
                    <button
                      key={deco.id}
                      type="button"
                      onClick={() => setSelectedDeco(deco)}
                      className={`flex items-center gap-2.5 rounded-xl border-2 p-2.5 text-left transition-transform hover:-translate-y-0.5 ${
                        active
                          ? 'border-[#11131C] bg-[#FDE047] text-[#11131C] shadow-[3px_3px_0px_#11131C]'
                          : 'border-[#11131C] bg-[#ECEEFF] text-[#11131C] shadow-[2px_2px_0px_#11131C] dark:border-[#323958] dark:bg-[#242A42] dark:text-[#F1F4FF] dark:shadow-[2px_2px_0px_#06070C]'
                      }`}
                    >
                      <div className="relative h-8 w-8 shrink-0">
                        <img
                          src={selectedAvatar.image}
                          alt=""
                          aria-hidden="true"
                          className="h-8 w-8 rounded-full border border-[#11131C] bg-white object-cover"
                        />
                        <AvatarDecorationOverlay decorationId={deco.id} />
                      </div>
                      <div className="min-w-0">
                        <p className="truncate font-display text-xs font-extrabold">
                          {deco.name}
                        </p>
                        <p
                          className={`font-mono text-[10px] font-bold tabular-nums ${
                            active
                              ? 'text-[#78350F]'
                              : 'text-[#4B55F6] dark:text-[#FDE047]'
                          }`}
                        >
                          {deco.price} Vcoin
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
        </div>
      </section>

      {/* Cartoon Themes & Built-In Perks */}
      <section className="border-t-2 border-[#11131C] bg-[#D0D6FF] py-14 dark:border-[#323958] dark:bg-[#171B2A]">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="grid gap-5 md:grid-cols-3">
            <article className="flex flex-col justify-between rounded-2xl border-2 border-[#11131C] bg-[#ECEEFF] p-6 shadow-[3px_3px_0px_#11131C] dark:border-[#323958] dark:bg-[#242A42] dark:shadow-[3px_3px_0px_#06070C]">
              <div>
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs font-extrabold text-[#4B55F6] dark:text-[#8B95FF]">
                    DAY & NIGHT COMIC INK
                  </span>
                  {themeMode === 'dark' ? (
                    <Moon className="h-5 w-5 text-[#FDE047]" />
                  ) : (
                    <Sun className="h-5 w-5 text-[#4B55F6]" />
                  )}
                </div>
                <h3 className="mt-3 font-display text-xl font-extrabold text-[#11131C] dark:text-[#F1F4FF]">
                  Periwinkle Light & Midnight Dark
                </h3>
                <p className="mt-2 text-sm leading-relaxed font-medium text-[#3B4260] dark:text-[#B8C1E6]">
                  Flip instantly between crisp comic-book day contrast and deep
                  slate night mode without losing a single ink outline.
                </p>
              </div>
              {onToggleTheme && (
                <button
                  type="button"
                  onClick={onToggleTheme}
                  className="mt-5 inline-flex items-center justify-center gap-2 rounded-xl border-2 border-[#11131C] bg-white px-4 py-2 text-xs font-extrabold text-[#11131C] shadow-[2px_2px_0px_#11131C] transition-transform hover:-translate-y-0.5 dark:border-[#353D5E] dark:bg-[#171B2A] dark:text-[#F1F4FF]"
                >
                  {themeMode === 'dark' ? (
                    <Sun className="h-3.5 w-3.5 text-[#FDE047]" />
                  ) : (
                    <Moon className="h-3.5 w-3.5 text-[#4B55F6]" />
                  )}
                  <span>
                    Switch to {themeMode === 'dark' ? 'Light' : 'Dark'} Mode
                  </span>
                </button>
              )}
            </article>

            <article className="flex flex-col justify-between rounded-2xl border-2 border-[#11131C] bg-[#ECEEFF] p-6 shadow-[3px_3px_0px_#11131C] dark:border-[#323958] dark:bg-[#242A42] dark:shadow-[3px_3px_0px_#06070C]">
              <div>
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs font-extrabold text-[#DC2626] dark:text-[#FB7185]">
                    SEASONAL SNOWFALL
                  </span>
                  <Snowflake className="h-5 w-5 text-[#DC2626] dark:text-[#67E8F9]" />
                </div>
                <h3 className="mt-3 font-display text-xl font-extrabold text-[#11131C] dark:text-[#F1F4FF]">
                  Festive Christmas Mode
                </h3>
                <p className="mt-2 text-sm leading-relaxed font-medium text-[#3B4260] dark:text-[#B8C1E6]">
                  Celebrate the holidays with gentle snowfall, glowing garland
                  bulbs across the top bar, and a cozy Santa hat on your mascot.
                </p>
              </div>
              {onToggleChristmas && (
                <button
                  type="button"
                  onClick={onToggleChristmas}
                  className={`mt-5 inline-flex items-center justify-center gap-2 rounded-xl border-2 border-[#11131C] px-4 py-2 text-xs font-extrabold shadow-[2px_2px_0px_#11131C] transition-transform hover:-translate-y-0.5 ${
                    christmasMode
                      ? 'bg-[#DC2626] text-white'
                      : 'bg-[#48E58B] text-[#11131C]'
                  }`}
                >
                  <Snowflake className="h-3.5 w-3.5" />
                  <span>
                    {christmasMode
                      ? 'Christmas Theme: Active'
                      : 'Turn On Christmas Snow'}
                  </span>
                </button>
              )}
            </article>

            <article className="flex flex-col justify-between rounded-2xl border-2 border-[#11131C] bg-[#ECEEFF] p-6 shadow-[3px_3px_0px_#11131C] dark:border-[#323958] dark:bg-[#242A42] dark:shadow-[3px_3px_0px_#06070C]">
              <div>
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs font-extrabold text-[#16A34A] dark:text-[#48E58B]">
                    INSTANT SERVER PULSE
                  </span>
                  <Zap className="h-5 w-5 text-[#16A34A] dark:text-[#48E58B]" />
                </div>
                <h3 className="mt-3 font-display text-xl font-extrabold text-[#11131C] dark:text-[#F1F4FF]">
                  Hover Previews & Smart Sync
                </h3>
                <p className="mt-2 text-sm leading-relaxed font-medium text-[#3B4260] dark:text-[#B8C1E6]">
                  Hover any server on the left rail to see active voice callers
                  and live screen shares before clicking in—synced in real time.
                </p>
              </div>
              <div className="mt-5 flex items-center gap-2 font-mono text-xs font-extrabold text-[#4B55F6] dark:text-[#8B95FF]">
                <ShieldCheck className="h-4 w-4 shrink-0" />
                <span>Synced across web & upcoming Windows app</span>
              </div>
            </article>
          </div>
        </div>
      </section>

      {/* Cartoon FAQ Accordion */}
      <section id="faq" className="mx-auto max-w-4xl px-4 pb-4 pt-16 sm:px-6">
        <div className="text-center">
          <p className="text-xs font-extrabold tracking-widest text-[#4B55F6] uppercase dark:text-[#8B95FF]">
            Quick Answers
          </p>
          <h2 className="mt-2 font-display text-3xl font-extrabold tracking-tight text-[#11131C] dark:text-[#F1F4FF]">
            Everything you might wonder about Voskchat
          </h2>
        </div>

        <div className="mt-8 space-y-3.5">
          {FAQ_ITEMS.map((item) => {
            const isOpen = openFaqId === item.id;
            return (
              <div
                key={item.id}
                className="overflow-hidden rounded-2xl border-2 border-[#11131C] bg-[#ECEEFF] shadow-[3px_3px_0px_#11131C] dark:border-[#323958] dark:bg-[#171B2A] dark:shadow-[3px_3px_0px_#06070C]"
              >
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => setOpenFaqId(isOpen ? '' : item.id)}
                  className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left font-display text-base font-extrabold text-[#11131C] transition-colors hover:bg-[#D0D6FF]/50 dark:text-[#F1F4FF] dark:hover:bg-[#242A42]"
                >
                  <span>{item.question}</span>
                  <ChevronDown
                    className={`h-5 w-5 shrink-0 transition-transform duration-200 ${
                      isOpen ? 'rotate-180 text-[#4B55F6] dark:text-[#48E58B]' : ''
                    }`}
                  />
                </button>
                {isOpen && (
                  <div className="border-t-2 border-[#11131C]/15 bg-white/75 px-5 py-4 text-sm leading-relaxed font-medium text-[#2A304A] dark:border-[#323958] dark:bg-[#242A42]/60 dark:text-[#CBD3F2]">
                    {item.answer}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </>
  );
};
