import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  Crop,
  Loader2,
  Mic,
  MicOff,
  Moon,
  Sun,
  Upload,
} from 'lucide-react';
import { uploadProfileMedia } from '../lib/supabaseStorage';
import { PresenceStatus } from '../types/voice';
import {
  ACCOUNT_LIMITS,
  CARTOON_AVATAR_PRESETS,
  OnboardingDraft,
  OnboardingValidationErrors,
  sanitizeUsername,
  validateProfileDraft,
} from '../utils/onboardingValidation';
import { ThemeMode } from '../utils/theme';
import { ImageCropModal, dataUrlToFile } from './ImageCropModal';

interface OnboardingFlowProps {
  initialDraft: OnboardingDraft;
  email: string;
  selfUid?: string;
  themeMode?: ThemeMode;
  onToggleTheme?: () => void;
  isSubmitting: boolean;
  submitError: string | null;
  onComplete: (draft: OnboardingDraft) => Promise<void>;
  onSignOut?: () => void;
}

export const OnboardingFlow: React.FC<OnboardingFlowProps> = ({
  initialDraft,
  email,
  selfUid = 'onboarding',
  themeMode = 'light',
  onToggleTheme,
  isSubmitting,
  submitError,
  onComplete,
  onSignOut,
}) => {
  const [step, setStep] = useState<1 | 2>(1);
  const [draft, setDraft] = useState<OnboardingDraft>(initialDraft);
  const [errors, setErrors] = useState<OnboardingValidationErrors>({});
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [cropAvatarSrc, setCropAvatarSrc] = useState<string | null>(null);
  const [micTesting, setMicTesting] = useState(false);
  const [micMeter, setMicMeter] = useState(0);
  const [micError, setMicError] = useState<string | null>(null);

  const avatarInputRef = useRef<HTMLInputElement | null>(null);
  const micStreamRef = useRef<MediaStream | null>(null);
  const micRafRef = useRef<number | null>(null);

  const handleApplyCroppedAvatar = async (croppedDataUrl: string) => {
    setCropAvatarSrc(null);
    setUploadingAvatar(true);
    setErrors((e) => ({ ...e, avatar: undefined }));
    try {
      const croppedFile = dataUrlToFile(croppedDataUrl, 'onboarding-avatar');
      const uploadedUrl = await uploadProfileMedia(croppedFile, selfUid, 'avatar');
      setDraft((d) => ({ ...d, avatar: uploadedUrl }));
    } catch (err) {
      setErrors((e) => ({
        ...e,
        avatar:
          err instanceof Error
            ? err.message
            : 'Unable to upload avatar to Cloudflare R2.',
      }));
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleUploadAvatarFile = async (file: File | undefined) => {
    if (!file) return;
    setErrors((e) => ({ ...e, avatar: undefined }));
    const isImage =
      file.type.startsWith('image/') ||
      /\.(png|jpe?g|webp|gif|bmp|avif)$/i.test(file.name || '');
    if (!isImage) {
      setErrors((e) => ({
        ...e,
        avatar: 'Please select an image file for your avatar.',
      }));
      return;
    }
    const isGif = file.type === 'image/gif' || /\.gif$/i.test(file.name || '');
    if (!isGif) {
      try {
        const rawDataUrl = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result ?? ''));
          reader.onerror = () => reject(new Error('Failed to read image file.'));
          reader.readAsDataURL(file);
        });
        if (!rawDataUrl) {
          setErrors((e) => ({ ...e, avatar: 'Unable to read that image file.' }));
          return;
        }
        setCropAvatarSrc(rawDataUrl);
        return;
      } catch {
        setErrors((e) => ({ ...e, avatar: 'Unable to read that image file.' }));
        return;
      }
    }

    setUploadingAvatar(true);
    try {
      const uploadedUrl = await uploadProfileMedia(file, selfUid, 'avatar');
      setDraft((d) => ({ ...d, avatar: uploadedUrl }));
    } catch (err) {
      setErrors((e) => ({
        ...e,
        avatar:
          err instanceof Error ? err.message : 'Unable to upload avatar file.',
      }));
    } finally {
      setUploadingAvatar(false);
    }
  };

  const stopMicCheck = () => {
    micStreamRef.current?.getTracks().forEach((t) => t.stop());
    micStreamRef.current = null;
    if (micRafRef.current) cancelAnimationFrame(micRafRef.current);
    micRafRef.current = null;
    setMicTesting(false);
    setMicMeter(0);
  };

  useEffect(() => {
    return () => stopMicCheck();
  }, []);

  const toggleMicCheck = async () => {
    if (micTesting) {
      stopMicCheck();
      return;
    }

    setMicError(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setMicError('Microphone access is not available in this browser.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      micStreamRef.current = stream;
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      const ctx = new AudioCtx();
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      source.connect(analyser);
      const buffer = new Uint8Array(analyser.frequencyBinCount);
      setMicTesting(true);

      const tick = () => {
        analyser.getByteFrequencyData(buffer);
        const avg = buffer.reduce((a, b) => a + b, 0) / buffer.length;
        setMicMeter(Math.min(1, avg / 80));
        micRafRef.current = requestAnimationFrame(tick);
      };
      tick();
    } catch {
      setMicError(
        'Microphone permission was denied. You can allow it anytime when joining voice.'
      );
      setMicTesting(false);
    }
  };

  const handleNext = () => {
    const v = validateProfileDraft(draft);
    setErrors(v);
    if (Object.keys(v).length === 0) {
      setStep(2);
    }
  };

  const handleFinish = async () => {
    const v = validateProfileDraft(draft);
    if (Object.keys(v).length > 0) {
      setErrors(v);
      setStep(1);
      return;
    }
    stopMicCheck();
    await onComplete(draft);
  };

  return (
    <div className="min-h-screen bg-[#DCE0FF] text-[#11131C] dark:bg-[#0F111A] dark:text-[#F1F4FF]">
      <header className="border-b-2 border-[#11131C] bg-[#D0D6FF] dark:border-[#323958] dark:bg-[#171B2A]">
        <div className="mx-auto flex h-16 max-w-3xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center overflow-hidden rounded-full border-2 border-[#11131C] bg-[#080612] shadow-[2px_2px_0px_#11131C] dark:border-[#353D5E] dark:shadow-[2px_2px_0px_#06070C]">
              <img
                src="/assets/aistudio/66bff260-2216-4f35-9a6b-de7d45a23847_7becdcb2.webp"
                alt="Voskchat logo"
                className="h-full w-full scale-[1.2] rounded-full object-cover"
              />
            </span>
            <span className="font-display text-lg font-extrabold tracking-tight text-[#11131C] dark:text-[#F1F4FF]">
              Voskchat Setup
            </span>
          </div>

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
            {onSignOut && (
              <button
                type="button"
                onClick={onSignOut}
                className="text-xs font-bold text-[#2A304A] hover:text-[#11131C] dark:text-[#B8C1E6] dark:hover:text-[#F1F4FF]"
              >
                Log Out
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-4 py-8 sm:px-6 sm:py-10">
        {/* 2-Step Stepper */}
        <nav aria-label="Onboarding steps" className="mb-7">
          <ol className="grid grid-cols-2 gap-3">
            {[
              { id: 1, label: 'Profile & Avatar' },
              { id: 2, label: 'Status & Mic Check' },
            ].map((item) => {
              const isActive = step === item.id;
              const isDone = step > item.id;
              return (
                <li
                  key={item.id}
                  className={`flex items-center gap-2.5 rounded-xl border-2 px-3.5 py-2.5 shadow-[2px_2px_0px_#11131C] dark:shadow-[2px_2px_0px_#06070C] ${
                    isActive
                      ? 'border-[#11131C] bg-[#4B55F6] text-white dark:border-[#353D5E]'
                      : isDone
                        ? 'border-[#11131C] bg-[#48E58B] text-[#11131C] dark:border-[#07090E]'
                        : 'border-[#11131C] bg-[#ECEEFF] text-[#3B4260] dark:border-[#323958] dark:bg-[#242A42] dark:text-[#B8C1E6]'
                  }`}
                >
                  <span
                    className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md border-[1.5px] border-[#11131C] font-mono text-xs font-extrabold dark:border-[#07090E] ${
                      isActive
                        ? 'bg-white text-[#11131C]'
                        : isDone
                          ? 'bg-[#11131C] text-white'
                          : 'bg-[#D0D6FF] text-[#11131C] dark:bg-[#171B2A] dark:text-[#F1F4FF]'
                    }`}
                  >
                    {isDone ? <Check className="h-3.5 w-3.5" /> : item.id}
                  </span>
                  <span className="text-xs font-extrabold sm:text-sm">
                    {item.label}
                  </span>
                </li>
              );
            })}
          </ol>
        </nav>

        <div className="rounded-2xl border-2 border-[#11131C] bg-[#ECEEFF] p-6 shadow-[4px_4px_0px_#11131C] dark:border-[#323958] dark:bg-[#242A42] dark:shadow-[4px_4px_0px_#06070C] sm:p-8">
          {step === 1 ? (
            <section aria-labelledby="profile-step-heading">
              <h1
                id="profile-step-heading"
                className="font-display text-2xl font-extrabold tracking-tight text-[#11131C] dark:text-[#F1F4FF]"
              >
                Create your Discord profile
              </h1>
              <p className="mt-1 text-sm font-medium text-[#3B4260] dark:text-[#B8C1E6]">
                Account: <span className="font-bold">{email}</span>
              </p>

              <div className="mt-6">
                <p className="text-xs font-extrabold tracking-wide text-[#11131C] uppercase dark:text-[#F1F4FF]">
                  Choose an Avatar
                </p>
                <div className="mt-3 grid grid-cols-5 gap-2.5">
                  {CARTOON_AVATAR_PRESETS.map((preset) => {
                    const selected = draft.avatar === preset.image;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => {
                          setDraft((d) => ({ ...d, avatar: preset.image }));
                          setErrors((e) => ({ ...e, avatar: undefined }));
                        }}
                        aria-label={`Select ${preset.label}`}
                        aria-pressed={selected}
                        className={`flex flex-col items-center rounded-xl border-2 p-2.5 transition-transform hover:-translate-y-0.5 ${
                          selected
                            ? 'border-[#11131C] bg-[#48E58B] shadow-[3px_3px_0px_#11131C] dark:border-[#07090E] dark:shadow-[3px_3px_0px_#06070C]'
                            : 'border-[#11131C] bg-white shadow-[2px_2px_0px_#11131C] dark:border-[#353D5E] dark:bg-[#171B2A] dark:shadow-[2px_2px_0px_#06070C]'
                        }`}
                      >
                        <img
                          src={preset.image}
                          alt={preset.label}
                          className="h-12 w-12 rounded-full border-2 border-[#11131C] object-cover dark:border-[#07090E] sm:h-14 sm:w-14"
                        />
                      </button>
                    );
                  })}
                </div>
                {!CARTOON_AVATAR_PRESETS.some((p) => p.image === draft.avatar) &&
                  draft.avatar && (
                    <div className="mt-3 flex items-center gap-3 rounded-xl border-2 border-[#11131C] bg-[#48E58B]/25 p-2.5 dark:border-[#353D5E] dark:bg-[#48E58B]/15">
                      <img
                        src={draft.avatar}
                        alt="Uploaded avatar"
                        className="h-11 w-11 rounded-full border-2 border-[#11131C] bg-white object-cover dark:border-[#07090E]"
                      />
                      <span className="flex-1 text-xs font-extrabold text-[#11131C] dark:text-[#F1F4FF]">
                        Custom photo uploaded!
                      </span>
                      <button
                        type="button"
                        onClick={() => setCropAvatarSrc(draft.avatar)}
                        className="inline-flex shrink-0 items-center gap-1 rounded-lg border-2 border-[#11131C] bg-white px-2.5 py-1 text-[11px] font-extrabold text-[#11131C] shadow-[2px_2px_0px_#11131C] hover:-translate-y-0.5 dark:border-[#353D5E] dark:bg-[#1A1F30] dark:text-[#F1F4FF]"
                      >
                        <Crop className="h-3 w-3" />
                        <span>Crop</span>
                      </button>
                    </div>
                  )}

                <div className="mt-3">
                  <input
                    ref={avatarInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      e.target.value = '';
                      void handleUploadAvatarFile(file);
                    }}
                  />
                  <button
                    type="button"
                    disabled={uploadingAvatar}
                    onClick={() => avatarInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 rounded-xl border-2 border-[#11131C] bg-white px-3.5 py-2 text-xs font-extrabold text-[#11131C] shadow-[2px_2px_0px_#11131C] hover:bg-[#D0D6FF] disabled:opacity-60 dark:border-[#353D5E] dark:bg-[#1A1F30] dark:text-[#F1F4FF] dark:shadow-[2px_2px_0px_#06070C] dark:hover:bg-[#2C3352]"
                  >
                    {uploadingAvatar ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Upload className="h-3.5 w-3.5" />
                    )}
                    <span>
                      {uploadingAvatar
                        ? 'Uploading Photo...'
                        : 'Or Upload Photo / GIF from Computer'}
                    </span>
                  </button>
                </div>

                {errors.avatar && (
                  <p className="mt-2 text-xs font-bold text-[#E11D48] dark:text-[#FB7185]">
                    {errors.avatar}
                  </p>
                )}
              </div>

              <div className="mt-6 grid gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="onboarding-display-name"
                    className="block text-xs font-extrabold text-[#11131C] dark:text-[#CBD3F2]"
                  >
                    Display Name
                  </label>
                  <input
                    id="onboarding-display-name"
                    type="text"
                    maxLength={ACCOUNT_LIMITS.DISPLAY_NAME_MAX}
                    value={draft.displayName}
                    onChange={(e) => {
                      setDraft((d) => ({ ...d, displayName: e.target.value }));
                      setErrors((err) => ({ ...err, displayName: undefined }));
                    }}
                    placeholder="Your name"
                    className="mt-1.5 h-11 w-full rounded-xl border-2 border-[#11131C] bg-white px-3.5 text-sm font-semibold text-[#11131C] placeholder:text-[#64748B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4B55F6] dark:border-[#353D5E] dark:bg-[#151928] dark:text-[#F1F4FF] dark:placeholder:text-[#8E98C2]"
                  />
                  {errors.displayName && (
                    <p className="mt-1 text-xs font-bold text-[#E11D48] dark:text-[#FB7185]">
                      {errors.displayName}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="onboarding-username"
                    className="block text-xs font-extrabold text-[#11131C] dark:text-[#CBD3F2]"
                  >
                    Username
                  </label>
                  <div className="relative mt-1.5">
                    <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 font-mono text-sm font-bold text-[#4B55F6] dark:text-[#8B95FF]">
                      @
                    </span>
                    <input
                      id="onboarding-username"
                      type="text"
                      maxLength={ACCOUNT_LIMITS.USERNAME_MAX}
                      value={draft.username}
                      onChange={(e) => {
                        setDraft((d) => ({
                          ...d,
                          username: sanitizeUsername(e.target.value),
                        }));
                        setErrors((err) => ({ ...err, username: undefined }));
                      }}
                      placeholder="username"
                      className="h-11 w-full rounded-xl border-2 border-[#11131C] bg-white pl-8 pr-3.5 font-mono text-sm font-bold text-[#11131C] placeholder:text-[#64748B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4B55F6] dark:border-[#353D5E] dark:bg-[#151928] dark:text-[#F1F4FF] dark:placeholder:text-[#8E98C2]"
                    />
                  </div>
                  {errors.username && (
                    <p className="mt-1 text-xs font-bold text-[#E11D48] dark:text-[#FB7185]">
                      {errors.username}
                    </p>
                  )}
                </div>
              </div>

              <div className="mt-8 flex justify-end">
                <button
                  type="button"
                  onClick={handleNext}
                  className="inline-flex items-center gap-2 rounded-xl border-2 border-[#11131C] bg-[#48E58B] px-5 py-3 text-sm font-extrabold text-[#11131C] shadow-[3px_3px_0px_#11131C] transition-transform hover:-translate-y-0.5 dark:border-[#07090E] dark:shadow-[3px_3px_0px_#06070C]"
                >
                  <span>Continue</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </section>
          ) : (
            <section aria-labelledby="audio-step-heading">
              <h1
                id="audio-step-heading"
                className="font-display text-2xl font-extrabold tracking-tight text-[#11131C] dark:text-[#F1F4FF]"
              >
                Set your status & check your mic
              </h1>
              <p className="mt-1 text-sm font-medium text-[#3B4260] dark:text-[#B8C1E6]">
                Optionally test your microphone before joining your friends.
              </p>

              <div className="mt-6 grid gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="onboarding-status"
                    className="block text-xs font-extrabold text-[#11131C] dark:text-[#CBD3F2]"
                  >
                    Default Status
                  </label>
                  <select
                    id="onboarding-status"
                    value={draft.status}
                    onChange={(e) =>
                      setDraft((d) => ({
                        ...d,
                        status: e.target.value as PresenceStatus,
                      }))
                    }
                    className="mt-1.5 h-11 w-full rounded-xl border-2 border-[#11131C] bg-white px-3.5 text-sm font-semibold text-[#11131C] dark:border-[#353D5E] dark:bg-[#151928] dark:text-[#F1F4FF]"
                  >
                    <option value="online">Online</option>
                    <option value="idle">Idle</option>
                    <option value="dnd">Do Not Disturb</option>
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="onboarding-custom-status"
                    className="block text-xs font-extrabold text-[#11131C] dark:text-[#CBD3F2]"
                  >
                    Custom Status (optional)
                  </label>
                  <input
                    id="onboarding-custom-status"
                    type="text"
                    maxLength={ACCOUNT_LIMITS.CUSTOM_STATUS_MAX}
                    value={draft.customStatus}
                    onChange={(e) =>
                      setDraft((d) => ({ ...d, customStatus: e.target.value }))
                    }
                    placeholder="Playing games or hanging out"
                    className="mt-1.5 h-11 w-full rounded-xl border-2 border-[#11131C] bg-white px-3.5 text-sm font-medium text-[#11131C] placeholder:text-[#64748B] dark:border-[#353D5E] dark:bg-[#151928] dark:text-[#F1F4FF] dark:placeholder:text-[#8E98C2]"
                  />
                </div>
              </div>

              {/* Real Mic Check */}
              <div className="mt-5 rounded-xl border-2 border-[#11131C] bg-white p-5 shadow-[2px_2px_0px_#11131C] dark:border-[#353D5E] dark:bg-[#1A1F30] dark:shadow-[2px_2px_0px_#06070C]">
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-2 text-sm font-extrabold text-[#11131C] dark:text-[#F1F4FF]">
                    {micTesting ? (
                      <Mic className="h-4 w-4 text-[#15803D] dark:text-[#48E58B]" />
                    ) : (
                      <MicOff className="h-4 w-4 text-[#4B5270] dark:text-[#8E98C2]" />
                    )}
                    <span>Microphone Check</span>
                  </span>
                  <button
                    type="button"
                    onClick={toggleMicCheck}
                    className="rounded-lg border-2 border-[#11131C] bg-[#A5AEFF] px-3 py-1.5 text-xs font-extrabold text-[#11131C] dark:border-[#07090E]"
                  >
                    {micTesting ? 'Stop Test' : 'Let’s Check'}
                  </button>
                </div>

                <div className="mt-3 h-3 w-full overflow-hidden rounded-full border-[1.5px] border-[#11131C] bg-[#DCE0FF] dark:border-[#353D5E] dark:bg-[#0F111A]">
                  <div
                    className="h-full bg-[#48E58B] transition-all duration-75"
                    style={{ width: `${Math.round(micMeter * 100)}%` }}
                  />
                </div>

                {micError && (
                  <p className="mt-2 text-xs font-semibold text-[#E11D48] dark:text-[#FB7185]">
                    {micError}
                  </p>
                )}
              </div>

              {submitError && (
                <div
                  role="alert"
                  className="mt-4 flex items-start gap-2.5 rounded-xl border-2 border-[#11131C] bg-[#FFE4E8] p-3 text-xs font-bold text-[#9F1239] dark:border-[#6B2137] dark:bg-[#3A1924] dark:text-[#FDA4AF]"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{submitError}</span>
                </div>
              )}

              <div className="mt-8 flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => {
                    stopMicCheck();
                    setStep(1);
                  }}
                  disabled={isSubmitting}
                  className="inline-flex items-center gap-2 rounded-xl border-2 border-[#11131C] bg-white px-4 py-2.5 text-sm font-extrabold text-[#11131C] shadow-[2px_2px_0px_#11131C] dark:border-[#353D5E] dark:bg-[#1A1F30] dark:text-[#F1F4FF] dark:shadow-[2px_2px_0px_#06070C]"
                >
                  <ArrowLeft className="h-4 w-4" />
                  <span>Back</span>
                </button>

                <button
                  type="button"
                  onClick={handleFinish}
                  disabled={isSubmitting}
                  className="inline-flex items-center gap-2 rounded-xl border-2 border-[#11131C] bg-[#48E58B] px-6 py-3 text-sm font-extrabold text-[#11131C] shadow-[3px_3px_0px_#11131C] transition-transform hover:-translate-y-0.5 disabled:opacity-70 dark:border-[#07090E] dark:shadow-[3px_3px_0px_#06070C]"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Saving account...</span>
                    </>
                  ) : (
                    <>
                      <span>Enter Voskchat</span>
                      <ArrowRight className="h-4 w-4" />
                    </>
                  )}
                </button>
              </div>
            </section>
          )}
        </div>
      </main>

      {cropAvatarSrc && (
        <ImageCropModal
          imageSrc={cropAvatarSrc}
          title="Edit Image"
          outputSize={512}
          maxDataUrlBytes={180_000}
          onCancel={() => setCropAvatarSrc(null)}
          onApply={(croppedDataUrl) => {
            void handleApplyCroppedAvatar(croppedDataUrl);
          }}
        />
      )}
    </div>
  );
};

