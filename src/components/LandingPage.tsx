import React from 'react';
import {
  ArrowRight,
  Download,
  Hash,
  MessageSquare,
  MonitorUp,
  Users,
  Volume2,
} from 'lucide-react';
import { CARTOON_AVATAR_PRESETS } from '../utils/onboardingValidation';
import { CADENCE_LOGO_SRC } from './AppLoadingSplash';

interface LandingPageProps {
  isAuthenticated: boolean;
  hasCompletedOnboarding: boolean;
  onPrimaryAction: () => void;
  onSignInAction: () => void;
}

export const LandingPage: React.FC<LandingPageProps> = ({
  isAuthenticated,
  hasCompletedOnboarding,
  onPrimaryAction,
  onSignInAction,
}) => {
  const ctaLabel = isAuthenticated
    ? hasCompletedOnboarding
      ? 'Open App'
      : 'Finish Setup'
    : 'Get Started';

  return (
    <div className="min-h-screen bg-[#DCE0FF] text-[#11131C]">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 border-b-2 border-[#11131C] bg-[#D0D6FF]/95 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <a
            href="#top"
            className="flex shrink-0 items-center gap-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4B55F6]"
          >
            <span className="flex h-9 w-9 items-center justify-center overflow-hidden rounded-xl border-2 border-[#11131C] bg-white shadow-[2px_2px_0px_#11131C]">
              <img
                src={CADENCE_LOGO_SRC}
                alt="Voskchat logo"
                className="h-8 w-8 object-contain"
              />
            </span>
            <span className="font-display text-lg font-extrabold tracking-tight text-[#11131C]">
              Voskchat
            </span>
          </a>

          <nav
            aria-label="Primary navigation"
            className="hidden items-center gap-8 md:flex"
          >
            <a
              href="#features"
              className="shrink-0 whitespace-nowrap text-sm font-bold text-[#2A304A] transition-colors hover:text-[#4B55F6]"
            >
              Features
            </a>
            <a
              href="#servers"
              className="shrink-0 whitespace-nowrap text-sm font-bold text-[#2A304A] transition-colors hover:text-[#4B55F6]"
            >
              Servers & Voice
            </a>
            <a
              href="#friends"
              className="shrink-0 whitespace-nowrap text-sm font-bold text-[#2A304A] transition-colors hover:text-[#4B55F6]"
            >
              Friends & DMs
            </a>
          </nav>

          <div className="flex shrink-0 items-center gap-3">
            {!isAuthenticated && (
              <button
                type="button"
                onClick={onSignInAction}
                className="hidden whitespace-nowrap text-sm font-bold text-[#11131C] transition-colors hover:text-[#4B55F6] sm:inline-block"
              >
                Log In
              </button>
            )}
            <button
              type="button"
              onClick={onPrimaryAction}
              className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border-2 border-[#11131C] bg-[#48E58B] px-4 py-2 text-sm font-extrabold text-[#11131C] shadow-[2px_2px_0px_#11131C] transition-transform hover:-translate-y-0.5"
            >
              <span>{ctaLabel}</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      <main id="top">
        {/* Hero */}
        <section className="mx-auto max-w-6xl px-4 pb-16 pt-10 sm:px-6 sm:pt-16">
          <div className="grid items-center gap-10 lg:grid-cols-12 lg:gap-12">
            <div className="lg:col-span-6">
              <p className="text-xs font-extrabold tracking-widest text-[#4B55F6] uppercase">
                Servers · Voice Channels · Direct Messages
              </p>

              <h1
                className="mt-4 font-display font-extrabold leading-[1.06] tracking-tight text-[#11131C]"
                style={{
                  fontSize: 'clamp(2.25rem, 4vw, 3.75rem)',
                  textWrap: 'balance',
                }}
              >
                Hang out, talk in voice, and chat in cartoon style.
              </h1>

              <p className="mt-5 max-w-xl text-base leading-relaxed font-medium text-[#2A304A] sm:text-lg">
                Create servers for your friends, hop into live voice channels,
                share your screen, add friends by username, and send real-time
                direct messages inside a crisp comic-ink workspace.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3.5">
                <button
                  type="button"
                  onClick={onPrimaryAction}
                  className="inline-flex items-center gap-2 rounded-xl border-2 border-[#11131C] bg-[#48E58B] px-6 py-3.5 text-base font-extrabold text-[#11131C] shadow-[3px_3px_0px_#11131C] transition-transform hover:-translate-y-0.5"
                >
                  <span>{ctaLabel}</span>
                  <ArrowRight className="h-4 w-4" />
                </button>

                <div
                  className="inline-flex items-center gap-2.5 rounded-xl border-2 border-[#11131C] bg-[#ECEEFF] px-4 py-3 text-sm font-extrabold text-[#11131C] shadow-[3px_3px_0px_#11131C]"
                  title="Voskchat for Windows desktop app is currently in development"
                >
                  <Download className="h-4 w-4 text-[#4B55F6]" />
                  <span>Download Windows</span>
                  <span className="rounded-full border border-[#11131C] bg-[#FDE047] px-2 py-0.5 font-mono text-[10px] font-extrabold text-[#11131C] shadow-[1px_1px_0px_#11131C]">
                    Coming Soon
                  </span>
                </div>
              </div>
            </div>

            <div className="lg:col-span-6 flex items-center justify-center py-4">
              <div className="relative flex flex-col items-center justify-center">
                <img
                  src={CADENCE_LOGO_SRC}
                  alt="Voskchat mascot"
                  className="voskchat-hero-mascot relative z-10 h-64 w-64 object-contain sm:h-80 sm:w-80 select-none filter drop-shadow-[0_16px_28px_rgba(75,85,246,0.3)]"
                />
                <div className="voskchat-mascot-shadow mt-2 h-4 w-48 rounded-full bg-[#11131C]/25 blur-[2px]" />
              </div>
            </div>
          </div>
        </section>

        {/* Features Bento */}
        <section
          id="features"
          className="border-t-2 border-[#11131C] bg-[#D0D6FF] py-16"
        >
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="max-w-2xl">
              <p className="text-xs font-extrabold tracking-widest text-[#4B55F6] uppercase">
                Everything Discord Does, Styled Your Way
              </p>
              <h2 className="mt-2 font-display text-3xl font-extrabold tracking-tight text-[#11131C]">
                Built for real servers, real friends, and live calls
              </h2>
            </div>

            <div className="mt-8 grid grid-cols-1 gap-5 md:grid-cols-3">
              <article
                id="servers"
                className="rounded-2xl border-2 border-[#11131C] bg-[#ECEEFF] p-6 shadow-[3px_3px_0px_#11131C] md:col-span-2"
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs font-extrabold text-[#4B55F6]">
                    01. SERVERS & CHANNELS
                  </span>
                  <Hash className="h-5 w-5 text-[#11131C]" />
                </div>
                <h3 className="mt-3 font-display text-xl font-extrabold text-[#11131C]">
                  Organize your community into text and voice channels
                </h3>
                <p className="mt-2 text-sm leading-relaxed font-medium text-[#3B4260]">
                  Create your own servers, add text channels like #general or
                  voice rooms like General and Gaming, and see who is currently
                  connected in real time.
                </p>
              </article>

              <article className="rounded-2xl border-2 border-[#11131C] bg-[#A5AEFF] p-6 shadow-[3px_3px_0px_#11131C]">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs font-extrabold text-[#11131C]">
                    02. VOICE & SCREEN SHARE
                  </span>
                  <MonitorUp className="h-5 w-5 text-[#11131C]" />
                </div>
                <h3 className="mt-3 font-display text-xl font-extrabold text-[#11131C]">
                  Drop into voice with one click
                </h3>
                <p className="mt-2 text-sm leading-relaxed font-medium text-[#1C2033]">
                  Join any voice channel, mute or deafen from the bottom user
                  dock, and share your screen live with the room.
                </p>
              </article>

              <article
                id="friends"
                className="rounded-2xl border-2 border-[#11131C] bg-[#ECEEFF] p-6 shadow-[3px_3px_0px_#11131C]"
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs font-extrabold text-[#4B55F6]">
                    03. FRIENDS & REQUESTS
                  </span>
                  <Users className="h-5 w-5 text-[#11131C]" />
                </div>
                <h3 className="mt-3 font-display text-xl font-extrabold text-[#11131C]">
                  Find people by @username
                </h3>
                <p className="mt-2 text-sm leading-relaxed font-medium text-[#3B4260]">
                  Send friend requests, accept incoming invites, see Online,
                  All, Pending, and Blocked tabs, and start direct messages.
                </p>
              </article>

              <article className="rounded-2xl border-2 border-[#11131C] bg-[#ECEEFF] p-6 shadow-[3px_3px_0px_#11131C] md:col-span-2">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs font-extrabold text-[#4B55F6]">
                    04. REAL ACCOUNTS & CARTOON AVATARS
                  </span>
                  <MessageSquare className="h-5 w-5 text-[#11131C]" />
                </div>
                <h3 className="mt-3 font-display text-xl font-extrabold text-[#11131C]">
                  Sign in once and keep your servers and DMs synced
                </h3>
                <p className="mt-2 text-sm leading-relaxed font-medium text-[#3B4260]">
                  Every user signs in with their Google account, picks their
                  display name, @username, and cartoon avatar during onboarding,
                  and connects with real people—never bots.
                </p>
                <div className="mt-4 flex items-center gap-2">
                  {CARTOON_AVATAR_PRESETS.map((preset, idx) => (
                    <img
                      key={preset.id}
                      src={preset.image}
                      alt={preset.label}
                      className="anim-float h-9 w-9 rounded-full border-2 border-[#11131C] object-cover transition-transform hover:scale-110"
                      style={{ animationDelay: `${idx * -0.55}s` }}
                    />
                  ))}
                </div>
              </article>
            </div>
          </div>
        </section>

        {/* Bottom CTA */}
        <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
          <div className="flex flex-col items-start justify-between gap-6 rounded-2xl border-2 border-[#11131C] bg-[#4B55F6] p-8 text-white shadow-[4px_4px_0px_#11131C] md:flex-row md:items-center">
            <div className="max-w-xl">
              <h2 className="font-display text-2xl font-extrabold tracking-tight sm:text-3xl">
                Ready to open Voskchat?
              </h2>
              <p className="mt-2 text-sm font-medium text-white/85">
                Log in with Google, pick your username and avatar, and join the
                conversation.
              </p>
            </div>

            <button
              type="button"
              onClick={onPrimaryAction}
              className="inline-flex shrink-0 items-center gap-2 rounded-xl border-2 border-[#11131C] bg-[#48E58B] px-6 py-3.5 text-base font-extrabold text-[#11131C] shadow-[3px_3px_0px_#11131C] transition-transform hover:-translate-y-0.5"
            >
              <span>{ctaLabel}</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </section>
      </main>

      <footer className="border-t-2 border-[#11131C] bg-[#C8CEFF] py-8">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-4 px-4 text-xs font-bold text-[#2A304A] sm:flex-row sm:items-center sm:px-6">
          <div className="flex items-center gap-2 text-[#11131C]">
            <img
              src={CADENCE_LOGO_SRC}
              alt="Voskchat logo"
              className="h-6 w-6 rounded-lg border border-[#11131C] bg-white object-contain"
            />
            <span className="font-display text-sm font-extrabold">Voskchat</span>
            <span>· Voice & Community Chat</span>
          </div>
          <div className="flex items-center gap-6">
            <a href="#features" className="hover:text-[#11131C]">
              Features
            </a>
            <a href="#servers" className="hover:text-[#11131C]">
              Servers
            </a>
            <button
              type="button"
              onClick={onSignInAction}
              className="hover:text-[#11131C]"
            >
              Log In
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
};
