import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Coins,
  Copy,
  Footprints,
  Gift,
  Loader2,
  Menu,
  MessageSquare,
  MessageSquareOff,
  PanelRight,
  Plus,
  Receipt,
  Search,
  ShoppingBag,
  Smile,
  Sparkles,
  Volume2,
  X,
} from 'lucide-react';
import { MemberPresence, PurchaseInvoice, UserQuestState, VoskPlusTier } from '../types/voice';
import { HeaderNotificationBell } from './NotificationCenter';
import {
  AVATAR_DECORATIONS,
  AvatarDecorationItem,
  DecorationCategory,
  normalizeDecorationId,
} from '../utils/avatarDecorations';
import {
  BuddyCategory,
  MAX_ACTIVE_SCREEN_BUDDIES,
  SCREEN_BUDDIES,
  SCREEN_BUDDY_PREFS_EVENT,
  ScreenBuddyBehaviorPrefs,
  ScreenBuddyItem,
  getScreenBuddyPrefs,
  setScreenBuddyPrefs,
} from '../utils/screenBuddies';
import {
  ANIMAL_CATEGORIES,
  PIXEL_ANIMALS,
  isPixelAnimalItem,
  type AnimalCategory,
} from '../utils/pixelAnimals';
import { getActiveVoskPlusTier } from '../utils/voskPlus';
import { DecoratedAvatar } from './AvatarDecorationFrame';
import { GiftDecorationModal } from './GiftDecorationModal';
import { HubRoleBadge, VoskPlusBadge } from './OwnerBadge';
import { LiveAnimalPreview } from './PixelAnimalSprite';
import { LiveBuddyPreview } from './PixelBuddySprite';
import { VcoinLogoIcon } from './QuestsView';
import { VcoinBalanceButton } from './VcoinBalancePopover';
import { NameplatePreviewBar } from './NameplateBackdrop';
import {
  NAMEPLATES,
  NAMEPLATES_CHANGED_EVENT,
  NAMEPLATE_CATEGORIES,
  NameplateCategory,
  NameplateItem,
  getEquippedNameplateId,
  getOwnedNameplateIds,
  setEquippedNameplateId,
  unlockNameplateId,
} from '../utils/nameplates';

const PURCHASE_CONFETTI = [
  { tx: '-115px', ty: '-72px', rot: '-140deg', color: '#48E58B', delay: '0ms', shape: 'rounded-full h-3 w-3' },
  { tx: '112px', ty: '-68px', rot: '165deg', color: '#FACC15', delay: '40ms', shape: 'rounded-sm h-3 w-2' },
  { tx: '-136px', ty: '-12px', rot: '-90deg', color: '#5865F2', delay: '70ms', shape: 'rounded-full h-2.5 w-2.5' },
  { tx: '134px', ty: '-16px', rot: '120deg', color: '#FB7185', delay: '30ms', shape: 'rounded-sm h-2.5 w-2.5' },
  { tx: '-76px', ty: '-104px', rot: '-210deg', color: '#FDE047', delay: '90ms', shape: 'rounded-sm h-3 w-2' },
  { tx: '78px', ty: '-102px', rot: '195deg', color: '#38BDF8', delay: '50ms', shape: 'rounded-full h-2.5 w-2.5' },
  { tx: '-88px', ty: '46px', rot: '-115deg', color: '#FB923C', delay: '100ms', shape: 'rounded-sm h-2.5 w-2' },
  { tx: '92px', ty: '44px', rot: '140deg', color: '#48E58B', delay: '60ms', shape: 'rounded-full h-3 w-3' },
  { tx: '-34px', ty: '-116px', rot: '-165deg', color: '#A78BFA', delay: '110ms', shape: 'rounded-full h-2 w-2' },
  { tx: '36px', ty: '-118px', rot: '175deg', color: '#F43F5E', delay: '80ms', shape: 'rounded-sm h-2.5 w-2' },
  { tx: '-124px', ty: '24px', rot: '-85deg', color: '#34D399', delay: '120ms', shape: 'rounded-sm h-2 w-2' },
  { tx: '124px', ty: '20px', rot: '95deg', color: '#FBBF24', delay: '95ms', shape: 'rounded-full h-2 w-2' },
];

interface ShopViewProps {
  selfMember: MemberPresence;
  questState: UserQuestState;
  activeVoskPlusTier?: VoskPlusTier | null;
  giftRecipients?: MemberPresence[];
  onBuyDecoration: (
    item: AvatarDecorationItem
  ) => Promise<PurchaseInvoice | null> | PurchaseInvoice | null;
  onGiftDecoration?: (
    item: AvatarDecorationItem,
    recipient: MemberPresence,
    note?: string
  ) => Promise<PurchaseInvoice | null> | PurchaseInvoice | null;
  onEquipDecoration: (decorationId: string | null) => Promise<void> | void;
  onBuyBuddy?: (
    buddy: ScreenBuddyItem
  ) => Promise<PurchaseInvoice | null> | PurchaseInvoice | null;
  onToggleBuddy?: (buddyId: string) => Promise<void> | void;
  onOpenPurchaseInvoices?: () => void;
  onOpenVoskPlus?: () => void;
  onOpenQuests?: () => void;
  onOpenMobileSidebar: () => void;
  isRightPanelOpen: boolean;
  onToggleRightPanel: () => void;
}

type ShopSection = 'frames' | 'nameplates' | 'buddies' | 'animals';
type ShopFilterTab = 'All' | DecorationCategory | 'Owned';
type NameplateFilterTab = 'All' | NameplateCategory | 'Owned';
type BuddyFilterTab = 'All' | BuddyCategory | 'Owned';
type AnimalFilterTab = 'All' | AnimalCategory | 'Owned';

export const ShopView: React.FC<ShopViewProps> = ({
  selfMember,
  questState,
  activeVoskPlusTier = null,
  giftRecipients = [],
  onBuyDecoration,
  onGiftDecoration,
  onEquipDecoration,
  onBuyBuddy,
  onToggleBuddy,
  onOpenPurchaseInvoices,
  onOpenVoskPlus,
  onOpenQuests,
  onOpenMobileSidebar,
  isRightPanelOpen,
  onToggleRightPanel,
}) => {
  const resolvedVoskPlusTier =
    activeVoskPlusTier ??
    getActiveVoskPlusTier(questState.voskPlus) ??
    selfMember.voskPlusTier ??
    null;
  const ownedSet = useMemo(
    () => new Set(questState.ownedDecorations ?? []),
    [questState.ownedDecorations]
  );
  const ownedBuddySet = useMemo(
    () => new Set(questState.ownedPets ?? []),
    [questState.ownedPets]
  );
  const activeBuddySet = useMemo(
    () => new Set(questState.activePetIds ?? []),
    [questState.activePetIds]
  );
  const equippedId = normalizeDecorationId(
    questState.equippedDecorationId ?? selfMember.avatarDecoration
  );

  const [shopSection, setShopSection] = useState<ShopSection>('frames');
  const [selectedCategory, setSelectedCategory] = useState<ShopFilterTab>('All');
  const [selectedNameplateCategory, setSelectedNameplateCategory] =
    useState<NameplateFilterTab>('All');
  const [selectedBuddyCategory, setSelectedBuddyCategory] =
    useState<BuddyFilterTab>('All');
  const [selectedAnimalCategory, setSelectedAnimalCategory] =
    useState<AnimalFilterTab>('All');
  const [ownedNameplates, setOwnedNameplates] = useState<string[]>(() =>
    getOwnedNameplateIds(selfMember.uid)
  );
  const [equippedNameplate, setEquippedNameplate] = useState<string | null>(() =>
    getEquippedNameplateId(selfMember.uid)
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [inspectedItem, setInspectedItem] =
    useState<AvatarDecorationItem | null>(null);
  const [inspectedBuddy, setInspectedBuddy] =
    useState<ScreenBuddyItem | null>(null);
  const [buddyPreviewMode, setBuddyPreviewMode] = useState<
    'auto' | 'walk' | 'idle' | 'sit' | 'hop' | 'sleep'
  >('auto');
  const [animalPreviewSound, setAnimalPreviewSound] = useState(false);
  const [purchasingItemId, setPurchasingItemId] = useState<string | null>(null);
  const [purchaseSuccess, setPurchaseSuccess] = useState<{
    invoice: PurchaseInvoice;
    item?: AvatarDecorationItem;
    buddy?: ScreenBuddyItem;
  } | null>(null);
  const [giftTargetItem, setGiftTargetItem] =
    useState<AvatarDecorationItem | null>(null);
  const [copiedInvoiceId, setCopiedInvoiceId] = useState(false);
  const [feedbackMessage, setFeedbackMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [buddyPrefs, setBuddyPrefs] = useState<ScreenBuddyBehaviorPrefs>(() =>
    getScreenBuddyPrefs()
  );

  useEffect(() => {
    const syncPrefs = () => setBuddyPrefs(getScreenBuddyPrefs());
    window.addEventListener(SCREEN_BUDDY_PREFS_EVENT, syncPrefs);
    return () => window.removeEventListener(SCREEN_BUDDY_PREFS_EVENT, syncPrefs);
  }, []);

  useEffect(() => {
    const syncPlates = () => {
      setOwnedNameplates(getOwnedNameplateIds(selfMember.uid));
      setEquippedNameplate(getEquippedNameplateId(selfMember.uid));
    };
    syncPlates();
    window.addEventListener(NAMEPLATES_CHANGED_EVENT, syncPlates);
    return () => window.removeEventListener(NAMEPLATES_CHANGED_EVENT, syncPlates);
  }, [selfMember.uid]);

  const ownedNameplateSet = useMemo(
    () => new Set(ownedNameplates),
    [ownedNameplates]
  );

  const filteredNameplates = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return NAMEPLATES.filter((plate) => {
      if (selectedNameplateCategory === 'Owned' && !ownedNameplateSet.has(plate.id))
        return false;
      if (
        selectedNameplateCategory !== 'All' &&
        selectedNameplateCategory !== 'Owned' &&
        plate.category !== selectedNameplateCategory
      ) {
        return false;
      }
      if (!q) return true;
      return (
        plate.name.toLowerCase().includes(q) ||
        plate.category.toLowerCase().includes(q)
      );
    });
  }, [selectedNameplateCategory, searchQuery, ownedNameplateSet]);

  const handleNameplateAction = (plate: NameplateItem) => {
    setErrorMessage(null);
    if (ownedNameplateSet.has(plate.id)) {
      if (equippedNameplate === plate.id) {
        setEquippedNameplateId(selfMember.uid, null);
        setEquippedNameplate(null);
        setFeedbackMessage(`Unequipped "${plate.name}".`);
      } else {
        setEquippedNameplateId(selfMember.uid, plate.id);
        setEquippedNameplate(plate.id);
        setFeedbackMessage(`Equipped "${plate.name}" nameplate! Check your Member List & bottom bar.`);
      }
      return;
    }
    const nextOwned = unlockNameplateId(selfMember.uid, plate.id);
    setOwnedNameplates(nextOwned);
    setEquippedNameplateId(selfMember.uid, plate.id);
    setEquippedNameplate(plate.id);
    setFeedbackMessage(`Unlocked & equipped "${plate.name}" nameplate!`);
  };

  useEffect(() => {
    if (!inspectedItem && !inspectedBuddy && !purchaseSuccess && !giftTargetItem)
      return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (giftTargetItem) {
          setGiftTargetItem(null);
        } else if (purchaseSuccess) {
          setPurchaseSuccess(null);
        } else if (inspectedBuddy) {
          setInspectedBuddy(null);
        } else {
          setInspectedItem(null);
        }
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [inspectedItem, inspectedBuddy, purchaseSuccess, giftTargetItem]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return AVATAR_DECORATIONS.filter((item) => {
      if (selectedCategory === 'Owned' && !ownedSet.has(item.id)) return false;
      if (
        selectedCategory !== 'All' &&
        selectedCategory !== 'Owned' &&
        item.category !== selectedCategory
      ) {
        return false;
      }
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q)
      );
    });
  }, [selectedCategory, searchQuery, ownedSet]);

  const filteredBuddies = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return SCREEN_BUDDIES.filter((buddy) => {
      if (selectedBuddyCategory === 'Owned' && !ownedBuddySet.has(buddy.id))
        return false;
      if (
        selectedBuddyCategory !== 'All' &&
        selectedBuddyCategory !== 'Owned' &&
        buddy.category !== selectedBuddyCategory
      ) {
        return false;
      }
      if (!q) return true;
      return (
        buddy.name.toLowerCase().includes(q) ||
        buddy.category.toLowerCase().includes(q) ||
        buddy.description.toLowerCase().includes(q)
      );
    });
  }, [selectedBuddyCategory, searchQuery, ownedBuddySet]);

  const filteredAnimals = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return PIXEL_ANIMALS.filter((animal) => {
      if (selectedAnimalCategory === 'Owned' && !ownedBuddySet.has(animal.id))
        return false;
      if (
        selectedAnimalCategory !== 'All' &&
        selectedAnimalCategory !== 'Owned' &&
        animal.animalCategory !== selectedAnimalCategory
      ) {
        return false;
      }
      if (!q) return true;
      return (
        animal.name.toLowerCase().includes(q) ||
        animal.animalCategory.toLowerCase().includes(q) ||
        animal.animalMeta.species.toLowerCase().includes(q) ||
        animal.animalMeta.soundLabel.toLowerCase().includes(q) ||
        animal.description.toLowerCase().includes(q)
      );
    });
  }, [selectedAnimalCategory, searchQuery, ownedBuddySet]);

  const ownedHumanCount = useMemo(
    () => SCREEN_BUDDIES.filter((b) => ownedBuddySet.has(b.id)).length,
    [ownedBuddySet]
  );
  const activeHumanCount = useMemo(
    () => SCREEN_BUDDIES.filter((b) => activeBuddySet.has(b.id)).length,
    [activeBuddySet]
  );
  const ownedAnimalCount = useMemo(
    () => PIXEL_ANIMALS.filter((a) => ownedBuddySet.has(a.id)).length,
    [ownedBuddySet]
  );
  const activeAnimalCount = useMemo(
    () => PIXEL_ANIMALS.filter((a) => activeBuddySet.has(a.id)).length,
    [activeBuddySet]
  );

  const handleAction = async (item: AvatarDecorationItem) => {
    if (purchasingItemId) return;
    setErrorMessage(null);
    setFeedbackMessage(null);

    if (ownedSet.has(item.id)) {
      const nextEquip = equippedId === item.id ? null : item.id;
      void onEquipDecoration(nextEquip);
      setFeedbackMessage(
        nextEquip
          ? `${item.name} is now equipped across your profile.`
          : `${item.name} unequipped.`
      );
      return;
    }

    if (questState.vcoinBalance < item.price) {
      const shortfall = item.price - questState.vcoinBalance;
      setErrorMessage(
        `You need ${shortfall.toLocaleString()} more Vcoin to unlock ${item.name}.`
      );
      return;
    }

    setPurchasingItemId(item.id);
    try {
      const maybeInvoice = await onBuyDecoration(item);
      const invoice: PurchaseInvoice = maybeInvoice ?? {
        invoiceId: `INV-VSK-${Date.now().toString(36).toUpperCase().slice(-4)}-${Math.random()
          .toString(36)
          .slice(2, 6)
          .toUpperCase()}`,
        itemId: item.id,
        itemName: item.name,
        itemCategory: item.category,
        price: item.price,
        currency: 'Vcoin',
        purchasedAtMs: Date.now(),
        accentColor: item.accentColor,
      };
      setInspectedItem(null);
      setCopiedInvoiceId(false);
      setPurchaseSuccess({ invoice, item });
      setFeedbackMessage(
        `Purchased ${item.name} (Invoice ${invoice.invoiceId}) — now equipped!`
      );
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : `Could not complete purchase for ${item.name}.`
      );
    } finally {
      setPurchasingItemId(null);
    }
  };

  const handleBuddyAction = async (buddy: ScreenBuddyItem) => {
    if (purchasingItemId) return;
    setErrorMessage(null);
    setFeedbackMessage(null);

    if (ownedBuddySet.has(buddy.id)) {
      const willActivate = !activeBuddySet.has(buddy.id);
      if (willActivate && activeBuddySet.size >= MAX_ACTIVE_SCREEN_BUDDIES) {
        setErrorMessage(
          `You can only have ${MAX_ACTIVE_SCREEN_BUDDIES} companions (humans & animals) active at once — deactivate one first!`
        );
        return;
      }
      if (onToggleBuddy) {
        await onToggleBuddy(buddy.id);
      }
      setFeedbackMessage(
        willActivate
          ? `${buddy.name} is now walking on your screen!`
          : `${buddy.name} hidden from your screen.`
      );
      return;
    }

    if (questState.vcoinBalance < buddy.price) {
      const shortfall = buddy.price - questState.vcoinBalance;
      setErrorMessage(
        `You need ${shortfall.toLocaleString()} more Vcoin to unlock ${buddy.name}.`
      );
      return;
    }

    if (!onBuyBuddy) return;
    setPurchasingItemId(buddy.id);
    try {
      const maybeInvoice = await onBuyBuddy(buddy);
      const invoice: PurchaseInvoice = maybeInvoice ?? {
        invoiceId: `INV-PET-${Date.now().toString(36).toUpperCase().slice(-4)}-${Math.random()
          .toString(36)
          .slice(2, 6)
          .toUpperCase()}`,
        itemId: buddy.id,
        itemName: buddy.name,
        itemCategory: buddy.category,
        price: buddy.price,
        currency: 'Vcoin',
        purchasedAtMs: Date.now(),
        accentColor: buddy.accentColor,
      };
      setInspectedBuddy(null);
      setCopiedInvoiceId(false);
      setPurchaseSuccess({ invoice, buddy });
      setFeedbackMessage(
        `Unlocked ${buddy.name} (Invoice ${invoice.invoiceId}) — now roaming on your screen!`
      );
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : `Could not complete purchase for ${buddy.name}.`
      );
    } finally {
      setPurchasingItemId(null);
    }
  };

  const handleCopyInvoiceId = async (invoiceId: string) => {
    try {
      await navigator.clipboard.writeText(invoiceId);
      setCopiedInvoiceId(true);
      window.setTimeout(() => setCopiedInvoiceId(false), 1800);
    } catch {
      setCopiedInvoiceId(false);
    }
  };

  const featuredPromoItem = AVATAR_DECORATIONS[3] ?? AVATAR_DECORATIONS[0];

  return (
    <div className="flex h-full min-w-0 flex-1 flex-col bg-[#E2E6FF] dark:bg-[#1D2235]">
      {/* Header */}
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

          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border-2 border-[#11131C] bg-[#FF9F68] text-[#11131C] shadow-[2px_2px_0px_#11131C] dark:border-[#07090E]">
            <ShoppingBag className="h-4 w-4" />
          </span>
          <div className="min-w-0">
            <h1 className="truncate font-display text-base font-extrabold text-[#11131C] dark:text-[#F1F4FF]">
              {shopSection === 'animals'
                ? 'Pixel Animals'
                : shopSection === 'buddies'
                ? 'Pixel Screen Buddies'
                : 'Avatar Decoration Shop'}
            </h1>
            <p className="hidden truncate text-[11px] font-semibold text-[#3B4260] dark:text-[#8E98C2] sm:block">
              {shopSection === 'animals'
                ? 'Adopt Nighty & 27 animated pixel animals with pure animal sounds & interactions with your Screen Buddies'
                : shopSection === 'buddies'
                ? 'Unlock animated pixel companions that walk, breathe, blink & roam across your screen'
                : 'Click any avatar frame below to preview it live on your profile & chat'}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <VcoinBalanceButton
            questState={questState}
            activeVoskPlusTier={resolvedVoskPlusTier}
            onOpenVoskPlus={onOpenVoskPlus}
            onOpenQuests={onOpenQuests}
            variant="labeled"
            labelText="Balance"
          />

          <HeaderNotificationBell className="!h-9 !w-9" />

          <button
            type="button"
            onClick={onToggleRightPanel}
            aria-label="Toggle members sidebar"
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

      {/* Main Scrollable Content */}
      <div className="@container flex-1 overflow-y-auto p-4 sm:p-6">
        <div className="mx-auto max-w-6xl space-y-6">
          {(feedbackMessage || errorMessage) && (
            <div
              role="status"
              className={`flex items-center justify-between gap-3 rounded-xl border-2 px-4 py-2.5 text-xs font-bold shadow-[2px_2px_0px_#11131C] dark:shadow-[2px_2px_0px_#06070C] ${
                errorMessage
                  ? 'border-[#11131C] bg-[#FFE4E8] text-[#9F1239] dark:border-[#FB7185]/60 dark:bg-[#3A1924] dark:text-[#FDA4AF]'
                  : 'border-[#11131C] bg-[#D1FAE5] text-[#065F46] dark:border-[#48E58B]/60 dark:bg-[#103227] dark:text-[#6EE7B7]'
              }`}
            >
              <span>{errorMessage ?? feedbackMessage}</span>
              <button
                type="button"
                onClick={() => {
                  setFeedbackMessage(null);
                  setErrorMessage(null);
                }}
                aria-label="Dismiss message"
                className="shrink-0 opacity-75 hover:opacity-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          )}

          {/* Vcoin Promotional Banner */}
          <section
            aria-label="Vcoin Shop Promotional Banner"
            className="relative overflow-hidden rounded-3xl border-[2.5px] border-[#11131C] bg-gradient-to-br from-[#FDE047] via-[#FACC15] to-[#FB923C] p-5 text-[#11131C] shadow-[6px_6px_0px_#11131C] dark:border-[#FACC15]/80 dark:shadow-[6px_6px_0px_#06070C] sm:p-6"
          >
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 opacity-20"
              style={{
                backgroundImage:
                  'radial-gradient(#78350F 1.5px, transparent 1.5px)',
                backgroundSize: '16px 16px',
              }}
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -right-12 -top-12 h-56 w-56 rounded-full bg-white/35 blur-2xl"
            />

            <div className="relative flex flex-col items-center justify-between gap-6 @2xl:flex-row">
              {/* Left: Vcoin Coin Showcase + Promo Copy */}
              <div className="flex flex-col items-center gap-5 text-center @lg:flex-row @lg:text-left">
                <div className="relative flex h-24 w-24 shrink-0 items-center justify-center rounded-[26px] border-[2.5px] border-[#11131C] bg-gradient-to-br from-[#FFFBEB] to-[#FEF08A] shadow-[5px_5px_0px_#11131C] vosk-gift-float">
                  <Sparkles
                    aria-hidden="true"
                    className="absolute -right-2.5 -top-2.5 h-5 w-5 text-[#4B55F6]"
                  />
                  <VcoinLogoIcon className="h-14 w-14" />
                </div>

                <div className="max-w-xl">
                  <span className="inline-flex items-center gap-1.5 rounded-full border-2 border-[#11131C] bg-white px-3 py-0.5 font-mono text-[10px] font-extrabold tracking-wider uppercase shadow-[2px_2px_0px_#11131C]">
                    <Coins className="h-3 w-3 text-[#4B55F6]" />
                    Voskchat Vcoin Store
                  </span>
                  <h2 className="mt-2 font-display text-2xl font-extrabold tracking-tight text-[#11131C] @xl:text-3xl">
                    Spend Your Vcoin, Upgrade Your Look!
                  </h2>
                  <p className="mt-1.5 text-xs font-bold leading-relaxed text-[#451A03]/90 @xl:text-sm">
                    Turn your Quest rewards and Gift drops into animated avatar
                    decorations that glow across every voice room, DM, and chat
                    channel.
                  </p>
                </div>
              </div>

              {/* Right: Wallet Stats + Quick Preview / Unequip CTA */}
              <div className="flex w-full shrink-0 flex-col gap-2.5 rounded-2xl border-2 border-[#11131C] bg-[#141724] p-4 text-white shadow-[4px_4px_0px_#11131C] @2xl:w-64">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[10px] font-bold tracking-wider text-[#CBD3F2] uppercase">
                    Your Wallet
                  </span>
                  <span className="rounded-md border border-[#FACC15]/40 bg-[#2B2410] px-2 py-0.5 font-mono text-[10px] font-extrabold text-[#FDE047] tabular-nums">
                    {shopSection === 'animals'
                      ? `${ownedAnimalCount}/${PIXEL_ANIMALS.length} Owned`
                      : shopSection === 'buddies'
                      ? `${ownedHumanCount}/${SCREEN_BUDDIES.length} Owned`
                      : `${ownedSet.size}/${AVATAR_DECORATIONS.length} Owned`}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <VcoinLogoIcon className="h-7 w-7 shrink-0" />
                  <span className="font-display text-2xl font-extrabold text-[#FDE047] tabular-nums">
                    {questState.vcoinBalance.toLocaleString()}
                  </span>
                  <span className="text-xs font-bold text-[#CBD3F2]">Vcoin</span>
                </div>

                <div className="mt-1 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      if (shopSection === 'animals') {
                        setBuddyPreviewMode('auto');
                        setAnimalPreviewSound(true);
                        setInspectedBuddy(PIXEL_ANIMALS[0]);
                      } else if (shopSection === 'buddies') {
                        setBuddyPreviewMode('auto');
                        setAnimalPreviewSound(false);
                        setInspectedBuddy(SCREEN_BUDDIES[0]);
                      } else {
                        setShopSection('animals');
                        setSearchQuery('');
                      }
                    }}
                    className={`ink-btn flex-1 rounded-xl px-3 py-2 text-xs font-extrabold ${
                      shopSection === 'animals'
                        ? 'bg-[#A3E635] text-[#11131C]'
                        : 'bg-[#4B55F6] text-white'
                    }`}
                  >
                    {shopSection === 'animals'
                      ? `Meet ${PIXEL_ANIMALS[0].name}`
                      : shopSection === 'buddies'
                      ? 'Featured Buddy'
                      : 'Pixel Animals'}
                  </button>
                  {onOpenPurchaseInvoices && (
                    <button
                      type="button"
                      onClick={onOpenPurchaseInvoices}
                      title="View Purchase Invoices in Settings"
                      className="inline-flex items-center gap-1 rounded-xl border-2 border-white/20 bg-[#22273D] px-2.5 py-2 font-mono text-[10px] font-extrabold text-[#CBD3F2] hover:border-[#48E58B]/60 hover:text-white"
                    >
                      <Receipt className="h-3.5 w-3.5 text-[#48E58B]" />
                      <span>{(questState.purchaseInvoices ?? []).length}</span>
                    </button>
                  )}
                  {equippedId && shopSection === 'frames' && (
                    <button
                      type="button"
                      onClick={() => {
                        void onEquipDecoration(null);
                        setFeedbackMessage('Avatar decoration removed.');
                      }}
                      className="rounded-xl border-2 border-[#FB7185]/60 bg-[#3A1924] px-2.5 py-2 font-mono text-[10px] font-extrabold text-[#FDA4AF] hover:bg-[#4E2130]"
                    >
                      Unequip
                    </button>
                  )}
                </div>
              </div>
            </div>
          </section>

          {/* Primary Store Section Switcher (Avatar Frames vs Screen Buddies vs Pixel Animals) */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex flex-wrap items-center gap-1.5 rounded-2xl border-2 border-[#11131C] bg-[#D8DCFF] p-1 shadow-[3px_3px_0px_#11131C] dark:border-[#323958] dark:bg-[#151928] dark:shadow-[3px_3px_0px_#06070C]">
              <button
                type="button"
                onClick={() => {
                  setShopSection('frames');
                  setSearchQuery('');
                }}
                className={`rounded-xl px-4 py-2 font-display text-xs font-extrabold transition-colors whitespace-nowrap ${
                  shopSection === 'frames'
                    ? 'bg-[#4B55F6] text-white shadow-[2px_2px_0px_#11131C]'
                    : 'text-[#2A304A] hover:bg-white/60 dark:text-[#CBD3F2] dark:hover:bg-[#242A42]'
                }`}
              >
                Avatar Frames ({AVATAR_DECORATIONS.length})
              </button>
              <button
                type="button"
                onClick={() => {
                  setShopSection('nameplates');
                  setSearchQuery('');
                }}
                className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 font-display text-xs font-extrabold transition-colors whitespace-nowrap ${
                  shopSection === 'nameplates'
                    ? 'bg-[#EC4899] text-white shadow-[2px_2px_0px_#11131C]'
                    : 'text-[#2A304A] hover:bg-white/60 dark:text-[#CBD3F2] dark:hover:bg-[#242A42]'
                }`}
              >
                <span>Nameplates ({NAMEPLATES.length})</span>
                {equippedNameplate && (
                  <span className="rounded bg-[#FDE047] px-1.5 py-0.5 font-mono text-[9px] font-black text-[#11131C]">
                    NEW
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={() => {
                  setShopSection('buddies');
                  setSearchQuery('');
                }}
                className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 font-display text-xs font-extrabold transition-colors whitespace-nowrap ${
                  shopSection === 'buddies'
                    ? 'bg-[#48E58B] text-[#11131C] shadow-[2px_2px_0px_#11131C]'
                    : 'text-[#2A304A] hover:bg-white/60 dark:text-[#CBD3F2] dark:hover:bg-[#242A42]'
                }`}
              >
                <span>Screen Buddies ({SCREEN_BUDDIES.length})</span>
                {activeHumanCount > 0 && (
                  <span className="font-mono text-[10px] font-black opacity-80">
                    · {activeHumanCount} Active
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={() => {
                  setShopSection('animals');
                  setSearchQuery('');
                }}
                className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 font-display text-xs font-extrabold transition-colors whitespace-nowrap ${
                  shopSection === 'animals'
                    ? 'bg-[#A3E635] text-[#11131C] shadow-[2px_2px_0px_#11131C]'
                    : 'text-[#2A304A] hover:bg-white/60 dark:text-[#CBD3F2] dark:hover:bg-[#242A42]'
                }`}
              >
                <span>Pixel Animals ({PIXEL_ANIMALS.length})</span>
                {activeAnimalCount > 0 && (
                  <span className="font-mono text-[10px] font-black opacity-80">
                    · {activeAnimalCount} Active
                  </span>
                )}
              </button>
            </div>
            {(shopSection === 'buddies' || shopSection === 'animals') && (
              <span className="rounded-xl border border-[#11131C]/15 bg-[#ECEEFF] px-3 py-1.5 font-mono text-[10px] font-extrabold text-[#3B4260] dark:border-[#323958] dark:bg-[#1D2338] dark:text-[#9CA6C9]">
                Active: {activeBuddySet.size}/{MAX_ACTIVE_SCREEN_BUDDIES} (mix humans &amp; animals!)
              </span>
            )}
          </div>

          {/* Filter & Search Toolbar */}
          <div className="flex flex-col gap-3 @2xl:flex-row @2xl:items-center @2xl:justify-between">
            <div className="flex flex-wrap items-center gap-1.5">
              {shopSection === 'frames'
                ? (
                    [
                      'All',
                      'Cosmic & Energy',
                      'Arcane & Mythic',
                      'Cyber & Neon',
                      'Owned',
                    ] as const
                  ).map((tab) => {
                    const active = selectedCategory === tab;
                    const label =
                      tab === 'Owned' ? `Owned (${ownedSet.size})` : tab;
                    return (
                      <button
                        key={tab}
                        type="button"
                        onClick={() => setSelectedCategory(tab)}
                        className={`rounded-xl border-2 px-3 py-1.5 text-xs font-extrabold transition-colors ${
                          active
                            ? 'border-[#11131C] bg-[#4B55F6] text-white shadow-[2px_2px_0px_#11131C] dark:border-[#8B95FF] dark:shadow-[2px_2px_0px_#06070C]'
                            : 'border-[#11131C]/20 bg-[#ECEEFF] text-[#2A304A] hover:bg-white dark:border-[#323958] dark:bg-[#242A42] dark:text-[#CBD3F2] dark:hover:bg-[#2C3352]'
                        }`}
                      >
                        {label}
                      </button>
                    );
                  })
                : shopSection === 'nameplates'
                ? (['All', ...NAMEPLATE_CATEGORIES, 'Owned'] as const).map((tab) => {
                    const active = selectedNameplateCategory === tab;
                    const label =
                      tab === 'Owned' ? `Owned (${ownedNameplateSet.size})` : tab;
                    return (
                      <button
                        key={tab}
                        type="button"
                        onClick={() => setSelectedNameplateCategory(tab)}
                        className={`rounded-xl border-2 px-3 py-1.5 text-xs font-extrabold transition-colors ${
                          active
                            ? 'border-[#11131C] bg-[#EC4899] text-white shadow-[2px_2px_0px_#11131C] dark:border-[#F472B6] dark:shadow-[2px_2px_0px_#06070C]'
                            : 'border-[#11131C]/20 bg-[#ECEEFF] text-[#2A304A] hover:bg-white dark:border-[#323958] dark:bg-[#242A42] dark:text-[#CBD3F2] dark:hover:bg-[#2C3352]'
                        }`}
                      >
                        {label}
                      </button>
                    );
                  })
                : shopSection === 'buddies'
                ? (
                    [
                      'All',
                      'Vocal Pixel',
                      'Critter Pal',
                      'Hero & Mage',
                      'Owned',
                    ] as const
                  ).map((tab) => {
                    const active = selectedBuddyCategory === tab;
                    const label =
                      tab === 'Owned' ? `Owned (${ownedHumanCount})` : tab;
                    return (
                      <button
                        key={tab}
                        type="button"
                        onClick={() => setSelectedBuddyCategory(tab)}
                        className={`rounded-xl border-2 px-3 py-1.5 text-xs font-extrabold transition-colors ${
                          active
                            ? 'border-[#11131C] bg-[#4B55F6] text-white shadow-[2px_2px_0px_#11131C] dark:border-[#8B95FF] dark:shadow-[2px_2px_0px_#06070C]'
                            : 'border-[#11131C]/20 bg-[#ECEEFF] text-[#2A304A] hover:bg-white dark:border-[#323958] dark:bg-[#242A42] dark:text-[#CBD3F2] dark:hover:bg-[#2C3352]'
                        }`}
                      >
                        {label}
                      </button>
                    );
                  })
                : (['All', ...ANIMAL_CATEGORIES, 'Owned'] as const).map(
                    (tab) => {
                      const active = selectedAnimalCategory === tab;
                      const label =
                        tab === 'Owned' ? `Owned (${ownedAnimalCount})` : tab;
                      return (
                        <button
                          key={tab}
                          type="button"
                          onClick={() => setSelectedAnimalCategory(tab)}
                          className={`rounded-xl border-2 px-3 py-1.5 text-xs font-extrabold transition-colors ${
                            active
                              ? 'border-[#11131C] bg-[#A3E635] text-[#11131C] shadow-[2px_2px_0px_#11131C] dark:border-[#D9F99D] dark:shadow-[2px_2px_0px_#06070C]'
                              : 'border-[#11131C]/20 bg-[#ECEEFF] text-[#2A304A] hover:bg-white dark:border-[#323958] dark:bg-[#242A42] dark:text-[#CBD3F2] dark:hover:bg-[#2C3352]'
                          }`}
                        >
                          {label}
                        </button>
                      );
                    }
                  )}
            </div>

            <div className="relative w-full @2xl:w-64 shrink-0">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#4B5270] dark:text-[#8E98C2]" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={
                  shopSection === 'animals'
                    ? 'Search animals (Nighty, cat, dog, cow, snake...)'
                    : shopSection === 'buddies'
                    ? 'Search pixel buddies...'
                    : 'Search decorations...'
                }
                aria-label="Search shop items"
                className="h-9 w-full rounded-xl border-2 border-[#11131C] bg-[#ECEEFF] pl-8 pr-8 text-xs font-semibold text-[#11131C] placeholder:text-[#64748B] focus:bg-white focus:outline-none dark:border-[#353D5E] dark:bg-[#151928] dark:text-[#F1F4FF] dark:placeholder:text-[#8E98C2]"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#4B5270] hover:text-[#11131C] dark:text-[#8E98C2] dark:hover:text-[#F1F4FF]"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>

          {(shopSection === 'buddies' || shopSection === 'animals') && (
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl border-2 border-[#11131C]/15 bg-[#ECEEFF]/90 px-3.5 py-2.5 dark:border-[#323958] dark:bg-[#1D2338]">
              <div className="text-xs font-bold text-[#2A304A] dark:text-[#CBD3F2]">
                {shopSection === 'animals'
                  ? 'Pixel Animal & Buddy Behavior'
                  : 'Screen Buddy Behavior'}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setBuddyPrefs(
                      setScreenBuddyPrefs({
                        animationsEnabled: !buddyPrefs.animationsEnabled,
                      })
                    )
                  }
                  className={`flex items-center gap-1.5 rounded-xl border-2 px-3 py-1.5 text-xs font-extrabold transition-colors ${
                    !buddyPrefs.animationsEnabled
                      ? 'border-[#11131C] bg-[#4B55F6] text-white shadow-[2px_2px_0px_#11131C] dark:border-[#8B95FF] dark:shadow-[2px_2px_0px_#06070C]'
                      : 'border-[#11131C]/20 bg-white text-[#11131C] hover:bg-[#F8FAFF] dark:border-[#353D5E] dark:bg-[#242A42] dark:text-[#F1F4FF]'
                  }`}
                >
                  <Footprints className="h-3.5 w-3.5" />
                  <span>
                    {buddyPrefs.animationsEnabled
                      ? 'Animations: ON'
                      : 'Walk Only (Anims OFF)'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setBuddyPrefs(
                      setScreenBuddyPrefs({
                        conversationsEnabled: !buddyPrefs.conversationsEnabled,
                      })
                    )
                  }
                  className={`flex items-center gap-1.5 rounded-xl border-2 px-3 py-1.5 text-xs font-extrabold transition-colors ${
                    !buddyPrefs.conversationsEnabled
                      ? 'border-[#11131C] bg-[#F43F5E] text-white shadow-[2px_2px_0px_#11131C] dark:border-[#FDA4AF] dark:shadow-[2px_2px_0px_#06070C]'
                      : 'border-[#11131C]/20 bg-white text-[#11131C] hover:bg-[#F8FAFF] dark:border-[#353D5E] dark:bg-[#242A42] dark:text-[#F1F4FF]'
                  }`}
                >
                  {buddyPrefs.conversationsEnabled ? (
                    <MessageSquare className="h-3.5 w-3.5" />
                  ) : (
                    <MessageSquareOff className="h-3.5 w-3.5" />
                  )}
                  <span>
                    {buddyPrefs.conversationsEnabled
                      ? 'Conversations: ON'
                      : 'Conversations: OFF'}
                  </span>
                </button>
              </div>
            </div>
          )}

          {/* Shop Catalog Grid */}
          {shopSection === 'animals' ? (
            filteredAnimals.length === 0 ? (
              <div className="rounded-2xl border-2 border-[#11131C] bg-[#ECEEFF] p-10 text-center shadow-[3px_3px_0px_#11131C] dark:border-[#323958] dark:bg-[#242A42] dark:shadow-[3px_3px_0px_#06070C]">
                <p className="font-display text-base font-extrabold text-[#11131C] dark:text-[#F1F4FF]">
                  {selectedAnimalCategory === 'Owned'
                    ? 'You have not adopted any Pixel Animals yet'
                    : 'No Pixel Animals match your search'}
                </p>
                <p className="mt-1 text-xs font-medium text-[#3B4260] dark:text-[#8E98C2]">
                  {selectedAnimalCategory === 'Owned'
                    ? 'Switch to All to adopt Nighty & 27 more pixel animals that interact with your Screen Buddies.'
                    : 'Try searching for Nighty, cat, dog, cow, snake, or dragon.'}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedAnimalCategory('All');
                    setSearchQuery('');
                  }}
                  className="ink-btn mt-4 rounded-xl bg-[#A3E635] px-4 py-2 text-xs font-extrabold text-[#11131C]"
                >
                  Browse All Animals
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 @md:grid-cols-2 @3xl:grid-cols-3 @5xl:grid-cols-4">
                {filteredAnimals.map((animal) => {
                  const isOwned = ownedBuddySet.has(animal.id);
                  const isActive = activeBuddySet.has(animal.id);
                  const isInspected = inspectedBuddy?.id === animal.id;
                  const canAfford = questState.vcoinBalance >= animal.price;
                  const isSignature = animal.badgeTag === 'Signature';

                  return (
                    <article
                      key={animal.id}
                      role="button"
                      tabIndex={0}
                      onClick={() => {
                        setBuddyPreviewMode('auto');
                        setAnimalPreviewSound(true);
                        setInspectedBuddy(animal);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setBuddyPreviewMode('auto');
                          setAnimalPreviewSound(true);
                          setInspectedBuddy(animal);
                        }
                      }}
                      className={`group flex cursor-pointer flex-col justify-between overflow-hidden rounded-2xl border-2 bg-[#ECEEFF] transition-transform duration-150 hover:-translate-y-0.5 dark:bg-[#242A42] ${
                        isInspected
                          ? 'border-[#A3E635] shadow-[4px_4px_0px_#A3E635] dark:border-[#A3E635] dark:shadow-[4px_4px_0px_#06070C]'
                          : isSignature
                          ? 'border-[#FACC15] shadow-[4px_4px_0px_#11131C] dark:border-[#FACC15]/80 dark:shadow-[4px_4px_0px_#06070C]'
                          : 'border-[#11131C] shadow-[3px_3px_0px_#11131C] dark:border-[#323958] dark:shadow-[3px_3px_0px_#06070C]'
                      }`}
                    >
                      {/* Animated Pixel Animal Stage */}
                      <div className="relative flex h-44 flex-col items-center justify-end overflow-hidden border-b-2 border-[#11131C] bg-[#161923] pb-5 dark:border-[#323958]">
                        {isSignature && (
                          <div
                            aria-hidden="true"
                            className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_62%,rgba(163,230,53,0.18),transparent_68%)]"
                          />
                        )}
                        <div
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-x-0 bottom-0 h-8 border-t border-white/10 bg-[#1D2233]"
                        />
                        <div className="relative z-10">
                          <LiveAnimalPreview
                            animal={animal}
                            size={86}
                            patrolWidth={52}
                          />
                        </div>
                        {isActive ? (
                          <span className="absolute right-2.5 top-2.5 rounded-md border border-[#11131C] bg-[#48E58B] px-2 py-0.5 font-mono text-[10px] font-extrabold text-[#11131C]">
                            ACTIVE
                          </span>
                        ) : isOwned ? (
                          <span className="absolute right-2.5 top-2.5 rounded-md border border-[#353D5E] bg-[#242A42] px-2 py-0.5 font-mono text-[10px] font-extrabold text-[#CBD3F2]">
                            OWNED
                          </span>
                        ) : animal.badgeTag ? (
                          <span
                            className={`absolute left-2.5 top-2.5 rounded-md border px-2 py-0.5 font-mono text-[9px] font-extrabold uppercase ${
                              isSignature
                                ? 'border-[#FACC15]/70 bg-[#FACC15] text-[#11131C]'
                                : 'border-white/15 bg-white/10 text-white/90'
                            }`}
                          >
                            {animal.badgeTag}
                          </span>
                        ) : null}
                        <span className="absolute bottom-2 left-2.5 z-10 inline-flex items-center gap-1 rounded-md border border-white/10 bg-black/55 px-1.5 py-0.5 font-mono text-[9px] font-bold text-[#D9F99D]">
                          <Volume2 className="h-2.5 w-2.5" />
                          <span>{animal.animalMeta.soundLabel.split('/')[0].trim()}</span>
                        </span>
                      </div>

                      <div className="flex flex-1 flex-col justify-between p-4">
                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <p className="font-mono text-[11px] font-bold text-[#4B5270] dark:text-[#8E98C2]">
                              {animal.animalCategory}
                            </p>
                            <span className="rounded bg-[#11131C]/10 px-1.5 py-0.5 font-mono text-[9px] font-bold text-[#3B4260] uppercase dark:bg-white/10 dark:text-[#CBD3F2]">
                              {animal.animalMeta.species}
                            </span>
                          </div>
                          <h3 className="mt-0.5 font-display text-base font-extrabold text-[#11131C] dark:text-[#F1F4FF]">
                            {animal.name}
                          </h3>
                          <p className="mt-1 line-clamp-2 text-xs font-medium text-[#4B5270] dark:text-[#9CA6C9]">
                            {animal.description}
                          </p>
                        </div>

                        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#11131C]/12 pt-3 dark:border-white/10">
                          <div className="flex shrink-0 items-center gap-1.5 font-display text-sm font-extrabold text-[#11131C] tabular-nums dark:text-[#FDE047]">
                            <VcoinLogoIcon className="h-4 w-4 shrink-0" />
                            <span>{animal.price.toLocaleString()}</span>
                          </div>

                          <button
                            type="button"
                            disabled={purchasingItemId === animal.id}
                            onClick={(e) => {
                              e.stopPropagation();
                              void handleBuddyAction(animal);
                            }}
                            className={`ink-btn inline-flex shrink-0 items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-extrabold disabled:opacity-70 ${
                              isActive
                                ? 'bg-white text-[#11131C] dark:bg-[#171B2A] dark:text-[#F1F4FF]'
                                : isOwned
                                ? 'bg-[#48E58B] text-[#11131C]'
                                : canAfford
                                ? 'bg-[#A3E635] text-[#11131C]'
                                : 'bg-[#CBD5E1] text-[#334155] dark:bg-[#323958] dark:text-[#CBD3F2]'
                            }`}
                          >
                            {purchasingItemId === animal.id ? (
                              <>
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                <span>Adopting...</span>
                              </>
                            ) : isActive ? (
                              'Deactivate'
                            ) : isOwned ? (
                              'Activate'
                            ) : (
                              'Adopt'
                            )}
                          </button>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )
          ) : shopSection === 'buddies' ? (
            filteredBuddies.length === 0 ? (
              <div className="rounded-2xl border-2 border-[#11131C] bg-[#ECEEFF] p-10 text-center shadow-[3px_3px_0px_#11131C] dark:border-[#323958] dark:bg-[#242A42] dark:shadow-[3px_3px_0px_#06070C]">
                <p className="font-display text-base font-extrabold text-[#11131C] dark:text-[#F1F4FF]">
                  {selectedBuddyCategory === 'Owned'
                    ? 'You have not unlocked any Screen Buddies yet'
                    : 'No Screen Buddies match your search'}
                </p>
                <p className="mt-1 text-xs font-medium text-[#3B4260] dark:text-[#8E98C2]">
                  {selectedBuddyCategory === 'Owned'
                    ? 'Switch to All to adopt a pixel companion that walks and breathes across your screen.'
                    : 'Clear the search filter to browse all pixel companions.'}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedBuddyCategory('All');
                    setSearchQuery('');
                  }}
                  className="ink-btn mt-4 rounded-xl bg-[#48E58B] px-4 py-2 text-xs font-extrabold text-[#11131C]"
                >
                  Browse All Buddies
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 @md:grid-cols-2 @3xl:grid-cols-3 @5xl:grid-cols-4">
                {filteredBuddies.map((buddy) => {
                  const isOwned = ownedBuddySet.has(buddy.id);
                  const isActive = activeBuddySet.has(buddy.id);
                  const isInspected = inspectedBuddy?.id === buddy.id;
                  const canAfford = questState.vcoinBalance >= buddy.price;

                  return (
                    <article
                      key={buddy.id}
                      role="button"
                      tabIndex={0}
                      onClick={() => {
                        setBuddyPreviewMode('auto');
                        setInspectedBuddy(buddy);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setBuddyPreviewMode('auto');
                          setInspectedBuddy(buddy);
                        }
                      }}
                      className={`group flex cursor-pointer flex-col justify-between overflow-hidden rounded-2xl border-2 bg-[#ECEEFF] transition-transform duration-150 hover:-translate-y-0.5 dark:bg-[#242A42] ${
                        isInspected
                          ? 'border-[#4B55F6] shadow-[4px_4px_0px_#4B55F6] dark:border-[#8B95FF] dark:shadow-[4px_4px_0px_#06070C]'
                          : 'border-[#11131C] shadow-[3px_3px_0px_#11131C] dark:border-[#323958] dark:shadow-[3px_3px_0px_#06070C]'
                      }`}
                    >
                      {/* Animated Pixel Walking Stage */}
                      <div className="relative flex h-44 flex-col items-center justify-end overflow-hidden border-b-2 border-[#11131C] bg-[#161923] pb-5 dark:border-[#323958]">
                        <div
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-x-0 bottom-0 h-8 border-t border-white/10 bg-[#1D2233]"
                        />
                        <div className="relative z-10">
                          <LiveBuddyPreview
                            buddy={buddy}
                            size={82}
                            patrolWidth={52}
                          />
                        </div>
                        {isActive ? (
                          <span className="absolute right-2.5 top-2.5 rounded-md border border-[#11131C] bg-[#48E58B] px-2 py-0.5 font-mono text-[10px] font-extrabold text-[#11131C]">
                            ACTIVE
                          </span>
                        ) : isOwned ? (
                          <span className="absolute right-2.5 top-2.5 rounded-md border border-[#353D5E] bg-[#242A42] px-2 py-0.5 font-mono text-[10px] font-extrabold text-[#CBD3F2]">
                            OWNED
                          </span>
                        ) : buddy.badgeTag ? (
                          <span className="absolute left-2.5 top-2.5 rounded-md border border-white/15 bg-white/10 px-2 py-0.5 font-mono text-[9px] font-extrabold text-white/90 uppercase">
                            {buddy.badgeTag}
                          </span>
                        ) : null}
                      </div>

                      <div className="flex flex-1 flex-col justify-between p-4">
                        <div>
                          <p className="font-mono text-[11px] font-bold text-[#4B5270] dark:text-[#8E98C2]">
                            {buddy.category}
                          </p>
                          <h3 className="mt-0.5 font-display text-base font-extrabold text-[#11131C] dark:text-[#F1F4FF]">
                            {buddy.name}
                          </h3>
                          <p className="mt-1 line-clamp-2 text-xs font-medium text-[#4B5270] dark:text-[#9CA6C9]">
                            {buddy.description}
                          </p>
                        </div>

                        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#11131C]/12 pt-3 dark:border-white/10">
                          <div className="flex shrink-0 items-center gap-1.5 font-display text-sm font-extrabold text-[#11131C] tabular-nums dark:text-[#FDE047]">
                            <VcoinLogoIcon className="h-4 w-4 shrink-0" />
                            <span>{buddy.price.toLocaleString()}</span>
                          </div>

                          <button
                            type="button"
                            disabled={purchasingItemId === buddy.id}
                            onClick={(e) => {
                              e.stopPropagation();
                              void handleBuddyAction(buddy);
                            }}
                            className={`ink-btn inline-flex shrink-0 items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-extrabold disabled:opacity-70 ${
                              isActive
                                ? 'bg-white text-[#11131C] dark:bg-[#171B2A] dark:text-[#F1F4FF]'
                                : isOwned
                                ? 'bg-[#48E58B] text-[#11131C]'
                                : canAfford
                                ? 'bg-[#4B55F6] text-white'
                                : 'bg-[#CBD5E1] text-[#334155] dark:bg-[#323958] dark:text-[#CBD3F2]'
                            }`}
                          >
                            {purchasingItemId === buddy.id ? (
                              <>
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                <span>Buying...</span>
                              </>
                            ) : isActive ? (
                              'Deactivate'
                            ) : isOwned ? (
                              'Activate'
                            ) : (
                              'Buy'
                            )}
                          </button>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )
          ) : shopSection === 'nameplates' ? (
            filteredNameplates.length === 0 ? (
              <div className="rounded-2xl border-2 border-[#11131C] bg-[#ECEEFF] p-10 text-center shadow-[3px_3px_0px_#11131C] dark:border-[#323958] dark:bg-[#242A42] dark:shadow-[3px_3px_0px_#06070C]">
                <p className="font-display text-base font-extrabold text-[#11131C] dark:text-[#F1F4FF]">
                  {selectedNameplateCategory === 'Owned'
                    ? 'You have not unlocked any Nameplates yet'
                    : 'No Nameplates match your search'}
                </p>
                <p className="mt-1 text-xs font-medium text-[#3B4260] dark:text-[#8E98C2]">
                  Nameplates appear behind your avatar &amp; name in the Member List and bottom user bar.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedNameplateCategory('All');
                    setSearchQuery('');
                  }}
                  className="ink-btn mt-4 rounded-xl bg-[#EC4899] px-4 py-2 text-xs font-extrabold text-white"
                >
                  Browse All Nameplates
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 @md:grid-cols-2 @3xl:grid-cols-3 @5xl:grid-cols-4">
                {filteredNameplates.map((plate) => {
                  const isOwned = ownedNameplateSet.has(plate.id);
                  const isEquipped = equippedNameplate === plate.id;
                  return (
                    <article
                      key={plate.id}
                      className={`group flex flex-col justify-between overflow-hidden rounded-2xl border-2 bg-[#161923] text-white transition-transform duration-150 hover:-translate-y-0.5 ${
                        isEquipped
                          ? 'border-[#48E58B] shadow-[4px_4px_0px_#48E58B]'
                          : 'border-[#11131C] shadow-[4px_4px_0px_#11131C] dark:border-[#323958] dark:shadow-[4px_4px_0px_#06070C]'
                      }`}
                    >
                      {/* Discord-style preview stack showing the nameplate centered between muted rows */}
                      <div className="relative flex flex-col justify-center gap-2.5 px-3.5 py-5">
                        {plate.badgeTag && (
                          <span className="absolute left-3 top-2.5 rounded-md border border-white/20 bg-black/55 px-2 py-0.5 font-mono text-[9px] font-black tracking-wider text-white uppercase">
                            {plate.badgeTag}
                          </span>
                        )}
                        {isEquipped && (
                          <span className="absolute right-3 top-2.5 rounded-md border border-[#11131C] bg-[#48E58B] px-2 py-0.5 font-mono text-[9px] font-black text-[#11131C]">
                            EQUIPPED
                          </span>
                        )}
                        {/* Placeholder row above */}
                        <div className="flex items-center gap-2.5 px-2 opacity-30">
                          <span className="h-6 w-6 rounded-full bg-white/30" />
                          <span className="h-2.5 w-20 rounded-full bg-white/25" />
                        </div>
                        {/* Active live nameplate preview */}
                        <NameplatePreviewBar
                          nameplate={plate}
                          avatarUrl={selfMember.avatar}
                          label={selfMember.displayName}
                        />
                        {/* Placeholder row below */}
                        <div className="flex items-center gap-2.5 px-2 opacity-30">
                          <span className="h-6 w-6 rounded-full bg-white/30" />
                          <span className="h-2.5 w-24 rounded-full bg-white/25" />
                        </div>
                      </div>

                      {/* Card Footer */}
                      <div className="flex items-center justify-between gap-2 border-t-2 border-white/10 bg-[#1C202E] px-4 py-3">
                        <div className="min-w-0">
                          <h3 className="truncate font-display text-sm font-extrabold text-white">
                            {plate.name}
                          </h3>
                          <p className="mt-0.5 flex items-center gap-1 font-mono text-[11px] font-bold text-[#FDE047] tabular-nums">
                            <VcoinLogoIcon className="h-3.5 w-3.5" />
                            <span>{plate.price.toLocaleString()}</span>
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleNameplateAction(plate)}
                          className={`ink-btn shrink-0 rounded-xl px-3.5 py-2 text-xs font-extrabold ${
                            isEquipped
                              ? 'bg-white text-[#11131C]'
                              : isOwned
                              ? 'bg-[#48E58B] text-[#11131C]'
                              : 'bg-[#EC4899] text-white hover:bg-[#F472B6]'
                          }`}
                        >
                          {isEquipped ? 'Unequip' : isOwned ? 'Equip' : 'Unlock'}
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            )
          ) : filteredItems.length === 0 ? (
            <div className="rounded-2xl border-2 border-[#11131C] bg-[#ECEEFF] p-10 text-center shadow-[3px_3px_0px_#11131C] dark:border-[#323958] dark:bg-[#242A42] dark:shadow-[3px_3px_0px_#06070C]">
              <p className="font-display text-base font-extrabold text-[#11131C] dark:text-[#F1F4FF]">
                {selectedCategory === 'Owned'
                  ? 'You have not unlocked any avatar decorations yet'
                  : 'No decorations match your search'}
              </p>
              <p className="mt-1 text-xs font-medium text-[#3B4260] dark:text-[#8E98C2]">
                {selectedCategory === 'Owned'
                  ? 'Switch to All to preview frames and unlock your first look with Vcoin.'
                  : 'Clear the search filter to browse the full catalog.'}
              </p>
              <button
                type="button"
                onClick={() => {
                  setSelectedCategory('All');
                  setSearchQuery('');
                }}
                className="ink-btn mt-4 rounded-xl bg-[#48E58B] px-4 py-2 text-xs font-extrabold text-[#11131C]"
              >
                Browse All Frames
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 @md:grid-cols-2 @3xl:grid-cols-3 @5xl:grid-cols-4">
              {filteredItems.map((item) => {
                const isOwned = ownedSet.has(item.id);
                const isEquipped = equippedId === item.id;
                const isInspected = inspectedItem?.id === item.id;
                const canAfford = questState.vcoinBalance >= item.price;

                return (
                  <article
                    key={item.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => setInspectedItem(item)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setInspectedItem(item);
                      }
                    }}
                    className={`group flex cursor-pointer flex-col justify-between overflow-hidden rounded-2xl border-2 bg-[#ECEEFF] transition-transform duration-150 hover:-translate-y-0.5 dark:bg-[#242A42] ${
                      isInspected
                        ? 'border-[#4B55F6] shadow-[4px_4px_0px_#4B55F6] dark:border-[#8B95FF] dark:shadow-[4px_4px_0px_#06070C]'
                        : 'border-[#11131C] shadow-[3px_3px_0px_#11131C] dark:border-[#323958] dark:shadow-[3px_3px_0px_#06070C]'
                    }`}
                  >
                    {/* Neutral Dark Discord-Style Showcase Stage */}
                    <div className="relative flex h-44 items-center justify-center border-b-2 border-[#11131C] bg-[#161923] dark:border-[#323958]">
                      <DecoratedAvatar
                        src={selfMember.avatar}
                        alt={item.name}
                        decorationId={item.id}
                        sizeClass="h-24 w-24"
                        imgClassName="border-2 border-[#232736] bg-[#2D3244]"
                      />
                      {isEquipped ? (
                        <span className="absolute right-2.5 top-2.5 rounded-md border border-[#11131C] bg-[#48E58B] px-2 py-0.5 font-mono text-[10px] font-extrabold text-[#11131C]">
                          EQUIPPED
                        </span>
                      ) : isOwned ? (
                        <span className="absolute right-2.5 top-2.5 rounded-md border border-[#353D5E] bg-[#242A42] px-2 py-0.5 font-mono text-[10px] font-extrabold text-[#CBD3F2]">
                          OWNED
                        </span>
                      ) : item.badgeTag ? (
                        <span className="absolute left-2.5 top-2.5 rounded-md border border-white/15 bg-white/10 px-2 py-0.5 font-mono text-[9px] font-extrabold text-white/90 uppercase">
                          {item.badgeTag}
                        </span>
                      ) : null}
                    </div>

                    {/* Uniform Card Body & Baseline Price */}
                    <div className="flex flex-1 flex-col justify-between p-4">
                      <div>
                        <p className="font-mono text-[11px] font-bold text-[#4B5270] dark:text-[#8E98C2]">
                          {item.category}
                        </p>
                        <h3 className="mt-0.5 font-display text-base font-extrabold text-[#11131C] dark:text-[#F1F4FF]">
                          {item.name}
                        </h3>
                      </div>

                      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#11131C]/12 pt-3 dark:border-white/10">
                        <div className="flex shrink-0 items-center gap-1.5 font-display text-sm font-extrabold text-[#11131C] tabular-nums dark:text-[#FDE047]">
                          <VcoinLogoIcon className="h-4 w-4 shrink-0" />
                          <span>{item.price.toLocaleString()}</span>
                        </div>

                        <div className="flex shrink-0 items-center gap-1.5">
                          {onGiftDecoration && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setErrorMessage(null);
                                setFeedbackMessage(null);
                                setGiftTargetItem(item);
                              }}
                              aria-label={`Gift ${item.name} to a friend`}
                              title={`Gift ${item.name} (${item.price.toLocaleString()} Vcoin)`}
                              className="ink-btn inline-flex shrink-0 items-center gap-1 rounded-lg bg-[#FDE047] px-2.5 py-1.5 text-xs font-extrabold text-[#11131C]"
                            >
                              <Gift className="h-3.5 w-3.5" />
                              <span>Gift</span>
                            </button>
                          )}

                          <button
                            type="button"
                            disabled={purchasingItemId === item.id}
                            onClick={(e) => {
                              e.stopPropagation();
                              void handleAction(item);
                            }}
                            className={`ink-btn inline-flex shrink-0 items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-extrabold disabled:opacity-70 ${
                              isEquipped
                                ? 'bg-white text-[#11131C] dark:bg-[#171B2A] dark:text-[#F1F4FF]'
                                : isOwned
                                ? 'bg-[#48E58B] text-[#11131C]'
                                : canAfford
                                ? 'bg-[#4B55F6] text-white'
                                : 'bg-[#CBD5E1] text-[#334155] dark:bg-[#323958] dark:text-[#CBD3F2]'
                            }`}
                          >
                            {purchasingItemId === item.id ? (
                              <>
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                <span>Buying...</span>
                              </>
                            ) : isEquipped ? (
                              'Unequip'
                            ) : isOwned ? (
                              'Equip'
                            ) : (
                              'Buy'
                            )}
                          </button>
                        </div>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Discord-Style Live Decoration Inspection Modal */}
      {inspectedItem &&
        (() => {
          const isOwned = ownedSet.has(inspectedItem.id);
          const isEquipped = equippedId === inspectedItem.id;
          const canAfford = questState.vcoinBalance >= inspectedItem.price;
          const shortfall = Math.max(
            0,
            inspectedItem.price - questState.vcoinBalance
          );

          return (
            <div
              role="dialog"
              aria-modal="true"
              aria-label={`${inspectedItem.name} Decoration Preview`}
              onClick={() => setInspectedItem(null)}
              className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 backdrop-blur-sm sm:p-5"
            >
              <div
                onClick={(e) => e.stopPropagation()}
                className="relative grid w-full max-w-4xl grid-cols-1 overflow-hidden rounded-3xl border-2 border-[#11131C] bg-[#1A1C24] text-[#F1F4FF] shadow-[10px_10px_0px_#11131C] dark:border-[#353D5E] dark:shadow-[0_24px_64px_rgba(0,0,0,0.72)] md:grid-cols-12"
              >
                {/* Left Column: Item Showcase, Price & Primary CTA */}
                <div className="flex flex-col justify-between border-b-2 border-white/10 bg-[#1B1D26] p-6 md:col-span-5 md:border-r-2 md:border-b-0">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-full border border-white/20 bg-white/10 px-2.5 py-0.5 font-mono text-[10px] font-extrabold tracking-wider text-white uppercase">
                        {inspectedItem.category}
                      </span>
                      {inspectedItem.badgeTag && (
                        <span className="rounded-full bg-[#4B55F6] px-2.5 py-0.5 font-mono text-[10px] font-extrabold tracking-wider text-white uppercase">
                          {inspectedItem.badgeTag}
                        </span>
                      )}
                    </div>

                    <div className="my-8 flex items-center justify-center">
                      <div className="relative flex h-40 w-40 items-center justify-center rounded-3xl border border-white/10 bg-[#13151C] shadow-inner">
                        <div
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-4 rounded-full opacity-35 blur-xl"
                          style={{ backgroundColor: inspectedItem.accentColor }}
                        />
                        <DecoratedAvatar
                          src={selfMember.avatar}
                          alt={inspectedItem.name}
                          decorationId={inspectedItem.id}
                          sizeClass="h-28 w-28"
                          imgClassName="border-2 border-[#232736] bg-[#2D3244]"
                        />
                      </div>
                    </div>

                    <h2 className="font-display text-2xl font-extrabold text-white">
                      {inspectedItem.name}
                    </h2>
                    <p className="mt-1.5 text-xs font-medium leading-relaxed text-[#B8C1E6]">
                      Give your avatar a new look. {inspectedItem.description}
                    </p>
                  </div>

                  <div className="mt-6 space-y-3 border-t border-white/10 pt-4">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2 font-display text-lg font-extrabold text-[#FDE047] tabular-nums">
                        <VcoinLogoIcon className="h-5 w-5" />
                        <span>{inspectedItem.price.toLocaleString()} Vcoin</span>
                      </div>
                      {isEquipped ? (
                        <span className="font-mono text-[11px] font-extrabold text-[#48E58B]">
                          EQUIPPED
                        </span>
                      ) : isOwned ? (
                        <span className="font-mono text-[11px] font-extrabold text-[#CBD3F2]">
                          OWNED
                        </span>
                      ) : !canAfford ? (
                        <span className="font-mono text-[11px] font-bold text-[#FB7185]">
                          Need {shortfall.toLocaleString()} more
                        </span>
                      ) : null}
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={purchasingItemId === inspectedItem.id}
                        onClick={() => void handleAction(inspectedItem)}
                        className={`ink-btn flex flex-1 items-center justify-center gap-2 rounded-xl py-3 text-sm font-extrabold disabled:opacity-75 ${
                          isEquipped
                            ? 'bg-[#2B3042] text-white'
                            : isOwned
                            ? 'bg-[#48E58B] text-[#11131C]'
                            : canAfford
                            ? 'bg-[#5865F2] text-white'
                            : 'bg-[#2F3448] text-[#CBD3F2]'
                        }`}
                      >
                        {purchasingItemId === inspectedItem.id ? (
                          <>
                            <Loader2 className="h-4 w-4 animate-spin" />
                            <span>Completing Purchase...</span>
                          </>
                        ) : isEquipped ? (
                          <>
                            <Check className="h-4 w-4" />
                            <span>Equipped · Unequip</span>
                          </>
                        ) : isOwned ? (
                          <>
                            <Sparkles className="h-4 w-4" />
                            <span>Equip Decoration</span>
                          </>
                        ) : (
                          <>
                            <ShoppingBag className="h-4 w-4" />
                            <span>
                              Buy for {inspectedItem.price.toLocaleString()} Vcoin
                            </span>
                          </>
                        )}
                      </button>

                      {onGiftDecoration && (
                        <button
                          type="button"
                          onClick={() => {
                            setInspectedItem(null);
                            setGiftTargetItem(inspectedItem);
                          }}
                          title={`Gift ${inspectedItem.name} to a friend`}
                          className="ink-btn flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-[#FDE047] px-4 py-3 text-sm font-extrabold text-[#11131C]"
                        >
                          <Gift className="h-4 w-4" />
                          <span>Gift</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                {/* Right Column: Discord-style Atmospheric Profile + Chat Preview */}
                <div
                  className="relative flex min-h-[420px] flex-col justify-between overflow-hidden p-5 sm:p-6 md:col-span-7"
                  style={{
                    background: `radial-gradient(circle at 30% 25%, ${inspectedItem.accentColor}45 0%, rgba(28,31,46,0.92) 55%, #11131D 100%)`,
                  }}
                >
                  {/* Top Pill & Close Button */}
                  <div className="relative z-10 flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-black/45 px-3 py-1.5 text-xs font-extrabold text-white backdrop-blur-sm">
                      <Sparkles
                        className="h-3.5 w-3.5"
                        style={{ color: inspectedItem.accentColor }}
                      />
                      <span>Avatar</span>
                    </span>

                    <button
                      type="button"
                      onClick={() => setInspectedItem(null)}
                      aria-label="Close preview"
                      className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/15 bg-black/50 text-white transition-colors hover:bg-black/75"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>

                  {/* Center-Right Profile Popover + Floating Chat Card */}
                  <div className="relative z-10 mx-auto my-6 w-full max-w-[360px]">
                    {/* Profile Card */}
                    <div className="overflow-hidden rounded-2xl border border-white/15 bg-[#1B1D27]/95 shadow-2xl backdrop-blur-md">
                      <div
                        className="h-20 bg-cover bg-center"
                        style={
                          selfMember.banner
                            ? { backgroundImage: `url(${selfMember.banner})` }
                            : {
                                background: `linear-gradient(135deg, ${inspectedItem.accentColor}75, #312E81)`,
                              }
                        }
                      />
                      <div className="px-4 pb-12">
                        <div className="-mt-10 mb-2.5 inline-block">
                          <DecoratedAvatar
                            src={selfMember.avatar}
                            alt={selfMember.displayName}
                            decorationId={inspectedItem.id}
                            sizeClass="h-20 w-20"
                            imgClassName="border-[3px] border-[#1B1D27] bg-[#2D3244]"
                            statusDotClass="bg-[#22C55E]"
                            statusDotSizeClass="h-4 w-4 border-[3px] border-[#1B1D27]"
                          />
                        </div>

                        <div className="flex items-center gap-1.5">
                          <span className="truncate font-display text-lg font-extrabold text-white">
                            {selfMember.displayName}
                          </span>
                          <HubRoleBadge
                            role={selfMember.hubRole}
                            isOwner={selfMember.isOwner}
                            size="xs"
                          />
                          <VoskPlusBadge tier={resolvedVoskPlusTier} size="xs" />
                        </div>
                        <p className="font-mono text-xs font-semibold text-[#A1A8C7]">
                          @{selfMember.username}
                        </p>
                      </div>
                    </div>

                    {/* Overlapping Live Chat Message Mockup (like Discord screenshot) */}
                    <div className="relative -mt-8 ml-6 rounded-2xl border border-white/15 bg-[#232634] p-3.5 shadow-[0_14px_34px_rgba(0,0,0,0.55)]">
                      <div className="flex items-start gap-2.5">
                        <DecoratedAvatar
                          src={selfMember.avatar}
                          alt={selfMember.displayName}
                          decorationId={inspectedItem.id}
                          sizeClass="h-9 w-9"
                          imgClassName="border border-[#11131C] bg-[#2D3244]"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-baseline gap-2">
                            <span className="truncate text-xs font-extrabold text-white">
                              {selfMember.displayName}
                            </span>
                            <span className="font-mono text-[10px] font-medium text-[#8E98C2]">
                              Today at 12:36 PM
                            </span>
                          </div>
                          <p className="mt-0.5 text-xs font-medium text-[#E5EAFF]">
                            Look at my beautiful decoration
                          </p>
                        </div>
                      </div>

                      <div className="mt-3 flex items-center justify-between rounded-xl border border-white/10 bg-[#181A24] px-2.5 py-2 text-[#8E98C2]">
                        <span className="flex h-5 w-5 items-center justify-center rounded-full bg-white/15 text-white">
                          <Plus className="h-3.5 w-3.5" />
                        </span>
                        <Smile className="h-4 w-4 opacity-80" />
                      </div>
                    </div>
                  </div>

                  <div className="relative z-10 text-center font-mono text-[10px] font-bold text-white/55">
                    Live preview with your avatar &amp; profile banner
                  </div>
                </div>
              </div>
            </div>
          );
        })()}

      {/* Live Screen Buddy & Pixel Animal Inspection Modal */}
      {inspectedBuddy &&
        (() => {
          const isAnimal = isPixelAnimalItem(inspectedBuddy);
          const isOwned = ownedBuddySet.has(inspectedBuddy.id);
          const isActive = activeBuddySet.has(inspectedBuddy.id);
          const canAfford = questState.vcoinBalance >= inspectedBuddy.price;
          const shortfall = Math.max(
            0,
            inspectedBuddy.price - questState.vcoinBalance
          );
          const humanPreviewMode =
            buddyPreviewMode === 'sleep' ? 'sit' : buddyPreviewMode;

          return (
            <div
              role="dialog"
              aria-modal="true"
              aria-label={`${inspectedBuddy.name} Preview`}
              onClick={() => {
                setInspectedBuddy(null);
                setAnimalPreviewSound(false);
              }}
              className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 backdrop-blur-sm sm:p-5"
            >
              <div
                onClick={(e) => e.stopPropagation()}
                className="relative grid w-full max-w-4xl grid-cols-1 overflow-hidden rounded-3xl border-2 border-[#11131C] bg-[#1A1C24] text-[#F1F4FF] shadow-[10px_10px_0px_#11131C] dark:border-[#353D5E] md:grid-cols-12"
              >
                <div className="flex flex-col justify-between border-b-2 border-white/10 bg-[#1B1D26] p-6 md:col-span-5 md:border-r-2 md:border-b-0">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-full border border-white/20 bg-white/10 px-2.5 py-0.5 font-mono text-[10px] font-extrabold tracking-wider text-white uppercase">
                        {isAnimal
                          ? inspectedBuddy.animalCategory
                          : inspectedBuddy.category}
                      </span>
                      {inspectedBuddy.badgeTag && (
                        <span
                          className={`rounded-full px-2.5 py-0.5 font-mono text-[10px] font-extrabold tracking-wider uppercase ${
                            inspectedBuddy.badgeTag === 'Signature'
                              ? 'bg-[#FACC15] text-[#11131C]'
                              : 'bg-[#4B55F6] text-white'
                          }`}
                        >
                          {inspectedBuddy.badgeTag}
                        </span>
                      )}
                      {isAnimal && (
                        <span className="rounded-full border border-[#A3E635]/40 bg-[#A3E635]/15 px-2.5 py-0.5 font-mono text-[10px] font-extrabold text-[#D9F99D]">
                          {inspectedBuddy.animalMeta.soundLabel}
                        </span>
                      )}
                    </div>

                    <div className="my-6 flex flex-col items-center justify-center rounded-3xl border border-white/10 bg-[#13151C] py-6">
                      {isAnimal ? (
                        <LiveAnimalPreview
                          animal={inspectedBuddy}
                          size={98}
                          patrolWidth={90}
                          forcedMode={buddyPreviewMode}
                          showSoundBubble={animalPreviewSound}
                        />
                      ) : (
                        <LiveBuddyPreview
                          buddy={inspectedBuddy}
                          size={96}
                          patrolWidth={90}
                          forcedMode={humanPreviewMode}
                        />
                      )}
                      <div className="mt-4 flex flex-wrap items-center justify-center gap-1.5">
                        {(isAnimal
                          ? (['auto', 'walk', 'idle', 'sit', 'hop', 'sleep'] as const)
                          : (['auto', 'walk', 'idle', 'sit', 'hop'] as const)
                        ).map((m) => (
                          <button
                            key={m}
                            type="button"
                            onClick={() => setBuddyPreviewMode(m)}
                            className={`rounded-lg px-2 py-1 font-mono text-[10px] font-extrabold uppercase ${
                              buddyPreviewMode === m
                                ? 'bg-[#48E58B] text-[#11131C]'
                                : 'bg-white/10 text-[#CBD3F2] hover:bg-white/20'
                            }`}
                          >
                            {m === 'idle'
                              ? 'Breathe'
                              : m === 'sit' && isAnimal
                              ? 'Loaf / Sit'
                              : m}
                          </button>
                        ))}
                        {isAnimal && (
                          <button
                            type="button"
                            onClick={() => setAnimalPreviewSound((prev) => !prev)}
                            className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 font-mono text-[10px] font-extrabold uppercase ${
                              animalPreviewSound
                                ? 'bg-[#A3E635] text-[#11131C]'
                                : 'bg-white/10 text-[#D9F99D] hover:bg-white/20'
                            }`}
                          >
                            <Volume2 className="h-3 w-3" />
                            <span>Hear Sound</span>
                          </button>
                        )}
                      </div>
                    </div>

                    <h2 className="font-display text-2xl font-extrabold text-white">
                      {inspectedBuddy.name}
                    </h2>
                    <p className="mt-1.5 text-xs font-medium leading-relaxed text-[#B8C1E6]">
                      {inspectedBuddy.description}
                    </p>
                  </div>

                  <div className="mt-6 space-y-3 border-t border-white/10 pt-4">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2 font-display text-lg font-extrabold text-[#FDE047] tabular-nums">
                        <VcoinLogoIcon className="h-5 w-5" />
                        <span>{inspectedBuddy.price.toLocaleString()} Vcoin</span>
                      </div>
                      {isActive ? (
                        <span className="font-mono text-[11px] font-extrabold text-[#48E58B]">
                          ACTIVE ON SCREEN
                        </span>
                      ) : isOwned ? (
                        <span className="font-mono text-[11px] font-extrabold text-[#CBD3F2]">
                          OWNED
                        </span>
                      ) : !canAfford ? (
                        <span className="font-mono text-[11px] font-bold text-[#FB7185]">
                          Need {shortfall.toLocaleString()} more
                        </span>
                      ) : null}
                    </div>

                    <button
                      type="button"
                      disabled={purchasingItemId === inspectedBuddy.id}
                      onClick={() => void handleBuddyAction(inspectedBuddy)}
                      className={`ink-btn flex w-full items-center justify-center gap-2 rounded-xl py-3 text-sm font-extrabold disabled:opacity-75 ${
                        isActive
                          ? 'bg-[#2B3042] text-white'
                          : isOwned
                          ? 'bg-[#48E58B] text-[#11131C]'
                          : canAfford
                          ? 'bg-[#5865F2] text-white'
                          : 'bg-[#2F3448] text-[#CBD3F2]'
                      }`}
                    >
                      {purchasingItemId === inspectedBuddy.id ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin" />
                          <span>Completing Purchase...</span>
                        </>
                      ) : isActive ? (
                        <>
                          <Check className="h-4 w-4" />
                          <span>Active · Hide from Screen</span>
                        </>
                      ) : isOwned ? (
                        <>
                          <Sparkles className="h-4 w-4" />
                          <span>Activate on Screen</span>
                        </>
                      ) : (
                        <>
                          <ShoppingBag className="h-4 w-4" />
                          <span>
                            Buy for {inspectedBuddy.price.toLocaleString()} Vcoin
                          </span>
                        </>
                      )}
                    </button>
                  </div>
                </div>

                {/* Right Column: Live Screen Roaming Simulation */}
                <div
                  className="relative flex min-h-[380px] flex-col justify-between overflow-hidden p-5 sm:p-6 md:col-span-7"
                  style={{
                    background: `radial-gradient(circle at 30% 25%, ${inspectedBuddy.accentColor}45 0%, rgba(28,31,46,0.94) 55%, #11131D 100%)`,
                  }}
                >
                  <div className="relative z-10 flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-black/45 px-3 py-1.5 text-xs font-extrabold text-white backdrop-blur-sm">
                      <Sparkles
                        className="h-3.5 w-3.5"
                        style={{ color: inspectedBuddy.accentColor }}
                      />
                      <span>Screen Roaming Preview</span>
                    </span>

                    <button
                      type="button"
                      onClick={() => {
                        setInspectedBuddy(null);
                        setAnimalPreviewSound(false);
                      }}
                      aria-label="Close buddy preview"
                      className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/15 bg-black/50 text-white transition-colors hover:bg-black/75"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="relative my-6 flex flex-1 flex-col justify-between rounded-2xl border border-white/15 bg-[#151826]/90 p-4 shadow-2xl">
                    <div className="flex items-center gap-2 border-b border-white/10 pb-2.5">
                      <span className="h-2.5 w-2.5 rounded-full bg-[#F43F5E]" />
                      <span className="h-2.5 w-2.5 rounded-full bg-[#FDE047]" />
                      <span className="h-2.5 w-2.5 rounded-full bg-[#48E58B]" />
                      <span className="ml-2 font-mono text-[11px] font-bold text-[#9CA6C9]">
                        Voskchat Workspace
                      </span>
                    </div>

                    <div className="my-auto flex flex-col items-center justify-center py-6">
                      {isAnimal ? (
                        <LiveAnimalPreview
                          animal={inspectedBuddy}
                          size={108}
                          patrolWidth={160}
                          forcedMode={buddyPreviewMode}
                          showSoundBubble={animalPreviewSound}
                        />
                      ) : (
                        <LiveBuddyPreview
                          buddy={inspectedBuddy}
                          size={104}
                          patrolWidth={160}
                          forcedMode={humanPreviewMode}
                        />
                      )}
                    </div>

                    <div className="rounded-xl border border-white/10 bg-black/35 px-3 py-2 text-center font-mono text-[11px] font-bold text-[#CBD3F2]">
                      {isAnimal
                        ? `10,000+ animations, pure ${inspectedBuddy.animalMeta.species} sounds (${inspectedBuddy.animalMeta.soundLabel}), and live conversations with your human Screen Buddies!`
                        : 'Walks across your screen, breathes, blinks & reacts when you click or drag!'}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          );
        })()}
      {/* Celebratory Purchase Completed & Invoice Receipt Modal */}
      {purchaseSuccess && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Purchase Completed"
          onClick={() => setPurchaseSuccess(null)}
          className="fixed inset-0 z-[60] flex items-center justify-center bg-[#090B14]/85 p-4 backdrop-blur-md"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="vosk-gift-pop relative w-full max-w-[440px] overflow-hidden rounded-[28px] border-[2.5px] border-[#11131C] bg-[#ECEEFF] text-[#11131C] shadow-[10px_10px_0px_#11131C] dark:border-[#48E58B]/75 dark:bg-[#171B2B] dark:text-[#F1F4FF] dark:shadow-[0_24px_70px_rgba(0,0,0,0.75),0_0_0_1px_rgba(72,229,139,0.2)]"
          >
            <button
              type="button"
              onClick={() => setPurchaseSuccess(null)}
              aria-label="Close purchase confirmation"
              className="absolute right-3.5 top-3.5 z-20 flex h-8 w-8 items-center justify-center rounded-xl border-2 border-[#11131C] bg-white/95 text-[#11131C] shadow-[2px_2px_0px_#11131C] transition-transform hover:-translate-y-0.5 hover:bg-[#FFE4E8] dark:border-[#353D5E] dark:bg-[#1F253A] dark:text-[#F1F4FF] dark:shadow-[2px_2px_0px_#06070C]"
            >
              <X className="h-4 w-4" />
            </button>

            {/* Festive Emerald Celebration Stage */}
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
              <span
                aria-hidden="true"
                className="vosk-gift-shine pointer-events-none absolute inset-y-0 left-0 w-24 bg-white/35 blur-[3px]"
              />

              {/* Animated Avatar + Burst Confetti + Checkmark Badge */}
              <div className="relative mx-auto mb-3.5 flex h-28 w-28 items-center justify-center">
                <span
                  aria-hidden="true"
                  className="vosk-purchase-ring pointer-events-none absolute inset-0 rounded-full border-[3px] border-white/80"
                />
                <span
                  aria-hidden="true"
                  className="vosk-purchase-ring pointer-events-none absolute inset-2 rounded-full border-2 border-[#FDE047]/90"
                  style={{ animationDelay: '450ms' }}
                />

                {PURCHASE_CONFETTI.map((p, idx) => (
                  <span
                    key={idx}
                    aria-hidden="true"
                    className={`vosk-confetti-pop pointer-events-none absolute border border-[#11131C]/80 ${p.shape}`}
                    style={
                      {
                        backgroundColor: p.color,
                        animationDelay: p.delay,
                        '--tx': p.tx,
                        '--ty': p.ty,
                        '--rot': p.rot,
                      } as React.CSSProperties
                    }
                  />
                ))}

                <div className="vosk-check-pop relative flex h-24 w-24 items-center justify-center rounded-[26px] border-[2.5px] border-[#11131C] bg-[#161923] shadow-[5px_5px_0px_#11131C]">
                  {purchaseSuccess.buddy ? (
                    <LiveBuddyPreview
                      buddy={purchaseSuccess.buddy}
                      size={74}
                      patrolWidth={0}
                      forcedMode="hop"
                    />
                  ) : purchaseSuccess.item ? (
                    <DecoratedAvatar
                      src={selfMember.avatar}
                      alt={purchaseSuccess.item.name}
                      decorationId={purchaseSuccess.item.id}
                      sizeClass="h-[72px] w-[72px]"
                      imgClassName="border-2 border-[#232736] bg-[#2D3244]"
                    />
                  ) : null}
                  <span className="absolute -bottom-2 -right-2 flex h-8 w-8 items-center justify-center rounded-full border-2 border-[#11131C] bg-[#FDE047] text-[#11131C] shadow-[2px_2px_0px_#11131C]">
                    <CheckCircle2 className="h-4.5 w-4.5 stroke-[2.5]" />
                  </span>
                </div>
              </div>

              <span className="relative inline-flex items-center gap-1 rounded-full border-2 border-[#11131C] bg-white px-3 py-0.5 font-mono text-[10px] font-extrabold tracking-wider text-[#11131C] uppercase shadow-[2px_2px_0px_#11131C]">
                <Sparkles className="h-3 w-3 text-[#4B55F6]" />
                Purchase Complete
              </span>

              <h2 className="relative mt-2.5 font-display text-2xl font-extrabold tracking-tight text-[#11131C]">
                {(purchaseSuccess.buddy ?? purchaseSuccess.item)?.name} Unlocked!
              </h2>
              <p className="relative mt-1 text-xs font-bold text-[#064E3B]">
                {purchaseSuccess.buddy
                  ? 'Your pixel buddy is now roaming live across your screen!'
                  : 'Your purchase was completed & equipped automatically.'}
              </p>
            </div>

            {/* Ticket / Invoice Card */}
            <div className="space-y-4 p-5">
              <div className="vosk-receipt-slide rounded-2xl border-2 border-dashed border-[#11131C]/35 bg-white p-4 shadow-[3px_3px_0px_rgba(17,19,28,0.1)] dark:border-[#3A4366] dark:bg-[#111524]">
                <div className="flex items-center justify-between gap-2 border-b border-[#11131C]/12 pb-3 dark:border-white/10">
                  <div>
                    <p className="font-mono text-[10px] font-extrabold tracking-wider text-[#4B5270] uppercase dark:text-[#8E98C2]">
                      Invoice ID
                    </p>
                    <p className="mt-0.5 font-mono text-sm font-extrabold tracking-wide text-[#4B55F6] dark:text-[#8B95FF]">
                      {purchaseSuccess.invoice.invoiceId}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      void handleCopyInvoiceId(purchaseSuccess.invoice.invoiceId)
                    }
                    className="inline-flex items-center gap-1.5 rounded-xl border-[1.5px] border-[#11131C] bg-[#ECEEFF] px-2.5 py-1.5 font-mono text-[11px] font-extrabold text-[#11131C] transition-colors hover:bg-[#DCE0FF] dark:border-[#353D5E] dark:bg-[#1E2336] dark:text-[#F1F4FF] dark:hover:bg-[#2A314D]"
                  >
                    {copiedInvoiceId ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-[#15803D] dark:text-[#48E58B]" />
                        <span>Copied!</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        <span>Copy ID</span>
                      </>
                    )}
                  </button>
                </div>

                <div className="mt-3 grid grid-cols-2 gap-3 text-xs">
                  <div>
                    <p className="font-mono text-[10px] font-bold text-[#64748B] uppercase dark:text-[#8E98C2]">
                      Amount Paid
                    </p>
                    <p className="mt-0.5 flex items-center gap-1.5 font-display text-sm font-extrabold text-[#11131C] tabular-nums dark:text-[#FDE047]">
                      <VcoinLogoIcon className="h-4 w-4 shrink-0" />
                      <span>
                        {purchaseSuccess.invoice.price.toLocaleString()} Vcoin
                      </span>
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-mono text-[10px] font-bold text-[#64748B] uppercase dark:text-[#8E98C2]">
                      Date &amp; Time
                    </p>
                    <p className="mt-0.5 font-mono text-[11px] font-bold text-[#11131C] dark:text-[#E5EAFF]">
                      {new Date(
                        purchaseSuccess.invoice.purchasedAtMs
                      ).toLocaleString(undefined, {
                        month: 'short',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </p>
                  </div>
                </div>

                <div className="mt-3 flex items-center justify-between rounded-xl border border-[#11131C]/10 bg-[#F4F6FF] px-3 py-2 text-[11px] font-bold dark:border-white/10 dark:bg-[#191E31]">
                  <span className="text-[#4B5270] dark:text-[#8E98C2]">
                    Saved to Profile Settings
                  </span>
                  <span className="rounded-md bg-[#D1FAE5] px-2 py-0.5 font-mono text-[10px] font-extrabold text-[#065F46] dark:bg-[#103227] dark:text-[#6EE7B7]">
                    PAID · RECEIPT SAVED
                  </span>
                </div>
              </div>

              <div className="flex flex-col gap-2 sm:flex-row">
                {onOpenPurchaseInvoices && (
                  <button
                    type="button"
                    onClick={() => {
                      setPurchaseSuccess(null);
                      onOpenPurchaseInvoices();
                    }}
                    className="ink-btn flex flex-1 items-center justify-center gap-1.5 rounded-2xl bg-white py-3 text-xs font-extrabold text-[#11131C] dark:bg-[#242A42] dark:text-[#F1F4FF]"
                  >
                    <Receipt className="h-4 w-4 text-[#4B55F6] dark:text-[#8B95FF]" />
                    <span>View in Settings</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setPurchaseSuccess(null)}
                  className="ink-btn flex-1 rounded-2xl bg-[#4B55F6] py-3 text-xs font-extrabold text-white"
                >
                  Awesome!
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
      {/* Gift Avatar Decoration Modal */}
      {giftTargetItem && onGiftDecoration && (
        <GiftDecorationModal
          item={giftTargetItem}
          recipients={giftRecipients}
          selfVcoinBalance={questState.vcoinBalance}
          onSendDecorationGift={async (item, recipient, note) => {
            const invoice = await onGiftDecoration(item, recipient, note);
            setFeedbackMessage(
              invoice
                ? `Gifted ${item.name} to @${recipient.username} (Invoice ${invoice.invoiceId})!`
                : `Gifted ${item.name} to @${recipient.username}!`
            );
          }}
          onClose={() => setGiftTargetItem(null)}
        />
      )}
    </div>
  );
};
