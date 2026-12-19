import React from 'react';
import {
  ArrowRight,
  Download,
  Gift,
  Hash,
  MessageSquare,
  MonitorUp,
  Moon,
  Radio,
  Snowflake,
  Sun,
  Users,
} from 'lucide-react';
import { CARTOON_AVATAR_PRESETS } from '../utils/onboardingValidation';
import { ThemeMode } from '../utils/theme';
import { CADENCE_LOGO_SRC } from './AppLoadingSplash';
import {
  ChristmasGarland,
  SantaHatSvg,
  SnowfallOverlay,
} from './ChristmasThemeOverlay';
import { LandingShowcaseSections } from './LandingShowcaseSections';
import { VcoinLogoIcon } from './QuestsView';
import cartoonSantaBuddyImg from '../assets/images/cartoon_santa_buddy.png';

interface LandingPageProps {
  isAuthenticated: boolean;
  hasCompletedOnboarding: boolean;
  isResolvingProfile?: boolean;
  needsOnboarding?: boolean;
  themeMode?: ThemeMode;
  onToggleTheme?: () => void;
  christmasMode?: boolean;
  onToggleChristmas?: () => void;
  onPrimaryAction: () => void;
  onSignInAction: () => void;
}

export const LandingPage: React.FC<LandingPageProps> = ({
  isAuthenticated,
  hasCompletedOnboarding,
  isResolvingProfile = false,
  needsOnboarding = false,
  themeMode = 'light',
  onToggleTheme,
  christmasMode = true,
  onToggleChristmas,
  onPrimaryAction,
  onSignInAction,
}) => {
  const ctaLabel = isAuthenticated
    ? needsOnboarding && !hasCompletedOnboarding
      ? 'Finish Setup'
      : 'Open App'
    : 'Get Started';

  return (
    <div
      className={`landing-cartoon relative min-h-screen text-[#11131C] dark:text-[#F1F4FF] ${
        christmasMode
          ? 'bg-[#E6F2FA] dark:bg-[#0B151A]'
          : 'bg-[#DCE0FF] dark:bg-[#0F111A]'
      }`}
    >
      {christmasMode && (
        <>
          <ChristmasGarland className="z-40" />
          <SnowfallOverlay zIndexClass="z-20" />
        </>
      )}

      {/* Top Bar */}
      <header
        className={`sticky top-0 z-30 border-b-2 border-[#11131C] backdrop-blur-sm dark:border-[#323958] ${
          christmasMode
            ? 'bg-[#DCECF8]/95 dark:bg-[#101E26]/95'
            : 'bg-[#D0D6FF]/95 dark:bg-[#171B2A]/95'
        }`}
      >
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <a
            href="#top"
            className="flex shrink-0 items-center gap-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4B55F6]"
          >
            <span className="relative flex h-9 w-9 items-center justify-center rounded-xl border-2 border-[#11131C] bg-white shadow-[2px_2px_0px_#11131C] dark:border-[#353D5E] dark:bg-[#242A42] dark:shadow-[2px_2px_0px_#06070C]">
              {christmasMode && (
                <SantaHatSvg className="pointer-events-none absolute -top-3 -right-1.5 z-10 h-5 w-6 rotate-[16deg]" />
              )}
              <img
                src={CADENCE_LOGO_SRC}
                alt="Voskchat logo"
                className="h-8 w-8 rounded-lg object-contain"
              />
            </span>
            <span className="font-display text-lg font-extrabold tracking-tight text-[#11131C] dark:text-[#F1F4FF]">
              Voskchat
            </span>
          </a>

          <nav
            aria-label="Primary navigation"
            className="hidden items-center gap-7 md:flex"
          >
            <a
              href="#studio"
              className="shrink-0 whitespace-nowrap text-sm font-bold text-[#2A304A] transition-colors hover:text-[#4B55F6] dark:text-[#B8C1E6] dark:hover:text-[#8B95FF]"
            >
              Live Studio
            </a>
            <a
              href="#features"
              className="shrink-0 whitespace-nowrap text-sm font-bold text-[#2A304A] transition-colors hover:text-[#4B55F6] dark:text-[#B8C1E6] dark:hover:text-[#8B95FF]"
            >
              Features
            </a>
            <a
              href="#avatar-shop"
              className="shrink-0 whitespace-nowrap text-sm font-bold text-[#2A304A] transition-colors hover:text-[#4B55F6] dark:text-[#B8C1E6] dark:hover:text-[#8B95FF]"
            >
              Avatar Shop
            </a>
            <a
              href="#faq"
              className="shrink-0 whitespace-nowrap text-sm font-bold text-[#2A304A] transition-colors hover:text-[#4B55F6] dark:text-[#B8C1E6] dark:hover:text-[#8B95FF]"
            >
              FAQ
            </a>
          </nav>

          <div className="flex shrink-0 items-center gap-3">
            {onToggleChristmas && (
              <button
                type="button"
                onClick={onToggleChristmas}
                aria-label={
                  christmasMode
                    ? 'Disable Christmas theme'
                    : 'Enable Christmas theme'
                }
                title={
                  christmasMode ? 'Christmas theme: ON' : 'Christmas theme: OFF'
                }
                className={`flex h-9 w-9 items-center justify-center rounded-xl border-2 border-[#11131C] shadow-[2px_2px_0px_#11131C] transition-transform hover:-translate-y-0.5 dark:border-[#353D5E] dark:shadow-[2px_2px_0px_#06070C] ${
                  christmasMode
                    ? 'bg-[#DC2626] text-white'
                    : 'bg-[#ECEEFF] text-[#11131C] dark:bg-[#242A42] dark:text-[#CBD3F2]'
                }`}
              >
                <Snowflake className="h-4 w-4" />
              </button>
            )}
            {onToggleTheme && (
              <button
                type="button"
                onClick={onToggleTheme}
                aria-label={
                  themeMode === 'dark'
                    ? 'Switch to light mode'
                    : 'Switch to dark mode'
                }
                title={
                  themeMode === 'dark'
                    ? 'Switch to light mode'
                    : 'Switch to dark mode'
                }
                className="flex h-9 w-9 items-center justify-center rounded-xl border-2 border-[#11131C] bg-[#ECEEFF] text-[#11131C] shadow-[2px_2px_0px_#11131C] transition-transform hover:-translate-y-0.5 dark:border-[#353D5E] dark:bg-[#242A42] dark:text-[#FDE047] dark:shadow-[2px_2px_0px_#06070C]"
              >
                {themeMode === 'dark' ? (
                  <Sun className="h-4 w-4" />
                ) : (
                  <Moon className="h-4 w-4" />
                )}
              </button>
            )}
            {!isAuthenticated && (
              <button
                type="button"
                onClick={onSignInAction}
                className="hidden whitespace-nowrap text-sm font-bold text-[#11131C] transition-colors hover:text-[#4B55F6] dark:text-[#F1F4FF] dark:hover:text-[#8B95FF] sm:inline-block"
              >
                Log In
              </button>
            )}
            <button
              type="button"
              onClick={onPrimaryAction}
              className="toon-cta-btn inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border-2 border-[#11131C] bg-[#48E58B] px-4 py-2 text-sm font-extrabold text-[#11131C] shadow-[2px_2px_0px_#11131C] dark:border-[#07090E] dark:shadow-[2px_2px_0px_#06070C]"
            >
              <span aria-hidden="true" className="toon-cta-sheen" />
              <span className="relative z-10">{ctaLabel}</span>
              <span className="toon-cta-arrow relative z-10">
                <ArrowRight className="h-4 w-4" />
              </span>
            </button>
          </div>
        </div>
      </header>

      <main id="top">
        {/* Hero */}
        <section className="mx-auto max-w-6xl px-4 pb-16 pt-10 sm:px-6 sm:pt-16">
          <div className="grid items-center gap-10 lg:grid-cols-12 lg:gap-12">
            <div className="lg:col-span-6">
              <p className="text-xs font-extrabold tracking-widest text-[#4B55F6] uppercase dark:text-[#8B95FF]">
                Servers · Voice Channels · 24/7 Music Bots · Avatar Shop
              </p>

              <h1
                aria-label="Hang out, talk in voice, and chat in cartoon style."
                className="hero-animated-title mt-4 font-display font-extrabold leading-[1.06] tracking-tight text-[#11131C] dark:text-[#F1F4FF]"
                style={{
                  fontSize: 'clamp(1.95rem, 3.45vw, 3.25rem)',
                  textWrap: 'balance',
                }}
              >
                {[
                  'Hang',
                  'out,',
                  'talk',
                  'in',
                  'voice,',
                  'and',
                  'chat',
                  'in',
                  'cartoon',
                  'style.',
                ].map((word, idx) => (
                  <span
                    key={`${word}-${idx}`}
                    aria-hidden="true"
                    className="hero-word"
                    style={{ '--word-idx': idx } as React.CSSProperties}
                  >
                    {word}
                  </span>
                ))}
              </h1>

              <p className="mt-5 max-w-xl text-base leading-relaxed font-medium text-[#2A304A] dark:text-[#B8C1E6] sm:text-lg">
                Create servers for your friends, hop into live voice channels,
                spin up 24/7 radio music bots, earn Vcoin quests for animated
                avatar frames, and share your screen inside a crisp comic-ink
                workspace.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3.5">
                <button
                  type="button"
                  onClick={onPrimaryAction}
                  className="toon-cta-btn inline-flex items-center gap-2 rounded-xl border-2 border-[#11131C] bg-[#48E58B] px-6 py-3.5 text-base font-extrabold text-[#11131C] shadow-[3px_3px_0px_#11131C] dark:border-[#07090E] dark:shadow-[3px_3px_0px_#06070C]"
                >
                  <span aria-hidden="true" className="toon-cta-sheen" />
                  <span className="relative z-10">{ctaLabel}</span>
                  <span className="toon-cta-arrow relative z-10">
                    <ArrowRight className="h-4 w-4" />
                  </span>
                </button>

                <div
                  className="inline-flex items-center gap-2.5 rounded-xl border-2 border-[#11131C] bg-[#ECEEFF] px-4 py-3 text-sm font-extrabold text-[#11131C] shadow-[3px_3px_0px_#11131C] dark:border-[#353D5E] dark:bg-[#242A42] dark:text-[#F1F4FF] dark:shadow-[3px_3px_0px_#06070C]"
                  title="Voskchat for Windows desktop app is currently in development"
                >
                  <Download className="h-4 w-4 text-[#4B55F6] dark:text-[#8B95FF]" />
                  <span>Download Windows</span>
                  <span className="rounded-full border border-[#11131C] bg-[#FDE047] px-2 py-0.5 font-mono text-[10px] font-extrabold text-[#11131C] shadow-[1px_1px_0px_#11131C]">
                    Coming Soon
                  </span>
                </div>
              </div>

              <p className="mt-5 font-mono text-xs font-bold text-[#3B4260] dark:text-[#A5AEFF]">
                Sub-100ms live voice sync · 5 built-in radio bots · 12 animated
                avatar frames
              </p>
            </div>

            <div className="lg:col-span-6 flex items-center justify-center py-4">
              <div className="relative flex flex-col items-center justify-center">
                <div className="voskchat-hero-mascot flex items-end justify-center overflow-visible">
                  <div
                    className={`relative h-52 w-52 shrink-0 select-none sm:h-72 sm:w-72 ${
                      christmasMode ? 'translate-y-[16.2%]' : ''
                    }`}
                  >
                    {christmasMode && (
                      <SantaHatSvg className="pointer-events-none absolute top-[2%] left-[31%] z-20 h-auto w-[43%] rotate-[5deg] drop-shadow-[0_6px_10px_rgba(0,0,0,0.32)]" />
                    )}
                    <img
                      src={CADENCE_LOGO_SRC}
                      alt="Voskchat mascot"
                      className={`relative z-10 h-full w-full object-contain filter ${
                        christmasMode
                          ? 'drop-shadow-[0_16px_28px_rgba(220,38,38,0.28)]'
                          : 'drop-shadow-[0_16px_28px_rgba(75,85,246,0.3)]'
                      }`}
                    />
                  </div>
                  {christmasMode && (
                    <img
                      src={cartoonSantaBuddyImg}
                      alt="Cartoon Santa Claus waving"
                      className="-ml-10 h-[144px] w-[144px] shrink-0 select-none object-contain filter drop-shadow-[0_14px_24px_rgba(220,38,38,0.28)] sm:-ml-14 sm:h-[200px] sm:w-[200px]"
                    />
                  )}
                </div>
                <div
                  className={`voskchat-mascot-shadow mt-2 h-4 rounded-full bg-[#11131C]/25 blur-[2px] dark:bg-[#22C55E]/25 ${
                    christmasMode ? 'w-72 sm:w-96' : 'w-48'
                  }`}
                />
              </div>
            </div>
          </div>
        </section>

        {/* Interactive Studio + Features Bento + Avatar Try-On + Themes + FAQ */}
        <LandingShowcaseSections
          themeMode={themeMode}
          onToggleTheme={onToggleTheme}
          christmasMode={christmasMode}
          onToggleChristmas={onToggleChristmas}
          onPrimaryAction={onPrimaryAction}
        >
          {/* Features Bento */}
          <section
            id="features"
            className="border-t-2 border-[#11131C] bg-[#D0D6FF] py-16 dark:border-[#323958] dark:bg-[#171B2A]"
          >
            <div className="mx-auto max-w-6xl px-4 sm:px-6">
              <div className="max-w-2xl">
                <p className="text-xs font-extrabold tracking-widest text-[#4B55F6] uppercase dark:text-[#8B95FF]">
                  Everything Discord Does, Styled Your Way
                </p>
                <h2 className="mt-2 font-display text-3xl font-extrabold tracking-tight text-[#11131C] dark:text-[#F1F4FF]">
                  Built for real servers, real friends, and live calls
                </h2>
              </div>

              <div className="mt-8 grid grid-cols-1 gap-5 md:grid-cols-3">
                <article
                  id="servers"
                  className="rounded-2xl border-2 border-[#11131C] bg-[#ECEEFF] p-6 shadow-[3px_3px_0px_#11131C] dark:border-[#323958] dark:bg-[#242A42] dark:shadow-[3px_3px_0px_#06070C] md:col-span-2"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs font-extrabold text-[#4B55F6] dark:text-[#8B95FF]">
                      01. SERVERS & CHANNELS
                    </span>
                    <Hash className="h-5 w-5 text-[#11131C] dark:text-[#F1F4FF]" />
                  </div>
                  <h3 className="mt-3 font-display text-xl font-extrabold text-[#11131C] dark:text-[#F1F4FF]">
                    Organize your community into text and voice channels
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed font-medium text-[#3B4260] dark:text-[#B8C1E6]">
                    Create your own servers, add text channels like #general or
                    voice rooms like General and Gaming, and preview active
                    voice callers & live streams just by hovering a server icon.
                  </p>
                </article>

                <article className="rounded-2xl border-2 border-[#11131C] bg-[#A5AEFF] p-6 shadow-[3px_3px_0px_#11131C] dark:border-[#3F4875] dark:bg-[#2C3561] dark:shadow-[3px_3px_0px_#06070C]">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs font-extrabold text-[#11131C] dark:text-[#A5AEFF]">
                      02. VOICE & SCREEN SHARE
                    </span>
                    <MonitorUp className="h-5 w-5 text-[#11131C] dark:text-[#F1F4FF]" />
                  </div>
                  <h3 className="mt-3 font-display text-xl font-extrabold text-[#11131C] dark:text-[#F1F4FF]">
                    Drop into voice in under 100ms
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed font-medium text-[#1C2033] dark:text-[#CBD3F2]">
                    Join any voice channel, mute or deafen from the bottom user
                    dock, and broadcast your screen live with instant room sync.
                  </p>
                </article>

                <article
                  id="friends"
                  className="rounded-2xl border-2 border-[#11131C] bg-[#ECEEFF] p-6 shadow-[3px_3px_0px_#11131C] dark:border-[#323958] dark:bg-[#242A42] dark:shadow-[3px_3px_0px_#06070C]"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs font-extrabold text-[#4B55F6] dark:text-[#8B95FF]">
                      03. FRIENDS & REQUESTS
                    </span>
                    <Users className="h-5 w-5 text-[#11131C] dark:text-[#F1F4FF]" />
                  </div>
                  <h3 className="mt-3 font-display text-xl font-extrabold text-[#11131C] dark:text-[#F1F4FF]">
                    Find people by @username
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed font-medium text-[#3B4260] dark:text-[#B8C1E6]">
                    Send friend requests, accept incoming invites, browse
                    Online, All, Pending, and Blocked tabs, and start direct
                    messages with GIFs and stickers.
                  </p>
                </article>

                <article className="rounded-2xl border-2 border-[#11131C] bg-[#ECEEFF] p-6 shadow-[3px_3px_0px_#11131C] dark:border-[#323958] dark:bg-[#242A42] dark:shadow-[3px_3px_0px_#06070C] md:col-span-2">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs font-extrabold text-[#4B55F6] dark:text-[#8B95FF]">
                      04. REAL ACCOUNTS & CARTOON AVATARS
                    </span>
                    <MessageSquare className="h-5 w-5 text-[#11131C] dark:text-[#F1F4FF]" />
                  </div>
                  <h3 className="mt-3 font-display text-xl font-extrabold text-[#11131C] dark:text-[#F1F4FF]">
                    Sign in once and keep your servers and DMs synced
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed font-medium text-[#3B4260] dark:text-[#B8C1E6]">
                    Sign in with Google, pick your display name, @username, and
                    cartoon avatar during onboarding, and message real people
                    with reply threads and protected message deletes.
                  </p>
                  <div className="mt-4 flex items-center gap-2">
                    {CARTOON_AVATAR_PRESETS.map((preset, idx) => (
                      <img
                        key={preset.id}
                        src={preset.image}
                        alt={preset.label}
                        className="anim-float h-9 w-9 rounded-full border-2 border-[#11131C] object-cover transition-transform hover:scale-110 dark:border-[#07090E]"
                        style={{ animationDelay: `${idx * -0.55}s` }}
                      />
                    ))}
                  </div>
                </article>

                <article className="rounded-2xl border-2 border-[#11131C] bg-[#DCFCE7] p-6 shadow-[3px_3px_0px_#11131C] dark:border-[#166534] dark:bg-[#142A21] dark:shadow-[3px_3px_0px_#06070C] md:col-span-2">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs font-extrabold text-[#15803D] dark:text-[#48E58B]">
                      05. 24/7 MUSIC BOTS & /PLAY COMMANDS
                    </span>
                    <Radio className="h-5 w-5 text-[#11131C] dark:text-[#48E58B]" />
                  </div>
                  <h3 className="mt-3 font-display text-xl font-extrabold text-[#11131C] dark:text-[#F1F4FF]">
                    Five live radio stations & inline slash command pills
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed font-medium text-[#1C2033] dark:text-[#CBD3F2]">
                    Tune into Lofi, Hip-Hop, Rock, Pop, or Metal 24/7 channels—or
                    type <code className="font-mono font-extrabold">/play</code>,{' '}
                    <code className="font-mono font-extrabold">/join</code>, or{' '}
                    <code className="font-mono font-extrabold">/leave</code>{' '}
                    directly in chat with interactive parameter pills.
                  </p>
                </article>

                <article className="rounded-2xl border-2 border-[#11131C] bg-[#FEF3C7] p-6 shadow-[3px_3px_0px_#11131C] dark:border-[#B45309] dark:bg-[#2A2212] dark:shadow-[3px_3px_0px_#06070C]">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs font-extrabold text-[#B45309] dark:text-[#FDE047]">
                      06. VCOIN SHOP & GIFTS
                    </span>
                    <Gift className="h-5 w-5 text-[#B45309] dark:text-[#FDE047]" />
                  </div>
                  <h3 className="mt-3 font-display text-xl font-extrabold text-[#11131C] dark:text-[#F1F4FF]">
                    Quests, gift boxes & receipts
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed font-medium text-[#3B4260] dark:text-[#FEF3C7]/85">
                    Earn Vcoin from daily check-ins & voice hours, gift coins to
                    friends, unlock animated avatar frames, and view every
                    purchase invoice in Settings.
                  </p>
                  <div className="mt-4 flex items-center gap-2 font-mono text-xs font-extrabold tabular-nums text-[#B45309] dark:text-[#FDE047]">
                    <VcoinLogoIcon className="h-5 w-5" />
                    <span>+200 Daily · +100 Voice Hour</span>
                  </div>
                </article>
              </div>
            </div>
          </section>
        </LandingShowcaseSections>

        {/* Bottom CTA */}
        <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
          <div className="flex flex-col items-start justify-between gap-6 rounded-2xl border-2 border-[#11131C] bg-[#4B55F6] p-8 text-white shadow-[4px_4px_0px_#11131C] dark:border-[#353D5E] dark:shadow-[4px_4px_0px_#06070C] md:flex-row md:items-center">
            <div className="max-w-xl">
              <h2 className="font-display text-2xl font-extrabold tracking-tight sm:text-3xl">
                Ready to open Voskchat?
              </h2>
              <p className="mt-2 text-sm font-medium text-white/85">
                Log in with Google, pick your username and avatar, claim your
                daily Vcoin, and join the conversation.
              </p>
            </div>

            <button
              type="button"
              onClick={onPrimaryAction}
              className="toon-cta-btn inline-flex shrink-0 items-center gap-2 rounded-xl border-2 border-[#11131C] bg-[#48E58B] px-6 py-3.5 text-base font-extrabold text-[#11131C] shadow-[3px_3px_0px_#11131C] dark:border-[#07090E] dark:shadow-[3px_3px_0px_#06070C]"
            >
              <span aria-hidden="true" className="toon-cta-sheen" />
              <span className="relative z-10">{ctaLabel}</span>
              <span className="toon-cta-arrow relative z-10">
                <ArrowRight className="h-4 w-4" />
              </span>
            </button>
          </div>
        </section>
      </main>

      <footer className="border-t-2 border-[#11131C] bg-[#C8CEFF] py-8 dark:border-[#323958] dark:bg-[#131622]">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-4 px-4 text-xs font-bold text-[#2A304A] dark:text-[#8E98C2] sm:flex-row sm:items-center sm:px-6">
          <div className="flex items-center gap-2 text-[#11131C] dark:text-[#F1F4FF]">
            <img
              src={CADENCE_LOGO_SRC}
              alt="Voskchat logo"
              className="h-6 w-6 rounded-lg border border-[#11131C] bg-white object-contain dark:border-[#353D5E] dark:bg-[#242A42]"
            />
            <span className="font-display text-sm font-extrabold">Voskchat</span>
            <span>· Voice, Radio Bots & Community Chat</span>
          </div>
          <div className="flex flex-wrap items-center gap-6">
            <a
              href="#studio"
              className="hover:text-[#11131C] dark:hover:text-[#F1F4FF]"
            >
              Live Studio
            </a>
            <a
              href="#features"
              className="hover:text-[#11131C] dark:hover:text-[#F1F4FF]"
            >
              Features
            </a>
            <a
              href="#avatar-shop"
              className="hover:text-[#11131C] dark:hover:text-[#F1F4FF]"
            >
              Avatar Shop
            </a>
            <a
              href="#faq"
              className="hover:text-[#11131C] dark:hover:text-[#F1F4FF]"
            >
              FAQ
            </a>
            <button
              type="button"
              onClick={onSignInAction}
              className="hover:text-[#11131C] dark:hover:text-[#F1F4FF]"
            >
              Log In
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
};


