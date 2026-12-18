import React, { useEffect, useState } from 'react';
import { ArrowRight, Check, Gift, Sparkles, X } from 'lucide-react';
import { MemberPresence } from '../types/voice';
import { VcoinLogoIcon } from './QuestsView';

interface SendVcoinGiftModalProps {
  recipient: MemberPresence;
  senderName: string;
  senderAvatar: string;
  selfVcoinBalance: number;
  onSendGift: (amount: number, note?: string) => Promise<void> | void;
  onClose: () => void;
}

const QUICK_GIFT_AMOUNTS = [25, 50, 100, 250, 500];

export const SendVcoinGiftModal: React.FC<SendVcoinGiftModalProps> = ({
  recipient,
  senderName,
  senderAvatar,
  selfVcoinBalance,
  onSendGift,
  onClose,
}) => {
  const defaultAmount =
    selfVcoinBalance >= 100
      ? 100
      : selfVcoinBalance >= 50
      ? 50
      : Math.max(1, Math.min(25, selfVcoinBalance));

  const [amountInput, setAmountInput] = useState(
    selfVcoinBalance > 0 ? String(defaultAmount) : '50'
  );
  const [note, setNote] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [sentAmount, setSentAmount] = useState<number | null>(null);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose]);

  const parsedAmount = Math.floor(Number(amountInput) || 0);
  const canAfford = parsedAmount > 0 && parsedAmount <= selfVcoinBalance;
  const remainingBalance = Math.max(0, selfVcoinBalance - parsedAmount);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSending) return;
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setErrorMsg('Enter a valid Vcoin amount greater than 0.');
      return;
    }
    if (parsedAmount > selfVcoinBalance) {
      setErrorMsg(
        `You only have ${selfVcoinBalance.toLocaleString()} Vcoin available.`
      );
      return;
    }

    setErrorMsg(null);
    setIsSending(true);
    try {
      await onSendGift(parsedAmount, note.trim() || undefined);
      setSentAmount(parsedAmount);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to send Vcoin gift right now.'
      );
    } finally {
      setIsSending(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Send Vcoin Gift to ${recipient.displayName}`}
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-md overflow-hidden rounded-3xl border-2 border-[#11131C] bg-[#ECEEFF] shadow-[8px_8px_0px_#11131C] dark:border-[#353D5E] dark:bg-[#1B2032] dark:shadow-[8px_8px_0px_#06070C]"
      >
        {/* Close Button */}
        <button
          type="button"
          onClick={onClose}
          aria-label="Close gift transfer modal"
          className="absolute right-3.5 top-3.5 z-10 flex h-8 w-8 items-center justify-center rounded-xl border-2 border-[#11131C] bg-white text-[#11131C] hover:bg-[#FFE4E8] dark:border-[#353D5E] dark:bg-[#242A42] dark:text-[#F1F4FF] dark:hover:bg-[#3A1924]"
        >
          <X className="h-4 w-4" />
        </button>

        {sentAmount !== null ? (
          <div className="p-6 text-center">
            <div className="mx-auto mb-3 flex h-20 w-20 items-center justify-center rounded-3xl border-2 border-[#11131C] bg-gradient-to-br from-[#48E58B] to-[#10B981] text-[#11131C] shadow-[4px_4px_0px_#11131C] dark:border-[#07090E]">
              <Check className="h-10 w-10 stroke-[3]" />
            </div>

            <span className="inline-flex items-center gap-1 rounded-full border-[1.5px] border-[#11131C] bg-[#FEF9C3] px-3 py-0.5 font-mono text-[10px] font-extrabold text-[#92400E] uppercase">
              <Sparkles className="h-3 w-3" />
              Gift Delivered
            </span>

            <h2 className="mt-3 font-display text-2xl font-extrabold text-[#11131C] dark:text-[#F1F4FF]">
              Sent {sentAmount.toLocaleString()} Vcoin!
            </h2>
            <p className="mt-1.5 text-xs font-semibold text-[#3B4260] dark:text-[#B8C1E6]">
              <span className="font-extrabold text-[#11131C] dark:text-[#F1F4FF]">
                {recipient.displayName}
              </span>{' '}
              received a Vcoin Gift Box to open right now.
            </p>

            <div className="mt-4 inline-flex items-center gap-2 rounded-xl border-2 border-[#11131C] bg-[#FFFBEB] px-3.5 py-1.5 dark:border-[#FACC15]/60 dark:bg-[#2B2410]">
              <VcoinLogoIcon className="h-5 w-5" />
              <span className="font-mono text-xs font-extrabold text-[#11131C] tabular-nums dark:text-[#FDE047]">
                Your Balance: {selfVcoinBalance.toLocaleString()} Vcoin
              </span>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="ink-btn mt-5 w-full rounded-2xl bg-[#4B55F6] py-3 text-sm font-extrabold text-white"
            >
              Back to Chat
            </button>
          </div>
        ) : (
          <form onSubmit={(e) => void handleSubmit(e)}>
            {/* Top Banner with Sender -> Recipient Transfer Visual */}
            <div className="relative overflow-hidden border-b-2 border-[#11131C] bg-gradient-to-br from-[#3F48E8] via-[#4B55F6] to-[#6366F1] px-6 pt-6 pb-5 text-white dark:border-[#323958]">
              <div className="flex items-center justify-between pr-8">
                <div className="inline-flex items-center gap-1.5 rounded-full border border-[#11131C] bg-[#FDE047] px-2.5 py-0.5 font-mono text-[10px] font-extrabold text-[#11131C]">
                  <Gift className="h-3 w-3" />
                  <span>GIFT VCOIN</span>
                </div>

                <div className="inline-flex items-center gap-1.5 rounded-xl border-[1.5px] border-[#11131C] bg-[#151928]/85 px-2.5 py-1">
                  <VcoinLogoIcon className="h-4 w-4" />
                  <span className="font-mono text-[11px] font-extrabold text-[#FDE047] tabular-nums">
                    {selfVcoinBalance.toLocaleString()}
                  </span>
                </div>
              </div>

              {/* Avatar Transfer Showcase */}
              <div className="mt-4 flex items-center justify-center gap-4">
                <div className="flex flex-col items-center">
                  <img
                    src={senderAvatar}
                    alt={senderName}
                    className="h-12 w-12 rounded-full border-2 border-[#11131C] bg-white object-cover shadow-[2px_2px_0px_#11131C]"
                  />
                  <span className="mt-1 max-w-[84px] truncate text-[11px] font-bold text-white/90">
                    You
                  </span>
                </div>

                <div className="flex flex-col items-center gap-1">
                  <div className="flex items-center gap-1 rounded-full border-2 border-[#11131C] bg-[#FDE047] px-2.5 py-1 text-[#11131C] shadow-[2px_2px_0px_#11131C]">
                    <VcoinLogoIcon className="h-4 w-4" />
                    <span className="font-mono text-xs font-extrabold tabular-nums">
                      +{parsedAmount > 0 ? parsedAmount.toLocaleString() : '0'}
                    </span>
                    <ArrowRight className="h-3.5 w-3.5 stroke-[2.5]" />
                  </div>
                </div>

                <div className="flex flex-col items-center">
                  <img
                    src={recipient.avatar}
                    alt={recipient.displayName}
                    className="h-12 w-12 rounded-full border-2 border-[#11131C] bg-white object-cover shadow-[2px_2px_0px_#11131C]"
                  />
                  <span className="mt-1 max-w-[96px] truncate text-[11px] font-extrabold text-white">
                    {recipient.displayName}
                  </span>
                </div>
              </div>

              <p className="mt-3 text-center text-xs font-semibold text-white/90">
                Send Vcoins directly to{' '}
                <span className="font-extrabold text-[#FEF08A]">
                  @{recipient.username}
                </span>
              </p>
            </div>

            {/* Body Controls */}
            <div className="space-y-4 p-5">
              {/* Quick Amount Chips */}
              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label
                    htmlFor="dm-gift-amount"
                    className="font-mono text-[10px] font-extrabold tracking-wider text-[#3B4260] uppercase dark:text-[#8E98C2]"
                  >
                    Select Amount
                  </label>
                  {selfVcoinBalance > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setAmountInput(String(selfVcoinBalance));
                        setErrorMsg(null);
                      }}
                      className="font-mono text-[10px] font-extrabold text-[#4B55F6] hover:underline dark:text-[#8B95FF]"
                    >
                      Max ({selfVcoinBalance.toLocaleString()})
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-5 gap-1.5">
                  {QUICK_GIFT_AMOUNTS.map((amt) => {
                    const selected = parsedAmount === amt;
                    const disabledChip = amt > selfVcoinBalance;
                    return (
                      <button
                        key={amt}
                        type="button"
                        disabled={disabledChip}
                        onClick={() => {
                          setAmountInput(String(amt));
                          setErrorMsg(null);
                        }}
                        className={`flex items-center justify-center gap-1 rounded-xl border-2 py-2 font-mono text-xs font-extrabold tabular-nums transition-transform ${
                          selected
                            ? 'border-[#11131C] bg-[#FDE047] text-[#11131C] shadow-[2px_2px_0px_#11131C] -translate-y-0.5'
                            : disabledChip
                            ? 'border-[#11131C]/15 bg-white/40 text-[#64748B]/60 cursor-not-allowed dark:border-[#323958] dark:bg-[#141826]/60'
                            : 'border-[#11131C] bg-white text-[#11131C] hover:bg-[#FEF9C3] dark:border-[#353D5E] dark:bg-[#242A42] dark:text-[#F1F4FF] dark:hover:bg-[#2E3654]'
                        }`}
                      >
                        <VcoinLogoIcon className="h-3.5 w-3.5" />
                        <span>{amt}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Custom Amount Input */}
              <div className="flex items-center gap-2.5 rounded-2xl border-2 border-[#11131C] bg-white px-3.5 py-2.5 shadow-[2px_2px_0px_#11131C] focus-within:border-[#4B55F6] dark:border-[#353D5E] dark:bg-[#141826] dark:shadow-[2px_2px_0px_#06070C]">
                <VcoinLogoIcon className="h-6 w-6 shrink-0" />
                <input
                  id="dm-gift-amount"
                  type="number"
                  min={1}
                  max={Math.max(1, selfVcoinBalance)}
                  step={1}
                  value={amountInput}
                  onChange={(e) => {
                    setAmountInput(e.target.value);
                    setErrorMsg(null);
                  }}
                  placeholder="Enter custom Vcoin amount..."
                  className="min-w-0 flex-1 bg-transparent font-display text-lg font-extrabold text-[#11131C] tabular-nums placeholder:text-sm placeholder:font-semibold placeholder:text-[#64748B] focus:outline-none dark:text-[#FDE047] dark:placeholder:text-[#8E98C2]"
                />
                <span className="font-mono text-xs font-extrabold text-[#4B5270] uppercase dark:text-[#8E98C2]">
                  Vcoin
                </span>
              </div>

              {/* Optional Personal Note */}
              <div>
                <label
                  htmlFor="dm-gift-note"
                  className="mb-1.5 block font-mono text-[10px] font-extrabold tracking-wider text-[#3B4260] uppercase dark:text-[#8E98C2]"
                >
                  Gift Message (Optional)
                </label>
                <input
                  id="dm-gift-note"
                  type="text"
                  maxLength={120}
                  dir="auto"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder={`Write a sweet note for ${recipient.displayName}...`}
                  className="w-full rounded-xl border-2 border-[#11131C]/25 bg-white px-3 py-2 text-xs font-semibold text-[#11131C] placeholder:text-[#64748B] focus:border-[#4B55F6] focus:outline-none dark:border-[#353D5E] dark:bg-[#141826] dark:text-[#F1F4FF] dark:placeholder:text-[#8E98C2]"
                />
              </div>

              {/* Wallet Summary Strip */}
              <div className="flex items-center justify-between rounded-xl border border-[#11131C]/15 bg-[#D8DCFF]/80 px-3 py-2 font-mono text-[11px] font-bold text-[#2A304A] dark:border-[#323958] dark:bg-[#141826] dark:text-[#B8C1E6]">
                <span>Balance after gift</span>
                <span
                  className={`font-extrabold tabular-nums ${
                    parsedAmount > selfVcoinBalance
                      ? 'text-[#E11D48] dark:text-[#FB7185]'
                      : 'text-[#15803D] dark:text-[#48E58B]'
                  }`}
                >
                  {parsedAmount > selfVcoinBalance
                    ? 'Insufficient Vcoin'
                    : `${remainingBalance.toLocaleString()} Vcoin`}
                </span>
              </div>

              {errorMsg && (
                <p className="rounded-xl border border-[#F43F5E]/40 bg-[#FFE4E8] px-3 py-2 text-xs font-bold text-[#9F1239] dark:bg-[#3A1924] dark:text-[#FDA4AF]">
                  {errorMsg}
                </p>
              )}

              {selfVcoinBalance <= 0 && !errorMsg && (
                <p className="rounded-xl border border-[#F59E0B]/40 bg-[#FEF3C7] px-3 py-2 text-xs font-bold text-[#92400E] dark:bg-[#3B2F0E] dark:text-[#FDE68A]">
                  Your Vcoin wallet is empty! Visit Quests to claim Daily Vcoin or earn rewards in Voice.
                </p>
              )}

              <button
                type="submit"
                disabled={isSending || !canAfford}
                className="ink-btn flex w-full items-center justify-center gap-2 rounded-2xl bg-[#48E58B] py-3.5 text-sm font-extrabold text-[#11131C] disabled:opacity-45"
              >
                <Gift className="h-4 w-4" />
                <span>
                  {isSending
                    ? 'Sending Gift...'
                    : parsedAmount > 0
                    ? `Send ${parsedAmount.toLocaleString()} Vcoin Gift`
                    : 'Send Vcoin Gift'}
                </span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
