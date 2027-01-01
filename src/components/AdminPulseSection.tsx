import React, { useMemo, useState, useSyncExternalStore } from 'react';
import {
  BadgeCheck,
  Ban,
  Check,
  Crown,
  Flame,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { MemberPresence } from '../types/voice';
import {
  isRootOwnerPulseIdentity,
  pulseStore,
  slugHandle,
} from '../lib/pulseEngine';
import { DecoratedAvatar } from './AvatarDecorationFrame';
import { HubRoleBadge, VerifiedBadge, VoskPlusBadge } from './OwnerBadge';

interface AdminPulseSectionProps {
  members: MemberPresence[];
  onModerationSync?: (
    verifiedHandles: string[],
    suspendedHandles: string[]
  ) => Promise<void>;
  onClearHandleDrops?: (handle: string, dropIds: string[]) => Promise<void> | void;
}

interface PulseControlRow {
  handle: string;
  displayName: string;
  avatar?: string;
  member?: MemberPresence;
  dropsCount: number;
  isRootOwner: boolean;
  isVerified: boolean;
  isSuspended: boolean;
}

export const AdminPulseSection: React.FC<AdminPulseSectionProps> = ({
  members,
  onModerationSync,
  onClearHandleDrops,
}) => {
  const snap = useSyncExternalStore(
    pulseStore.subscribe,
    pulseStore.getSnapshot,
    pulseStore.getSnapshot
  );

  const [query, setQuery] = useState('');
  const [manualHandle, setManualHandle] = useState('');
  const [confirmClearHandle, setConfirmClearHandle] = useState<string | null>(null);
  const [notice, setNotice] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [savingHandle, setSavingHandle] = useState<string | null>(null);

  const showNotice = (msg: string) => {
    setErrorMsg('');
    setNotice(msg);
    window.setTimeout(() => {
      setNotice((prev) => (prev === msg ? '' : prev));
    }, 2800);
  };

  const showError = (msg: string) => {
    setNotice('');
    setErrorMsg(msg);
    window.setTimeout(() => {
      setErrorMsg((prev) => (prev === msg ? '' : prev));
    }, 4500);
  };

  const syncPulseState = async (
    handle: string,
    prevVerified: string[],
    prevSuspended: string[],
    successMsg: string
  ) => {
    const latest = pulseStore.getSnapshot();
    if (!onModerationSync) {
      showNotice(successMsg);
      return;
    }
    setSavingHandle(handle);
    try {
      await onModerationSync(latest.verifiedHandles, latest.suspendedHandles);
      showNotice(successMsg);
    } catch (err) {
      pulseStore.syncModerationState({
        verifiedHandles: prevVerified,
        suspendedHandles: prevSuspended,
      });
      showError(
        err instanceof Error
          ? err.message
          : 'Could not save Pulse moderation change to Supabase.'
      );
    } finally {
      setSavingHandle(null);
    }
  };

  const rows = useMemo<PulseControlRow[]>(() => {
    const map = new Map<string, PulseControlRow>();

    const dropsByHandle = new Map<string, number>();
    snap.userDrops.forEach((d) => {
      const h = slugHandle(d.creatorHandle);
      dropsByHandle.set(h, (dropsByHandle.get(h) ?? 0) + 1);
    });

    members.forEach((m) => {
      if (m.isBot) return;
      const h = slugHandle(m.username || m.displayName);
      const isRootOwner = isRootOwnerPulseIdentity({
        handle: h,
        email: m.email,
        isOwner: m.isOwner,
        hubRole: m.hubRole,
      });
      map.set(h, {
        handle: h,
        displayName: m.displayName,
        avatar: m.avatar,
        member: m,
        dropsCount: dropsByHandle.get(h) ?? 0,
        isRootOwner,
        isVerified: pulseStore.isVerified(h, {
          email: m.email,
          isOwner: m.isOwner,
          hubRole: m.hubRole,
        }),
        isSuspended: pulseStore.isSuspended(h),
      });
    });

    snap.userDrops.forEach((d) => {
      const h = slugHandle(d.creatorHandle);
      if (map.has(h)) return;
      const isRootOwner = isRootOwnerPulseIdentity({ handle: h });
      map.set(h, {
        handle: h,
        displayName: d.creatorName || `@${h}`,
        avatar: d.creatorAvatar,
        dropsCount: dropsByHandle.get(h) ?? 0,
        isRootOwner,
        isVerified: pulseStore.isVerified(h),
        isSuspended: pulseStore.isSuspended(h),
      });
    });

    [...snap.verifiedHandles, ...snap.suspendedHandles].forEach((raw) => {
      const h = slugHandle(raw);
      if (map.has(h)) return;
      const isRootOwner = isRootOwnerPulseIdentity({ handle: h });
      map.set(h, {
        handle: h,
        displayName: `@${h}`,
        dropsCount: dropsByHandle.get(h) ?? 0,
        isRootOwner,
        isVerified: pulseStore.isVerified(h),
        isSuspended: pulseStore.isSuspended(h),
      });
    });

    if (!map.has('forverlaster')) {
      const existingAlt = map.get('foreverlaster');
      if (!existingAlt) {
        map.set('forverlaster', {
          handle: 'forverlaster',
          displayName: 'Forever Laster',
          dropsCount: dropsByHandle.get('forverlaster') ?? 0,
          isRootOwner: true,
          isVerified: true,
          isSuspended: false,
        });
      }
    }

    const list = Array.from(map.values());
    const q = query.trim().toLowerCase().replace(/^@/, '');
    const filtered = q
      ? list.filter(
          (r) =>
            r.handle.includes(q) ||
            r.displayName.toLowerCase().includes(q) ||
            (r.member?.email || '').toLowerCase().includes(q)
        )
      : list;

    filtered.sort((a, b) => {
      if (a.isRootOwner !== b.isRootOwner) return a.isRootOwner ? -1 : 1;
      if (a.isVerified !== b.isVerified) return a.isVerified ? -1 : 1;
      if (a.dropsCount !== b.dropsCount) return b.dropsCount - a.dropsCount;
      return a.handle.localeCompare(b.handle);
    });

    return filtered;
  }, [members, snap.userDrops, snap.verifiedHandles, snap.suspendedHandles, query]);

  const verifiedCount = useMemo(
    () => rows.filter((r) => r.isVerified).length,
    [rows]
  );
  const suspendedCount = snap.suspendedHandles.length;

  const handleGrantManual = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = slugHandle(manualHandle.replace(/^@/, ''));
    if (!cleaned || cleaned === 'creator') return;
    const prevSnap = pulseStore.getSnapshot();
    pulseStore.setVerified(cleaned, true);
    setManualHandle('');
    void syncPulseState(
      cleaned,
      prevSnap.verifiedHandles,
      prevSnap.suspendedHandles,
      `Blue tick granted to @${cleaned}`
    );
  };

  return (
    <section className="rounded-[22px] border border-white/[0.08] bg-[#0D0D12] p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="font-display text-lg font-semibold tracking-tight text-white">
            Pulse Control & Verification
          </h2>
          <p className="mt-1 text-xs text-white/50">
            Grant or revoke verified badges, suspend accounts, and manage Pulse drops.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 font-mono text-xs text-white/70 tabular-nums">
          <span className="inline-flex items-center gap-1.5">
            <BadgeCheck className="h-3.5 w-3.5 text-[#38BDF8]" />
            {verifiedCount} verified
          </span>
          <span className="text-white/20">·</span>
          <span className="inline-flex items-center gap-1.5">
            <Ban className="h-3.5 w-3.5 text-[#F26B36]" />
            {suspendedCount} suspended
          </span>
          <span className="text-white/20">·</span>
          <span className="inline-flex items-center gap-1.5">
            <Flame className="h-3.5 w-3.5 text-[#A99BFF]" />
            {snap.userDrops.length} drops
          </span>
        </div>
      </div>

      {/* Controls: Search + Manual Grant Blue Tick */}
      <div className="mt-5 grid gap-3 lg:grid-cols-[1fr_auto]">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-white/35" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search @handle, name, or email..."
            className="h-10 w-full rounded-xl border border-white/[0.1] bg-[#14141B] pl-10 pr-3 text-xs font-medium text-white placeholder:text-white/35 focus:border-[#8B7CFF] focus:outline-none"
          />
        </div>

        <form onSubmit={handleGrantManual} className="flex items-center gap-2">
          <input
            type="text"
            value={manualHandle}
            onChange={(e) => setManualHandle(e.target.value)}
            placeholder="@handle to verify..."
            className="h-10 w-48 rounded-xl border border-white/[0.1] bg-[#14141B] px-3.5 text-xs font-medium text-white placeholder:text-white/35 focus:border-[#8B7CFF] focus:outline-none"
          />
          <button
            type="submit"
            disabled={!manualHandle.trim()}
            className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl bg-[#7C5CFF] px-4 text-xs font-semibold text-white whitespace-nowrap transition-colors hover:bg-[#6E4CF2] disabled:opacity-40"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Give Blue Tick</span>
          </button>
        </form>
      </div>

      {notice && (
        <div className="mt-3 inline-flex items-center gap-2 rounded-xl border border-[#8BE62E]/30 bg-[#8BE62E]/10 px-3.5 py-2 text-xs font-medium text-[#A6F74F]">
          <Check className="h-3.5 w-3.5 shrink-0" />
          <span>{notice}</span>
        </div>
      )}
      {errorMsg && (
        <div className="mt-3 rounded-xl border border-[#F26B36]/35 bg-[#F26B36]/10 px-3.5 py-2 text-xs font-medium text-[#FF8C5F]">
          {errorMsg}
        </div>
      )}

      {/* Users Table */}
      <div className="mt-5 overflow-x-auto">
        <table className="w-full min-w-[640px] border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-white/[0.08] font-mono text-[10.5px] font-medium text-white/40">
              <th className="px-3 py-2.5">User</th>
              <th className="px-3 py-2.5">Badges</th>
              <th className="px-3 py-2.5 text-right">Drops</th>
              <th className="px-3 py-2.5">Status</th>
              <th className="px-3 py-2.5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/[0.06]">
            {rows.length === 0 ? (
              <tr>
                <td
                  colSpan={5}
                  className="px-4 py-10 text-center text-xs text-white/45"
                >
                  No Pulse users match your search.
                </td>
              </tr>
            ) : (
              rows.map((row) => (
                <tr
                  key={row.handle}
                  className="transition-colors hover:bg-white/[0.025]"
                >
                  <td className="px-3 py-3">
                    <div className="flex items-center gap-3">
                      {row.avatar ? (
                        <DecoratedAvatar
                          src={row.avatar}
                          alt={row.displayName}
                          sizeClass="h-8 w-8"
                          decorationId={row.member?.avatarDecoration}
                        />
                      ) : (
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#242038] font-display text-[11px] font-semibold text-[#C4B8FF]">
                          {row.displayName.slice(0, 2).toUpperCase()}
                        </span>
                      )}
                      <div className="min-w-0">
                        <p className="truncate font-medium text-white">
                          {row.displayName}
                        </p>
                        <p className="truncate font-mono text-[11px] text-white/45">
                          @{row.handle}
                        </p>
                      </div>
                    </div>
                  </td>

                  <td className="px-3 py-3">
                    <div className="flex items-center gap-1.5">
                      {row.isVerified && <VerifiedBadge size="xs" />}
                      {row.isRootOwner && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#FDE047]">
                          <Crown className="h-3 w-3" />
                          Owner
                        </span>
                      )}
                      {row.member?.hubRole === 'manager' && !row.isRootOwner && (
                        <HubRoleBadge role="manager" size="xs" />
                      )}
                      {row.member?.voskPlusTier && (
                        <VoskPlusBadge size="xs" tier={row.member.voskPlusTier} />
                      )}
                      {!row.isVerified &&
                        !row.isRootOwner &&
                        !row.member?.voskPlusTier &&
                        row.member?.hubRole !== 'manager' && (
                          <span className="text-white/25">—</span>
                        )}
                    </div>
                  </td>

                  <td className="px-3 py-3 text-right font-mono font-medium text-white tabular-nums">
                    {row.dropsCount}
                  </td>

                  <td className="px-3 py-3">
                    {row.isRootOwner ? (
                      <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#38BDF8]">
                        <ShieldCheck className="h-3.5 w-3.5" />
                        Root Owner
                      </span>
                    ) : row.isSuspended ? (
                      <span className="text-[11px] font-medium text-[#F26B36]">
                        Suspended
                      </span>
                    ) : (
                      <span className="text-[11px] font-medium text-[#9BE83C]">
                        Active
                      </span>
                    )}
                  </td>

                  <td className="px-3 py-3 text-right">
                    {row.isRootOwner ? (
                      <span className="text-[11px] text-white/35">Protected</span>
                    ) : (
                      <div className="inline-flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          disabled={savingHandle === row.handle}
                          onClick={() => {
                            const prevSnap = pulseStore.getSnapshot();
                            pulseStore.setVerified(row.handle, !row.isVerified);
                            void syncPulseState(
                              row.handle,
                              prevSnap.verifiedHandles,
                              prevSnap.suspendedHandles,
                              row.isVerified
                                ? `Removed Blue Tick from @${row.handle}`
                                : `Blue Tick granted to @${row.handle}`
                            );
                          }}
                          className={`inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border px-2.5 text-[11px] font-medium whitespace-nowrap transition-colors disabled:opacity-45 ${
                            row.isVerified
                              ? 'border-[#F26B36]/35 bg-[#F26B36]/10 text-[#FF8C5F] hover:bg-[#F26B36]/20'
                              : 'border-[#7C5CFF]/40 bg-[#7C5CFF]/15 text-[#CFC4FF] hover:bg-[#7C5CFF]/25'
                          }`}
                        >
                          <BadgeCheck className="h-3.5 w-3.5" />
                          <span>{row.isVerified ? 'Remove Tick' : 'Verify'}</span>
                        </button>

                        <button
                          type="button"
                          disabled={savingHandle === row.handle}
                          onClick={() => {
                            const prevSnap = pulseStore.getSnapshot();
                            pulseStore.setSuspended(row.handle, !row.isSuspended);
                            void syncPulseState(
                              row.handle,
                              prevSnap.verifiedHandles,
                              prevSnap.suspendedHandles,
                              row.isSuspended
                                ? `Restored @${row.handle} on Pulse`
                                : `Suspended @${row.handle} on Pulse`
                            );
                          }}
                          className={`inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border px-2.5 text-[11px] font-medium whitespace-nowrap transition-colors disabled:opacity-45 ${
                            row.isSuspended
                              ? 'border-[#8BE62E]/35 bg-[#8BE62E]/10 text-[#A6F74F] hover:bg-[#8BE62E]/20'
                              : 'border-white/[0.1] bg-[#16161E] text-white/75 hover:bg-white/[0.08] hover:text-white'
                          }`}
                        >
                          <Ban className="h-3.5 w-3.5" />
                          <span>{row.isSuspended ? 'Restore' : 'Suspend'}</span>
                        </button>

                        {row.dropsCount > 0 &&
                          (confirmClearHandle === row.handle ? (
                            <button
                              type="button"
                              onClick={() => {
                                const ids = pulseStore
                                  .getSnapshot()
                                  .userDrops.filter(
                                    (d) => slugHandle(d.creatorHandle) === row.handle
                                  )
                                  .map((d) => d.id);
                                const removed = pulseStore.deleteAllDropsByHandle(row.handle);
                                setConfirmClearHandle(null);
                                void onClearHandleDrops?.(row.handle, ids);
                                showNotice(`Removed ${removed} drops from @${row.handle}`);
                              }}
                              className="inline-flex h-8 shrink-0 items-center gap-1 rounded-lg bg-[#E54D2E] px-2.5 text-[11px] font-semibold text-white whitespace-nowrap hover:bg-[#D14326]"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              <span>Confirm</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmClearHandle(row.handle)}
                              title={`Clear all drops by @${row.handle}`}
                              aria-label={`Clear all drops by @${row.handle}`}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/[0.1] bg-[#16161E] text-white/55 transition-colors hover:border-[#F26B36]/40 hover:bg-[#F26B36]/10 hover:text-[#FF8C5F]"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          ))}
                      </div>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
};
