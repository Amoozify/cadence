import React, { useState } from 'react';
import {
  Ban,
  Check,
  Menu,
  MessageCircle,
  PanelRight,
  Search,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import {
  FriendRelation,
  FriendsTab,
  MemberPresence,
} from '../types/voice';
import { filterMembersList } from '../utils/onboardingValidation';
import { DecoratedAvatar } from './AvatarDecorationFrame';
import { HubRoleBadge, VoskPlusBadge } from './OwnerBadge';
import { HeaderNotificationBell } from './NotificationCenter';

interface FriendsViewProps {
  selfUid: string;
  members: MemberPresence[];
  relations: FriendRelation[];
  onOpenDm: (peerUid: string) => void;
  onInspectMember?: (member: MemberPresence) => void;
  onAcceptFriend: (relationId: string) => void;
  onRemoveRelation: (relationId: string) => void;
  onOpenAddFriend: () => void;
  onOpenMobileSidebar: () => void;
  isRightPanelOpen: boolean;
  onToggleRightPanel: () => void;
  onContextMenuMember?: (member: MemberPresence, event: React.MouseEvent) => void;
}

const STATUS_LABEL: Record<MemberPresence['status'], string> = {
  online: 'Online',
  idle: 'Idle',
  dnd: 'Do Not Disturb',
  offline: 'Offline',
};

const STATUS_DOT: Record<MemberPresence['status'], string> = {
  online: 'bg-[#22C55E]',
  idle: 'bg-[#F59E0B]',
  dnd: 'bg-[#F43F5E]',
  offline: 'bg-[#94A3B8]',
};

export const FriendsView: React.FC<FriendsViewProps> = ({
  selfUid,
  members,
  relations,
  onOpenDm,
  onInspectMember,
  onAcceptFriend,
  onRemoveRelation,
  onOpenAddFriend,
  onOpenMobileSidebar,
  isRightPanelOpen,
  onToggleRightPanel,
  onContextMenuMember,
}) => {
  const [activeTab, setActiveTab] = useState<FriendsTab>('online');
  const [searchQuery, setSearchQuery] = useState('');

  const memberMap = new Map(members.map((m) => [m.uid, m]));

  const comparePeerRows = (
    a: { peer: MemberPresence },
    b: { peer: MemberPresence }
  ) => {
    const aName = (a.peer.displayName || a.peer.username || a.peer.uid)
      .trim()
      .toLowerCase();
    const bName = (b.peer.displayName || b.peer.username || b.peer.uid)
      .trim()
      .toLowerCase();
    return (
      aName.localeCompare(bName, 'en', { sensitivity: 'base' }) ||
      a.peer.uid.localeCompare(b.peer.uid)
    );
  };

  const acceptedFriends = relations
    .filter((r) => r.status === 'accepted')
    .map((r) => {
      const peerUid = r.fromUid === selfUid ? r.toUid : r.fromUid;
      const peer = memberMap.get(peerUid);
      return peer ? { relation: r, peer } : null;
    })
    .filter((item): item is { relation: FriendRelation; peer: MemberPresence } => Boolean(item))
    .sort(comparePeerRows);

  const onlineFriends = acceptedFriends.filter(
    (item) => item.peer.status !== 'offline'
  );

  const pendingRelations = relations
    .filter((r) => r.status === 'pending')
    .map((r) => {
      const isIncoming = r.toUid === selfUid;
      const peerUid = isIncoming ? r.fromUid : r.toUid;
      const peer = memberMap.get(peerUid);
      return peer ? { relation: r, peer, isIncoming } : null;
    })
    .filter(
      (
        item
      ): item is {
        relation: FriendRelation;
        peer: MemberPresence;
        isIncoming: boolean;
      } => Boolean(item)
    )
    .sort(comparePeerRows);

  const blockedRelations = relations
    .filter((r) => r.status === 'blocked' && r.fromUid === selfUid)
    .map((r) => {
      const peer = memberMap.get(r.toUid);
      return peer ? { relation: r, peer } : null;
    })
    .filter((item): item is { relation: FriendRelation; peer: MemberPresence } => Boolean(item))
    .sort(comparePeerRows);

  const visibleFriends =
    activeTab === 'online'
      ? onlineFriends
      : activeTab === 'all'
        ? acceptedFriends
        : [];

  const filteredFriendRows = visibleFriends.filter((item) =>
    filterMembersList([item.peer], searchQuery).length > 0
  );

  return (
    <div className="flex h-full min-w-0 flex-1 flex-col bg-[#E2E6FF] dark:bg-[#1D2235]">
      {/* Top Friends Header — single row on desktop, clean 2-tier layout on mobile */}
      <header className="relative z-20 shrink-0 border-b-2 border-[#11131C] bg-[#D8DCFF] dark:border-[#323958] dark:bg-[#1A1F30]">
        <div className="flex h-14 items-center justify-between gap-2 px-3 sm:px-5">
          <div className="flex min-w-0 items-center gap-2">
            <button
              type="button"
              onClick={onOpenMobileSidebar}
              aria-label="Open navigation"
              className="ink-btn flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#ECEEFF] text-[#11131C] dark:bg-[#242A42] dark:text-[#F1F4FF] md:hidden"
            >
              <Menu className="h-4 w-4" />
            </button>

            <div className="flex shrink-0 items-center gap-2 font-display text-sm font-extrabold text-[#11131C] dark:text-[#F1F4FF]">
              <Users className="h-4 w-4 text-[#11131C] dark:text-[#8B95FF]" />
              <span>Friends</span>
            </div>

            <div className="mx-1 hidden h-4 w-[1.5px] shrink-0 bg-[#11131C]/25 dark:bg-white/20 sm:block" />

            <div className="hidden shrink-0 items-center gap-1 sm:flex" role="tablist">
              {(
                [
                  { id: 'online', label: 'Online' },
                  { id: 'all', label: 'All' },
                  { id: 'pending', label: 'Pending' },
                  { id: 'blocked', label: 'Blocked' },
                ] as const
              ).map((tab) => {
                const selected = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    onClick={() => setActiveTab(tab.id)}
                    className={`rounded-md px-2.5 py-1 text-xs font-bold whitespace-nowrap transition-colors ${
                      selected
                        ? 'border-[1.5px] border-[#11131C] bg-[#A5AEFF] text-[#11131C] dark:border-[#07090E]'
                        : 'text-[#3B4260] hover:bg-[#ECEEFF] hover:text-[#11131C] dark:text-[#B8C1E6] dark:hover:bg-[#242A42] dark:hover:text-[#F1F4FF]'
                    }`}
                  >
                    {tab.label}
                    {tab.id === 'pending' && pendingRelations.length > 0 && (
                      <span
                        dir="ltr"
                        className="ml-1.5 inline-flex min-w-[16px] items-center justify-center rounded-full bg-[#F23F43] px-1.5 py-0.2 font-mono text-[10px] font-bold text-white tabular-nums"
                      >
                        {pendingRelations.length > 9 ? '9+' : pendingRelations.length}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={onOpenAddFriend}
              className="ml-1 hidden shrink-0 rounded-md border-2 border-[#11131C] bg-[#48E58B] px-2.5 py-1 text-xs font-extrabold whitespace-nowrap text-[#11131C] shadow-[1.5px_1.5px_0px_#11131C] hover:-translate-y-0.5 dark:border-[#07090E] dark:shadow-[1.5px_1.5px_0px_#06070C] sm:inline-flex"
            >
              Add Friend
            </button>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={onOpenAddFriend}
              className="inline-flex h-8 shrink-0 items-center gap-1 rounded-lg border-2 border-[#11131C] bg-[#48E58B] px-2.5 text-xs font-extrabold whitespace-nowrap text-[#11131C] shadow-[1.5px_1.5px_0px_#11131C] dark:border-[#07090E] dark:shadow-[1.5px_1.5px_0px_#06070C] sm:hidden"
            >
              <UserPlus className="h-3.5 w-3.5" />
              <span>Add</span>
            </button>

            <HeaderNotificationBell />

            <button
              type="button"
              onClick={onToggleRightPanel}
              aria-label="Toggle Active Now"
              aria-pressed={isRightPanelOpen}
              className={`ink-btn flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                isRightPanelOpen
                  ? 'bg-[#4B55F6] text-white'
                  : 'bg-[#ECEEFF] text-[#11131C] dark:bg-[#242A42] dark:text-[#F1F4FF]'
              }`}
            >
              <PanelRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Mobile Tab Strip (clean, no scrollbar) */}
        <div
          className="no-scrollbar flex items-center gap-1 overflow-x-auto border-t border-[#11131C]/15 px-3 py-2 dark:border-white/10 sm:hidden"
          role="tablist"
        >
          {(
            [
              { id: 'online', label: 'Online' },
              { id: 'all', label: 'All' },
              { id: 'pending', label: 'Pending' },
              { id: 'blocked', label: 'Blocked' },
            ] as const
          ).map((tab) => {
            const selected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => setActiveTab(tab.id)}
                className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-extrabold whitespace-nowrap transition-colors ${
                  selected
                    ? 'border-[1.5px] border-[#11131C] bg-[#A5AEFF] text-[#11131C] dark:border-[#07090E]'
                    : 'text-[#3B4260] hover:bg-[#ECEEFF] hover:text-[#11131C] dark:text-[#B8C1E6] dark:hover:bg-[#242A42] dark:hover:text-[#F1F4FF]'
                }`}
              >
                {tab.label}
                {tab.id === 'pending' && pendingRelations.length > 0 && (
                  <span
                    dir="ltr"
                    className="ml-1.5 inline-flex min-w-[16px] items-center justify-center rounded-full bg-[#F23F43] px-1.5 py-0.2 font-mono text-[10px] font-bold text-white tabular-nums"
                  >
                    {pendingRelations.length > 9 ? '9+' : pendingRelations.length}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </header>

      {/* Search & Friends Body */}
      <div className="flex-1 overflow-y-auto p-4 sm:p-5">
        <div className="relative mb-5">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search"
            aria-label="Search friends"
            className="h-10 w-full rounded-lg border-2 border-[#11131C] bg-[#ECEEFF] pl-3.5 pr-10 text-sm font-medium text-[#11131C] shadow-[2px_2px_0px_#11131C] placeholder:text-[#4B5270] focus:bg-white focus:outline-none dark:border-[#353D5E] dark:bg-[#151928] dark:text-[#F1F4FF] dark:shadow-[2px_2px_0px_#06070C] dark:placeholder:text-[#8E98C2] dark:focus:bg-[#1A1F30]"
          />
          <Search className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#11131C] dark:text-[#CBD3F2]" />
        </div>

        {(activeTab === 'online' || activeTab === 'all') && (
          <>
            <p className="mb-3 font-mono text-xs font-extrabold tracking-wider text-[#2A304A] uppercase tabular-nums dark:text-[#8E98C2]">
              {activeTab === 'online' ? 'Online' : 'All Friends'} —{' '}
              {filteredFriendRows.length}
            </p>

            {filteredFriendRows.length === 0 ? (
              <div className="rounded-2xl border-2 border-[#11131C] bg-[#ECEEFF] p-8 text-center shadow-[3px_3px_0px_#11131C] dark:border-[#323958] dark:bg-[#242A42] dark:shadow-[3px_3px_0px_#06070C]">
                <p className="font-display text-base font-extrabold text-[#11131C] dark:text-[#F1F4FF]">
                  {activeTab === 'online'
                    ? 'No friends online right now'
                    : 'Your friends list is empty'}
                </p>
                <p className="mt-1.5 text-xs font-medium text-[#3B4260] dark:text-[#B8C1E6]">
                  Add real registered members by their @username to start
                  messaging or hopping into voice together.
                </p>
                <button
                  type="button"
                  onClick={onOpenAddFriend}
                  className="mt-4 inline-flex items-center gap-2 rounded-xl border-2 border-[#11131C] bg-[#48E58B] px-4 py-2 text-xs font-extrabold text-[#11131C] shadow-[2px_2px_0px_#11131C] dark:border-[#07090E] dark:shadow-[2px_2px_0px_#06070C]"
                >
                  <UserPlus className="h-3.5 w-3.5" />
                  <span>Add Friend</span>
                </button>
              </div>
            ) : (
              <ul className="divide-y divide-[#11131C]/15 border-t border-[#11131C]/15 dark:divide-white/10 dark:border-white/10">
                {filteredFriendRows.map(({ relation, peer }) => (
                  <li
                    key={relation.id}
                    onContextMenu={(e) => {
                      if (!onContextMenuMember) return;
                      e.preventDefault();
                      e.stopPropagation();
                      onContextMenuMember(peer, e);
                    }}
                    className="flex items-center justify-between gap-3 px-2 py-3 hover:rounded-xl hover:bg-[#ECEEFF] dark:hover:bg-[#242A42]"
                  >
                    <button
                      type="button"
                      onClick={() => onInspectMember?.(peer)}
                      className="flex min-w-0 flex-1 items-center gap-3 text-left"
                    >
                      <DecoratedAvatar
                        src={peer.avatar}
                        alt={peer.displayName}
                        decorationId={peer.avatarDecoration}
                        sizeClass="h-10 w-10"
                        imgClassName="border-2 border-[#11131C] dark:border-[#07090E]"
                        statusDotClass={STATUS_DOT[peer.status]}
                        statusDotSizeClass="h-3 w-3 border-2"
                      />
                      <div className="min-w-0">
                        <div className="flex min-w-0 items-center gap-1.5">
                          <span className="truncate font-display text-sm font-extrabold text-[#11131C] dark:text-[#F1F4FF]">
                            {peer.displayName}
                          </span>
                          <HubRoleBadge role={peer.hubRole} isOwner={peer.isOwner} size="xs" />
                          <VoskPlusBadge tier={peer.voskPlusTier} size="xs" />
                          <span className="hidden truncate font-mono text-xs font-semibold text-[#4B5270] dark:text-[#8E98C2] sm:inline">
                            @{peer.username}
                          </span>
                        </div>
                        <p className="truncate text-xs font-medium text-[#3B4260] dark:text-[#B8C1E6]">
                          <span className="font-mono text-[11px] opacity-80 sm:hidden">@{peer.username} · </span>
                          {peer.customStatus || STATUS_LABEL[peer.status]}
                        </p>
                      </div>
                    </button>

                    <div className="flex shrink-0 items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onOpenDm(peer.uid)}
                        aria-label={`Message ${peer.displayName}`}
                        title="Message"
                        className="ink-btn flex h-9 w-9 items-center justify-center rounded-full bg-[#4B55F6] text-white"
                      >
                        <MessageCircle className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onRemoveRelation(relation.id)}
                        aria-label={`Remove ${peer.displayName}`}
                        title="Remove friend"
                        className="ink-btn flex h-9 w-9 items-center justify-center rounded-full bg-[#ECEEFF] text-[#11131C] hover:bg-[#FFE4E8] hover:text-[#E11D48] dark:bg-[#242A42] dark:text-[#F1F4FF] dark:hover:bg-[#3A1924] dark:hover:text-[#FDA4AF]"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}

        {activeTab === 'pending' && (
          <>
            <p className="mb-3 font-mono text-xs font-extrabold tracking-wider text-[#2A304A] uppercase tabular-nums dark:text-[#8E98C2]">
              Pending — {pendingRelations.length}
            </p>
            {pendingRelations.length === 0 ? (
              <div className="rounded-2xl border-2 border-[#11131C] bg-[#ECEEFF] p-8 text-center shadow-[3px_3px_0px_#11131C] dark:border-[#323958] dark:bg-[#242A42] dark:shadow-[3px_3px_0px_#06070C]">
                <p className="font-display text-sm font-extrabold text-[#11131C] dark:text-[#F1F4FF]">
                  No pending friend requests
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-[#11131C]/15 border-t border-[#11131C]/15 dark:divide-white/10 dark:border-white/10">
                {pendingRelations.map(({ relation, peer, isIncoming }) => (
                  <li
                    key={relation.id}
                    onContextMenu={(e) => {
                      if (!onContextMenuMember) return;
                      e.preventDefault();
                      e.stopPropagation();
                      onContextMenuMember(peer, e);
                    }}
                    className="flex items-center justify-between gap-3 px-2 py-3 hover:rounded-xl hover:bg-[#ECEEFF] dark:hover:bg-[#242A42]"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <DecoratedAvatar
                        src={peer.avatar}
                        alt={peer.displayName}
                        decorationId={peer.avatarDecoration}
                        sizeClass="h-10 w-10"
                        imgClassName="border-2 border-[#11131C] dark:border-[#07090E]"
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="truncate font-display text-sm font-extrabold text-[#11131C] dark:text-[#F1F4FF]">
                            {peer.displayName}
                          </span>
                          <HubRoleBadge role={peer.hubRole} isOwner={peer.isOwner} size="xs" />
                          <VoskPlusBadge tier={peer.voskPlusTier} size="xs" />
                          <span className="font-mono text-xs font-semibold text-[#4B5270] dark:text-[#8E98C2]">
                            @{peer.username}
                          </span>
                        </div>
                        <p className="text-xs font-medium text-[#3B4260] dark:text-[#B8C1E6]">
                          {isIncoming
                            ? 'Incoming Friend Request'
                            : 'Outgoing Friend Request'}
                        </p>
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      {isIncoming && (
                        <button
                          type="button"
                          onClick={() => onAcceptFriend(relation.id)}
                          aria-label={`Accept ${peer.displayName}`}
                          className="ink-btn flex h-9 w-9 items-center justify-center rounded-full bg-[#48E58B] text-[#11131C]"
                        >
                          <Check className="h-4 w-4" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onRemoveRelation(relation.id)}
                        aria-label={`Cancel request with ${peer.displayName}`}
                        className="ink-btn flex h-9 w-9 items-center justify-center rounded-full bg-[#ECEEFF] text-[#11131C] hover:bg-[#FFE4E8] dark:bg-[#242A42] dark:text-[#F1F4FF] dark:hover:bg-[#3A1924] dark:hover:text-[#FDA4AF]"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}

        {activeTab === 'blocked' && (
          <>
            <p className="mb-3 font-mono text-xs font-extrabold tracking-wider text-[#2A304A] uppercase tabular-nums dark:text-[#8E98C2]">
              Blocked — {blockedRelations.length}
            </p>
            {blockedRelations.length === 0 ? (
              <div className="rounded-2xl border-2 border-[#11131C] bg-[#ECEEFF] p-8 text-center shadow-[3px_3px_0px_#11131C] dark:border-[#323958] dark:bg-[#242A42] dark:shadow-[3px_3px_0px_#06070C]">
                <Ban className="mx-auto h-6 w-6 text-[#4B5270] dark:text-[#8E98C2]" />
                <p className="mt-2 font-display text-sm font-extrabold text-[#11131C] dark:text-[#F1F4FF]">
                  You haven&apos;t blocked anyone
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-[#11131C]/15 border-t border-[#11131C]/15 dark:divide-white/10 dark:border-white/10">
                {blockedRelations.map(({ relation, peer }) => (
                  <li
                    key={relation.id}
                    onContextMenu={(e) => {
                      if (!onContextMenuMember) return;
                      e.preventDefault();
                      e.stopPropagation();
                      onContextMenuMember(peer, e);
                    }}
                    className="flex items-center justify-between gap-3 px-2 py-3 hover:rounded-xl hover:bg-[#ECEEFF] dark:hover:bg-[#242A42]"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <DecoratedAvatar
                        src={peer.avatar}
                        alt={peer.displayName}
                        decorationId={peer.avatarDecoration}
                        sizeClass="h-10 w-10"
                        imgClassName="border-2 border-[#11131C] dark:border-[#07090E]"
                      />
                      <div className="flex min-w-0 items-center gap-1.5">
                        <span className="truncate font-display text-sm font-extrabold text-[#11131C] dark:text-[#F1F4FF]">
                          {peer.displayName}
                        </span>
                        <HubRoleBadge role={peer.hubRole} isOwner={peer.isOwner} size="xs" />
                        <VoskPlusBadge tier={peer.voskPlusTier} size="xs" />
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onRemoveRelation(relation.id)}
                      className="ink-btn rounded-lg bg-[#ECEEFF] px-3 py-1.5 text-xs font-bold text-[#11131C] dark:bg-[#242A42] dark:text-[#F1F4FF]"
                    >
                      Unblock
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </div>
    </div>
  );
};
