import React, { useMemo, useState } from 'react';
import {
  Check,
  Clapperboard,
  Film,
  MessageCircle,
  Search,
  Send,
  Star,
  Tv,
  X,
} from 'lucide-react';
import { MemberPresence } from '../types/voice';
import { MovieSummary } from '../lib/moviesEngine';

interface ShareMovieModalProps {
  movie: MovieSummary;
  members: MemberPresence[];
  friendPeerUids: string[];
  selfUid: string;
  onSendToDm: (peerUid: string, movie: MovieSummary, note?: string) => void;
  onOpenDm?: (peerUid: string) => void;
  onClose: () => void;
}

export const ShareMovieModal: React.FC<ShareMovieModalProps> = ({
  movie,
  members,
  friendPeerUids,
  selfUid,
  onSendToDm,
  onOpenDm,
  onClose,
}) => {
  const [query, setQuery] = useState('');
  const [note, setNote] = useState('');
  const [sentUids, setSentUids] = useState<Set<string>>(() => new Set());
  const [lastSentUid, setLastSentUid] = useState<string | null>(null);
  const [posterFailed, setPosterFailed] = useState(false);

  const friendSet = useMemo(() => new Set(friendPeerUids), [friendPeerUids]);

  const candidates = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = members
      .filter((m) => m.uid !== selfUid && !m.uid.startsWith('bot-'))
      .filter((m) => {
        if (!q) return true;
        return (
          m.displayName.toLowerCase().includes(q) ||
          m.username.toLowerCase().includes(q)
        );
      });
    return list.sort((a, b) => {
      const aFriend = friendSet.has(a.uid) ? 1 : 0;
      const bFriend = friendSet.has(b.uid) ? 1 : 0;
      if (aFriend !== bFriend) return bFriend - aFriend;
      const aOnline = a.status === 'online' ? 1 : 0;
      const bOnline = b.status === 'online' ? 1 : 0;
      if (aOnline !== bOnline) return bOnline - aOnline;
      return a.displayName.localeCompare(b.displayName);
    });
  }, [members, selfUid, query, friendSet]);

  const handleSend = (peerUid: string) => {
    onSendToDm(peerUid, movie, note.trim() || undefined);
    setSentUids((prev) => {
      const next = new Set(prev);
      next.add(peerUid);
      return next;
    });
    setLastSentUid(peerUid);
  };

  return (
    <div
      className="fixed inset-0 z-[110] flex items-center justify-center bg-[#090B12]/75 p-4 backdrop-blur-[2px]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Share movie to DM"
        className="flex max-h-[88vh] w-full max-w-md flex-col overflow-hidden rounded-2xl border-2 border-[#11131C] bg-[#F7F8FF] text-[#11131C] shadow-[6px_6px_0px_#11131C] dark:border-[#3A4369] dark:bg-[#171B2A] dark:text-[#F1F4FF] dark:shadow-[6px_6px_0px_#05060B]"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b-2 border-[#11131C] bg-gradient-to-r from-[#4B55F6] via-[#6366F1] to-[#A855F7] px-4 py-3 text-white dark:border-[#2C3352]">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl border-2 border-[#11131C] bg-[#FDE047] text-[#11131C] shadow-[1.5px_1.5px_0px_#11131C]">
              <Clapperboard className="h-4 w-4" />
            </span>
            <div>
              <h2 className="font-display text-base font-extrabold leading-tight">
                Share {movie.type === 'series' ? 'Series' : 'Movie'} to DM
              </h2>
              <p className="text-[11px] font-semibold text-white/85">
                Send a rich movie card embed to a friend
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close share dialog"
            className="flex h-8 w-8 items-center justify-center rounded-xl border-2 border-[#11131C] bg-white text-[#11131C] shadow-[1.5px_1.5px_0px_#11131C] hover:bg-[#FEE2E2]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Movie Preview */}
        <div className="border-b-2 border-[#11131C]/10 bg-white p-3.5 dark:border-[#2C3352] dark:bg-[#121626]">
          <div className="flex items-center gap-3 rounded-xl border-2 border-[#11131C] bg-gradient-to-br from-[#121628] via-[#1E2448] to-[#341E5C] p-2.5 text-white shadow-[2.5px_2.5px_0px_#11131C] dark:border-[#3A4369]">
            <div className="flex aspect-[2/3] h-16 shrink-0 items-center justify-center overflow-hidden rounded-lg border-2 border-[#11131C] bg-[#0B0D14]">
              {movie.posterUrl && !posterFailed ? (
                <img
                  src={movie.posterSmallUrl || movie.posterUrl}
                  alt={movie.title}
                  onError={() => setPosterFailed(true)}
                  className="h-full w-full object-cover"
                />
              ) : movie.type === 'series' ? (
                <Tv className="h-5 w-5 text-[#38BDF8]" />
              ) : (
                <Film className="h-5 w-5 text-[#FDE047]" />
              )}
            </div>
            <div className="min-w-0 flex-1">
              <p dir="auto" className="truncate font-display text-sm font-extrabold">
                {movie.title}
              </p>
              <p className="mt-0.5 truncate font-mono text-[11px] font-bold text-white/75">
                {[movie.year, movie.genres.slice(0, 2).join(', ')].filter(Boolean).join(' · ')}
              </p>
            </div>
            {movie.imdbRating !== null && (
              <span className="inline-flex shrink-0 items-center gap-1 rounded-md border-[1.5px] border-[#11131C] bg-[#FDE047] px-1.5 py-0.5 font-mono text-[10px] font-black text-[#11131C] tabular-nums">
                <Star className="h-3 w-3 fill-[#11131C]" />
                {movie.imdbRating.toFixed(1)}
              </span>
            )}
          </div>

          <label className="mt-3 block">
            <span className="mb-1 block text-[11px] font-extrabold uppercase tracking-wider text-[#4B5270] dark:text-[#9CA6D1]">
              Note (optional)
            </span>
            <input
              type="text"
              dir="auto"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              maxLength={200}
              placeholder="Say why they should watch... مثلاً: حتما ببین!"
              className="w-full rounded-xl border-2 border-[#11131C] bg-[#F7F8FF] px-3 py-2 text-xs font-bold text-[#11131C] placeholder:text-[#64748B] focus:outline-none focus:ring-2 focus:ring-[#4B55F6] dark:border-[#353D5E] dark:bg-[#1B2034] dark:text-[#F1F4FF]"
            />
          </label>
        </div>

        {/* Search Members */}
        <div className="px-3.5 pt-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search friends or members..."
              className="w-full rounded-xl border-2 border-[#11131C] bg-white py-2 pl-9 pr-3 text-xs font-bold text-[#11131C] placeholder:text-[#64748B] focus:outline-none focus:ring-2 focus:ring-[#4B55F6] dark:border-[#353D5E] dark:bg-[#121626] dark:text-[#F1F4FF]"
            />
          </div>
        </div>

        {/* Recipient List */}
        <div className="min-h-[160px] flex-1 overflow-y-auto p-3.5">
          {candidates.length === 0 ? (
            <div className="py-8 text-center text-xs font-bold text-[#64748B] dark:text-[#8E98C2]">
              No matching users found.
            </div>
          ) : (
            <div className="space-y-1.5">
              {candidates.map((member) => {
                const isSent = sentUids.has(member.uid);
                const isFriend = friendSet.has(member.uid);
                return (
                  <div
                    key={member.uid}
                    className="flex items-center justify-between gap-2.5 rounded-xl border-2 border-[#11131C]/15 bg-white px-2.5 py-2 dark:border-[#2C3352] dark:bg-[#1B2034]"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <div className="relative h-9 w-9 shrink-0">
                        <img
                          src={member.avatar}
                          alt={member.displayName}
                          className="h-9 w-9 rounded-full border-2 border-[#11131C] object-cover dark:border-[#3A4369]"
                        />
                        <span
                          className={`absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-white dark:border-[#1B2034] ${
                            member.status === 'online'
                              ? 'bg-[#48E58B]'
                              : 'bg-[#64748B]'
                          }`}
                        />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="truncate text-xs font-extrabold text-[#11131C] dark:text-[#F1F4FF]">
                            {member.displayName}
                          </span>
                          {isFriend && (
                            <span className="shrink-0 rounded border border-[#11131C] bg-[#FDE047] px-1 py-[1px] font-mono text-[9px] font-extrabold text-[#11131C]">
                              FRIEND
                            </span>
                          )}
                        </div>
                        <p className="truncate text-[11px] font-semibold text-[#64748B] dark:text-[#9CA6D1]">
                          @{member.username}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleSend(member.uid)}
                      className={`ink-btn flex shrink-0 items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-extrabold ${
                        isSent
                          ? 'bg-[#48E58B] text-[#11131C]'
                          : 'bg-[#4B55F6] text-white hover:bg-[#3F48E0]'
                      }`}
                    >
                      {isSent ? (
                        <>
                          <Check className="h-3.5 w-3.5" />
                          <span>Sent</span>
                        </>
                      ) : (
                        <>
                          <Send className="h-3 w-3" />
                          <span>Send</span>
                        </>
                      )}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer after sending */}
        {lastSentUid && onOpenDm && (
          <div className="flex items-center justify-between gap-2 border-t-2 border-[#11131C] bg-[#ECEEFF] px-4 py-2.5 dark:border-[#2C3352] dark:bg-[#121626]">
            <span className="text-xs font-extrabold text-[#16A34A] dark:text-[#48E58B]">
              Movie embed sent to DM!
            </span>
            <button
              type="button"
              onClick={() => {
                onOpenDm(lastSentUid);
                onClose();
              }}
              className="ink-btn flex items-center gap-1.5 rounded-lg bg-[#48E58B] px-3 py-1.5 text-xs font-extrabold text-[#11131C]"
            >
              <MessageCircle className="h-3.5 w-3.5" />
              <span>Open DM</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
