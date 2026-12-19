import React, { useEffect, useState } from 'react';
import {
  parseCustomEmojiToken,
  toProxiedMediaUrl,
} from '../utils/chatPayloads';

const TWEMOJI_SVG_BASE =
  'https://cdn.jsdelivr.net/gh/jdecked/twemoji@latest/assets/svg';

// Converts a Unicode emoji grapheme to its Twemoji hex filename (lowercase, hyphen-joined).
// Standard Twemoji omits U+FE0F when U+200D (ZWJ) is not present.
export function emojiToTwemojiCodepoint(emoji: string): string {
  const hasZwj = emoji.includes('\u200D');
  const points: string[] = [];
  for (const symbol of emoji) {
    const cp = symbol.codePointAt(0);
    if (cp === undefined) continue;
    if (!hasZwj && cp === 0xfe0f) continue;
    points.push(cp.toString(16));
  }
  return points.join('-');
}

export function getTwemojiUrl(emoji: string): string {
  const cp = emojiToTwemojiCodepoint(emoji);
  return `${TWEMOJI_SVG_BASE}/${cp}.svg`;
}

export const TwemojiIcon: React.FC<{
  emoji: string;
  className?: string;
  alt?: string;
}> = ({ emoji, className = 'h-5 w-5', alt }) => {
  const custom = parseCustomEmojiToken(emoji);
  const [stage, setStage] = useState<'direct' | 'proxy' | 'failed'>('direct');

  useEffect(() => {
    setStage('direct');
  }, [emoji]);

  if (custom) {
    if (stage === 'failed') {
      return (
        <span
          className={`inline-flex items-center justify-center rounded px-1 font-mono text-[11px] font-bold leading-none select-none ${className}`}
          title={`:${custom.name}:`}
          aria-label={alt ?? custom.name}
        >
          :{custom.name}:
        </span>
      );
    }

    const src =
      stage === 'proxy' ? toProxiedMediaUrl(custom.url) : custom.url;

    return (
      <img
        src={src}
        alt={alt ?? `:${custom.name}:`}
        title={`:${custom.name}:`}
        draggable={false}
        loading="lazy"
        referrerPolicy="no-referrer"
        onError={() =>
          setStage((cur) => (cur === 'direct' ? 'proxy' : 'failed'))
        }
        className={`inline-block shrink-0 object-contain select-none ${className}`}
      />
    );
  }

  if (stage === 'failed' || !emoji.trim()) {
    return (
      <span
        className={`inline-flex items-center justify-center leading-none select-none ${className}`}
        aria-label={alt ?? emoji}
      >
        {emoji}
      </span>
    );
  }

  return (
    <img
      src={getTwemojiUrl(emoji)}
      alt={alt ?? emoji}
      draggable={false}
      loading="lazy"
      referrerPolicy="no-referrer"
      onError={() => setStage('failed')}
      className={`inline-block shrink-0 object-contain select-none ${className}`}
    />
  );
};

// Matches custom Super Emoji tokens (`[[ce:name|https://...]]`), regional indicator flag pairs,
// keycaps, or extended pictographic ZWJ/skin-tone sequences.
const EMOJI_SEGMENT_REGEX =
  /(?:\[\[ce:[^|\]]+\|https:\/\/[^\]\s]+\]\]|\p{Regional_Indicator}{2}|[#*0-9]\uFE0F?\u20E3|\p{Extended_Pictographic}(?:\uFE0F|\p{Emoji_Modifier})?(?:\u200D\p{Extended_Pictographic}(?:\uFE0F|\p{Emoji_Modifier})?)*)/gu;

const INLINE_LINK_REGEX =
  /((?:https?:\/\/|www\.)[^\s<>"'`\]]+)/gi;

function buildSafeHref(raw: string): { display: string; href: string; trailing: string } | null {
  const trailingMatch = raw.match(/[.,!?;:)\]}،؛]+$/);
  const trailing = trailingMatch ? trailingMatch[0] : '';
  const display = trailing ? raw.slice(0, -trailing.length) : raw;
  if (!display) return null;
  const candidate = /^https?:\/\//i.test(display) ? display : `https://${display}`;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
    if (!parsed.hostname || !parsed.hostname.includes('.')) return null;
    return { display, href: parsed.toString(), trailing };
  } catch {
    return null;
  }
}

export function renderTextWithBlueLinks(
  text: string,
  keyPrefix = 'lnk'
): React.ReactNode[] {
  const out: React.ReactNode[] = [];
  let cursor = 0;
  let m: RegExpExecArray | null;
  INLINE_LINK_REGEX.lastIndex = 0;

  while ((m = INLINE_LINK_REGEX.exec(text)) !== null) {
    const start = m.index;
    const raw = m[1];
    const info = buildSafeHref(raw);
    if (!info) continue;

    if (start > cursor) {
      out.push(text.slice(cursor, start));
    }

    out.push(
      <a
        key={`${keyPrefix}-${start}`}
        href={info.href}
        target="_blank"
        rel="noopener noreferrer"
        onClick={(e) => e.stopPropagation()}
        className="font-semibold text-[#1D4ED8] underline decoration-[#1D4ED8]/55 underline-offset-2 break-all transition-colors hover:text-[#1E40AF] hover:decoration-current dark:text-[#38BDF8] dark:decoration-[#38BDF8]/55 dark:hover:text-[#7DD3FC]"
      >
        {info.display}
      </a>
    );

    if (info.trailing) {
      out.push(info.trailing);
    }
    cursor = start + raw.length;
  }

  if (cursor < text.length) {
    out.push(text.slice(cursor));
  }
  return out.length > 0 ? out : [text];
}

export const TwemojiText: React.FC<{
  text: string;
  emojiClassName?: string;
  customEmojiClassName?: string;
  linkify?: boolean;
}> = ({
  text,
  emojiClassName = 'inline-block h-[1.25em] w-[1.25em] align-[-0.24em] mx-[0.06em]',
  customEmojiClassName = 'inline-block h-[1.5em] w-[1.5em] align-[-0.34em] mx-[0.08em]',
  linkify = true,
}) => {
  if (!text) return null;

  const trimmed = text.trim();
  const stripped = trimmed.replace(EMOJI_SEGMENT_REGEX, '').trim();
  const allMatches = trimmed.match(EMOJI_SEGMENT_REGEX);
  const isJumboEmojiOnly =
    stripped.length === 0 &&
    allMatches !== null &&
    allMatches.length > 0 &&
    allMatches.length <= 4;

  const nodes: React.ReactNode[] = [];
  let lastIndex = 0;
  EMOJI_SEGMENT_REGEX.lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = EMOJI_SEGMENT_REGEX.exec(text)) !== null) {
    const idx = match.index;
    const token = match[0];
    if (idx > lastIndex) {
      const segment = text.slice(lastIndex, idx);
      if (linkify) {
        nodes.push(...renderTextWithBlueLinks(segment, `tw-lnk-${lastIndex}`));
      } else {
        nodes.push(segment);
      }
    }
    const isCustom = token.startsWith('[[ce:');
    const resolvedClass = isJumboEmojiOnly
      ? isCustom
        ? 'inline-block h-10 w-10 align-middle mx-0.5 my-0.5'
        : 'inline-block h-8 w-8 align-middle mx-0.5 my-0.5'
      : isCustom
      ? customEmojiClassName
      : emojiClassName;

    nodes.push(
      <TwemojiIcon
        key={`tw-${idx}-${token}`}
        emoji={token}
        className={resolvedClass}
      />
    );
    lastIndex = idx + token.length;
  }

  if (lastIndex < text.length) {
    const segment = text.slice(lastIndex);
    if (linkify) {
      nodes.push(...renderTextWithBlueLinks(segment, `tw-lnk-${lastIndex}`));
    } else {
      nodes.push(segment);
    }
  }

  return <>{nodes.length > 0 ? nodes : text}</>;
};
