import React, { useState } from 'react';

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
  const [failed, setFailed] = useState(false);

  if (failed || !emoji.trim()) {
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
      onError={() => setFailed(true)}
      className={`inline-block shrink-0 object-contain select-none ${className}`}
    />
  );
};

// Matches regional indicator flag pairs, keycaps, or extended pictographic ZWJ/skin-tone sequences
const EMOJI_SEGMENT_REGEX =
  /(?:\p{Regional_Indicator}{2}|[#*0-9]\uFE0F?\u20E3|\p{Extended_Pictographic}(?:\uFE0F|\p{Emoji_Modifier})?(?:\u200D\p{Extended_Pictographic}(?:\uFE0F|\p{Emoji_Modifier})?)*)/gu;

export const TwemojiText: React.FC<{
  text: string;
  emojiClassName?: string;
}> = ({
  text,
  emojiClassName = 'inline-block h-[1.25em] w-[1.25em] align-[-0.24em] mx-[0.06em]',
}) => {
  if (!text) return null;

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
    nodes.push(
      <TwemojiIcon
        key={`tw-${idx}-${token}`}
        emoji={token}
        className={emojiClassName}
      />
    );
    lastIndex = idx + token.length;
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
  }

  return <>{nodes.length > 0 ? nodes : text}</>;
};
