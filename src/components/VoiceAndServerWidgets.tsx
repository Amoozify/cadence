import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Bell,
  Calendar,
  Check,
  Clock,
  Headphones,
  Mic,
  MicOff,
  PhoneOff,
  Plus,
  Send,
  ShieldAlert,
  Sliders,
  Smile,
  Sparkles,
  Trash2,
  UserPlus,
  Users,
  Video,
  VideoOff,
  Volume2,
  X,
  Zap,
} from 'lucide-react';
import { DiscordServer, MemberPresence } from '../types/voice';
import {
  AutoModRuleConfig,
  CommunityEventItem,
  GroupCallRoom,
  WelcomeBotConfig,
  createCommunityEvent,
  deleteCommunityEvent,
  getAudioProcessingPrefs,
  getAutoModConfig,
  getAutoModLogs,
  getEventsForServer,
  getWelcomeBotConfig,
  saveAutoModConfig,
  saveWelcomeBotConfig,
  setPeerVolume,
  subscribeCommunityStore,
  toggleEventRsvp,
  updateAudioProcessingPrefs,
  updateGroupCallMembers,
} from '../lib/communityFeaturesStore';
import { WelcomeCardBanner } from './ChatRichWidgets';
import { WelcomeCardPayload } from '../utils/chatPayloads';
import { EmojiGifPicker } from './EmojiGifPicker';
import { TwemojiIcon, TwemojiText } from './Twemoji';

// ============================================================================
// 1. GROUP DM VOICE & VIDEO CALL MODAL
// ============================================================================

export const GroupDmCallModal: React.FC<{
  room: GroupCallRoom;
  selfMember: MemberPresence;
  members: MemberPresence[];
  friendPeerUids: string[];
  isMuted: boolean;
  isDeafened: boolean;
  onToggleMute: () => void;
  onToggleDeafen: () => void;
  onEndCall: () => void;
}> = ({
  room,
  selfMember,
  members,
  friendPeerUids,
  isMuted,
  isDeafened,
  onToggleMute,
  onToggleDeafen,
  onEndCall,
}) => {
  const [cameraOn, setCameraOn] = useState(room.mode === 'video');
  const [showInvite, setShowInvite] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const camStreamRef = useRef<MediaStream | null>(null);
  const [camError, setCamError] = useState<string | null>(null);

  useEffect(() => {
    const id = window.setInterval(() => setElapsedSec((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    let active = true;
    if (!cameraOn) {
      camStreamRef.current?.getTracks().forEach((t) => t.stop());
      camStreamRef.current = null;
      if (localVideoRef.current) localVideoRef.current.srcObject = null;
      return;
    }
    if (navigator.mediaDevices?.getUserMedia) {
      navigator.mediaDevices
        .getUserMedia({ video: true, audio: false })
        .then((stream) => {
          if (!active) {
            stream.getTracks().forEach((t) => t.stop());
            return;
          }
          camStreamRef.current = stream;
          setCamError(null);
          if (localVideoRef.current) {
            localVideoRef.current.srcObject = stream;
          }
        })
        .catch(() => setCamError('Camera unavailable — audio only.'));
    }
    return () => {
      active = false;
      camStreamRef.current?.getTracks().forEach((t) => t.stop());
      camStreamRef.current = null;
    };
  }, [cameraOn]);

  const participants = useMemo(() => {
    const map = new Map(members.map((m) => [m.uid, m]));
    map.set(selfMember.uid, selfMember);
    return room.participantUids
      .map((uid) => map.get(uid))
      .filter((m): m is MemberPresence => Boolean(m));
  }, [members, room.participantUids, selfMember]);

  const invitableFriends = useMemo(
    () =>
      members.filter(
        (m) =>
          friendPeerUids.includes(m.uid) &&
          !room.participantUids.includes(m.uid) &&
          !m.isBot
      ),
    [members, friendPeerUids, room.participantUids]
  );

  const mins = Math.floor(elapsedSec / 60);
  const secs = elapsedSec % 60;

  return (
    <div className="fixed inset-0 z-[130] flex flex-col bg-[#0C0E18]/95 text-white backdrop-blur-sm">
      <div className="flex items-center justify-between border-b border-white/10 px-5 py-3.5">
        <div className="flex items-center gap-3">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl border-2 border-[#48E58B] bg-[#48E58B]/15 text-[#48E58B]">
            <Users className="h-4 w-4" />
          </span>
          <div>
            <h3 className="font-display text-base font-extrabold">{room.name}</h3>
            <p className="font-mono text-xs text-[#9AA5CE]">
              {participants.length} participants · {String(mins).padStart(2, '0')}:
              {String(secs).padStart(2, '0')}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setShowInvite((v) => !v)}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-bold hover:bg-white/20"
        >
          <UserPlus className="h-3.5 w-3.5" />
          Invite Friends
        </button>
      </div>

      {camError && (
        <div className="bg-[#F59E0B]/20 px-4 py-1.5 text-center text-xs font-bold text-[#FDE047]">
          {camError}
        </div>
      )}

      <div className="relative flex flex-1 overflow-hidden p-5">
        <div
          className={`grid flex-1 gap-4 ${
            participants.length <= 1
              ? 'grid-cols-1 max-w-2xl mx-auto'
              : participants.length <= 4
              ? 'grid-cols-1 sm:grid-cols-2'
              : 'grid-cols-2 lg:grid-cols-3'
          }`}
        >
          {participants.map((p) => {
            const isSelf = p.uid === selfMember.uid;
            return (
              <div
                key={p.uid}
                className={`relative flex min-h-[180px] flex-col items-center justify-center overflow-hidden rounded-2xl border-2 bg-[#161A2B] ${
                  isSelf && !isMuted
                    ? 'border-[#48E58B]'
                    : 'border-white/10'
                }`}
              >
                {isSelf && cameraOn && !camError ? (
                  <video
                    ref={localVideoRef}
                    autoPlay
                    muted
                    playsInline
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex flex-col items-center gap-3">
                    <img
                      src={p.avatar}
                      alt={p.displayName}
                      className="h-20 w-20 rounded-full border-4 border-white/15 object-cover shadow-lg"
                    />
                    <span className="font-display text-sm font-extrabold">{p.displayName}</span>
                    {!isSelf && (
                      <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-[10px] font-bold text-[#9AA5CE]">
                        {p.status === 'online' ? 'Connected' : 'Invited / Ringing'}
                      </span>
                    )}
                  </div>
                )}
                <div className="absolute bottom-3 left-3 flex items-center gap-1.5 rounded-full bg-black/60 px-2.5 py-1 text-[11px] font-bold">
                  {isSelf && isMuted ? (
                    <MicOff className="h-3 w-3 text-[#F43F5E]" />
                  ) : (
                    <Mic className="h-3 w-3 text-[#48E58B]" />
                  )}
                  {isSelf ? 'You' : p.displayName}
                </div>
                {!isSelf && (
                  <button
                    type="button"
                    onClick={() =>
                      updateGroupCallMembers(
                        room.id,
                        room.participantUids.filter((id) => id !== p.uid)
                      )
                    }
                    title="Remove from room"
                    className="absolute right-3 top-3 cursor-pointer rounded-full bg-black/50 p-1.5 text-white/70 hover:bg-[#F43F5E] hover:text-white"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            );
          })}
        </div>

        {showInvite && (
          <div className="ml-4 w-64 shrink-0 overflow-y-auto rounded-2xl border border-white/15 bg-[#161A2B] p-3">
            <h4 className="mb-2 text-xs font-extrabold uppercase tracking-wider text-[#9AA5CE]">
              Add Friends
            </h4>
            <div className="space-y-1.5">
              {invitableFriends.map((f) => (
                <button
                  key={f.uid}
                  type="button"
                  onClick={() =>
                    updateGroupCallMembers(room.id, [...room.participantUids, f.uid])
                  }
                  className="flex w-full cursor-pointer items-center justify-between rounded-xl bg-white/5 px-2.5 py-2 text-left text-xs font-bold hover:bg-[#4B55F6]/30"
                >
                  <span className="truncate">{f.displayName}</span>
                  <Plus className="h-3.5 w-3.5 text-[#48E58B]" />
                </button>
              ))}
              {invitableFriends.length === 0 && (
                <p className="py-4 text-center text-[11px] text-[#9AA5CE]">
                  All friends are already in this call.
                </p>
              )}
            </div>
          </div>
        )}
      </div>

      <div className="flex items-center justify-center gap-3 border-t border-white/10 py-4">
        <button
          type="button"
          onClick={onToggleMute}
          className={`flex h-12 w-12 cursor-pointer items-center justify-center rounded-full transition ${
            isMuted ? 'bg-[#F43F5E] text-white' : 'bg-white/10 hover:bg-white/20'
          }`}
        >
          {isMuted ? <MicOff className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
        </button>
        <button
          type="button"
          onClick={() => setCameraOn((v) => !v)}
          className={`flex h-12 w-12 cursor-pointer items-center justify-center rounded-full transition ${
            cameraOn ? 'bg-[#4B55F6] text-white' : 'bg-white/10 hover:bg-white/20'
          }`}
        >
          {cameraOn ? <Video className="h-5 w-5" /> : <VideoOff className="h-5 w-5" />}
        </button>
        <button
          type="button"
          onClick={onToggleDeafen}
          className={`flex h-12 w-12 cursor-pointer items-center justify-center rounded-full transition ${
            isDeafened ? 'bg-[#F59E0B] text-[#11131C]' : 'bg-white/10 hover:bg-white/20'
          }`}
        >
          <Headphones className="h-5 w-5" />
        </button>
        <button
          type="button"
          onClick={onEndCall}
          className="inline-flex h-12 cursor-pointer items-center gap-2 rounded-full bg-[#F43F5E] px-5 text-sm font-extrabold text-white hover:bg-[#E11D48]"
        >
          <PhoneOff className="h-4 w-4" />
          Leave Call
        </button>
      </div>
    </div>
  );
};

// ============================================================================
// 2. AUDIO PROCESSING, MIC LOOPBACK TEST & PER-USER VOLUME CONTROLS
// ============================================================================

export const AudioProcessingModal: React.FC<{
  connectedMembers: MemberPresence[];
  selfUid: string;
  onClose: () => void;
}> = ({ connectedMembers, selfUid, onClose }) => {
  const [, setTick] = useState(0);
  const [testingMic, setTestingMic] = useState(false);
  const [micLevel, setMicLevel] = useState(0);
  const [monitorLoopback, setMonitorLoopback] = useState(false);
  const streamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const rafRef = useRef<number | null>(null);
  const gainRef = useRef<GainNode | null>(null);

  useEffect(() => subscribeCommunityStore(() => setTick((n) => n + 1)), []);
  const prefs = getAudioProcessingPrefs();

  const stopMicTest = () => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    if (audioCtxRef.current) {
      void audioCtxRef.current.close().catch(() => undefined);
      audioCtxRef.current = null;
    }
    gainRef.current = null;
    setTestingMic(false);
    setMicLevel(0);
  };

  useEffect(() => {
    return () => stopMicTest();
  }, []);

  useEffect(() => {
    if (gainRef.current) {
      gainRef.current.gain.value = monitorLoopback ? 0.65 : 0;
    }
  }, [monitorLoopback]);

  const startMicTest = async () => {
    if (testingMic) {
      stopMicTest();
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          noiseSuppression: prefs.noiseSuppression,
          echoCancellation: prefs.echoCancellation,
          autoGainControl: prefs.autoGainControl,
        },
      });
      streamRef.current = stream;
      const AudioCtx =
        window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AudioCtx();
      audioCtxRef.current = ctx;
      const src = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      const gain = ctx.createGain();
      gain.gain.value = monitorLoopback ? 0.65 : 0;
      gainRef.current = gain;

      src.connect(analyser);
      src.connect(gain);
      gain.connect(ctx.destination);

      const data = new Uint8Array(analyser.frequencyBinCount);
      setTestingMic(true);
      const loop = () => {
        analyser.getByteFrequencyData(data);
        let sum = 0;
        for (let i = 0; i < data.length; i += 1) sum += data[i];
        const avg = Math.min(100, Math.round((sum / (data.length * 140)) * 100));
        setMicLevel(avg);
        rafRef.current = requestAnimationFrame(loop);
      };
      rafRef.current = requestAnimationFrame(loop);
    } catch {
      stopMicTest();
    }
  };

  const peers = connectedMembers.filter((m) => m.uid !== selfUid && !m.isBot);

  return (
    <div className="fixed inset-0 z-[125] flex items-center justify-center bg-[#0B0D14]/65 p-4 backdrop-blur-xs">
      <div className="ink-card flex max-h-[88vh] w-full max-w-md flex-col rounded-2xl bg-white p-5 dark:bg-[#171B2B]">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="flex items-center gap-2 font-display text-lg font-extrabold text-[#11131C] dark:text-white">
            <Sliders className="h-5 w-5 text-[#4B55F6]" />
            Voice Audio Processing
          </h3>
          <button
            type="button"
            onClick={() => {
              stopMicTest();
              onClose();
            }}
            className="cursor-pointer rounded-lg p-1 text-[#64748B] hover:bg-black/5 dark:hover:bg-white/10"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-3 overflow-y-auto pr-1">
          {[
            {
              key: 'noiseSuppression' as const,
              title: 'Noise Suppression (RNNoise / WebRTC)',
              desc: 'Filters keyboard clicks, fans, and background hum.',
              val: prefs.noiseSuppression,
            },
            {
              key: 'echoCancellation' as const,
              title: 'Acoustic Echo Cancellation',
              desc: 'Prevents speaker bleed and room feedback loops.',
              val: prefs.echoCancellation,
            },
            {
              key: 'autoGainControl' as const,
              title: 'Auto Gain Control',
              desc: 'Balances soft whispers and loud shouts automatically.',
              val: prefs.autoGainControl,
            },
          ].map((item) => (
            <label
              key={item.key}
              className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border-2 border-[#11131C]/10 bg-[#F8F9FF] p-3 dark:border-white/10 dark:bg-[#111524]"
            >
              <div>
                <p className="text-xs font-extrabold text-[#11131C] dark:text-white">{item.title}</p>
                <p className="text-[11px] text-[#64748B]">{item.desc}</p>
              </div>
              <input
                type="checkbox"
                checked={item.val}
                onChange={(e) => updateAudioProcessingPrefs({ [item.key]: e.target.checked })}
                className="h-4 w-4 accent-[#4B55F6]"
              />
            </label>
          ))}

          <div className="rounded-xl border-2 border-[#11131C]/10 bg-[#F8F9FF] p-3 dark:border-white/10 dark:bg-[#111524]">
            <div className="mb-1.5 flex items-center justify-between text-xs font-extrabold text-[#11131C] dark:text-white">
              <span>Studio Noise Gate Threshold</span>
              <span className="font-mono text-[#4B55F6]">{prefs.noiseGateThreshold}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={80}
              value={prefs.noiseGateThreshold}
              onChange={(e) =>
                updateAudioProcessingPrefs({ noiseGateThreshold: Number(e.target.value) })
              }
              className="studio-slider w-full"
            />
          </div>

          {/* Mic Test Loopback */}
          <div className="rounded-xl border-2 border-[#11131C]/15 bg-[#EEF0FF] p-3 dark:border-[#323958] dark:bg-[#1D2340]">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-xs font-extrabold text-[#11131C] dark:text-white">
                Mic Test & Loopback
              </span>
              <button
                type="button"
                onClick={() => void startMicTest()}
                className={`ink-btn cursor-pointer rounded-lg px-3 py-1 text-[11px] font-extrabold ${
                  testingMic ? 'bg-[#F43F5E] text-white' : 'bg-[#48E58B] text-[#11131C]'
                }`}
              >
                {testingMic ? 'Stop Test' : 'Test Mic'}
              </button>
            </div>
            <div className="relative h-3 w-full overflow-hidden rounded-full border border-[#11131C]/20 bg-white dark:bg-[#111524]">
              <div
                className="h-full bg-gradient-to-r from-[#48E58B] via-[#FDE047] to-[#F43F5E] transition-all duration-75"
                style={{ width: `${micLevel}%` }}
              />
              <div
                className="absolute inset-y-0 w-0.5 bg-[#11131C] dark:bg-white"
                style={{ left: `${prefs.noiseGateThreshold}%` }}
                title="Noise gate"
              />
            </div>
            <label className="mt-2 flex cursor-pointer items-center gap-2 text-[11px] font-bold text-[#475569] dark:text-[#CBD5E1]">
              <input
                type="checkbox"
                checked={monitorLoopback}
                onChange={(e) => setMonitorLoopback(e.target.checked)}
                className="h-3.5 w-3.5 accent-[#4B55F6]"
              />
              Hear my own voice (headphones recommended)
            </label>
          </div>

          {/* Per-user volume sliders */}
          <div>
            <h4 className="mb-2 text-[11px] font-extrabold uppercase tracking-wider text-[#64748B]">
              Per-User Volume ({peers.length})
            </h4>
            {peers.length === 0 ? (
              <p className="text-xs text-[#64748B]">
                No other members in this voice channel right now.
              </p>
            ) : (
              <div className="space-y-2">
                {peers.map((peer) => {
                  const vol = prefs.peerVolumes[peer.uid] ?? 100;
                  return (
                    <div
                      key={peer.uid}
                      className="rounded-xl border border-[#11131C]/10 bg-[#F8F9FF] px-3 py-2 dark:border-white/10 dark:bg-[#111524]"
                    >
                      <div className="mb-1 flex items-center justify-between text-xs font-bold text-[#11131C] dark:text-white">
                        <span className="flex items-center gap-2">
                          <Volume2 className="h-3.5 w-3.5 text-[#4B55F6]" />
                          {peer.displayName}
                        </span>
                        <span className="font-mono text-[11px] text-[#4B55F6]">{vol}%</span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={200}
                        value={vol}
                        onChange={(e) => setPeerVolume(peer.uid, Number(e.target.value))}
                        className="studio-slider w-full"
                      />
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// 3. VOICE CHANNEL STATUS EDITOR
// ============================================================================

const STATUS_EMOJIS = ['🎧', '🎮', '🎬', '☕', '💻', '🔥', '💤', '🎤', '📚', '🎉'];

export const VoiceStatusEditorModal: React.FC<{
  channelName: string;
  initialEmoji?: string;
  initialText?: string;
  onSave: (emoji: string, text: string) => void;
  onClear: () => void;
  onClose: () => void;
}> = ({
  channelName,
  initialEmoji = '🎧',
  initialText = '',
  onSave,
  onClear,
  onClose,
}) => {
  const [emoji, setEmoji] = useState(initialEmoji);
  const [text, setText] = useState(initialText);
  const [pickerTarget, setPickerTarget] = useState<{
    mode: 'icon' | 'text';
    tab: 'emoji' | 'super';
  } | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const selectionRef = useRef<{ start: number; end: number }>({
    start: initialText.length,
    end: initialText.length,
  });

  const isCustomSelected = Boolean(emoji) && !STATUS_EMOJIS.includes(emoji);

  const captureSelection = () => {
    const el = inputRef.current;
    if (!el) return;
    selectionRef.current = {
      start: el.selectionStart ?? text.length,
      end: el.selectionEnd ?? text.length,
    };
  };

  const insertTokenIntoText = (token: string) => {
    setText((prev) => {
      const start = Math.min(selectionRef.current.start, prev.length);
      const end = Math.min(selectionRef.current.end, prev.length);
      const next = `${prev.slice(0, start)}${token}${prev.slice(end)}`;
      const nextPos = start + token.length;
      selectionRef.current = { start: nextPos, end: nextPos };
      return next.slice(0, 400);
    });
  };

  const modalContent = (
    <div
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-[125] flex items-center justify-center bg-[#0B0D14]/65 p-4 backdrop-blur-xs"
    >
      <div className="ink-card max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl bg-white p-5 dark:bg-[#171B2B]">
        <div className="mb-3 flex items-center justify-between gap-2">
          <h3 className="min-w-0 truncate font-display text-base font-extrabold text-[#11131C] dark:text-white">
            Set Status · #{channelName}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="shrink-0 cursor-pointer rounded-lg p-1 text-[#64748B] hover:bg-black/5 dark:hover:bg-white/10"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Quick Preset Emojis + Full Emoji & Super Emoji Triggers */}
        <div className="mb-3 flex flex-wrap items-center gap-1.5">
          {isCustomSelected && (
            <button
              type="button"
              onClick={() => setPickerTarget({ mode: 'icon', tab: 'emoji' })}
              title="Selected status icon (click to change)"
              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border-2 border-[#4B55F6] bg-[#EEF0FF] transition dark:bg-[#242B4F]"
            >
              <TwemojiIcon emoji={emoji} className="h-5 w-5" />
            </button>
          )}
          {STATUS_EMOJIS.map((em) => (
            <button
              key={em}
              type="button"
              onClick={() => setEmoji(em)}
              className={`flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border-2 transition ${
                emoji === em
                  ? 'border-[#4B55F6] bg-[#EEF0FF] dark:bg-[#242B4F]'
                  : 'border-transparent hover:bg-black/5 dark:hover:bg-white/10'
              }`}
            >
              <TwemojiIcon emoji={em} className="h-5 w-5" />
            </button>
          ))}
          <button
            type="button"
            onClick={() => setPickerTarget({ mode: 'icon', tab: 'emoji' })}
            title="All Emojis"
            className="flex h-9 cursor-pointer items-center gap-1 rounded-lg border-2 border-[#11131C]/15 bg-[#F4F6FF] px-2.5 text-xs font-extrabold text-[#11131C] transition hover:border-[#4B55F6] hover:bg-[#EEF0FF] dark:border-[#353D5E] dark:bg-[#1E2336] dark:text-[#E5EAFF] dark:hover:border-[#6B74FF]"
          >
            <Smile className="h-4 w-4 text-[#4B55F6] dark:text-[#8B95FF]" />
            <span>Emoji</span>
          </button>
          <button
            type="button"
            onClick={() => setPickerTarget({ mode: 'icon', tab: 'super' })}
            title="Super Emojis (10K+)"
            className="flex h-9 cursor-pointer items-center gap-1 rounded-lg border-2 border-[#8B5CF6]/45 bg-gradient-to-r from-[#6D28D9]/15 to-[#EC4899]/15 px-2.5 text-xs font-extrabold text-[#6D28D9] transition hover:from-[#6D28D9]/25 hover:to-[#EC4899]/25 dark:border-[#A855F7]/50 dark:text-[#E9D5FF]"
          >
            <Zap className="h-4 w-4" />
            <span>Super</span>
          </button>
        </div>

        {/* Status Text Input with Icon Button + Inline Emoji/Super Emoji Picker */}
        <div className="mb-3 flex items-center gap-2">
          <button
            type="button"
            onClick={() => setPickerTarget({ mode: 'icon', tab: 'emoji' })}
            title="Pick status icon"
            className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-xl border-2 border-[#11131C]/20 bg-[#F8F9FF] transition hover:border-[#4B55F6] dark:border-[#323958] dark:bg-[#111524]"
          >
            {emoji ? (
              <TwemojiIcon emoji={emoji} className="h-6 w-6" />
            ) : (
              <Smile className="h-5 w-5 text-[#64748B]" />
            )}
          </button>

          <div className="relative flex min-w-0 flex-1 items-center rounded-xl border-2 border-[#11131C]/20 bg-[#F8F9FF] pr-1.5 focus-within:border-[#4B55F6] dark:border-[#323958] dark:bg-[#111524]">
            <input
              ref={inputRef}
              dir="auto"
              value={text}
              onChange={(e) => {
                setText(e.target.value);
                captureSelection();
              }}
              onClick={captureSelection}
              onKeyUp={captureSelection}
              onSelect={captureSelection}
              placeholder="What's happening in this room?"
              maxLength={400}
              className="min-w-0 flex-1 bg-transparent px-3 py-2 text-xs font-semibold outline-none dark:text-white"
            />
            <button
              type="button"
              onClick={() => {
                captureSelection();
                setPickerTarget({ mode: 'text', tab: 'emoji' });
              }}
              title="Insert Emoji into status text"
              className="flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-lg text-[#64748B] transition hover:bg-black/5 hover:text-[#4B55F6] dark:hover:bg-white/10 dark:hover:text-[#A5B4FC]"
            >
              <Smile className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                captureSelection();
                setPickerTarget({ mode: 'text', tab: 'super' });
              }}
              title="Insert Super Emoji into status text"
              className="flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-lg text-[#8B5CF6] transition hover:bg-[#8B5CF6]/15 dark:text-[#C4B5FD]"
            >
              <Zap className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Live Rendered Preview */}
        {(emoji || text.trim()) && (
          <div className="mb-4 flex items-center gap-2 rounded-xl border border-[#11131C]/15 bg-[#F4F6FF] px-3 py-2 dark:border-[#323958] dark:bg-[#111524]">
            <span className="shrink-0 font-mono text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
              Preview
            </span>
            <span className="flex min-w-0 flex-1 items-center gap-1.5 text-xs font-bold text-[#11131C] dark:text-white">
              {emoji && <TwemojiIcon emoji={emoji} className="h-4 w-4 shrink-0" />}
              <span className="truncate" dir="auto">
                <TwemojiText
                  text={text.trim()}
                  linkify={false}
                  emojiClassName="inline-block h-4 w-4 align-[-3px] mx-[1px]"
                  customEmojiClassName="inline-block h-[18px] w-[18px] align-[-4px] mx-[1px]"
                />
              </span>
            </span>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => {
              onClear();
              onClose();
            }}
            className="shrink-0 cursor-pointer rounded-xl px-3 py-1.5 text-xs font-bold whitespace-nowrap text-[#F43F5E] hover:bg-[#F43F5E]/10"
          >
            Clear
          </button>
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="shrink-0 cursor-pointer rounded-xl border border-[#11131C]/20 px-3 py-1.5 text-xs font-bold whitespace-nowrap text-[#64748B]"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => {
                onSave(emoji, text.trim());
                onClose();
              }}
              className="ink-btn shrink-0 cursor-pointer rounded-xl bg-[#4B55F6] px-4 py-1.5 text-xs font-extrabold whitespace-nowrap text-white"
            >
              Save Status
            </button>
          </div>
        </div>
      </div>

      {pickerTarget && (
        <div
          className="fixed inset-0 z-[140] flex items-center justify-center bg-black/35 p-3"
          onMouseDown={(e) => e.stopPropagation()}
        >
          <EmojiGifPicker
            reactionMode
            initialTab={pickerTarget.tab}
            onSelectEmoji={(picked) => {
              if (pickerTarget.mode === 'icon') {
                setEmoji(picked);
                setPickerTarget(null);
              } else {
                insertTokenIntoText(picked);
              }
            }}
            onClose={() => {
              const wasText = pickerTarget.mode === 'text';
              setPickerTarget(null);
              if (wasText) {
                window.requestAnimationFrame(() => inputRef.current?.focus());
              }
            }}
          />
        </div>
      )}
    </div>
  );

  return typeof document !== 'undefined'
    ? createPortal(modalContent, document.body)
    : modalContent;
};

// ============================================================================
// 4. SCHEDULED COMMUNITY EVENTS CALENDAR MODAL
// ============================================================================

export const CommunityEventsModal: React.FC<{
  server: DiscordServer;
  selfMember: MemberPresence;
  canManageEvents: boolean;
  onJoinChannel?: (kind: 'voice' | 'text', channelId: string) => void;
  onClose: () => void;
}> = ({ server, selfMember, canManageEvents, onJoinChannel, onClose }) => {
  const [, setTick] = useState(0);
  const [creating, setCreating] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [locationType, setLocationType] = useState<'voice' | 'text' | 'external'>('voice');
  const [channelId, setChannelId] = useState(server.voiceChannels[0]?.id ?? '');
  const [startsAt, setStartsAt] = useState(() => {
    const d = new Date(Date.now() + 2 * 3600 * 1000);
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  });
  const [accentColor, setAccentColor] = useState('#4B55F6');

  useEffect(() => subscribeCommunityStore(() => setTick((n) => n + 1)), []);
  useEffect(() => {
    const id = window.setInterval(() => setTick((n) => n + 1), 30000);
    return () => window.clearInterval(id);
  }, []);

  const events: CommunityEventItem[] = getEventsForServer(server.id);

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const startMs = new Date(startsAt).getTime();
    if (!title.trim() || !Number.isFinite(startMs)) return;
    createCommunityEvent({
      serverId: server.id,
      title: title.trim(),
      description: description.trim(),
      locationType,
      channelId: locationType !== 'external' ? channelId : undefined,
      startsAtMs: startMs,
      endsAtMs: startMs + 90 * 60 * 1000,
      accentColor,
      createdByUid: selfMember.uid,
      createdByName: selfMember.displayName,
    });
    setTitle('');
    setDescription('');
    setCreating(false);
  };

  const formatCountdown = (ms: number) => {
    const diff = ms - Date.now();
    if (diff <= 0) return 'Live now!';
    const mins = Math.floor(diff / 60000);
    if (mins < 60) return `Starts in ${mins}m`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return `Starts in ${hrs}h ${mins % 60}m`;
    return `Starts in ${Math.floor(hrs / 24)}d`;
  };

  return (
    <div className="fixed inset-0 z-[125] flex items-center justify-center bg-[#0B0D14]/65 p-4 backdrop-blur-xs">
      <div className="ink-card flex max-h-[88vh] w-full max-w-2xl flex-col rounded-2xl bg-white p-5 dark:bg-[#171B2B]">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h3 className="flex items-center gap-2 font-display text-lg font-extrabold text-[#11131C] dark:text-white">
              <Calendar className="h-5 w-5 text-[#4B55F6]" />
              Community Events · {server.name}
            </h3>
            <p className="text-xs font-semibold text-[#64748B]">
              RSVP to upcoming game nights, watch parties & hangouts with reminders.
            </p>
          </div>
          <div className="flex items-center gap-2">
            {canManageEvents && (
              <button
                type="button"
                onClick={() => setCreating((v) => !v)}
                className="ink-btn inline-flex cursor-pointer items-center gap-1 rounded-xl bg-[#4B55F6] px-3 py-1.5 text-xs font-extrabold text-white"
              >
                <Plus className="h-3.5 w-3.5" />
                {creating ? 'Close Form' : 'New Event'}
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="cursor-pointer rounded-lg p-1 text-[#64748B] hover:bg-black/5 dark:hover:bg-white/10"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {creating && (
          <form
            onSubmit={handleCreate}
            className="mb-4 space-y-2.5 rounded-2xl border-2 border-[#4B55F6]/40 bg-[#EEF0FF] p-4 dark:bg-[#1B2242]"
          >
            <div className="grid gap-2 sm:grid-cols-2">
              <input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Event title (e.g. Friday Movie Night)"
                required
                className="rounded-xl border-2 border-[#11131C]/15 bg-white px-3 py-2 text-xs font-semibold outline-none dark:border-[#323958] dark:bg-[#111524] dark:text-white"
              />
              <input
                type="datetime-local"
                value={startsAt}
                onChange={(e) => setStartsAt(e.target.value)}
                required
                className="rounded-xl border-2 border-[#11131C]/15 bg-white px-3 py-2 text-xs font-bold dark:border-[#323958] dark:bg-[#111524] dark:text-white"
              />
            </div>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="What's the plan?"
              className="w-full rounded-xl border-2 border-[#11131C]/15 bg-white px-3 py-2 text-xs font-semibold outline-none dark:border-[#323958] dark:bg-[#111524] dark:text-white"
            />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <select
                  value={locationType}
                  onChange={(e) => {
                    const next = e.target.value as 'voice' | 'text' | 'external';
                    setLocationType(next);
                    if (next === 'voice') setChannelId(server.voiceChannels[0]?.id ?? '');
                    if (next === 'text') setChannelId(server.textChannels[0]?.id ?? '');
                  }}
                  className="rounded-lg border border-[#11131C]/20 bg-white px-2 py-1 text-xs font-bold dark:bg-[#111524] dark:text-white"
                >
                  <option value="voice">Voice Room</option>
                  <option value="text">Text Channel</option>
                  <option value="external">External</option>
                </select>
                {locationType !== 'external' && (
                  <select
                    value={channelId}
                    onChange={(e) => setChannelId(e.target.value)}
                    className="rounded-lg border border-[#11131C]/20 bg-white px-2 py-1 text-xs font-bold dark:bg-[#111524] dark:text-white"
                  >
                    {(locationType === 'voice' ? server.voiceChannels : server.textChannels).map(
                      (ch) => (
                        <option key={ch.id} value={ch.id}>
                          #{ch.name}
                        </option>
                      )
                    )}
                  </select>
                )}
                <input
                  type="color"
                  value={accentColor}
                  onChange={(e) => setAccentColor(e.target.value)}
                  className="h-7 w-9 cursor-pointer rounded border border-[#11131C]/20"
                />
              </div>
              <button
                type="submit"
                className="ink-btn cursor-pointer rounded-xl bg-[#48E58B] px-4 py-1.5 text-xs font-extrabold text-[#11131C]"
              >
                Publish Event
              </button>
            </div>
          </form>
        )}

        <div className="flex-1 space-y-3 overflow-y-auto pr-1">
          {events.map((evt) => {
            const going = evt.rsvpUserIds.includes(selfMember.uid);
            const interested = evt.interestedUserIds.includes(selfMember.uid);
            const chName =
              evt.locationType === 'voice'
                ? server.voiceChannels.find((c) => c.id === evt.channelId)?.name
                : evt.locationType === 'text'
                ? server.textChannels.find((c) => c.id === evt.channelId)?.name
                : null;
            return (
              <div
                key={evt.id}
                className="overflow-hidden rounded-2xl border-2 border-[#11131C] bg-white shadow-[2px_2px_0_#11131C] dark:border-[#323958] dark:bg-[#111524]"
              >
                <div className="h-1.5 w-full" style={{ backgroundColor: evt.accentColor }} />
                <div className="p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#4B55F6]/10 px-2 py-0.5 font-mono text-[10px] font-bold text-[#4B55F6] dark:text-[#A5B4FC]">
                        <Clock className="h-3 w-3" />
                        {formatCountdown(evt.startsAtMs)} ·{' '}
                        {new Date(evt.startsAtMs).toLocaleString()}
                      </span>
                      <h4 className="mt-1.5 font-display text-base font-extrabold text-[#11131C] dark:text-white">
                        {evt.title}
                      </h4>
                      {evt.description && (
                        <p className="mt-1 text-xs text-[#475569] dark:text-[#CBD5E1]">
                          {evt.description}
                        </p>
                      )}
                    </div>
                    {canManageEvents && (
                      <button
                        type="button"
                        onClick={() => deleteCommunityEvent(evt.id)}
                        className="cursor-pointer rounded-lg p-1.5 text-[#64748B] hover:bg-[#F43F5E]/10 hover:text-[#F43F5E]"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>

                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => toggleEventRsvp(evt.id, selfMember.uid, 'going')}
                        className={`inline-flex cursor-pointer items-center gap-1 rounded-xl border-2 px-3 py-1 text-xs font-extrabold transition ${
                          going
                            ? 'border-[#11131C] bg-[#48E58B] text-[#11131C]'
                            : 'border-[#11131C]/15 bg-[#F8F9FF] text-[#475569] dark:border-white/10 dark:bg-[#191E31] dark:text-[#CBD5E1]'
                        }`}
                      >
                        <Check className="h-3.5 w-3.5" />
                        Going ({evt.rsvpUserIds.length})
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleEventRsvp(evt.id, selfMember.uid, 'interested')}
                        className={`inline-flex cursor-pointer items-center gap-1 rounded-xl border-2 px-3 py-1 text-xs font-extrabold transition ${
                          interested
                            ? 'border-[#11131C] bg-[#FDE047] text-[#11131C]'
                            : 'border-[#11131C]/15 bg-[#F8F9FF] text-[#475569] dark:border-white/10 dark:bg-[#191E31] dark:text-[#CBD5E1]'
                        }`}
                      >
                        <Bell className="h-3.5 w-3.5" />
                        Interested ({evt.interestedUserIds.length})
                      </button>
                    </div>
                    {chName && evt.channelId && onJoinChannel && evt.locationType !== 'external' && (
                      <button
                        type="button"
                        onClick={() => {
                          onJoinChannel(evt.locationType === 'voice' ? 'voice' : 'text', evt.channelId!);
                          onClose();
                        }}
                        className="cursor-pointer rounded-xl bg-[#4B55F6]/15 px-3 py-1 text-xs font-bold text-[#4B55F6] hover:bg-[#4B55F6]/25 dark:text-[#A5B4FC]"
                      >
                        Jump to #{chName} →
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
          {events.length === 0 && (
            <div className="flex flex-col items-center justify-center py-12 text-center text-[#64748B]">
              <Calendar className="mb-2 h-8 w-8 opacity-40" />
              <p className="text-sm font-bold">No upcoming events scheduled.</p>
              <p className="mt-1 text-xs">
                {canManageEvents
                  ? 'Click "New Event" to schedule your first hangout!'
                  : 'Admins can schedule community events here.'}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// 5. AUTOMOD RULES ENGINE SETTINGS PANEL
// ============================================================================

export const AutoModSettingsPanel: React.FC<{ serverId: string; canManage: boolean }> = ({
  serverId,
  canManage,
}) => {
  const [cfg, setCfg] = useState<AutoModRuleConfig>(() => getAutoModConfig(serverId));
  const [wordDraft, setWordDraft] = useState('');
  const [domainDraft, setDomainDraft] = useState('');
  const [savedNotice, setSavedNotice] = useState(false);
  const [, setTick] = useState(0);

  useEffect(() => subscribeCommunityStore(() => setTick((n) => n + 1)), []);
  const logs = getAutoModLogs(serverId);

  const persist = (next: AutoModRuleConfig) => {
    setCfg(next);
    saveAutoModConfig(serverId, next);
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 1400);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="flex items-center gap-2 font-display text-lg font-extrabold text-[#11131C] dark:text-white">
            <ShieldAlert className="h-5 w-5 text-[#F43F5E]" />
            AutoMod Rules Engine
          </h3>
          <p className="text-xs text-[#64748B]">
            Automatically filter keywords, invite links, spam bursts, and mass mentions.
          </p>
        </div>
        <label className="flex cursor-pointer items-center gap-2 rounded-xl border-2 border-[#11131C]/15 bg-[#F8F9FF] px-3 py-1.5 text-xs font-extrabold dark:border-white/15 dark:bg-[#111524] dark:text-white">
          <input
            type="checkbox"
            disabled={!canManage}
            checked={cfg.enabled}
            onChange={(e) => persist({ ...cfg, enabled: e.target.checked })}
            className="h-4 w-4 accent-[#48E58B]"
          />
          {cfg.enabled ? 'Enabled' : 'Disabled'}
        </label>
      </div>

      {savedNotice && (
        <div className="rounded-xl bg-[#48E58B]/20 px-3 py-1.5 text-xs font-bold text-[#047857] dark:text-[#48E58B]">
          AutoMod rules updated!
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-2xl border-2 border-[#11131C]/10 bg-[#F8F9FF] p-3 dark:border-white/10 dark:bg-[#111524]">
          <p className="mb-1.5 text-xs font-extrabold text-[#11131C] dark:text-white">
            Action on Violation
          </p>
          <select
            disabled={!canManage}
            value={cfg.action}
            onChange={(e) =>
              persist({ ...cfg, action: e.target.value as AutoModRuleConfig['action'] })
            }
            className="w-full rounded-xl border border-[#11131C]/20 bg-white px-3 py-2 text-xs font-bold dark:bg-[#171B2B] dark:text-white"
          >
            <option value="block">Block Message</option>
            <option value="warn">Warn User (Allow Send)</option>
            <option value="timeout">Block & Auto-Timeout</option>
          </select>
        </div>

        <div className="rounded-2xl border-2 border-[#11131C]/10 bg-[#F8F9FF] p-3 dark:border-white/10 dark:bg-[#111524]">
          <p className="mb-1.5 text-xs font-extrabold text-[#11131C] dark:text-white">
            Max Mentions & Spam Burst (per 10s)
          </p>
          <div className="flex gap-2">
            <input
              type="number"
              min={1}
              max={30}
              disabled={!canManage}
              value={cfg.maxMentions}
              onChange={(e) => persist({ ...cfg, maxMentions: Number(e.target.value) || 5 })}
              className="w-1/2 rounded-xl border border-[#11131C]/20 bg-white px-2.5 py-1.5 text-xs font-bold dark:bg-[#171B2B] dark:text-white"
              title="Max mentions"
            />
            <input
              type="number"
              min={2}
              max={30}
              disabled={!canManage}
              value={cfg.spamBurstLimit}
              onChange={(e) => persist({ ...cfg, spamBurstLimit: Number(e.target.value) || 6 })}
              className="w-1/2 rounded-xl border border-[#11131C]/20 bg-white px-2.5 py-1.5 text-xs font-bold dark:bg-[#171B2B] dark:text-white"
              title="Max messages per 10 seconds"
            />
          </div>
        </div>
      </div>

      {/* Blocked keywords */}
      <div className="rounded-2xl border-2 border-[#11131C]/10 bg-[#F8F9FF] p-3 dark:border-white/10 dark:bg-[#111524]">
        <p className="mb-2 text-xs font-extrabold text-[#11131C] dark:text-white">
          Blocked Keywords
        </p>
        <div className="mb-2 flex flex-wrap gap-1.5">
          {cfg.blockedWords.map((w) => (
            <span
              key={w}
              className="inline-flex items-center gap-1 rounded-full bg-[#F43F5E]/15 px-2.5 py-0.5 text-[11px] font-bold text-[#F43F5E]"
            >
              {w}
              {canManage && (
                <button
                  type="button"
                  onClick={() =>
                    persist({ ...cfg, blockedWords: cfg.blockedWords.filter((x) => x !== w) })
                  }
                  className="cursor-pointer"
                >
                  <X className="h-3 w-3" />
                </button>
              )}
            </span>
          ))}
        </div>
        {canManage && (
          <div className="flex gap-2">
            <input
              value={wordDraft}
              onChange={(e) => setWordDraft(e.target.value)}
              placeholder="Add blocked word or phrase..."
              className="flex-1 rounded-xl border border-[#11131C]/20 bg-white px-3 py-1.5 text-xs font-semibold dark:bg-[#171B2B] dark:text-white"
            />
            <button
              type="button"
              onClick={() => {
                const clean = wordDraft.trim();
                if (!clean || cfg.blockedWords.includes(clean)) return;
                persist({ ...cfg, blockedWords: [...cfg.blockedWords, clean] });
                setWordDraft('');
              }}
              className="ink-btn cursor-pointer rounded-xl bg-[#4B55F6] px-3 py-1.5 text-xs font-extrabold text-white"
            >
              Add
            </button>
          </div>
        )}
      </div>

      {/* Blocked domains */}
      <div className="rounded-2xl border-2 border-[#11131C]/10 bg-[#F8F9FF] p-3 dark:border-white/10 dark:bg-[#111524]">
        <div className="mb-2 flex items-center justify-between">
          <p className="text-xs font-extrabold text-[#11131C] dark:text-white">
            Link Blocklist
          </p>
          <label className="flex cursor-pointer items-center gap-1.5 text-[11px] font-bold text-[#475569] dark:text-[#CBD5E1]">
            <input
              type="checkbox"
              disabled={!canManage}
              checked={cfg.blockDiscordInvites}
              onChange={(e) => persist({ ...cfg, blockDiscordInvites: e.target.checked })}
              className="h-3.5 w-3.5 accent-[#4B55F6]"
            />
            Block external Discord invites
          </label>
        </div>
        <div className="mb-2 flex flex-wrap gap-1.5">
          {cfg.blockedDomains.map((d) => (
            <span
              key={d}
              className="inline-flex items-center gap-1 rounded-full bg-[#F59E0B]/20 px-2.5 py-0.5 text-[11px] font-bold text-[#B45309] dark:text-[#FDE047]"
            >
              {d}
              {canManage && (
                <button
                  type="button"
                  onClick={() =>
                    persist({ ...cfg, blockedDomains: cfg.blockedDomains.filter((x) => x !== d) })
                  }
                  className="cursor-pointer"
                >
                  <X className="h-3 w-3" />
                </button>
              )}
            </span>
          ))}
        </div>
        {canManage && (
          <div className="flex gap-2">
            <input
              value={domainDraft}
              onChange={(e) => setDomainDraft(e.target.value)}
              placeholder="example-spam.com"
              className="flex-1 rounded-xl border border-[#11131C]/20 bg-white px-3 py-1.5 text-xs font-semibold dark:bg-[#171B2B] dark:text-white"
            />
            <button
              type="button"
              onClick={() => {
                const clean = domainDraft.trim().toLowerCase();
                if (!clean || cfg.blockedDomains.includes(clean)) return;
                persist({ ...cfg, blockedDomains: [...cfg.blockedDomains, clean] });
                setDomainDraft('');
              }}
              className="ink-btn cursor-pointer rounded-xl bg-[#4B55F6] px-3 py-1.5 text-xs font-extrabold text-white"
            >
              Add
            </button>
          </div>
        )}
      </div>

      {/* Live Event Log */}
      <div className="rounded-2xl border-2 border-[#11131C]/10 bg-[#F8F9FF] p-3 dark:border-white/10 dark:bg-[#111524]">
        <p className="mb-2 text-xs font-extrabold text-[#11131C] dark:text-white">
          Recent AutoMod Actions ({logs.length})
        </p>
        <div className="max-h-40 space-y-1.5 overflow-y-auto pr-1">
          {logs.map((log) => (
            <div
              key={log.id}
              className="flex items-center justify-between gap-2 rounded-lg bg-white px-2.5 py-1.5 text-[11px] dark:bg-[#171B2B]"
            >
              <div className="min-w-0 truncate">
                <span className="font-extrabold text-[#F43F5E]">{log.rule}</span> ·{' '}
                <span className="font-semibold text-[#11131C] dark:text-white">{log.userName}</span>:{' '}
                <span className="text-[#64748B]">{log.excerpt}</span>
              </div>
              <span className="shrink-0 rounded bg-[#11131C]/10 px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase dark:bg-white/10 dark:text-white">
                {log.action}
              </span>
            </div>
          ))}
          {logs.length === 0 && (
            <p className="py-3 text-center text-[11px] text-[#64748B]">
              No violations triggered yet. Your server is spotless!
            </p>
          )}
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// 6. WELCOME BOT & AUTO-DM GREETINGS SETTINGS PANEL
// ============================================================================

export const WelcomeBotSettingsPanel: React.FC<{
  server: DiscordServer;
  canManage: boolean;
  onPostTestWelcome?: (channelId: string, card: WelcomeCardPayload) => void;
}> = ({ server, canManage, onPostTestWelcome }) => {
  const [cfg, setCfg] = useState<WelcomeBotConfig>(() =>
    getWelcomeBotConfig(server.id, server.welcomeMessage ?? '')
  );
  const [tipDraft, setTipDraft] = useState('');
  const [savedNotice, setSavedNotice] = useState(false);

  const persist = (next: WelcomeBotConfig) => {
    setCfg(next);
    saveWelcomeBotConfig(server.id, next);
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 1400);
  };

  const previewCard: WelcomeCardPayload = {
    serverName: server.name,
    title: cfg.title || 'Welcome!',
    message: cfg.message || 'Glad you are here!',
    accentColor: cfg.accentColor || '#4B55F6',
    tips: cfg.tips,
  };

  const targetChannelId = cfg.channelId || server.textChannels[0]?.id || '';

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="flex items-center gap-2 font-display text-lg font-extrabold text-[#11131C] dark:text-white">
            <Sparkles className="h-5 w-5 text-[#4B55F6]" />
            Welcome Bot & Auto-DM
          </h3>
          <p className="text-xs text-[#64748B]">
            Configure rich onboarding cards and optional automatic welcome DMs.
          </p>
        </div>
        <label className="flex cursor-pointer items-center gap-2 rounded-xl border-2 border-[#11131C]/15 bg-[#F8F9FF] px-3 py-1.5 text-xs font-extrabold dark:border-white/15 dark:bg-[#111524] dark:text-white">
          <input
            type="checkbox"
            disabled={!canManage}
            checked={cfg.enabled}
            onChange={(e) => persist({ ...cfg, enabled: e.target.checked })}
            className="h-4 w-4 accent-[#48E58B]"
          />
          {cfg.enabled ? 'Active' : 'Off'}
        </label>
      </div>

      {savedNotice && (
        <div className="rounded-xl bg-[#48E58B]/20 px-3 py-1.5 text-xs font-bold text-[#047857] dark:text-[#48E58B]">
          Welcome Bot settings saved!
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-2">
        <input
          disabled={!canManage}
          value={cfg.title}
          onChange={(e) => persist({ ...cfg, title: e.target.value })}
          placeholder="Card headline"
          className="rounded-xl border-2 border-[#11131C]/15 bg-[#F8F9FF] px-3 py-2 text-xs font-bold outline-none dark:border-white/15 dark:bg-[#111524] dark:text-white"
        />
        <div className="flex gap-2">
          <select
            disabled={!canManage}
            value={targetChannelId}
            onChange={(e) => persist({ ...cfg, channelId: e.target.value })}
            className="flex-1 rounded-xl border-2 border-[#11131C]/15 bg-[#F8F9FF] px-3 py-2 text-xs font-bold dark:border-white/15 dark:bg-[#111524] dark:text-white"
          >
            {server.textChannels.map((ch) => (
              <option key={ch.id} value={ch.id}>
                #{ch.name}
              </option>
            ))}
          </select>
          <input
            type="color"
            disabled={!canManage}
            value={cfg.accentColor}
            onChange={(e) => persist({ ...cfg, accentColor: e.target.value })}
            className="h-9 w-11 cursor-pointer rounded-xl border-2 border-[#11131C]/15"
          />
        </div>
      </div>

      <textarea
        rows={2}
        disabled={!canManage}
        value={cfg.message}
        onChange={(e) => persist({ ...cfg, message: e.target.value })}
        placeholder="Welcome message body..."
        className="w-full rounded-xl border-2 border-[#11131C]/15 bg-[#F8F9FF] px-3 py-2 text-xs font-semibold outline-none dark:border-white/15 dark:bg-[#111524] dark:text-white"
      />

      {/* Tips */}
      <div className="rounded-2xl border-2 border-[#11131C]/10 bg-[#F8F9FF] p-3 dark:border-white/10 dark:bg-[#111524]">
        <p className="mb-2 text-xs font-extrabold text-[#11131C] dark:text-white">
          Starter Checklist Tips
        </p>
        <div className="mb-2 space-y-1.5">
          {cfg.tips.map((t, i) => (
            <div key={i} className="flex items-center justify-between gap-2 rounded-lg bg-white px-2.5 py-1 text-xs font-semibold dark:bg-[#171B2B] dark:text-white">
              <span>{t}</span>
              {canManage && (
                <button
                  type="button"
                  onClick={() => persist({ ...cfg, tips: cfg.tips.filter((_, idx) => idx !== i) })}
                  className="cursor-pointer text-[#F43F5E]"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          ))}
        </div>
        {canManage && cfg.tips.length < 5 && (
          <div className="flex gap-2">
            <input
              value={tipDraft}
              onChange={(e) => setTipDraft(e.target.value)}
              placeholder="Add onboarding tip..."
              className="flex-1 rounded-xl border border-[#11131C]/20 bg-white px-3 py-1.5 text-xs font-semibold dark:bg-[#171B2B] dark:text-white"
            />
            <button
              type="button"
              onClick={() => {
                if (!tipDraft.trim()) return;
                persist({ ...cfg, tips: [...cfg.tips, tipDraft.trim()] });
                setTipDraft('');
              }}
              className="ink-btn cursor-pointer rounded-xl bg-[#4B55F6] px-3 py-1.5 text-xs font-extrabold text-white"
            >
              Add
            </button>
          </div>
        )}
      </div>

      {/* Auto-DM greeting */}
      <div className="rounded-2xl border-2 border-[#11131C]/10 bg-[#F8F9FF] p-3 dark:border-white/10 dark:bg-[#111524]">
        <label className="mb-2 flex cursor-pointer items-center gap-2 text-xs font-extrabold text-[#11131C] dark:text-white">
          <input
            type="checkbox"
            disabled={!canManage}
            checked={cfg.sendAutoDm}
            onChange={(e) => persist({ ...cfg, sendAutoDm: e.target.checked })}
            className="h-4 w-4 accent-[#4B55F6]"
          />
          Send automatic Welcome DM to new members
        </label>
        {cfg.sendAutoDm && (
          <textarea
            rows={2}
            disabled={!canManage}
            value={cfg.dmMessage}
            onChange={(e) => persist({ ...cfg, dmMessage: e.target.value })}
            placeholder="Personal greeting sent via DM..."
            className="w-full rounded-xl border border-[#11131C]/20 bg-white px-3 py-2 text-xs font-semibold dark:bg-[#171B2B] dark:text-white"
          />
        )}
      </div>

      {/* Live preview */}
      <div>
        <div className="mb-2 flex items-center justify-between">
          <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#64748B]">
            Live Preview
          </p>
          {onPostTestWelcome && targetChannelId && canManage && (
            <button
              type="button"
              onClick={() => onPostTestWelcome(targetChannelId, previewCard)}
              className="ink-btn inline-flex cursor-pointer items-center gap-1 rounded-xl bg-[#48E58B] px-3 py-1 text-[11px] font-extrabold text-[#11131C]"
            >
              <Send className="h-3 w-3" />
              Post Test Card
            </button>
          )}
        </div>
        <WelcomeCardBanner card={previewCard} />
      </div>
    </div>
  );
};
