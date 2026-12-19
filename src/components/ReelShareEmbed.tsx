import React, { useEffect, useState } from 'react';
import { Disc3, Play, Users } from 'lucide-react';
import { ReelsIcon } from './ReelsIcon';
import { ReelSharePayload } from '../utils/chatPayloads';
import { pulseStore } from '../lib/pulseEngine';
import { VerifiedBadge } from './OwnerBadge';

interface ReelShareEmbedProps {
  reel: ReelSharePayload;
  onOpenExplore?: (reelId?: string) => void;
}

export const ReelShareEmbed: React.FC<ReelShareEmbedProps> = ({
  reel,
  onOpenExplore,
}) => {
  const [imgFailed, setImgFailed] = useState(false);
  const accent = reel.creatorAccent || '#4B55F6';
  const kindLabel =
    reel.kind === 'sound'
      ? 'SOUND DROP'
      : reel.kind === 'server'
        ? 'SERVER SPOTLIGHT'
        : reel.kind === 'user_drop'
          ? 'CREATOR DROP'
          : 'PULSE CLIP';

  const isVerified = pulseStore.isVerified(reel.creatorHandle);

  useEffect(() => {
    setImgFailed(false);
  }, [reel.mediaUrl, reel.posterUrl]);

  return (
    <div className="mt-1.5 w-full max-w-[272px] overflow-hidden rounded-[24px] border-2 border-[#11131C] bg-[#121420] text-white shadow-[4px_4px_0px_#06070C] transition-transform duration-150 hover:-translate-y-0.5 dark:border-[#353D5E]">
      {/* Tall Vertical Reel Stage (like Instagram Reels / Pulse Feed) */}
      <button
        type="button"
        onClick={() => onOpenExplore?.(reel.id)}
        aria-label={`Watch ${reel.caption} in Pulse`}
        className="group relative block aspect-[9/14] w-full overflow-hidden bg-[#0A0C14] text-left"
        style={{
          background:
            !reel.mediaUrl || imgFailed
              ? `linear-gradient(155deg, ${accent} 0%, #1B2038 58%, #090B12 100%)`
              : undefined,
        }}
      >
        {reel.mediaUrl && reel.mediaKind === 'video' ? (
          <video
            src={reel.mediaUrl}
            poster={reel.posterUrl || undefined}
            muted
            playsInline
            preload="metadata"
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
          />
        ) : reel.mediaUrl && !imgFailed ? (
          <img
            src={reel.posterUrl || reel.mediaUrl}
            alt={reel.caption}
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center pb-14">
            <div className="flex h-20 w-20 items-center justify-center rounded-full border-2 border-[#11131C] bg-white/15 shadow-[3px_3px_0px_#06070C] backdrop-blur-sm">
              {reel.kind === 'server' ? (
                <Users className="h-9 w-9 text-white" />
              ) : (
                <Disc3 className="h-9 w-9 text-[#FDE047]" />
              )}
            </div>
          </div>
        )}

        {/* Top & Bottom Scrim Gradients */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-20 bg-gradient-to-b from-black/75 via-black/30 to-transparent"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-44 bg-gradient-to-t from-black/92 via-black/60 to-transparent"
        />

        {/* Top Overlay Row */}
        <div className="absolute inset-x-3 top-3 flex items-center justify-between gap-2">
          <span
            className="inline-flex items-center gap-1 rounded-lg border-[1.5px] border-[#11131C] px-2 py-0.5 font-mono text-[9.5px] font-extrabold tracking-wider text-[#11131C] shadow-[2px_2px_0px_#06070C]"
            style={{ backgroundColor: accent === '#4B55F6' ? '#FDE047' : accent }}
          >
            <ReelsIcon className="h-3 w-3" />
            <span>{kindLabel}</span>
          </span>

          <span className="inline-flex items-center gap-1 rounded-lg border border-white/20 bg-black/55 px-2 py-0.5 font-mono text-[9px] font-bold tracking-wide text-white/90 backdrop-blur-sm">
            <span>PULSE</span>
          </span>
        </div>

        {/* Center Tactile Play Button */}
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center pb-8">
          <span className="flex h-12 w-12 items-center justify-center rounded-full border-2 border-[#11131C] bg-[#48E58B]/95 text-[#11131C] shadow-[3px_3px_0px_#06070C] transition-transform duration-200 group-hover:scale-110">
            <Play className="ml-0.5 h-5 w-5 fill-current" />
          </span>
        </div>

        {/* Bottom Creator + Caption + CTA */}
        <div className="absolute inset-x-3 bottom-3 space-y-2">
          <div>
            <div className="flex items-center gap-1.5">
              <span className="truncate font-display text-sm font-extrabold text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.85)]">
                @{reel.creatorHandle}
              </span>
              {isVerified && <VerifiedBadge size="xs" />}
            </div>
            {reel.caption && (
              <p
                dir="auto"
                className="mt-1 line-clamp-2 text-xs font-medium leading-snug text-[#F1F4FF]/95 drop-shadow-[0_1px_2px_rgba(0,0,0,0.8)]"
              >
                {reel.caption}
              </p>
            )}
          </div>

          <div className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border-2 border-[#11131C] bg-gradient-to-r from-[#FF6B9E] to-[#FF9F68] px-3 py-2 text-xs font-extrabold text-[#11131C] shadow-[2px_2px_0px_#06070C] transition-transform group-hover:-translate-y-0.5">
            <ReelsIcon className="h-3.5 w-3.5" />
            <span>Open in Pulse</span>
          </div>
        </div>
      </button>

      {reel.note && (
        <div
          dir="auto"
          className="border-t-2 border-[#11131C] bg-[#1A1D2D] px-3.5 py-2 text-xs font-semibold italic text-[#FDE047] dark:border-[#2C334F]"
        >
          &ldquo;{reel.note}&rdquo;
        </div>
      )}
    </div>
  );
};
