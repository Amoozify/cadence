import React, { useEffect, useState } from 'react';
import { Gift, Sparkles, X } from 'lucide-react';
import { UserVcoinGift } from '../types/voice';
import { VcoinLogoIcon } from './QuestsView';

interface VcoinGiftModalProps {
  gifts: UserVcoinGift[];
  vcoinBalance: number;
  onClaimGift: (gift: UserVcoinGift) => Promise<void> | void;
  onClose: () => void;
}

export const VcoinGiftModal: React.FC<VcoinGiftModalProps> = ({
  gifts,
  vcoinBalance,
  onClaimGift,
  onClose,
}) => {
  const [revealedGift, setRevealedGift] = useState<UserVcoinGift | null>(null);
  const [isOpening, setIsOpening] = useState(false);

  const activeGift = gifts[0] ?? null;

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose]);

  if (!activeGift && !revealedGift) return null;

  const handleOpenGift = async () => {
    if (!activeGift || isOpening) return;
    setIsOpening(true);
    try {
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
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-md overflow-hidden rounded-3xl border-2 border-[#11131C] bg-[#ECEEFF] shadow-[8px_8px_0px_#11131C] dark:border-[#FACC15]/75 dark:bg-[#1B2032] dark:shadow-[8px_8px_0px_#06070C]"
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close gift modal"
          className="absolute right-3.5 top-3.5 z-10 flex h-8 w-8 items-center justify-center rounded-xl border-2 border-[#11131C] bg-white text-[#11131C] hover:bg-[#FFE4E8] dark:border-[#353D5E] dark:bg-[#242A42] dark:text-[#F1F4FF] dark:hover:bg-[#3A1924]"
        >
          <X className="h-4 w-4" />
        </button>

        {revealedGift ? (
          <div className="p-6 text-center">
            <div className="mx-auto mb-4 flex h-24 w-24 items-center justify-center rounded-3xl border-2 border-[#11131C] bg-gradient-to-br from-[#FEF9C3] via-[#FDE047] to-[#F59E0B] shadow-[4px_4px_0px_#11131C] dark:border-[#07090E]">
              <VcoinLogoIcon className="h-14 w-14 animate-bounce" />
            </div>

            <span className="inline-flex items-center gap-1.5 rounded-full border-[1.5px] border-[#11131C] bg-[#48E58B] px-3 py-0.5 font-mono text-[10px] font-extrabold tracking-wider text-[#11131C] uppercase dark:border-[#07090E]">
              <Sparkles className="h-3 w-3" />
              Gift Claimed!
            </span>

            <h2 className="mt-3 font-display text-3xl font-extrabold text-[#11131C] tabular-nums dark:text-[#FDE047]">
              +{revealedGift.amount.toLocaleString()} Vcoin
            </h2>

            <p className="mt-1.5 text-xs font-semibold text-[#3B4260] dark:text-[#B8C1E6]">
              Added to your wallet from{' '}
              <span className="font-extrabold text-[#11131C] dark:text-[#F1F4FF]">
                {revealedGift.fromName}
              </span>
            </p>

            {revealedGift.note && (
              <div className="mt-3 rounded-xl border-2 border-[#11131C]/20 bg-white px-3.5 py-2.5 text-xs font-bold text-[#11131C] dark:border-[#353D5E] dark:bg-[#141826] dark:text-[#F1F4FF]">
                &ldquo;{revealedGift.note}&rdquo;
              </div>
            )}

            <div className="mt-4 inline-flex items-center gap-2 rounded-xl border-2 border-[#11131C] bg-[#FFFBEB] px-3.5 py-1.5 dark:border-[#FACC15]/60 dark:bg-[#2B2410]">
              <VcoinLogoIcon className="h-5 w-5" />
              <span className="font-mono text-xs font-extrabold text-[#11131C] tabular-nums dark:text-[#FDE047]">
                Balance: {vcoinBalance.toLocaleString()} Vcoin
              </span>
            </div>

            <div className="mt-5 flex flex-col gap-2">
              {activeGift ? (
                <button
                  type="button"
                  onClick={() => setRevealedGift(null)}
                  className="ink-btn flex w-full items-center justify-center gap-2 rounded-xl bg-[#48E58B] py-3 text-sm font-extrabold text-[#11131C]"
                >
                  <Gift className="h-4 w-4" />
                  <span>Open Next Gift ({gifts.length} left)</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onClose}
                  className="ink-btn w-full rounded-xl bg-[#4B55F6] py-3 text-sm font-extrabold text-white"
                >
                  Awesome!
                </button>
              )}
            </div>
          </div>
        ) : (
          activeGift && (
            <div>
              <div className="bg-gradient-to-br from-[#FDE047] via-[#FACC15] to-[#F59E0B] px-6 pt-8 pb-6 text-center text-[#11131C] border-b-2 border-[#11131C] dark:border-[#323958]">
                <div className="mx-auto mb-3 flex h-20 w-20 items-center justify-center rounded-3xl border-2 border-[#11131C] bg-white shadow-[4px_4px_0px_#11131C]">
                  <Gift className="h-10 w-10 text-[#4B55F6]" />
                </div>
                <span className="inline-flex items-center gap-1 rounded-full border-[1.5px] border-[#11131C] bg-white px-2.5 py-0.5 font-mono text-[10px] font-extrabold tracking-wider uppercase">
                  <Sparkles className="h-3 w-3 text-[#4B55F6]" />
                  {gifts.length > 1
                    ? `${gifts.length} Gifts Waiting`
                    : 'Special Vcoin Gift'}
                </span>
                <h2 className="mt-2.5 font-display text-2xl font-extrabold">
                  You Received a Gift!
                </h2>
                <p className="mt-1 text-xs font-bold text-[#3B2F0E]/85">
                  Open the gift box to reveal and claim your Vcoin reward.
                </p>
              </div>

              <div className="space-y-4 p-6">
                <div className="flex items-center gap-3 rounded-2xl border-2 border-[#11131C]/20 bg-white p-3.5 dark:border-[#353D5E] dark:bg-[#141826]">
                  {activeGift.fromAvatar ? (
                    <img
                      src={activeGift.fromAvatar}
                      alt={activeGift.fromName}
                      className="h-10 w-10 shrink-0 rounded-full border-2 border-[#11131C] bg-white object-cover dark:border-[#07090E]"
                    />
                  ) : (
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-2 border-[#11131C] bg-[#4B55F6] font-display text-sm font-extrabold text-white">
                      {activeGift.fromName.slice(0, 1).toUpperCase()}
                    </span>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="font-mono text-[10px] font-extrabold tracking-wider text-[#4B5270] uppercase dark:text-[#8E98C2]">
                      Sent By
                    </p>
                    <p className="truncate font-display text-sm font-extrabold text-[#11131C] dark:text-[#F1F4FF]">
                      {activeGift.fromName}
                    </p>
                  </div>
                  <div className="flex items-center gap-1 rounded-xl border-[1.5px] border-[#11131C] bg-[#FEF9C3] px-2.5 py-1 text-[11px] font-extrabold text-[#92400E] dark:border-[#FACC15]/50 dark:bg-[#2B2410] dark:text-[#FDE047]">
                    <VcoinLogoIcon className="h-4 w-4" />
                    <span>???</span>
                  </div>
                </div>

                {activeGift.note && (
                  <div className="rounded-xl border-2 border-[#11131C]/15 bg-white/80 px-3.5 py-2.5 text-xs font-semibold text-[#1F2437] dark:border-[#353D5E] dark:bg-[#242A42] dark:text-[#E5EAFF]">
                    &ldquo;{activeGift.note}&rdquo;
                  </div>
                )}

                <button
                  type="button"
                  disabled={isOpening}
                  onClick={() => void handleOpenGift()}
                  className="ink-btn flex w-full items-center justify-center gap-2 rounded-2xl bg-[#48E58B] py-3.5 text-sm font-extrabold text-[#11131C] disabled:opacity-60"
                >
                  <Gift className="h-4 w-4" />
                  <span>{isOpening ? 'Opening...' : 'Open Gift'}</span>
                </button>
              </div>
            </div>
          )
        )}
      </div>
    </div>
  );
};
