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
}

export interface ParsedRichMessage {
  replyTo: { authorName: string; snippet: string } | null;
  attachments: ChatAttachment[];
  body: string;
}

const ATT_PREFIX = '[[att:';
const ATT_SUFFIX = ']]';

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

export function parseRichMessage(rawContent: string): ParsedRichMessage {
  const normalized = rawContent.replace(/\r\n/g, '\n');
  const { replyTo, body: afterReply } = parseReplyMessage(normalized);

  const lines = afterReply.split('\n');
  const collectedAttachments: ChatAttachment[] = [];
  const remainingLines: string[] = [];

  for (const line of lines) {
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
    body: collectedAttachments.length > 0 ? remainingLines.join('\n') : afterReply,
  };
}

export function encodeRichMessage(options: {
  replyTo: { authorName: string; content: string } | null;
  attachments?: ChatAttachment[];
  body: string;
}): string {
  const cleanBody = options.body.trim().slice(0, ACCOUNT_LIMITS.MESSAGE_MAX);
  const attachments = options.attachments ?? [];

  if (!cleanBody && attachments.length === 0) return '';

  const segments: string[] = [];

  if (options.replyTo) {
    const parsedTarget = parseRichMessage(options.replyTo.content);
    const targetSnippetBase =
      parsedTarget.body.trim() ||
      (parsedTarget.attachments.length > 0
        ? `[${parsedTarget.attachments[0].name}]`
        : 'Attachment');
    const cleanAuthor =
      options.replyTo.authorName.replace(/[|\]]/g, '').trim().slice(0, 32) ||
      'Member';
    const cleanSnippet = targetSnippetBase
      .replace(/\s+/g, ' ')
      .replace(/[|\]]/g, '')
      .trim()
      .slice(0, 72);
    segments.push(`[[reply:@${cleanAuthor}|${cleanSnippet}]]`);
  }

  if (attachments.length > 0) {
    segments.push(`${ATT_PREFIX}${JSON.stringify(attachments)}${ATT_SUFFIX}`);
  }

  if (cleanBody) {
    segments.push(cleanBody);
  }

  return segments.join('\n');
}

export function summarizeMessageForSearch(rawContent: string): string {
  const parsed = parseRichMessage(rawContent);
  const attNames = parsed.attachments.map((a) => a.name).join(' ');
  return `${parsed.body} ${attNames}`.trim();
}
