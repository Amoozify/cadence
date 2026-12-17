import React, { useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Loader2,
  MessageSquare,
} from 'lucide-react';
import { signInWithPopup } from 'firebase/auth';
import { auth, googleProvider } from '../lib/firebase';
import { CARTOON_AVATAR_PRESETS } from '../utils/onboardingValidation';

interface AuthViewProps {
  onBackToLanding: () => void;
}

export const AuthView: React.FC<AuthViewProps> = ({ onBackToLanding }) => {
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleGoogleSignIn = async () => {
    setErrorMessage(null);
    setIsSigningIn(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (error: unknown) {
      const code =
        typeof error === 'object' && error !== null && 'code' in error
          ? String((error as { code: string }).code)
          : '';

      if (code === 'auth/popup-closed-by-user') {
        setErrorMessage('Sign-in popup was closed before completing.');
      } else if (code === 'auth/popup-blocked') {
        setErrorMessage(
          'Your browser blocked the sign-in popup. Please allow popups and try again.'
        );
      } else {
        setErrorMessage(
          error instanceof Error
            ? error.message
            : 'Unable to sign in right now. Please try again.'
        );
      }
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

            <button
              type="button"
              onClick={handleGoogleSignIn}
              disabled={isSigningIn}
              className="mt-7 flex w-full items-center justify-center gap-3 rounded-xl border-2 border-[#11131C] bg-[#48E58B] px-5 py-3.5 text-sm font-extrabold text-[#11131C] shadow-[3px_3px_0px_#11131C] transition-transform hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-70"
            >
              {isSigningIn ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Signing in with Google...</span>
                </>
              ) : (
                <>
                  <span className="flex h-6 w-6 items-center justify-center rounded-full border-[1.5px] border-[#11131C] bg-white font-display text-xs font-extrabold text-[#11131C]">
                    G
                  </span>
                  <span>Continue with Google</span>
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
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
