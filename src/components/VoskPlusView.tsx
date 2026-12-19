import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  Clock,
  Copy,
  Crown,
  Flame,
  Gamepad2,
  Gift,
  Loader2,
  Lock,
  Menu,
  Minus,
  Palette,
  Receipt,
  Search,
  ShieldCheck,
  Smile,
  Sparkles,
  Tv,
  Upload,
  Volume2,
  X,
  Zap,
} from 'lucide-react';
import {
  MemberPresence,
  PurchaseInvoice,
  UserQuestState,
  VoskPlusBilling,
  VoskPlusTier,
} from '../types/voice';
import { ThemeMode } from '../utils/theme';
import {
  AppWorldThemeId,
  VOSKPLUS_ASSETS,
  VOSK_PLUS_PLANS,
  VOSK_PLUS_QUEST_MULTIPLIER,
  VOSK_PLUS_THEMES,
  VoskPlusThemePreset,
  getActiveVoskPlusTier,
  getSavedAppWorldTheme,
  getVoskPlusPrice,
  getVoskPlusUpgradePrice,
  isValidAppWorldThemeId,
} from '../utils/voskPlus';
import { DecoratedAvatar } from './AvatarDecorationFrame';
import { SuperEmojiItem } from './EmojiGifPicker';
import { HubRoleBadge, VoskPlusBadge, VoskPlusIcon } from './OwnerBadge';
import { VcoinLogoIcon } from './QuestsView';
import { VcoinBalanceButton } from './VcoinBalancePopover';

interface VoskPlusViewProps {
  selfMember: MemberPresence;
  questState: UserQuestState;
  giftRecipients?: MemberPresence[];
  themeMode: ThemeMode;
  onSubscribeVoskPlus: (
    tier: VoskPlusTier,
    billing: VoskPlusBilling
  ) => Promise<PurchaseInvoice | null | void> | PurchaseInvoice | null | void;
  onGiftVoskPlus: (
    tier: VoskPlusTier,
    billing: VoskPlusBilling,
    recipient: MemberPresence,
    note?: string
  ) => Promise<PurchaseInvoice | null | void> | PurchaseInvoice | null | void;
  onApplyThemePreset: (preset: VoskPlusThemePreset) => void;
  onOpenShop: () => void;
  onOpenProfile?: () => void;
  onOpenQuests: () => void;
  onOpenPurchaseInvoices?: () => void;
  onOpenMobileSidebar: () => void;
  isRightPanelOpen?: boolean;
  onToggleRightPanel?: () => void;
}

type SectionId = 'overview' | 'themes' | 'perks' | 'plans' | 'compare';

const STYLE_PROFILE_CARDS = [
  {
    id: 'nebula',
    label: 'Nebula Pop',
    subtitle: 'Studio gradient',
    cardClass:
      'bg-gradient-to-b from-[#4B55F6] via-[#6D28D9] to-[#D946EF] text-white',
    bannerClass: 'bg-gradient-to-r from-[#1E1B4B] via-[#4B55F6] to-[#38BDF8]',
    noteBg: 'bg-black/25 text-white',
  },
  {
    id: 'mint',
    label: 'Mint Arcade',
    subtitle: 'Fresh emerald',
    cardClass:
      'bg-gradient-to-b from-[#065F46] via-[#10B981] to-[#6EE7B7] text-[#052E16]',
    bannerClass: 'bg-gradient-to-r from-[#064E3B] to-[#34D399]',
    noteBg: 'bg-white/40 text-[#052E16]',
  },
  {
    id: 'sunset',
    label: 'Sunset Peach',
    subtitle: 'Warm dusk',
    cardClass:
      'bg-gradient-to-b from-[#4338CA] via-[#9333EA] to-[#FB923C] text-white',
    bannerClass: 'bg-gradient-to-r from-[#1E1B4B] via-[#7E22CE] to-[#FDBA74]',
    noteBg: 'bg-black/25 text-white',
  },
];

const BASIC_PLAN_PERKS = [
  { icon: Upload, label: '50 MB media & file uploads' },
  { icon: Smile, label: '100,000+ Super Emojis anywhere' },
  { icon: Flame, label: `${VOSK_PLUS_QUEST_MULTIPLIER}x Vcoin on Daily & Voice quests` },
  { icon: ShieldCheck, label: 'Special Vosk+ Core badge on your profile' },
];

const PLUS_PLAN_PERKS = [
  { icon: Upload, label: '1 GB large file vault uploads' },
  { icon: Palette, label: `${VOSK_PLUS_THEMES.length} full-app World Themes` },
  { icon: Smile, label: '100,000+ Super Emojis & animated reactions' },
  { icon: Tv, label: '4K 60FPS HD soundstage & screen streaming' },
  { icon: Zap, label: '2 included Server Boosts' },
  { icon: Sparkles, label: `${VOSK_PLUS_QUEST_MULTIPLIER}x Quest Vcoin & cosmic Studio badge` },
];

const COMPARE_ROWS: Array<{
  feature: string;
  basic: boolean | string;
  plus: boolean | string;
}> = [
  { feature: '100,000+ Super Emoji Vault (chat & reactions)', basic: true, plus: true },
  { feature: 'Quest Vcoin reward multiplier', basic: `${VOSK_PLUS_QUEST_MULTIPLIER}x`, plus: `${VOSK_PLUS_QUEST_MULTIPLIER}x` },
  { feature: `Exclusive World Themes (${VOSK_PLUS_THEMES.length} palettes)`, basic: false, plus: true },
  { feature: 'Voice Soundpad (funny & weird SFX)', basic: false, plus: true },
  { feature: 'Main Channel Admin Role', basic: false, plus: 'Admin' },
  { feature: 'Online Games with friends', basic: 'Soon', plus: 'Soon' },
  { feature: 'Max file & media upload size', basic: '50 MB', plus: '1 GB' },
  { feature: 'HD video & screen streaming', basic: false, plus: 'Up to 4K 60FPS' },
  { feature: 'Profile badge & card flair', basic: 'Core', plus: 'Studio' },
  { feature: 'Included Server Boosts', basic: false, plus: '2 Boosts' },
];

const FALLBACK_EMOJIS = ['🔥', '💜', '⚡', '👑', '🚀', '🥳', '💎', '🎮'];

const SOUNDPAD_DEMOS: Array<{
  id: 'airhorn' | 'boing' | 'laser' | 'alien';
  label: string;
  emoji: string;
  chipClass: string;
}> = [
  { id: 'airhorn', label: 'Airhorn', emoji: '📣', chipClass: 'hover:border-[#F43F5E]' },
  { id: 'boing', label: 'Boing', emoji: '🌀', chipClass: 'hover:border-[#48E58B]' },
  { id: 'laser', label: 'Laser', emoji: '🔫', chipClass: 'hover:border-[#22D3EE]' },
  { id: 'alien', label: 'Alien', emoji: '👽', chipClass: 'hover:border-[#C084FC]' },
];

function playSoundpadPreview(kind: 'airhorn' | 'boing' | 'laser' | 'alien') {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);

    if (kind === 'airhorn') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(440, now);
      osc.frequency.setValueAtTime(554, now + 0.08);
      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
      osc.start(now);
      osc.stop(now + 0.3);
    } else if (kind === 'boing') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(160, now);
      osc.frequency.exponentialRampToValueAtTime(520, now + 0.14);
      osc.frequency.exponentialRampToValueAtTime(220, now + 0.3);
      gain.gain.setValueAtTime(0.11, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
      osc.start(now);
      osc.stop(now + 0.34);
    } else if (kind === 'laser') {
      osc.type = 'square';
      osc.frequency.setValueAtTime(980, now);
      osc.frequency.exponentialRampToValueAtTime(180, now + 0.22);
      gain.gain.setValueAtTime(0.05, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      osc.start(now);
      osc.stop(now + 0.25);
    } else {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(320, now);
      osc.frequency.linearRampToValueAtTime(760, now + 0.09);
      osc.frequency.linearRampToValueAtTime(280, now + 0.18);
      osc.frequency.linearRampToValueAtTime(640, now + 0.28);
      gain.gain.setValueAtTime(0.09, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
      osc.start(now);
      osc.stop(now + 0.36);
    }
    window.setTimeout(() => void ctx.close().catch(() => undefined), 500);
  } catch {
    // Ignore audio context errors
  }
}

export const VoskPlusView: React.FC<VoskPlusViewProps> = ({
  selfMember,
  questState,
  giftRecipients = [],
  onSubscribeVoskPlus,
  onGiftVoskPlus,
  onApplyThemePreset,
  onOpenShop,
  onOpenProfile,
  onOpenQuests,
  onOpenPurchaseInvoices,
  onOpenMobileSidebar,
}) => {
  const [activeNav, setActiveNav] = useState<SectionId>('overview');
  const [basicBilling, setBasicBilling] = useState<VoskPlusBilling>('yearly');
  const [plusBilling, setPlusBilling] = useState<VoskPlusBilling>('yearly');
  const [selectedStyleId, setSelectedStyleId] = useState<string>(
    STYLE_PROFILE_CARDS[0].id
  );
  const [selectedThemeId, setSelectedThemeId] = useState<AppWorldThemeId>(() => {
    const saved = questState.voskPlus?.themeAccent;
    return isValidAppWorldThemeId(saved) ? saved : getSavedAppWorldTheme();
  });
  const [themeFeedback, setThemeFeedback] = useState<string | null>(null);
  const [previewSuperEmojis, setPreviewSuperEmojis] = useState<SuperEmojiItem[]>([]);

  // Checkout Modal State
  const [checkoutState, setCheckoutState] = useState<{
    mode: 'self' | 'gift';
    tier: VoskPlusTier;
    billing: VoskPlusBilling;
  } | null>(null);
  const [giftSearch, setGiftSearch] = useState('');
  const [selectedRecipientUid, setSelectedRecipientUid] = useState<string>('');
  const [giftNote, setGiftNote] = useState('Enjoy Vosk+ on me!');
  const [submittingCheckout, setSubmittingCheckout] = useState(false);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [successReceipt, setSuccessReceipt] = useState<{
    invoice: PurchaseInvoice;
    tier: VoskPlusTier;
    billing: VoskPlusBilling;
    mode: 'self' | 'gift';
    recipientName?: string;
  } | null>(null);
  const [copiedInvoice, setCopiedInvoice] = useState(false);

  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const sectionRefs = useRef<Record<SectionId, HTMLElement | null>>({
    overview: null,
    themes: null,
    perks: null,
    plans: null,
    compare: null,
  });

  const activeTier = getActiveVoskPlusTier(questState.voskPlus);
  const activeSub = activeTier ? questState.voskPlus : null;
  const activePlan = activeTier ? VOSK_PLUS_PLANS[activeTier] : null;

  const daysRemaining = useMemo(() => {
    if (!activeSub) return 0;
    return Math.max(
      1,
      Math.ceil((activeSub.expiresAtMs - Date.now()) / (24 * 60 * 60 * 1000))
    );
  }, [activeSub]);

  const renewDateLabel = useMemo(() => {
    if (!activeSub) return null;
    try {
      return new Intl.DateTimeFormat('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      }).format(new Date(activeSub.expiresAtMs));
    } catch {
      return null;
    }
  }, [activeSub]);

  useEffect(() => {
    const saved = questState.voskPlus?.themeAccent;
    if (isValidAppWorldThemeId(saved)) {
      setSelectedThemeId(saved);
    }
  }, [questState.voskPlus?.themeAccent]);

  useEffect(() => {
    let cancelled = false;
    fetch('/api/custom-emojis?limit=8&sort=animated')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { items?: SuperEmojiItem[] } | null) => {
        if (!cancelled && data && Array.isArray(data.items)) {
          setPreviewSuperEmojis(data.items);
        }
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  const filteredRecipients = useMemo(() => {
    const q = giftSearch.trim().toLowerCase();
    return giftRecipients
      .filter((m) => !m.isBot && m.uid !== selfMember.uid)
      .filter((m) =>
        !q
          ? true
          : m.displayName.toLowerCase().includes(q) ||
            m.username.toLowerCase().includes(q)
      );
  }, [giftRecipients, selfMember.uid, giftSearch]);

  const selectedRecipient = useMemo(
    () =>
      filteredRecipients.find((m) => m.uid === selectedRecipientUid) ??
      giftRecipients.find((m) => m.uid === selectedRecipientUid) ??
      null,
    [filteredRecipients, giftRecipients, selectedRecipientUid]
  );

  const selectedTheme =
    VOSK_PLUS_THEMES.find((t) => t.id === selectedThemeId) ??
    VOSK_PLUS_THEMES[0];

  const scrollToSection = (sectionId: SectionId) => {
    setActiveNav(sectionId);
    const target = sectionRefs.current[sectionId];
    if (target && scrollContainerRef.current) {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const openSelfCheckout = (tier: VoskPlusTier, nextBilling: VoskPlusBilling) => {
    const quote = getVoskPlusUpgradePrice(questState.voskPlus, tier, nextBilling);
    if (quote.isAlreadyCovered) {
      scrollToSection('plans');
      return;
    }
    setCheckoutError(null);
    setCheckoutState({ mode: 'self', tier, billing: nextBilling });
  };

  const openGiftCheckout = (
    tier: VoskPlusTier = 'plus',
    nextBilling: VoskPlusBilling = 'monthly'
  ) => {
    setCheckoutError(null);
    const firstNonBot = giftRecipients.find(
      (m) => !m.isBot && m.uid !== selfMember.uid
    );
    setSelectedRecipientUid((cur) => cur || firstNonBot?.uid || '');
    setCheckoutState({ mode: 'gift', tier, billing: nextBilling });
  };

  const handleConfirmCheckout = async () => {
    if (!checkoutState || submittingCheckout) return;
    setCheckoutError(null);

    const quote =
      checkoutState.mode === 'self'
        ? getVoskPlusUpgradePrice(
            questState.voskPlus,
            checkoutState.tier,
            checkoutState.billing
          )
        : {
            price: getVoskPlusPrice(checkoutState.tier, checkoutState.billing),
            isUpgrade: false,
            isAlreadyCovered: false,
          };

    if (checkoutState.mode === 'self' && quote.isAlreadyCovered) {
      setCheckoutError('You already have this Vosk+ plan active.');
      return;
    }

    if (questState.vcoinBalance < quote.price) {
      const shortfall = quote.price - questState.vcoinBalance;
      setCheckoutError(
        `You need ${shortfall.toLocaleString()} more Vcoin. Complete Daily or Voice quests to top up.`
      );
      return;
    }

    if (checkoutState.mode === 'gift' && !selectedRecipient) {
      setCheckoutError('Please select a friend or member to gift Vosk+ to.');
      return;
    }

    setSubmittingCheckout(true);
    try {
      let maybeInvoice: PurchaseInvoice | null | void = null;
      if (checkoutState.mode === 'self') {
        maybeInvoice = await onSubscribeVoskPlus(
          checkoutState.tier,
          checkoutState.billing
        );
      } else if (selectedRecipient) {
        maybeInvoice = await onGiftVoskPlus(
          checkoutState.tier,
          checkoutState.billing,
          selectedRecipient,
          giftNote.trim() || undefined
        );
      }

      const plan = VOSK_PLUS_PLANS[checkoutState.tier];
      const invoice: PurchaseInvoice = maybeInvoice ?? {
        invoiceId: `INV-VP-${Date.now().toString(36).toUpperCase().slice(-4)}-${Math.random()
          .toString(36)
          .slice(2, 6)
          .toUpperCase()}`,
        itemId: `voskplus_${checkoutState.tier}_${checkoutState.billing}`,
        itemName:
          checkoutState.mode === 'gift' && selectedRecipient
            ? `Gift: ${plan.name} (${checkoutState.billing === 'yearly' ? '1 Year' : '1 Month'}) to ${selectedRecipient.displayName}`
            : `${plan.name} (${checkoutState.billing === 'yearly' ? 'Yearly' : 'Monthly'})`,
        itemCategory: 'Vosk+ Membership',
        price: quote.price,
        currency: 'Vcoin',
        purchasedAtMs: Date.now(),
        accentColor: plan.accentColor,
      };

      setSuccessReceipt({
        invoice,
        tier: checkoutState.tier,
        billing: checkoutState.billing,
        mode: checkoutState.mode,
        recipientName: selectedRecipient?.displayName,
      });
      setCheckoutState(null);
    } catch (err) {
      setCheckoutError(
        err instanceof Error
          ? err.message
          : 'Unable to complete Vosk+ transaction.'
      );
    } finally {
      setSubmittingCheckout(false);
    }
  };

  const handleCopyInvoice = async (invoiceId: string) => {
    try {
      await navigator.clipboard.writeText(invoiceId);
      setCopiedInvoice(true);
      window.setTimeout(() => setCopiedInvoice(false), 1800);
    } catch {
      setCopiedInvoice(false);
    }
  };

  const handleSelectWorldTheme = (theme: VoskPlusThemePreset) => {
    if (theme.requiresVoskPlus && !activeTier) {
      setThemeFeedback(
        `${theme.name} requires an active Vosk+ plan. Choose a plan below to unlock it.`
      );
      scrollToSection('plans');
      return;
    }
    setSelectedThemeId(theme.id);
    onApplyThemePreset(theme);
    setThemeFeedback(
      theme.id === 'default'
        ? 'Restored Voskchat Classic theme.'
        : `Activated ${theme.name} across Voskchat.`
    );
  };

  const basicMonthlyQuote = getVoskPlusUpgradePrice(questState.voskPlus, 'basic', 'monthly');
  const basicYearlyQuote = getVoskPlusUpgradePrice(questState.voskPlus, 'basic', 'yearly');
  const basicSelectedQuote =
    basicBilling === 'yearly' ? basicYearlyQuote : basicMonthlyQuote;

  const plusMonthlyQuote = getVoskPlusUpgradePrice(questState.voskPlus, 'plus', 'monthly');
  const plusYearlyQuote = getVoskPlusUpgradePrice(questState.voskPlus, 'plus', 'yearly');
  const plusSelectedQuote =
    plusBilling === 'yearly' ? plusYearlyQuote : plusMonthlyQuote;

  const navItems: Array<{ id: SectionId; label: string }> = [
    { id: 'overview', label: 'Overview' },
    { id: 'themes', label: 'Themes' },
    { id: 'perks', label: 'Perks' },
    { id: 'plans', label: 'Plans' },
    { id: 'compare', label: 'Compare' },
  ];

  return (
    <div className="flex h-full min-w-0 flex-1 flex-col bg-[#E2E6FF] text-[#11131C] dark:bg-[#1D2235] dark:text-[#F1F4FF]">
      {/* App-Matched 3-Zone Header */}
      <header className="flex h-16 shrink-0 items-center justify-between gap-4 border-b-2 border-[#11131C] bg-[#D8DCFF] px-3 dark:border-[#323958] dark:bg-[#1A1F30] sm:px-5">
        <div className="flex min-w-0 items-center gap-2.5">
          <button
            type="button"
            onClick={onOpenMobileSidebar}
            aria-label="Open navigation"
            className="ink-btn flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#ECEEFF] text-[#11131C] dark:bg-[#242A42] dark:text-[#F1F4FF] md:hidden"
          >
            <Menu className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={() => scrollToSection('overview')}
            className="flex shrink-0 items-center whitespace-nowrap focus:outline-none"
          >
            <span className="font-display text-lg font-extrabold tracking-tight text-[#11131C] dark:text-white">
              Vosk+
            </span>
          </button>
        </div>

        <nav
          aria-label="Vosk+ sections"
          className="hidden items-center gap-6 md:flex"
        >
          {navItems.map((item) => {
            const active = activeNav === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => scrollToSection(item.id)}
                className={`whitespace-nowrap shrink-0 border-b-2 py-1 text-sm font-bold transition-colors ${
                  active
                    ? 'border-[#4B55F6] text-[#11131C] dark:border-[#818CF8] dark:text-white'
                    : 'border-transparent text-[#3B4260] hover:text-[#11131C] dark:text-[#9CA5CE] dark:hover:text-white'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="flex shrink-0 items-center gap-2">
          <VcoinBalanceButton
            questState={questState}
            activeVoskPlusTier={activeTier}
            onOpenQuests={onOpenQuests}
            onOpenShop={onOpenShop}
            variant="pill"
          />
          <button
            type="button"
            onClick={() => openGiftCheckout('plus', 'monthly')}
            className="ink-btn inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#4B55F6] px-3 py-1.5 text-xs font-extrabold text-white hover:bg-[#3B44D9]"
          >
            <Gift className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Gift Vosk+</span>
            <span className="sm:hidden">Gift</span>
          </button>
        </div>
      </header>

      {/* Scrollable Page Canvas */}
      <div
        ref={scrollContainerRef}
        className="relative flex-1 overflow-y-auto scroll-smooth"
      >
        <div className="mx-auto max-w-5xl space-y-6 px-4 py-6 pb-28 sm:px-6 sm:py-8">
          {/* 1. HERO CARD — Cosmic artwork + clean Discord-style copy + mascot */}
          <section
            ref={(el) => {
              sectionRefs.current.overview = el;
            }}
            aria-label="Vosk+ Overview"
            className="ink-card relative overflow-hidden rounded-3xl bg-[#1E1638] text-white"
          >
            <img
              src={VOSKPLUS_ASSETS.heroBanner}
              alt=""
              aria-hidden="true"
              referrerPolicy="no-referrer"
              className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-80"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#130E29]/95 via-[#1C143D]/78 to-[#1C143D]/35"
            />

            <div className="relative z-10 grid grid-cols-1 items-center gap-6 p-6 sm:p-10 md:grid-cols-12">
              <div className="space-y-4 md:col-span-7">
                <p className="font-sans text-xs font-bold tracking-wide text-[#CBD3F2]">
                  {activeTier && activePlan
                    ? `${activePlan.name} active · ${daysRemaining.toLocaleString()} days left`
                    : `Plans from ${VOSK_PLUS_PLANS.basic.monthlyPrice.toLocaleString()} Vcoin / month`}
                </p>

                <h1 className="font-display text-3xl font-extrabold leading-[1.08] tracking-tight text-white text-balance sm:text-5xl">
                  Unleash more fun with Vosk+
                </h1>

                <p className="max-w-lg text-sm font-medium leading-relaxed text-[#DDE2FF] sm:text-base">
                  Custom world themes, 100,000+ Super Emojis, 1 GB uploads, 4K streaming, and {VOSK_PLUS_QUEST_MULTIPLIER}x quest Vcoin in one membership.
                </p>

                <div className="flex flex-wrap items-center gap-3 pt-2">
                  {activeTier === 'plus' ? (
                    <button
                      type="button"
                      onClick={() => scrollToSection('themes')}
                      className="ink-btn inline-flex items-center gap-2 whitespace-nowrap rounded-xl bg-white px-5 py-2.5 text-sm font-extrabold text-[#11131C] hover:bg-[#ECEEFF]"
                    >
                      <Palette className="h-4 w-4 text-[#4B55F6]" />
                      <span>Customize Theme</span>
                    </button>
                  ) : activeTier === 'basic' ? (
                    <button
                      type="button"
                      onClick={() => openSelfCheckout('plus', plusBilling)}
                      className="ink-btn inline-flex items-center gap-2 whitespace-nowrap rounded-xl bg-white px-5 py-2.5 text-sm font-extrabold text-[#11131C] hover:bg-[#ECEEFF]"
                    >
                      <VoskPlusIcon className="h-4 w-4 text-[#4B55F6]" />
                      <span>Upgrade to Vosk+</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => scrollToSection('plans')}
                      className="ink-btn inline-flex items-center gap-2 whitespace-nowrap rounded-xl bg-white px-5 py-2.5 text-sm font-extrabold text-[#11131C] hover:bg-[#ECEEFF]"
                    >
                      <VoskPlusIcon className="h-4 w-4 text-[#4B55F6]" />
                      <span>Subscribe</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => openGiftCheckout('plus', 'monthly')}
                    className="ink-btn inline-flex items-center gap-2 whitespace-nowrap rounded-xl bg-[#2B2F52] px-5 py-2.5 text-sm font-extrabold text-white hover:bg-[#363B66]"
                  >
                    <Gift className="h-4 w-4" />
                    <span>Gift Vosk+</span>
                  </button>

                  {activeSub && onOpenPurchaseInvoices && (
                    <button
                      type="button"
                      onClick={onOpenPurchaseInvoices}
                      className="inline-flex items-center gap-1.5 whitespace-nowrap px-2 py-2 text-xs font-bold text-[#DDE2FF] underline-offset-4 hover:text-white hover:underline"
                    >
                      <Receipt className="h-3.5 w-3.5" />
                      <span>Invoices</span>
                    </button>
                  )}
                </div>

                {activeSub && renewDateLabel && (
                  <p className="font-mono text-xs text-[#B8C1E6] tabular-nums">
                    Renews {renewDateLabel} · {VOSK_PLUS_QUEST_MULTIPLIER}x Vcoin boost enabled
                  </p>
                )}
              </div>

              <div className="flex justify-center md:col-span-5 md:justify-end">
                <div className="h-48 w-48 overflow-hidden rounded-3xl border-2 border-[#11131C] bg-[#241A54] shadow-[5px_5px_0px_#11131C] sm:h-56 sm:w-56">
                  <img
                    src={VOSKPLUS_ASSETS.mascotJetpack}
                    alt="Vosk+ mascot wearing headphones with a rocket jetpack"
                    referrerPolicy="no-referrer"
                    className="vosk-jetpack-float h-full w-full scale-[1.08] object-cover"
                  />
                </div>
              </div>
            </div>
          </section>

          {/* 2. EARLY ACCESS SPLIT CARD (Discord Phoenix-style) */}
          <section
            aria-label="Early Access"
            className="ink-card grid grid-cols-1 items-stretch overflow-hidden rounded-3xl bg-white dark:bg-[#23273D] md:grid-cols-12"
          >
            <div className="flex flex-col justify-center space-y-3 p-6 sm:p-8 md:col-span-6">
              <p className="font-mono text-xs font-bold tracking-wide text-[#4B55F6] dark:text-[#A5AEFF]">
                Early access
              </p>
              <h2 className="font-display text-2xl font-extrabold leading-tight tracking-tight text-[#11131C] text-balance dark:text-white sm:text-3xl">
                Try new Voskchat features first
              </h2>
              <p className="text-sm font-medium leading-relaxed text-[#3B4260] dark:text-[#B8C1E6]">
                Get first access to upgraded voice codecs, fresh world themes, and seasonal profile drops before they roll out to everyone.
              </p>
              <div className="pt-2">
                {activeTier ? (
                  <button
                    type="button"
                    onClick={() => scrollToSection('themes')}
                    className="ink-btn inline-flex items-center gap-2 whitespace-nowrap rounded-xl bg-[#ECEEFF] px-4 py-2 text-xs font-extrabold text-[#11131C] hover:bg-[#DCE0FF] dark:bg-[#2F3554] dark:text-white dark:hover:bg-[#3B4268]"
                  >
                    <Check className="h-3.5 w-3.5 text-[#10B981]" />
                    <span>Explore perks</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => openSelfCheckout('plus', plusBilling)}
                    className="ink-btn inline-flex items-center gap-2 whitespace-nowrap rounded-xl bg-[#4B55F6] px-4 py-2 text-xs font-extrabold text-white hover:bg-[#3B44D9]"
                  >
                    <VoskPlusIcon className="h-3.5 w-3.5" />
                    <span>Subscribe</span>
                  </button>
                )}
              </div>
            </div>

            <div className="relative min-h-[220px] bg-[#160B09] md:col-span-6">
              <img
                src={VOSKPLUS_ASSETS.engineEarly}
                alt="Vosk+ early access app icon"
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
            </div>
          </section>

          {/* 3. SHOW OFF YOUR STYLE (Discord stacked profile cards) */}
          <section
            aria-label="Profile Customization"
            className="ink-card grid grid-cols-1 items-center gap-8 overflow-hidden rounded-3xl bg-white p-6 dark:bg-[#23273D] sm:p-8 md:grid-cols-12"
          >
            <div className="space-y-4 md:col-span-5">
              <h2 className="font-display text-2xl font-extrabold leading-tight tracking-tight text-[#11131C] text-balance dark:text-white sm:text-3xl">
                Show off your style
              </h2>
              <p className="text-sm font-medium leading-relaxed text-[#3B4260] dark:text-[#B8C1E6]">
                Pair animated avatar decorations, colorful profile themes, and your Vosk+ badge across every server and DM.
              </p>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={onOpenProfile ?? onOpenShop}
                  className="ink-btn inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl bg-[#ECEEFF] px-4 py-2 text-xs font-extrabold text-[#11131C] hover:bg-[#DCE0FF] dark:bg-[#2F3554] dark:text-white dark:hover:bg-[#3B4268]"
                >
                  <span>Customize in Profile</span>
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </button>
              </div>

              {/* Clean segmented selector for the fanned cards */}
              <div className="inline-flex items-center gap-1 rounded-xl bg-[#ECEEFF] p-1 dark:bg-[#191D30]">
                {STYLE_PROFILE_CARDS.map((card) => {
                  const selected = selectedStyleId === card.id;
                  return (
                    <button
                      key={card.id}
                      type="button"
                      onClick={() => setSelectedStyleId(card.id)}
                      className={`whitespace-nowrap rounded-lg px-2.5 py-1 text-xs font-bold transition-colors ${
                        selected
                          ? 'bg-white text-[#11131C] shadow-sm dark:bg-[#4B55F6] dark:text-white'
                          : 'text-[#4B5270] hover:text-[#11131C] dark:text-[#9CA5CE] dark:hover:text-white'
                      }`}
                    >
                      {card.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Interactive Fanned Card Deck + Front Live Preview */}
            <div className="flex flex-col items-center justify-center gap-5 sm:flex-row md:col-span-7">
              <div className="relative h-56 w-44 shrink-0">
                {STYLE_PROFILE_CARDS.map((card, idx) => {
                  const isSelected = card.id === selectedStyleId;
                  const offsetX = idx * 18 - 18;
                  const rotateDeg = idx * 7 - 7;
                  return (
                    <button
                      key={card.id}
                      type="button"
                      onClick={() => setSelectedStyleId(card.id)}
                      aria-label={`Preview ${card.label} profile style`}
                      style={{
                        transform: isSelected
                          ? `translateX(${offsetX}px) translateY(-8px) rotate(${rotateDeg}deg) scale(1.04)`
                          : `translateX(${offsetX}px) rotate(${rotateDeg}deg)`,
                        zIndex: isSelected ? 20 : 10 - idx,
                      }}
                      className={`absolute inset-x-3 top-3 h-48 overflow-hidden rounded-2xl border-2 border-[#11131C] text-left shadow-[4px_4px_0px_#11131C] transition-transform duration-200 focus:outline-none ${card.cardClass}`}
                    >
                      <div className={`h-12 ${card.bannerClass}`} />
                      <div className="space-y-1.5 p-3">
                        <div className="-mt-8 h-10 w-10 overflow-hidden rounded-full border-2 border-[#11131C] bg-white">
                          <img
                            src={selfMember.avatar}
                            alt=""
                            referrerPolicy="no-referrer"
                            className="h-full w-full object-cover"
                          />
                        </div>
                        <p className="truncate font-display text-xs font-extrabold">
                          {selfMember.displayName}
                        </p>
                        <p className="truncate text-[10px] font-semibold opacity-80">
                          {card.subtitle}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>

              {(() => {
                const chosen =
                  STYLE_PROFILE_CARDS.find((c) => c.id === selectedStyleId) ??
                  STYLE_PROFILE_CARDS[0];
                return (
                  <div
                    className={`w-full max-w-[230px] overflow-hidden rounded-2xl border-2 border-[#11131C] shadow-[4px_4px_0px_#11131C] ${chosen.cardClass}`}
                  >
                    <div className={`h-16 ${chosen.bannerClass}`} />
                    <div className="p-4">
                      <div className="-mt-11 mb-2">
                        <DecoratedAvatar
                          src={selfMember.avatar}
                          alt={selfMember.displayName}
                          decorationId={selfMember.avatarDecoration}
                          sizeClass="h-14 w-14"
                          imgClassName="border-[3px] border-[#11131C] bg-[#1E2336]"
                        />
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="truncate font-display text-sm font-extrabold">
                          {selfMember.displayName}
                        </span>
                        <VoskPlusBadge tier={activeTier ?? 'plus'} size="xs" />
                        <HubRoleBadge
                          role={selfMember.hubRole}
                          isOwner={selfMember.isOwner}
                          size="xs"
                        />
                      </div>
                      <p className="truncate font-mono text-[11px] font-semibold opacity-85">
                        @{selfMember.username}
                      </p>
                      <div
                        className={`mt-3 rounded-lg px-2.5 py-2 text-[11px] font-semibold ${chosen.noteBg}`}
                      >
                        {selfMember.customStatus || 'Hanging out in Voskchat'}
                      </div>
                    </div>
                  </div>
                );
              })()}
            </div>
          </section>

          {/* 4. MAKE THIS PLACE YOUR SPACE (Discord theme mockup split card) */}
          <section
            ref={(el) => {
              sectionRefs.current.themes = el;
            }}
            aria-label="App World Themes"
            className="ink-card grid grid-cols-1 items-center gap-8 overflow-hidden rounded-3xl bg-white p-6 dark:bg-[#23273D] sm:p-8 md:grid-cols-12"
          >
            {/* Left: Live Mini App Window Mockup */}
            <div className="md:col-span-6">
              <div
                className={`overflow-hidden rounded-2xl border-2 border-[#11131C] bg-gradient-to-br p-3 shadow-[4px_4px_0px_#11131C] ${selectedTheme.previewAtmosphereClass}`}
              >
                <div className="flex h-52 overflow-hidden rounded-xl border-2 border-[#11131C]/80">
                  <div
                    className={`flex w-28 shrink-0 flex-col justify-between p-2.5 ${selectedTheme.sidebarClass}`}
                  >
                    <div className="space-y-1.5">
                      <p className="truncate font-display text-xs font-extrabold">
                        gg buddies
                      </p>
                      <div
                        className={`rounded-md px-2 py-1 text-[10px] font-extrabold ${selectedTheme.accentClass}`}
                      >
                        # main
                      </div>
                      <div className="px-2 py-0.5 text-[10px] font-semibold opacity-75">
                        # gaming
                      </div>
                      <div className="px-2 py-0.5 text-[10px] font-semibold opacity-75">
                        # music
                      </div>
                      <div className="pt-1 px-2 text-[10px] font-semibold opacity-75">
                        lounge
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 pt-2">
                      <DecoratedAvatar
                        src={selfMember.avatar}
                        alt={selfMember.displayName}
                        decorationId={selfMember.avatarDecoration}
                        sizeClass="h-6 w-6"
                      />
                      <span className="truncate text-[10px] font-bold">
                        {selfMember.displayName}
                      </span>
                    </div>
                  </div>

                  <div
                    className={`flex min-w-0 flex-1 flex-col justify-between p-3 ${selectedTheme.chatClass}`}
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between gap-2 border-b border-current/15 pb-1.5">
                        <span className="shrink-0 whitespace-nowrap text-xs font-extrabold"># main</span>
                        <span className="truncate font-mono text-[10px] font-bold opacity-75">
                          {selectedTheme.name}
                        </span>
                      </div>

                      <div className="space-y-2 text-[11px]">
                        <div>
                          <p className="font-extrabold">alex</p>
                          <p className="opacity-85">who is up for voice tonight?</p>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <p className="font-extrabold">{selfMember.displayName}</p>
                          <VoskPlusBadge tier={activeTier ?? 'plus'} size="xs" />
                        </div>
                        <p className="-mt-1.5 opacity-85">
                          {selectedTheme.name} looks clean.
                        </p>
                      </div>
                    </div>

                    <div className="rounded-lg bg-black/20 px-2.5 py-1.5 text-[10px] font-medium opacity-80">
                      Message #main
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Right: Copy + Clean Theme Selector + CTA */}
            <div className="space-y-4 md:col-span-6">
              <h2 className="font-display text-2xl font-extrabold leading-tight tracking-tight text-[#11131C] text-balance dark:text-white sm:text-3xl">
                Make this place your space
              </h2>
              <p className="text-sm font-medium leading-relaxed text-[#3B4260] dark:text-[#B8C1E6]">
                Switch the entire app between {VOSK_PLUS_THEMES.length} custom worlds with matching sidebars, overlays, and color palettes — and manage them anytime in Settings.
              </p>

              {/* Clickable Theme Swatch List */}
              <div className="grid max-h-[296px] grid-cols-1 gap-2 overflow-y-auto pr-1 sm:grid-cols-2">
                {VOSK_PLUS_THEMES.map((theme) => {
                  const isActive = selectedThemeId === theme.id;
                  const locked = theme.requiresVoskPlus && !activeTier;
                  return (
                    <button
                      key={theme.id}
                      type="button"
                      onClick={() => handleSelectWorldTheme(theme)}
                      className={`flex items-center gap-2.5 rounded-xl border-2 px-3 py-2 text-left transition-colors ${
                        isActive
                          ? 'border-[#4B55F6] bg-[#ECEEFF] dark:border-[#818CF8] dark:bg-[#2F3559]'
                          : 'border-[#C9CFFF] bg-[#F5F6FF] hover:border-[#4B55F6] dark:border-[#323958] dark:bg-[#191D30] dark:hover:border-[#6366F1]'
                      }`}
                    >
                      <span
                        className={`h-5 w-5 shrink-0 rounded-full border border-[#11131C] bg-gradient-to-br ${theme.previewAtmosphereClass}`}
                      />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-xs font-bold text-[#11131C] dark:text-white">
                          {theme.name}
                        </span>
                        <span className="mt-0.5 flex items-center gap-1">
                          {theme.swatchClasses.map((swatch, idx) => (
                            <span
                              key={idx}
                              className={`h-2 w-2 rounded-full border border-black/30 ${swatch}`}
                            />
                          ))}
                        </span>
                      </span>
                      {locked ? (
                        <Lock className="h-3.5 w-3.5 shrink-0 text-[#64748B]" />
                      ) : isActive ? (
                        <Check className="h-3.5 w-3.5 shrink-0 text-[#4B55F6] dark:text-[#48E58B]" />
                      ) : null}
                    </button>
                  );
                })}
              </div>

              {themeFeedback && (
                <p
                  role="status"
                  className="text-xs font-bold text-[#4B55F6] dark:text-[#A5AEFF]"
                >
                  {themeFeedback}
                </p>
              )}

              <div className="pt-1">
                <button
                  type="button"
                  onClick={() => handleSelectWorldTheme(selectedTheme)}
                  className="ink-btn inline-flex items-center gap-2 whitespace-nowrap rounded-xl bg-[#4B55F6] px-4 py-2 text-xs font-extrabold text-white hover:bg-[#3B44D9]"
                >
                  {selectedTheme.requiresVoskPlus && !activeTier ? (
                    <>
                      <Lock className="h-3.5 w-3.5" />
                      <span>Unlock {selectedTheme.name}</span>
                    </>
                  ) : (
                    <>
                      <Palette className="h-3.5 w-3.5" />
                      <span>Apply {selectedTheme.name}</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </section>

          {/* 5. 2-COLUMN FEATURE BENTO (Discord "Up your emoji game" & "No limits, all fun") */}
          <section
            ref={(el) => {
              sectionRefs.current.perks = el;
            }}
            aria-label="Best of Vosk+"
            className="grid grid-cols-1 gap-6 md:grid-cols-2"
          >
            {/* Card A: Super Emojis */}
            <div className="ink-card flex flex-col overflow-hidden rounded-3xl bg-white dark:bg-[#23273D]">
              <div className="aspect-[4/3] w-full overflow-hidden border-b-2 border-[#11131C] bg-[#212538] dark:border-[#323958]">
                <img
                  src={VOSKPLUS_ASSETS.emojiGame}
                  alt="Custom emojis and super reactions"
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                />
              </div>
              <div className="flex flex-1 flex-col justify-between gap-4 p-6">
                <div>
                  <h3 className="font-display text-xl font-extrabold text-[#11131C] dark:text-white">
                    Up your emoji game
                  </h3>
                  <p className="mt-1.5 text-sm font-medium leading-relaxed text-[#3B4260] dark:text-[#B8C1E6]">
                    Hype, roast, and meme anywhere with 100,000+ custom and animated Super Emojis.
                  </p>
                </div>

                {/* Live Super Emoji Preview Row + Interactive Reactions */}
                <div className="space-y-3 border-t border-[#11131C]/10 pt-4 dark:border-white/10">
                  <div className="grid grid-cols-8 gap-1.5">
                    {previewSuperEmojis.length > 0
                      ? previewSuperEmojis.slice(0, 8).map((em) => (
                          <div
                            key={em.id}
                            title={`:${em.name}:`}
                            className="flex h-9 items-center justify-center rounded-lg bg-[#ECEEFF] p-1 dark:bg-[#191D30]"
                          >
                            <img
                              src={em.url}
                              alt={`:${em.name}:`}
                              loading="lazy"
                              referrerPolicy="no-referrer"
                              className="h-6 w-6 object-contain"
                            />
                          </div>
                        ))
                      : FALLBACK_EMOJIS.map((em, idx) => (
                          <div
                            key={idx}
                            className="flex h-9 items-center justify-center rounded-lg bg-[#ECEEFF] text-base dark:bg-[#191D30]"
                          >
                            {em}
                          </div>
                        ))}
                  </div>
                </div>
              </div>
            </div>

            {/* Card B: HD Streaming & Uploads */}
            <div className="ink-card flex flex-col overflow-hidden rounded-3xl bg-white dark:bg-[#23273D]">
              <div className="aspect-[4/3] w-full overflow-hidden border-b-2 border-[#11131C] bg-[#181B2C] dark:border-[#323958]">
                <img
                  src={VOSKPLUS_ASSETS.hdStream}
                  alt="4K 60FPS screen streaming inside Voskchat"
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                />
              </div>
              <div className="flex flex-1 flex-col justify-between gap-4 p-6">
                <div>
                  <h3 className="font-display text-xl font-extrabold text-[#11131C] dark:text-white">
                    No limits, all fun
                  </h3>
                  <p className="mt-1.5 text-sm font-medium leading-relaxed text-[#3B4260] dark:text-[#B8C1E6]">
                    Upload files up to 1 GB anywhere and stream games or screens in crisp 4K 60FPS.
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-3 border-t border-[#11131C]/10 pt-4 dark:border-white/10">
                  <div className="flex items-center gap-2.5 rounded-xl bg-[#ECEEFF] p-3 dark:bg-[#191D30]">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border-2 border-[#11131C] bg-[#4B55F6] text-white dark:border-[#07090E]">
                      <Upload className="h-4 w-4" />
                    </span>
                    <div className="min-w-0">
                      <p className="font-display text-xs font-extrabold text-[#11131C] dark:text-white">
                        1 GB Uploads
                      </p>
                      <p className="truncate text-[11px] font-medium text-[#4B5270] dark:text-[#9CA5CE]">
                        Large files &amp; media
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2.5 rounded-xl bg-[#ECEEFF] p-3 dark:bg-[#191D30]">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border-2 border-[#11131C] bg-[#22D3EE] text-[#11131C] dark:border-[#07090E]">
                      <Tv className="h-4 w-4" />
                    </span>
                    <div className="min-w-0">
                      <p className="font-display text-xs font-extrabold text-[#11131C] dark:text-white">
                        4K 60FPS
                      </p>
                      <p className="truncate text-[11px] font-medium text-[#4B5270] dark:text-[#9CA5CE]">
                        HD video &amp; streams
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Card C: Vcoin 2x Boost */}
            <div className="ink-card flex flex-col overflow-hidden rounded-3xl bg-white dark:bg-[#23273D]">
              <div className="aspect-[4/3] w-full overflow-hidden border-b-2 border-[#11131C] bg-[#181C2E] dark:border-[#323958]">
                <img
                  src={VOSKPLUS_ASSETS.vcoin2x}
                  alt="Earn 2x more Vcoin with Vosk+"
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                />
              </div>
              <div className="flex flex-1 flex-col justify-between gap-4 p-6">
                <div>
                  <h3 className="font-display text-xl font-extrabold text-[#11131C] dark:text-white">
                    Earn 2x more
                  </h3>
                  <p className="mt-1.5 text-sm font-medium leading-relaxed text-[#3B4260] dark:text-[#B8C1E6]">
                    Double your Vcoin rewards on every daily check-in, voice quest, and studio bonus automatically.
                  </p>
                </div>

                <div className="flex items-center justify-between gap-3 border-t border-[#11131C]/10 pt-4 dark:border-white/10">
                  <div className="flex items-center gap-2.5 rounded-xl bg-[#FEF3C7] px-3 py-2 text-[#78350F] dark:bg-[#191D30] dark:text-[#FDE047]">
                    <VcoinLogoIcon className="h-6 w-6 shrink-0" />
                    <span className="font-display text-xs font-extrabold">
                      2x Vcoin Multiplier
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={onOpenQuests}
                    className="inline-flex items-center gap-1 rounded-xl border-2 border-[#11131C]/20 bg-[#ECEEFF] px-3 py-2 text-xs font-bold text-[#11131C] transition-colors hover:border-[#4B55F6] dark:border-white/15 dark:bg-[#191D30] dark:text-[#DDE2FF]"
                  >
                    <span>Quests</span>
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>

            {/* Card D: Voice Soundpad */}
            <div className="ink-card flex flex-col overflow-hidden rounded-3xl bg-white dark:bg-[#23273D]">
              <div className="aspect-[4/3] w-full overflow-hidden border-b-2 border-[#11131C] bg-[#181C2E] dark:border-[#323958]">
                <img
                  src={VOSKPLUS_ASSETS.soundpad}
                  alt="Voice Soundpad for Voskchat channels"
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                />
              </div>
              <div className="flex flex-1 flex-col justify-between gap-4 p-6">
                <div>
                  <h3 className="font-display text-xl font-extrabold text-[#11131C] dark:text-white">
                    Voice Soundpad
                  </h3>
                  <p className="mt-1.5 text-sm font-medium leading-relaxed text-[#3B4260] dark:text-[#B8C1E6]">
                    Hop into any voice channel and blast weird, funny, and wild sound effects live for everyone in the room.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 border-t border-[#11131C]/10 pt-4 dark:border-white/10">
                  {SOUNDPAD_DEMOS.map((sfx) => (
                    <button
                      key={sfx.id}
                      type="button"
                      onClick={() => playSoundpadPreview(sfx.id)}
                      className={`inline-flex items-center gap-1.5 rounded-xl border-[1.5px] border-[#11131C]/20 bg-[#ECEEFF] px-2.5 py-1.5 text-xs font-bold text-[#11131C] transition-colors active:scale-95 dark:border-white/15 dark:bg-[#191D30] dark:text-[#DDE2FF] ${sfx.chipClass}`}
                    >
                      <span>{sfx.emoji}</span>
                      <span>{sfx.label}</span>
                      <Volume2 className="h-3 w-3 opacity-70" />
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Card E: Online Games (Coming Soon) */}
            <div className="ink-card flex flex-col overflow-hidden rounded-3xl bg-white dark:bg-[#23273D]">
              <div className="relative aspect-[4/3] w-full overflow-hidden border-b-2 border-[#11131C] bg-[#181C2E] dark:border-[#323958]">
                <img
                  src={VOSKPLUS_ASSETS.gamesSoon}
                  alt="Online games with friends coming soon"
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                />
                <span className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-xl border-2 border-[#11131C] bg-[#FDE047] px-2.5 py-1 font-mono text-[10px] font-extrabold uppercase tracking-wider text-[#11131C] shadow-[2px_2px_0px_#11131C]">
                  <Clock className="h-3 w-3" />
                  <span>Coming Soon</span>
                </span>
              </div>
              <div className="flex flex-1 flex-col justify-between gap-4 p-6">
                <div>
                  <h3 className="font-display text-xl font-extrabold text-[#11131C] dark:text-white">
                    Online Games
                  </h3>
                  <p className="mt-1.5 text-sm font-medium leading-relaxed text-[#3B4260] dark:text-[#B8C1E6]">
                    Launch arcade &amp; party mini-games right inside Voskchat and play live online with your friends — dropping soon.
                  </p>
                </div>

                <div className="flex items-center gap-2 border-t border-[#11131C]/10 pt-4 dark:border-white/10">
                  <span className="inline-flex items-center gap-1.5 rounded-xl bg-[#ECEEFF] px-3 py-2 text-xs font-bold text-[#4B55F6] dark:bg-[#191D30] dark:text-[#A5AEFF]">
                    <Gamepad2 className="h-4 w-4" />
                    <span>Multiplayer Party Lobby · In Development</span>
                  </span>
                </div>
              </div>
            </div>

            {/* Card F: Main Channel Admin Role */}
            <div className="ink-card flex flex-col overflow-hidden rounded-3xl bg-white dark:bg-[#23273D]">
              <div className="aspect-[4/3] w-full overflow-hidden border-b-2 border-[#11131C] bg-[#181C2E] dark:border-[#323958]">
                <img
                  src={VOSKPLUS_ASSETS.adminRole}
                  alt="Admin role in the main Voskchat channel"
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                />
              </div>
              <div className="flex flex-1 flex-col justify-between gap-4 p-6">
                <div>
                  <h3 className="font-display text-xl font-extrabold text-[#11131C] dark:text-white">
                    Main Channel Admin Role
                  </h3>
                  <p className="mt-1.5 text-sm font-medium leading-relaxed text-[#3B4260] dark:text-[#B8C1E6]">
                    Stand out above regular members with an elevated Admin role inside the main Voskchat channel, complete with higher rank and prestige.
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-3 border-t border-[#11131C]/10 pt-4 dark:border-white/10">
                  <div className="flex items-center gap-2.5 rounded-xl bg-[#ECEEFF] p-3 dark:bg-[#191D30]">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border-2 border-[#11131C] bg-[#FACC15] text-[#11131C] dark:border-[#07090E]">
                      <Crown className="h-4 w-4" />
                    </span>
                    <div className="min-w-0">
                      <p className="font-display text-xs font-extrabold text-[#11131C] dark:text-white">
                        Admin Rank
                      </p>
                      <p className="truncate text-[11px] font-medium text-[#4B5270] dark:text-[#9CA5CE]">
                        Main Voskchat
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2.5 rounded-xl bg-[#ECEEFF] p-3 dark:bg-[#191D30]">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border-2 border-[#11131C] bg-[#A855F7] text-white dark:border-[#07090E]">
                      <ShieldCheck className="h-4 w-4" />
                    </span>
                    <div className="min-w-0">
                      <p className="font-display text-xs font-extrabold text-[#11131C] dark:text-white">
                        VIP Standing
                      </p>
                      <p className="truncate text-[11px] font-medium text-[#4B5270] dark:text-[#9CA5CE]">
                        Above standard
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* 6. SIDE-BY-SIDE PLAN CARDS (Discord Nitro Basic vs Nitro layout with radio pricing & peeking mascot!) */}
          <section
            ref={(el) => {
              sectionRefs.current.plans = el;
            }}
            aria-label="Vosk+ Plans"
            className="space-y-6 pt-6"
          >
            <div>
              <h2 className="font-display text-2xl font-extrabold tracking-tight text-[#11131C] dark:text-white sm:text-3xl">
                Choose your plan
              </h2>
              <p className="mt-1 text-sm font-medium text-[#3B4260] dark:text-[#9CA5CE]">
                Paid directly with Vcoin from your wallet. Active plans lock automatically so you never double-buy.
              </p>
            </div>

            <div className="grid grid-cols-1 items-stretch gap-6 pt-6 md:grid-cols-2">
              {/* Plan A: VOSK+ CORE */}
              <div className="ink-card flex flex-col justify-between rounded-3xl bg-white p-6 dark:bg-[#23273D] sm:p-7">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-display text-3xl font-extrabold italic tracking-tight text-[#11131C] dark:text-white">
                      VOSK+ CORE
                    </h3>
                    {activeTier === 'basic' && (
                      <span className="font-mono text-xs font-extrabold text-[#10B981]">
                        ACTIVE
                      </span>
                    )}
                  </div>

                  <ul className="mt-6 space-y-3.5">
                    {BASIC_PLAN_PERKS.map(({ icon: Icon, label }) => (
                      <li
                        key={label}
                        className="flex items-center gap-3 text-sm font-semibold text-[#1E2235] dark:text-[#E5E9FF]"
                      >
                        <Icon className="h-4.5 w-4.5 shrink-0 text-[#4B55F6] dark:text-[#A5AEFF]" />
                        <span>{label}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="mt-8 space-y-3 border-t border-[#11131C]/12 pt-5 dark:border-white/10">
                  {/* Radio Billing Options inside card */}
                  {(
                    [
                      {
                        id: 'yearly' as const,
                        title: 'Yearly',
                        sub: `${Math.round(basicYearlyQuote.price / 12).toLocaleString()} Vcoin / month · Save 17%`,
                        price: basicYearlyQuote.price,
                      },
                      {
                        id: 'monthly' as const,
                        title: 'Monthly',
                        sub: '30 days access',
                        price: basicMonthlyQuote.price,
                      },
                    ]
                  ).map((opt) => {
                    const selected = basicBilling === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setBasicBilling(opt.id)}
                        className={`flex w-full items-center justify-between gap-3 rounded-2xl border-2 px-4 py-3 text-left transition-colors ${
                          selected
                            ? 'border-[#4B55F6] bg-[#ECEEFF] dark:border-[#818CF8] dark:bg-[#2F3559]'
                            : 'border-[#D1D5F0] bg-[#F6F7FF] hover:border-[#4B55F6]/50 dark:border-[#323958] dark:bg-[#191D30] dark:hover:border-[#6366F1]'
                        }`}
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <span
                            className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 ${
                              selected
                                ? 'border-[#4B55F6] dark:border-[#818CF8]'
                                : 'border-[#64748B]'
                            }`}
                          >
                            {selected && (
                              <span className="h-2.5 w-2.5 rounded-full bg-[#4B55F6] dark:bg-[#818CF8]" />
                            )}
                          </span>
                          <div className="min-w-0">
                            <p className="text-sm font-extrabold text-[#11131C] dark:text-white">
                              {opt.title}
                            </p>
                            <p className="truncate text-xs font-medium text-[#4B5270] tabular-nums dark:text-[#9CA5CE]">
                              {opt.sub}
                            </p>
                          </div>
                        </div>
                        <span className="shrink-0 font-display text-base font-extrabold text-[#11131C] tabular-nums dark:text-white">
                          {opt.price.toLocaleString()} V
                        </span>
                      </button>
                    );
                  })}

                  <button
                    type="button"
                    disabled={basicSelectedQuote.isAlreadyCovered}
                    onClick={() => openSelfCheckout('basic', basicBilling)}
                    className={`ink-btn mt-2 flex w-full items-center justify-center gap-2 rounded-xl py-3 text-sm font-extrabold ${
                      basicSelectedQuote.isAlreadyCovered
                        ? 'cursor-not-allowed bg-[#ECEEFF] text-[#4B5270] opacity-75 dark:bg-[#191D30] dark:text-[#9CA5CE]'
                        : 'bg-[#4B55F6] text-white hover:bg-[#3B44D9]'
                    }`}
                  >
                    <VoskPlusIcon className="h-4 w-4" />
                    <span>
                      {activeTier === 'plus'
                        ? 'Included in your Vosk+'
                        : activeTier === 'basic'
                        ? 'Current plan'
                        : 'Subscribe'}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => openGiftCheckout('basic', basicBilling)}
                    className="flex w-full items-center justify-center gap-1.5 py-1.5 text-xs font-bold text-[#3B4260] hover:text-[#4B55F6] dark:text-[#9CA5CE] dark:hover:text-white"
                  >
                    <Gift className="h-3.5 w-3.5" />
                    <span>Gift Vosk+ Core</span>
                  </button>
                </div>
              </div>

              {/* Plan B: VOSK+ (with peeking mascot!) */}
              <div className="ink-card relative flex flex-col justify-between rounded-3xl bg-gradient-to-b from-[#4B55F6] via-[#5E3AB8] to-[#23273D] p-6 text-white sm:p-7">
                {/* Peeking Cartoon Mascot — Discord Nitro style */}
                <div className="pointer-events-none absolute -top-12 right-4 hidden h-24 w-24 overflow-hidden rounded-3xl border-2 border-[#11131C] bg-[#241A54] shadow-[4px_4px_0px_#11131C] sm:block vosk-jetpack-float">
                  <img
                    src={VOSKPLUS_ASSETS.mascotJetpack}
                    alt=""
                    aria-hidden="true"
                    referrerPolicy="no-referrer"
                    className="h-full w-full scale-[1.08] object-cover"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between gap-2 sm:pr-24">
                    <h3 className="font-display text-3xl font-extrabold italic tracking-tight text-white">
                      VOSK+
                    </h3>
                    {activeTier === 'plus' && (
                      <span className="font-mono text-xs font-extrabold text-[#48E58B]">
                        ACTIVE
                      </span>
                    )}
                  </div>

                  <p className="mt-2 text-xs font-bold text-[#E0E7FF]">
                    Everything in Core, plus:
                  </p>

                  <ul className="mt-4 space-y-3.5">
                    {PLUS_PLAN_PERKS.map(({ icon: Icon, label }) => (
                      <li
                        key={label}
                        className="flex items-center gap-3 text-sm font-semibold text-white"
                      >
                        <Icon className="h-4.5 w-4.5 shrink-0 text-[#48E58B]" />
                        <span>{label}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="mt-8 space-y-3 border-t border-white/15 pt-5">
                  {(
                    [
                      {
                        id: 'yearly' as const,
                        title: 'Yearly',
                        sub: plusYearlyQuote.isUpgrade
                          ? 'Upgrade price difference'
                          : `${Math.round(plusYearlyQuote.price / 12).toLocaleString()} Vcoin / month · Save 17%`,
                        price: plusYearlyQuote.price,
                      },
                      {
                        id: 'monthly' as const,
                        title: 'Monthly',
                        sub: plusMonthlyQuote.isUpgrade
                          ? 'Upgrade price difference'
                          : '30 days access',
                        price: plusMonthlyQuote.price,
                      },
                    ]
                  ).map((opt) => {
                    const selected = plusBilling === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setPlusBilling(opt.id)}
                        className={`flex w-full items-center justify-between gap-3 rounded-2xl border-2 px-4 py-3 text-left transition-colors ${
                          selected
                            ? 'border-white bg-[#171A31]/85'
                            : 'border-white/25 bg-[#171A31]/45 hover:border-white/55'
                        }`}
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <span
                            className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 ${
                              selected ? 'border-white' : 'border-white/55'
                            }`}
                          >
                            {selected && (
                              <span className="h-2.5 w-2.5 rounded-full bg-[#48E58B]" />
                            )}
                          </span>
                          <div className="min-w-0">
                            <p className="text-sm font-extrabold text-white">
                              {opt.title}
                            </p>
                            <p className="truncate text-xs font-medium text-[#CBD3F2] tabular-nums">
                              {opt.sub}
                            </p>
                          </div>
                        </div>
                        <span className="shrink-0 font-display text-base font-extrabold text-[#FDE047] tabular-nums">
                          {opt.price.toLocaleString()} V
                        </span>
                      </button>
                    );
                  })}

                  <button
                    type="button"
                    disabled={plusSelectedQuote.isAlreadyCovered}
                    onClick={() => openSelfCheckout('plus', plusBilling)}
                    className={`ink-btn mt-2 flex w-full items-center justify-center gap-2 rounded-xl py-3 text-sm font-extrabold ${
                      plusSelectedQuote.isAlreadyCovered
                        ? 'cursor-not-allowed bg-[#48E58B]/20 text-[#48E58B]'
                        : 'bg-white text-[#11131C] hover:bg-[#ECEEFF]'
                    }`}
                  >
                    <VoskPlusIcon className="h-4 w-4 text-[#4B55F6]" />
                    <span>
                      {plusSelectedQuote.isAlreadyCovered
                        ? 'Current plan'
                        : plusSelectedQuote.isUpgrade
                        ? `Upgrade to Vosk+ (${plusSelectedQuote.price.toLocaleString()} V)`
                        : 'Subscribe'}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => openGiftCheckout('plus', plusBilling)}
                    className="flex w-full items-center justify-center gap-1.5 py-1.5 text-xs font-bold text-[#DDE2FF] hover:text-white"
                  >
                    <Gift className="h-3.5 w-3.5" />
                    <span>Gift Vosk+</span>
                  </button>
                </div>
              </div>
            </div>
          </section>

          {/* 7. CLEAN COMPARISON TABLE */}
          <section
            ref={(el) => {
              sectionRefs.current.compare = el;
            }}
            aria-label="Compare Vosk+ Plans"
            className="space-y-4 pt-4"
          >
            <h2 className="font-display text-2xl font-extrabold tracking-tight text-[#11131C] dark:text-white">
              Compare plans
            </h2>

            <div className="ink-card overflow-hidden rounded-3xl bg-white dark:bg-[#23273D]">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b-2 border-[#11131C]/12 bg-[#ECEEFF] dark:border-white/10 dark:bg-[#191D30]">
                    <th className="px-5 py-4 font-display text-sm font-extrabold text-[#11131C] dark:text-white">
                      Feature
                    </th>
                    <th className="px-4 py-4 text-center font-display text-sm font-extrabold text-[#3B4260] dark:text-[#CBD3F2]">
                      Vosk+ Core
                    </th>
                    <th className="px-4 py-4 text-center font-display text-sm font-extrabold text-[#4B55F6] dark:text-[#A5AEFF]">
                      Vosk+
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#11131C]/10 dark:divide-white/10">
                  {COMPARE_ROWS.map((row) => (
                    <tr
                      key={row.feature}
                      className="hover:bg-[#F4F5FF] dark:hover:bg-white/[0.03]"
                    >
                      <td className="px-5 py-3.5 text-xs font-semibold text-[#1E2235] dark:text-[#E5E9FF] sm:text-sm">
                        {row.feature}
                      </td>
                      <td className="px-4 py-3.5 text-center">
                        {row.basic === true ? (
                          <Check className="mx-auto h-4 w-4 text-[#10B981]" />
                        ) : row.basic === false ? (
                          <Minus className="mx-auto h-4 w-4 text-[#94A3B8]" />
                        ) : (
                          <span className="font-mono text-xs font-extrabold text-[#3B4260] tabular-nums dark:text-[#CBD3F2]">
                            {row.basic}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-center">
                        {row.plus === true ? (
                          <Check className="mx-auto h-4 w-4 text-[#4B55F6] dark:text-[#48E58B]" />
                        ) : row.plus === false ? (
                          <Minus className="mx-auto h-4 w-4 text-[#94A3B8]" />
                        ) : (
                          <span className="font-mono text-xs font-extrabold text-[#4B55F6] tabular-nums dark:text-[#48E58B]">
                            {row.plus}
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>

        {/* Bottom Action Bar (clean spacing so it never overlaps controls) */}
        <div className="pointer-events-none sticky bottom-4 z-20 mt-8 hidden justify-center px-4 pb-2 sm:flex">
          <div className="ink-card pointer-events-auto flex items-center gap-2 rounded-2xl bg-[#D8DCFF]/95 p-1.5 backdrop-blur-sm dark:bg-[#191D30]/95">
            {activeTier === 'plus' ? (
              <button
                type="button"
                onClick={() => scrollToSection('themes')}
                className="ink-btn inline-flex items-center gap-2 whitespace-nowrap rounded-xl bg-white px-4 py-2 text-xs font-extrabold text-[#11131C] hover:bg-[#ECEEFF]"
              >
                <Palette className="h-3.5 w-3.5 text-[#4B55F6]" />
                <span>World Themes</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => openSelfCheckout('plus', plusBilling)}
                className="ink-btn inline-flex items-center gap-2 whitespace-nowrap rounded-xl bg-white px-4 py-2 text-xs font-extrabold text-[#11131C] hover:bg-[#ECEEFF]"
              >
                <VoskPlusIcon className="h-3.5 w-3.5 text-[#4B55F6]" />
                <span>{activeTier === 'basic' ? 'Upgrade to Vosk+' : 'Subscribe'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => openGiftCheckout('plus', 'monthly')}
              className="ink-btn inline-flex items-center gap-2 whitespace-nowrap rounded-xl bg-[#4B55F6] px-4 py-2 text-xs font-extrabold text-white hover:bg-[#3B44D9]"
            >
              <Gift className="h-3.5 w-3.5" />
              <span>Gift Vosk+</span>
            </button>
          </div>
        </div>
      </div>

      {/* CHECKOUT / GIFT MODAL (Matched to Gift Vcoin Design) */}
      {checkoutState && (() => {
        const plan = VOSK_PLUS_PLANS[checkoutState.tier];
        const quote =
          checkoutState.mode === 'self'
            ? getVoskPlusUpgradePrice(
                questState.voskPlus,
                checkoutState.tier,
                checkoutState.billing
              )
            : {
                price: getVoskPlusPrice(
                  checkoutState.tier,
                  checkoutState.billing
                ),
                isUpgrade: false,
                isAlreadyCovered: false,
              };
        const canAfford = questState.vcoinBalance >= quote.price;
        const remainingBalance = Math.max(0, questState.vcoinBalance - quote.price);

        return (
          <div
            role="dialog"
            aria-modal="true"
            aria-label={checkoutState.mode === 'gift' ? `Gift ${plan.name}` : 'Vosk+ Checkout'}
            onClick={() => !submittingCheckout && setCheckoutState(null)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="relative w-full max-w-[390px] max-h-[92vh] overflow-y-auto overflow-x-hidden rounded-3xl border-2 border-[#11131C] bg-[#ECEEFF] text-[#11131C] shadow-[6px_6px_0px_#11131C] dark:border-[#353D5E] dark:bg-[#1B2032] dark:text-[#F1F4FF] dark:shadow-[6px_6px_0px_#06070C]"
            >
              {/* Close Button */}
              <button
                type="button"
                disabled={submittingCheckout}
                onClick={() => setCheckoutState(null)}
                aria-label="Close checkout"
                className="absolute right-3 top-3 z-10 flex h-7 w-7 items-center justify-center rounded-lg border-2 border-[#11131C] bg-white text-[#11131C] hover:bg-[#FFE4E8] disabled:opacity-50 dark:border-[#353D5E] dark:bg-[#242A42] dark:text-[#F1F4FF] dark:hover:bg-[#3A1924]"
              >
                <X className="h-3.5 w-3.5" />
              </button>

              {/* Top Indigo Hero Banner (compact, matching Gift Vcoin modal) */}
              <div className="relative overflow-hidden border-b-2 border-[#11131C] bg-gradient-to-br from-[#3F48E8] via-[#4B55F6] to-[#6366F1] px-4 pt-3.5 pb-3 text-white dark:border-[#323958]">
                <div className="flex items-center justify-between pr-8">
                  <div className="inline-flex items-center gap-1 rounded-full border border-[#11131C] bg-[#FDE047] px-2 py-0.5 font-mono text-[9px] font-extrabold text-[#11131C]">
                    {checkoutState.mode === 'gift' ? (
                      <Gift className="h-2.5 w-2.5" />
                    ) : (
                      <VoskPlusIcon className="h-2.5 w-2.5" />
                    )}
                    <span>
                      {checkoutState.mode === 'gift'
                        ? 'GIFT VOSK+'
                        : quote.isUpgrade
                        ? 'UPGRADE PLAN'
                        : 'VOSK+ PLAN'}
                    </span>
                  </div>

                  <div className="inline-flex items-center gap-1 rounded-lg border-[1.5px] border-[#11131C] bg-[#151928]/85 px-2 py-0.5">
                    <VcoinLogoIcon className="h-3.5 w-3.5" />
                    <span className="font-mono text-[10px] font-extrabold text-[#FDE047] tabular-nums">
                      {questState.vcoinBalance.toLocaleString()}
                    </span>
                  </div>
                </div>

                {checkoutState.mode === 'gift' ? (
                  <>
                    <div className="mt-2.5 flex items-center justify-center gap-3">
                      <div className="flex flex-col items-center">
                        <img
                          src={selfMember.avatar}
                          alt={selfMember.displayName}
                          className="h-10 w-10 rounded-full border-2 border-[#11131C] bg-white object-cover shadow-[2px_2px_0px_#11131C]"
                        />
                        <span className="mt-0.5 max-w-[72px] truncate text-[10px] font-bold text-white/90">
                          You
                        </span>
                      </div>

                      <div className="flex items-center gap-1 rounded-full border-2 border-[#11131C] bg-[#FDE047] px-2 py-0.5 text-[#11131C] shadow-[1.5px_1.5px_0px_#11131C]">
                        <VoskPlusIcon className="h-3 w-3" />
                        <span className="font-mono text-[10px] font-extrabold">
                          {plan.name}
                        </span>
                        <ArrowRight className="h-3 w-3 stroke-[2.5]" />
                      </div>

                      <div className="flex flex-col items-center">
                        {selectedRecipient ? (
                          <img
                            src={selectedRecipient.avatar}
                            alt={selectedRecipient.displayName}
                            className="h-10 w-10 rounded-full border-2 border-[#11131C] bg-white object-cover shadow-[2px_2px_0px_#11131C]"
                          />
                        ) : (
                          <div className="flex h-10 w-10 items-center justify-center rounded-full border-2 border-dashed border-white/60 bg-white/15">
                            <Gift className="h-4 w-4 text-white/80" />
                          </div>
                        )}
                        <span className="mt-0.5 max-w-[84px] truncate text-[10px] font-extrabold text-white">
                          {selectedRecipient ? selectedRecipient.displayName : 'Pick friend'}
                        </span>
                      </div>
                    </div>
                    <p className="mt-1.5 text-center text-[11px] font-semibold text-white/90">
                      {selectedRecipient ? (
                        <>
                          Gift{' '}
                          <span className="font-extrabold text-[#FEF08A]">
                            {checkoutState.billing === 'yearly' ? '1 Year' : '30 Days'}
                          </span>{' '}
                          of {plan.name} to{' '}
                          <span className="font-extrabold text-[#FEF08A]">
                            @{selectedRecipient.username}
                          </span>
                        </>
                      ) : (
                        'Choose a friend below to send instant Vosk+ perks'
                      )}
                    </p>
                  </>
                ) : (
                  <div className="mt-2.5 flex items-center gap-2.5">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border-2 border-[#11131C] bg-[#FDE047] text-[#11131C] shadow-[2px_2px_0px_#11131C]">
                      <VoskPlusIcon className="h-5 w-5" />
                    </div>
                    <div>
                      <h3 className="font-display text-base font-extrabold leading-tight">
                        {quote.isUpgrade ? `Upgrade to ${plan.name}` : `Subscribe to ${plan.name}`}
                      </h3>
                      <p className="text-[11px] font-semibold text-white/85">
                        Paid in Vcoin · Instant activation
                      </p>
                    </div>
                  </div>
                )}
              </div>

              {/* Clean Compact Lower Body */}
              <div className="space-y-2.5 p-4">
                {/* Plan Tier Chips */}
                <div>
                  <span className="mb-1 block font-mono text-[9px] font-extrabold tracking-wider text-[#3B4260] uppercase dark:text-[#8E98C2]">
                    Select Plan
                  </span>
                  <div className="grid grid-cols-2 gap-1.5">
                    {(['basic', 'plus'] as const).map((tierOption) => {
                      const optionQuote =
                        checkoutState.mode === 'self'
                          ? getVoskPlusUpgradePrice(
                              questState.voskPlus,
                              tierOption,
                              checkoutState.billing
                            )
                          : { isAlreadyCovered: false };
                      const disabledOption =
                        checkoutState.mode === 'self' &&
                        optionQuote.isAlreadyCovered;
                      const selected = checkoutState.tier === tierOption;
                      return (
                        <button
                          key={tierOption}
                          type="button"
                          disabled={disabledOption}
                          onClick={() =>
                            setCheckoutState((prev) =>
                              prev ? { ...prev, tier: tierOption } : prev
                            )
                          }
                          className={`rounded-xl border-2 px-2.5 py-1.5 text-left transition-transform ${
                            disabledOption
                              ? 'cursor-not-allowed border-[#11131C]/15 bg-white/40 text-[#64748B]/60 dark:border-[#323958] dark:bg-[#141826]/60'
                              : selected
                              ? '-translate-y-0.5 border-[#11131C] bg-[#FDE047] text-[#11131C] shadow-[2px_2px_0px_#11131C]'
                              : 'border-[#11131C] bg-white text-[#11131C] hover:bg-[#FEF9C3] dark:border-[#353D5E] dark:bg-[#242A42] dark:text-[#F1F4FF] dark:hover:bg-[#2E3654]'
                          }`}
                        >
                          <p className="font-display text-xs font-extrabold leading-tight">
                            {VOSK_PLUS_PLANS[tierOption].name}
                          </p>
                          <p
                            className={`font-mono text-[10px] font-bold tabular-nums ${
                              selected
                                ? 'text-[#11131C]/80'
                                : 'text-[#4B5270] dark:text-[#9CA5CE]'
                            }`}
                          >
                            {disabledOption
                              ? 'Already active'
                              : `${getVoskPlusPrice(tierOption, checkoutState.billing).toLocaleString()} Vcoin`}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Billing Chips */}
                <div className="grid grid-cols-2 gap-1.5">
                  {(['monthly', 'yearly'] as const).map((billOpt) => {
                    const selected = checkoutState.billing === billOpt;
                    return (
                      <button
                        key={billOpt}
                        type="button"
                        onClick={() =>
                          setCheckoutState((prev) =>
                            prev ? { ...prev, billing: billOpt } : prev
                          )
                        }
                        className={`rounded-xl border-2 px-2.5 py-1.5 text-[11px] font-extrabold transition-colors ${
                          selected
                            ? 'border-[#11131C] bg-[#4B55F6] text-white shadow-[1.5px_1.5px_0px_#11131C] dark:border-[#07090E]'
                            : 'border-[#11131C]/20 bg-white text-[#3B4260] hover:border-[#4B55F6]/50 dark:border-[#353D5E] dark:bg-[#141826] dark:text-[#9CA5CE]'
                        }`}
                      >
                        {billOpt === 'yearly' ? 'Yearly · Save 17%' : 'Monthly · 30d'}
                      </button>
                    );
                  })}
                </div>

                {/* Recipient Selector (Gift Mode) */}
                {checkoutState.mode === 'gift' && (
                  <div className="space-y-1.5">
                    <span className="block font-mono text-[9px] font-extrabold tracking-wider text-[#3B4260] uppercase dark:text-[#8E98C2]">
                      Recipient
                    </span>
                    <div className="flex items-center gap-2 rounded-xl border-2 border-[#11131C]/25 bg-white px-2.5 py-1.5 focus-within:border-[#4B55F6] dark:border-[#353D5E] dark:bg-[#141826]">
                      <Search className="h-3.5 w-3.5 shrink-0 text-[#64748B]" />
                      <input
                        type="text"
                        value={giftSearch}
                        onChange={(e) => setGiftSearch(e.target.value)}
                        placeholder="Search members..."
                        className="min-w-0 flex-1 bg-transparent text-xs font-semibold text-[#11131C] placeholder:text-[#64748B] focus:outline-none dark:text-[#F1F4FF] dark:placeholder:text-[#8E98C2]"
                      />
                    </div>
                    <div className="max-h-24 space-y-1 overflow-y-auto pr-1">
                      {filteredRecipients.length === 0 ? (
                        <p className="py-2 text-center text-xs font-semibold text-[#64748B]">
                          No members available to gift.
                        </p>
                      ) : (
                        filteredRecipients.map((m) => {
                          const isSelected = selectedRecipientUid === m.uid;
                          return (
                            <button
                              key={m.uid}
                              type="button"
                              onClick={() => setSelectedRecipientUid(m.uid)}
                              className={`flex w-full items-center gap-2 rounded-lg border px-2 py-1 text-left text-xs transition-colors ${
                                isSelected
                                  ? 'border-[#11131C] bg-[#FDE047] text-[#11131C] font-extrabold dark:border-[#FACC15]'
                                  : 'border-transparent hover:bg-white/80 dark:hover:bg-[#242A42]'
                              }`}
                            >
                              <DecoratedAvatar
                                src={m.avatar}
                                alt={m.displayName}
                                decorationId={m.avatarDecoration}
                                sizeClass="h-5 w-5"
                              />
                              <span className="truncate font-bold">
                                {m.displayName}
                              </span>
                              <span
                                className={`truncate font-mono text-[10px] ${
                                  isSelected ? 'text-[#11131C]/75' : 'text-[#64748B] dark:text-[#8E98C2]'
                                }`}
                              >
                                @{m.username}
                              </span>
                              {isSelected && (
                                <Check className="ml-auto h-3 w-3 shrink-0 stroke-[3]" />
                              )}
                            </button>
                          );
                        })
                      )}
                    </div>
                  </div>
                )}

                {/* Gift Message (Gift Mode) */}
                {checkoutState.mode === 'gift' && (
                  <div>
                    <label
                      htmlFor="voskplus-gift-note"
                      className="mb-1 block font-mono text-[9px] font-extrabold tracking-wider text-[#3B4260] uppercase dark:text-[#8E98C2]"
                    >
                      Gift Message (Optional)
                    </label>
                    <input
                      id="voskplus-gift-note"
                      type="text"
                      maxLength={80}
                      dir="auto"
                      value={giftNote}
                      onChange={(e) => setGiftNote(e.target.value)}
                      placeholder="Enjoy Vosk+ on me!"
                      className="w-full rounded-xl border-2 border-[#11131C]/25 bg-white px-2.5 py-1.5 text-xs font-semibold text-[#11131C] placeholder:text-[#64748B] focus:border-[#4B55F6] focus:outline-none dark:border-[#353D5E] dark:bg-[#141826] dark:text-[#F1F4FF] dark:placeholder:text-[#8E98C2]"
                    />
                  </div>
                )}

                {/* Wallet Summary Strip (matching Gift Vcoin) */}
                <div className="flex items-center justify-between rounded-xl border border-[#11131C]/15 bg-[#D8DCFF]/80 px-2.5 py-1.5 font-mono text-[11px] font-bold text-[#2A304A] dark:border-[#323958] dark:bg-[#141826] dark:text-[#B8C1E6]">
                  <span>Balance after {checkoutState.mode === 'gift' ? 'gift' : 'purchase'}</span>
                  <span
                    className={`font-extrabold tabular-nums ${
                      !canAfford
                        ? 'text-[#E11D48] dark:text-[#FB7185]'
                        : 'text-[#15803D] dark:text-[#48E58B]'
                    }`}
                  >
                    {!canAfford
                      ? 'Insufficient Vcoin'
                      : `${remainingBalance.toLocaleString()} Vcoin`}
                  </span>
                </div>

                {checkoutError && (
                  <p className="rounded-xl border border-[#F43F5E]/40 bg-[#FFE4E8] px-2.5 py-1.5 text-[11px] font-bold text-[#9F1239] dark:bg-[#3A1924] dark:text-[#FDA4AF]">
                    {checkoutError}
                  </p>
                )}

                <div className="flex items-center gap-2 pt-0.5">
                  {!canAfford && (
                    <button
                      type="button"
                      onClick={() => {
                        setCheckoutState(null);
                        onOpenQuests();
                      }}
                      className="ink-btn flex-1 rounded-xl bg-[#FDE047] py-2.5 text-xs font-extrabold text-[#11131C]"
                    >
                      Earn Vcoin
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={
                      submittingCheckout ||
                      !canAfford ||
                      (checkoutState.mode === 'gift' && !selectedRecipient)
                    }
                    onClick={() => void handleConfirmCheckout()}
                    className="ink-btn flex flex-[1.6] items-center justify-center gap-1.5 rounded-xl bg-[#48E58B] py-2.5 text-xs font-extrabold text-[#11131C] disabled:opacity-45"
                  >
                    {submittingCheckout ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        <span>Sending...</span>
                      </>
                    ) : (
                      <>
                        {checkoutState.mode === 'gift' ? (
                          <Gift className="h-3.5 w-3.5" />
                        ) : (
                          <Check className="h-3.5 w-3.5 stroke-[2.5]" />
                        )}
                        <span>
                          {checkoutState.mode === 'gift'
                            ? `Send ${plan.name} (${quote.price.toLocaleString()} V)`
                            : `Activate (${quote.price.toLocaleString()} V)`}
                        </span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* RECEIPT MODAL (Matched to Sent Vcoin Celebration) */}
      {successReceipt && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Vosk+ Purchase Receipt"
          onClick={() => setSuccessReceipt(null)}
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-md overflow-hidden rounded-3xl border-2 border-[#11131C] bg-[#ECEEFF] p-6 text-center text-[#11131C] shadow-[8px_8px_0px_#11131C] dark:border-[#353D5E] dark:bg-[#1B2032] dark:text-[#F1F4FF] dark:shadow-[8px_8px_0px_#06070C]"
          >
            <button
              type="button"
              onClick={() => setSuccessReceipt(null)}
              aria-label="Close receipt"
              className="absolute right-3.5 top-3.5 flex h-8 w-8 items-center justify-center rounded-xl border-2 border-[#11131C] bg-white text-[#11131C] hover:bg-[#FFE4E8] dark:border-[#353D5E] dark:bg-[#242A42] dark:text-[#F1F4FF]"
            >
              <X className="h-4 w-4" />
            </button>

            <div className="mx-auto mb-3 flex h-20 w-20 items-center justify-center rounded-3xl border-2 border-[#11131C] bg-gradient-to-br from-[#48E58B] to-[#10B981] text-[#11131C] shadow-[4px_4px_0px_#11131C] dark:border-[#07090E]">
              <Check className="h-10 w-10 stroke-[3]" />
            </div>

            <h3 className="mt-2 font-display text-2xl font-extrabold">
              {successReceipt.mode === 'gift'
                ? `Sent ${VOSK_PLUS_PLANS[successReceipt.tier].name}!`
                : `${VOSK_PLUS_PLANS[successReceipt.tier].name} Activated!`}
            </h3>
            <p className="mt-1.5 text-xs font-semibold text-[#3B4260] dark:text-[#B8C1E6]">
              {successReceipt.mode === 'gift' ? (
                <>
                  <span className="font-extrabold text-[#11131C] dark:text-[#F1F4FF]">
                    {successReceipt.recipientName}
                  </span>{' '}
                  received a {successReceipt.invoice.itemName} Gift Box to open right now.
                </>
              ) : (
                successReceipt.invoice.itemName
              )}
            </p>

            <div className="mt-4 inline-flex items-center gap-2 rounded-xl border-2 border-[#11131C] bg-[#FFFBEB] px-3.5 py-1.5 dark:border-[#FACC15]/60 dark:bg-[#2B2410]">
              <VcoinLogoIcon className="h-5 w-5" />
              <span className="font-mono text-xs font-extrabold text-[#11131C] tabular-nums dark:text-[#FDE047]">
                Your Balance: {questState.vcoinBalance.toLocaleString()} Vcoin
              </span>
            </div>

            <div className="mt-3 flex items-center justify-between rounded-xl border border-[#11131C]/15 bg-[#D8DCFF]/80 px-3 py-2 text-xs dark:border-[#323958] dark:bg-[#141826]">
              <span className="font-mono text-[11px] font-bold text-[#3B4260] dark:text-[#9CA5CE]">
                {successReceipt.invoice.invoiceId}
              </span>
              <button
                type="button"
                onClick={() =>
                  void handleCopyInvoice(successReceipt.invoice.invoiceId)
                }
                className="inline-flex items-center gap-1 font-bold text-[#4B55F6] dark:text-[#A5AEFF]"
              >
                {copiedInvoice ? (
                  <>
                    <Check className="h-3.5 w-3.5" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    <span>Copy ID</span>
                  </>
                )}
              </button>
            </div>

            <button
              type="button"
              onClick={() => setSuccessReceipt(null)}
              className="ink-btn mt-5 w-full rounded-2xl bg-[#4B55F6] py-3 text-sm font-extrabold text-white"
            >
              Done
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
