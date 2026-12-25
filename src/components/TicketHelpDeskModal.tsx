import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Download,
  LifeBuoy,
  MessageSquarePlus,
  Search,
  Send,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import { DiscordServer, MemberPresence } from '../types/voice';
import {
  TicketCategory,
  TicketStatus,
  addTicketMessage,
  createSupportTicket,
  deleteSupportTicket,
  formatTicketTranscript,
  getTicketsForServer,
  subscribeHangoutStore,
  updateTicketStatus,
} from '../lib/hangoutFeaturesStore';

const CATEGORY_META: Record<TicketCategory, { label: string; bg: string }> = {
  support: { label: 'General Support', bg: '#BAE6FD' },
  report: { label: 'Member Report', bg: '#FECDD3' },
  appeal: { label: 'Strike Appeal', bg: '#FEF08A' },
  bug: { label: 'Bug Report', bg: '#DDD6FE' },
  billing: { label: 'Perks / Billing', bg: '#BBF7D0' },
};

const STATUS_BADGE: Record<TicketStatus, { label: string; cls: string }> = {
  open: { label: 'OPEN', cls: 'bg-[#48E58B] text-[#11131C]' },
  pending: { label: 'PENDING', cls: 'bg-[#FDE047] text-[#11131C]' },
  resolved: { label: 'RESOLVED', cls: 'bg-[#CBD5E1] text-[#1E293B]' },
};

const STAFF_CANNED_REPLIES = [
  'Thanks for reaching out! A moderator is reviewing this now.',
  'Could you share a screenshot or exact message time to help us verify?',
  'This issue has been resolved — feel free to reply if anything else pops up!',
];

interface TicketHelpDeskModalProps {
  server: DiscordServer;
  selfMember: MemberPresence;
  canManage: boolean;
  onClose: () => void;
}

export const TicketHelpDeskModal: React.FC<TicketHelpDeskModalProps> = ({
  server,
  selfMember,
  canManage,
  onClose,
}) => {
  const [, setTick] = useState(0);
  const [filterStatus, setFilterStatus] = useState<'all' | TicketStatus>('all');
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [isCreating, setIsCreating] = useState(false);

  const [newTitle, setNewTitle] = useState('');
  const [newCategory, setNewCategory] = useState<TicketCategory>('support');
  const [newMessage, setNewMessage] = useState('');
  const [replyDraft, setReplyDraft] = useState('');
  const [exportToast, setExportToast] = useState(false);

  useEffect(() => subscribeHangoutStore(() => setTick((n) => n + 1)), []);

  const visibleTickets = useMemo(() => {
    const all = getTicketsForServer(server.id);
    return all
      .filter((t) => canManage || t.creatorUid === selfMember.uid)
      .filter((t) => filterStatus === 'all' || t.status === filterStatus)
      .filter((t) => {
        const q = search.trim().toLowerCase();
        if (!q) return true;
        return (
          t.title.toLowerCase().includes(q) ||
          t.creatorName.toLowerCase().includes(q) ||
          `#${t.ticketNumber}`.includes(q)
        );
      });
  }, [server.id, canManage, selfMember.uid, filterStatus, search]);

  const activeTicket =
    visibleTickets.find((t) => t.id === selectedId) ?? visibleTickets[0] ?? null;

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || !newMessage.trim()) return;
    const created = createSupportTicket({
      serverId: server.id,
      title: newTitle.trim(),
      category: newCategory,
      creatorUid: selfMember.uid,
      creatorName: selfMember.displayName,
      creatorAvatar: selfMember.avatar,
      initialMessage: newMessage.trim(),
    });
    setSelectedId(created.id);
    setIsCreating(false);
    setNewTitle('');
    setNewMessage('');
  };

  const handleSendReply = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTicket || !replyDraft.trim()) return;
    addTicketMessage(activeTicket.id, {
      authorUid: selfMember.uid,
      authorName: selfMember.displayName,
      authorRole: canManage ? 'staff' : 'member',
      text: replyDraft.trim(),
    });
    setReplyDraft('');
  };

  const handleExportTranscript = () => {
    if (!activeTicket) return;
    const txt = formatTicketTranscript(activeTicket, server.name);
    const blob = new Blob([txt], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ticket-${activeTicket.ticketNumber}-${server.shortCode.toLowerCase()}.txt`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    setExportToast(true);
    window.setTimeout(() => setExportToast(false), 1800);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Ticket & Help Desk"
      onClick={onClose}
      className="fixed inset-0 z-[130] flex items-center justify-center bg-[#0B0D14]/80 p-3 backdrop-blur-sm sm:p-5"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="ink-card flex max-h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-3xl bg-[#ECEEFF] dark:bg-[#16192A]"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-2 border-b-2 border-[#11131C] bg-white px-5 py-3 dark:border-[#323958] dark:bg-[#1B1F33]">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl border-2 border-[#11131C] bg-[#38BDF8] text-[#11131C] shadow-[2px_2px_0_#11131C]">
              <LifeBuoy className="h-5 w-5" />
            </span>
            <div>
              <h2 className="font-display text-base font-extrabold text-[#11131C] dark:text-white">
                {server.name} · Ticket & Help Desk
              </h2>
              <p className="text-[11px] font-semibold text-[#64748B] dark:text-[#94A3B8]">
                {canManage
                  ? 'Moderator View · Seeing all private server tickets'
                  : 'Private threads directly with the moderation team'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setIsCreating(true)}
              className="ink-btn inline-flex items-center gap-1.5 rounded-xl bg-[#48E58B] px-3 py-1.5 text-xs font-extrabold text-[#11131C]"
            >
              <MessageSquarePlus className="h-4 w-4" />
              <span>Open Ticket</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close help desk"
              className="flex h-8 w-8 items-center justify-center rounded-xl border-2 border-[#11131C] bg-[#F43F5E] text-white shadow-[1.5px_1.5px_0_#11131C]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Two-Pane Body */}
        <div className="flex min-h-0 flex-1 flex-col md:flex-row">
          {/* Left Ticket List */}
          <div className="flex w-full shrink-0 flex-col border-b-2 border-[#11131C] bg-[#E2E6FF] dark:border-[#323958] dark:bg-[#141726] md:w-80 md:border-b-0 md:border-r-2">
            <div className="space-y-2 border-b border-[#11131C]/15 p-3 dark:border-white/10">
              <div className="flex items-center gap-1.5 rounded-xl border-2 border-[#11131C] bg-white px-2.5 py-1.5 dark:border-[#353D5E] dark:bg-[#1D2235]">
                <Search className="h-3.5 w-3.5 text-[#64748B]" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search ticket # or title..."
                  className="w-full bg-transparent text-xs font-semibold text-[#11131C] focus:outline-none dark:text-white"
                />
              </div>
              <div className="flex gap-1">
                {(['all', 'open', 'pending', 'resolved'] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setFilterStatus(st)}
                    className={`flex-1 rounded-lg border border-[#11131C] py-1 font-mono text-[10px] font-black uppercase ${
                      filterStatus === st
                        ? 'bg-[#4B55F6] text-white'
                        : 'bg-white text-[#4B5270] dark:border-[#353D5E] dark:bg-[#1E2338] dark:text-[#94A3B8]'
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex-1 space-y-1.5 overflow-y-auto p-2.5">
              {visibleTickets.length === 0 ? (
                <div className="py-10 text-center text-xs font-bold text-[#64748B]">
                  No tickets here yet.
                </div>
              ) : (
                visibleTickets.map((t) => {
                  const selected = activeTicket?.id === t.id && !isCreating;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => {
                        setIsCreating(false);
                        setSelectedId(t.id);
                      }}
                      className={`w-full rounded-xl border-2 border-[#11131C] p-2.5 text-left transition shadow-[2px_2px_0_#11131C] ${
                        selected
                          ? 'bg-[#4B55F6] text-white'
                          : 'bg-white text-[#11131C] hover:bg-[#FEF9C3] dark:border-[#353D5E] dark:bg-[#1D2235] dark:text-white'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="font-mono text-[10px] font-black opacity-80">
                          #{t.ticketNumber}
                        </span>
                        <span
                          className={`rounded-full border border-[#11131C] px-1.5 py-0.2 font-mono text-[9px] font-black ${STATUS_BADGE[t.status].cls}`}
                        >
                          {STATUS_BADGE[t.status].label}
                        </span>
                      </div>
                      <p className="mt-1 truncate text-xs font-extrabold">{t.title}</p>
                      <p className="mt-0.5 text-[10px] font-semibold opacity-75">
                        {t.creatorName} · {t.messages.length} msg(s)
                      </p>
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {/* Right Pane: Create Form OR Thread View */}
          <div className="flex min-h-[360px] flex-1 flex-col bg-white dark:bg-[#191D2E]">
            {isCreating ? (
              <form onSubmit={handleCreate} className="flex flex-1 flex-col gap-3 p-5">
                <h3 className="font-display text-base font-extrabold text-[#11131C] dark:text-white">
                  Open a Private Support Ticket
                </h3>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block font-mono text-[10px] font-black uppercase text-[#64748B]">
                      Subject
                    </label>
                    <input
                      required
                      maxLength={80}
                      value={newTitle}
                      onChange={(e) => setNewTitle(e.target.value)}
                      placeholder="Brief summary of your issue..."
                      className="h-10 w-full rounded-xl border-2 border-[#11131C] bg-[#F5F6FF] px-3 text-xs font-semibold text-[#11131C] focus:outline-none dark:border-[#353D5E] dark:bg-[#111524] dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-mono text-[10px] font-black uppercase text-[#64748B]">
                      Category
                    </label>
                    <select
                      value={newCategory}
                      onChange={(e) => setNewCategory(e.target.value as TicketCategory)}
                      className="h-10 w-full rounded-xl border-2 border-[#11131C] bg-[#F5F6FF] px-3 text-xs font-bold text-[#11131C] focus:outline-none dark:border-[#353D5E] dark:bg-[#111524] dark:text-white"
                    >
                      {(Object.keys(CATEGORY_META) as TicketCategory[]).map((cat) => (
                        <option key={cat} value={cat}>
                          {CATEGORY_META[cat].label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="flex-1">
                  <label className="mb-1 block font-mono text-[10px] font-black uppercase text-[#64748B]">
                    Details
                  </label>
                  <textarea
                    required
                    rows={5}
                    value={newMessage}
                    onChange={(e) => setNewMessage(e.target.value)}
                    placeholder="Explain what happened — only you and server staff can read this thread."
                    className="w-full rounded-xl border-2 border-[#11131C] bg-[#F5F6FF] p-3 text-xs font-semibold text-[#11131C] focus:outline-none dark:border-[#353D5E] dark:bg-[#111524] dark:text-white"
                  />
                </div>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setIsCreating(false)}
                    className="rounded-xl border-2 border-[#11131C] bg-[#ECEEFF] px-4 py-2 text-xs font-extrabold text-[#11131C]"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="ink-btn rounded-xl bg-[#48E58B] px-4 py-2 text-xs font-extrabold text-[#11131C]"
                  >
                    Submit Private Ticket
                  </button>
                </div>
              </form>
            ) : activeTicket ? (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-[#11131C]/15 px-4 py-3 dark:border-white/10">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span
                        className="rounded-full border border-[#11131C] px-2 py-0.5 text-[10px] font-black text-[#11131C]"
                        style={{ backgroundColor: CATEGORY_META[activeTicket.category].bg }}
                      >
                        {CATEGORY_META[activeTicket.category].label}
                      </span>
                      <span className="font-mono text-xs font-black text-[#64748B]">
                        #{activeTicket.ticketNumber}
                      </span>
                    </div>
                    <h3 className="mt-1 truncate font-display text-sm font-extrabold text-[#11131C] dark:text-white">
                      {activeTicket.title}
                    </h3>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {canManage && (
                      <select
                        value={activeTicket.status}
                        onChange={(e) =>
                          updateTicketStatus(activeTicket.id, e.target.value as TicketStatus)
                        }
                        className="h-8 rounded-lg border-2 border-[#11131C] bg-[#F5F6FF] px-2 text-[11px] font-extrabold text-[#11131C] dark:border-[#353D5E] dark:bg-[#242A42] dark:text-white"
                      >
                        <option value="open">Open</option>
                        <option value="pending">Pending</option>
                        <option value="resolved">Resolved</option>
                      </select>
                    )}
                    <button
                      type="button"
                      onClick={handleExportTranscript}
                      className="ink-btn inline-flex h-8 items-center gap-1 rounded-lg bg-[#FEF08A] px-2.5 text-[11px] font-extrabold text-[#11131C]"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>{exportToast ? 'Saved!' : 'Transcript'}</span>
                    </button>
                    {canManage && (
                      <button
                        type="button"
                        onClick={() => deleteSupportTicket(activeTicket.id)}
                        aria-label="Delete ticket"
                        className="flex h-8 w-8 items-center justify-center rounded-lg border-2 border-[#11131C] bg-[#FFE4E8] text-[#E11D48]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Thread Messages */}
                <div className="flex-1 space-y-2.5 overflow-y-auto p-4">
                  {activeTicket.messages.map((m) => (
                    <div
                      key={m.id}
                      className={`rounded-2xl border-2 border-[#11131C] p-3 shadow-[2px_2px_0_#11131C] ${
                        m.authorRole === 'staff'
                          ? 'ml-6 bg-[#DCE0FF] text-[#11131C] dark:border-[#4B55F6] dark:bg-[#252D52] dark:text-white'
                          : 'mr-6 bg-[#F8FAFC] text-[#11131C] dark:border-[#353D5E] dark:bg-[#131726] dark:text-white'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-[10px]">
                        <span className="inline-flex items-center gap-1 font-extrabold">
                          {m.authorRole === 'staff' && (
                            <ShieldCheck className="h-3.5 w-3.5 text-[#4B55F6] dark:text-[#48E58B]" />
                          )}
                          {m.authorName}
                          <span className="rounded bg-[#11131C] px-1 py-0.2 font-mono text-[8px] text-white">
                            {m.authorRole === 'staff' ? 'STAFF' : 'MEMBER'}
                          </span>
                        </span>
                        <span className="font-mono opacity-65">
                          {new Date(m.createdAtMs).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                      </div>
                      <p className="mt-1.5 whitespace-pre-wrap text-xs font-semibold leading-relaxed">
                        {m.text}
                      </p>
                    </div>
                  ))}
                </div>

                {/* Quick Canned Replies for Staff */}
                {canManage && activeTicket.status !== 'resolved' && (
                  <div className="flex flex-wrap gap-1.5 border-t border-[#11131C]/10 px-4 py-2 dark:border-white/10">
                    {STAFF_CANNED_REPLIES.map((r, i) => (
                      <button
                        key={i}
                        type="button"
                        onClick={() => setReplyDraft(r)}
                        className="rounded-full border border-[#11131C]/30 bg-[#ECEEFF] px-2.5 py-0.5 text-[10px] font-bold text-[#11131C] hover:bg-[#FEF08A] dark:border-[#353D5E] dark:bg-[#242A42] dark:text-white"
                      >
                        {r.slice(0, 32)}…
                      </button>
                    ))}
                  </div>
                )}

                {/* Reply Composer */}
                <form
                  onSubmit={handleSendReply}
                  className="flex items-center gap-2 border-t-2 border-[#11131C]/15 bg-[#F5F6FF] p-3 dark:border-white/10 dark:bg-[#131726]"
                >
                  <input
                    value={replyDraft}
                    onChange={(e) => setReplyDraft(e.target.value)}
                    placeholder={
                      activeTicket.status === 'resolved'
                        ? 'Ticket resolved — reply to follow up...'
                        : 'Write a private reply...'
                    }
                    className="h-10 flex-1 rounded-xl border-2 border-[#11131C] bg-white px-3 text-xs font-semibold text-[#11131C] focus:outline-none dark:border-[#353D5E] dark:bg-[#1D2235] dark:text-white"
                  />
                  {activeTicket.status !== 'resolved' && !canManage && (
                    <button
                      type="button"
                      onClick={() => updateTicketStatus(activeTicket.id, 'resolved')}
                      title="Mark Resolved"
                      className="flex h-10 w-10 items-center justify-center rounded-xl border-2 border-[#11131C] bg-[#ECEEFF] text-[#16A34A]"
                    >
                      <CheckCircle2 className="h-4 w-4" />
                    </button>
                  )}
                  <button
                    type="submit"
                    disabled={!replyDraft.trim()}
                    className="ink-btn flex h-10 items-center gap-1.5 rounded-xl bg-[#4B55F6] px-3.5 text-xs font-extrabold text-white disabled:opacity-50"
                  >
                    <Send className="h-3.5 w-3.5" />
                    <span>Send</span>
                  </button>
                </form>
              </>
            ) : (
              <div className="flex flex-1 flex-col items-center justify-center gap-2 p-8 text-center">
                <LifeBuoy className="h-10 w-10 text-[#4B55F6]" />
                <p className="font-display text-sm font-extrabold text-[#11131C] dark:text-white">
                  Need help from the mod team?
                </p>
                <p className="max-w-xs text-xs font-medium text-[#64748B]">
                  Open a private one-click ticket thread anytime. Export clean transcripts when done.
                </p>
                <button
                  type="button"
                  onClick={() => setIsCreating(true)}
                  className="ink-btn mt-2 rounded-xl bg-[#48E58B] px-4 py-2 text-xs font-extrabold text-[#11131C]"
                >
                  Open First Ticket
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
