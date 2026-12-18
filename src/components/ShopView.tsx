import React, { useMemo, useState } from 'react';
import {
  Check,
  Menu,
  PanelRight,
  Search,
  ShoppingBag,
  Sparkles,
  X,
} from 'lucide-react';
import { MemberPresence, UserQuestState } from '../types/voice';
import {
  AVATAR_DECORATIONS,
  AvatarDecorationItem,
  DecorationCategory,
  getAvatarDecorationById,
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
  const [previewId, setPreviewId] = useState<string>(
    equippedId ?? AVATAR_DECORATIONS[0].id
  );
  const [feedbackMessage, setFeedbackMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const spotlightItem = useMemo(
    () => getAvatarDecorationById(previewId) ?? AVATAR_DECORATIONS[0],
    [previewId]
  );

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
      onEquipDecoration(nextEquip);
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

    onBuyDecoration(item);
    setPreviewId(item.id);
    setFeedbackMessage(
      `Unlocked and equipped ${item.name} for ${item.price.toLocaleString()} Vcoin.`
    );
  };

  const spotlightOwned = ownedSet.has(spotlightItem.id);
  const spotlightEquipped = equippedId === spotlightItem.id;
  const canAffordSpotlight = questState.vcoinBalance >= spotlightItem.price;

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
              Unlock animated frames with Vcoin and try them live on your avatar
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

          {/* Spotlight + Live Profile Try-On Stage */}
          <section
            aria-label="Decoration Spotlight and Profile Preview"
            className="grid grid-cols-1 gap-5 lg:grid-cols-12"
          >
            {/* Spotlight Detail */}
            <div className="flex flex-col justify-between rounded-2xl border-2 border-[#11131C] bg-[#ECEEFF] p-5 shadow-[4px_4px_0px_#11131C] dark:border-[#323958] dark:bg-[#242A42] dark:shadow-[4px_4px_0px_#06070C] lg:col-span-7">
              <div className="flex flex-col items-center gap-6 sm:flex-row">
                <div className="flex h-36 w-36 shrink-0 items-center justify-center rounded-2xl border-2 border-[#11131C] bg-[#161923] shadow-[3px_3px_0px_#11131C] dark:border-[#353D5E] dark:shadow-[3px_3px_0px_#06070C]">
                  <DecoratedAvatar
                    src={selfMember.avatar}
                    alt={selfMember.displayName}
                    decorationId={spotlightItem.id}
                    sizeClass="h-24 w-24"
                    imgClassName="border-2 border-[#11131C] bg-[#2B3045] dark:border-[#07090E]"
                  />
                </div>

                <div className="min-w-0 flex-1 text-center sm:text-left">
                  <p className="font-mono text-[11px] font-extrabold tracking-wider text-[#4B55F6] uppercase dark:text-[#8B95FF]">
                    {spotlightItem.category}
                  </p>
                  <h2 className="mt-1 font-display text-2xl font-extrabold tracking-tight text-[#11131C] dark:text-[#F1F4FF]">
                    {spotlightItem.name}
                  </h2>
                  <p className="mt-1.5 text-xs font-medium leading-relaxed text-[#3B4260] dark:text-[#CBD3F2]">
                    {spotlightItem.description}
                  </p>

                  <div className="mt-4 flex flex-wrap items-center justify-center gap-3 sm:justify-start">
                    <div className="inline-flex items-center gap-1.5 font-display text-base font-extrabold text-[#11131C] tabular-nums dark:text-[#FDE047]">
                      <VcoinLogoIcon className="h-5 w-5" />
                      <span>{spotlightItem.price.toLocaleString()} Vcoin</span>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleAction(spotlightItem)}
                      className={`ink-btn inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-extrabold ${
                        spotlightEquipped
                          ? 'bg-[#ECEEFF] text-[#11131C] dark:bg-[#171B2A] dark:text-[#F1F4FF]'
                          : spotlightOwned
                          ? 'bg-[#48E58B] text-[#11131C]'
                          : canAffordSpotlight
                          ? 'bg-[#4B55F6] text-white'
                          : 'bg-[#CBD5E1] text-[#334155] dark:bg-[#323958] dark:text-[#CBD3F2]'
                      }`}
                    >
                      {spotlightEquipped ? (
                        <>
                          <Check className="h-3.5 w-3.5" />
                          <span>Equipped (Unequip)</span>
                        </>
                      ) : spotlightOwned ? (
                        <>
                          <Sparkles className="h-3.5 w-3.5" />
                          <span>Equip Frame</span>
                        </>
                      ) : (
                        <>
                          <ShoppingBag className="h-3.5 w-3.5" />
                          <span>Buy for {spotlightItem.price.toLocaleString()}</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </div>

              <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-[#11131C]/15 pt-3 text-[11px] font-semibold text-[#3B4260] dark:border-white/10 dark:text-[#8E98C2]">
                <span>
                  Click any card below to preview it live on your profile before unlocking.
                </span>
                {equippedId && (
                  <button
                    type="button"
                    onClick={() => {
                      onEquipDecoration(null);
                      setFeedbackMessage('Avatar decoration removed.');
                    }}
                    className="font-mono text-[11px] font-extrabold text-[#E11D48] hover:underline dark:text-[#FB7185]"
                  >
                    Unequip Active Frame
                  </button>
                )}
              </div>
            </div>

            {/* Live Discord-Style Profile Try-On Card */}
            <div className="overflow-hidden rounded-2xl border-2 border-[#11131C] bg-[#ECEEFF] shadow-[4px_4px_0px_#11131C] dark:border-[#323958] dark:bg-[#1E2336] dark:shadow-[4px_4px_0px_#06070C] lg:col-span-5">
              <div
                className="relative h-20 border-b-2 border-[#11131C] bg-[#4B55F6] bg-cover bg-center dark:border-[#323958]"
                style={
                  selfMember.banner
                    ? { backgroundImage: `url(${selfMember.banner})` }
                    : undefined
                }
              >
                {!selfMember.banner && (
                  <div
                    aria-hidden="true"
                    className="absolute inset-0 opacity-20"
                    style={{
                      backgroundImage:
                        'radial-gradient(#FFFFFF 1.5px, transparent 1.5px)',
                      backgroundSize: '12px 12px',
                    }}
                  />
                )}
                <span className="absolute right-3 top-2.5 rounded-md border border-[#11131C] bg-[#11131C]/80 px-2 py-0.5 font-mono text-[10px] font-extrabold text-white">
                  TRY-ON PREVIEW
                </span>
              </div>

              <div className="px-4 pb-4">
                <div className="relative z-10 flex items-end gap-3">
                  <div className="-mt-9 shrink-0">
                    <DecoratedAvatar
                      src={selfMember.avatar}
                      alt={selfMember.displayName}
                      decorationId={spotlightItem.id}
                      sizeClass="h-[72px] w-[72px]"
                      imgClassName="border-[3px] border-[#11131C] bg-white shadow-[2px_2px_0px_#11131C] dark:border-[#07090E]"
                      statusDotClass="bg-[#22C55E]"
                      statusDotSizeClass="h-4 w-4 border-[2.5px]"
                    />
                  </div>
                  <div className="min-w-0 pb-1">
                    <div className="flex items-center gap-1.5">
                      <span className="truncate font-display text-base font-extrabold text-[#11131C] dark:text-[#F1F4FF]">
                        {selfMember.displayName}
                      </span>
                      <HubRoleBadge
                        role={selfMember.hubRole}
                        isOwner={selfMember.isOwner}
                        size="xs"
                      />
                    </div>
                    <p className="truncate font-mono text-xs font-semibold text-[#4B5270] dark:text-[#8E98C2]">
                      @{selfMember.username}
                    </p>
                  </div>
                </div>

                <div className="mt-3 rounded-xl border border-[#11131C]/15 bg-white px-3 py-2 text-xs font-medium text-[#3B4260] dark:border-[#323958] dark:bg-[#171B2A] dark:text-[#CBD3F2]">
                  {selfMember.customStatus ? (
                    <p className="truncate">{selfMember.customStatus}</p>
                  ) : (
                    <p className="truncate">
                      Previewing{' '}
                      <strong className="text-[#11131C] dark:text-[#F1F4FF]">
                        {spotlightItem.name}
                      </strong>{' '}
                      around your avatar
                    </p>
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
                const isPreviewed = spotlightItem.id === item.id;
                const canAfford = questState.vcoinBalance >= item.price;

                return (
                  <article
                    key={item.id}
                    onClick={() => setPreviewId(item.id)}
                    className={`group flex cursor-pointer flex-col justify-between overflow-hidden rounded-2xl border-2 bg-[#ECEEFF] transition-transform duration-150 hover:-translate-y-0.5 dark:bg-[#242A42] ${
                      isPreviewed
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
                            setPreviewId(item.id);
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
    </div>
  );
};
