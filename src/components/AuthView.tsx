import React, { useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Loader2,
  MessageSquare,
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import { CARTOON_AVATAR_PRESETS } from '../utils/onboardingValidation';

interface AuthViewProps {
  onBackToLanding: () => void;
}

export const AuthView: React.FC<AuthViewProps> = ({ onBackToLanding }) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleSupabaseAuth = async (isSignup: boolean) => {
    setErrorMessage(null);
    if (!email.trim() || !password.trim()) {
      setErrorMessage('Please enter both email and password.');
      return;
    }
    setIsSigningIn(true);
    try {
      const authFn = isSignup ? supabase.auth.signUp : supabase.auth.signInWithPassword;
      const { data, error } = await authFn({ email: email.trim(), password });
      if (error) {
        // If sign-in failed because user doesn't exist, try signup automatically
        if (!isSignup && error.message.includes('Invalid login credentials')) {
          const { error: signUpErr } = await supabase.auth.signUp({ email: email.trim(), password });
          if (signUpErr) throw signUpErr;
        } else {
          throw error;
        }
      }
    } catch (error: unknown) {
      setErrorMessage(
        error instanceof Error ? error.message : 'Supabase authentication failed.'
      );
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleInstantDemoLogin = async () => {
    setErrorMessage(null);
    setIsSigningIn(true);
    try {
      const demoEmail = `member_${Math.floor(Math.random() * 90000 + 10000)}@cadence.chat`;
      const demoPassword = 'cadence_secure_password_123';
      
      const { error: signUpErr } = await supabase.auth.signUp({ email: demoEmail, password: demoPassword });
      if (signUpErr) {
        const { error: signInErr } = await supabase.auth.signInWithPassword({ email: demoEmail, password: demoPassword });
        if (signInErr) throw signInErr;
      }
    } catch (error: unknown) {
      setErrorMessage(
        error instanceof Error ? error.message : 'Instant Supabase demo login failed.'
      );
    } finally {
      setIsSigningIn(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#DCE0FF] text-[#11131C]">
      <header className="border-b-2 border-[#11131C] bg-[#D0D6FF]">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4 sm:px-6">
          <button
            type="button"
            onClick={onBackToLanding}
            className="inline-flex items-center gap-2 rounded-lg border-2 border-[#11131C] bg-[#ECEEFF] px-3 py-1.5 text-xs font-extrabold text-[#11131C] shadow-[2px_2px_0px_#11131C]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to Home</span>
          </button>

          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg border-2 border-[#11131C] bg-[#4B55F6] text-white shadow-[2px_2px_0px_#11131C]">
              <MessageSquare className="h-4 w-4" />
            </span>
            <span className="font-display text-base font-extrabold text-[#11131C]">
              Cadence
            </span>
          </div>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-5xl flex-1 items-center px-4 py-10 sm:px-6">
        <div className="grid w-full overflow-hidden rounded-2xl border-2 border-[#11131C] bg-[#ECEEFF] shadow-[5px_5px_0px_#11131C] lg:grid-cols-12">
          <div className="flex flex-col justify-center p-6 sm:p-10 lg:col-span-7">
            <p className="text-xs font-extrabold tracking-widest text-[#4B55F6] uppercase">
              Welcome Back
            </p>
            <h1 className="mt-2 font-display text-3xl font-extrabold tracking-tight text-[#11131C]">
              Log in to your account
            </h1>
            <p className="mt-2.5 text-sm leading-relaxed font-medium text-[#3B4260]">
              Sign in with Google to access your servers, friends list, direct
              messages, and live voice channels.
            </p>

            {errorMessage && (
              <div
                role="alert"
                className="mt-5 flex items-start gap-2.5 rounded-xl border-2 border-[#11131C] bg-[#FFE4E8] p-3.5 text-xs font-bold text-[#9F1239]"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{errorMessage}</span>
              </div>
            )}

            <div className="mt-6 space-y-4">
              <div>
                <label className="mb-1 block text-xs font-bold text-[#3B4260]">
                  Email Address
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@example.com"
                  className="h-11 w-full rounded-xl border-2 border-[#11131C] bg-white px-3.5 text-sm font-semibold text-[#11131C] shadow-[2px_2px_0px_#11131C] focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-[#3B4260]">
                  Password
                </label>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••••••"
                  className="h-11 w-full rounded-xl border-2 border-[#11131C] bg-white px-3.5 text-sm font-semibold text-[#11131C] shadow-[2px_2px_0px_#11131C] focus:outline-none"
                />
              </div>

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => handleSupabaseAuth(false)}
                  disabled={isSigningIn}
                  className="flex flex-1 items-center justify-center gap-2 rounded-xl border-2 border-[#11131C] bg-[#48E58B] px-4 py-3 text-xs font-extrabold text-[#11131C] shadow-[2px_2px_0px_#11131C] transition-transform hover:-translate-y-0.5 disabled:opacity-75"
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
                  onClick={() => handleSupabaseAuth(true)}
                  disabled={isSigningIn}
                  className="flex flex-1 items-center justify-center gap-2 rounded-xl border-2 border-[#11131C] bg-[#4B55F6] px-4 py-3 text-xs font-extrabold text-white shadow-[2px_2px_0px_#11131C] transition-transform hover:-translate-y-0.5 disabled:opacity-75"
                >
                  <span>Sign Up</span>
                </button>
              </div>

              <div className="pt-2">
                <button
                  type="button"
                  onClick={handleInstantDemoLogin}
                  disabled={isSigningIn}
                  className="flex w-full items-center justify-center gap-2 rounded-xl border-2 border-[#11131C] bg-[#FFE4E8] px-4 py-2.5 text-xs font-extrabold text-[#9F1239] shadow-[2px_2px_0px_#11131C] hover:bg-[#F43F5E] hover:text-white"
                >
                  <span>⚡ Instant Supabase Guest Login</span>
                </button>
              </div>
            </div>
          </div>

          <div className="flex flex-col justify-between border-t-2 border-[#11131C] bg-[#4B55F6] p-6 text-white sm:p-8 lg:col-span-5 lg:border-l-2 lg:border-t-0">
            <div>
              <h2 className="font-display text-xl font-extrabold">
                New to Cadence?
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

            <div className="mt-8 flex items-center gap-2 rounded-xl border-2 border-[#11131C] bg-[#A5AEFF] p-3.5 text-[#11131C] shadow-[3px_3px_0px_#11131C]">
              {CARTOON_AVATAR_PRESETS.map((preset) => (
                <img
                  key={preset.id}
                  src={preset.image}
                  alt={preset.label}
                  className="h-9 w-9 rounded-full border-2 border-[#11131C] object-cover"
                />
              ))}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};
