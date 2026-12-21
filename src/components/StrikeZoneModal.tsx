import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Play,
  RotateCcw,
  Send,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import { MemberPresence } from '../types/voice';
import { ArcadeGameItem } from '../lib/gamesCatalog';
import {
  StrikeZoneCharacterId,
  StrikeZoneLobbyMember,
  StrikeZoneMatchSummary,
  generateRoomCode,
  getCharacterDef,
  normalizeRoomCode,
} from '../lib/strikeZoneConfig';
import { StrikeZoneNetClient } from '../lib/strikeZoneNet';
import { strikeZoneAudio } from '../lib/strikeZoneAudio';
import { DecoratedAvatar } from './AvatarDecorationFrame';
import { StrikeZoneLobby } from './StrikeZoneLobby';
import { StrikeZoneArena } from './StrikeZoneArena';

interface StrikeZoneModalProps {
  game: ArcadeGameItem;
  selfPresence: MemberPresence;
  friends: MemberPresence[];
  initialRoomCode?: string;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onInviteFriend?: (
    peerUid: string,
    game: ArcadeGameItem,
    roomCode?: string
  ) => void;
  onMatchFinished: (outcome: {
    won: boolean;
    draw?: boolean;
    score: number;
    xpEarned: number;
    ratingDelta: number;
  }) => void;
  onClose: () => void;
}

type StagePhase = 'LOBBY' | 'PLAYING' | 'MATCH_END';

export const StrikeZoneModal: React.FC<StrikeZoneModalProps> = ({
  game,
  selfPresence,
  friends,
  initialRoomCode,
  soundEnabled,
  onToggleSound,
  onInviteFriend,
  onMatchFinished,
  onClose,
}) => {
  const [phase, setPhase] = useState<StagePhase>('LOBBY');
  const [roomCode, setRoomCode] = useState<string>(
    () => normalizeRoomCode(initialRoomCode || '') || generateRoomCode()
  );
  const [connectionStatus, setConnectionStatus] = useState<
    'connecting' | 'connected' | 'offline'
  >('connecting');
  const [selectedCharacter, setSelectedCharacter] =
    useState<StrikeZoneCharacterId>('vanguard');
  const [selfReady, setSelfReady] = useState(false);
  const [botsEnabled, setBotsEnabled] = useState(true);
  const [lobbyMembers, setLobbyMembers] = useState<StrikeZoneLobbyMember[]>([]);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [invitedUids, setInvitedUids] = useState<string[]>([]);
  const [copiedInvite, setCopiedInvite] = useState(false);
  const [matchSummary, setMatchSummary] =
    useState<StrikeZoneMatchSummary | null>(null);

  const joinedAtRef = useRef<number>(Date.now());
  const netClientRef = useRef<StrikeZoneNetClient | null>(null);
  const [activeNetClient, setActiveNetClient] =
    useState<StrikeZoneNetClient | null>(null);

  const selfMeta = useMemo<StrikeZoneLobbyMember>(
    () => ({
      uid: selfPresence.uid,
      displayName: selfPresence.displayName || selfPresence.username || 'Player',
      username: selfPresence.username || 'player',
      avatar: selfPresence.avatar || '',
      avatarDecoration: selfPresence.avatarDecoration,
      characterId: selectedCharacter,
      ready: selfReady,
      joinedAt: joinedAtRef.current,
    }),
    [
      selfPresence.uid,
      selfPresence.displayName,
      selfPresence.username,
      selfPresence.avatar,
      selfPresence.avatarDecoration,
      selectedCharacter,
      selfReady,
    ]
  );

  useEffect(() => {
    strikeZoneAudio.setEnabled(soundEnabled);
  }, [soundEnabled]);

  // Connect real WebSocket multiplayer room client whenever roomCode changes
  useEffect(() => {
    const client = new StrikeZoneNetClient(roomCode, selfMeta, {
      onStatusChange: (status) => setConnectionStatus(status),
      onPresenceChange: (members) => {
        setLobbyMembers(members);
      },
      onBotsToggle: (next) => {
        setBotsEnabled(next);
      },
      onMatchStart: (payload) => {
        setBotsEnabled(payload.botsEnabled);
        setMatchSummary(null);
        setPhase('PLAYING');
      },
      onPlayerState: (pkt) => {
        window.dispatchEvent(
          new CustomEvent('strikezone-net-event', {
            detail: { type: 'player:state', payload: pkt },
          })
        );
      },
      onWeaponFire: (pkt) => {
        window.dispatchEvent(
          new CustomEvent('strikezone-net-event', {
            detail: { type: 'weapon:fire', payload: pkt },
          })
        );
      },
      onPlayerHit: (pkt) => {
        window.dispatchEvent(
          new CustomEvent('strikezone-net-event', {
            detail: { type: 'player:hit', payload: pkt },
          })
        );
      },
      onKillFeed: (entry) => {
        window.dispatchEvent(
          new CustomEvent('strikezone-net-event', {
            detail: { type: 'match:kill', payload: entry },
          })
        );
      },
      onPickupTake: (pickupId, _takenAt, nextAt) => {
        window.dispatchEvent(
          new CustomEvent('strikezone-net-event', {
            detail: { type: 'pickup:take', payload: { pickupId, nextAt } },
          })
        );
      },
      onMatchEnd: (summary) => {
        setMatchSummary(summary);
        setPhase('MATCH_END');
      },
    });

    netClientRef.current = client;
    setActiveNetClient(client);
    setLobbyMembers([selfMeta]);
    client.connect();

    return () => {
      client.disconnect();
      if (netClientRef.current === client) {
        netClientRef.current = null;
        setActiveNetClient(null);
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roomCode, selfPresence.uid]);

  // Push updated character / ready state to presence immediately
  useEffect(() => {
    netClientRef.current?.trackSelf(selfMeta);
  }, [selfMeta]);

  const isHost = useMemo(() => {
    if (lobbyMembers.length === 0) return true;
    return lobbyMembers[0]?.uid === selfPresence.uid;
  }, [lobbyMembers, selfPresence.uid]);

  const handleToggleBots = useCallback(() => {
    setBotsEnabled((prev) => {
      const next = !prev;
      netClientRef.current?.sendBroadcast('lobby:bots', { botsEnabled: next });
      return next;
    });
  }, []);

  const handleStartMatch = useCallback(() => {
    setMatchSummary(null);
    setPhase('PLAYING');
    netClientRef.current?.sendBroadcast('match:start', {
      botsEnabled,
      startedAt: Date.now(),
      hostUid: selfPresence.uid,
    });
  }, [botsEnabled, selfPresence.uid]);

  const handleMatchEnd = useCallback(
    (summary: StrikeZoneMatchSummary) => {
      setMatchSummary(summary);
      setPhase('MATCH_END');
      const selfStanding = summary.standings.find(
        (s) => s.uid === selfPresence.uid
      );
      const won = summary.winnerUid === selfPresence.uid;
      const score = (selfStanding?.kills || 0) * 100 + Math.round((selfStanding?.damageDealt || 0) * 0.5);
      onMatchFinished({
        won,
        score,
        xpEarned: won ? 180 : 95,
        ratingDelta: won ? 26 : -6,
      });
    },
    [onMatchFinished, selfPresence.uid]
  );

  const handleCopyInvite = () => {
    const text = `Join my Strike Zone squad in Voskchat! Room Code: ${roomCode}`;
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      void navigator.clipboard.writeText(text).catch(() => {});
    }
    setCopiedInvite(true);
    window.setTimeout(() => setCopiedInvite(false), 2000);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col bg-[#090C15] text-white"
      role="dialog"
      aria-modal="true"
      aria-label="Strike Zone Multiplayer Shooter"
    >
      {phase === 'LOBBY' && (
        <StrikeZoneLobby
          roomCode={roomCode}
          connectionStatus={connectionStatus}
          members={lobbyMembers.length > 0 ? lobbyMembers : [selfMeta]}
          selfUid={selfPresence.uid}
          selectedCharacter={selectedCharacter}
          selfReady={selfReady}
          botsEnabled={botsEnabled}
          soundEnabled={soundEnabled}
          isHost={isHost}
          onSelectCharacter={setSelectedCharacter}
          onToggleReady={() => setSelfReady((v) => !v)}
          onToggleBots={handleToggleBots}
          onToggleSound={onToggleSound}
          onStartMatch={handleStartMatch}
          onJoinRoomCode={(code) => {
            setSelfReady(false);
            setRoomCode(code);
          }}
          onOpenInviteModal={() => {
            setInvitedUids([]);
            setCopiedInvite(false);
            setInviteOpen(true);
          }}
          onExit={onClose}
        />
      )}

      {phase === 'PLAYING' && (
        <StrikeZoneArena
          roomCode={roomCode}
          selfMember={selfMeta}
          lobbyMembers={lobbyMembers.length > 0 ? lobbyMembers : [selfMeta]}
          netClient={activeNetClient}
          botsEnabled={botsEnabled}
          soundEnabled={soundEnabled}
          isHost={isHost}
          onToggleSound={onToggleSound}
          onExitToLobby={() => setPhase('LOBBY')}
          onMatchEnd={handleMatchEnd}
        />
      )}

      {phase === 'MATCH_END' && matchSummary && (
        <div className="relative flex h-full w-full items-center justify-center overflow-y-auto bg-[radial-gradient(circle_at_50%_20%,#1E293B,#090C15_70%)] p-4">
          <div className="ink-card w-full max-w-2xl rounded-3xl bg-[#111524] p-6 text-white shadow-[6px_6px_0px_#06070C]">
            <div className="text-center">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border-2 border-[#11131C] bg-[#FDE047] text-[#11131C] shadow-[3px_3px_0px_#06070C]">
                <Trophy className="h-8 w-8" />
              </div>
              <h2 className="mt-3 font-display text-2xl font-black text-white sm:text-3xl">
                {matchSummary.winnerUid === selfPresence.uid
                  ? 'Victory!'
                  : `${matchSummary.winnerName} Wins!`}
              </h2>
              <p className="mt-1 font-mono text-xs font-bold text-[#9CA6C9]">
                Room {matchSummary.roomCode} · {matchSummary.durationSec}s match
              </p>
            </div>

            <div className="mt-5 space-y-2.5">
              {matchSummary.standings.map((player, idx) => {
                const def = getCharacterDef(player.characterId);
                const isWinner = idx === 0;
                const isSelf = player.uid === selfPresence.uid;
                return (
                  <div
                    key={player.uid}
                    className={`flex items-center justify-between gap-3 rounded-2xl border-2 px-4 py-3 ${
                      isWinner
                        ? 'border-[#FDE047] bg-[#1C233B]'
                        : isSelf
                        ? 'border-[#38BDF8] bg-[#182038]'
                        : 'border-white/10 bg-[#141A2E]'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="w-6 font-mono text-base font-black text-[#FDE047]">
                        #{idx + 1}
                      </span>
                      <div
                        className="h-9 w-9 shrink-0 overflow-hidden rounded-full border-2 bg-[#1E243B]"
                        style={{ borderColor: def.primaryColor }}
                      >
                        {player.avatar ? (
                          <img
                            src={player.avatar}
                            alt={player.displayName}
                            referrerPolicy="no-referrer"
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center font-display text-xs font-black text-white">
                            {(player.displayName || 'P').slice(0, 2).toUpperCase()}
                          </div>
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="truncate font-display text-sm font-black text-white">
                            {player.displayName}
                          </span>
                          {isSelf && (
                            <span className="font-mono text-[9px] font-black text-[#FDE047]">
                              YOU
                            </span>
                          )}
                        </div>
                        <span
                          className="text-[10px] font-extrabold uppercase"
                          style={{ color: def.accentColor }}
                        >
                          {def.name} · {def.weaponName}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-4 font-mono text-xs font-black tabular-nums">
                      <span className="text-[#48E58B]">{player.kills} K</span>
                      <span className="text-[#FB7185]">{player.deaths} D</span>
                      <span className="hidden text-[#CBD3F2] sm:inline">
                        {Math.round(player.damageDealt)} DMG
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={handleStartMatch}
                className="ink-btn inline-flex items-center gap-2 rounded-xl bg-[#FDE047] px-6 py-2.5 font-display text-sm font-black text-[#11131C] hover:bg-[#FEF08A]"
              >
                <Play className="h-4 w-4 fill-[#11131C]" />
                <span>Play Again</span>
              </button>
              <button
                type="button"
                onClick={() => setPhase('LOBBY')}
                className="ink-btn inline-flex items-center gap-2 rounded-xl bg-[#38BDF8] px-5 py-2.5 font-display text-sm font-black text-[#11131C] hover:bg-[#7DD3FC]"
              >
                <RotateCcw className="h-4 w-4" />
                <span>Squad Lobby</span>
              </button>
              <button
                type="button"
                onClick={onClose}
                className="ink-btn inline-flex items-center gap-2 rounded-xl bg-[#1E243B] px-5 py-2.5 font-display text-sm font-black text-white hover:bg-[#2A3352]"
              >
                <span>Exit</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Invite Voskchat Friends Modal */}
      {inviteOpen && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs"
          onClick={() => setInviteOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Invite Voskchat Friends"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="ink-card w-full max-w-md rounded-3xl bg-[#151A2C] p-5 text-white shadow-[5px_5px_0px_#06070C]"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Users className="h-5 w-5 text-[#38BDF8]" />
                <h3 className="font-display text-lg font-black">
                  Invite Voskchat Friends
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setInviteOpen(false)}
                aria-label="Close invite modal"
                className="ink-btn flex h-8 w-8 items-center justify-center rounded-xl bg-[#232A45] text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-3 flex items-center justify-between rounded-xl border border-white/15 bg-[#0C101E] px-3 py-2">
              <span className="text-xs font-bold text-[#9CA6C9]">
                Squad Room Code
              </span>
              <span className="font-mono text-sm font-black text-[#FDE047]">
                {roomCode}
              </span>
            </div>

            {onInviteFriend && friends.length > 0 ? (
              <div className="mt-4 max-h-60 space-y-2 overflow-y-auto pr-1">
                {friends.map((fr) => {
                  const sent = invitedUids.includes(fr.uid);
                  return (
                    <div
                      key={fr.uid}
                      className="flex items-center justify-between gap-2.5 rounded-2xl border border-white/10 bg-[#1C2238] px-3 py-2"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <DecoratedAvatar
                          src={fr.avatar}
                          alt={fr.displayName}
                          decorationId={fr.avatarDecoration}
                          sizeClass="h-9 w-9"
                        />
                        <div className="min-w-0">
                          <p className="truncate font-display text-xs font-black text-white">
                            {fr.displayName}
                          </p>
                          <p className="truncate text-[10px] font-semibold text-[#9CA6C9]">
                            @{fr.username}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={sent}
                        onClick={() => {
                          onInviteFriend(fr.uid, game, roomCode);
                          setInvitedUids((prev) => [...prev, fr.uid]);
                        }}
                        className={`ink-btn inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-black ${
                          sent
                            ? 'bg-[#48E58B] text-[#11131C]'
                            : 'bg-[#38BDF8] text-[#11131C] hover:bg-[#7DD3FC]'
                        }`}
                      >
                        {sent ? (
                          <>
                            <Check className="h-3.5 w-3.5 stroke-[3]" /> Sent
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
              <div className="mt-4 rounded-2xl border border-white/10 bg-[#1C2238] p-4 text-center text-xs font-semibold text-[#9CA6C9]">
                Share your Room Code below so friends can jump right into your squad lobby!
              </div>
            )}

            <button
              type="button"
              onClick={handleCopyInvite}
              className="ink-btn mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-[#FDE047] px-4 py-2.5 font-display text-xs font-black text-[#11131C] hover:bg-[#FEF08A]"
            >
              {copiedInvite ? (
                <>
                  <Check className="h-4 w-4 stroke-[3]" />
                  <span>Room Invite Copied!</span>
                </>
              ) : (
                <>
                  <Copy className="h-4 w-4" />
                  <span>Copy Squad Room Invite</span>
                </>
              )}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
