import React, { useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Loader2,
  MailCheck,
  Moon,
  Sun,
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import { CARTOON_AVATAR_PRESETS } from '../utils/onboardingValidation';
import { ThemeMode } from '../utils/theme';
import { CADENCE_LOGO_SRC } from './AppLoadingSplash';
import {
  ChristmasGarland,
  SantaHatSvg,
  SnowfallOverlay,
} from './ChristmasThemeOverlay';

interface AuthViewProps {
  onBackToLanding: () => void;
  themeMode?: ThemeMode;
  onToggleTheme?: () => void;
  christmasMode?: boolean;
}

export const AuthView: React.FC<AuthViewProps> = ({
  onBackToLanding,
  themeMode = 'light',
  onToggleTheme,
  christmasMode = true,
}) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);

  const handleSupabaseAuth = async (isSignup: boolean) => {
    setErrorMessage(null);
    setInfoMessage(null);
    const cleanEmail = email.trim();
    if (!cleanEmail || !password.trim()) {
      setErrorMessage('Please enter both email and password.');
      return;
    }
    if (isSignup && password.length < 6) {
      setErrorMessage('Password must be at least 6 characters.');
      return;
    }

    setIsSigningIn(true);
    try {
      if (isSignup) {
        const res = await supabase.auth.signUp({
          email: cleanEmail,
          password,
        });
        if (res.error) throw res.error;
        if (res.needsEmailConfirmation) {
          setInfoMessage(
            `Account created for ${cleanEmail}! Check your inbox to confirm your email, then click Log In (or turn off "Confirm email" in Supabase Authentication settings for instant login).`
          );
        }
      } else {
        const res = await supabase.auth.signInWithPassword({
          email: cleanEmail,
          password,
        });
        if (res.error) {
          if (res.error.message.toLowerCase().includes('email not confirmed')) {
            setErrorMessage(
              'Please confirm your email from your inbox first, or disable "Confirm email" in Supabase Dashboard -> Authentication -> Sign In / Providers -> Email.'
            );
          } else {
            throw res.error;
          }
        }
      }
    } catch (error: unknown) {
      setErrorMessage(
        error instanceof Error ? error.message : 'Authentication failed. Please try again.'
      );
    } finally {
      setIsSigningIn(false);
    }
  };

  return (
    <div
      className={`relative flex min-h-screen flex-col text-[#11131C] dark:text-[#F1F4FF] ${
        christmasMode
          ? 'bg-[#E6F2FA] dark:bg-[#0B151A]'
          : 'bg-[#DCE0FF] dark:bg-[#0F111A]'
      }`}
    >
      {christmasMode && (
        <>
          <ChristmasGarland className="z-40" />
          <SnowfallOverlay zIndexClass="z-0" />
        </>
      )}
      <header
        className={`relative z-10 border-b-2 border-[#11131C] dark:border-[#323958] ${
          christmasMode
            ? 'bg-[#DCECF8] dark:bg-[#101E26]'
            : 'bg-[#D0D6FF] dark:bg-[#171B2A]'
        }`}
      >
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4 sm:px-6">
          <button
            type="button"
            onClick={onBackToLanding}
            className="inline-flex items-center gap-2 rounded-lg border-2 border-[#11131C] bg-[#ECEEFF] px-3 py-1.5 text-xs font-extrabold text-[#11131C] shadow-[2px_2px_0px_#11131C] dark:border-[#353D5E] dark:bg-[#242A42] dark:text-[#F1F4FF] dark:shadow-[2px_2px_0px_#06070C]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to Home</span>
          </button>

          <div className="flex items-center gap-3">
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
                className="flex h-8 w-8 items-center justify-center rounded-lg border-2 border-[#11131C] bg-[#ECEEFF] text-[#11131C] shadow-[2px_2px_0px_#11131C] dark:border-[#353D5E] dark:bg-[#242A42] dark:text-[#FDE047] dark:shadow-[2px_2px_0px_#06070C]"
              >
                {themeMode === 'dark' ? (
                  <Sun className="h-3.5 w-3.5" />
                ) : (
                  <Moon className="h-3.5 w-3.5" />
                )}
              </button>
            )}
            <div className="flex items-center gap-2">
              <span className="relative flex h-8 w-8 items-center justify-center rounded-lg border-2 border-[#11131C] bg-white shadow-[2px_2px_0px_#11131C] dark:border-[#353D5E] dark:bg-[#242A42] dark:shadow-[2px_2px_0px_#06070C]">
                {christmasMode && (
                  <SantaHatSvg className="pointer-events-none absolute -top-2.5 -right-1.5 z-10 h-4 w-5 rotate-[16deg]" />
                )}
                <img
                  src={CADENCE_LOGO_SRC}
                  alt="Voskchat logo"
                  className="h-7 w-7 rounded object-contain"
                />
              </span>
              <span className="font-display text-base font-extrabold text-[#11131C] dark:text-[#F1F4FF]">
                Voskchat
              </span>
            </div>
          </div>
        </div>
      </header>

      <main className="relative z-10 mx-auto flex w-full max-w-5xl flex-1 items-center px-4 py-10 sm:px-6">
        <div className="grid w-full overflow-hidden rounded-2xl border-2 border-[#11131C] bg-[#ECEEFF] shadow-[5px_5px_0px_#11131C] dark:border-[#323958] dark:bg-[#242A42] dark:shadow-[5px_5px_0px_#06070C] lg:grid-cols-12">
          <div className="flex flex-col justify-center p-6 sm:p-10 lg:col-span-7">
            <p className="text-xs font-extrabold tracking-widest text-[#4B55F6] uppercase dark:text-[#8B95FF]">
              Welcome Back
            </p>
            <h1 className="mt-2 font-display text-3xl font-extrabold tracking-tight text-[#11131C] dark:text-[#F1F4FF]">
              Log in or create account
            </h1>
            <p className="mt-2.5 text-sm leading-relaxed font-medium text-[#3B4260] dark:text-[#B8C1E6]">
              Sign in or register with your email to access your servers,
              friends list, direct messages, and live voice channels.
            </p>

            {errorMessage && (
              <div
                role="alert"
                className="mt-5 flex items-start gap-2.5 rounded-xl border-2 border-[#11131C] bg-[#FFE4E8] p-3.5 text-xs font-bold text-[#9F1239] dark:border-[#6B2137] dark:bg-[#3A1924] dark:text-[#FDA4AF]"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{errorMessage}</span>
              </div>
            )}

            {infoMessage && (
              <div
                role="status"
                className="mt-5 flex items-start gap-2.5 rounded-xl border-2 border-[#11131C] bg-[#D9FBE6] p-3.5 text-xs font-bold text-[#0F5132] dark:border-[#245C3E] dark:bg-[#123324] dark:text-[#86EFAC]"
              >
                <MailCheck className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{infoMessage}</span>
              </div>
            )}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void handleSupabaseAuth(false);
              }}
              className="mt-6 space-y-4"
            >
              <div>
                <label className="mb-1 block text-xs font-bold text-[#3B4260] dark:text-[#CBD3F2]">
                  Email Address
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@example.com"
                  className="h-11 w-full rounded-xl border-2 border-[#11131C] bg-white px-3.5 text-sm font-semibold text-[#11131C] shadow-[2px_2px_0px_#11131C] placeholder:text-[#64748B] focus:outline-none dark:border-[#353D5E] dark:bg-[#151928] dark:text-[#F1F4FF] dark:shadow-[2px_2px_0px_#06070C] dark:placeholder:text-[#8E98C2]"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-[#3B4260] dark:text-[#CBD3F2]">
                  Password
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="At least 6 characters"
                  className="h-11 w-full rounded-xl border-2 border-[#11131C] bg-white px-3.5 text-sm font-semibold text-[#11131C] shadow-[2px_2px_0px_#11131C] placeholder:text-[#64748B] focus:outline-none dark:border-[#353D5E] dark:bg-[#151928] dark:text-[#F1F4FF] dark:shadow-[2px_2px_0px_#06070C] dark:placeholder:text-[#8E98C2]"
                />
              </div>

              <div className="flex gap-3 pt-2">
                <button
                  type="submit"
                  disabled={isSigningIn}
                  className="flex flex-1 items-center justify-center gap-2 rounded-xl border-2 border-[#11131C] bg-[#48E58B] px-4 py-3 text-xs font-extrabold text-[#11131C] shadow-[2px_2px_0px_#11131C] transition-transform hover:-translate-y-0.5 disabled:opacity-75 dark:border-[#07090E] dark:shadow-[2px_2px_0px_#06070C]"
                >
                  {isSigningIn ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <>
                      <span>Log In</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => void handleSupabaseAuth(true)}
                  disabled={isSigningIn}
                  className="flex flex-1 items-center justify-center gap-2 rounded-xl border-2 border-[#11131C] bg-[#4B55F6] px-4 py-3 text-xs font-extrabold text-white shadow-[2px_2px_0px_#11131C] transition-transform hover:-translate-y-0.5 disabled:opacity-75 dark:border-[#353D5E] dark:shadow-[2px_2px_0px_#06070C]"
                >
                  <span>Sign Up</span>
                </button>
              </div>
            </form>
          </div>

          <div className="flex flex-col justify-between border-t-2 border-[#11131C] bg-[#4B55F6] p-6 text-white dark:border-[#323958] dark:bg-[#2F379E] sm:p-8 lg:col-span-5 lg:border-l-2 lg:border-t-0">
            <div>
              <h2 className="font-display text-xl font-extrabold">
                New to Voskchat?
              </h2>
              <p className="mt-2 text-xs font-medium text-white/85">
                Right after signing in, you&apos;ll set up your profile:
              </p>

              <ul className="mt-5 space-y-3 text-sm font-medium text-white/95">
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#48E58B]" />
                  <span>Choose a display name, @username, and avatar</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#48E58B]" />
                  <span>Set your online status and test your microphone</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#48E58B]" />
                  <span>Add friends or hop straight into a server</span>
                </li>
              </ul>
            </div>

            <div className="mt-8 flex items-center gap-2 rounded-xl border-2 border-[#11131C] bg-[#A5AEFF] p-3.5 text-[#11131C] shadow-[3px_3px_0px_#11131C] dark:border-[#3F4875] dark:bg-[#1E2340] dark:shadow-[3px_3px_0px_#06070C]">
              {CARTOON_AVATAR_PRESETS.map((preset) => (
                <img
                  key={preset.id}
                  src={preset.image}
                  alt={preset.label}
                  className="h-9 w-9 rounded-full border-2 border-[#11131C] object-cover dark:border-[#07090E]"
                />
              ))}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};

