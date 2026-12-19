import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Clock,
  Lock,
  Search,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { DiscordServer, MemberPresence } from '../types/voice';
import {
  PulseDrop,
  PulseDropKind,
  formatCompactCount,
  pulseStore,
  slugHandle,
} from '../lib/pulseEngine';
import { HubRoleBadge, VerifiedBadge, VoskPlusBadge } from './OwnerBadge';
import { PulseProfileTarget } from './PulseProfileView';

interface SearchEntry {
  handle: string;
  displayName: string;
  avatar?: string;
  accent: string;
  memberUid?: string;
  kind?: PulseDropKind;
  serverId?: string;
  subtitle: string;
  member?: MemberPresence | null;
  followersCount: number;
  isPrivate: boolean;
  isVerified: boolean;
  isSelf: boolean;
}

interface PulseUserSearchModalProps {
  isOpen: boolean;
  onClose: () => void;
  selfMember: MemberPresence;
  members: MemberPresence[];
  servers: DiscordServer[];
  allKnownDrops: PulseDrop[];
  onSelectProfile: (target: PulseProfileTarget) => void;
}

const SearchAvatar: React.FC<{
  src?: string;
  alt: string;
  accent: string;
}> = ({ src, alt, accent }) => {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (!src || failed) {
    return (
      <span
        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-2 border-[#11131C] font-display text-xs font-extrabold text-[#11131C] shadow-[2px_2px_0px_#06070C]"
        style={{ backgroundColor: accent }}
      >
        {(alt || 'VC').slice(0, 2).toUpperCase()}
      </span>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className="h-11 w-11 shrink-0 rounded-full border-2 border-[#11131C] bg-[#1A1E30] object-cover shadow-[2px_2px_0px_#06070C]"
    />
  );
};

export const PulseUserSearchModal: React.FC<PulseUserSearchModalProps> = ({
  isOpen,
  onClose,
  selfMember,
  members,
  servers,
  allKnownDrops,
  onSelectProfile,
}) => {
  const [query, setQuery] = useState('');
  const [filterMode, setFilterMode] = useState<'all' | 'members' | 'creators'>('all');
  const [, setTick] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => pulseStore.subscribe(() => setTick((t) => t + 1)), []);

  useEffect(() => {
    if (!isOpen) return;
    setQuery('');
    const id = window.setTimeout(() => inputRef.current?.focus(), 60);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.clearTimeout(id);
      window.removeEventListener('keydown', onKey);
    };
  }, [isOpen, onClose]);

  const selfHandle = slugHandle(selfMember.username || selfMember.displayName);

  const entries = useMemo<SearchEntry[]>(() => {
    const map = new Map<string, SearchEntry>();

    const upsert = (item: Omit<SearchEntry, 'followersCount' | 'isPrivate' | 'isVerified' | 'isSelf'>) => {
      const key = slugHandle(item.handle);
      if (!key || pulseStore.isBlocked(key) || pulseStore.isSuspended(key)) return;
      if (map.has(key)) {
        const existing = map.get(key)!;
        if (!existing.avatar && item.avatar) existing.avatar = item.avatar;
        if (!existing.member && item.member) existing.member = item.member;
        if (!existing.memberUid && item.memberUid) existing.memberUid = item.memberUid;
        return;
      }
      map.set(key, {
        ...item,
        handle: key,
        followersCount: pulseStore.getFollowers(key).length,
        isPrivate: pulseStore.isPrivate(key),
        isVerified: pulseStore.isVerified(key, {
          email: item.member?.email,
          isOwner: item.member?.isOwner,
          hubRole: item.member?.hubRole,
        }),
        isSelf: key === selfHandle || item.memberUid === selfMember.uid,
      });
    };

    // 1. All Voskchat members
    for (const m of members) {
      if (m.isBot) continue;
      const h = slugHandle(m.username || m.displayName);
      upsert({
        handle: h,
        displayName: m.displayName || m.username,
        avatar: m.avatar,
        accent: m.uid === selfMember.uid ? '#48E58B' : '#4B55F6',
        memberUid: m.uid,
        kind: 'user_drop',
        subtitle:
          m.uid === selfMember.uid
            ? 'Your profile'
            : pulseStore.getProfileBio(h) || m.customStatus || 'Voskchat member',
        member: m,
      });
    }

    // 2. Creators from known drops
    for (const d of allKnownDrops) {
      if (d.kind === 'server') continue;
      upsert({
        handle: d.creatorHandle,
        displayName: d.creatorName,
        avatar: d.creatorAvatar,
        accent: d.creatorAccent || '#FF6B9E',
        memberUid: d.ownerUid,
        kind: d.kind,
        subtitle:
          pulseStore.getProfileBio(d.creatorHandle) ||
          (d.kind === 'sound'
            ? 'Music artist'
            : d.kind === 'clip'
              ? 'Motion creator'
              : 'Pulse creator'),
        member: d.ownerUid ? members.find((m) => m.uid === d.ownerUid) ?? null : null,
      });
    }

    // 3. Community servers
    for (const s of servers) {
      upsert({
        handle: slugHandle(s.name),
        displayName: s.name,
        avatar: s.iconUrl,
        accent: '#FDE047',
        serverId: s.id,
        kind: 'server',
        subtitle: 'Community server',
        member: null,
      });
    }

    return Array.from(map.values()).sort((a, b) => {
      if (a.isSelf !== b.isSelf) return a.isSelf ? -1 : 1;
      if (a.isVerified !== b.isVerified) return a.isVerified ? -1 : 1;
      if (Boolean(a.member) !== Boolean(b.member)) return a.member ? -1 : 1;
      return b.followersCount - a.followersCount;
    });
  }, [members, allKnownDrops, servers, selfHandle, selfMember.uid]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase().replace(/^@/, '');
    return entries.filter((item) => {
      if (filterMode === 'members' && !item.member) return false;
      if (filterMode === 'creators' && item.member) return false;
      if (!q) return true;
      return (
        item.handle.toLowerCase().includes(q) ||
        item.displayName.toLowerCase().includes(q) ||
        item.subtitle.toLowerCase().includes(q)
      );
    });
  }, [entries, query, filterMode]);

  if (!isOpen) return null;

  const actor = {
    uid: selfMember.uid,
    handle: selfHandle,
    displayName: selfMember.displayName,
    avatar: selfMember.avatar,
    accent: '#48E58B',
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/75 px-3 pt-14 pb-4 backdrop-blur-xs sm:pt-20"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="ink-card flex max-h-[80dvh] w-full max-w-lg flex-col overflow-hidden rounded-[26px] bg-[#16192A] text-white"
      >
        {/* Header + Search Input */}
        <div className="border-b-2 border-[#252A42] p-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl border-2 border-[#11131C] bg-[#4B55F6] text-white shadow-[2px_2px_0px_#06070C]">
                <Search className="h-4 w-4 stroke-[2.75]" />
              </span>
              <div>
                <h3 className="font-display text-sm font-extrabold leading-none text-white">
                  Search Users & Creators
                </h3>
                <p className="mt-0.5 text-[11px] font-medium text-[#94A3B8]">
                  Find people by name or @username
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close user search"
              className="ink-btn flex h-8 w-8 items-center justify-center rounded-xl bg-[#22273D] text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="relative mt-3">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8E98C2]" />
            <input
              ref={inputRef}
              type="text"
              dir="auto"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search @username, name, or bio..."
              className="h-11 w-full rounded-2xl border-2 border-[#2F3656] bg-[#0F121F] pl-10 pr-9 text-sm font-semibold text-white placeholder-[#8E98C2] focus:border-[#48E58B] focus:outline-none"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-full bg-[#242A44] text-[#CBD3F2] hover:text-white"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <div className="mt-2.5 flex items-center gap-1.5">
            {(
              [
                ['all', 'All'],
                ['members', 'Members'],
                ['creators', 'Creators'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setFilterMode(id)}
                className={`rounded-xl border-2 px-3 py-1 text-[11px] font-extrabold transition-all ${
                  filterMode === id
                    ? 'border-[#11131C] bg-[#FDE047] text-[#11131C] shadow-[2px_2px_0px_#06070C]'
                    : 'border-[#2B314E] bg-[#101320] text-[#CBD3F2] hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Results */}
        <div className="flex-1 space-y-2 overflow-y-auto p-3">
          {filtered.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <Users className="h-9 w-9 text-[#5B6488]" />
              <p className="mt-2.5 font-display text-sm font-extrabold text-white">
                No users found
              </p>
              <p className="mt-1 text-xs font-medium text-[#8E98C2]">
                Try searching with a different name or handle.
              </p>
            </div>
          ) : (
            filtered.slice(0, 40).map((entry) => {
              const followStatus = entry.isSelf
                ? 'none'
                : pulseStore.getFollowStatus(entry.handle);

              return (
                <div
                  key={entry.handle}
                  className="flex items-center justify-between gap-2.5 rounded-2xl border-2 border-[#252B46] bg-[#101320] p-2.5 transition-colors hover:border-[#4B55F6]"
                >
                  <button
                    type="button"
                    onClick={() => {
                      onSelectProfile({
                        handle: entry.handle,
                        displayName: entry.displayName,
                        avatar: entry.avatar,
                        accent: entry.accent,
                        memberUid: entry.memberUid,
                        kind: entry.kind,
                        serverId: entry.serverId,
                      });
                      onClose();
                    }}
                    className="flex min-w-0 flex-1 items-center gap-3 text-left"
                  >
                    <SearchAvatar
                      src={entry.avatar}
                      alt={entry.displayName}
                      accent={entry.accent}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1">
                        <span className="truncate font-display text-sm font-extrabold text-white">
                          {entry.displayName}
                        </span>
                        {entry.isVerified && <VerifiedBadge size="xs" />}
                        {(entry.member?.isOwner ||
                          entry.member?.hubRole === 'owner' ||
                          entry.member?.hubRole === 'manager') && (
                          <HubRoleBadge
                            role={entry.member?.isOwner ? 'owner' : entry.member?.hubRole}
                            size="xs"
                          />
                        )}
                        {entry.member?.voskPlusTier && (
                          <VoskPlusBadge size="xs" tier={entry.member.voskPlusTier} />
                        )}
                        {entry.isPrivate && (
                          <span
                            title="Private account"
                            className="inline-flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-md border border-[#FACC15]/50 bg-[#2C2610] text-[#FDE047]"
                          >
                            <Lock className="h-2.5 w-2.5" />
                          </span>
                        )}
                      </div>
                      <p className="truncate font-mono text-[11px] font-bold text-[#9CA6FF]">
                        @{entry.handle}
                        {entry.followersCount > 0 && (
                          <span className="ml-2 font-sans font-semibold text-[#8E98C2]">
                            · {formatCompactCount(entry.followersCount)} followers
                          </span>
                        )}
                      </p>
                      <p
                        dir="auto"
                        className="mt-0.5 truncate text-[11px] font-medium text-[#94A3B8]"
                      >
                        {entry.subtitle}
                      </p>
                    </div>
                  </button>

                  {entry.isSelf ? (
                    <span className="shrink-0 rounded-xl border border-[#2B314E] bg-[#1E2338] px-2.5 py-1.5 text-[10px] font-extrabold text-[#94A3B8]">
                      You
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() =>
                        pulseStore.toggleFollow(entry.handle, {
                          actor,
                          targetProfile: {
                            handle: entry.handle,
                            displayName: entry.displayName,
                            avatar: entry.avatar,
                            accent: entry.accent,
                            memberUid: entry.memberUid,
                            kind: entry.kind,
                            serverId: entry.serverId,
                          },
                        })
                      }
                      className={`inline-flex h-8 shrink-0 items-center gap-1 rounded-xl border-2 border-[#11131C] px-3 text-[11px] font-extrabold shadow-[2px_2px_0px_#06070C] transition-all hover:-translate-y-0.5 active:translate-x-[1px] active:translate-y-[1px] active:shadow-none ${
                        followStatus === 'following'
                          ? 'bg-[#48E58B] text-[#11131C]'
                          : followStatus === 'requested'
                            ? 'bg-[#2B314E] text-[#FDE047]'
                            : 'bg-[#FDE047] text-[#11131C]'
                      }`}
                    >
                      {followStatus === 'following' ? (
                        <>
                          <UserCheck className="h-3.5 w-3.5 stroke-[2.5]" />
                          <span>Following</span>
                        </>
                      ) : followStatus === 'requested' ? (
                        <>
                          <Clock className="h-3.5 w-3.5 stroke-[2.5]" />
                          <span>Requested</span>
                        </>
                      ) : (
                        <>
                          <UserPlus className="h-3.5 w-3.5 stroke-[2.5]" />
                          <span>Follow</span>
                        </>
                      )}
                    </button>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
