import React, { useEffect, useState } from 'react';
import {
  CalendarCheck2,
  CheckCircle2,
  Clock,
  Gift,
  Headphones,
  Menu,
  MessageSquareText,
  MonitorUp,
  PanelRight,
  ShoppingBag,
  Sparkles,
  Trophy,
} from 'lucide-react';
import { UserQuestState, UserVcoinGift, VoskPlusTier } from '../types/voice';
import {
  VOSK_PLUS_QUEST_MULTIPLIER,
  getActiveVoskPlusTier,
  getVcoinWithMultiplier,
} from '../utils/voskPlus';
import { VoskPlusBadge } from './OwnerBadge';
import { VcoinBalanceButton } from './VcoinBalancePopover';
import { HeaderNotificationBell } from './NotificationCenter';

export const DAILY_CLAIM_REWARD_VCOIN = 200;
export const VOICE_HOUR_REWARD_VCOIN = 100;
export const VOICE_HOUR_GOAL_SECONDS = 3600;
export const STREAM_QUEST_REWARD_VCOIN = 150;
export const STREAM_QUEST_GOAL_SECONDS = 1800;
export const DAILY_CLAIM_COOLDOWN_MS = 24 * 60 * 60 * 1000;

export function getTextQuestGoalAndReward(tier: number): {
  goal: number;
  reward: number;
} {
  const safeTier = Math.max(0, Math.floor(tier) || 0);
  const amount = safeTier === 0 ? 100 : safeTier === 1 ? 250 : safeTier * 250;
  return { goal: amount, reward: amount };
}

export const VcoinLogoIcon: React.FC<{ className?: string }> = ({
  className = 'h-7 w-7',
}) => (
  <svg
    viewBox="0 0 40 40"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    aria-hidden="true"
    className={className}
  >
    {/* Drop shadow coin rim */}
    <circle cx="21" cy="22" r="16" fill="#11131C" />
    {/* Outer Gold Coin */}
    <circle
      cx="20"
      cy="19"
      r="16"
      fill="#FDE047"
      stroke="#11131C"
      strokeWidth="2.5"
    />
    {/* Inner Engraved Ring */}
    <circle
      cx="20"
      cy="19"
      r="11.5"
      fill="#FACC15"
      stroke="#B45309"
      strokeWidth="1.8"
    />
    {/* Stylized Bold 'V' Emblem */}
    <path
      d="M14.2 13.5L20 25.5L25.8 13.5"
      stroke="#11131C"
      strokeWidth="3.4"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    {/* Cartoon Shine Highlight */}
    <path
      d="M11 10.5C12.5 8.8 14.5 7.8 16.8 7.5"
      stroke="#FEF9C3"
      strokeWidth="2"
      strokeLinecap="round"
    />
  </svg>
);

function formatCountdown(msRemaining: number): string {
  const totalSec = Math.max(0, Math.ceil(msRemaining / 1000));
  const hrs = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  return `${hrs.toString().padStart(2, '0')}:${mins
    .toString()
    .padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
}

function formatVoiceDuration(seconds: number): string {
  const clamped = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${mins.toString().padStart(2, '0')}:${secs
    .toString()
    .padStart(2, '0')}`;
}

interface QuestsViewProps {
  questState: UserQuestState;
  activeVoskPlusTier?: VoskPlusTier | null;
  pendingGifts?: UserVcoinGift[];
  isInVoiceChannel: boolean;
  isStreamingInVoice?: boolean;
  activeVoiceChannelName?: string | null;
  onClaimDaily: () => void;
  onClaimVoiceHour: () => void;
  onClaimStream?: () => void;
  onClaimText?: () => void;
  onClaimGift?: (gift: UserVcoinGift) => void;
  onOpenShop?: () => void;
  onOpenVoskPlus?: () => void;
  onOpenMobileSidebar: () => void;
  isRightPanelOpen: boolean;
  onToggleRightPanel: () => void;
}

export const QuestsView: React.FC<QuestsViewProps> = ({
  questState,
  activeVoskPlusTier = null,
  pendingGifts = [],
  isInVoiceChannel,
  isStreamingInVoice = false,
  activeVoiceChannelName,
  onClaimDaily,
  onClaimVoiceHour,
  onClaimStream,
  onClaimText,
  onClaimGift,
  onOpenShop,
  onOpenVoskPlus,
  onOpenMobileSidebar,
  isRightPanelOpen,
  onToggleRightPanel,
}) => {
  const [nowMs, setNowMs] = useState(() => Date.now());
  const resolvedVoskPlusTier =
    activeVoskPlusTier ?? getActiveVoskPlusTier(questState.voskPlus) ?? null;
  const dailyRewardAmount = getVcoinWithMultiplier(
    DAILY_CLAIM_REWARD_VCOIN,
    resolvedVoskPlusTier
  );
  const voiceRewardAmount = getVcoinWithMultiplier(
    VOICE_HOUR_REWARD_VCOIN,
    resolvedVoskPlusTier
  );
  const streamRewardAmount = getVcoinWithMultiplier(
    STREAM_QUEST_REWARD_VCOIN,
    resolvedVoskPlusTier
  );
  const textTier = Math.max(0, Math.floor(questState.textQuestTier ?? 0) || 0);
  const { goal: textGoal, reward: textBaseReward } =
    getTextQuestGoalAndReward(textTier);
  const { goal: nextTextGoal, reward: nextTextBaseReward } =
    getTextQuestGoalAndReward(textTier + 1);
  const textRewardAmount = getVcoinWithMultiplier(
    textBaseReward,
    resolvedVoskPlusTier
  );

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  const msSinceDaily =
    questState.lastDailyClaimAtMs > 0
      ? nowMs - questState.lastDailyClaimAtMs
      : DAILY_CLAIM_COOLDOWN_MS;
  const dailyReady =
    questState.lastDailyClaimAtMs <= 0 || msSinceDaily >= DAILY_CLAIM_COOLDOWN_MS;
  const dailyCooldownRemainingMs = dailyReady
    ? 0
    : DAILY_CLAIM_COOLDOWN_MS - msSinceDaily;

  const voiceSeconds = Math.min(
    VOICE_HOUR_GOAL_SECONDS,
    Math.max(0, questState.voiceSecondsProgress)
  );
  const voiceReady = voiceSeconds >= VOICE_HOUR_GOAL_SECONDS;
  const voiceCurrentCycleSeconds = voiceSeconds;
  const voiceProgressPct = Math.min(
    100,
    Math.round((voiceCurrentCycleSeconds / VOICE_HOUR_GOAL_SECONDS) * 100)
  );
  const voiceMinutesDisplay = Math.min(
    60,
    Math.floor(voiceCurrentCycleSeconds / 60)
  );

  const streamSeconds = Math.min(
    STREAM_QUEST_GOAL_SECONDS,
    Math.max(0, Math.floor(questState.streamSecondsProgress ?? 0) || 0)
  );
  const streamReady = streamSeconds >= STREAM_QUEST_GOAL_SECONDS;
  const streamProgressPct = Math.min(
    100,
    Math.round((streamSeconds / STREAM_QUEST_GOAL_SECONDS) * 100)
  );
  const streamMinutesDisplay = Math.min(30, Math.floor(streamSeconds / 60));
  const streamClaimedCount = Math.max(
    0,
    Math.floor(questState.streamQuestsClaimedCount ?? 0) || 0
  );

  const textMessages = Math.min(
    textGoal,
    Math.max(0, Math.floor(questState.textMessagesProgress ?? 0) || 0)
  );
  const textReady = textMessages >= textGoal;
  const textProgressPct = Math.min(
    100,
    Math.round((textMessages / Math.max(1, textGoal)) * 100)
  );

  return (
    <div className="flex h-full min-w-0 flex-1 flex-col bg-[#E2E6FF] dark:bg-[#1D2235]">
      {/* Header with Top-Right Vcoin Balance Logo */}
      <header className="flex h-16 shrink-0 items-center justify-between gap-3 border-b-2 border-[#11131C] bg-[#D8DCFF] px-3 dark:border-[#323958] dark:bg-[#1A1F30] sm:px-5">
        <div className="flex min-w-0 items-center gap-2.5">
          <button
            type="button"
            onClick={onOpenMobileSidebar}
            aria-label="Open navigation"
            className="ink-btn flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#ECEEFF] text-[#11131C] dark:bg-[#242A42] dark:text-[#F1F4FF] md:hidden"
          >
            <Menu className="h-4 w-4" />
          </button>

          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border-2 border-[#11131C] bg-[#FDE047] text-[#11131C] shadow-[2px_2px_0px_#11131C] dark:border-[#07090E]">
            <Trophy className="h-4 w-4" />
          </span>
          <div className="min-w-0">
            <h1 className="truncate font-display text-base font-extrabold text-[#11131C] dark:text-[#F1F4FF]">
              Quests
            </h1>
            <p className="hidden truncate text-[11px] font-semibold text-[#3B4260] dark:text-[#8E98C2] sm:block">
              Complete activities to earn Vcoin and unlock avatar decorations in the Shop
            </p>
          </div>
        </div>

        {/* Top-Right Vcoin Balance & Right Panel Toggle */}
        <div className="flex shrink-0 items-center gap-2">
          <VcoinBalanceButton
            questState={questState}
            activeVoskPlusTier={resolvedVoskPlusTier}
            onOpenVoskPlus={onOpenVoskPlus}
            onOpenShop={onOpenShop}
            variant="labeled"
            labelText="Vcoin"
          />

          <HeaderNotificationBell className="!h-9 !w-9" />

          <button
            type="button"
            onClick={onToggleRightPanel}
            aria-label="Toggle Active Now sidebar"
            aria-pressed={isRightPanelOpen}
            className={`ink-btn flex h-9 w-9 items-center justify-center rounded-lg ${
              isRightPanelOpen
                ? 'bg-[#4B55F6] text-white'
                : 'bg-[#ECEEFF] text-[#11131C] dark:bg-[#242A42] dark:text-[#F1F4FF]'
            }`}
          >
            <PanelRight className="h-4 w-4" />
          </button>
        </div>
      </header>

      {/* Quests Body */}
      <div className="flex-1 overflow-y-auto p-4 sm:p-6">
        <div className="mx-auto max-w-4xl space-y-5">
          {pendingGifts.length > 0 && onClaimGift && (
            <section
              aria-label="Vcoin Gifts Waiting"
              className="rounded-2xl border-2 border-[#11131C] bg-gradient-to-br from-[#EEF0FF] via-[#E0E7FF] to-[#FEF08A]/70 p-5 shadow-[5px_5px_0px_#11131C] dark:border-[#FACC15]/70 dark:from-[#262B47] dark:via-[#222742] dark:to-[#3A3012] dark:shadow-[5px_5px_0px_#06070C]"
            >
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border-2 border-[#11131C] bg-[#FDE047] text-[#11131C] shadow-[2px_2px_0px_#11131C] dark:border-[#07090E]">
                    <Gift className="h-4 w-4" />
                  </span>
                  <div>
                    <h2 className="font-display text-base font-extrabold text-[#11131C] dark:text-[#F1F4FF]">
                      Vcoin Gifts Waiting!
                    </h2>
                    <p className="text-xs font-semibold text-[#3B4260] dark:text-[#B8C1E6]">
                      Open your gift boxes below to add Vcoin to your stash
                    </p>
                  </div>
                </div>
                <span className="rounded-full border-[1.5px] border-[#11131C] bg-[#48E58B] px-2.5 py-0.5 font-mono text-[11px] font-extrabold text-[#11131C] dark:border-[#07090E]">
                  {pendingGifts.length} Unopened
                </span>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {pendingGifts.map((gift) => (
                  <div
                    key={gift.id}
                    className="flex items-center justify-between gap-3 rounded-xl border-2 border-[#11131C] bg-white p-3.5 shadow-[2.5px_2.5px_0px_#11131C] dark:border-[#353D5E] dark:bg-[#171B2A] dark:shadow-[2.5px_2.5px_0px_#06070C]"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border-[1.5px] border-[#11131C] bg-[#FEF08A] dark:border-[#07090E]">
                        <VcoinLogoIcon className="h-6 w-6" />
                      </span>
                      <div className="min-w-0">
                        <p className="font-display text-sm font-extrabold text-[#11131C] tabular-nums dark:text-[#FDE047]">
                          +{gift.amount.toLocaleString()} Vcoin
                        </p>
                        <p className="truncate text-[11px] font-bold text-[#3B4260] dark:text-[#CBD3F2]">
                          From {gift.fromName}
                        </p>
                        {gift.note && (
                          <p className="truncate text-[11px] font-medium text-[#4B5270] italic dark:text-[#8E98C2]">
                            &ldquo;{gift.note}&rdquo;
                          </p>
                        )}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => onClaimGift(gift)}
                      className="ink-btn inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-[#48E58B] px-3.5 py-2 text-xs font-extrabold text-[#11131C]"
                    >
                      <Gift className="h-3.5 w-3.5" />
                      <span>Open</span>
                    </button>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Featured Daily Claim Card */}
          <section
            aria-label="Daily Claim Reward"
            className="relative overflow-hidden rounded-2xl border-2 border-[#11131C] bg-gradient-to-br from-[#FEF9C3] via-[#FDE68A] to-[#FCD34D] p-5 text-[#11131C] shadow-[5px_5px_0px_#11131C] dark:border-[#FACC15]/70 dark:from-[#3B2F0E] dark:via-[#2B220B] dark:to-[#1F1A09] dark:text-[#F1F4FF] dark:shadow-[5px_5px_0px_#06070C]"
          >
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1 rounded-full border-[1.5px] border-[#11131C] bg-white px-2.5 py-0.5 font-mono text-[10px] font-extrabold text-[#11131C] dark:border-[#07090E]">
                    <CalendarCheck2 className="h-3 w-3 text-[#4B55F6]" />
                    DAILY CHECK-IN
                  </span>
                  {questState.dailyStreak > 0 && (
                    <span className="inline-flex items-center gap-1 rounded-full border-[1.5px] border-[#11131C] bg-[#FF9F68] px-2.5 py-0.5 font-mono text-[10px] font-extrabold text-[#11131C] dark:border-[#07090E]">
                      🔥 {questState.dailyStreak} Day Streak
                    </span>
                  )}
                </div>

                <h2 className="font-display text-xl font-extrabold">
                  Daily Vcoin Claim
                </h2>
                <p className="max-w-lg text-xs font-semibold text-[#3B2F0E]/85 dark:text-[#FDE68A]/85">
                  Check in every 24 hours to collect your free daily stash of
                  Vcoin. Keep your streak going!
                </p>
              </div>

              <div className="flex shrink-0 flex-col items-start gap-2.5 sm:items-end">
                <div className="flex flex-wrap items-center gap-1.5">
                  {resolvedVoskPlusTier && (
                    <span className="inline-flex items-center gap-1 rounded-lg border-2 border-[#11131C] bg-[#48E58B] px-2 py-1 font-mono text-[10px] font-extrabold text-[#11131C]">
                      <VoskPlusBadge tier={resolvedVoskPlusTier} size="xs" />
                      <span>{VOSK_PLUS_QUEST_MULTIPLIER}x Boost</span>
                    </span>
                  )}
                  <div className="inline-flex items-center gap-1.5 rounded-xl border-2 border-[#11131C] bg-white px-3 py-1.5 shadow-[2px_2px_0px_#11131C] dark:border-[#07090E] dark:bg-[#171B2A]">
                    <VcoinLogoIcon className="h-5 w-5" />
                    <span className="font-display text-sm font-extrabold text-[#11131C] dark:text-[#FDE047]">
                      +{dailyRewardAmount} Vcoin
                    </span>
                  </div>
                </div>

                {dailyReady ? (
                  <button
                    type="button"
                    onClick={onClaimDaily}
                    className="ink-btn inline-flex items-center gap-2 rounded-xl bg-[#48E58B] px-5 py-2.5 text-xs font-extrabold text-[#11131C]"
                  >
                    <Sparkles className="h-4 w-4" />
                    <span>Claim {dailyRewardAmount} Vcoin</span>
                  </button>
                ) : (
                  <div className="inline-flex items-center gap-2 rounded-xl border-2 border-[#11131C]/35 bg-white/80 px-4 py-2 font-mono text-xs font-extrabold text-[#4B5270] dark:border-white/15 dark:bg-[#171B2A]/90 dark:text-[#CBD3F2]">
                    <Clock className="h-3.5 w-3.5 text-[#F59E0B]" />
                    <span className="tabular-nums">
                      Next claim in {formatCountdown(dailyCooldownRemainingMs)}
                    </span>
                  </div>
                )}
              </div>
            </div>
          </section>

          {/* Active Quests Cards */}
          <div>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-display text-sm font-extrabold tracking-wide text-[#11131C] uppercase dark:text-[#F1F4FF]">
                Active Quests
              </h2>
              <span className="font-mono text-[11px] font-bold text-[#4B5270] dark:text-[#8E98C2]">
                More quests & shop items coming soon
              </span>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {/* Quest 1: Sit in a Voice Channel for 1 Hour -> 100 Vcoin */}
              <article className="flex flex-col justify-between rounded-2xl border-2 border-[#11131C] bg-[#ECEEFF] p-5 shadow-[4px_4px_0px_#11131C] dark:border-[#323958] dark:bg-[#242A42] dark:shadow-[4px_4px_0px_#06070C]">
                <div>
                  <div className="mb-3 flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border-2 border-[#11131C] bg-[#4B55F6] text-white shadow-[2px_2px_0px_#11131C] dark:border-[#07090E]">
                        <Headphones className="h-5 w-5" />
                      </span>
                      <div>
                        <span className="font-mono text-[10px] font-extrabold tracking-wider text-[#4B55F6] uppercase dark:text-[#8B95FF]">
                          Voice Quest · Repeatable
                        </span>
                        <h3 className="font-display text-base font-extrabold text-[#11131C] dark:text-[#F1F4FF]">
                          Voice Lounge Hangout
                        </h3>
                      </div>
                    </div>

                    <div className="flex flex-col items-end gap-1">
                      <div className="inline-flex shrink-0 items-center gap-1 rounded-lg border-[1.5px] border-[#11131C] bg-[#FFFBEB] px-2 py-1 shadow-[1.5px_1.5px_0px_#11131C] dark:border-[#07090E] dark:bg-[#2B2410]">
                        <VcoinLogoIcon className="h-4 w-4" />
                        <span className="font-mono text-[11px] font-extrabold text-[#11131C] dark:text-[#FDE047]">
                          +{voiceRewardAmount}
                        </span>
                      </div>
                      {resolvedVoskPlusTier && (
                        <span className="font-mono text-[9px] font-extrabold text-[#15803D] dark:text-[#48E58B]">
                          {VOSK_PLUS_QUEST_MULTIPLIER}x Vosk+
                        </span>
                      )}
                    </div>
                  </div>

                  <p className="text-xs font-medium leading-relaxed text-[#3B4260] dark:text-[#B8C1E6]">
                    Stay connected in any voice or music channel for{' '}
                    <span className="font-extrabold text-[#11131C] dark:text-[#F1F4FF]">
                      1 hour (60 minutes)
                    </span>{' '}
                    to earn {voiceRewardAmount} Vcoin.
                  </p>

                  {isInVoiceChannel && !voiceReady && (
                    <div className="mt-2.5 inline-flex items-center gap-1.5 rounded-full border border-[#11131C]/30 bg-[#48E58B]/25 px-2.5 py-0.5 text-[11px] font-extrabold text-[#14532D] dark:border-[#48E58B]/40 dark:bg-[#48E58B]/15 dark:text-[#48E58B]">
                      <span className="h-2 w-2 animate-pulse rounded-full bg-[#22C55E]" />
                      <span>
                        Tracking live
                        {activeVoiceChannelName
                          ? ` in ${activeVoiceChannelName}`
                          : ''}
                      </span>
                    </div>
                  )}
                  {voiceReady && (
                    <div className="mt-2.5 inline-flex items-center gap-1.5 rounded-full border border-[#11131C]/30 bg-[#FDE047]/35 px-2.5 py-0.5 text-[11px] font-extrabold text-[#713F12] dark:border-[#FDE047]/45 dark:bg-[#FDE047]/15 dark:text-[#FDE047]">
                      <span>Paused until claimed — next round starts at 0</span>
                    </div>
                  )}

                  {/* Progress Bar */}
                  <div className="mt-4 space-y-1.5">
                    <div className="flex items-center justify-between font-mono text-[11px] font-extrabold text-[#2A304A] dark:text-[#CBD3F2]">
                      <span>
                        {voiceMinutesDisplay} / 60 min (
                        {formatVoiceDuration(voiceCurrentCycleSeconds)} / 60:00)
                      </span>
                      <span className="tabular-nums">{voiceProgressPct}%</span>
                    </div>
                    <div className="h-3.5 w-full overflow-hidden rounded-full border-2 border-[#11131C] bg-white dark:border-[#07090E] dark:bg-[#151928]">
                      <div
                        className={`h-full transition-all duration-500 ${
                          voiceReady ? 'bg-[#48E58B]' : 'bg-[#4B55F6]'
                        }`}
                        style={{ width: `${voiceProgressPct}%` }}
                      />
                    </div>
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-between gap-2 border-t border-[#11131C]/10 pt-3 dark:border-white/10">
                  <span className="font-mono text-[10px] font-bold text-[#4B5270] dark:text-[#8E98C2]">
                    Completed {questState.voiceQuestsClaimedCount} time
                    {questState.voiceQuestsClaimedCount === 1 ? '' : 's'}
                  </span>

                  {voiceReady ? (
                    <button
                      type="button"
                      onClick={onClaimVoiceHour}
                      className="ink-btn inline-flex items-center gap-1.5 rounded-xl bg-[#48E58B] px-4 py-2 text-xs font-extrabold text-[#11131C]"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      <span>Claim {voiceRewardAmount} Vcoin</span>
                    </button>
                  ) : (
                    <span className="rounded-xl border border-[#11131C]/20 bg-white/70 px-3 py-1.5 font-mono text-[11px] font-bold text-[#4B5270] dark:border-white/10 dark:bg-[#171B2A] dark:text-[#8E98C2]">
                      {Math.max(1, 60 - voiceMinutesDisplay)} min left
                    </span>
                  )}
                </div>
              </article>

              {/* Quest 2: Streaming — Share screen in voice for 30 minutes */}
              <article className="flex flex-col justify-between rounded-2xl border-2 border-[#11131C] bg-[#ECEEFF] p-5 shadow-[4px_4px_0px_#11131C] dark:border-[#323958] dark:bg-[#242A42] dark:shadow-[4px_4px_0px_#06070C]">
                <div>
                  <div className="mb-3 flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border-2 border-[#11131C] bg-[#F43F5E] text-white shadow-[2px_2px_0px_#11131C] dark:border-[#07090E]">
                        <MonitorUp className="h-5 w-5" />
                      </span>
                      <div>
                        <span className="font-mono text-[10px] font-extrabold tracking-wider text-[#E11D48] uppercase dark:text-[#FB7185]">
                          Stream Quest · Repeatable
                        </span>
                        <h3 className="font-display text-base font-extrabold text-[#11131C] dark:text-[#F1F4FF]">
                          Streaming
                        </h3>
                      </div>
                    </div>

                    <div className="flex flex-col items-end gap-1">
                      <div className="inline-flex shrink-0 items-center gap-1 rounded-lg border-[1.5px] border-[#11131C] bg-[#FFFBEB] px-2 py-1 shadow-[1.5px_1.5px_0px_#11131C] dark:border-[#07090E] dark:bg-[#2B2410]">
                        <VcoinLogoIcon className="h-4 w-4" />
                        <span className="font-mono text-[11px] font-extrabold text-[#11131C] dark:text-[#FDE047]">
                          +{streamRewardAmount}
                        </span>
                      </div>
                      {resolvedVoskPlusTier && (
                        <span className="font-mono text-[9px] font-extrabold text-[#15803D] dark:text-[#48E58B]">
                          {VOSK_PLUS_QUEST_MULTIPLIER}x Vosk+
                        </span>
                      )}
                    </div>
                  </div>

                  <p className="text-xs font-medium leading-relaxed text-[#3B4260] dark:text-[#B8C1E6]">
                    Stream your screen inside any voice channel for{' '}
                    <span className="font-extrabold text-[#11131C] dark:text-[#F1F4FF]">
                      30 minutes
                    </span>{' '}
                    to earn {streamRewardAmount} Vcoin.
                  </p>

                  {isStreamingInVoice && !streamReady && (
                    <div className="mt-2.5 inline-flex items-center gap-1.5 rounded-full border border-[#11131C]/30 bg-[#F43F5E]/15 px-2.5 py-0.5 text-[11px] font-extrabold text-[#9F1239] dark:border-[#FB7185]/45 dark:bg-[#F43F5E]/15 dark:text-[#FB7185]">
                      <span className="h-2 w-2 animate-pulse rounded-full bg-[#F43F5E]" />
                      <span>
                        Streaming live
                        {activeVoiceChannelName
                          ? ` in ${activeVoiceChannelName}`
                          : ''}
                      </span>
                    </div>
                  )}
                  {streamReady && (
                    <div className="mt-2.5 inline-flex items-center gap-1.5 rounded-full border border-[#11131C]/30 bg-[#FDE047]/35 px-2.5 py-0.5 text-[11px] font-extrabold text-[#713F12] dark:border-[#FDE047]/45 dark:bg-[#FDE047]/15 dark:text-[#FDE047]">
                      <span>Paused until claimed — next round starts at 0</span>
                    </div>
                  )}

                  {/* Progress Bar */}
                  <div className="mt-4 space-y-1.5">
                    <div className="flex items-center justify-between font-mono text-[11px] font-extrabold text-[#2A304A] dark:text-[#CBD3F2]">
                      <span>
                        {streamMinutesDisplay} / 30 min (
                        {formatVoiceDuration(streamSeconds)} / 30:00)
                      </span>
                      <span className="tabular-nums">{streamProgressPct}%</span>
                    </div>
                    <div className="h-3.5 w-full overflow-hidden rounded-full border-2 border-[#11131C] bg-white dark:border-[#07090E] dark:bg-[#151928]">
                      <div
                        className={`h-full transition-all duration-500 ${
                          streamReady ? 'bg-[#48E58B]' : 'bg-[#F43F5E]'
                        }`}
                        style={{ width: `${streamProgressPct}%` }}
                      />
                    </div>
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-between gap-2 border-t border-[#11131C]/10 pt-3 dark:border-white/10">
                  <span className="font-mono text-[10px] font-bold text-[#4B5270] dark:text-[#8E98C2]">
                    Completed {streamClaimedCount} time
                    {streamClaimedCount === 1 ? '' : 's'}
                  </span>

                  {streamReady && onClaimStream ? (
                    <button
                      type="button"
                      onClick={onClaimStream}
                      className="ink-btn inline-flex items-center gap-1.5 rounded-xl bg-[#48E58B] px-4 py-2 text-xs font-extrabold text-[#11131C]"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      <span>Claim {streamRewardAmount} Vcoin</span>
                    </button>
                  ) : (
                    <span className="rounded-xl border border-[#11131C]/20 bg-white/70 px-3 py-1.5 font-mono text-[11px] font-bold text-[#4B5270] dark:border-white/10 dark:bg-[#171B2A] dark:text-[#8E98C2]">
                      {Math.max(1, 30 - streamMinutesDisplay)} min left
                    </span>
                  )}
                </div>
              </article>

              {/* Quest 3: Escalating Texting Quest (100 -> 250 -> 500 -> 750 -> 1000 -> 1250...) */}
              <article className="flex flex-col justify-between rounded-2xl border-2 border-[#11131C] bg-[#ECEEFF] p-5 shadow-[4px_4px_0px_#11131C] dark:border-[#323958] dark:bg-[#242A42] dark:shadow-[4px_4px_0px_#06070C]">
                <div>
                  <div className="mb-3 flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border-2 border-[#11131C] bg-[#0EA5E9] text-white shadow-[2px_2px_0px_#11131C] dark:border-[#07090E]">
                        <MessageSquareText className="h-5 w-5" />
                      </span>
                      <div>
                        <span className="font-mono text-[10px] font-extrabold tracking-wider text-[#0284C7] uppercase dark:text-[#38BDF8]">
                          Chat Quest · Tier {textTier + 1}
                        </span>
                        <h3 className="font-display text-base font-extrabold text-[#11131C] dark:text-[#F1F4FF]">
                          Chat Master
                        </h3>
                      </div>
                    </div>

                    <div className="flex flex-col items-end gap-1">
                      <div className="inline-flex shrink-0 items-center gap-1 rounded-lg border-[1.5px] border-[#11131C] bg-[#FFFBEB] px-2 py-1 shadow-[1.5px_1.5px_0px_#11131C] dark:border-[#07090E] dark:bg-[#2B2410]">
                        <VcoinLogoIcon className="h-4 w-4" />
                        <span className="font-mono text-[11px] font-extrabold text-[#11131C] dark:text-[#FDE047]">
                          +{textRewardAmount.toLocaleString()}
                        </span>
                      </div>
                      {resolvedVoskPlusTier && (
                        <span className="font-mono text-[9px] font-extrabold text-[#15803D] dark:text-[#48E58B]">
                          {VOSK_PLUS_QUEST_MULTIPLIER}x Vosk+
                        </span>
                      )}
                    </div>
                  </div>

                  <p className="text-xs font-medium leading-relaxed text-[#3B4260] dark:text-[#B8C1E6]">
                    Send{' '}
                    <span className="font-extrabold text-[#11131C] dark:text-[#F1F4FF]">
                      {textGoal.toLocaleString()} messages
                    </span>{' '}
                    in servers or DMs to earn{' '}
                    {textRewardAmount.toLocaleString()} Vcoin. Next tier:{' '}
                    <span className="font-extrabold text-[#0284C7] dark:text-[#38BDF8]">
                      {nextTextGoal.toLocaleString()} msgs → +
                      {getVcoinWithMultiplier(
                        nextTextBaseReward,
                        resolvedVoskPlusTier
                      ).toLocaleString()}{' '}
                      Vcoin
                    </span>
                    .
                  </p>

                  {textReady && (
                    <div className="mt-2.5 inline-flex items-center gap-1.5 rounded-full border border-[#11131C]/30 bg-[#FDE047]/35 px-2.5 py-0.5 text-[11px] font-extrabold text-[#713F12] dark:border-[#FDE047]/45 dark:bg-[#FDE047]/15 dark:text-[#FDE047]">
                      <span>Paused until claimed — Tier {textTier + 2} starts at 0</span>
                    </div>
                  )}

                  {/* Progress Bar */}
                  <div className="mt-4 space-y-1.5">
                    <div className="flex items-center justify-between font-mono text-[11px] font-extrabold text-[#2A304A] dark:text-[#CBD3F2]">
                      <span className="tabular-nums">
                        {textMessages.toLocaleString()} /{' '}
                        {textGoal.toLocaleString()} messages
                      </span>
                      <span className="tabular-nums">{textProgressPct}%</span>
                    </div>
                    <div className="h-3.5 w-full overflow-hidden rounded-full border-2 border-[#11131C] bg-white dark:border-[#07090E] dark:bg-[#151928]">
                      <div
                        className={`h-full transition-all duration-500 ${
                          textReady ? 'bg-[#48E58B]' : 'bg-[#0EA5E9]'
                        }`}
                        style={{ width: `${textProgressPct}%` }}
                      />
                    </div>
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-between gap-2 border-t border-[#11131C]/10 pt-3 dark:border-white/10">
                  <span className="font-mono text-[10px] font-bold text-[#4B5270] dark:text-[#8E98C2]">
                    Completed {textTier} tier{textTier === 1 ? '' : 's'}
                  </span>

                  {textReady && onClaimText ? (
                    <button
                      type="button"
                      onClick={onClaimText}
                      className="ink-btn inline-flex items-center gap-1.5 rounded-xl bg-[#48E58B] px-4 py-2 text-xs font-extrabold text-[#11131C]"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      <span>Claim {textRewardAmount.toLocaleString()} Vcoin</span>
                    </button>
                  ) : (
                    <span className="rounded-xl border border-[#11131C]/20 bg-white/70 px-3 py-1.5 font-mono text-[11px] font-bold text-[#4B5270] tabular-nums dark:border-white/10 dark:bg-[#171B2A] dark:text-[#8E98C2]">
                      {Math.max(1, textGoal - textMessages).toLocaleString()} left
                    </span>
                  )}
                </div>
              </article>

              {/* Vcoin Shop Live Card */}
              <article className="flex flex-col justify-between rounded-2xl border-2 border-[#11131C] bg-[#ECEEFF] p-5 shadow-[4px_4px_0px_#11131C] dark:border-[#323958] dark:bg-[#242A42] dark:shadow-[4px_4px_0px_#06070C]">
                <div>
                  <div className="mb-3 flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border-2 border-[#11131C] bg-[#FF9F68] text-[#11131C] shadow-[2px_2px_0px_#11131C] dark:border-[#07090E]">
                        <ShoppingBag className="h-5 w-5" />
                      </span>
                      <div>
                        <span className="font-mono text-[10px] font-extrabold tracking-wider text-[#9A3412] uppercase dark:text-[#FF9F68]">
                          Live Now
                        </span>
                        <h3 className="font-display text-base font-extrabold text-[#11131C] dark:text-[#F1F4FF]">
                          Vcoin Shop
                        </h3>
                      </div>
                    </div>
                    <span className="rounded-full border border-[#11131C] bg-[#48E58B] px-2 py-0.5 font-mono text-[10px] font-extrabold text-[#11131C] dark:border-[#07090E]">
                      OPEN
                    </span>
                  </div>

                  <p className="text-xs font-medium leading-relaxed text-[#3B4260] dark:text-[#B8C1E6]">
                    Spend your Vcoin balance on Discord-style animated avatar
                    decorations and preview every frame live on your profile.
                  </p>
                </div>

                <div className="mt-4 flex items-center justify-between gap-2 border-t border-[#11131C]/10 pt-3 dark:border-white/10">
                  <span className="inline-flex items-center gap-1.5 font-display text-xs font-extrabold text-[#11131C] tabular-nums dark:text-[#FDE047]">
                    <VcoinLogoIcon className="h-4 w-4" />
                    {questState.vcoinBalance.toLocaleString()} Vcoin
                  </span>
                  {onOpenShop && (
                    <button
                      type="button"
                      onClick={onOpenShop}
                      className="ink-btn inline-flex items-center gap-1.5 rounded-xl bg-[#4B55F6] px-4 py-2 text-xs font-extrabold text-white"
                    >
                      <ShoppingBag className="h-3.5 w-3.5" />
                      <span>Open Shop</span>
                    </button>
                  )}
                </div>
              </article>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
