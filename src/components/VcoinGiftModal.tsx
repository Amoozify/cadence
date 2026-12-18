import React, { useEffect, useState } from 'react';
import { Gift, Sparkles, Star, X } from 'lucide-react';
import { UserVcoinGift } from '../types/voice';
import { DecoratedAvatar } from './AvatarDecorationFrame';
import { VoskPlusIcon } from './OwnerBadge';
import { VcoinLogoIcon } from './QuestsView';

interface VcoinGiftModalProps {
  gifts: UserVcoinGift[];
  vcoinBalance: number;
  recipientAvatar?: string;
  onClaimGift: (gift: UserVcoinGift) => Promise<void> | void;
  onClose: () => void;
}

const BURST_PARTICLES = [
  { tx: '-74px', ty: '-58px', color: '#FDE047', delay: '0ms', size: 'h-2.5 w-2.5' },
  { tx: '72px', ty: '-54px', color: '#48E58B', delay: '40ms', size: 'h-3 w-3' },
  { tx: '-90px', ty: '-8px', color: '#4B55F6', delay: '70ms', size: 'h-2 w-2' },
  { tx: '88px', ty: '-12px', color: '#FB7185', delay: '30ms', size: 'h-2.5 w-2.5' },
  { tx: '-48px', ty: '-82px', color: '#48E58B', delay: '90ms', size: 'h-2 w-2' },
  { tx: '46px', ty: '-84px', color: '#F97316', delay: '60ms', size: 'h-2.5 w-2.5' },
  { tx: '-58px', ty: '32px', color: '#FACC15', delay: '80ms', size: 'h-2 w-2' },
  { tx: '60px', ty: '30px', color: '#8B95FF', delay: '50ms', size: 'h-2 w-2' },
];

export const VcoinGiftModal: React.FC<VcoinGiftModalProps> = ({
  gifts,
  vcoinBalance,
  recipientAvatar,
  onClaimGift,
  onClose,
}) => {
  const [revealedGift, setRevealedGift] = useState<UserVcoinGift | null>(null);
  const [isOpening, setIsOpening] = useState(false);
  const [displayAmount, setDisplayAmount] = useState(0);

  const activeGift = gifts[0] ?? null;

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose]);

  useEffect(() => {
    if (!revealedGift) {
      setDisplayAmount(0);
      return;
    }
    const target = revealedGift.amount;
    const durationMs = 560;
    const start = performance.now();
    let rafId = 0;

    const step = (now: number) => {
      const progress = Math.min(1, (now - start) / durationMs);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplayAmount(Math.round(target * eased));
      if (progress < 1) {
        rafId = window.requestAnimationFrame(step);
      }
    };
    rafId = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(rafId);
  }, [revealedGift]);

  if (!activeGift && !revealedGift) return null;

  const handleOpenGift = async () => {
    if (!activeGift || isOpening) return;
    setIsOpening(true);
    try {
      await new Promise((resolve) => window.setTimeout(resolve, 420));
      setRevealedGift(activeGift);
      await onClaimGift(activeGift);
    } finally {
      setIsOpening(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Vcoin Gift Box"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#090B14]/80 p-4 backdrop-blur-md"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-[420px] overflow-hidden rounded-[28px] border-[2.5px] border-[#11131C] bg-[#ECEEFF] shadow-[10px_10px_0px_#11131C] dark:border-[#FACC15]/85 dark:bg-[#171B2B] dark:shadow-[0_24px_60px_rgba(0,0,0,0.65),0_0_0_1px_rgba(250,204,21,0.2)]"
      >
        {/* Close Button */}
        <button
          type="button"
          onClick={onClose}
          aria-label="Close gift modal"
          className="absolute right-3.5 top-3.5 z-20 flex h-8 w-8 items-center justify-center rounded-xl border-2 border-[#11131C] bg-white/95 text-[#11131C] shadow-[2px_2px_0px_#11131C] transition-transform hover:-translate-y-0.5 hover:bg-[#FFE4E8] dark:border-[#353D5E] dark:bg-[#1F253A] dark:text-[#F1F4FF] dark:shadow-[2px_2px_0px_#06070C] dark:hover:bg-[#3A1924]"
        >
          <X className="h-4 w-4" />
        </button>

        {revealedGift ? (
          /* ================= REVEALED CELEBRATION STATE ================= */
          <div className="vosk-gift-pop relative overflow-hidden">
            {/* Festive Top Hero */}
            <div className="relative overflow-hidden border-b-2 border-[#11131C] bg-gradient-to-br from-[#22C55E] via-[#48E58B] to-[#A7F3D0] px-6 pt-8 pb-6 text-center text-[#11131C] dark:border-[#323958]">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 opacity-20"
                style={{
                  backgroundImage:
                    'radial-gradient(#11131C 1.5px, transparent 1.5px)',
                  backgroundSize: '14px 14px',
                }}
              />

              {/* Confetti Burst Centerpiece */}
              <div className="relative mx-auto mb-3 flex h-24 w-24 items-center justify-center">
                {BURST_PARTICLES.map((p, i) => (
                  <span
                    key={i}
                    aria-hidden="true"
                    className={`vosk-spark-burst absolute rounded-full border border-[#11131C] ${p.size}`}
                    style={
                      {
                        backgroundColor: p.color,
                        animationDelay: p.delay,
                        '--tx': p.tx,
                        '--ty': p.ty,
                      } as React.CSSProperties
                    }
                  />
                ))}
                {revealedGift.giftKind === 'decoration' &&
                revealedGift.decorationId ? (
                  <div className="relative flex h-24 w-24 items-center justify-center rounded-[26px] border-[2.5px] border-[#11131C] bg-[#161923] shadow-[5px_5px_0px_#11131C]">
                    <DecoratedAvatar
                      src={recipientAvatar || revealedGift.fromAvatar || ''}
                      alt={revealedGift.decorationName || 'Avatar Decoration'}
                      decorationId={revealedGift.decorationId}
                      sizeClass="h-[72px] w-[72px]"
                      imgClassName="border-2 border-[#232736] bg-[#2D3244]"
                    />
                  </div>
                ) : revealedGift.giftKind === 'voskplus' ? (
                  <div className="relative flex h-24 w-24 items-center justify-center rounded-[26px] border-[2.5px] border-[#11131C] bg-gradient-to-br from-[#6D28D9] via-[#7C3AED] to-[#EC4899] text-white shadow-[5px_5px_0px_#11131C]">
                    <VoskPlusIcon className="h-12 w-12 animate-bounce" />
                  </div>
                ) : (
                  <div className="relative flex h-24 w-24 items-center justify-center rounded-[26px] border-[2.5px] border-[#11131C] bg-gradient-to-br from-[#FEF9C3] via-[#FDE047] to-[#F59E0B] shadow-[5px_5px_0px_#11131C]">
                    <VcoinLogoIcon className="h-14 w-14 animate-bounce" />
                  </div>
                )}
              </div>

              <span className="relative inline-flex items-center rounded-full border-2 border-[#11131C] bg-white px-3 py-0.5 font-mono text-[10px] font-extrabold tracking-wider text-[#11131C] uppercase shadow-[2px_2px_0px_#11131C]">
                {revealedGift.giftKind === 'decoration'
                  ? 'Avatar Decoration Unlocked'
                  : revealedGift.giftKind === 'voskplus'
                  ? 'Vosk+ Membership Activated'
                  : 'Gift Claimed'}
              </span>

              {revealedGift.giftKind === 'decoration' ? (
                <h2 className="relative mt-3 font-display text-2xl font-extrabold tracking-tight text-[#11131C]">
                  {revealedGift.decorationName || 'Avatar Decoration'}
                </h2>
              ) : revealedGift.giftKind === 'voskplus' ? (
                <h2 className="relative mt-3 font-display text-2xl font-extrabold tracking-tight text-[#11131C]">
                  {revealedGift.voskPlusTier === 'basic'
                    ? 'Vosk+ Basic'
                    : 'Vosk+'}{' '}
                  ({revealedGift.voskPlusBilling === 'yearly' ? '1 Year' : '1 Month'})
                </h2>
              ) : (
                <h2 className="relative mt-3 font-display text-4xl font-extrabold tracking-tight text-[#11131C] tabular-nums">
                  +{displayAmount.toLocaleString()}{' '}
                  <span className="text-xl font-extrabold">Vcoin</span>
                </h2>
              )}
            </div>

            {/* Sender & Updated Wallet */}
            <div className="space-y-3.5 p-5">
              <div className="flex items-center gap-3 rounded-2xl border-2 border-[#11131C]/20 bg-white px-3.5 py-3 shadow-[2px_2px_0px_rgba(17,19,28,0.08)] dark:border-[#353D5E] dark:bg-[#111524]">
                {revealedGift.fromAvatar ? (
                  <img
                    src={revealedGift.fromAvatar}
                    alt={revealedGift.fromName}
                    className="h-10 w-10 shrink-0 rounded-full border-2 border-[#11131C] bg-white object-cover dark:border-[#FACC15]/70"
                  />
                ) : (
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-2 border-[#11131C] bg-[#4B55F6] font-display text-sm font-extrabold text-white">
                    {revealedGift.fromName.slice(0, 1).toUpperCase()}
                  </span>
                )}
                <div className="min-w-0 flex-1">
                  <p className="font-mono text-[10px] font-extrabold tracking-wider text-[#4B5270] uppercase dark:text-[#8E98C2]">
                    Reward From
                  </p>
                  <p className="truncate font-display text-sm font-extrabold text-[#11131C] dark:text-[#F1F4FF]">
                    {revealedGift.fromName}
                  </p>
                </div>
                <div className="inline-flex items-center gap-1.5 rounded-xl border-[1.5px] border-[#11131C] bg-[#FEF9C3] px-2.5 py-1 dark:border-[#FACC15]/60 dark:bg-[#2B2410]">
                  <VcoinLogoIcon className="h-4 w-4" />
                  <span className="font-mono text-xs font-extrabold text-[#92400E] tabular-nums dark:text-[#FDE047]">
                    {vcoinBalance.toLocaleString()}
                  </span>
                </div>
              </div>

              {revealedGift.note && (
                <div className="rounded-xl border-2 border-[#11131C]/15 bg-white px-3.5 py-2.5 text-xs font-bold text-[#1F2437] dark:border-[#353D5E] dark:bg-[#1E2336] dark:text-[#E5EAFF]">
                  &ldquo;{revealedGift.note}&rdquo;
                </div>
              )}

              {activeGift ? (
                <button
                  type="button"
                  onClick={() => setRevealedGift(null)}
                  className="ink-btn relative flex w-full items-center justify-center gap-2 overflow-hidden rounded-2xl bg-[#48E58B] py-3.5 text-sm font-extrabold text-[#11131C]"
                >
                  <Gift className="h-4 w-4" />
                  <span>Open Next Gift ({gifts.length} left)</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onClose}
                  className="ink-btn w-full rounded-2xl bg-[#4B55F6] py-3.5 text-sm font-extrabold text-white"
                >
                  Awesome!
                </button>
              )}
            </div>
          </div>
        ) : (
          /* ================= UNOPENED MYSTERY CRATE STATE ================= */
          activeGift && (
            <div>
              {/* Golden Sunburst Stage */}
              <div className="relative overflow-hidden border-b-2 border-[#11131C] bg-gradient-to-br from-[#FEF08A] via-[#FACC15] to-[#F59E0B] px-6 pt-8 pb-6 text-center text-[#11131C] dark:border-[#323958]">
                {/* Comic Halftone Texture */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 opacity-20"
                  style={{
                    backgroundImage:
                      'radial-gradient(#78350F 1.5px, transparent 1.5px)',
                    backgroundSize: '14px 14px',
                  }}
                />
                {/* Soft Radial Highlight Behind Gift */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute left-1/2 top-16 h-44 w-44 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white/45 blur-xl"
                />

                {/* Gift Queue Counter Pill */}
                {gifts.length > 1 && (
                  <span className="absolute left-4 top-4 z-10 inline-flex items-center gap-1 rounded-full border-[1.5px] border-[#11131C] bg-[#11131C] px-2.5 py-0.5 font-mono text-[10px] font-extrabold text-[#FDE047] shadow-[2px_2px_0px_rgba(255,255,255,0.45)]">
                    {gifts.length} IN BOX
                  </span>
                )}

                {/* Floating Cartoon Gift Crate */}
                <div className="relative mx-auto mb-3.5 flex h-24 w-24 items-center justify-center">
                  <Star
                    aria-hidden="true"
                    className="absolute -left-3 top-1 h-4 w-4 fill-white text-[#11131C] animate-pulse"
                  />
                  <Sparkles
                    aria-hidden="true"
                    className="absolute -right-3 bottom-1 h-4 w-4 text-[#11131C] animate-pulse"
                  />

                  <div
                    className={`relative flex h-22 w-22 items-center justify-center rounded-[24px] border-[2.5px] border-[#11131C] bg-gradient-to-b from-white to-[#EEF2FF] shadow-[5px_5px_0px_#11131C] ${
                      isOpening ? 'vosk-gift-shake' : 'vosk-gift-float'
                    }`}
                  >
                    {/* Gift Ribbon Band */}
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-y-0 left-1/2 w-3 -translate-x-1/2 bg-[#4B55F6]/15"
                    />
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-x-0 top-1/2 h-3 -translate-y-1/2 bg-[#4B55F6]/15"
                    />
                    <Gift className="relative h-10 w-10 text-[#4B55F6] drop-shadow-[1px_1px_0px_rgba(17,19,28,0.18)]" />
                  </div>
                </div>

                <h2 className="relative mt-1 font-display text-2xl font-extrabold tracking-tight text-[#11131C]">
                  {activeGift.giftKind === 'decoration'
                    ? 'You Received a Frame Gift!'
                    : activeGift.giftKind === 'voskplus'
                    ? 'You Received a Vosk+ Gift!'
                    : 'You Received a Gift!'}
                </h2>
                <p className="relative mt-1 text-xs font-bold text-[#451A03]/85">
                  {activeGift.giftKind === 'decoration'
                    ? 'Tap below to unbox and equip your avatar decoration.'
                    : activeGift.giftKind === 'voskplus'
                    ? 'Tap below to unbox and activate your Vosk+ membership.'
                    : 'Tap below to unbox and claim your Vcoin reward.'}
                </p>
              </div>

              {/* Body Card */}
              <div className="space-y-4 p-5">
                <div className="flex items-center gap-3 rounded-2xl border-2 border-[#11131C]/20 bg-white p-3.5 shadow-[2px_2px_0px_rgba(17,19,28,0.08)] dark:border-[#353D5E] dark:bg-[#111524]">
                  <div className="relative shrink-0">
                    {activeGift.fromAvatar ? (
                      <img
                        src={activeGift.fromAvatar}
                        alt={activeGift.fromName}
                        className="h-11 w-11 rounded-full border-2 border-[#11131C] bg-white object-cover dark:border-[#FACC15]/70"
                      />
                    ) : (
                      <span className="flex h-11 w-11 items-center justify-center rounded-full border-2 border-[#11131C] bg-[#4B55F6] font-display text-sm font-extrabold text-white">
                        {activeGift.fromName.slice(0, 1).toUpperCase()}
                      </span>
                    )}
                    <span className="absolute -bottom-0.5 -right-0.5 flex h-4 w-4 items-center justify-center rounded-full border border-[#11131C] bg-[#48E58B] text-[#11131C]">
                      <Gift className="h-2.5 w-2.5" />
                    </span>
                  </div>

                  <div className="min-w-0 flex-1">
                    <p className="font-mono text-[10px] font-extrabold tracking-wider text-[#4B5270] uppercase dark:text-[#8E98C2]">
                      Sent By
                    </p>
                    <p className="truncate font-display text-sm font-extrabold text-[#11131C] dark:text-[#F1F4FF]">
                      {activeGift.fromName}
                    </p>
                  </div>

                  <div className="relative flex items-center gap-1.5 overflow-hidden rounded-xl border-2 border-[#11131C] bg-gradient-to-r from-[#FEF9C3] to-[#FDE047] px-3 py-1.5 text-xs font-extrabold text-[#92400E] shadow-[2px_2px_0px_#11131C] dark:border-[#FACC15]/80 dark:from-[#3A2E0E] dark:to-[#292008] dark:text-[#FDE047] dark:shadow-[2px_2px_0px_#06070C]">
                    {activeGift.giftKind === 'decoration' ? (
                      <>
                        <Sparkles className="h-4 w-4 shrink-0" />
                        <span className="font-mono tracking-wider">FRAME</span>
                      </>
                    ) : activeGift.giftKind === 'voskplus' ? (
                      <>
                        <VoskPlusIcon className="h-4 w-4 shrink-0" />
                        <span className="font-mono tracking-wider">VOSK+</span>
                      </>
                    ) : (
                      <>
                        <VcoinLogoIcon className="h-4 w-4 shrink-0" />
                        <span className="font-mono tracking-wider">???</span>
                      </>
                    )}
                  </div>
                </div>

                {activeGift.note && (
                  <div className="rounded-xl border-2 border-dashed border-[#4B55F6]/45 bg-white/90 px-3.5 py-2.5 text-xs font-bold text-[#1F2437] dark:border-[#8B95FF]/40 dark:bg-[#1E2336] dark:text-[#E5EAFF]">
                    &ldquo;{activeGift.note}&rdquo;
                  </div>
                )}

                <button
                  type="button"
                  disabled={isOpening}
                  onClick={() => void handleOpenGift()}
                  className="ink-btn relative flex w-full items-center justify-center gap-2 overflow-hidden rounded-2xl bg-gradient-to-r from-[#34D399] via-[#48E58B] to-[#6EE7B7] py-3.5 text-sm font-extrabold text-[#11131C] disabled:opacity-75"
                >
                  <span
                    aria-hidden="true"
                    className="vosk-gift-shine pointer-events-none absolute inset-y-0 left-0 w-16 bg-white/45 blur-[2px]"
                  />
                  <Gift className="relative h-4 w-4" />
                  <span className="relative">
                    {isOpening ? 'Unboxing Reward...' : 'Open Gift'}
                  </span>
                </button>
              </div>
            </div>
          )
        )}
      </div>
    </div>
  );
};
