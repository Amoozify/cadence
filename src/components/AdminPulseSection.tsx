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

    // Drop counts per handle
    const dropsByHandle = new Map<string, number>();
    snap.userDrops.forEach((d) => {
      const h = slugHandle(d.creatorHandle);
      dropsByHandle.set(h, (dropsByHandle.get(h) ?? 0) + 1);
    });

    // 1. All Voskchat members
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

    // 2. Pulse drop creators not yet in members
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

    // 3. Manually verified or suspended handles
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

    // Always ensure Root Owner row is visible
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
    <section className="rounded-3xl border-2 border-[#11131C] bg-white p-4 shadow-[5px_5px_0px_#11131C] sm:p-6 dark:border-[#323958] dark:bg-[#171B2A] dark:shadow-[5px_5px_0px_#06070C]">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-center gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border-2 border-[#11131C] bg-gradient-to-br from-[#38BDF8] to-[#2563EB] text-white shadow-[3px_3px_0px_#11131C] dark:shadow-[3px_3px_0px_#06070C]">
            <BadgeCheck className="h-6 w-6 stroke-[2.5]" />
          </span>
          <div>
            <h2 className="font-display text-lg font-extrabold tracking-tight text-[#11131C] dark:text-[#F1F4FF]">
              Pulse Control & Verification
            </h2>
            <p className="text-xs font-semibold text-[#4B5270] dark:text-[#9AA5CF]">
              Grant or revoke Blue Verified Ticks, suspend accounts, and manage Pulse drops.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 font-mono text-xs font-extrabold tabular-nums">
          <span className="inline-flex items-center gap-1.5 rounded-xl border-2 border-[#11131C] bg-[#E0F2FE] px-3 py-1.5 text-[#0369A1] dark:border-[#38BDF8]/40 dark:bg-[#0B2239] dark:text-[#38BDF8]">
            <BadgeCheck className="h-3.5 w-3.5" />
            {verifiedCount} Verified
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-xl border-2 border-[#11131C] bg-[#FFE4E6] px-3 py-1.5 text-[#BE123C] dark:border-[#FB7185]/40 dark:bg-[#3A1622] dark:text-[#FDA4AF]">
            <Ban className="h-3.5 w-3.5" />
            {suspendedCount} Suspended
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-xl border-2 border-[#11131C] bg-[#FEF9C3] px-3 py-1.5 text-[#854D0E] dark:border-[#FDE047]/40 dark:bg-[#2F2A10] dark:text-[#FDE047]">
            <Flame className="h-3.5 w-3.5" />
            {snap.userDrops.length} Drops
          </span>
        </div>
      </div>

      {/* Controls: Search + Manual Grant Blue Tick */}
      <div className="mt-5 grid gap-3 lg:grid-cols-[1fr_auto]">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search @handle, name, or email..."
            className="h-10 w-full rounded-xl border-2 border-[#11131C] bg-[#F5F7FF] pl-9 pr-3 text-xs font-bold text-[#11131C] placeholder-[#64748B] focus:border-[#4B55F6] focus:outline-none dark:border-[#323958] dark:bg-[#101320] dark:text-white"
          />
        </div>

        <form onSubmit={handleGrantManual} className="flex items-center gap-2">
          <input
            type="text"
            value={manualHandle}
            onChange={(e) => setManualHandle(e.target.value)}
            placeholder="@handle to verify..."
            className="h-10 w-48 rounded-xl border-2 border-[#11131C] bg-[#F5F7FF] px-3 text-xs font-bold text-[#11131C] placeholder-[#64748B] focus:border-[#1D9BF0] focus:outline-none dark:border-[#323958] dark:bg-[#101320] dark:text-white"
          />
          <button
            type="submit"
            disabled={!manualHandle.trim()}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl border-2 border-[#11131C] bg-[#1D9BF0] px-3.5 text-xs font-extrabold text-white shadow-[2px_2px_0px_#11131C] transition-all hover:brightness-110 active:translate-x-[1px] active:translate-y-[1px] active:shadow-none disabled:opacity-45 dark:shadow-[2px_2px_0px_#06070C]"
          >
            <Plus className="h-4 w-4 stroke-[2.75]" />
            <span>Give Blue Tick</span>
          </button>
        </form>
      </div>

      {notice && (
        <div className="mt-3 inline-flex items-center gap-1.5 rounded-xl border-2 border-[#11131C] bg-[#48E58B] px-3 py-1.5 text-xs font-extrabold text-[#11131C] shadow-[2px_2px_0px_#11131C]">
          <Check className="h-3.5 w-3.5 stroke-[2.75]" />
          <span>{notice}</span>
        </div>
      )}
      {errorMsg && (
        <div className="mt-3 rounded-xl border-2 border-[#11131C] bg-[#FFE4E6] px-3 py-1.5 text-xs font-extrabold text-[#BE123C] shadow-[2px_2px_0px_#11131C] dark:bg-[#3A1622] dark:text-[#FDA4AF]">
          {errorMsg}
        </div>
      )}

      {/* Users Table */}
      <div className="mt-4 overflow-x-auto rounded-2xl border-2 border-[#11131C] dark:border-[#2C3352]">
        <table className="w-full min-w-[620px] border-collapse text-left text-xs">
          <thead>
            <tr className="border-b-2 border-[#11131C] bg-[#EEF1FF] font-mono text-[10px] font-extrabold tracking-wider text-[#3B4260] uppercase dark:border-[#2C3352] dark:bg-[#111524] dark:text-[#9AA5CF]">
              <th className="px-3.5 py-2.5">User</th>
              <th className="px-3.5 py-2.5">Badges</th>
              <th className="px-3.5 py-2.5">Drops</th>
              <th className="px-3.5 py-2.5">Status</th>
              <th className="px-3.5 py-2.5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E2E8F0] dark:divide-[#252B46]">
            {rows.length === 0 ? (
              <tr>
                <td
                  colSpan={5}
                  className="px-4 py-8 text-center text-xs font-bold text-[#64748B] dark:text-[#8E98C2]"
                >
                  No Pulse users match your search.
                </td>
              </tr>
            ) : (
              rows.map((row) => (
                <tr
                  key={row.handle}
                  className="bg-white transition-colors hover:bg-[#F8FAFF] dark:bg-[#171B2A] dark:hover:bg-[#1E2338]"
                >
                  <td className="px-3.5 py-2.5">
                    <div className="flex items-center gap-2.5">
                      {row.avatar ? (
                        <DecoratedAvatar
                          src={row.avatar}
                          alt={row.displayName}
                          sizeClass="h-8 w-8"
                          decorationId={row.member?.avatarDecoration}
                        />
                      ) : (
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 border-[#11131C] bg-[#4B55F6] font-display text-[11px] font-extrabold text-white">
                          {row.displayName.slice(0, 2).toUpperCase()}
                        </span>
                      )}
                      <div className="min-w-0">
                        <p className="truncate font-display text-xs font-extrabold text-[#11131C] dark:text-white">
                          {row.displayName}
                        </p>
                        <p className="truncate font-mono text-[10px] font-bold text-[#64748B] dark:text-[#9CA6FF]">
                          @{row.handle}
                        </p>
                      </div>
                    </div>
                  </td>

                  <td className="px-3.5 py-2.5">
                    <div className="flex items-center gap-1.5">
                      {row.isVerified && <VerifiedBadge size="xs" />}
                      {row.isRootOwner && (
                        <span className="inline-flex items-center gap-1 rounded-lg border border-[#11131C] bg-[#FDE047] px-1.5 py-0.5 font-mono text-[9px] font-extrabold text-[#11131C]">
                          <Crown className="h-2.5 w-2.5" />
                          OWNER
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
                          <span className="text-[11px] font-semibold text-[#94A3B8]">
                            —
                          </span>
                        )}
                    </div>
                  </td>

                  <td className="px-3.5 py-2.5 font-mono font-extrabold text-[#11131C] tabular-nums dark:text-white">
                    {row.dropsCount}
                  </td>

                  <td className="px-3.5 py-2.5">
                    {row.isRootOwner ? (
                      <span className="inline-flex items-center gap-1 rounded-lg bg-[#E0F2FE] px-2 py-0.5 font-mono text-[10px] font-extrabold text-[#0369A1] dark:bg-[#0B2239] dark:text-[#38BDF8]">
                        <ShieldCheck className="h-3 w-3" />
                        ROOT OWNER · ALWAYS VERIFIED
                      </span>
                    ) : row.isSuspended ? (
                      <span className="inline-flex items-center gap-1 rounded-lg bg-[#FFE4E6] px-2 py-0.5 font-mono text-[10px] font-extrabold text-[#BE123C] dark:bg-[#3A1622] dark:text-[#FDA4AF]">
                        Suspended
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-lg bg-[#DCFCE7] px-2 py-0.5 font-mono text-[10px] font-extrabold text-[#15803D] dark:bg-[#132E22] dark:text-[#48E58B]">
                        Active
                      </span>
                    )}
                  </td>

                  <td className="px-3.5 py-2.5 text-right">
                    {row.isRootOwner ? (
                      <span className="font-mono text-[10px] font-bold text-[#94A3B8]">
                        Protected
                      </span>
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
                          className={`inline-flex h-8 items-center gap-1 rounded-lg border-2 border-[#11131C] px-2.5 text-[11px] font-extrabold shadow-[2px_2px_0px_#11131C] transition-all hover:brightness-105 active:translate-x-[1px] active:translate-y-[1px] active:shadow-none disabled:opacity-50 dark:shadow-[2px_2px_0px_#06070C] ${
                            row.isVerified
                              ? 'bg-[#FFE4E6] text-[#BE123C] dark:bg-[#3A1622] dark:text-[#FDA4AF]'
                              : 'bg-[#1D9BF0] text-white'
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
                          className={`inline-flex h-8 items-center gap-1 rounded-lg border-2 border-[#11131C] px-2.5 text-[11px] font-extrabold shadow-[2px_2px_0px_#11131C] transition-all active:translate-x-[1px] active:translate-y-[1px] active:shadow-none disabled:opacity-50 dark:shadow-[2px_2px_0px_#06070C] ${
                            row.isSuspended
                              ? 'bg-[#48E58B] text-[#11131C]'
                              : 'bg-[#FEF3C7] text-[#92400E] dark:bg-[#312510] dark:text-[#FDE047]'
                          }`}
                        >
                          <Ban className="h-3.5 w-3.5" />
                          <span>{row.isSuspended ? 'Restore' : 'Suspend'}</span>
                        </button>

                        {row.dropsCount > 0 && (
                          confirmClearHandle === row.handle ? (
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
                              className="inline-flex h-8 items-center gap-1 rounded-lg border-2 border-[#11131C] bg-[#F43F5E] px-2.5 text-[11px] font-extrabold text-white shadow-[2px_2px_0px_#11131C]"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              <span>Confirm</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmClearHandle(row.handle)}
                              title={`Clear all drops by @${row.handle}`}
                              className="inline-flex h-8 items-center gap-1 rounded-lg border-2 border-[#11131C] bg-[#1E2338] px-2 text-[11px] font-extrabold text-[#FDA4AF] shadow-[2px_2px_0px_#06070C] hover:bg-[#3A1622]"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )
                        )}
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
