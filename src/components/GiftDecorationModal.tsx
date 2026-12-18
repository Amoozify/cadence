import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Gift,
  Loader2,
  Search,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import { MemberPresence } from '../types/voice';
import { AvatarDecorationItem } from '../utils/avatarDecorations';
import { DecoratedAvatar } from './AvatarDecorationFrame';
import { VcoinLogoIcon } from './QuestsView';

interface GiftDecorationModalProps {
  item: AvatarDecorationItem;
  recipients: MemberPresence[];
  selfVcoinBalance: number;
  onSendDecorationGift: (
    item: AvatarDecorationItem,
    recipient: MemberPresence,
    note?: string
  ) => Promise<void> | void;
  onClose: () => void;
}

export const GiftDecorationModal: React.FC<GiftDecorationModalProps> = ({
  item,
  recipients,
  selfVcoinBalance,
  onSendDecorationGift,
  onClose,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedUid, setSelectedUid] = useState<string>(
    recipients[0]?.uid ?? ''
  );
  const [note, setNote] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [sentToMember, setSentToMember] = useState<MemberPresence | null>(
    null
  );

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose]);

  const filteredRecipients = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return recipients;
    return recipients.filter(
      (m) =>
        m.displayName.toLowerCase().includes(q) ||
        m.username.toLowerCase().includes(q)
    );
  }, [recipients, searchQuery]);

  const selectedRecipient = useMemo(
    () =>
      recipients.find((m) => m.uid === selectedUid) ??
      filteredRecipients[0] ??
      null,
    [recipients, filteredRecipients, selectedUid]
  );

  const canAfford = selfVcoinBalance >= item.price;
  const shortfall = Math.max(0, item.price - selfVcoinBalance);
  const balanceAfter = Math.max(0, selfVcoinBalance - item.price);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSending || !selectedRecipient) return;
    if (!canAfford) {
      setErrorMsg(
        `You need ${shortfall.toLocaleString()} more Vcoin to gift ${item.name}.`
      );
      return;
    }

    setErrorMsg(null);
    setIsSending(true);
    try {
      await onSendDecorationGift(
        item,
        selectedRecipient,
        note.trim() || undefined
      );
      setSentToMember(selectedRecipient);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : `Unable to send ${item.name} gift right now.`
      );
    } finally {
      setIsSending(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Gift ${item.name} to a friend`}
      onClick={onClose}
      className="fixed inset-0 z-[65] flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-md overflow-hidden rounded-3xl border-2 border-[#11131C] bg-[#ECEEFF] text-[#11131C] shadow-[8px_8px_0px_#11131C] dark:border-[#353D5E] dark:bg-[#1B2032] dark:text-[#F1F4FF] dark:shadow-[8px_8px_0px_#06070C]"
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close decoration gift modal"
          className="absolute right-3.5 top-3.5 z-20 flex h-8 w-8 items-center justify-center rounded-xl border-2 border-[#11131C] bg-white text-[#11131C] hover:bg-[#FFE4E8] dark:border-[#353D5E] dark:bg-[#242A42] dark:text-[#F1F4FF] dark:hover:bg-[#3A1924]"
        >
          <X className="h-4 w-4" />
        </button>

        {sentToMember ? (
          <div className="vosk-gift-pop p-6 text-center">
            <div className="mx-auto mb-3 flex h-24 w-24 items-center justify-center rounded-3xl border-2 border-[#11131C] bg-[#161923] shadow-[4px_4px_0px_#11131C] dark:border-[#48E58B]/70">
              <DecoratedAvatar
                src={sentToMember.avatar}
                alt={sentToMember.displayName}
                decorationId={item.id}
                sizeClass="h-16 w-16"
                imgClassName="border-2 border-[#232736] bg-[#2D3244]"
              />
            </div>

            <span className="inline-flex items-center gap-1 rounded-full border-2 border-[#11131C] bg-[#48E58B] px-3 py-0.5 font-mono text-[10px] font-extrabold text-[#11131C] uppercase">
              <Check className="h-3 w-3 stroke-[3]" />
              Gift Delivered
            </span>

            <h2 className="mt-3 font-display text-2xl font-extrabold">
              Sent {item.name}!
            </h2>
            <p className="mt-1.5 text-xs font-semibold text-[#3B4260] dark:text-[#B8C1E6]">
              <span className="font-extrabold text-[#11131C] dark:text-[#F1F4FF]">
                {sentToMember.displayName}
              </span>{' '}
              received a Gift Box with{' '}
              <span className="font-extrabold text-[#4B55F6] dark:text-[#8B95FF]">
                {item.name}
              </span>{' '}
              and a DM gift receipt.
            </p>

            <div className="mt-4 inline-flex items-center gap-2 rounded-xl border-2 border-[#11131C] bg-[#FFFBEB] px-3.5 py-1.5 dark:border-[#FACC15]/60 dark:bg-[#2B2410]">
              <VcoinLogoIcon className="h-5 w-5" />
              <span className="font-mono text-xs font-extrabold tabular-nums text-[#11131C] dark:text-[#FDE047]">
                Balance: {selfVcoinBalance.toLocaleString()} Vcoin
              </span>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="ink-btn mt-5 w-full rounded-2xl bg-[#4B55F6] py-3 text-sm font-extrabold text-white"
            >
              Back to Shop
            </button>
          </div>
        ) : (
          <form onSubmit={(e) => void handleSubmit(e)}>
            {/* Header Preview Stage */}
            <div className="relative overflow-hidden border-b-2 border-[#11131C] bg-gradient-to-br from-[#3F48E8] via-[#4B55F6] to-[#6366F1] px-6 pt-5 pb-5 text-white dark:border-[#323958]">
              <div className="flex items-center justify-between pr-8">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[#11131C] bg-[#FDE047] px-2.5 py-0.5 font-mono text-[10px] font-extrabold text-[#11131C]">
                  <Gift className="h-3 w-3" />
                  <span>GIFT DECORATION</span>
                </span>

                <span className="inline-flex items-center gap-1.5 rounded-xl border-[1.5px] border-[#11131C] bg-[#151928]/85 px-2.5 py-1 font-mono text-[11px] font-extrabold tabular-nums text-[#FDE047]">
                  <VcoinLogoIcon className="h-4 w-4" />
                  <span>{selfVcoinBalance.toLocaleString()}</span>
                </span>
              </div>

              <div className="mt-4 flex items-center gap-4">
                <div className="relative flex h-20 w-20 shrink-0 items-center justify-center rounded-2xl border-2 border-[#11131C] bg-[#161923] shadow-[3px_3px_0px_#11131C]">
                  <DecoratedAvatar
                    src={selectedRecipient?.avatar ?? ''}
                    alt={selectedRecipient?.displayName ?? item.name}
                    decorationId={item.id}
                    sizeClass="h-14 w-14"
                    imgClassName="border-2 border-[#232736] bg-[#2D3244]"
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <span className="inline-flex items-center gap-1 font-mono text-[10px] font-extrabold uppercase text-[#FEF08A]">
                    <Sparkles className="h-3 w-3" />
                    <span>{item.category}</span>
                  </span>
                  <h2 className="truncate font-display text-xl font-extrabold">
                    {item.name}
                  </h2>
                  <p className="mt-0.5 flex items-center gap-1.5 font-mono text-xs font-extrabold tabular-nums text-[#48E58B]">
                    <span>Gift Price: {item.price.toLocaleString()} Vcoin</span>
                  </p>
                </div>
              </div>
            </div>

            {/* Recipient & Note Picker */}
            <div className="space-y-4 p-5">
              <div>
                <div className="mb-2 flex items-center justify-between">
                  <label
                    htmlFor="gift-deco-search"
                    className="font-mono text-[10px] font-extrabold tracking-wider text-[#3B4260] uppercase dark:text-[#8E98C2]"
                  >
                    Select Recipient
                  </label>
                  <span className="font-mono text-[10px] font-bold text-[#4B55F6] tabular-nums dark:text-[#8B95FF]">
                    {recipients.length} available
                  </span>
                </div>

                {recipients.length > 0 && (
                  <div className="relative mb-2.5">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#4B5270] dark:text-[#8E98C2]" />
                    <input
                      id="gift-deco-search"
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search by display name or @username..."
                      className="h-9 w-full rounded-xl border-2 border-[#11131C]/25 bg-white pl-8 pr-3 text-xs font-semibold text-[#11131C] placeholder:text-[#64748B] focus:border-[#4B55F6] focus:outline-none dark:border-[#353D5E] dark:bg-[#141826] dark:text-[#F1F4FF] dark:placeholder:text-[#8E98C2]"
                    />
                  </div>
                )}

                {recipients.length === 0 ? (
                  <div className="rounded-xl border-2 border-dashed border-[#11131C]/25 bg-white/70 p-4 text-center dark:border-[#353D5E] dark:bg-[#141826]">
                    <Users className="mx-auto h-6 w-6 text-[#4B55F6] dark:text-[#8B95FF]" />
                    <p className="mt-1.5 text-xs font-extrabold">
                      No other members found yet
                    </p>
                    <p className="mt-0.5 text-[11px] font-medium text-[#4B5270] dark:text-[#8E98C2]">
                      Add friends or join a shared server first to gift avatar
                      decorations.
                    </p>
                  </div>
                ) : filteredRecipients.length === 0 ? (
                  <p className="rounded-xl border border-[#11131C]/15 bg-white px-3 py-3 text-center text-xs font-bold text-[#4B5270] dark:border-[#353D5E] dark:bg-[#141826] dark:text-[#8E98C2]">
                    No members match &ldquo;{searchQuery}&rdquo;
                  </p>
                ) : (
                  <div className="max-h-44 space-y-1.5 overflow-y-auto pr-1">
                    {filteredRecipients.map((member) => {
                      const active = selectedRecipient?.uid === member.uid;
                      return (
                        <button
                          key={member.uid}
                          type="button"
                          onClick={() => {
                            setSelectedUid(member.uid);
                            setErrorMsg(null);
                          }}
                          className={`flex w-full items-center justify-between gap-2.5 rounded-xl border-2 px-3 py-2 text-left transition-colors ${
                            active
                              ? 'border-[#11131C] bg-[#48E58B] text-[#11131C] shadow-[2px_2px_0px_#11131C]'
                              : 'border-[#11131C]/15 bg-white text-[#11131C] hover:border-[#4B55F6] dark:border-[#323958] dark:bg-[#141826] dark:text-[#F1F4FF] dark:hover:border-[#8B95FF]'
                          }`}
                        >
                          <div className="flex min-w-0 items-center gap-2.5">
                            <DecoratedAvatar
                              src={member.avatar}
                              alt={member.displayName}
                              decorationId={member.avatarDecoration}
                              sizeClass="h-8 w-8"
                              imgClassName="border border-[#11131C] bg-white"
                            />
                            <div className="min-w-0">
                              <p className="truncate text-xs font-extrabold">
                                {member.displayName}
                              </p>
                              <p
                                className={`truncate font-mono text-[10px] font-bold ${
                                  active
                                    ? 'text-[#064E3B]'
                                    : 'text-[#4B5270] dark:text-[#8E98C2]'
                                }`}
                              >
                                @{member.username}
                              </p>
                            </div>
                          </div>
                          {active && (
                            <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-[#11131C] bg-white text-[#11131C]">
                              <Check className="h-3 w-3 stroke-[3]" />
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              <div>
                <label
                  htmlFor="gift-deco-note"
                  className="mb-1.5 block font-mono text-[10px] font-extrabold tracking-wider text-[#3B4260] uppercase dark:text-[#8E98C2]"
                >
                  Gift Message (Optional)
                </label>
                <input
                  id="gift-deco-note"
                  type="text"
                  maxLength={120}
                  dir="auto"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder={
                    selectedRecipient
                      ? `Write a note for ${selectedRecipient.displayName}...`
                      : 'Write a gift message...'
                  }
                  className="w-full rounded-xl border-2 border-[#11131C]/25 bg-white px-3 py-2 text-xs font-semibold text-[#11131C] placeholder:text-[#64748B] focus:border-[#4B55F6] focus:outline-none dark:border-[#353D5E] dark:bg-[#141826] dark:text-[#F1F4FF] dark:placeholder:text-[#8E98C2]"
                />
              </div>

              <div className="flex items-center justify-between rounded-xl border border-[#11131C]/15 bg-[#D8DCFF]/80 px-3 py-2 font-mono text-[11px] font-bold text-[#2A304A] dark:border-[#323958] dark:bg-[#141826] dark:text-[#B8C1E6]">
                <span>Balance after gift</span>
                <span
                  className={`font-extrabold tabular-nums ${
                    !canAfford
                      ? 'text-[#E11D48] dark:text-[#FB7185]'
                      : 'text-[#15803D] dark:text-[#48E58B]'
                  }`}
                >
                  {!canAfford
                    ? `Need ${shortfall.toLocaleString()} more`
                    : `${balanceAfter.toLocaleString()} Vcoin`}
                </span>
              </div>

              {errorMsg && (
                <p className="rounded-xl border border-[#F43F5E]/40 bg-[#FFE4E8] px-3 py-2 text-xs font-bold text-[#9F1239] dark:bg-[#3A1924] dark:text-[#FDA4AF]">
                  {errorMsg}
                </p>
              )}

              <button
                type="submit"
                disabled={isSending || !canAfford || !selectedRecipient}
                className="ink-btn flex w-full items-center justify-center gap-2 rounded-2xl bg-[#FDE047] py-3.5 text-sm font-extrabold text-[#11131C] disabled:opacity-45"
              >
                {isSending ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Sending Decoration Gift...</span>
                  </>
                ) : (
                  <>
                    <Gift className="h-4 w-4" />
                    <span>
                      Send Gift for {item.price.toLocaleString()} Vcoin
                    </span>
                  </>
                )}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
