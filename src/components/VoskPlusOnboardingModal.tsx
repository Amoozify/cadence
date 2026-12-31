import React, { useState } from 'react';
import {
  ArrowRight,
  Check,
  Crown,
  Palette,
  Sparkles,
  Tv,
  Users,
  Volume2,
  X,
  Zap,
  Smile,
} from 'lucide-react';
import { VOSKPLUS_ASSETS, VOSK_PLUS_PLANS } from '../utils/voskPlus';
import { PurchaseInvoice, VoskPlusTier } from '../types/voice';

interface VoskPlusOnboardingModalProps {
  invoice: PurchaseInvoice;
  tier: VoskPlusTier;
  mode: 'self' | 'gift';
  recipientName?: string;
  onClose: () => void;
  onOpenThemes?: () => void;
  onOpenShop?: () => void;
}

const ONBOARDING_HIGHLIGHTS = [
  {
    icon: Palette,
    title: 'World Themes',
    desc: 'Transform the entire app with custom color palettes and atmospheric sidebars.',
    bg: 'from-[#4B55F6] to-[#6D28D9]',
    badge: '12 Themes',
  },
  {
    icon: Smile,
    title: '100,000+ Super Emojis',
    desc: 'Use animated custom emojis and sticker reactions anywhere in chats and DMs.',
    bg: 'from-[#EC4899] to-[#8B5CF6]',
    badge: 'Unlimited',
  },
  {
    icon: Tv,
    title: '4K 60FPS HD Streams',
    desc: 'Stream games, movies, and screens in crystal clear ultra HD with 1 GB file uploads.',
    bg: 'from-[#06B6D4] to-[#3B82F6]',
    badge: '1 GB Vault',
  },
  {
    icon: Zap,
    title: '2x Vcoin Multiplier',
    desc: 'Automatically double your Vcoin rewards on daily check-ins, quests, and voice hangouts.',
    bg: 'from-[#F59E0B] to-[#EF4444]',
    badge: '2x Boost',
  },
  {
    icon: Volume2,
    title: 'Voice Soundpad',
    desc: 'Blast airhorns, boings, lasers, and alien sound effects live in any voice room.',
    bg: 'from-[#10B981] to-[#047857]',
    badge: 'Live SFX',
  },
  {
    icon: Crown,
    title: 'Main Channel Admin Role',
    desc: 'Stand out with an elevated VIP admin rank and badge across the main Voskchat hub.',
    bg: 'from-[#8B5CF6] to-[#6366F1]',
    badge: 'VIP Rank',
  },
];

export const VoskPlusOnboardingModal: React.FC<VoskPlusOnboardingModalProps> = ({
  invoice,
  tier,
  mode,
  recipientName,
  onClose,
  onOpenThemes,
}) => {
  const [activeTab, setActiveTab] = useState<number>(0);
  const plan = VOSK_PLUS_PLANS[tier];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Vosk+ Onboarding Celebration"
      onClick={onClose}
      className="fixed inset-0 z-[70] flex items-center justify-center bg-black/80 p-4 backdrop-blur-md"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative flex w-full max-w-2xl flex-col overflow-hidden rounded-3xl border-2 border-[#11131C] bg-[#1E1638] text-white shadow-[10px_10px_0px_#11131C] dark:border-[#353D5E] dark:bg-[#1A1E30] dark:shadow-[10px_10px_0px_#06070C]"
      >
        {/* Background Cosmic Art Overlay */}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-cover bg-center opacity-30 pointer-events-none"
          style={{ backgroundImage: `url(${VOSKPLUS_ASSETS.heroBanner})` }}
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-[#130E29] via-[#1E1638]/90 to-transparent pointer-events-none"
        />

        {/* Close Button */}
        <button
          type="button"
          onClick={onClose}
          aria-label="Close onboarding"
          className="absolute right-4 top-4 z-20 flex h-9 w-9 items-center justify-center rounded-xl border-2 border-white/25 bg-white/10 text-white backdrop-blur-md hover:bg-white/20 transition-colors"
        >
          <X className="h-4 w-4" />
        </button>

        {/* Top Header Banner with Mascot */}
        <div className="relative z-10 flex flex-col items-center px-6 pt-8 pb-6 text-center">
          <div className="absolute left-6 top-6 hidden sm:flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3 py-1 font-mono text-[10px] font-extrabold tracking-wider text-[#FDE047] backdrop-blur-md">
            <Sparkles className="h-3.5 w-3.5" />
            <span>UNLOCKED VIP POWER</span>
          </div>

          {/* Mascot Jetpack Illustration */}
          <div className="relative mb-3 flex h-32 w-32 items-center justify-center">
            <div className="absolute inset-0 rounded-full bg-gradient-to-tr from-[#4B55F6] to-[#D946EF] blur-xl opacity-60 animate-pulse" />
            <img
              src={VOSKPLUS_ASSETS.mascotJetpack}
              alt="Vosk+ Mascot celebration"
              referrerPolicy="no-referrer"
              className="relative h-32 w-auto object-contain drop-shadow-[0_10px_20px_rgba(0,0,0,0.6)] animate-bounce"
              style={{ animationDuration: '3s' }}
            />
          </div>

          <h2 className="font-display text-3xl font-extrabold tracking-tight sm:text-4xl text-balance">
            {mode === 'gift'
              ? `You gifted ${plan.name} to @${recipientName ?? 'Friend'}!`
              : `Welcome to ${plan.name}!`}
          </h2>

          <p className="mt-2 max-w-md text-xs font-medium text-[#DDE2FF] sm:text-sm">
            {mode === 'gift'
              ? 'Your gift has been delivered with celebratory fireworks. They can open it right now!'
              : 'Your transaction was successful. You now have unrestricted access to all studio perks and world themes!'}
          </p>

          <div className="mt-4 flex items-center gap-2 rounded-2xl border border-white/25 bg-white/10 px-4 py-2 backdrop-blur-md font-mono text-xs">
            <span className="text-[#CBD3F2]">Invoice ID:</span>
            <span className="font-bold text-[#FDE047]">{invoice.invoiceId}</span>
          </div>
        </div>

        {/* Feature Carousel / Grid Showcase */}
        <div className="relative z-10 px-6 pb-6">
          <div className="mb-3 flex items-center justify-between">
            <span className="font-mono text-[10px] font-extrabold tracking-wider text-[#A5AEFF] uppercase">
              What you can do right now ({activeTab + 1} of {ONBOARDING_HIGHLIGHTS.length})
            </span>
            <div className="flex items-center gap-1">
              {ONBOARDING_HIGHLIGHTS.map((_, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => setActiveTab(i)}
                  className={`h-2 rounded-full transition-all ${
                    activeTab === i ? 'w-6 bg-[#FDE047]' : 'w-2 bg-white/30 hover:bg-white/60'
                  }`}
                  aria-label={`Go to perk ${i + 1}`}
                />
              ))}
            </div>
          </div>

          {/* Active Highlight Card */}
          {(() => {
            const item = ONBOARDING_HIGHLIGHTS[activeTab];
            const IconComponent = item.icon;
            return (
              <div className="relative overflow-hidden rounded-2xl border-2 border-white/20 bg-[#15192C]/90 p-5 backdrop-blur-md transition-all">
                <div className="flex items-start gap-4">
                  <div
                    className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br ${item.bg} text-white shadow-lg`}
                  >
                    <IconComponent className="h-6 w-6" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="font-display text-lg font-extrabold text-white">
                        {item.title}
                      </h3>
                      <span className="rounded-full bg-white/10 px-2.5 py-0.5 font-mono text-[10px] font-extrabold text-[#FDE047] border border-white/15">
                        {item.badge}
                      </span>
                    </div>
                    <p className="mt-1 text-xs font-medium text-[#CBD3F2] sm:text-sm leading-relaxed">
                      {item.desc}
                    </p>
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-white/10 pt-3">
                  <button
                    type="button"
                    onClick={() => setActiveTab((prev) => (prev > 0 ? prev - 1 : ONBOARDING_HIGHLIGHTS.length - 1))}
                    className="text-xs font-bold text-[#A5AEFF] hover:text-white"
                  >
                    ← Previous perk
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab((prev) => (prev < ONBOARDING_HIGHLIGHTS.length - 1 ? prev + 1 : 0))}
                    className="text-xs font-bold text-[#FDE047] hover:underline"
                  >
                    Next perk →
                  </button>
                </div>
              </div>
            );
          })()}
        </div>

        {/* Action Footer */}
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-3 border-t border-white/15 bg-[#120D24] px-6 py-4">
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#10B981] text-[#11131C]">
              <Check className="h-4 w-4 stroke-[3]" />
            </span>
            <span className="font-mono text-xs font-bold text-[#DDE2FF]">
              Active &amp; Ready
            </span>
          </div>

          <div className="flex items-center gap-2">
            {onOpenThemes && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenThemes();
                }}
                className="ink-btn inline-flex items-center gap-1.5 rounded-xl bg-white/15 px-4 py-2.5 text-xs font-extrabold text-white hover:bg-white/25 border border-white/20"
              >
                <Palette className="h-3.5 w-3.5 text-[#FDE047]" />
                <span>Customize World Themes</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="ink-btn inline-flex items-center gap-1.5 rounded-xl bg-[#48E58B] px-5 py-2.5 text-xs font-extrabold text-[#11131C] hover:bg-[#34D399] shadow-lg"
            >
              <span>Get Started</span>
              <ArrowRight className="h-3.5 w-3.5 stroke-[2.5]" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
