import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Coins,
  Menu,
  PanelRight,
  Plus,
  Search,
  ShoppingBag,
  Smile,
  Sparkles,
  X,
} from 'lucide-react';
import { MemberPresence, UserQuestState } from '../types/voice';
import {
  AVATAR_DECORATIONS,
  AvatarDecorationItem,
  DecorationCategory,
  normalizeDecorationId,
} from '../utils/avatarDecorations';
import { DecoratedAvatar } from './AvatarDecorationFrame';
import { HubRoleBadge } from './OwnerBadge';
import { VcoinLogoIcon } from './QuestsView';

interface ShopViewProps {
  selfMember: MemberPresence;
  questState: UserQuestState;
  onBuyDecoration: (item: AvatarDecorationItem) => Promise<void> | void;
  onEquipDecoration: (decorationId: string | null) => Promise<void> | void;
  onOpenMobileSidebar: () => void;
  isRightPanelOpen: boolean;
  onToggleRightPanel: () => void;
}

type ShopFilterTab = 'All' | DecorationCategory | 'Owned';

export const ShopView: React.FC<ShopViewProps> = ({
  selfMember,
  questState,
  onBuyDecoration,
  onEquipDecoration,
  onOpenMobileSidebar,
  isRightPanelOpen,
  onToggleRightPanel,
}) => {
  const ownedSet = useMemo(
    () => new Set(questState.ownedDecorations ?? []),
    [questState.ownedDecorations]
  );
  const equippedId = normalizeDecorationId(
    questState.equippedDecorationId ?? selfMember.avatarDecoration
  );

  const [selectedCategory, setSelectedCategory] = useState<ShopFilterTab>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [inspectedItem, setInspectedItem] =
    useState<AvatarDecorationItem | null>(null);
  const [feedbackMessage, setFeedbackMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!inspectedItem) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setInspectedItem(null);
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [inspectedItem]);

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

  const handleAction = (item: AvatarDecorationItem) => {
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

    void onBuyDecoration(item);
    setFeedbackMessage(
      `Unlocked and equipped ${item.name} for ${item.price.toLocaleString()} Vcoin.`
    );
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
              Avatar Decoration Shop
            </h1>
            <p className="hidden truncate text-[11px] font-semibold text-[#3B4260] dark:text-[#8E98C2] sm:block">
              Click any avatar frame below to preview it live on your profile &amp; chat
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <div
            aria-label={`Your Vcoin balance: ${questState.vcoinBalance}`}
            className="flex items-center gap-2 rounded-xl border-2 border-[#11131C] bg-[#FFFBEB] px-3 py-1.5 shadow-[2.5px_2.5px_0px_#11131C] dark:border-[#FACC15]/70 dark:bg-[#2B2410] dark:shadow-[2.5px_2.5px_0px_#06070C]"
          >
            <VcoinLogoIcon className="h-6 w-6 shrink-0" />
            <div className="leading-none">
              <span className="block font-mono text-[9px] font-extrabold tracking-wider text-[#92400E] uppercase dark:text-[#FDE68A]">
                Balance
              </span>
              <span className="font-display text-sm font-extrabold text-[#11131C] tabular-nums dark:text-[#FDE047]">
                {questState.vcoinBalance.toLocaleString()}
              </span>
            </div>
          </div>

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
      <div className="flex-1 overflow-y-auto p-4 sm:p-6">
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

            <div className="relative flex flex-col items-center justify-between gap-6 md:flex-row">
              {/* Left: Vcoin Coin Showcase + Promo Copy */}
              <div className="flex flex-col items-center gap-5 text-center sm:flex-row sm:text-left">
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
                  <h2 className="mt-2 font-display text-2xl font-extrabold tracking-tight text-[#11131C] sm:text-3xl">
                    Spend Your Vcoin, Upgrade Your Look!
                  </h2>
                  <p className="mt-1.5 text-xs font-bold leading-relaxed text-[#451A03]/90 sm:text-sm">
                    Turn your Quest rewards and Gift drops into animated avatar
                    decorations that glow across every voice room, DM, and chat
                    channel.
                  </p>
                </div>
              </div>

              {/* Right: Wallet Stats + Quick Preview / Unequip CTA */}
              <div className="flex w-full shrink-0 flex-col gap-2.5 rounded-2xl border-2 border-[#11131C] bg-[#141724] p-4 text-white shadow-[4px_4px_0px_#11131C] md:w-64">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[10px] font-bold tracking-wider text-[#CBD3F2] uppercase">
                    Your Wallet
                  </span>
                  <span className="rounded-md border border-[#FACC15]/40 bg-[#2B2410] px-2 py-0.5 font-mono text-[10px] font-extrabold text-[#FDE047] tabular-nums">
                    {ownedSet.size}/{AVATAR_DECORATIONS.length} Owned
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
                    onClick={() => setInspectedItem(featuredPromoItem)}
                    className="ink-btn flex-1 rounded-xl bg-[#4B55F6] px-3 py-2 text-xs font-extrabold text-white"
                  >
                    Featured Look
                  </button>
                  {equippedId && (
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

          {/* Filter & Search Toolbar */}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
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
              })}
            </div>

            <div className="relative min-w-[220px]">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#4B5270] dark:text-[#8E98C2]" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search decorations..."
                aria-label="Search avatar decorations"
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

          {/* Decoration Catalog Grid */}
          {filteredItems.length === 0 ? (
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
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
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

                      <div className="mt-4 flex items-center justify-between gap-2 border-t border-[#11131C]/12 pt-3 dark:border-white/10">
                        <div className="flex items-center gap-1.5 font-display text-sm font-extrabold text-[#11131C] tabular-nums dark:text-[#FDE047]">
                          <VcoinLogoIcon className="h-4 w-4 shrink-0" />
                          <span>{item.price.toLocaleString()}</span>
                        </div>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleAction(item);
                          }}
                          className={`ink-btn rounded-lg px-3 py-1.5 text-xs font-extrabold ${
                            isEquipped
                              ? 'bg-white text-[#11131C] dark:bg-[#171B2A] dark:text-[#F1F4FF]'
                              : isOwned
                              ? 'bg-[#48E58B] text-[#11131C]'
                              : canAfford
                              ? 'bg-[#4B55F6] text-white'
                              : 'bg-[#CBD5E1] text-[#334155] dark:bg-[#323958] dark:text-[#CBD3F2]'
                          }`}
                        >
                          {isEquipped
                            ? 'Unequip'
                            : isOwned
                            ? 'Equip'
                            : 'Buy'}
                        </button>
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

                    <button
                      type="button"
                      onClick={() => handleAction(inspectedItem)}
                      className={`ink-btn flex w-full items-center justify-center gap-2 rounded-xl py-3 text-sm font-extrabold ${
                        isEquipped
                          ? 'bg-[#2B3042] text-white'
                          : isOwned
                          ? 'bg-[#48E58B] text-[#11131C]'
                          : canAfford
                          ? 'bg-[#5865F2] text-white'
                          : 'bg-[#2F3448] text-[#CBD3F2]'
                      }`}
                    >
                      {isEquipped ? (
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
    </div>
  );
};
