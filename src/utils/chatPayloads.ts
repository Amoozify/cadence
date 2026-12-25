import { ACCOUNT_LIMITS, parseReplyMessage } from './onboardingValidation';

export type AttachmentKind =
  | 'image'
  | 'gif'
  | 'video'
  | 'audio'
  | 'text'
  | 'file'
  | 'sticker';

export interface ChatAttachment {
  id: string;
  name: string;
  mime: string;
  size: number;
  kind: AttachmentKind;
  url: string;
  previewText?: string;
  spoiler?: boolean;
}

export interface VoiceNotePayload {
  id: string;
  durationSec: number;
  waveform: number[];
  url: string;
  mime: string;
}

export interface PollOptionPayload {
  id: string;
  text: string;
}

export interface PollPayload {
  id: string;
  question: string;
  options: PollOptionPayload[];
  multiSelect: boolean;
  expiresAtMs: number;
  createdAtMs: number;
}

export interface ForwardedMetaPayload {
  originalAuthor: string;
  originalSource: string;
  originalMessageId?: string;
  snippet?: string;
}

export interface WelcomeCardPayload {
  serverName: string;
  title: string;
  message: string;
  accentColor: string;
  tips: string[];
  memberName?: string;
  memberAvatar?: string;
}

export interface VcoinGiftReceiptPayload {
  id: string;
  amount: number;
  toName: string;
  note?: string;
  giftKind?: 'vcoin' | 'decoration' | 'voskplus';
  decorationId?: string;
  decorationName?: string;
  voskPlusTier?: 'basic' | 'plus';
  voskPlusBilling?: 'monthly' | 'yearly';
}

export interface MusicSharePayload {
  id: string;
  title: string;
  artist: string;
  genre?: string;
  album?: string;
  durationSec: number;
  artworkUrl: string;
  streamUrl: string;
  source: 'audius' | 'itunes' | 'radio';
  isPreview?: boolean;
  isLive?: boolean;
  externalUrl?: string;
  note?: string;
}

export interface ReelSharePayload {
  id: string;
  kind: 'sound' | 'clip' | 'server' | 'user_drop';
  creatorHandle: string;
  creatorName: string;
  creatorAccent?: string;
  caption: string;
  mediaUrl: string;
  posterUrl?: string;
  mediaKind: 'image' | 'video' | 'audio_stage' | 'server_stage';
  note?: string;
}

export interface MovieSharePayload {
  id: string;
  type: 'movie' | 'series';
  title: string;
  year?: string;
  genres?: string[];
  imdbRating?: number | null;
  runtime?: string;
  posterUrl: string;
  backdropUrl?: string;
  description?: string;
  badge?: string | null;
  note?: string;
}

export interface ParsedRichMessage {
  replyTo: { authorName: string; messageId?: string; snippet: string } | null;
  attachments: ChatAttachment[];
  giftReceipt: VcoinGiftReceiptPayload | null;
  musicShare: MusicSharePayload | null;
  reelShare: ReelSharePayload | null;
  movieShare: MovieSharePayload | null;
  voiceNote: VoiceNotePayload | null;
  poll: PollPayload | null;
  forwarded: ForwardedMetaPayload | null;
  welcomeCard: WelcomeCardPayload | null;
  body: string;
  isEdited: boolean;
}

const ATT_PREFIX = '[[att:';
const ATT_SUFFIX = ']]';
const GIFT_PREFIX = '[[vcoin_gift:';
const GIFT_SUFFIX = ']]';
const MUSIC_PREFIX = '[[music_share:';
const MUSIC_SUFFIX = ']]';
const REEL_PREFIX = '[[reel_share:';
const REEL_SUFFIX = ']]';
const MOVIE_PREFIX = '[[movie_share:';
const MOVIE_SUFFIX = ']]';
const VOICE_NOTE_PREFIX = '[[voice_note:';
const VOICE_NOTE_SUFFIX = ']]';
const POLL_PREFIX = '[[poll:';
const POLL_SUFFIX = ']]';
const FORWARDED_PREFIX = '[[forwarded:';
const FORWARDED_SUFFIX = ']]';
const WELCOME_PREFIX = '[[welcome_card:';
const WELCOME_SUFFIX = ']]';
const EDITED_MARKER = '[[edited]]';

const TEXT_EXTENSIONS = new Set([
  'txt',
  'md',
  'markdown',
  'json',
  'csv',
  'tsv',
  'log',
  'xml',
  'yaml',
  'yml',
  'ini',
  'conf',
  'cfg',
  'env',
  'sql',
  'ts',
  'tsx',
  'js',
  'jsx',
  'mjs',
  'cjs',
  'py',
  'java',
  'c',
  'cpp',
  'h',
  'cs',
  'go',
  'rs',
  'rb',
  'php',
  'html',
  'htm',
  'css',
  'scss',
  'sh',
  'bat',
  'ps1',
  'toml',
]);

const VIDEO_EXTENSIONS = new Set(['mp4', 'webm', 'mov', 'mkv', 'm4v', 'avi', 'ogv']);
const AUDIO_EXTENSIONS = new Set(['mp3', 'wav', 'ogg', 'm4a', 'aac', 'flac', 'opus']);
const IMAGE_EXTENSIONS = new Set([
  'png',
  'jpg',
  'jpeg',
  'webp',
  'bmp',
  'svg',
  'avif',
  'ico',
  'heic',
]);

export function getFileExtension(fileName: string): string {
  const parts = fileName.toLowerCase().trim().split('.');
  return parts.length > 1 ? parts.pop() ?? '' : '';
}

export function detectAttachmentKind(fileName: string, mimeType: string): AttachmentKind {
  const mime = (mimeType || '').toLowerCase();
  const ext = getFileExtension(fileName);

  if (mime === 'image/gif' || ext === 'gif') return 'gif';
  if (mime.startsWith('image/') || IMAGE_EXTENSIONS.has(ext)) return 'image';
  if (mime.startsWith('video/') || VIDEO_EXTENSIONS.has(ext)) return 'video';
  if (mime.startsWith('audio/') || AUDIO_EXTENSIONS.has(ext)) return 'audio';
  if (
    mime.startsWith('text/') ||
    mime === 'application/json' ||
    mime === 'application/xml' ||
    mime === 'application/javascript' ||
    TEXT_EXTENSIONS.has(ext)
  ) {
    return 'text';
  }
  return 'file';
}

export function isTextPreviewable(fileName: string, mimeType: string): boolean {
  return detectAttachmentKind(fileName, mimeType) === 'text';
}

export function isProxiedGifCdnUrl(rawUrl: string): boolean {
  return /^https:\/\/([a-z0-9-]+\.)?(giphy\.(com|io)|tenor\.com)\//i.test(
    rawUrl.trim()
  );
}

export function isAllowedCustomEmojiUrl(rawUrl: string): boolean {
  return /^https:\/\/([a-z0-9-]+\.)?(emoji\.gg|7tv\.app|frankerfacez\.com|giphy\.(com|io))\//i.test(
    rawUrl.trim()
  );
}

export function encodeCustomEmojiToken(name: string, url: string): string {
  const cleanName =
    name.replace(/[|\]]/g, '').trim().slice(0, 40) || 'emoji';
  const cleanUrl = url.replace(/[\]\s]/g, '').trim();
  return `[[ce:${cleanName}|${cleanUrl}]]`;
}

export function parseCustomEmojiToken(
  token: string
): { name: string; url: string } | null {
  const trimmed = token.trim();
  if (!trimmed.startsWith('[[ce:') || !trimmed.endsWith(']]')) return null;
  const inner = trimmed.slice(5, -2);
  const sepIdx = inner.indexOf('|');
  if (sepIdx <= 0) return null;
  const name = inner.slice(0, sepIdx).trim();
  const url = inner.slice(sepIdx + 1).trim();
  if (!name || !isAllowedCustomEmojiUrl(url)) return null;
  return { name, url };
}

export function extractCustomEmojiTokens(text: string): {
  tokens: Array<{ token: string; name: string; url: string }>;
  cleanText: string;
} {
  const regex = /\[\[ce:([^|\]]+)\|(https:\/\/[^\]\s]+)\]\]/g;
  const tokens: Array<{ token: string; name: string; url: string }> = [];
  const cleanText = text.replace(regex, (full, rawName: string, rawUrl: string) => {
    const url = rawUrl.trim();
    const name = rawName.trim();
    if (!name || !isAllowedCustomEmojiUrl(url)) return full;
    tokens.push({ token: full, name, url });
    return '';
  });
  return { tokens, cleanText: cleanText.replace(/\s{2,}/g, ' ') };
}

export function stripCustomEmojiTokensForDisplay(text: string): string {
  return text.replace(
    /\[\[ce:([^|\]]+)\|(https:\/\/[^\]\s]+)\]\]/g,
    (_m, name: string) => `:${name.trim()}:`
  );
}

export function formatReplySnippetForDisplay(rawSnippet: string): string {
  if (!rawSnippet) return '';
  let text = stripCustomEmojiTokensForDisplay(rawSnippet);
  if (text.includes('[[music_share:')) {
    const titleMatch = text.match(/"title"\s*:\s*"([^"]+)"/);
    const artistMatch = text.match(/"artist"\s*:\s*"([^"]+)"/);
    if (titleMatch?.[1]) {
      return artistMatch?.[1]
        ? `♪ ${titleMatch[1]} — ${artistMatch[1]}`
        : `♪ ${titleMatch[1]}`;
    }
    return '♪ Shared track';
  }
  if (text.includes('[[reel_share:')) {
    const handleMatch = text.match(/"creatorHandle"\s*:\s*"([^"]+)"/);
    return handleMatch?.[1]
      ? `✦ Pulse Drop (@${handleMatch[1]})`
      : '✦ Pulse Drop';
  }
  if (text.includes('[[movie_share:')) {
    const titleMatch = text.match(/"title"\s*:\s*"([^"]+)"/);
    return titleMatch?.[1] ? `🎬 ${titleMatch[1]}` : '🎬 Shared Movie';
  }
  if (text.includes('[[vcoin_gift:')) {
    return 'Vcoin Gift';
  }
  text = text.replace(/\[\[att:[\s\S]*$/, 'Attachment');
  return text;
}

export function toProxiedMediaUrl(rawUrl: string): string {
  return `/api/giphy/media?url=${encodeURIComponent(rawUrl.trim())}`;
}

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

function tryParseAttachmentLine(line: string): ChatAttachment[] | null {
  const trimmed = line.trim();
  if (!trimmed.startsWith(ATT_PREFIX) || !trimmed.endsWith(ATT_SUFFIX)) {
    return null;
  }
  const jsonRaw = trimmed.slice(ATT_PREFIX.length, -ATT_SUFFIX.length);
  try {
    const parsed = JSON.parse(jsonRaw);
    if (!Array.isArray(parsed)) return null;
    return parsed
      .filter(
        (item): item is ChatAttachment =>
          Boolean(item) &&
          typeof item === 'object' &&
          typeof item.url === 'string' &&
          typeof item.name === 'string'
      )
      .map((item) => ({
        id: String(item.id || `att-${Math.random().toString(36).slice(2, 8)}`),
        name: String(item.name),
        mime: String(item.mime || 'application/octet-stream'),
        size: Number(item.size || 0),
        kind: (item.kind || detectAttachmentKind(item.name, item.mime)) as AttachmentKind,
        url: String(item.url),
        previewText:
          typeof item.previewText === 'string' ? item.previewText : undefined,
      }));
  } catch {
    return null;
  }
}

const INLINE_GIFT_REGEX = /\[\[vcoin_gift:(\{[\s\S]*?\})\]\]/;

function parseGiftReceiptJson(jsonRaw: string): VcoinGiftReceiptPayload | null {
  try {
    const parsed = JSON.parse(jsonRaw);
    if (!parsed || typeof parsed !== 'object') return null;
    const amount = Number(parsed.amount);
    if (!Number.isFinite(amount) || amount <= 0) return null;
    const giftKind =
      parsed.giftKind === 'decoration'
        ? 'decoration'
        : parsed.giftKind === 'voskplus'
          ? 'voskplus'
          : 'vcoin';
    return {
      id: String(parsed.id || `gift-${Math.random().toString(36).slice(2, 8)}`),
      amount: Math.floor(amount),
      toName: String(parsed.toName || 'Member'),
      note:
        typeof parsed.note === 'string' && parsed.note.trim()
          ? parsed.note.trim()
          : undefined,
      giftKind,
      decorationId:
        typeof parsed.decorationId === 'string' && parsed.decorationId.trim()
          ? parsed.decorationId.trim()
          : undefined,
      decorationName:
        typeof parsed.decorationName === 'string' &&
        parsed.decorationName.trim()
          ? parsed.decorationName.trim()
          : undefined,
      voskPlusTier:
        parsed.voskPlusTier === 'basic' || parsed.voskPlusTier === 'plus'
          ? parsed.voskPlusTier
          : undefined,
      voskPlusBilling:
        parsed.voskPlusBilling === 'yearly' ||
        parsed.voskPlusBilling === 'monthly'
          ? parsed.voskPlusBilling
          : undefined,
    };
  } catch {
    return null;
  }
}

function tryParseGiftReceiptLine(line: string): VcoinGiftReceiptPayload | null {
  const trimmed = line.trim();
  if (!trimmed.startsWith(GIFT_PREFIX) || !trimmed.endsWith(GIFT_SUFFIX)) {
    return null;
  }
  const jsonRaw = trimmed.slice(GIFT_PREFIX.length, -GIFT_SUFFIX.length);
  return parseGiftReceiptJson(jsonRaw);
}

const INLINE_MUSIC_REGEX = /\[\[music_share:\s*(\{[\s\S]*?\})\s*\]\]/;

function sanitizeHttpUrl(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!/^https?:\/\//i.test(trimmed)) return '';
  return trimmed.slice(0, 600);
}

function parseMusicShareJson(jsonRaw: string): MusicSharePayload | null {
  try {
    const parsed = JSON.parse(jsonRaw);
    if (!parsed || typeof parsed !== 'object') return null;
    const streamUrl = sanitizeHttpUrl(parsed.streamUrl);
    const title = typeof parsed.title === 'string' ? parsed.title.trim().slice(0, 140) : '';
    if (!streamUrl || !title) return null;
    const source: 'audius' | 'itunes' | 'radio' =
      parsed.source === 'itunes'
        ? 'itunes'
        : parsed.source === 'radio'
          ? 'radio'
          : 'audius';
    const durationNum = Number(parsed.durationSec);
    return {
      id:
        typeof parsed.id === 'string' && parsed.id.trim()
          ? parsed.id.trim().slice(0, 120)
          : `music-${Math.random().toString(36).slice(2, 8)}`,
      title,
      artist:
        typeof parsed.artist === 'string' && parsed.artist.trim()
          ? parsed.artist.trim().slice(0, 100)
          : 'Artist',
      genre:
        typeof parsed.genre === 'string' && parsed.genre.trim()
          ? parsed.genre.trim().slice(0, 40)
          : undefined,
      album:
        typeof parsed.album === 'string' && parsed.album.trim()
          ? parsed.album.trim().slice(0, 100)
          : undefined,
      durationSec: Number.isFinite(durationNum) && durationNum > 0 ? Math.round(durationNum) : 0,
      artworkUrl: sanitizeHttpUrl(parsed.artworkUrl),
      streamUrl,
      source,
      isPreview: Boolean(parsed.isPreview),
      isLive: Boolean(parsed.isLive),
      externalUrl: sanitizeHttpUrl(parsed.externalUrl) || undefined,
      note:
        typeof parsed.note === 'string' && parsed.note.trim()
          ? parsed.note.trim().slice(0, 220)
          : undefined,
    };
  } catch {
    return null;
  }
}

function tryParseMusicShareLine(line: string): MusicSharePayload | null {
  const trimmed = line.trim();
  if (!trimmed.startsWith(MUSIC_PREFIX) || !trimmed.endsWith(MUSIC_SUFFIX)) {
    return null;
  }
  const jsonRaw = trimmed.slice(MUSIC_PREFIX.length, -MUSIC_SUFFIX.length);
  return parseMusicShareJson(jsonRaw);
}

const INLINE_REEL_REGEX = /\[\[reel_share:\s*(\{[\s\S]*?\})\s*\]\]/;

function sanitizeMediaOrDataUrl(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (/^https?:\/\//i.test(trimmed)) return trimmed.slice(0, 600);
  if (/^data:(image|video)\//i.test(trimmed) && trimmed.length <= 2_200_000) return trimmed;
  return '';
}

function parseReelShareJson(jsonRaw: string): ReelSharePayload | null {
  try {
    const parsed = JSON.parse(jsonRaw);
    if (!parsed || typeof parsed !== 'object') return null;
    const caption =
      typeof parsed.caption === 'string' ? parsed.caption.trim().slice(0, 220) : '';
    const creatorHandle =
      typeof parsed.creatorHandle === 'string' && parsed.creatorHandle.trim()
        ? parsed.creatorHandle.trim().slice(0, 40)
        : 'creator';
    if (!caption) return null;
    const kind: ReelSharePayload['kind'] =
      parsed.kind === 'sound' || parsed.kind === 'server' || parsed.kind === 'user_drop'
        ? parsed.kind
        : 'clip';
    const mediaKind: ReelSharePayload['mediaKind'] =
      parsed.mediaKind === 'video' ||
      parsed.mediaKind === 'audio_stage' ||
      parsed.mediaKind === 'server_stage'
        ? parsed.mediaKind
        : 'image';
    return {
      id:
        typeof parsed.id === 'string' && parsed.id.trim()
          ? parsed.id.trim().slice(0, 120)
          : `reel-${Math.random().toString(36).slice(2, 8)}`,
      kind,
      creatorHandle,
      creatorName:
        typeof parsed.creatorName === 'string' && parsed.creatorName.trim()
          ? parsed.creatorName.trim().slice(0, 80)
          : creatorHandle,
      creatorAccent:
        typeof parsed.creatorAccent === 'string' && /^#[0-9a-f]{3,8}$/i.test(parsed.creatorAccent)
          ? parsed.creatorAccent
          : '#4B55F6',
      caption,
      mediaUrl: sanitizeMediaOrDataUrl(parsed.mediaUrl),
      posterUrl: sanitizeMediaOrDataUrl(parsed.posterUrl) || undefined,
      mediaKind,
      note:
        typeof parsed.note === 'string' && parsed.note.trim()
          ? parsed.note.trim().slice(0, 220)
          : undefined,
    };
  } catch {
    return null;
  }
}

function tryParseReelShareLine(line: string): ReelSharePayload | null {
  const trimmed = line.trim();
  if (!trimmed.startsWith(REEL_PREFIX) || !trimmed.endsWith(REEL_SUFFIX)) {
    return null;
  }
  const jsonRaw = trimmed.slice(REEL_PREFIX.length, -REEL_SUFFIX.length);
  return parseReelShareJson(jsonRaw);
}

const INLINE_MOVIE_REGEX = /\[\[movie_share:\s*(\{[\s\S]*?\})\s*\]\]/;

function parseMovieShareJson(jsonRaw: string): MovieSharePayload | null {
  try {
    const parsed = JSON.parse(jsonRaw);
    if (!parsed || typeof parsed !== 'object') return null;
    const id = typeof parsed.id === 'string' ? parsed.id.trim().slice(0, 80) : '';
    const title = typeof parsed.title === 'string' ? parsed.title.trim().slice(0, 140) : '';
    const posterUrl = sanitizeHttpUrl(parsed.posterUrl);
    if (!id || !title || !posterUrl) return null;
    const type: 'movie' | 'series' = parsed.type === 'series' ? 'series' : 'movie';
    const genres = Array.isArray(parsed.genres)
      ? parsed.genres
          .filter((g: unknown): g is string => typeof g === 'string' && g.trim().length > 0)
          .slice(0, 4)
      : undefined;
    const ratingRaw = Number(parsed.imdbRating);
    return {
      id,
      type,
      title,
      year:
        typeof parsed.year === 'string' && parsed.year.trim()
          ? parsed.year.trim().slice(0, 12)
          : undefined,
      genres,
      imdbRating:
        parsed.imdbRating !== null && Number.isFinite(ratingRaw) && ratingRaw > 0
          ? Number(ratingRaw.toFixed(1))
          : null,
      runtime:
        typeof parsed.runtime === 'string' && parsed.runtime.trim()
          ? parsed.runtime.trim().slice(0, 40)
          : undefined,
      posterUrl,
      backdropUrl: sanitizeHttpUrl(parsed.backdropUrl) || undefined,
      description:
        typeof parsed.description === 'string' && parsed.description.trim()
          ? parsed.description.trim().slice(0, 260)
          : undefined,
      badge:
        typeof parsed.badge === 'string' && parsed.badge.trim()
          ? parsed.badge.trim().slice(0, 24)
          : null,
      note:
        typeof parsed.note === 'string' && parsed.note.trim()
          ? parsed.note.trim().slice(0, 220)
          : undefined,
    };
  } catch {
    return null;
  }
}

function tryParseMovieShareLine(line: string): MovieSharePayload | null {
  const trimmed = line.trim();
  if (!trimmed.startsWith(MOVIE_PREFIX) || !trimmed.endsWith(MOVIE_SUFFIX)) {
    return null;
  }
  const jsonRaw = trimmed.slice(MOVIE_PREFIX.length, -MOVIE_SUFFIX.length);
  return parseMovieShareJson(jsonRaw);
}

function tryParseJsonLine<T>(
  line: string,
  prefix: string,
  suffix: string,
  validate: (raw: Record<string, unknown>) => T | null
): T | null {
  const trimmed = line.trim();
  if (!trimmed.startsWith(prefix) || !trimmed.endsWith(suffix)) return null;
  try {
    const parsed = JSON.parse(trimmed.slice(prefix.length, -suffix.length));
    if (!parsed || typeof parsed !== 'object') return null;
    return validate(parsed as Record<string, unknown>);
  } catch {
    return null;
  }
}

function validateVoiceNote(raw: Record<string, unknown>): VoiceNotePayload | null {
  const url = typeof raw.url === 'string' ? raw.url.trim() : '';
  if (!url) return null;
  const safeUrl =
    url.startsWith('https://') ||
    url.startsWith('http://') ||
    url.startsWith('data:audio/') ||
    url.startsWith('blob:')
      ? url
      : '';
  if (!safeUrl) return null;
  const waveform = Array.isArray(raw.waveform)
    ? raw.waveform
        .map((n) => Math.max(0.08, Math.min(1, Number(n) || 0.2)))
        .slice(0, 64)
    : [];
  return {
    id: typeof raw.id === 'string' && raw.id.trim() ? raw.id.trim().slice(0, 80) : `vn_${Date.now()}`,
    durationSec: Math.max(0.5, Math.min(600, Number(raw.durationSec) || 1)),
    waveform: waveform.length > 0 ? waveform : [0.2, 0.5, 0.8, 0.4, 0.7, 0.3],
    url: safeUrl,
    mime: typeof raw.mime === 'string' && raw.mime.trim() ? raw.mime.trim().slice(0, 60) : 'audio/webm',
  };
}

function validatePoll(raw: Record<string, unknown>): PollPayload | null {
  const id = typeof raw.id === 'string' ? raw.id.trim().slice(0, 80) : '';
  const question = typeof raw.question === 'string' ? raw.question.trim().slice(0, 220) : '';
  const rawOpts = Array.isArray(raw.options) ? raw.options : [];
  const options: PollOptionPayload[] = rawOpts
    .map((o, idx) => {
      if (!o || typeof o !== 'object') return null;
      const obj = o as Record<string, unknown>;
      const text = typeof obj.text === 'string' ? obj.text.trim().slice(0, 100) : '';
      if (!text) return null;
      const optId =
        typeof obj.id === 'string' && obj.id.trim() ? obj.id.trim().slice(0, 40) : `opt_${idx}`;
      return { id: optId, text };
    })
    .filter((o): o is PollOptionPayload => Boolean(o))
    .slice(0, 10);
  if (!id || !question || options.length < 2) return null;
  const createdAtMs = Number(raw.createdAtMs) || Date.now();
  const expiresAtMs = Number(raw.expiresAtMs) || createdAtMs + 24 * 60 * 60 * 1000;
  return {
    id,
    question,
    options,
    multiSelect: Boolean(raw.multiSelect),
    expiresAtMs,
    createdAtMs,
  };
}

function validateForwarded(raw: Record<string, unknown>): ForwardedMetaPayload | null {
  const originalAuthor =
    typeof raw.originalAuthor === 'string' ? raw.originalAuthor.trim().slice(0, 80) : '';
  const originalSource =
    typeof raw.originalSource === 'string' ? raw.originalSource.trim().slice(0, 100) : '';
  if (!originalAuthor || !originalSource) return null;
  return {
    originalAuthor,
    originalSource,
    originalMessageId:
      typeof raw.originalMessageId === 'string'
        ? raw.originalMessageId.trim().slice(0, 80)
        : undefined,
    snippet:
      typeof raw.snippet === 'string' ? raw.snippet.trim().slice(0, 140) : undefined,
  };
}

function validateWelcomeCard(raw: Record<string, unknown>): WelcomeCardPayload | null {
  const serverName =
    typeof raw.serverName === 'string' ? raw.serverName.trim().slice(0, 80) : '';
  const title = typeof raw.title === 'string' ? raw.title.trim().slice(0, 120) : '';
  const message = typeof raw.message === 'string' ? raw.message.trim().slice(0, 400) : '';
  if (!serverName || !title) return null;
  const tips = Array.isArray(raw.tips)
    ? raw.tips
        .filter((t): t is string => typeof t === 'string' && t.trim().length > 0)
        .map((t) => t.trim().slice(0, 120))
        .slice(0, 5)
    : [];
  return {
    serverName,
    title,
    message,
    accentColor:
      typeof raw.accentColor === 'string' && raw.accentColor.trim()
        ? raw.accentColor.trim().slice(0, 24)
        : '#4B55F6',
    tips,
    memberName:
      typeof raw.memberName === 'string' ? raw.memberName.trim().slice(0, 60) : undefined,
    memberAvatar:
      typeof raw.memberAvatar === 'string' ? sanitizeHttpUrl(raw.memberAvatar) || undefined : undefined,
  };
}

export function parseRichMessage(rawContent: string): ParsedRichMessage {
  const normalized = String(rawContent ?? '').replace(/\r\n/g, '\n');
  const { replyTo, body: afterReply } = parseReplyMessage(normalized);

  const lines = afterReply.split('\n');
  const collectedAttachments: ChatAttachment[] = [];
  const remainingLines: string[] = [];
  let giftReceipt: VcoinGiftReceiptPayload | null = null;
  let musicShare: MusicSharePayload | null = null;
  let reelShare: ReelSharePayload | null = null;
  let movieShare: MovieSharePayload | null = null;
  let voiceNote: VoiceNotePayload | null = null;
  let poll: PollPayload | null = null;
  let forwarded: ForwardedMetaPayload | null = null;
  let welcomeCard: WelcomeCardPayload | null = null;
  let isEdited = false;

  for (const line of lines) {
    if (line.trim() === EDITED_MARKER) {
      isEdited = true;
      continue;
    }

    const parsedVoice = tryParseJsonLine(line, VOICE_NOTE_PREFIX, VOICE_NOTE_SUFFIX, validateVoiceNote);
    if (parsedVoice) {
      voiceNote = parsedVoice;
      continue;
    }

    const parsedPoll = tryParseJsonLine(line, POLL_PREFIX, POLL_SUFFIX, validatePoll);
    if (parsedPoll) {
      poll = parsedPoll;
      continue;
    }

    const parsedFwd = tryParseJsonLine(line, FORWARDED_PREFIX, FORWARDED_SUFFIX, validateForwarded);
    if (parsedFwd) {
      forwarded = parsedFwd;
      continue;
    }

    const parsedWelcome = tryParseJsonLine(line, WELCOME_PREFIX, WELCOME_SUFFIX, validateWelcomeCard);
    if (parsedWelcome) {
      welcomeCard = parsedWelcome;
      continue;
    }

    const parsedGift = tryParseGiftReceiptLine(line);
    if (parsedGift) {
      giftReceipt = parsedGift;
      continue;
    }

    const inlineGiftMatch = line.match(INLINE_GIFT_REGEX);
    if (inlineGiftMatch) {
      const inlineGift = parseGiftReceiptJson(inlineGiftMatch[1]);
      if (inlineGift) {
        giftReceipt = inlineGift;
        const cleanedLine = line.replace(INLINE_GIFT_REGEX, '').trim();
        if (cleanedLine) {
          remainingLines.push(cleanedLine);
        }
        continue;
      }
    }

    const parsedMusic = tryParseMusicShareLine(line);
    if (parsedMusic) {
      musicShare = parsedMusic;
      continue;
    }

    const inlineMusicMatch = line.match(INLINE_MUSIC_REGEX);
    if (inlineMusicMatch) {
      const inlineMusic = parseMusicShareJson(inlineMusicMatch[1]);
      if (inlineMusic) {
        musicShare = inlineMusic;
        const cleanedLine = line.replace(INLINE_MUSIC_REGEX, '').trim();
        if (cleanedLine) {
          remainingLines.push(cleanedLine);
        }
        continue;
      }
    }

    const parsedReel = tryParseReelShareLine(line);
    if (parsedReel) {
      reelShare = parsedReel;
      continue;
    }

    const inlineReelMatch = line.match(INLINE_REEL_REGEX);
    if (inlineReelMatch) {
      const inlineReel = parseReelShareJson(inlineReelMatch[1]);
      if (inlineReel) {
        reelShare = inlineReel;
        const cleanedLine = line.replace(INLINE_REEL_REGEX, '').trim();
        if (cleanedLine) {
          remainingLines.push(cleanedLine);
        }
        continue;
      }
    }

    const parsedMovie = tryParseMovieShareLine(line);
    if (parsedMovie) {
      movieShare = parsedMovie;
      continue;
    }

    const inlineMovieMatch = line.match(INLINE_MOVIE_REGEX);
    if (inlineMovieMatch) {
      const inlineMovie = parseMovieShareJson(inlineMovieMatch[1]);
      if (inlineMovie) {
        movieShare = inlineMovie;
        const cleanedLine = line.replace(INLINE_MOVIE_REGEX, '').trim();
        if (cleanedLine) {
          remainingLines.push(cleanedLine);
        }
        continue;
      }
    }

    const parsed = tryParseAttachmentLine(line);
    if (parsed) {
      collectedAttachments.push(...parsed);
    } else {
      remainingLines.push(line);
    }
  }

  return {
    replyTo,
    attachments: collectedAttachments,
    giftReceipt,
    musicShare,
    reelShare,
    movieShare,
    voiceNote,
    poll,
    forwarded,
    welcomeCard,
    body:
      collectedAttachments.length > 0 ||
      isEdited ||
      Boolean(giftReceipt) ||
      Boolean(musicShare) ||
      Boolean(reelShare) ||
      Boolean(movieShare) ||
      Boolean(voiceNote) ||
      Boolean(poll) ||
      Boolean(forwarded) ||
      Boolean(welcomeCard)
        ? remainingLines.join('\n').trim()
        : afterReply,
    isEdited,
  };
}

export function encodeRichMessage(options: {
  replyTo: { id?: string; authorName: string; content: string } | null;
  attachments?: ChatAttachment[];
  giftReceipt?: VcoinGiftReceiptPayload | null;
  musicShare?: MusicSharePayload | null;
  reelShare?: ReelSharePayload | null;
  movieShare?: MovieSharePayload | null;
  voiceNote?: VoiceNotePayload | null;
  poll?: PollPayload | null;
  forwarded?: ForwardedMetaPayload | null;
  welcomeCard?: WelcomeCardPayload | null;
  body: string;
  edited?: boolean;
}): string {
  const cleanBody = options.body.trim().slice(0, ACCOUNT_LIMITS.MESSAGE_MAX);
  const attachments = options.attachments ?? [];

  if (
    !cleanBody &&
    attachments.length === 0 &&
    !options.giftReceipt &&
    !options.musicShare &&
    !options.reelShare &&
    !options.movieShare &&
    !options.voiceNote &&
    !options.poll &&
    !options.forwarded &&
    !options.welcomeCard
  ) {
    return '';
  }

  const segments: string[] = [];

  if (options.replyTo) {
    const parsedTarget = parseRichMessage(options.replyTo.content);
    const targetSnippetBase =
      stripCustomEmojiTokensForDisplay(parsedTarget.body.trim()) ||
      (parsedTarget.giftReceipt
        ? parsedTarget.giftReceipt.giftKind === 'voskplus'
          ? `Vosk+ Membership Gift`
          : parsedTarget.giftReceipt.giftKind === 'decoration' &&
              parsedTarget.giftReceipt.decorationName
            ? `Avatar Gift (${parsedTarget.giftReceipt.decorationName})`
            : `Vcoin Gift (+${parsedTarget.giftReceipt.amount})`
        : parsedTarget.musicShare
        ? `♪ ${parsedTarget.musicShare.title} — ${parsedTarget.musicShare.artist}`
        : parsedTarget.reelShare
        ? `✦ Pulse Drop (@${parsedTarget.reelShare.creatorHandle})`
        : parsedTarget.movieShare
        ? `🎬 ${parsedTarget.movieShare.title}`
        : parsedTarget.voiceNote
        ? `🎙 Voice Note (${Math.round(parsedTarget.voiceNote.durationSec)}s)`
        : parsedTarget.poll
        ? `📊 Poll: ${parsedTarget.poll.question}`
        : parsedTarget.welcomeCard
        ? `👋 ${parsedTarget.welcomeCard.title}`
        : parsedTarget.attachments.length > 0
        ? `[${parsedTarget.attachments[0].name}]`
        : 'Attachment');
    const cleanAuthor =
      options.replyTo.authorName.replace(/[|\]]/g, '').trim().slice(0, 32) ||
      'Member';
    const cleanId = options.replyTo.id
      ? options.replyTo.id.replace(/[|\]]/g, '').trim().slice(0, 80)
      : '';
    const cleanSnippet = targetSnippetBase
      .replace(/\s+/g, ' ')
      .replace(/[|\]]/g, '')
      .trim()
      .slice(0, 72);
    segments.push(
      `[[reply:@${cleanAuthor}${cleanId ? `|id=${cleanId}` : ''}|${cleanSnippet}]]`
    );
  }

  if (options.edited) {
    segments.push(EDITED_MARKER);
  }

  if (options.forwarded) {
    segments.push(`${FORWARDED_PREFIX}${JSON.stringify(options.forwarded)}${FORWARDED_SUFFIX}`);
  }

  if (options.welcomeCard) {
    segments.push(`${WELCOME_PREFIX}${JSON.stringify(options.welcomeCard)}${WELCOME_SUFFIX}`);
  }

  if (options.voiceNote) {
    segments.push(`${VOICE_NOTE_PREFIX}${JSON.stringify(options.voiceNote)}${VOICE_NOTE_SUFFIX}`);
  }

  if (options.poll) {
    segments.push(`${POLL_PREFIX}${JSON.stringify(options.poll)}${POLL_SUFFIX}`);
  }

  if (options.giftReceipt) {
    segments.push(`${GIFT_PREFIX}${JSON.stringify(options.giftReceipt)}${GIFT_SUFFIX}`);
  }

  if (options.musicShare) {
    segments.push(`${MUSIC_PREFIX}${JSON.stringify(options.musicShare)}${MUSIC_SUFFIX}`);
  }

  if (options.reelShare) {
    segments.push(`${REEL_PREFIX}${JSON.stringify(options.reelShare)}${REEL_SUFFIX}`);
  }

  if (options.movieShare) {
    segments.push(`${MOVIE_PREFIX}${JSON.stringify(options.movieShare)}${MOVIE_SUFFIX}`);
  }

  if (attachments.length > 0) {
    segments.push(`${ATT_PREFIX}${JSON.stringify(attachments)}${ATT_SUFFIX}`);
  }

  if (cleanBody) {
    segments.push(cleanBody);
  }

  return segments.join('\n');
}

export function rebuildEditedMessageContent(
  rawContent: string,
  nextBody: string
): string {
  const parsed = parseRichMessage(rawContent);
  return encodeRichMessage({
    replyTo: parsed.replyTo
      ? {
          id: parsed.replyTo.messageId,
          authorName: parsed.replyTo.authorName,
          content: parsed.replyTo.snippet,
        }
      : null,
    attachments: parsed.attachments,
    giftReceipt: parsed.giftReceipt,
    musicShare: parsed.musicShare,
    reelShare: parsed.reelShare,
    movieShare: parsed.movieShare,
    voiceNote: parsed.voiceNote,
    poll: parsed.poll,
    forwarded: parsed.forwarded,
    welcomeCard: parsed.welcomeCard,
    body: nextBody,
    edited: true,
  });
}

export function summarizeMessageForSearch(rawContent: string): string {
  const parsed = parseRichMessage(rawContent);
  const attNames = parsed.attachments.map((a) => a.name).join(' ');
  const giftText = parsed.giftReceipt
    ? `Vcoin gift ${parsed.giftReceipt.amount} ${parsed.giftReceipt.decorationName ?? ''} ${parsed.giftReceipt.toName} ${parsed.giftReceipt.note ?? ''}`
    : '';
  const musicText = parsed.musicShare
    ? `music song ${parsed.musicShare.title} ${parsed.musicShare.artist} ${parsed.musicShare.genre ?? ''} ${parsed.musicShare.note ?? ''}`
    : '';
  const reelText = parsed.reelShare
    ? `pulse reel drop ${parsed.reelShare.creatorHandle} ${parsed.reelShare.caption} ${parsed.reelShare.note ?? ''}`
    : '';
  const movieText = parsed.movieShare
    ? `movie series ${parsed.movieShare.title} ${parsed.movieShare.year ?? ''} ${(parsed.movieShare.genres ?? []).join(' ')} ${parsed.movieShare.note ?? ''}`
    : '';
  const voiceText = parsed.voiceNote ? 'voice note audio message' : '';
  const pollText = parsed.poll
    ? `poll ${parsed.poll.question} ${parsed.poll.options.map((o) => o.text).join(' ')}`
    : '';
  const fwdText = parsed.forwarded
    ? `forwarded ${parsed.forwarded.originalAuthor} ${parsed.forwarded.originalSource}`
    : '';
  const welcomeText = parsed.welcomeCard
    ? `welcome ${parsed.welcomeCard.title} ${parsed.welcomeCard.message}`
    : '';
  return `${stripCustomEmojiTokensForDisplay(parsed.body)} ${attNames} ${giftText} ${musicText} ${reelText} ${movieText} ${voiceText} ${pollText} ${fwdText} ${welcomeText}`.trim();
}
