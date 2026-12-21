import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Copy, Play, RotateCcw, Send, Trophy, X } from 'lucide-react';
import { MemberPresence } from '../types/voice';
import { ArcadeGameItem } from '../lib/gamesCatalog';
import { DecoratedAvatar } from './AvatarDecorationFrame';
import { DustdownLobby } from './DustdownLobby';
import { DustdownArena } from './DustdownArena';
import { dustdownAudio } from '../lib/dustdownAudio';
import {
  DustdownCharacterId,
  DustdownLobbyMember,
  DustdownMatchSummary,
  generateDustdownRoomCode,
  getDustdownCharacter,
} from '../lib/dustdownConfig';
import { DustdownNetClient } from '../lib/dustdownNet';

interface DustdownModalProps {
  game: ArcadeGameItem;
  selfPresence: MemberPresence;
  friends: MemberPresence[];
  initialRoomCode?: string;
  soundEnabled: boolean;
  onInviteFriend?: (
    peerUid: string,
    game: ArcadeGameItem,
    roomCode?: string
  ) => void;
  onToggleSound: () => void;
  onMatchFinished: (outcome: {
    won: boolean;
    draw?: boolean;
    score: number;
    ratingDelta: number;
    xpEarned: number;
  }) => void;
  onClose: () => void;
}

type Phase = 'LOBBY' | 'PLAYING' | 'MATCH_END';

export const DustdownModal: React.FC<DustdownModalProps> = ({
  game,
  selfPresence,
  friends,
  initialRoomCode,
  soundEnabled,
  onInviteFriend,
  onToggleSound,
  onMatchFinished,
  onClose,
}) => {
  const [phase, setPhase] = useState<Phase>('LOBBY');
  const [roomCode, setRoomCode] = useState<string>(
    () => initialRoomCode || generateDustdownRoomCode()
  );
  const [selectedCharacter, setSelectedCharacter] =
    useState<DustdownCharacterId>('lobo');
  const [isReady, setIsReady] = useState(true);
  const [botsEnabled, setBotsEnabled] = useState(true);
  const [connectionStatus, setConnectionStatus] = useState<
    'connecting' | 'connected' | 'offline'
  >('connecting');
  const [members, setMembers] = useState<DustdownLobbyMember[]>([]);
  const [summary, setSummary] = useState<DustdownMatchSummary | null>(null);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [invitedUids, setInvitedUids] = useState<string[]>([]);
  const [copiedInvite, setCopiedInvite] = useState(false);

  const joinedAtRef = useRef<number>(Date.now());
  const netRef = useRef<DustdownNetClient | null>(null);

  useEffect(() => {
    dustdownAudio.setEnabled(soundEnabled);
  }, [soundEnabled]);

  const selfMember = useMemo<DustdownLobbyMember>(
    () => ({
      uid: selfPresence.uid,
      displayName: selfPresence.displayName || 'Outlaw',
      username: selfPresence.username || 'outlaw',
      avatar: selfPresence.avatar || '',
      avatarDecoration: selfPresence.avatarDecoration,
      characterId: selectedCharacter,
      ready: isReady,
      joinedAt: joinedAtRef.current,
    }),
    [
      isReady,
      selectedCharacter,
      selfPresence.avatar,
      selfPresence.avatarDecoration,
      selfPresence.displayName,
      selfPresence.uid,
      selfPresence.username,
    ]
  );

  // Manage live WebSocket room lifecycle
  useEffect(() => {
    const client = new DustdownNetClient(roomCode, selfMember, {
      onStatusChange: (status) => setConnectionStatus(status),
      onPresenceChange: (list) => setMembers(list),
      onBotsToggle: (enabled) => setBotsEnabled(enabled),
      onMatchStart: (payload) => {
        setBotsEnabled(payload.botsEnabled);
        setSummary(null);
        setPhase('PLAYING');
      },
      onPlayerState: (pkt) => {
        window.dispatchEvent(
          new CustomEvent('dustdown-net-event', {
            detail: { type: 'player:state', payload: pkt },
          })
        );
      },
      onWeaponFire: (pkt) => {
        window.dispatchEvent(
          new CustomEvent('dustdown-net-event', {
            detail: { type: 'weapon:fire', payload: pkt },
          })
        );
      },
      onPlayerHit: (pkt) => {
        window.dispatchEvent(
          new CustomEvent('dustdown-net-event', {
            detail: { type: 'player:hit', payload: pkt },
          })
        );
      },
      onKillFeed: (entry) => {
        window.dispatchEvent(
          new CustomEvent('dustdown-net-event', {
            detail: { type: 'match:kill', payload: entry },
          })
        );
      },
      onMatchEnd: (endSummary) => {
        window.dispatchEvent(
          new CustomEvent('dustdown-net-event', {
            detail: { type: 'match:end', payload: endSummary },
          })
        );
      },
    });

    netRef.current = client;
    client.connect();

    return () => {
      client.disconnect();
      if (netRef.current === client) {
        netRef.current = null;
      }
    };
    // Reconnect only when roomCode or user identity changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roomCode, selfPresence.uid]);

  // Sync updated character or ready state over presence
  useEffect(() => {
    netRef.current?.trackSelf(selfMember);
  }, [selfMember]);

  const effectiveMembers = useMemo(() => {
    if (members.some((m) => m.uid === selfMember.uid)) return members;
    return [selfMember, ...members];
  }, [members, selfMember]);

  const isHost = useMemo(() => {
    const first = effectiveMembers[0];
    return !first || first.uid === selfMember.uid;
  }, [effectiveMembers, selfMember.uid]);

  const handleToggleBots = () => {
    setBotsEnabled((prev) => {
      const next = !prev;
      netRef.current?.sendBroadcast('lobby:bots', { botsEnabled: next });
      return next;
    });
  };

  const handleStartMatch = () => {
    dustdownAudio.playSelect();
    setSummary(null);
    setPhase('PLAYING');
    netRef.current?.sendBroadcast('match:start', {
      botsEnabled,
      startedAt: Date.now(),
      hostUid: selfMember.uid,
    });
  };

  const handleMatchEnd = (endSummary: DustdownMatchSummary) => {
    setSummary(endSummary);
    setPhase('MATCH_END');
    const won = endSummary.winnerUid === selfMember.uid;
    const myRow = endSummary.standings.find((s) => s.uid === selfMember.uid);
    const kills = myRow?.kills ?? 0;
    const score = kills * 120 + (myRow?.damageDealt ?? 0);
    onMatchFinished({
      won,
      score,
      ratingDelta: won ? 24 : Math.max(-10, kills * 2 - 8),
      xpEarned: won ? 85 : 35 + kills * 5,
    });
  };

  const handleCopyInvite = () => {
    const msg = `Join my Dustdown 3D Saloon duel on Voskchat! Room Code: ${roomCode}`;
    if (navigator.clipboard?.writeText) {
      void navigator.clipboard.writeText(msg).catch(() => {});
    }
    setCopiedInvite(true);
    window.setTimeout(() => setCopiedInvite(false), 1800);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Dustdown 3D Saloon Shooter"
      className="fixed inset-0 z-50 flex flex-col bg-[#16110d]"
    >
      {phase === 'LOBBY' && (
        <DustdownLobby
          roomCode={roomCode}
          selfUid={selfMember.uid}
          members={effectiveMembers}
          selectedCharacter={selectedCharacter}
          isReady={isReady}
          isHost={isHost}
          botsEnabled={botsEnabled}
          connectionStatus={connectionStatus}
          soundEnabled={soundEnabled}
          onSelectCharacter={(id) => setSelectedCharacter(id)}
          onToggleReady={() => setIsReady((v) => !v)}
          onToggleBots={handleToggleBots}
          onStartMatch={handleStartMatch}
          onJoinRoom={(code) => setRoomCode(code)}
          onOpenInvite={() => {
            setInvitedUids([]);
            setCopiedInvite(false);
            setInviteOpen(true);
          }}
          onToggleSound={onToggleSound}
          onClose={onClose}
        />
      )}

      {phase === 'PLAYING' && (
        <DustdownArena
          roomCode={roomCode}
          selfMember={selfMember}
          lobbyMembers={effectiveMembers}
          botsEnabled={botsEnabled}
          soundEnabled={soundEnabled}
          netRef={netRef}
          onToggleSound={onToggleSound}
          onBackToLobby={() => setPhase('LOBBY')}
          onMatchEnd={handleMatchEnd}
        />
      )}

      {phase === 'MATCH_END' && summary && (
        <div className="flex h-full w-full flex-col items-center justify-center bg-[#1c140e] p-6 text-[#fff4dc]">
          <div className="w-full max-w-lg rounded-3xl border-2 border-[#f5c76e] bg-[#2a1e15] p-6 shadow-[0_12px_36px_rgba(0,0,0,0.55)]">
            <div className="flex flex-col items-center text-center">
              <Trophy className="h-10 w-10 text-[#f5c76e]" />
              <h2 className="mt-2 font-display text-2xl font-black uppercase tracking-wide text-[#f5c76e]">
                {summary.winnerUid === selfMember.uid
                  ? 'High Noon Victory!'
                  : `${summary.winnerName} Wins the Town`}
              </h2>
              <p className="mt-1 font-mono text-xs text-[#d8c4a4]">
                Room {roomCode} · Final Standings
              </p>
            </div>

            <div className="mt-5 divide-y divide-white/10 rounded-2xl border border-[#4a3520] bg-[#1a120d] px-4 py-2">
              {summary.standings.map((row, idx) => (
                <div key={row.uid} className="flex items-center justify-between py-2.5 text-sm">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="w-5 font-mono text-xs font-black text-[#f5c76e]">
                      #{idx + 1}
                    </span>
                    <div className="h-8 w-8 shrink-0 overflow-hidden rounded-full border border-[#e5c17d] bg-[#3b291c]">
                      {row.avatar ? (
                        <img
                          src={row.avatar}
                          alt=""
                          referrerPolicy="no-referrer"
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-xs font-black text-[#f5c76e]">
                          {row.displayName.slice(0, 1).toUpperCase()}
                        </div>
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="truncate font-display text-xs font-black">
                        {row.displayName}
                      </p>
                      <p className="text-[10px] text-[#c2a882]">
                        {getDustdownCharacter(row.characterId).name}
                        {row.isBot ? ' · BOT' : ''}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 font-mono text-xs tabular-nums">
                    <span className="text-[#48E58B]">{row.kills}K</span>
                    <span className="text-[#f43f5e]">{row.deaths}D</span>
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-6 flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={handleStartMatch}
                className="inline-flex items-center gap-2 rounded-xl border-2 border-[#1c140e] bg-[#f5c76e] px-5 py-2.5 font-display text-sm font-black text-[#1c140e] hover:bg-[#ffe094]"
              >
                <Play className="h-4 w-4 fill-current" />
                <span>Rematch</span>
              </button>
              <button
                type="button"
                onClick={() => setPhase('LOBBY')}
                className="inline-flex items-center gap-2 rounded-xl border-2 border-[#1c140e] bg-[#3d291c] px-5 py-2.5 font-display text-sm font-black text-[#fff4dc] hover:bg-[#523725]"
              >
                <RotateCcw className="h-4 w-4" />
                <span>Saloon Lobby</span>
              </button>
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl border-2 border-[#1c140e] bg-[#b8422a] px-4 py-2.5 font-display text-sm font-black text-white hover:bg-[#d15238]"
              >
                Exit
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Invite Voskchat Friends DM Overlay */}
      {inviteOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
          onClick={() => setInviteOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-3xl border-2 border-[#f5c76e] bg-[#241912] p-5 text-[#fff4dc] shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-black text-[#f5c76e]">
                Invite Friends to Saloon
              </h3>
              <button
                type="button"
                onClick={() => setInviteOpen(false)}
                className="flex h-8 w-8 items-center justify-center rounded-xl border border-[#4a3520] bg-[#1a120d]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-1 font-mono text-xs text-[#d8c4a4]">
              Room Code: <strong className="text-[#f5c76e]">{roomCode}</strong>
            </p>

            {onInviteFriend && friends.length > 0 ? (
              <div className="mt-4 max-h-56 space-y-2 overflow-y-auto">
                {friends.map((fr) => {
                  const sent = invitedUids.includes(fr.uid);
                  return (
                    <div
                      key={fr.uid}
                      className="flex items-center justify-between gap-2 rounded-2xl border border-[#4a3520] bg-[#1a120d] px-3 py-2"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <DecoratedAvatar
                          src={fr.avatar}
                          alt={fr.displayName}
                          decorationId={fr.avatarDecoration}
                          sizeClass="h-8 w-8"
                        />
                        <span className="truncate text-xs font-black">{fr.displayName}</span>
                      </div>
                      <button
                        type="button"
                        disabled={sent}
                        onClick={() => {
                          onInviteFriend(fr.uid, game, roomCode);
                          setInvitedUids((prev) => [...prev, fr.uid]);
                        }}
                        className={`inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-black ${
                          sent ? 'bg-[#48E58B] text-[#11131C]' : 'bg-[#38BDF8] text-[#11131C]'
                        }`}
                      >
                        {sent ? (
                          <>
                            <Check className="h-3.5 w-3.5" /> Sent
                          </>
                        ) : (
                          <>
                            <Send className="h-3.5 w-3.5" /> Invite
                          </>
                        )}
                      </button>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="mt-4 rounded-xl border border-[#4a3520] bg-[#1a120d] p-4 text-center text-xs text-[#d8c4a4]">
                Copy the room code below and send it to any friend on Voskchat!
              </p>
            )}

            <button
              type="button"
              onClick={handleCopyInvite}
              className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl border-2 border-[#1c140e] bg-[#f5c76e] px-4 py-2.5 font-display text-xs font-black text-[#1c140e] hover:bg-[#ffe094]"
            >
              {copiedInvite ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
              <span>{copiedInvite ? 'Room Code Copied!' : 'Copy Invite Message'}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
