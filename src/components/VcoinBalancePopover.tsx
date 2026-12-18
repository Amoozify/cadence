import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronRight,
  Clock,
  Headphones,
  ShoppingBag,
  Sparkles,
  Trophy,
  X,
  Zap,
} from 'lucide-react';
import { UserQuestState, VoskPlusTier } from '../types/voice';
import {
  VOSK_PLUS_QUEST_MULTIPLIER,
  getVcoinWithMultiplier,
} from '../utils/voskPlus';
import { VoskPlusBadge, VoskPlusIcon } from './OwnerBadge';
import {
  DAILY_CLAIM_COOLDOWN_MS,
  DAILY_CLAIM_REWARD_VCOIN,
  VOICE_HOUR_GOAL_SECONDS,
  VOICE_HOUR_REWARD_VCOIN,
  VcoinLogoIcon,
} from './QuestsView';

interface VcoinBalanceButtonProps {
  questState: UserQuestState;
  activeVoskPlusTier?: VoskPlusTier | null;
  onOpenVoskPlus?: () => void;
  onOpenQuests?: () => void;
  onOpenShop?: () => void;
  variant?: 'pill' | 'labeled';
  labelText?: string;
  className?: string;
}

export const VcoinBalanceButton: React.FC<VcoinBalanceButtonProps> = ({
  questState,
  activeVoskPlusTier = null,
  onOpenVoskPlus,
  onOpenQuests,
  onOpenShop,
  variant = 'labeled',
  labelText = 'Balance',
  className = '',
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsOpen(false);
    };
    const onMouseDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('mousedown', onMouseDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('mousedown', onMouseDown);
    };
  }, [isOpen]);

  const nowMs = Date.now();
  const dailyReady =
    questState.lastDailyClaimAtMs <= 0 ||
    nowMs - questState.lastDailyClaimAtMs >= DAILY_CLAIM_COOLDOWN_MS;
  const voiceMinutes = Math.min(
    60,
    Math.floor(Math.max(0, questState.voiceSecondsProgress) / 60)
  );
  const voiceReady = questState.voiceSecondsProgress >= VOICE_HOUR_GOAL_SECONDS;

  const dailyReward = getVcoinWithMultiplier(
    DAILY_CLAIM_REWARD_VCOIN,
    activeVoskPlusTier
  );
  const voiceReward = getVcoinWithMultiplier(
    VOICE_HOUR_REWARD_VCOIN,
    activeVoskPlusTier
  );

  return (
    <div ref={rootRef} className={`relative inline-flex ${className}`}>
      <button
        type="button"
        onClick={() => setIsOpen((v) => !v)}
        aria-expanded={isOpen}
        aria-haspopup="dialog"
        aria-label={`Your Vcoin balance: ${questState.vcoinBalance.toLocaleString()}. Click for Vcoin rewards & wallet.`}
        className={`flex items-center gap-2 rounded-xl border-2 border-[#11131C] bg-[#FFFBEB] shadow-[2.5px_2.5px_0px_#11131C] transition-transform hover:-translate-y-0.5 active:translate-y-0 dark:border-[#FACC15]/75 dark:bg-[#2B2410] dark:shadow-[2.5px_2.5px_0px_#06070C] ${
          variant === 'pill' ? 'px-2.5 py-1' : 'px-3 py-1.5'
        }`}
      >
        <VcoinLogoIcon
          className={variant === 'pill' ? 'h-5 w-5 shrink-0' : 'h-6 w-6 shrink-0'}
        />
        {variant === 'pill' ? (
          <span className="font-display text-xs font-extrabold text-[#11131C] tabular-nums dark:text-[#FDE047]">
            {questState.vcoinBalance.toLocaleString()}
          </span>
        ) : (
          <div className="text-left leading-none">
            <span className="block font-mono text-[9px] font-extrabold tracking-wider text-[#92400E] uppercase dark:text-[#FDE68A]">
              {labelText}
            </span>
            <span className="font-display text-sm font-extrabold text-[#11131C] tabular-nums dark:text-[#FDE047]">
              {questState.vcoinBalance.toLocaleString()}
            </span>
          </div>
        )}
      </button>

      {isOpen && (
        <div
          role="dialog"
          aria-label="Vcoin Wallet and Boost Rewards"
          className="fixed right-3 top-[68px] z-50 w-[336px] max-w-[calc(100vw-24px)] overflow-hidden rounded-2xl border-2 border-[#11131C] bg-[#ECEEFF] text-[#11131C] shadow-[6px_6px_0px_#11131C] dark:border-[#353D5E] dark:bg-[#171B2A] dark:text-[#F1F4FF] dark:shadow-[6px_6px_0px_#06070C] sm:absolute sm:right-0 sm:top-[calc(100%+10px)] sm:w-[356px]"
        >
          {/* Header Banner with Big Balance */}
          <div className="relative overflow-hidden border-b-2 border-[#11131C] bg-gradient-to-br from-[#FDE68A] via-[#FFFBEB] to-[#E2E6FF] px-5 pt-4 pb-5 text-center dark:border-[#323958] dark:from-[#2B2410] dark:via-[#1E2336] dark:to-[#171B2A]">
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              aria-label="Close Vcoin wallet"
              className="absolute right-3 top-3 flex h-7 w-7 items-center justify-center rounded-lg border border-[#11131C]/20 bg-white/80 text-[#11131C] hover:bg-white dark:border-[#353D5E] dark:bg-[#242A42] dark:text-[#F1F4FF]"
            >
              <X className="h-3.5 w-3.5" />
            </button>

            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border-2 border-[#11131C] bg-[#FFFBEB] shadow-[3px_3px_0px_#11131C] dark:border-[#FACC15]/70 dark:bg-[#2B2410] dark:shadow-[3px_3px_0px_#06070C]">
              <VcoinLogoIcon className="h-10 w-10" />
            </div>

            <p className="mt-2.5 font-mono text-[10px] font-extrabold tracking-widest text-[#92400E] uppercase dark:text-[#FDE68A]">
              Vcoin Balance
            </p>
            <p className="mt-0.5 font-display text-3xl font-extrabold tracking-tight text-[#11131C] tabular-nums dark:text-[#FDE047]">
              {questState.vcoinBalance.toLocaleString()}
            </p>

            {/* Boost your Vcoin / Active Multiplier Card */}
            <div className="mt-4 flex items-center justify-between gap-3 rounded-xl border-2 border-[#11131C] bg-white px-3.5 py-2.5 text-left shadow-[2.5px_2.5px_0px_#11131C] dark:border-[#4B55F6]/60 dark:bg-[#1E2336] dark:shadow-[2.5px_2.5px_0px_#06070C]">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <span className="font-display text-xs font-extrabold text-[#11131C] dark:text-white">
                    {activeVoskPlusTier
                      ? 'Vosk+ Boost Active'
                      : 'Boost your Vcoin'}
                  </span>
                  {activeVoskPlusTier ? (
                    <VoskPlusBadge tier={activeVoskPlusTier} size="xs" />
                  ) : (
                    <Zap className="h-3.5 w-3.5 text-[#4B55F6] dark:text-[#22D3EE]" />
                  )}
                </div>
                <p className="mt-0.5 text-[11px] font-semibold text-[#3B4260] dark:text-[#B8C1E6]">
                  {activeVoskPlusTier
                    ? `Earning ${VOSK_PLUS_QUEST_MULTIPLIER}x Vcoin on every Quest claim`
                    : `Get ${VOSK_PLUS_QUEST_MULTIPLIER}x more Vcoin from Quests with Vosk+`}
                </p>
              </div>

              {onOpenVoskPlus && (
                <button
                  type="button"
                  onClick={() => {
                    setIsOpen(false);
                    onOpenVoskPlus();
                  }}
                  className={`ink-btn flex shrink-0 items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-extrabold ${
                    activeVoskPlusTier
                      ? 'bg-[#48E58B] text-[#11131C]'
                      : 'bg-[#4B55F6] text-white hover:bg-[#3B44D9]'
                  }`}
                >
                  <VoskPlusIcon className="h-3.5 w-3.5" />
                  <span>{activeVoskPlusTier ? 'Studio' : 'Get Vosk+'}</span>
                </button>
              )}
            </div>
          </div>

          {/* Active Challenges Section */}
          <div className="space-y-2.5 p-4">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[10px] font-extrabold tracking-wider text-[#3B4260] uppercase dark:text-[#8E98C2]">
                Active Challenges
              </span>
              {onOpenQuests && (
                <button
                  type="button"
                  onClick={() => {
                    setIsOpen(false);
                    onOpenQuests();
                  }}
                  className="inline-flex items-center gap-0.5 text-[11px] font-extrabold text-[#4B55F6] hover:underline dark:text-[#8B95FF]"
                >
                  <span>View Quests</span>
                  <ChevronRight className="h-3 w-3" />
                </button>
              )}
            </div>

            {/* Challenge 1: Daily Claim */}
            <button
              type="button"
              onClick={() => {
                setIsOpen(false);
                onOpenQuests?.();
              }}
              className="flex w-full items-center justify-between gap-2.5 rounded-xl border-2 border-[#11131C]/15 bg-white p-2.5 text-left transition-colors hover:border-[#4B55F6] dark:border-[#323958] dark:bg-[#242A42] dark:hover:border-[#8B95FF]"
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border-[1.5px] border-[#11131C] bg-[#FDE047] text-[#11131C] dark:border-[#07090E]">
                  <Trophy className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <p className="truncate text-xs font-extrabold text-[#11131C] dark:text-white">
                    Daily Check-In
                  </p>
                  <p className="flex items-center gap-1 text-[10px] font-bold text-[#3B4260] dark:text-[#9CA5CE]">
                    {dailyReady ? (
                      <span className="inline-flex items-center gap-1 text-[#15803D] dark:text-[#48E58B]">
                        <Sparkles className="h-3 w-3" />
                        Ready to claim now!
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3 w-3" />
                        Streak: {questState.dailyStreak} days
                      </span>
                    )}
                  </p>
                </div>
              </div>
              <span className="shrink-0 rounded-lg border border-[#11131C]/20 bg-[#FFFBEB] px-2 py-1 font-mono text-[11px] font-extrabold text-[#92400E] tabular-nums dark:border-[#FACC15]/40 dark:bg-[#2B2410] dark:text-[#FDE047]">
                +{dailyReward}
                {activeVoskPlusTier ? ' ⚡' : ''}
              </span>
            </button>

            {/* Challenge 2: Voice Hour */}
            <button
              type="button"
              onClick={() => {
                setIsOpen(false);
                onOpenQuests?.();
              }}
              className="flex w-full items-center justify-between gap-2.5 rounded-xl border-2 border-[#11131C]/15 bg-white p-2.5 text-left transition-colors hover:border-[#4B55F6] dark:border-[#323958] dark:bg-[#242A42] dark:hover:border-[#8B95FF]"
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border-[1.5px] border-[#11131C] bg-[#4B55F6] text-white dark:border-[#07090E]">
                  <Headphones className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <p className="truncate text-xs font-extrabold text-[#11131C] dark:text-white">
                    Voice Lounge Hangout
                  </p>
                  <p className="text-[10px] font-bold text-[#3B4260] tabular-nums dark:text-[#9CA5CE]">
                    {voiceReady
                      ? 'Ready to claim reward!'
                      : `${voiceMinutes}/60 min in voice`}
                  </p>
                </div>
              </div>
              <span className="shrink-0 rounded-lg border border-[#11131C]/20 bg-[#FFFBEB] px-2 py-1 font-mono text-[11px] font-extrabold text-[#92400E] tabular-nums dark:border-[#FACC15]/40 dark:bg-[#2B2410] dark:text-[#FDE047]">
                +{voiceReward}
                {activeVoskPlusTier ? ' ⚡' : ''}
              </span>
            </button>

            {onOpenShop && (
              <button
                type="button"
                onClick={() => {
                  setIsOpen(false);
                  onOpenShop();
                }}
                className="ink-btn mt-1 flex w-full items-center justify-center gap-2 rounded-xl bg-[#4B55F6] py-2.5 text-xs font-extrabold text-white hover:bg-[#3B44D9]"
              >
                <ShoppingBag className="h-3.5 w-3.5" />
                <span>Open Shop</span>
              </button>
            )}

            <div className="flex items-center justify-between border-t border-[#11131C]/10 pt-2.5 font-mono text-[10px] font-bold text-[#4B5270] dark:border-white/10 dark:text-[#8E98C2]">
              <span>
                Frames Unlocked: {(questState.ownedDecorations ?? []).length}
              </span>
              <span>
                Voice Quests: {questState.voiceQuestsClaimedCount}
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
