import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BarChart3,
  CalendarClock,
  Check,
  Clock,
  Copy,
  Eye,
  EyeOff,
  Forward,
  Hash,
  Mic,
  Pause,
  Pin,
  Play,
  Plus,
  Search,
  Send,
  Sparkles,
  Square,
  Trash2,
  User,
  X,
} from 'lucide-react';
import {
  DiscordServer,
  MemberPresence,
} from '../types/voice';
import {
  ForwardedMetaPayload,
  PollPayload,
  VoiceNotePayload,
  WelcomeCardPayload,
  parseRichMessage,
  summarizeMessageForSearch,
} from '../utils/chatPayloads';
import {
  ScheduledMessageItem,
  addScheduledMessage,
  castPollVote,
  getPollVotes,
  getScheduledMessages,
  removeScheduledMessage,
  subscribeCommunityStore,
} from '../lib/communityFeaturesStore';

// ============================================================================
// 1. RICH CODE BLOCKS WITH SAFE TOKEN SYNTAX HIGHLIGHTING
// ============================================================================

const CODE_KEYWORDS = new Set([
  'const', 'let', 'var', 'function', 'return', 'if', 'else', 'for', 'while',
  'import', 'export', 'from', 'default', 'async', 'await', 'try', 'catch',
  'finally', 'new', 'class', 'extends', 'interface', 'type', 'enum', 'true',
  'false', 'null', 'undefined', 'def', 'elif', 'lambda', 'with', 'as', 'in',
  'not', 'and', 'or', 'SELECT', 'FROM', 'WHERE', 'INSERT', 'INTO', 'UPDATE',
  'DELETE', 'CREATE', 'TABLE', 'JOIN', 'ON', 'ORDER', 'BY', 'LIMIT', 'AS',
  'select', 'from', 'where', 'insert', 'into', 'update', 'delete', 'create',
  'table', 'join', 'on', 'order', 'by', 'limit', 'pub', 'fn', 'mut', 'match',
]);

function detectCodeLanguage(code: string, hint: string): string {
  const clean = hint.trim().toLowerCase();
  if (clean) return clean;
  if (/^\s*\{[\s\S]*\}\s*$/.test(code) || /^\s*\[[\s\S]*\]\s*$/.test(code)) {
    try {
      JSON.parse(code);
      return 'json';
    } catch {
      // fall through
    }
  }
  if (/\b(SELECT|INSERT|UPDATE|CREATE TABLE)\b/i.test(code)) return 'sql';
  if (/\b(def |import |from .+ import |print\(|elif )/.test(code)) return 'python';
  if (/<\/?[a-z][\s\S]*>/i.test(code) && /\bclassName=|\bclass=/.test(code)) return 'tsx';
  if (/^\s*(curl|npm|pnpm|git|docker|echo|cd|ls)\b/m.test(code)) return 'bash';
  if (/\b(interface |type |:\s*(string|number|boolean))\b/.test(code)) return 'typescript';
  if (/\b(const|let|function|=>)\b/.test(code)) return 'javascript';
  return 'text';
}

function tokenizeCodeLine(line: string): Array<{ text: string; color: string }> {
  const tokens: Array<{ text: string; color: string }> = [];
  const regex =
    /(\/\/.*$|#.*$|--.*$)|("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`)|(\b\d+(?:\.\d+)?\b)|(\b[A-Za-z_][A-Za-z0-9_]*\b)|([{}()[\].,;:+\-*/=<>!&|?]+)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(line)) !== null) {
    if (match.index > lastIndex) {
      tokens.push({ text: line.slice(lastIndex, match.index), color: 'text-[#E2E8F0]' });
    }
    if (match[1]) {
      tokens.push({ text: match[1], color: 'text-[#7C8AA6] italic' });
    } else if (match[2]) {
      tokens.push({ text: match[2], color: 'text-[#86EFAC]' });
    } else if (match[3]) {
      tokens.push({ text: match[3], color: 'text-[#FDBA74]' });
    } else if (match[4]) {
      const word = match[4];
      if (CODE_KEYWORDS.has(word)) {
        tokens.push({ text: word, color: 'text-[#C084FC] font-semibold' });
      } else if (/^[A-Z]/.test(word)) {
        tokens.push({ text: word, color: 'text-[#FDE047]' });
      } else {
        tokens.push({ text: word, color: 'text-[#93C5FD]' });
      }
    } else if (match[5]) {
      tokens.push({ text: match[5], color: 'text-[#67E8F9]' });
    }
    lastIndex = regex.lastIndex;
  }
  if (lastIndex < line.length) {
    tokens.push({ text: line.slice(lastIndex), color: 'text-[#E2E8F0]' });
  }
  return tokens;
}

export const CodeBlockCard: React.FC<{ code: string; language?: string }> = ({
  code,
  language = '',
}) => {
  const [copied, setCopied] = useState(false);
  const detected = useMemo(() => detectCodeLanguage(code, language), [code, language]);
  const lines = useMemo(() => code.replace(/\n$/, '').split('\n'), [code]);

  const handleCopy = () => {
    void navigator.clipboard?.writeText(code).then(() => {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    });
  };

  return (
    <div className="my-1.5 overflow-hidden rounded-xl border-2 border-[#11131C] bg-[#0D101A] text-left shadow-[2px_2px_0_#11131C] dark:border-[#323958]">
      <div className="flex items-center justify-between border-b border-white/10 bg-[#151A2B] px-3 py-1.5">
        <span className="rounded bg-[#4B55F6]/25 px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-[#A5B4FC]">
          {detected}
        </span>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-white/15 bg-white/5 px-2 py-0.5 text-[11px] font-semibold text-[#E2E8F0] transition hover:bg-white/15"
        >
          {copied ? (
            <>
              <Check className="h-3 w-3 text-[#48E58B]" />
              Copied
            </>
          ) : (
            <>
              <Copy className="h-3 w-3" />
              Copy
            </>
          )}
        </button>
      </div>
      <div className="overflow-x-auto p-3 font-mono text-[12px] leading-relaxed">
        <table className="w-full border-collapse">
          <tbody>
            {lines.map((line, idx) => (
              <tr key={idx}>
                <td className="select-none pr-3 text-right align-top text-[10px] text-[#525F7F]">
                  {idx + 1}
                </td>
                <td className="whitespace-pre align-top">
                  {tokenizeCodeLine(line).map((tok, tIdx) => (
                    <span key={tIdx} className={tok.color}>
                      {tok.text}
                    </span>
                  ))}
                  {line === '' ? '\u00A0' : null}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

// ============================================================================
// 2. SPOILER TEXT & MEDIA BLURS
// ============================================================================

export const SpoilerText: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [revealed, setRevealed] = useState(false);
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        setRevealed((v) => !v);
      }}
      title={revealed ? 'Click to hide spoiler' : 'Spoiler — click to reveal'}
      className={`inline cursor-pointer rounded px-1 py-0.5 align-baseline transition ${
        revealed
          ? 'bg-[#11131C]/10 text-inherit dark:bg-white/15'
          : 'bg-[#11131C] text-transparent select-none hover:bg-[#1E2336] dark:bg-[#2F3654]'
      }`}
    >
      {children}
    </button>
  );
};

export const SpoilerMediaWrap: React.FC<{
  spoiler?: boolean;
  children: React.ReactNode;
}> = ({ spoiler, children }) => {
  const [revealed, setRevealed] = useState(false);
  if (!spoiler) return <>{children}</>;

  return (
    <div className="relative overflow-hidden rounded-xl">
      <div className={revealed ? '' : 'pointer-events-none select-none blur-xl brightness-75'}>
        {children}
      </div>
      {!revealed && (
        <button
          type="button"
          onClick={() => setRevealed(true)}
          className="absolute inset-0 flex cursor-pointer items-center justify-center bg-[#11131C]/45 backdrop-blur-[2px] transition hover:bg-[#11131C]/30"
        >
          <span className="inline-flex items-center gap-1.5 rounded-full border-2 border-[#11131C] bg-[#11131C] px-3.5 py-1.5 font-display text-xs font-extrabold tracking-widest text-white shadow-[2px_2px_0_#4B55F6]">
            <Eye className="h-3.5 w-3.5" />
            SPOILER
          </span>
        </button>
      )}
      {revealed && (
        <button
          type="button"
          onClick={() => setRevealed(false)}
          title="Hide spoiler again"
          className="absolute right-2 top-2 inline-flex cursor-pointer items-center gap-1 rounded-full bg-[#11131C]/80 px-2 py-1 text-[10px] font-bold text-white hover:bg-[#11131C]"
        >
          <EyeOff className="h-3 w-3" />
          Hide
        </button>
      )}
    </div>
  );
};

// Parse message text into fenced code blocks, inline ||spoilers||, and plain text segments
export type RichTextSegment =
  | { type: 'text'; content: string }
  | { type: 'spoiler'; content: string }
  | { type: 'codeblock'; language: string; code: string };

export function parseCodeAndSpoilers(input: string): RichTextSegment[] {
  const segments: RichTextSegment[] = [];
  const codeRegex = /```([a-zA-Z0-9_+-]*)\n?([\s\S]*?)```/g;
  let last = 0;
  let match: RegExpExecArray | null;

  const pushTextWithSpoilers = (text: string) => {
    const spRegex = /\|\|([\s\S]+?)\|\|/g;
    let spLast = 0;
    let spMatch: RegExpExecArray | null;
    while ((spMatch = spRegex.exec(text)) !== null) {
      if (spMatch.index > spLast) {
        segments.push({ type: 'text', content: text.slice(spLast, spMatch.index) });
      }
      segments.push({ type: 'spoiler', content: spMatch[1] });
      spLast = spRegex.lastIndex;
    }
    if (spLast < text.length) {
      segments.push({ type: 'text', content: text.slice(spLast) });
    }
  };

  while ((match = codeRegex.exec(input)) !== null) {
    if (match.index > last) {
      pushTextWithSpoilers(input.slice(last, match.index));
    }
    segments.push({
      type: 'codeblock',
      language: match[1] || '',
      code: match[2] || '',
    });
    last = codeRegex.lastIndex;
  }
  if (last < input.length) {
    pushTextWithSpoilers(input.slice(last));
  }
  return segments;
}

// ============================================================================
// 3. VOICE NOTE RECORDER & WAVEFORM PLAYER
// ============================================================================

function formatDurationSec(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${String(rem).padStart(2, '0')}`;
}

function downsampleWaveform(samples: number[], target = 36): number[] {
  if (samples.length === 0) {
    return Array.from({ length: target }, (_, i) => 0.2 + ((i * 37) % 10) * 0.06);
  }
  const out: number[] = [];
  const step = samples.length / target;
  for (let i = 0; i < target; i += 1) {
    const start = Math.floor(i * step);
    const end = Math.max(start + 1, Math.floor((i + 1) * step));
    let sum = 0;
    for (let j = start; j < end && j < samples.length; j += 1) {
      sum += samples[j];
    }
    const avg = sum / Math.max(1, end - start);
    out.push(Math.max(0.12, Math.min(1, Number(avg.toFixed(2)))));
  }
  return out;
}

export const VoiceNoteRecorder: React.FC<{
  onSend: (voiceNote: VoiceNotePayload) => void;
  onCancel: () => void;
}> = ({ onSend, onCancel }) => {
  const [elapsedSec, setElapsedSec] = useState(0);
  const [liveBars, setLiveBars] = useState<number[]>(Array(24).fill(0.16));
  const [error, setError] = useState<string | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const samplesRef = useRef<number[]>([]);
  const rafRef = useRef<number | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const startedAtRef = useRef<number>(Date.now());
  const cancelledRef = useRef(false);

  const cleanup = () => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    if (audioCtxRef.current) {
      void audioCtxRef.current.close().catch(() => undefined);
      audioCtxRef.current = null;
    }
  };

  useEffect(() => {
    let active = true;
    const startRecording = async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
          setError('Microphone recording is not supported in this browser.');
          return;
        }
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        if (!active) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
          ? 'audio/webm;codecs=opus'
          : MediaRecorder.isTypeSupported('audio/webm')
          ? 'audio/webm'
          : 'audio/mp4';

        const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
        recorderRef.current = recorder;
        chunksRef.current = [];
        samplesRef.current = [];
        startedAtRef.current = Date.now();

        recorder.ondataavailable = (ev) => {
          if (ev.data.size > 0) chunksRef.current.push(ev.data);
        };

        recorder.onstop = () => {
          const durationSec = Math.max(0.6, (Date.now() - startedAtRef.current) / 1000);
          cleanup();
          if (cancelledRef.current || chunksRef.current.length === 0) return;
          const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' });
          const reader = new FileReader();
          reader.onloadend = () => {
            const dataUrl = typeof reader.result === 'string' ? reader.result : '';
            if (!dataUrl) return;
            onSend({
              id: `vn_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
              durationSec: Number(durationSec.toFixed(1)),
              waveform: downsampleWaveform(samplesRef.current, 36),
              url: dataUrl,
              mime: blob.type || 'audio/webm',
            });
          };
          reader.readAsDataURL(blob);
        };

        // Live waveform analyser
        const AudioCtx =
          window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (AudioCtx) {
          const ctx = new AudioCtx();
          audioCtxRef.current = ctx;
          const source = ctx.createMediaStreamSource(stream);
          const analyser = ctx.createAnalyser();
          analyser.fftSize = 64;
          source.connect(analyser);
          const data = new Uint8Array(analyser.frequencyBinCount);
          let lastSampleAt = 0;

          const tick = () => {
            analyser.getByteFrequencyData(data);
            let sum = 0;
            for (let i = 0; i < data.length; i += 1) sum += data[i];
            const level = Math.max(0.12, Math.min(1, sum / (data.length * 165)));
            const now = performance.now();
            if (now - lastSampleAt > 120) {
              lastSampleAt = now;
              samplesRef.current.push(level);
              setLiveBars((prev) => [...prev.slice(1), level]);
              setElapsedSec((Date.now() - startedAtRef.current) / 1000);
            }
            rafRef.current = requestAnimationFrame(tick);
          };
          rafRef.current = requestAnimationFrame(tick);
        }

        recorder.start(250);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unable to access microphone.');
      }
    };

    void startRecording();
    return () => {
      active = false;
      cancelledRef.current = true;
      if (recorderRef.current?.state === 'recording') {
        recorderRef.current.stop();
      } else {
        cleanup();
      }
    };
  }, []);

  const handleStopAndSend = () => {
    cancelledRef.current = false;
    if (recorderRef.current?.state === 'recording') {
      recorderRef.current.stop();
    } else {
      onCancel();
    }
  };

  const handleCancel = () => {
    cancelledRef.current = true;
    if (recorderRef.current?.state === 'recording') {
      recorderRef.current.stop();
    } else {
      cleanup();
    }
    onCancel();
  };

  if (error) {
    return (
      <div className="flex items-center justify-between gap-3 rounded-xl border-2 border-[#F43F5E] bg-[#FFF1F2] px-3 py-2 text-xs font-semibold text-[#9F1239] dark:bg-[#2E1019] dark:text-[#FECDD3]">
        <span>{error}</span>
        <button
          type="button"
          onClick={onCancel}
          className="cursor-pointer rounded-md border border-[#F43F5E]/40 px-2 py-1 font-bold hover:bg-[#F43F5E]/10"
        >
          Close
        </button>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-3 rounded-xl border-2 border-[#11131C] bg-[#EEF0FF] px-3 py-2 shadow-[2px_2px_0_#11131C] dark:border-[#323958] dark:bg-[#191E31]">
      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#F43F5E] text-white">
        <Mic className="h-3.5 w-3.5 animate-pulse" />
      </span>
      <span className="font-mono text-xs font-bold tabular-nums text-[#F43F5E]">
        {formatDurationSec(elapsedSec)}
      </span>
      <div className="flex flex-1 items-center gap-[3px] overflow-hidden h-7">
        {liveBars.map((val, idx) => (
          <div
            key={idx}
            className="w-1 rounded-full bg-[#4B55F6] transition-all duration-100"
            style={{ height: `${Math.max(18, Math.round(val * 100))}%` }}
          />
        ))}
      </div>
      <button
        type="button"
        onClick={handleCancel}
        title="Cancel recording"
        className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border-2 border-[#11131C] bg-white text-[#64748B] hover:text-[#F43F5E] dark:border-[#353D5E] dark:bg-[#222840]"
      >
        <Trash2 className="h-3.5 w-3.5" />
      </button>
      <button
        type="button"
        onClick={handleStopAndSend}
        className="ink-btn inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#48E58B] px-3 py-1.5 text-xs font-extrabold text-[#11131C]"
      >
        <Square className="h-3 w-3 fill-current" />
        Send
      </button>
    </div>
  );
};

export const VoiceNotePlayer: React.FC<{ voiceNote: VoiceNotePayload }> = ({
  voiceNote,
}) => {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(voiceNote.durationSec);
  const [speed, setSpeed] = useState<1 | 1.5 | 2>(1);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.playbackRate = speed;
  }, [speed]);

  const progress = duration > 0 ? Math.min(1, currentTime / duration) : 0;

  const togglePlay = () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (playing) {
      audio.pause();
    } else {
      void audio.play().catch(() => undefined);
    }
  };

  const handleSeek = (ratio: number) => {
    const audio = audioRef.current;
    if (!audio || !Number.isFinite(duration)) return;
    audio.currentTime = Math.max(0, Math.min(duration, ratio * duration));
    setCurrentTime(audio.currentTime);
  };

  const cycleSpeed = () => {
    setSpeed((prev) => (prev === 1 ? 1.5 : prev === 1.5 ? 2 : 1));
  };

  const waveformBars = React.useMemo(() => {
    const raw = Array.isArray(voiceNote.waveform) && voiceNote.waveform.length > 0
      ? voiceNote.waveform
      : [0.3, 0.5, 0.8, 0.4, 0.6, 0.9, 0.5, 0.35, 0.7, 0.45, 0.65, 0.4, 0.55, 0.75, 0.45, 0.3];
    const maxBars = 32;
    if (raw.length <= maxBars) return raw;
    const out: number[] = [];
    for (let i = 0; i < maxBars; i += 1) {
      const idx = Math.floor((i * raw.length) / maxBars);
      out.push(raw[idx]);
    }
    return out;
  }, [voiceNote.waveform]);

  return (
    <div className="my-1 flex w-full max-w-[360px] items-center gap-2.5 overflow-hidden rounded-2xl border-2 border-[#11131C] bg-[#EEF0FF] p-2.5 shadow-[2px_2px_0_#11131C] dark:border-[#323958] dark:bg-[#191E31]">
      <audio
        ref={audioRef}
        src={voiceNote.url}
        preload="metadata"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => {
          setPlaying(false);
          setCurrentTime(0);
        }}
        onLoadedMetadata={(e) => {
          const d = e.currentTarget.duration;
          if (Number.isFinite(d) && d > 0) setDuration(d);
        }}
        onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
      />
      <button
        type="button"
        onClick={togglePlay}
        className="ink-btn flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full bg-[#4B55F6] text-white"
      >
        {playing ? <Pause className="h-4 w-4" /> : <Play className="ml-0.5 h-4 w-4" />}
      </button>
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div className="flex h-7 w-full min-w-0 items-center gap-[2px] overflow-hidden">
          {waveformBars.map((amp, i) => {
            const barRatio = i / Math.max(1, waveformBars.length - 1);
            const active = barRatio <= progress;
            return (
              <button
                key={i}
                type="button"
                onClick={() => handleSeek(barRatio)}
                className={`min-w-[2px] max-w-[5px] flex-1 cursor-pointer rounded-full transition ${
                  active ? 'bg-[#4B55F6]' : 'bg-[#11131C]/20 dark:bg-white/20'
                }`}
                style={{ height: `${Math.max(18, Math.round(amp * 100))}%` }}
                aria-label={`Seek to ${Math.round(barRatio * 100)}%`}
              />
            );
          })}
        </div>
        <div className="flex items-center justify-between gap-2 font-mono text-[10px] font-bold text-[#64748B] dark:text-[#9AA5CE]">
          <span className="shrink-0 tabular-nums">
            {formatDurationSec(playing ? currentTime : duration)}
          </span>
          <span className="truncate uppercase tracking-wider">Voice Note</span>
        </div>
      </div>
      <button
        type="button"
        onClick={cycleSpeed}
        title="Playback speed"
        className="shrink-0 cursor-pointer rounded-lg border-2 border-[#11131C] bg-white px-2 py-1 font-mono text-[10px] font-extrabold text-[#11131C] hover:bg-[#FDE047] dark:border-[#353D5E] dark:bg-[#232942] dark:text-white dark:hover:bg-[#4B55F6]"
      >
        {speed}x
      </button>
    </div>
  );
};

// ============================================================================
// 4. LIVE POLLS & VOTING
// ============================================================================

export const PollCard: React.FC<{
  poll: PollPayload;
  selfUid: string;
}> = ({ poll, selfUid }) => {
  const [, setTick] = useState(0);

  useEffect(() => subscribeCommunityStore(() => setTick((n) => n + 1)), []);
  useEffect(() => {
    const id = window.setInterval(() => setTick((n) => n + 1), 30000);
    return () => window.clearInterval(id);
  }, []);

  const votesMap = getPollVotes(poll.id);
  const now = Date.now();
  const isExpired = now >= poll.expiresAtMs;
  const remainingMs = Math.max(0, poll.expiresAtMs - now);
  const remainingLabel = isExpired
    ? 'Closed'
    : remainingMs >= 3600000
    ? `${Math.ceil(remainingMs / 3600000)}h left`
    : `${Math.max(1, Math.ceil(remainingMs / 60000))}m left`;

  const totalVotes = poll.options.reduce(
    (sum, opt) => sum + (votesMap[opt.id]?.length ?? 0),
    0
  );

  return (
    <div className="my-1.5 w-full max-w-[400px] rounded-2xl border-2 border-[#11131C] bg-white p-3.5 shadow-[3px_3px_0_#11131C] dark:border-[#323958] dark:bg-[#191E31]">
      <div className="mb-2.5 flex items-start justify-between gap-2">
        <div className="flex items-start gap-2">
          <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[#4B55F6] text-white">
            <BarChart3 className="h-3.5 w-3.5" />
          </span>
          <p className="font-display text-sm font-extrabold leading-snug text-[#11131C] dark:text-white">
            {poll.question}
          </p>
        </div>
        <span
          className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${
            isExpired
              ? 'bg-[#F43F5E]/15 text-[#F43F5E]'
              : 'bg-[#48E58B]/20 text-[#047857] dark:text-[#48E58B]'
          }`}
        >
          {remainingLabel}
        </span>
      </div>

      <div className="space-y-1.5">
        {poll.options.map((opt) => {
          const voters = votesMap[opt.id] ?? [];
          const count = voters.length;
          const pct = totalVotes > 0 ? Math.round((count / totalVotes) * 100) : 0;
          const votedByMe = voters.includes(selfUid);

          return (
            <button
              key={opt.id}
              type="button"
              disabled={isExpired}
              onClick={() => castPollVote(poll.id, opt.id, selfUid, poll.multiSelect)}
              className={`relative w-full overflow-hidden rounded-xl border-2 px-3 py-2 text-left transition ${
                votedByMe
                  ? 'border-[#4B55F6] bg-[#EEF0FF] dark:bg-[#232A4D]'
                  : 'border-[#11131C]/15 bg-[#F8F9FF] hover:border-[#4B55F6]/50 dark:border-white/10 dark:bg-[#141827]'
              } ${isExpired ? 'cursor-default opacity-85' : 'cursor-pointer'}`}
            >
              <div
                className={`absolute inset-y-0 left-0 transition-all duration-300 ${
                  votedByMe ? 'bg-[#4B55F6]/20' : 'bg-[#4B55F6]/10'
                }`}
                style={{ width: `${pct}%` }}
              />
              <div className="relative flex items-center justify-between gap-2 text-xs font-bold text-[#11131C] dark:text-white">
                <span className="flex items-center gap-1.5">
                  {votedByMe && <Check className="h-3.5 w-3.5 text-[#4B55F6]" />}
                  {opt.text}
                </span>
                <span className="font-mono text-[11px] tabular-nums text-[#64748B] dark:text-[#9AA5CE]">
                  {pct}% ({count})
                </span>
              </div>
            </button>
          );
        })}
      </div>

      <div className="mt-2.5 flex items-center justify-between text-[11px] font-semibold text-[#64748B] dark:text-[#9AA5CE]">
        <span>
          {totalVotes} {totalVotes === 1 ? 'vote' : 'votes'} ·{' '}
          {poll.multiSelect ? 'Multiple choice' : 'Single choice'}
        </span>
        <span className="inline-flex items-center gap-1">
          <Clock className="h-3 w-3" />
          Live
        </span>
      </div>
    </div>
  );
};

export const CreatePollModal: React.FC<{
  onClose: () => void;
  onCreate: (poll: PollPayload) => void;
}> = ({ onClose, onCreate }) => {
  const [question, setQuestion] = useState('');
  const [options, setOptions] = useState(['', '']);
  const [multiSelect, setMultiSelect] = useState(false);
  const [durationHours, setDurationHours] = useState(24);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanQ = question.trim();
    const cleanOpts = options.map((o) => o.trim()).filter(Boolean);
    if (!cleanQ || cleanOpts.length < 2) return;
    const now = Date.now();
    onCreate({
      id: `poll_${now}_${Math.random().toString(36).slice(2, 7)}`,
      question: cleanQ,
      options: cleanOpts.map((text, idx) => ({ id: `opt_${idx}`, text })),
      multiSelect,
      createdAtMs: now,
      expiresAtMs: now + durationHours * 3600 * 1000,
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[120] flex items-center justify-center bg-[#0B0D14]/65 p-4 backdrop-blur-xs">
      <form
        onSubmit={handleSubmit}
        className="ink-card w-full max-w-md rounded-2xl bg-white p-5 dark:bg-[#171B2B]"
      >
        <div className="mb-4 flex items-center justify-between">
          <h3 className="flex items-center gap-2 font-display text-lg font-extrabold text-[#11131C] dark:text-white">
            <BarChart3 className="h-5 w-5 text-[#4B55F6]" />
            Create Live Poll
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-lg p-1 text-[#64748B] hover:bg-black/5 dark:hover:bg-white/10"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <label className="mb-1 block text-xs font-extrabold uppercase tracking-wider text-[#64748B]">
          Question
        </label>
        <input
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder="What should we play tonight?"
          maxLength={200}
          required
          className="mb-3 w-full rounded-xl border-2 border-[#11131C] bg-[#F8F9FF] px-3 py-2 text-sm font-semibold text-[#11131C] outline-none focus:border-[#4B55F6] dark:border-[#323958] dark:bg-[#111524] dark:text-white"
        />

        <label className="mb-1 block text-xs font-extrabold uppercase tracking-wider text-[#64748B]">
          Options
        </label>
        <div className="mb-3 space-y-2">
          {options.map((opt, idx) => (
            <div key={idx} className="flex items-center gap-2">
              <input
                value={opt}
                onChange={(e) =>
                  setOptions((prev) => prev.map((v, i) => (i === idx ? e.target.value : v)))
                }
                placeholder={`Option ${idx + 1}`}
                maxLength={100}
                className="flex-1 rounded-xl border-2 border-[#11131C]/20 bg-[#F8F9FF] px-3 py-1.5 text-sm font-semibold text-[#11131C] outline-none focus:border-[#4B55F6] dark:border-[#323958] dark:bg-[#111524] dark:text-white"
              />
              {options.length > 2 && (
                <button
                  type="button"
                  onClick={() => setOptions((prev) => prev.filter((_, i) => i !== idx))}
                  className="cursor-pointer rounded-lg p-1.5 text-[#F43F5E] hover:bg-[#F43F5E]/10"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              )}
            </div>
          ))}
          {options.length < 6 && (
            <button
              type="button"
              onClick={() => setOptions((prev) => [...prev, ''])}
              className="inline-flex cursor-pointer items-center gap-1 rounded-lg px-2 py-1 text-xs font-bold text-[#4B55F6] hover:bg-[#4B55F6]/10"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Option
            </button>
          )}
        </div>

        <div className="mb-4 flex items-center justify-between gap-3">
          <label className="flex cursor-pointer items-center gap-2 text-xs font-bold text-[#11131C] dark:text-white">
            <input
              type="checkbox"
              checked={multiSelect}
              onChange={(e) => setMultiSelect(e.target.checked)}
              className="h-4 w-4 accent-[#4B55F6]"
            />
            Allow multiple answers
          </label>
          <select
            value={durationHours}
            onChange={(e) => setDurationHours(Number(e.target.value))}
            className="rounded-lg border-2 border-[#11131C]/20 bg-[#F8F9FF] px-2 py-1 text-xs font-bold dark:border-[#323958] dark:bg-[#111524] dark:text-white"
          >
            <option value={1}>1 hour</option>
            <option value={6}>6 hours</option>
            <option value={24}>24 hours</option>
            <option value={72}>3 days</option>
            <option value={168}>7 days</option>
          </select>
        </div>

        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-xl border-2 border-[#11131C]/20 px-4 py-2 text-xs font-bold text-[#64748B] dark:border-white/15"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="ink-btn cursor-pointer rounded-xl bg-[#4B55F6] px-4 py-2 text-xs font-extrabold text-white"
          >
            Post Poll
          </button>
        </div>
      </form>
    </div>
  );
};

// ============================================================================
// 5. MESSAGE FORWARDING MODAL & BADGE
// ============================================================================

export const ForwardedBadge: React.FC<{ meta: ForwardedMetaPayload }> = ({ meta }) => (
  <div className="mb-1 inline-flex items-center gap-1.5 rounded-full bg-[#4B55F6]/10 px-2 py-0.5 text-[10px] font-bold text-[#4B55F6] dark:bg-[#4B55F6]/20 dark:text-[#A5B4FC]">
    <Forward className="h-3 w-3" />
    Forwarded from {meta.originalAuthor} · {meta.originalSource}
  </div>
);

export const ForwardMessageModal: React.FC<{
  sourceLabel: string;
  authorName: string;
  messageContent: string;
  servers: DiscordServer[];
  dmPeers: MemberPresence[];
  onClose: () => void;
  onForward: (
    target:
      | { kind: 'channel'; serverId: string; channelId: string }
      | { kind: 'dm'; peerUid: string },
    note: string
  ) => void;
}> = ({
  sourceLabel,
  authorName,
  messageContent,
  servers,
  dmPeers,
  onClose,
  onForward,
}) => {
  const [query, setQuery] = useState('');
  const [note, setNote] = useState('');
  const preview = useMemo(() => summarizeMessageForSearch(messageContent), [messageContent]);

  const lowerQ = query.trim().toLowerCase();
  const channelTargets = useMemo(() => {
    const out: Array<{ serverId: string; channelId: string; label: string; serverName: string }> = [];
    for (const s of servers) {
      for (const ch of s.textChannels) {
        const label = `#${ch.name}`;
        if (!lowerQ || label.toLowerCase().includes(lowerQ) || s.name.toLowerCase().includes(lowerQ)) {
          out.push({ serverId: s.id, channelId: ch.id, label, serverName: s.name });
        }
      }
    }
    return out;
  }, [servers, lowerQ]);

  const peerTargets = useMemo(
    () =>
      dmPeers.filter(
        (p) =>
          !lowerQ ||
          p.displayName.toLowerCase().includes(lowerQ) ||
          p.username.toLowerCase().includes(lowerQ)
      ),
    [dmPeers, lowerQ]
  );

  return (
    <div className="fixed inset-0 z-[120] flex items-center justify-center bg-[#0B0D14]/65 p-4 backdrop-blur-xs">
      <div className="ink-card flex max-h-[85vh] w-full max-w-md flex-col rounded-2xl bg-white p-5 dark:bg-[#171B2B]">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="flex items-center gap-2 font-display text-lg font-extrabold text-[#11131C] dark:text-white">
            <Forward className="h-5 w-5 text-[#4B55F6]" />
            Forward Message
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-lg p-1 text-[#64748B] hover:bg-black/5 dark:hover:bg-white/10"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mb-3 rounded-xl border-2 border-[#11131C]/15 bg-[#F8F9FF] p-2.5 text-xs dark:border-white/10 dark:bg-[#111524]">
          <p className="font-bold text-[#4B55F6]">
            {authorName} · {sourceLabel}
          </p>
          <p className="mt-0.5 line-clamp-2 text-[#475569] dark:text-[#CBD5E1]">
            {preview || 'Rich message / attachment'}
          </p>
        </div>

        <input
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Add an optional note..."
          className="mb-2.5 w-full rounded-xl border-2 border-[#11131C]/20 bg-[#F8F9FF] px-3 py-2 text-xs font-semibold outline-none focus:border-[#4B55F6] dark:border-[#323958] dark:bg-[#111524] dark:text-white"
        />

        <div className="relative mb-3">
          <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-[#64748B]" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search channels or friends..."
            className="w-full rounded-xl border-2 border-[#11131C]/20 bg-[#F8F9FF] py-2 pl-8 pr-3 text-xs font-semibold outline-none focus:border-[#4B55F6] dark:border-[#323958] dark:bg-[#111524] dark:text-white"
          />
        </div>

        <div className="flex-1 space-y-1.5 overflow-y-auto pr-1">
          {channelTargets.map((ct) => (
            <button
              key={`${ct.serverId}:${ct.channelId}`}
              type="button"
              onClick={() => {
                onForward({ kind: 'channel', serverId: ct.serverId, channelId: ct.channelId }, note);
                onClose();
              }}
              className="flex w-full cursor-pointer items-center justify-between rounded-xl border border-[#11131C]/10 bg-[#F8F9FF] px-3 py-2 text-left text-xs font-bold hover:border-[#4B55F6] dark:border-white/10 dark:bg-[#111524] dark:text-white"
            >
              <span className="flex items-center gap-2">
                <Hash className="h-3.5 w-3.5 text-[#4B55F6]" />
                {ct.label}
                <span className="text-[10px] font-semibold text-[#64748B]">{ct.serverName}</span>
              </span>
              <Send className="h-3.5 w-3.5 text-[#4B55F6]" />
            </button>
          ))}
          {peerTargets.map((peer) => (
            <button
              key={peer.uid}
              type="button"
              onClick={() => {
                onForward({ kind: 'dm', peerUid: peer.uid }, note);
                onClose();
              }}
              className="flex w-full cursor-pointer items-center justify-between rounded-xl border border-[#11131C]/10 bg-[#F8F9FF] px-3 py-2 text-left text-xs font-bold hover:border-[#4B55F6] dark:border-white/10 dark:bg-[#111524] dark:text-white"
            >
              <span className="flex items-center gap-2">
                <User className="h-3.5 w-3.5 text-[#48E58B]" />
                {peer.displayName}
                <span className="text-[10px] font-semibold text-[#64748B]">@{peer.username}</span>
              </span>
              <Send className="h-3.5 w-3.5 text-[#4B55F6]" />
            </button>
          ))}
          {channelTargets.length === 0 && peerTargets.length === 0 && (
            <p className="py-6 text-center text-xs font-semibold text-[#64748B]">
              No matching channels or friends found.
            </p>
          )}
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// 6. PINNED MESSAGES DRAWER & HISTORY
// ============================================================================

export const PinnedMessagesDrawer: React.FC<{
  title: string;
  pinnedMessages: Array<{
    id: string;
    authorName: string;
    authorAvatar: string;
    content: string;
    timestampLabel: string;
  }>;
  onJumpToMessage: (messageId: string) => void;
  onUnpin: (messageId: string) => void;
  onClose: () => void;
}> = ({ title, pinnedMessages, onJumpToMessage, onUnpin, onClose }) => {
  const [query, setQuery] = useState('');
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return pinnedMessages;
    return pinnedMessages.filter(
      (m) =>
        m.authorName.toLowerCase().includes(q) ||
        summarizeMessageForSearch(m.content).toLowerCase().includes(q)
    );
  }, [pinnedMessages, query]);

  return (
    <div className="fixed inset-0 z-[115] flex justify-end bg-[#0B0D14]/45 backdrop-blur-[1px]">
      <div className="flex h-full w-full max-w-sm flex-col border-l-2 border-[#11131C] bg-white shadow-2xl dark:border-[#323958] dark:bg-[#171B2B]">
        <div className="flex items-center justify-between border-b-2 border-[#11131C]/10 px-4 py-3 dark:border-white/10">
          <div className="flex items-center gap-2">
            <Pin className="h-4 w-4 text-[#F59E0B]" />
            <div>
              <h3 className="font-display text-sm font-extrabold text-[#11131C] dark:text-white">
                Pinned Messages
              </h3>
              <p className="text-[11px] font-semibold text-[#64748B]">
                {title} · {pinnedMessages.length} pinned
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-lg p-1 text-[#64748B] hover:bg-black/5 dark:hover:bg-white/10"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-3">
          <div className="relative">
            <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-[#64748B]" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search pinned messages or authors..."
              className="w-full rounded-xl border-2 border-[#11131C]/15 bg-[#F8F9FF] py-2 pl-8 pr-3 text-xs font-semibold outline-none focus:border-[#4B55F6] dark:border-[#323958] dark:bg-[#111524] dark:text-white"
            />
          </div>
        </div>

        <div className="flex-1 space-y-2 overflow-y-auto px-3 pb-4">
          {filtered.map((msg) => {
            const parsed = parseRichMessage(msg.content);
            return (
              <div
                key={msg.id}
                className="rounded-xl border-2 border-[#11131C]/15 bg-[#F8F9FF] p-3 dark:border-white/10 dark:bg-[#111524]"
              >
                <div className="mb-1.5 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <img
                      src={msg.authorAvatar}
                      alt={msg.authorName}
                      className="h-6 w-6 rounded-full border border-[#11131C]/20 object-cover"
                    />
                    <span className="text-xs font-extrabold text-[#11131C] dark:text-white">
                      {msg.authorName}
                    </span>
                    <span className="text-[10px] font-semibold text-[#64748B]">
                      {msg.timestampLabel}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onUnpin(msg.id)}
                    title="Unpin"
                    className="cursor-pointer rounded p-1 text-[#64748B] hover:text-[#F43F5E]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
                <p className="line-clamp-3 text-xs text-[#334155] dark:text-[#CBD5E1]">
                  {parsed.body || summarizeMessageForSearch(msg.content) || 'Rich message'}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    onJumpToMessage(msg.id);
                    onClose();
                  }}
                  className="mt-2 inline-flex cursor-pointer items-center gap-1 rounded-lg bg-[#4B55F6]/15 px-2.5 py-1 text-[11px] font-bold text-[#4B55F6] hover:bg-[#4B55F6]/25 dark:text-[#A5B4FC]"
                >
                  Jump to message →
                </button>
              </div>
            );
          })}
          {filtered.length === 0 && (
            <div className="flex flex-col items-center justify-center py-12 text-center text-[#64748B]">
              <Pin className="mb-2 h-7 w-7 opacity-40" />
              <p className="text-xs font-bold">No pinned messages yet.</p>
              <p className="mt-1 text-[11px]">Hover any message and click Pin to save it here.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// 7. SCHEDULED MESSAGES MODAL & QUEUE
// ============================================================================

export const ScheduledMessagesModal: React.FC<{
  targetType: 'channel' | 'dm';
  serverId?: string;
  channelId?: string;
  peerUid?: string;
  targetLabel: string;
  initialBody?: string;
  onSendNow: (item: ScheduledMessageItem) => void;
  onClose: () => void;
}> = ({
  targetType,
  serverId,
  channelId,
  peerUid,
  targetLabel,
  initialBody = '',
  onSendNow,
  onClose,
}) => {
  const [body, setBody] = useState(initialBody);
  const [whenValue, setWhenValue] = useState(() => {
    const d = new Date(Date.now() + 15 * 60 * 1000);
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  });
  const [, setTick] = useState(0);

  useEffect(() => subscribeCommunityStore(() => setTick((n) => n + 1)), []);
  const queued = getScheduledMessages();

  const handleSchedule = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = body.trim();
    const ts = new Date(whenValue).getTime();
    if (!clean || !Number.isFinite(ts)) return;
    addScheduledMessage({
      targetType,
      serverId,
      channelId,
      peerUid,
      targetLabel,
      body: clean,
      sendAtMs: Math.max(Date.now() + 5000, ts),
    });
    setBody('');
  };

  return (
    <div className="fixed inset-0 z-[120] flex items-center justify-center bg-[#0B0D14]/65 p-4 backdrop-blur-xs">
      <div className="ink-card flex max-h-[85vh] w-full max-w-lg flex-col rounded-2xl bg-white p-5 dark:bg-[#171B2B]">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="flex items-center gap-2 font-display text-lg font-extrabold text-[#11131C] dark:text-white">
            <CalendarClock className="h-5 w-5 text-[#4B55F6]" />
            Scheduled Messages
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-lg p-1 text-[#64748B] hover:bg-black/5 dark:hover:bg-white/10"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSchedule} className="mb-4 space-y-2.5 rounded-xl border-2 border-[#11131C]/15 bg-[#F8F9FF] p-3 dark:border-white/10 dark:bg-[#111524]">
          <p className="text-[11px] font-bold text-[#4B55F6]">Queue for {targetLabel}</p>
          <textarea
            rows={2}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="Write announcement or reminder..."
            required
            className="w-full rounded-xl border-2 border-[#11131C]/15 bg-white px-3 py-2 text-xs font-semibold outline-none focus:border-[#4B55F6] dark:border-[#323958] dark:bg-[#171B2B] dark:text-white"
          />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <input
              type="datetime-local"
              value={whenValue}
              onChange={(e) => setWhenValue(e.target.value)}
              required
              className="rounded-xl border-2 border-[#11131C]/15 bg-white px-2.5 py-1.5 text-xs font-bold dark:border-[#323958] dark:bg-[#171B2B] dark:text-white"
            />
            <button
              type="submit"
              className="ink-btn inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#4B55F6] px-3.5 py-1.5 text-xs font-extrabold text-white"
            >
              <Clock className="h-3.5 w-3.5" />
              Schedule
            </button>
          </div>
        </form>

        <h4 className="mb-2 text-[11px] font-extrabold uppercase tracking-wider text-[#64748B]">
          Pending Queue ({queued.length})
        </h4>
        <div className="flex-1 space-y-2 overflow-y-auto pr-1">
          {queued.map((item) => (
            <div
              key={item.id}
              className="flex items-start justify-between gap-2 rounded-xl border border-[#11131C]/15 bg-[#F8F9FF] p-3 text-xs dark:border-white/10 dark:bg-[#111524]"
            >
              <div className="min-w-0 flex-1">
                <p className="font-extrabold text-[#11131C] dark:text-white">{item.targetLabel}</p>
                <p className="mt-0.5 line-clamp-2 text-[#475569] dark:text-[#CBD5E1]">{item.body}</p>
                <p className="mt-1 font-mono text-[10px] font-bold text-[#4B55F6]">
                  {new Date(item.sendAtMs).toLocaleString()}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-1">
                <button
                  type="button"
                  onClick={() => onSendNow(item)}
                  className="cursor-pointer rounded-lg bg-[#48E58B]/20 px-2 py-1 text-[10px] font-extrabold text-[#047857] hover:bg-[#48E58B]/35 dark:text-[#48E58B]"
                >
                  Send Now
                </button>
                <button
                  type="button"
                  onClick={() => removeScheduledMessage(item.id)}
                  className="cursor-pointer rounded-lg p-1 text-[#F43F5E] hover:bg-[#F43F5E]/10"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
          {queued.length === 0 && (
            <p className="py-6 text-center text-xs font-semibold text-[#64748B]">
              No scheduled messages queued right now.
            </p>
          )}
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// 8. RICH WELCOME BOT CARD
// ============================================================================

export const WelcomeCardBanner: React.FC<{ card: WelcomeCardPayload }> = ({ card }) => (
  <div
    className="my-2 w-full max-w-[460px] overflow-hidden rounded-2xl border-2 border-[#11131C] bg-white shadow-[3px_3px_0_#11131C] dark:border-[#323958] dark:bg-[#191E31]"
  >
    <div
      className="flex items-center gap-3 px-4 py-3 text-white"
      style={{ background: `linear-gradient(135deg, ${card.accentColor} 0%, #1E1B4B 100%)` }}
    >
      <span className="flex h-10 w-10 items-center justify-center rounded-xl border-2 border-white/30 bg-white/15">
        <Sparkles className="h-5 w-5" />
      </span>
      <div>
        <p className="text-[10px] font-extrabold uppercase tracking-widest text-white/80">
          {card.serverName} · Welcome Bot
        </p>
        <h4 className="font-display text-base font-extrabold">{card.title}</h4>
      </div>
    </div>
    <div className="p-4">
      <p className="text-xs leading-relaxed text-[#334155] dark:text-[#CBD5E1]">{card.message}</p>
      {card.tips.length > 0 && (
        <ul className="mt-3 space-y-1.5">
          {card.tips.map((tip, i) => (
            <li
              key={i}
              className="flex items-center gap-2 rounded-lg bg-[#F8F9FF] px-2.5 py-1.5 text-[11px] font-bold text-[#11131C] dark:bg-[#111524] dark:text-[#E2E8F0]"
            >
              <span
                className="h-2 w-2 shrink-0 rounded-full"
                style={{ backgroundColor: card.accentColor }}
              />
              {tip}
            </li>
          ))}
        </ul>
      )}
    </div>
  </div>
);
