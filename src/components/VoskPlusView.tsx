import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUpRight,
  Check,
  CheckCircle2,
  Copy,
  Crown,
  Flame,
  Gift,
  Heart,
  Loader2,
  Lock,
  Menu,
  Minus,
  Palette,
  Receipt,
  Search,
  ShieldCheck,
  Sparkles,
  Tv,
  Upload,
  Users,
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
  onOpenQuests: () => void;
  onOpenPurchaseInvoices?: () => void;
  onOpenMobileSidebar: () => void;
  isRightPanelOpen?: boolean;
  onToggleRightPanel?: () => void;
}

type SectionId = 'home' | 'whats-new' | 'best-of' | 'plans' | 'compare';

const DEMO_PROFILE_CARDS = [
  {
    id: 'violet-nebula',
    label: 'Nebula Pop',
    cardClass:
      'bg-gradient-to-b from-[#4B55F6] via-[#7C3AED] to-[#EC4899] text-white',
    bannerClass: 'bg-gradient-to-r from-[#1E1B4B] via-[#4B55F6] to-[#22D3EE]',
    badgeLabel: 'VOSK+',
  },
  {
    id: 'emerald-mint',
    label: 'Mint Arcade',
    cardClass:
      'bg-gradient-to-b from-[#065F46] via-[#10B981] to-[#A7F3D0] text-[#052E16]',
    bannerClass: 'bg-gradient-to-r from-[#064E3B] to-[#34D399]',
    badgeLabel: 'ARCADE',
  },
  {
    id: 'sunset-peach',
    label: 'Sunset Glow',
    cardClass:
      'bg-gradient-to-b from-[#312E81] via-[#8B5CF6] to-[#FDBA74] text-[#11131C]',
    bannerClass: 'bg-gradient-to-r from-[#1E1B4B] via-[#6D28D9] to-[#FB923C]',
    badgeLabel: 'CREATOR',
  },
];

const COMPARE_ROWS: Array<{
  feature: string;
  basic: boolean | string;
  plus: boolean | string;
}> = [
  { feature: '10,000+ Super Emoji Vault (Chat & Reactions)', basic: true, plus: true },
  { feature: 'Quest Vcoin Rewards Multiplier', basic: `${VOSK_PLUS_QUEST_MULTIPLIER}x`, plus: `${VOSK_PLUS_QUEST_MULTIPLIER}x` },
  { feature: 'Immersive App World Themes (Cyberpunk, Vice VI, Halloween)', basic: false, plus: true },
  { feature: 'Larger file & media uploads', basic: '50 MB', plus: '1 GB' },
  { feature: 'HD Video & 4K Screen Streaming', basic: false, plus: 'Up to 4K 60FPS' },
  { feature: 'Animated Profile Cards & Orbit Crest', basic: 'Core Crest', plus: 'Studio Crest' },
  { feature: 'Custom Soundstage Soundboard', basic: true, plus: true },
  { feature: 'Included Server Boosts', basic: false, plus: '2 Boosts' },
];

const SUPER_REACTION_SEED = [
  { id: 'fire', emoji: '🔥', baseCount: 14, label: 'Hype' },
  { id: 'heart', emoji: '💜', baseCount: 28, label: 'Love' },
  { id: 'zap', emoji: '⚡', baseCount: 9, label: 'Energy' },
  { id: 'crown', emoji: '👑', baseCount: 17, label: 'King' },
];

/** Interactive animated cartoon Vosk Studio explorer mascot (pure SVG + Tailwind motion). */
const AnimatedVoskMascot: React.FC<{ activeTier: VoskPlusTier | null }> = ({
  activeTier,
}) => {
  const [blinking, setBlinking] = useState(false);
  const [turboBurst, setTurboBurst] = useState(false);

  useEffect(() => {
    const id = window.setInterval(() => {
      setBlinking(true);
      window.setTimeout(() => setBlinking(false), 180);
    }, 3900);
    return () => window.clearInterval(id);
  }, []);

  const handleTurbo = () => {
    setTurboBurst(true);
    window.setTimeout(() => setTurboBurst(false), 750);
  };

  return (
    <button
      type="button"
      onClick={handleTurbo}
      title="Click Vosk Explorer for a turbo jetpack boost!"
      aria-label="Interactive animated Vosk+ mascot — click for turbo boost"
      className={`group relative flex h-56 w-56 cursor-pointer items-center justify-center rounded-[28px] border-2 border-[#22D3EE]/45 bg-[#12162A]/90 p-3 shadow-[0_20px_50px_rgba(34,211,238,0.18)] transition-transform duration-300 hover:scale-[1.03] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#22D3EE] sm:h-64 sm:w-64 ${
        turboBurst ? '-translate-y-2 scale-105' : ''
      }`}
    >
      {/* Orbiting glow halo */}
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute inset-4 rounded-full blur-2xl transition-opacity duration-300 ${
          turboBurst
            ? 'bg-[#22D3EE]/45 opacity-100'
            : activeTier === 'plus'
            ? 'bg-[#4B55F6]/35 opacity-85'
            : 'bg-[#22D3EE]/25 opacity-75'
        }`}
      />

      {/* Slow orbiting ring */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-3 animate-[spin_18s_linear_infinite] rounded-full border border-dashed border-[#22D3EE]/35"
      >
        <span className="absolute -top-1.5 left-1/2 h-3 w-3 -translate-x-1/2 rounded-full border border-[#11131C] bg-[#48E58B] shadow-[0_0_8px_#48E58B]" />
        <span className="absolute -bottom-1.5 left-1/2 h-2.5 w-2.5 -translate-x-1/2 rounded-full border border-[#11131C] bg-[#FDE047] shadow-[0_0_8px_#FDE047]" />
      </span>

      {/* Floating Cartoon Vosk Character */}
      <div
        className={`relative z-10 w-44 transition-transform duration-500 sm:w-48 ${
          turboBurst
            ? '-translate-y-2 scale-105'
            : 'animate-[bounce_3.6s_ease-in-out_infinite]'
        }`}
      >
        <svg
          viewBox="0 0 220 220"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="h-full w-full drop-shadow-[0_12px_20px_rgba(0,0,0,0.5)]"
        >
          <defs>
            <linearGradient id="vosk-body-grad" x1="62" y1="54" x2="158" y2="164" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#818CF8" />
              <stop offset="55%" stopColor="#5865F2" />
              <stop offset="100%" stopColor="#4338CA" />
            </linearGradient>
            <linearGradient id="vosk-pack-grad" x1="36" y1="88" x2="64" y2="152" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#22D3EE" />
              <stop offset="100%" stopColor="#0284C7" />
            </linearGradient>
            <linearGradient id="vosk-flame" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#FEF08A" />
              <stop offset="55%" stopColor="#FB923C" />
              <stop offset="100%" stopColor="#F43F5E" />
            </linearGradient>
          </defs>

          {/* Animated Jetpack Thrusters (Left & Right) */}
          <g className={turboBurst ? 'animate-ping' : 'animate-pulse'}>
            <path
              d="M44 150C40 166 44 182 51 190C58 182 62 166 58 150Z"
              fill="url(#vosk-flame)"
            />
            <path
              d="M162 150C158 166 162 182 169 190C176 182 180 166 176 150Z"
              fill="url(#vosk-flame)"
            />
          </g>

          {/* Twin Jetpack Canisters */}
          <rect x="38" y="88" width="24" height="62" rx="11" fill="url(#vosk-pack-grad)" stroke="#11131C" strokeWidth="4" />
          <rect x="158" y="88" width="24" height="62" rx="11" fill="url(#vosk-pack-grad)" stroke="#11131C" strokeWidth="4" />
          <rect x="43" y="96" width="6" height="22" rx="3" fill="#A5F3FC" opacity="0.7" />
          <rect x="163" y="96" width="6" height="22" rx="3" fill="#A5F3FC" opacity="0.7" />

          {/* Antennae */}
          <path d="M84 56L72 32" stroke="#11131C" strokeWidth="5" strokeLinecap="round" />
          <path d="M84 56L72 32" stroke="#818CF8" strokeWidth="2.5" strokeLinecap="round" />
          <circle cx="70" cy="29" r="7" fill="#22D3EE" stroke="#11131C" strokeWidth="3.5" />

          <path d="M136 56L148 32" stroke="#11131C" strokeWidth="5" strokeLinecap="round" />
          <path d="M136 56L148 32" stroke="#818CF8" strokeWidth="2.5" strokeLinecap="round" />
          <circle cx="150" cy="29" r="7" fill="#48E58B" stroke="#11131C" strokeWidth="3.5" />

          {/* Legs */}
          <rect x="82" y="160" width="16" height="22" rx="8" fill="#4338CA" stroke="#11131C" strokeWidth="4" />
          <rect x="122" y="160" width="16" height="22" rx="8" fill="#4338CA" stroke="#11131C" strokeWidth="4" />

          {/* Main Rounded Blob Body */}
          <rect x="54" y="52" width="112" height="114" rx="54" fill="url(#vosk-body-grad)" stroke="#11131C" strokeWidth="5" />
          {/* Glossy highlight */}
          <path d="M76 68C86 60 100 58 114 60" stroke="#C7D2FE" strokeWidth="4.5" strokeLinecap="round" opacity="0.75" />

          {/* Headphones */}
          <path d="M56 96C56 54 164 54 164 96" stroke="#11131C" strokeWidth="8" strokeLinecap="round" />
          <path d="M56 96C56 54 164 54 164 96" stroke="#22D3EE" strokeWidth="4" strokeLinecap="round" />
          <rect x="42" y="88" width="18" height="36" rx="9" fill="#48E58B" stroke="#11131C" strokeWidth="4" />
          <rect x="160" y="88" width="18" height="36" rx="9" fill="#48E58B" stroke="#11131C" strokeWidth="4" />

          {/* Chest Vosk+ Orbit Crest */}
          <circle cx="110" cy="144" r="11" fill="#11131C" />
          <path d="M110 136L112.4 141.6L118 144L112.4 146.4L110 152L107.6 146.4L102 144L107.6 141.6Z" fill="#22D3EE" />

          {/* Eyes (Blink animation) */}
          {blinking ? (
            <>
              <path d="M81 102H97" stroke="#11131C" strokeWidth="4.5" strokeLinecap="round" />
              <path d="M123 102H139" stroke="#11131C" strokeWidth="4.5" strokeLinecap="round" />
            </>
          ) : (
            <>
              <circle cx="89" cy="102" r="10.5" fill="#FFFFFF" stroke="#11131C" strokeWidth="3.5" />
              <circle cx="91" cy="102" r="5" fill="#11131C" />
              <circle cx="93" cy="99" r="2" fill="#FFFFFF" />

              <circle cx="131" cy="102" r="10.5" fill="#FFFFFF" stroke="#11131C" strokeWidth="3.5" />
              <circle cx="133" cy="102" r="5" fill="#11131C" />
              <circle cx="135" cy="99" r="2" fill="#FFFFFF" />
            </>
          )}

          {/* Cheeks & Happy Smile */}
          <ellipse cx="75" cy="115" rx="5" ry="3" fill="#F472B6" opacity="0.65" />
          <ellipse cx="145" cy="115" rx="5" ry="3" fill="#F472B6" opacity="0.65" />
          <path d="M97 117C102 126 118 126 123 117Z" fill="#11131C" />
          <path d="M103 121C107 124 113 124 117 121" stroke="#FB7185" strokeWidth="3" strokeLinecap="round" />

          {/* Waving Right Arm */}
          <path
            d="M164 118C178 110 189 96 191 84"
            stroke="#11131C"
            strokeWidth="12"
            strokeLinecap="round"
          />
          <path
            d="M164 118C178 110 189 96 191 84"
            stroke="#6366F1"
            strokeWidth="6"
            strokeLinecap="round"
          />
          <circle cx="192" cy="82" r="7" fill="#A5B4FC" stroke="#11131C" strokeWidth="3.5" />
        </svg>
      </div>

      {/* Interactive status pill */}
      <span className="absolute bottom-2.5 rounded-full border border-[#22D3EE]/50 bg-[#0D101D]/90 px-2.5 py-0.5 font-mono text-[9px] font-extrabold tracking-wider text-[#22D3EE] uppercase">
        {turboBurst
          ? 'TURBO ENGAGED!'
          : activeTier
          ? 'STUDIO ACTIVE'
          : 'TAP FOR BOOST'}
      </span>
    </button>
  );
};

export const VoskPlusView: React.FC<VoskPlusViewProps> = ({
  selfMember,
  questState,
  giftRecipients = [],
  onSubscribeVoskPlus,
  onGiftVoskPlus,
  onApplyThemePreset,
  onOpenShop,
  onOpenQuests,
  onOpenPurchaseInvoices,
  onOpenMobileSidebar,
}) => {
  const [activeNav, setActiveNav] = useState<SectionId>('home');
  const [billing, setBilling] = useState<VoskPlusBilling>('monthly');
  const [selectedDemoCardId, setSelectedDemoCardId] = useState<string>(
    DEMO_PROFILE_CARDS[0].id
  );
  const [selectedThemeId, setSelectedThemeId] = useState<AppWorldThemeId>(() => {
    const saved = questState.voskPlus?.themeAccent;
    return isValidAppWorldThemeId(saved) ? saved : getSavedAppWorldTheme();
  });
  const [themeFeedback, setThemeFeedback] = useState<string | null>(null);
  const [superReactions, setSuperReactions] = useState<Record<string, boolean>>({});
  const [streamDemoPlaying, setStreamDemoPlaying] = useState(true);
  const [previewSuperEmojis, setPreviewSuperEmojis] = useState<SuperEmojiItem[]>([]);

  // Purchase / Gift Checkout Modal State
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
    home: null,
    'whats-new': null,
    'best-of': null,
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

  // Keep selected world theme in sync with questState
  useEffect(() => {
    const saved = questState.voskPlus?.themeAccent;
    if (isValidAppWorldThemeId(saved)) {
      setSelectedThemeId(saved);
    }
  }, [questState.voskPlus?.themeAccent]);

  // Fetch a live strip from the 10,000+ Super Emojis catalog for Best of Vosk+
  useEffect(() => {
    let cancelled = false;
    fetch('/api/custom-emojis?limit=12&sort=animated')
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

  const selectedDemoCard =
    DEMO_PROFILE_CARDS.find((c) => c.id === selectedDemoCardId) ??
    DEMO_PROFILE_CARDS[0];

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

  const openSelfCheckout = (
    tier: VoskPlusTier,
    nextBilling: VoskPlusBilling = billing
  ) => {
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
    nextBilling: VoskPlusBilling = billing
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
        `You need ${shortfall.toLocaleString()} more Vcoin. Complete Daily or Voice quests to top up!`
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
            ? `Gift: ${plan.name} (${checkoutState.billing === 'yearly' ? '1 Year' : '1 Month'}) → ${selectedRecipient.displayName}`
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
        `${theme.name} is an exclusive Vosk+ World Theme. Subscribe to Vosk+ below to transform the entire app!`
      );
      scrollToSection('plans');
      return;
    }
    setSelectedThemeId(theme.id);
    onApplyThemePreset(theme);
    setThemeFeedback(
      theme.id === 'default'
        ? 'Restored Voskchat Classic look.'
        : `Activated ${theme.name} World Theme across the entire Voskchat app!`
    );
  };

  const basicQuote = getVoskPlusUpgradePrice(questState.voskPlus, 'basic', billing);
  const plusQuote = getVoskPlusUpgradePrice(questState.voskPlus, 'plus', billing);

  return (
    <div className="flex h-full min-w-0 flex-1 flex-col bg-[#141728] text-[#F1F4FF]">
      {/* Sticky Vosk+ Studio Header (no Active Now panel toggle) */}
      <header className="flex h-16 shrink-0 items-center justify-between gap-3 border-b-2 border-[#262D4D] bg-[#101322] px-3 sm:px-5">
        <div className="flex min-w-0 items-center gap-2.5">
          <button
            type="button"
            onClick={onOpenMobileSidebar}
            aria-label="Open navigation"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#353D5E] bg-[#1E2336] text-[#F1F4FF] md:hidden"
          >
            <Menu className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={() => scrollToSection('home')}
            className="flex shrink-0 items-center gap-2 rounded-lg px-1 py-1 text-left hover:bg-white/5"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-xl border border-[#22D3EE]/50 bg-gradient-to-br from-[#4B55F6] via-[#6D28D9] to-[#22D3EE] text-white shadow-[0_2px_12px_rgba(34,211,238,0.3)]">
              <VoskPlusIcon className="h-4.5 w-4.5" />
            </span>
            <div className="leading-none">
              <span className="block font-display text-base font-extrabold tracking-tight text-white">
                Vosk+
              </span>
              <span className="hidden font-mono text-[9px] font-bold tracking-widest text-[#22D3EE] uppercase sm:block">
                Studio Pass
              </span>
            </div>
          </button>

          {/* Top Navigation Tabs */}
          <nav
            aria-label="Vosk+ sections"
            className="hidden items-center gap-1 pl-2 md:flex"
          >
            {(
              [
                { id: 'home', label: 'Studio' },
                { id: 'whats-new', label: 'World Themes' },
                { id: 'best-of', label: '10K+ Perks' },
                { id: 'plans', label: 'Plans' },
                { id: 'compare', label: 'Compare' },
              ] as const
            ).map((item) => {
              const active = activeNav === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => scrollToSection(item.id)}
                  className={`relative rounded-lg px-2.5 py-1.5 text-xs font-extrabold transition-colors ${
                    active
                      ? 'bg-[#22D3EE]/12 text-[#22D3EE]'
                      : 'text-[#B8C1E6] hover:bg-white/5 hover:text-white'
                  }`}
                >
                  {item.label}
                  {active && (
                    <span className="absolute inset-x-2.5 bottom-0.5 h-0.5 rounded-full bg-[#22D3EE]" />
                  )}
                </button>
              );
            })}
          </nav>
        </div>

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
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#22D3EE]/40 bg-gradient-to-r from-[#4B55F6] to-[#06B6D4] px-3 py-1.5 text-xs font-extrabold text-white shadow-[0_4px_14px_rgba(34,211,238,0.28)] transition-transform hover:-translate-y-0.5"
          >
            <Gift className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Gift Vosk+</span>
            <span className="sm:hidden">Gift</span>
          </button>
        </div>
      </header>

      {/* Scrollable Vosk+ Canvas */}
      <div
        ref={scrollContainerRef}
        className="flex-1 overflow-y-auto scroll-smooth"
      >
        <div className="mx-auto max-w-6xl space-y-12 px-4 py-6 sm:px-8 sm:py-8">
          {/* 1. HERO STUDIO CARD (Uniquely Voskchat + Animated Mascot + No Infinite Rebuy) */}
          <section
            ref={(el) => {
              sectionRefs.current.home = el;
            }}
            aria-label="Vosk+ Hero"
            className="relative overflow-hidden rounded-[30px] border-2 border-[#323A66] bg-gradient-to-br from-[#10142A] via-[#1B1F4A] to-[#0E2942] p-6 shadow-[0_24px_60px_rgba(0,0,0,0.55)] sm:p-10"
          >
            {/* Subtle cyber grid & radial accent glows */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full bg-[#22D3EE]/15 blur-3xl"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -bottom-24 left-12 h-72 w-72 rounded-full bg-[#4B55F6]/25 blur-3xl"
            />

            <div className="relative z-10 grid grid-cols-1 items-center gap-8 lg:grid-cols-12">
              <div className="space-y-5 lg:col-span-7">
                <div className="inline-flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-[#22D3EE]/40 bg-[#22D3EE]/10 px-3 py-1 font-mono text-[10px] font-extrabold tracking-widest text-[#22D3EE] uppercase">
                    <Sparkles className="h-3 w-3" />
                    Voskchat Studio Pass
                  </span>
                  {activeTier && (
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-[#48E58B]/50 bg-[#48E58B]/15 px-3 py-1 font-mono text-[10px] font-extrabold text-[#48E58B] uppercase">
                      <CheckCircle2 className="h-3 w-3" />
                      Active · {activePlan?.name}
                    </span>
                  )}
                </div>

                <h1 className="font-display text-3xl font-extrabold tracking-tight text-white sm:text-5xl sm:leading-[1.05]">
                  Level Up Your World{' '}
                  <span className="bg-gradient-to-r from-[#22D3EE] via-[#818CF8] to-[#48E58B] bg-clip-text text-transparent">
                    with Vosk+
                  </span>
                </h1>

                <p className="max-w-xl text-sm font-medium leading-relaxed text-[#CBD3F2] sm:text-base">
                  Transform the entire Voskchat interface with{' '}
                  <span className="font-extrabold text-[#22D3EE]">
                    exclusive World Themes
                  </span>{' '}
                  (Cyberpunk, Vice VI, Halloween), unlock the{' '}
                  <span className="font-extrabold text-[#FDE047]">
                    10,000+ Super Emoji Vault
                  </span>
                  , and earn{' '}
                  <span className="font-extrabold text-[#48E58B]">
                    {VOSK_PLUS_QUEST_MULTIPLIER}x Vcoin
                  </span>{' '}
                  from every quest.
                </p>

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  {activeTier === 'plus' ? (
                    <button
                      type="button"
                      onClick={() => scrollToSection('whats-new')}
                      className="inline-flex items-center gap-2 rounded-2xl border-2 border-[#11131C] bg-[#48E58B] px-5 py-3 text-sm font-extrabold text-[#11131C] shadow-[0_8px_24px_rgba(72,229,139,0.28)] transition-transform hover:-translate-y-0.5"
                    >
                      <Palette className="h-4 w-4" />
                      <span>Customize World Theme</span>
                    </button>
                  ) : activeTier === 'basic' ? (
                    <button
                      type="button"
                      onClick={() => openSelfCheckout('plus', billing)}
                      className="inline-flex items-center gap-2 rounded-2xl border-2 border-[#11131C] bg-white px-5 py-3 text-sm font-extrabold text-[#11131C] shadow-[0_8px_24px_rgba(255,255,255,0.18)] transition-transform hover:-translate-y-0.5"
                    >
                      <Zap className="h-4 w-4 text-[#4B55F6]" />
                      <span>
                        Upgrade to Vosk+ ({plusQuote.price.toLocaleString()} Vcoin)
                      </span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => openSelfCheckout('plus', billing)}
                      className="inline-flex items-center gap-2 rounded-2xl border-2 border-[#11131C] bg-white px-5 py-3 text-sm font-extrabold text-[#11131C] shadow-[0_8px_24px_rgba(255,255,255,0.18)] transition-transform hover:-translate-y-0.5"
                    >
                      <VoskPlusIcon className="h-4 w-4 text-[#4B55F6]" />
                      <span>Subscribe to Vosk+</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => openGiftCheckout('plus', 'monthly')}
                    className="inline-flex items-center gap-2 rounded-2xl border-2 border-[#22D3EE]/50 bg-[#22D3EE]/12 px-5 py-3 text-sm font-extrabold text-white transition-transform hover:-translate-y-0.5 hover:bg-[#22D3EE]/20"
                  >
                    <Gift className="h-4 w-4 text-[#22D3EE]" />
                    <span>Gift Vosk+</span>
                  </button>
                </div>

                {/* Active Subscription Status Banner */}
                {activeSub && activePlan ? (
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#48E58B]/40 bg-[#0D1326]/90 px-4 py-3">
                    <div className="flex items-center gap-3">
                      <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#22D3EE]/40 bg-gradient-to-br from-[#4B55F6] to-[#22D3EE] text-white">
                        <VoskPlusIcon className="h-5 w-5" />
                      </span>
                      <div>
                        <div className="flex items-center gap-2">
                          <p className="text-sm font-extrabold text-white">
                            {activePlan.name} Active
                          </p>
                          <VoskPlusBadge tier={activeTier} size="xs" />
                        </div>
                        <p className="font-mono text-[11px] font-semibold text-[#A5B4FC]">
                          {daysRemaining} days left · Renews {renewDateLabel} ·{' '}
                          {VOSK_PLUS_QUEST_MULTIPLIER}x Quest Vcoin active
                        </p>
                      </div>
                    </div>

                    {onOpenPurchaseInvoices && (
                      <button
                        type="button"
                        onClick={onOpenPurchaseInvoices}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/10 px-3 py-1.5 text-xs font-bold text-white hover:bg-white/15"
                      >
                        <Receipt className="h-3.5 w-3.5 text-[#48E58B]" />
                        <span>Invoices</span>
                      </button>
                    )}
                  </div>
                ) : (
                  <p className="font-mono text-xs font-bold text-[#9CA5CE]">
                    Plans start at{' '}
                    <span className="text-[#FDE047]">
                      {VOSK_PLUS_PLANS.basic.monthlyPrice.toLocaleString()} Vcoin/mo
                    </span>{' '}
                    · Paid with in-app Vcoin
                  </p>
                )}
              </div>

              {/* Right Column: Interactive Animated Mascot + Quick Studio Badges */}
              <div className="flex flex-col items-center justify-center gap-3 lg:col-span-5">
                <AnimatedVoskMascot activeTier={activeTier} />
                <div className="flex flex-wrap items-center justify-center gap-2 text-[11px] font-bold text-[#CBD3F2]">
                  <span className="rounded-lg border border-white/10 bg-[#0D101D]/80 px-2.5 py-1">
                    🌍 5 World Themes
                  </span>
                  <span className="rounded-lg border border-white/10 bg-[#0D101D]/80 px-2.5 py-1">
                    ⚡ 10,000+ Super Emojis
                  </span>
                </div>
              </div>
            </div>
          </section>

          {/* 2. IMMERSIVE WORLD THEME STUDIO (Subscriber-Only App-Wide Worlds) */}
          <section
            ref={(el) => {
              sectionRefs.current['whats-new'] = el;
            }}
            aria-label="Vosk+ World Theme Studio"
            className="space-y-5"
          >
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="font-display text-2xl font-extrabold text-white sm:text-3xl">
                    Vosk+ World Themes
                  </h2>
                  <span className="rounded-lg border border-[#22D3EE]/50 bg-[#22D3EE]/15 px-2.5 py-0.5 font-mono text-[10px] font-extrabold text-[#22D3EE] uppercase">
                    Full App Transform
                  </span>
                </div>
                <p className="mt-1 text-xs font-medium text-[#9CA5CE] sm:text-sm">
                  Not just a recolor — transform the whole app atmosphere with animated overlays, HUDs, and custom palettes.{' '}
                  <span className="font-bold text-[#48E58B]">
                    Exclusive to active Vosk+ subscribers.
                  </span>
                </p>
              </div>

              {!activeTier && (
                <button
                  type="button"
                  onClick={() => openSelfCheckout('plus', billing)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#22D3EE]/50 bg-[#22D3EE]/15 px-3.5 py-2 text-xs font-extrabold text-[#22D3EE] hover:bg-[#22D3EE]/25"
                >
                  <Lock className="h-3.5 w-3.5" />
                  <span>Unlock All Worlds with Vosk+</span>
                </button>
              )}
            </div>

            {themeFeedback && (
              <div
                role="status"
                className="flex items-center justify-between gap-3 rounded-2xl border border-[#22D3EE]/45 bg-[#12263A] px-4 py-2.5 text-xs font-bold text-[#A5F3FC]"
              >
                <span>{themeFeedback}</span>
                <button
                  type="button"
                  onClick={() => setThemeFeedback(null)}
                  aria-label="Dismiss theme notice"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            )}

            <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
              {/* World Theme Cards Grid (unclipped labels!) */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:col-span-7">
                {VOSK_PLUS_THEMES.map((theme) => {
                  const isActive = selectedThemeId === theme.id;
                  const locked = theme.requiresVoskPlus && !activeTier;
                  return (
                    <button
                      key={theme.id}
                      type="button"
                      onClick={() => handleSelectWorldTheme(theme)}
                      className={`group flex flex-col justify-between rounded-2xl border-2 p-4 text-left transition-all hover:-translate-y-0.5 ${
                        isActive
                          ? 'border-[#22D3EE] bg-[#1D254A] shadow-[0_10px_28px_rgba(34,211,238,0.22)]'
                          : 'border-[#2B3358] bg-[#1A1F36] hover:border-[#6366F1]'
                      }`}
                    >
                      <div>
                        {/* Mini Atmospheric Preview Header */}
                        <div
                          className={`relative mb-3 flex h-16 items-center justify-between overflow-hidden rounded-xl border border-white/10 bg-gradient-to-r p-2.5 ${theme.previewAtmosphereClass}`}
                        >
                          <div className="flex items-center gap-1.5">
                            {theme.swatchClasses.map((swatch, idx) => (
                              <span
                                key={idx}
                                className={`h-5 w-5 rounded-full border border-white/40 shadow ${swatch}`}
                              />
                            ))}
                          </div>
                          <span
                            className={`rounded-md px-2 py-0.5 font-mono text-[9px] font-extrabold uppercase ${
                              isActive
                                ? 'bg-[#48E58B] text-[#11131C]'
                                : locked
                                ? 'bg-black/65 text-[#FDE047]'
                                : 'bg-white/15 text-white'
                            }`}
                          >
                            {isActive ? 'ACTIVE' : theme.badgeText}
                          </span>
                        </div>

                        <div className="flex items-center justify-between gap-2">
                          <h3 className="font-display text-sm font-extrabold text-white">
                            {theme.name}
                          </h3>
                          {locked && (
                            <Lock className="h-3.5 w-3.5 shrink-0 text-[#FDE047]" />
                          )}
                        </div>
                        <p className="mt-1 text-xs font-medium leading-snug text-[#9CA5CE]">
                          {theme.subtitle}
                        </p>
                      </div>

                      <div className="mt-3 flex items-center justify-between border-t border-white/10 pt-2.5 text-[11px] font-extrabold">
                        <span
                          className={
                            isActive
                              ? 'text-[#48E58B]'
                              : locked
                              ? 'text-[#FDE047]'
                              : 'text-[#22D3EE]'
                          }
                        >
                          {isActive
                            ? 'Applied across Voskchat'
                            : locked
                            ? 'Requires Vosk+ Plan'
                            : 'Click to activate'}
                        </span>
                        <ArrowUpRight className="h-3.5 w-3.5 opacity-75 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Right Column: Live Interactive Mini World Mockup */}
              <div className="flex flex-col justify-between rounded-3xl border-2 border-[#2B3358] bg-[#1A1F36] p-5 lg:col-span-5">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[10px] font-extrabold tracking-wider text-[#22D3EE] uppercase">
                      Live World Preview
                    </span>
                    <span className="rounded-md bg-white/10 px-2 py-0.5 font-mono text-[10px] font-extrabold text-white">
                      {selectedTheme.name}
                    </span>
                  </div>

                  {/* Mini App Window Mockup */}
                  <div
                    className={`mt-3 overflow-hidden rounded-2xl border-2 border-white/15 bg-gradient-to-br p-3 shadow-2xl ${selectedTheme.previewAtmosphereClass}`}
                  >
                    <div className="flex h-44 overflow-hidden rounded-xl border border-white/15">
                      <div
                        className={`flex w-24 shrink-0 flex-col justify-between p-2.5 ${selectedTheme.sidebarClass}`}
                      >
                        <div className="space-y-1.5">
                          <div className="truncate font-display text-[10px] font-extrabold opacity-95">
                            Voskchat
                          </div>
                          <div className={`rounded px-1.5 py-0.5 text-[9px] font-extrabold ${selectedTheme.accentClass}`}>
                            # general
                          </div>
                          <div className="rounded px-1.5 py-0.5 text-[9px] font-semibold opacity-75">
                            🔊 lounge
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <DecoratedAvatar
                            src={selfMember.avatar}
                            alt={selfMember.displayName}
                            decorationId={selfMember.avatarDecoration}
                            sizeClass="h-5 w-5"
                          />
                          <span className="truncate text-[9px] font-bold">
                            {selfMember.displayName}
                          </span>
                        </div>
                      </div>

                      <div
                        className={`flex min-w-0 flex-1 flex-col justify-between p-3 ${selectedTheme.chatClass}`}
                      >
                        <div className="space-y-2">
                          <div className="flex items-center gap-1.5 border-b border-white/10 pb-1.5">
                            <span className="text-[11px] font-extrabold">
                              # general
                            </span>
                            <VoskPlusBadge tier={activeTier ?? 'plus'} size="xs" />
                          </div>
                          <div className="rounded-xl bg-black/25 p-2">
                            <p className="text-[10px] font-bold">
                              {selfMember.displayName}
                            </p>
                            <p className="mt-0.5 text-[10px] opacity-85">
                              Cruising in {selectedTheme.name} mode 🚀
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center justify-between rounded-lg bg-black/25 px-2.5 py-1.5 text-[10px] opacity-85">
                          <span>Message #general...</span>
                          <span>⚡</span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="mt-4 space-y-2">
                  <p className="text-xs font-medium leading-relaxed text-[#B8C1E6]">
                    {selectedTheme.requiresVoskPlus && !activeTier
                      ? `Previewing ${selectedTheme.name}. Unlock any Vosk+ plan to apply this entire atmospheric world across channels, DMs, and sidebars.`
                      : `Ready to equip ${selectedTheme.name} across all channels, DMs, voice lounges, and sidebars.`}
                  </p>
                  <button
                    type="button"
                    onClick={() => handleSelectWorldTheme(selectedTheme)}
                    className={`flex w-full items-center justify-center gap-2 rounded-xl py-2.5 text-xs font-extrabold transition-transform hover:-translate-y-0.5 ${
                      selectedTheme.requiresVoskPlus && !activeTier
                        ? 'bg-gradient-to-r from-[#4B55F6] to-[#22D3EE] text-white'
                        : 'bg-[#48E58B] text-[#11131C]'
                    }`}
                  >
                    {selectedTheme.requiresVoskPlus && !activeTier ? (
                      <>
                        <Lock className="h-3.5 w-3.5" />
                        <span>Unlock {selectedTheme.name} with Vosk+</span>
                      </>
                    ) : (
                      <>
                        <Palette className="h-3.5 w-3.5" />
                        <span>Activate {selectedTheme.name} Across App</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>

            {/* Style Studio Card (Unclipped labels + interactive live profile card) */}
            <div className="grid grid-cols-1 items-center gap-6 rounded-3xl border-2 border-[#2B3358] bg-[#1A1F36] p-6 lg:grid-cols-12">
              <div className="space-y-4 lg:col-span-5">
                <span className="inline-flex items-center gap-1 rounded-full border border-[#A78BFA]/40 bg-[#A78BFA]/15 px-2.5 py-0.5 font-mono text-[10px] font-extrabold text-[#C4B5FD] uppercase">
                  <Crown className="h-3 w-3" />
                  Style Studio
                </span>
                <h3 className="font-display text-2xl font-extrabold text-white">
                  Show off your style
                </h3>
                <p className="text-xs font-medium leading-relaxed text-[#CBD3F2] sm:text-sm">
                  Pair animated avatar decorations, vibrant profile gradients,
                  and your glowing Vosk+ Orbit Crest in every server and DM.
                </p>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={onOpenShop}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-white px-4 py-2 text-xs font-extrabold text-[#11131C] hover:bg-[#E2E8F0]"
                  >
                    <span>Open Avatar Shop</span>
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </button>
                  {DEMO_PROFILE_CARDS.map((card) => (
                    <button
                      key={card.id}
                      type="button"
                      onClick={() => setSelectedDemoCardId(card.id)}
                      className={`rounded-xl border px-3 py-1.5 text-xs font-bold transition-colors ${
                        selectedDemoCardId === card.id
                          ? 'border-[#22D3EE] bg-[#4B55F6] text-white'
                          : 'border-white/15 bg-[#12162A] text-[#CBD3F2] hover:bg-[#242A4A]'
                      }`}
                    >
                      {card.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Unclipped spacious preview cards */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-12 lg:col-span-7">
                <div className="flex flex-col gap-2.5 sm:col-span-5">
                  {DEMO_PROFILE_CARDS.map((card) => {
                    const selected = card.id === selectedDemoCardId;
                    return (
                      <button
                        key={card.id}
                        type="button"
                        onClick={() => setSelectedDemoCardId(card.id)}
                        className={`flex items-center justify-between rounded-2xl border-2 px-4 py-3 text-left transition-all ${
                          card.cardClass
                        } ${
                          selected
                            ? 'border-white shadow-[0_8px_24px_rgba(255,255,255,0.2)]'
                            : 'border-black/25 opacity-85 hover:opacity-100'
                        }`}
                      >
                        <div>
                          <p className="font-display text-sm font-extrabold">
                            {card.label}
                          </p>
                          <p className="font-mono text-[10px] font-extrabold opacity-85">
                            {card.badgeLabel} EDITION
                          </p>
                        </div>
                        <span className="flex h-7 w-7 items-center justify-center rounded-full border-2 border-white/75 bg-black/20">
                          {selected && <Check className="h-3.5 w-3.5" />}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <div
                  className={`overflow-hidden rounded-2xl border-2 border-white/25 shadow-2xl sm:col-span-7 ${selectedDemoCard.cardClass}`}
                >
                  <div className={`h-16 ${selectedDemoCard.bannerClass}`} />
                  <div className="p-4">
                    <div className="-mt-10 mb-2">
                      <DecoratedAvatar
                        src={selfMember.avatar}
                        alt={selfMember.displayName}
                        decorationId={selfMember.avatarDecoration}
                        sizeClass="h-16 w-16"
                        imgClassName="border-[3px] border-[#141728] bg-[#1E2336]"
                      />
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-display text-base font-extrabold">
                        {selfMember.displayName}
                      </span>
                      <VoskPlusBadge tier={activeTier ?? 'plus'} size="xs" />
                      <HubRoleBadge
                        role={selfMember.hubRole}
                        isOwner={selfMember.isOwner}
                        size="xs"
                      />
                    </div>
                    <p className="font-mono text-xs font-bold opacity-80">
                      @{selfMember.username}
                    </p>
                    <div className="mt-3 rounded-xl bg-black/20 px-3 py-2 text-xs font-semibold backdrop-blur-sm">
                      {selfMember.customStatus || 'Customizing in Vosk+ Studio'}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* 3. BEST OF VOSK+ PERKS GRID (Includes live 10,000+ Super Emoji Vault showcase!) */}
          <section
            ref={(el) => {
              sectionRefs.current['best-of'] = el;
            }}
            aria-label="Best of Vosk+"
            className="space-y-5"
          >
            <div>
              <h2 className="font-display text-2xl font-extrabold text-white sm:text-3xl">
                Best of Vosk+
              </h2>
              <p className="mt-1 text-xs font-medium text-[#9CA5CE] sm:text-sm">
                Everything built to power up your chats, voice rooms, Vcoin wallet, and profile.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
              {/* Card 1: 10,000+ Super Emoji Vault + Super Reactions */}
              <div className="flex flex-col justify-between rounded-3xl border-2 border-[#2B3358] bg-[#1A1F36] p-6">
                <div>
                  <div className="rounded-2xl border border-white/10 bg-[#111526] p-4">
                    <div className="mb-3 flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-extrabold tracking-wider text-[#22D3EE] uppercase">
                        <Zap className="h-3.5 w-3.5" />
                        Live 10,000+ Super Emoji Vault
                      </span>
                      <span className="rounded-md bg-[#48E58B]/15 px-2 py-0.5 font-mono text-[10px] font-extrabold text-[#48E58B]">
                        CHAT + REACTIONS
                      </span>
                    </div>

                    <div className="grid grid-cols-6 gap-2">
                      {previewSuperEmojis.length > 0
                        ? previewSuperEmojis.slice(0, 12).map((em) => (
                            <div
                              key={em.id}
                              title={`:${em.name}:`}
                              className="flex h-11 items-center justify-center rounded-xl border border-white/10 bg-[#1A1F36] p-1.5"
                            >
                              <img
                                src={em.url}
                                alt={`:${em.name}:`}
                                loading="lazy"
                                referrerPolicy="no-referrer"
                                className="h-7 w-7 object-contain"
                              />
                            </div>
                          ))
                        : ['🔥', '💜', '⚡', '👑', '🚀', '🥳', '💎', '🎮', '🌈', '✨', '🎧', '💀'].map(
                            (fallback, idx) => (
                              <div
                                key={idx}
                                className="flex h-11 items-center justify-center rounded-xl border border-white/10 bg-[#1A1F36] text-lg"
                              >
                                {fallback}
                              </div>
                            )
                          )}
                    </div>
                  </div>

                  <h3 className="mt-4 font-display text-lg font-extrabold text-white">
                    10,000+ Super Emojis &amp; Reactions
                  </h3>
                  <p className="mt-1 text-xs font-medium leading-relaxed text-[#B8C1E6]">
                    Browse and drop over 10,000 animated and custom Super Emojis directly inside any chat message or message reaction from the emoji picker.
                  </p>
                </div>

                <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-white/10 pt-4">
                  <span className="text-[11px] font-bold text-[#9CA5CE]">
                    Try Super Reactions:
                  </span>
                  {SUPER_REACTION_SEED.map((rx) => {
                    const active = Boolean(superReactions[rx.id]);
                    return (
                      <button
                        key={rx.id}
                        type="button"
                        onClick={() =>
                          setSuperReactions((prev) => ({
                            ...prev,
                            [rx.id]: !prev[rx.id],
                          }))
                        }
                        className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-xs font-extrabold transition-transform hover:-translate-y-0.5 ${
                          active
                            ? 'border-[#22D3EE] bg-[#4B55F6] text-white'
                            : 'border-white/15 bg-[#12162A] text-[#CBD3F2]'
                        }`}
                      >
                        <span>{rx.emoji}</span>
                        <span className="font-mono text-[11px] tabular-nums">
                          {rx.baseCount + (active ? 1 : 0)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Card 2: 4K 60FPS Soundstage & Screen Streaming */}
              <div className="flex flex-col justify-between rounded-3xl border-2 border-[#2B3358] bg-[#1A1F36] p-6">
                <div>
                  <div className="relative flex h-44 flex-col justify-between overflow-hidden rounded-2xl border border-white/10 bg-gradient-to-br from-[#0F172A] via-[#1E1B4B] to-[#064E3B] p-4">
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-[#F43F5E]/50 bg-[#F43F5E]/20 px-2.5 py-0.5 font-mono text-[10px] font-extrabold text-[#FDA4AF]">
                        <span
                          className={`h-2 w-2 rounded-full bg-[#F43F5E] ${
                            streamDemoPlaying ? 'animate-ping' : ''
                          }`}
                        />
                        4K · 60 FPS LIVE
                      </span>
                      <button
                        type="button"
                        onClick={() => setStreamDemoPlaying((v) => !v)}
                        className="rounded-lg border border-white/15 bg-black/40 px-2.5 py-1 font-mono text-[10px] font-extrabold text-white hover:bg-black/60"
                      >
                        {streamDemoPlaying ? 'Pause Demo' : 'Play Demo'}
                      </button>
                    </div>

                    <div className="flex items-center justify-center gap-3">
                      <Tv className="h-10 w-10 text-[#22D3EE]" />
                      <div>
                        <p className="font-display text-sm font-extrabold text-white">
                          Ultra-Crisp Screen Share
                        </p>
                        <p className="font-mono text-[11px] font-semibold text-[#A5F3FC]">
                          Zero-blur gameplay &amp; studio audio relay
                        </p>
                      </div>
                    </div>

                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/15">
                      <div
                        className={`h-full rounded-full bg-gradient-to-r from-[#22D3EE] to-[#48E58B] transition-all duration-700 ${
                          streamDemoPlaying ? 'w-11/12' : 'w-1/2'
                        }`}
                      />
                    </div>
                  </div>

                  <h3 className="mt-4 font-display text-lg font-extrabold text-white">
                    Stream in crisp 4K 60FPS
                  </h3>
                  <p className="mt-1 text-xs font-medium leading-relaxed text-[#B8C1E6]">
                    Share games, movies, or code reviews in voice rooms with high-bitrate video and studio audio fidelity.
                  </p>
                </div>
              </div>

              {/* Card 3: 1.2x Quest Vcoin Booster */}
              <div className="flex items-center justify-between gap-4 rounded-3xl border-2 border-[#2B3358] bg-[#1A1F36] p-6">
                <div className="space-y-2">
                  <span className="inline-flex items-center gap-1 rounded-full border border-[#FACC15]/40 bg-[#FACC15]/15 px-2.5 py-0.5 font-mono text-[10px] font-extrabold text-[#FDE047] uppercase">
                    <Flame className="h-3 w-3" />
                    {VOSK_PLUS_QUEST_MULTIPLIER}x Vcoin Boost
                  </span>
                  <h3 className="font-display text-lg font-extrabold text-white">
                    Earn {VOSK_PLUS_QUEST_MULTIPLIER}x Vcoin on Quests
                  </h3>
                  <p className="text-xs font-medium leading-relaxed text-[#B8C1E6]">
                    Active subscribers automatically receive 240 Vcoin on Daily Check-In (instead of 200) and 120 Vcoin on Voice Hangouts (instead of 100).
                  </p>
                </div>
                <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border-2 border-[#FACC15]/50 bg-[#2B2410]">
                  <VcoinLogoIcon className="h-10 w-10" />
                </div>
              </div>

              {/* Card 4: 1 GB Large File Vault */}
              <div className="flex items-center justify-between gap-4 rounded-3xl border-2 border-[#2B3358] bg-[#1A1F36] p-6">
                <div className="space-y-2">
                  <span className="inline-flex items-center gap-1 rounded-full border border-[#48E58B]/40 bg-[#48E58B]/15 px-2.5 py-0.5 font-mono text-[10px] font-extrabold text-[#48E58B] uppercase">
                    <Upload className="h-3 w-3" />
                    Big File Uploads
                  </span>
                  <h3 className="font-display text-lg font-extrabold text-white">
                    Share up to 1 GB in any channel
                  </h3>
                  <p className="text-xs font-medium leading-relaxed text-[#B8C1E6]">
                    Drop full-length clips, lossless audio tracks, and design bundles anywhere without splitting files.
                  </p>
                </div>
                <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border-2 border-[#48E58B]/45 bg-[#103227] text-[#48E58B]">
                  <Upload className="h-7 w-7" />
                </div>
              </div>
            </div>
          </section>

          {/* 4. PLANS SECTION (No Infinite Re-Buy!) */}
          <section
            ref={(el) => {
              sectionRefs.current.plans = el;
            }}
            aria-label="Vosk+ Plans"
            className="space-y-6"
          >
            <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
              <div>
                <h2 className="font-display text-2xl font-extrabold text-white sm:text-3xl">
                  Pick the Plan That Fits You
                </h2>
                <p className="mt-1 text-xs font-medium text-[#9CA5CE] sm:text-sm">
                  Plans are paid with Vcoin. Already subscribed? Your active tier locks automatically so you never double-buy.
                </p>
              </div>

              {/* Billing Toggle */}
              <div className="inline-flex items-center rounded-2xl border-2 border-[#2B3358] bg-[#101322] p-1">
                <button
                  type="button"
                  onClick={() => setBilling('monthly')}
                  className={`rounded-xl px-4 py-1.5 text-xs font-extrabold transition-colors ${
                    billing === 'monthly'
                      ? 'bg-[#4B55F6] text-white'
                      : 'text-[#9CA5CE] hover:text-white'
                  }`}
                >
                  Monthly
                </button>
                <button
                  type="button"
                  onClick={() => setBilling('yearly')}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-1.5 text-xs font-extrabold transition-colors ${
                    billing === 'yearly'
                      ? 'bg-[#4B55F6] text-white'
                      : 'text-[#9CA5CE] hover:text-white'
                  }`}
                >
                  <span>Yearly</span>
                  <span className="rounded bg-[#48E58B] px-1.5 py-0.5 font-mono text-[9px] font-extrabold text-[#11131C]">
                    SAVE 17%
                  </span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
              {/* Plan A: Vosk+ Core */}
              <div className="flex flex-col justify-between rounded-3xl border-2 border-[#353D66] bg-[#1A1F36] p-6">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#4B55F6] text-white">
                        <VoskPlusIcon className="h-5 w-5" />
                      </span>
                      <div>
                        <h3 className="font-display text-xl font-extrabold text-white">
                          {VOSK_PLUS_PLANS.basic.name}
                        </h3>
                        <p className="text-xs font-medium text-[#9CA5CE]">
                          {VOSK_PLUS_PLANS.basic.tagline}
                        </p>
                      </div>
                    </div>
                    {activeTier === 'basic' && (
                      <span className="shrink-0 rounded-full bg-[#48E58B] px-2.5 py-0.5 font-mono text-[10px] font-extrabold text-[#11131C]">
                        ACTIVE
                      </span>
                    )}
                  </div>

                  <div className="mt-5 flex items-baseline gap-2">
                    <VcoinLogoIcon className="h-6 w-6 self-center" />
                    <span className="font-display text-3xl font-extrabold text-[#FDE047] tabular-nums">
                      {basicQuote.price.toLocaleString()}
                    </span>
                    <span className="text-xs font-bold text-[#9CA5CE]">
                      Vcoin / {billing === 'yearly' ? 'year' : 'month'}
                    </span>
                  </div>

                  <ul className="mt-5 space-y-2.5">
                    {VOSK_PLUS_PLANS.basic.features.map((feat) => (
                      <li
                        key={feat}
                        className="flex items-start gap-2.5 text-xs font-semibold text-[#E2E8FF]"
                      >
                        <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#48E58B]" />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="mt-6 flex flex-col gap-2">
                  <button
                    type="button"
                    disabled={basicQuote.isAlreadyCovered}
                    onClick={() => openSelfCheckout('basic', billing)}
                    className={`w-full rounded-xl py-3 text-xs font-extrabold transition-all ${
                      basicQuote.isAlreadyCovered
                        ? 'cursor-not-allowed border border-[#48E58B]/40 bg-[#48E58B]/15 text-[#48E58B]'
                        : 'bg-[#4B55F6] text-white hover:bg-[#3B44D9]'
                    }`}
                  >
                    {activeTier === 'plus'
                      ? 'Included in Your Vosk+ Plan'
                      : activeTier === 'basic'
                      ? 'Current Active Plan'
                      : `Get Vosk+ Core (${basicQuote.price.toLocaleString()} Vcoin)`}
                  </button>

                  <button
                    type="button"
                    onClick={() => openGiftCheckout('basic', billing)}
                    className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/5 py-2 text-xs font-bold text-[#CBD3F2] hover:bg-white/10"
                  >
                    <Gift className="h-3.5 w-3.5" />
                    <span>Gift Vosk+ Core</span>
                  </button>
                </div>
              </div>

              {/* Plan B: Vosk+ Full Studio Pass */}
              <div className="relative flex flex-col justify-between overflow-hidden rounded-3xl border-2 border-[#22D3EE] bg-gradient-to-br from-[#1C2152] via-[#20265C] to-[#0E3148] p-6 shadow-[0_18px_48px_rgba(34,211,238,0.2)]">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-[#4B55F6] to-[#22D3EE] text-white">
                        <VoskPlusIcon className="h-5 w-5" />
                      </span>
                      <div>
                        <h3 className="font-display text-xl font-extrabold text-white">
                          {VOSK_PLUS_PLANS.plus.name}
                        </h3>
                        <p className="text-xs font-medium text-[#CBD3F2]">
                          {VOSK_PLUS_PLANS.plus.tagline}
                        </p>
                      </div>
                    </div>
                    <span className="shrink-0 rounded-full bg-[#22D3EE] px-2.5 py-0.5 font-mono text-[10px] font-extrabold text-[#06121E]">
                      {activeTier === 'plus' ? 'ACTIVE' : 'BEST VALUE'}
                    </span>
                  </div>

                  <div className="mt-5 flex items-baseline gap-2">
                    <VcoinLogoIcon className="h-6 w-6 self-center" />
                    <span className="font-display text-3xl font-extrabold text-[#FDE047] tabular-nums">
                      {plusQuote.price.toLocaleString()}
                    </span>
                    <span className="text-xs font-bold text-[#CBD3F2]">
                      Vcoin / {billing === 'yearly' ? 'year' : 'month'}
                      {plusQuote.isUpgrade ? ' (Upgrade Diff)' : ''}
                    </span>
                  </div>

                  <ul className="mt-5 space-y-2.5">
                    {VOSK_PLUS_PLANS.plus.features.map((feat) => (
                      <li
                        key={feat}
                        className="flex items-start gap-2.5 text-xs font-semibold text-white"
                      >
                        <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#22D3EE]" />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="mt-6 flex flex-col gap-2">
                  <button
                    type="button"
                    disabled={plusQuote.isAlreadyCovered}
                    onClick={() => openSelfCheckout('plus', billing)}
                    className={`w-full rounded-xl py-3 text-xs font-extrabold transition-all ${
                      plusQuote.isAlreadyCovered
                        ? 'cursor-not-allowed border border-[#48E58B]/50 bg-[#48E58B]/20 text-[#48E58B]'
                        : 'bg-white text-[#11131C] shadow-[0_6px_20px_rgba(255,255,255,0.2)] hover:-translate-y-0.5'
                    }`}
                  >
                    {plusQuote.isAlreadyCovered
                      ? 'Current Active Plan'
                      : plusQuote.isUpgrade
                      ? `Upgrade to Vosk+ (${plusQuote.price.toLocaleString()} Vcoin)`
                      : `Get Vosk+ (${plusQuote.price.toLocaleString()} Vcoin)`}
                  </button>

                  <button
                    type="button"
                    onClick={() => openGiftCheckout('plus', billing)}
                    className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-[#22D3EE]/40 bg-[#22D3EE]/12 py-2 text-xs font-bold text-white hover:bg-[#22D3EE]/22"
                  >
                    <Gift className="h-3.5 w-3.5 text-[#22D3EE]" />
                    <span>Gift Vosk+ to a Friend</span>
                  </button>
                </div>
              </div>
            </div>
          </section>

          {/* 5. COMPARE TABLE */}
          <section
            ref={(el) => {
              sectionRefs.current.compare = el;
            }}
            aria-label="Compare Vosk+ Plans"
            className="space-y-4 pb-8"
          >
            <h2 className="font-display text-2xl font-extrabold text-white">
              Compare Plans
            </h2>

            <div className="overflow-hidden rounded-3xl border-2 border-[#2B3358] bg-[#1A1F36]">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-white/10 bg-[#12162A]">
                    <th className="px-5 py-4 font-display text-sm font-extrabold text-white">
                      Feature
                    </th>
                    <th className="px-4 py-4 text-center font-display text-sm font-extrabold text-[#CBD3F2]">
                      Vosk+ Core
                    </th>
                    <th className="px-4 py-4 text-center font-display text-sm font-extrabold text-[#22D3EE]">
                      Vosk+
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/10">
                  {COMPARE_ROWS.map((row) => (
                    <tr key={row.feature} className="hover:bg-white/[0.03]">
                      <td className="px-5 py-3.5 font-semibold text-[#E2E8FF]">
                        {row.feature}
                      </td>
                      <td className="px-4 py-3.5 text-center">
                        {row.basic === true ? (
                          <Check className="mx-auto h-4 w-4 text-[#48E58B]" />
                        ) : row.basic === false ? (
                          <Minus className="mx-auto h-4 w-4 text-[#64748B]" />
                        ) : (
                          <span className="font-mono font-extrabold text-[#CBD3F2]">
                            {row.basic}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-center">
                        {row.plus === true ? (
                          <Check className="mx-auto h-4 w-4 text-[#22D3EE]" />
                        ) : row.plus === false ? (
                          <Minus className="mx-auto h-4 w-4 text-[#64748B]" />
                        ) : (
                          <span className="font-mono font-extrabold text-[#22D3EE]">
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
      </div>

      {/* CHECKOUT MODAL (Subscribe / Upgrade / Gift) */}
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

        return (
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Vosk+ Checkout"
            onClick={() => !submittingCheckout && setCheckoutState(null)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md overflow-hidden rounded-3xl border-2 border-[#353D66] bg-[#181C30] text-white shadow-2xl"
            >
              <div className="flex items-center justify-between border-b border-white/10 bg-[#12162A] px-5 py-4">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#4B55F6] to-[#22D3EE]">
                    {checkoutState.mode === 'gift' ? (
                      <Gift className="h-4.5 w-4.5" />
                    ) : (
                      <VoskPlusIcon className="h-4.5 w-4.5" />
                    )}
                  </span>
                  <div>
                    <h3 className="font-display text-base font-extrabold">
                      {checkoutState.mode === 'gift'
                        ? `Gift ${plan.name}`
                        : quote.isUpgrade
                        ? `Upgrade to ${plan.name}`
                        : `Activate ${plan.name}`}
                    </h3>
                    <p className="font-mono text-[10px] text-[#9CA5CE]">
                      Paid in Vcoin · Instant activation
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={submittingCheckout}
                  onClick={() => setCheckoutState(null)}
                  aria-label="Close checkout"
                  className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/10 text-white hover:bg-white/20"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="space-y-4 p-5">
                {/* Tier + Billing Pickers inside Checkout */}
                <div className="grid grid-cols-2 gap-2">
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
                        className={`rounded-xl border-2 px-3 py-2 text-left transition-colors ${
                          disabledOption
                            ? 'cursor-not-allowed border-white/10 bg-white/5 opacity-45'
                            : selected
                            ? 'border-[#22D3EE] bg-[#4B55F6]/30'
                            : 'border-white/15 bg-[#12162A] hover:border-white/30'
                        }`}
                      >
                        <p className="font-display text-xs font-extrabold">
                          {VOSK_PLUS_PLANS[tierOption].name}
                        </p>
                        <p className="font-mono text-[10px] text-[#9CA5CE]">
                          {disabledOption
                            ? 'Already Active'
                            : `${getVoskPlusPrice(tierOption, checkoutState.billing).toLocaleString()} Vcoin`}
                        </p>
                      </button>
                    );
                  })}
                </div>

                <div className="grid grid-cols-2 gap-2">
                  {(['monthly', 'yearly'] as const).map((billOpt) => (
                    <button
                      key={billOpt}
                      type="button"
                      onClick={() =>
                        setCheckoutState((prev) =>
                          prev ? { ...prev, billing: billOpt } : prev
                        )
                      }
                      className={`rounded-xl border px-3 py-2 text-xs font-extrabold ${
                        checkoutState.billing === billOpt
                          ? 'border-[#22D3EE] bg-[#22D3EE]/15 text-[#22D3EE]'
                          : 'border-white/15 bg-[#12162A] text-[#CBD3F2]'
                      }`}
                    >
                      {billOpt === 'yearly' ? 'Yearly (Save 17%)' : 'Monthly (30d)'}
                    </button>
                  ))}
                </div>

                {checkoutState.mode === 'gift' && (
                  <div className="space-y-2 rounded-2xl border border-white/15 bg-[#12162A] p-3">
                    <label className="block font-mono text-[10px] font-extrabold text-[#9CA5CE] uppercase">
                      Select Recipient
                    </label>
                    <div className="flex items-center gap-2 rounded-xl border border-white/15 bg-[#181C30] px-2.5 py-1.5">
                      <Search className="h-3.5 w-3.5 text-[#9CA5CE]" />
                      <input
                        type="text"
                        value={giftSearch}
                        onChange={(e) => setGiftSearch(e.target.value)}
                        placeholder="Filter members..."
                        className="min-w-0 flex-1 bg-transparent text-xs font-semibold text-white focus:outline-none"
                      />
                    </div>
                    <div className="max-h-32 space-y-1 overflow-y-auto">
                      {filteredRecipients.length === 0 ? (
                        <p className="py-3 text-center text-xs text-[#9CA5CE]">
                          No members available to gift.
                        </p>
                      ) : (
                        filteredRecipients.map((m) => (
                          <button
                            key={m.uid}
                            type="button"
                            onClick={() => setSelectedRecipientUid(m.uid)}
                            className={`flex w-full items-center gap-2.5 rounded-xl px-2.5 py-1.5 text-left text-xs ${
                              selectedRecipientUid === m.uid
                                ? 'bg-[#4B55F6] text-white'
                                : 'text-[#CBD3F2] hover:bg-white/10'
                            }`}
                          >
                            <DecoratedAvatar
                              src={m.avatar}
                              alt={m.displayName}
                              decorationId={m.avatarDecoration}
                              sizeClass="h-6 w-6"
                            />
                            <span className="truncate font-bold">
                              {m.displayName}
                            </span>
                            <span className="truncate font-mono text-[10px] opacity-75">
                              @{m.username}
                            </span>
                          </button>
                        ))
                      )}
                    </div>
                    <input
                      type="text"
                      maxLength={80}
                      value={giftNote}
                      onChange={(e) => setGiftNote(e.target.value)}
                      placeholder="Add a personal gift note..."
                      className="w-full rounded-xl border border-white/15 bg-[#181C30] px-3 py-2 text-xs font-semibold text-white placeholder:text-[#64748B] focus:outline-none"
                    />
                  </div>
                )}

                <div className="flex items-center justify-between rounded-2xl border border-white/10 bg-[#12162A] px-4 py-3">
                  <div>
                    <p className="text-xs font-bold text-[#9CA5CE]">Total Due</p>
                    <p className="font-mono text-[10px] text-[#CBD3F2]">
                      Wallet: {questState.vcoinBalance.toLocaleString()} Vcoin
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 font-display text-lg font-extrabold text-[#FDE047] tabular-nums">
                    <VcoinLogoIcon className="h-5 w-5" />
                    <span>{quote.price.toLocaleString()}</span>
                  </div>
                </div>

                {checkoutError && (
                  <p className="rounded-xl border border-[#F43F5E]/50 bg-[#3A1924] px-3 py-2 text-xs font-bold text-[#FDA4AF]">
                    {checkoutError}
                  </p>
                )}

                <div className="flex items-center gap-2">
                  {!canAfford && (
                    <button
                      type="button"
                      onClick={() => {
                        setCheckoutState(null);
                        onOpenQuests();
                      }}
                      className="flex-1 rounded-xl border border-[#FACC15]/50 bg-[#2B2410] py-2.5 text-xs font-extrabold text-[#FDE047]"
                    >
                      Earn More Vcoin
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
                    className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#4B55F6] to-[#22D3EE] py-2.5 text-xs font-extrabold text-white disabled:opacity-50"
                  >
                    {submittingCheckout ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        <span>Processing...</span>
                      </>
                    ) : (
                      <span>
                        {checkoutState.mode === 'gift'
                          ? `Send Gift (${quote.price.toLocaleString()} Vcoin)`
                          : `Confirm (${quote.price.toLocaleString()} Vcoin)`}
                      </span>
                    )}
                  </button>
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* CELEBRATORY RECEIPT MODAL */}
      {successReceipt && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Vosk+ Purchase Receipt"
          onClick={() => setSuccessReceipt(null)}
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm overflow-hidden rounded-3xl border-2 border-[#48E58B]/70 bg-[#171B2E] p-6 text-center text-white shadow-2xl"
          >
            <div className="mx-auto mb-3 flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-[#48E58B] to-[#22D3EE] text-[#11131C]">
              <ShieldCheck className="h-8 w-8" />
            </div>
            <h3 className="font-display text-xl font-extrabold">
              {successReceipt.mode === 'gift'
                ? `Gift Sent to ${successReceipt.recipientName}!`
                : `${VOSK_PLUS_PLANS[successReceipt.tier].name} Activated!`}
            </h3>
            <p className="mt-1 text-xs font-medium text-[#CBD3F2]">
              {successReceipt.invoice.itemName}
            </p>

            <div className="mt-4 flex items-center justify-between rounded-xl border border-white/15 bg-[#101322] px-3 py-2 text-xs">
              <span className="font-mono text-[#9CA5CE]">
                {successReceipt.invoice.invoiceId}
              </span>
              <button
                type="button"
                onClick={() =>
                  void handleCopyInvoice(successReceipt.invoice.invoiceId)
                }
                className="inline-flex items-center gap-1 font-bold text-[#22D3EE]"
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
              className="mt-4 w-full rounded-xl bg-[#48E58B] py-2.5 text-xs font-extrabold text-[#11131C]"
            >
              Awesome!
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
