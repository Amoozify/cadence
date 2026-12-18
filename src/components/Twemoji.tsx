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

export const TwemojiText: React.FC<{
  text: string;
  emojiClassName?: string;
  customEmojiClassName?: string;
}> = ({
  text,
  emojiClassName = 'inline-block h-[1.25em] w-[1.25em] align-[-0.24em] mx-[0.06em]',
  customEmojiClassName = 'inline-block h-[1.5em] w-[1.5em] align-[-0.34em] mx-[0.08em]',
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
      nodes.push(text.slice(lastIndex, idx));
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
    nodes.push(text.slice(lastIndex));
  }

  return <>{nodes.length > 0 ? nodes : text}</>;
};
