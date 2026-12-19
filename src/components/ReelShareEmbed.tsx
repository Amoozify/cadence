import React from 'react';
import { Compass, Disc3, Play, Users } from 'lucide-react';
import { ReelSharePayload } from '../utils/chatPayloads';

interface ReelShareEmbedProps {
  reel: ReelSharePayload;
  onOpenExplore?: (reelId?: string) => void;
}

export const ReelShareEmbed: React.FC<ReelShareEmbedProps> = ({
  reel,
  onOpenExplore,
}) => {
  const accent = reel.creatorAccent || '#4B55F6';
  const kindLabel =
    reel.kind === 'sound'
      ? 'SOUND DROP'
      : reel.kind === 'server'
        ? 'SERVER SPOTLIGHT'
        : reel.kind === 'user_drop'
          ? 'CREATOR DROP'
          : 'PULSE CLIP';

  return (
    <div className="ink-card mt-1 w-full max-w-[300px] overflow-hidden rounded-2xl bg-[#191D30] text-white dark:bg-[#141726]">
      <div className="flex gap-3 p-2.5">
        {/* Mini 9:16 vertical preview */}
        <button
          type="button"
          onClick={() => onOpenExplore?.(reel.id)}
          className="group relative h-[112px] w-[74px] shrink-0 overflow-hidden rounded-xl border-2 border-[#11131C] bg-[#0B0E18]"
          style={{
            background: !reel.mediaUrl
              ? `linear-gradient(155deg, ${accent} 0%, #171B2A 100%)`
              : undefined,
          }}
          aria-label={`Watch ${reel.caption} in Pulse`}
        >
          {reel.mediaUrl && reel.mediaKind === 'video' ? (
            <video
              src={reel.mediaUrl}
              poster={reel.posterUrl || undefined}
              muted
              playsInline
              className="h-full w-full object-cover"
            />
          ) : reel.mediaUrl ? (
            <img
              src={reel.posterUrl || reel.mediaUrl}
              alt={reel.caption}
              className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-105"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center">
              {reel.kind === 'server' ? (
                <Users className="h-6 w-6 text-white" />
              ) : (
                <Disc3 className="h-6 w-6 text-white" />
              )}
            </div>
          )}
          <div className="absolute inset-0 flex items-center justify-center bg-black/25 transition-colors group-hover:bg-black/40">
            <span className="flex h-8 w-8 items-center justify-center rounded-full border-2 border-[#11131C] bg-[#48E58B] text-[#11131C] shadow-[1.5px_1.5px_0px_#11131C]">
              <Play className="h-3.5 w-3.5 fill-current" />
            </span>
          </div>
        </button>

        {/* Details */}
        <div className="flex min-w-0 flex-1 flex-col justify-between py-0.5">
          <div>
            <span
              className="inline-flex items-center gap-1 rounded-md border border-[#11131C] px-1.5 py-0.5 font-mono text-[9px] font-extrabold tracking-wider text-[#11131C]"
              style={{ backgroundColor: accent === '#4B55F6' ? '#FDE047' : accent }}
            >
              <Compass className="h-2.5 w-2.5" />
              <span>{kindLabel}</span>
            </span>

            <p className="mt-1.5 truncate font-display text-xs font-extrabold text-white">
              @{reel.creatorHandle}
            </p>
            <p
              dir="auto"
              className="mt-0.5 line-clamp-2 text-[11px] font-medium leading-snug text-[#CBD3F2]"
            >
              {reel.caption}
            </p>
          </div>

          <button
            type="button"
            onClick={() => onOpenExplore?.(reel.id)}
            className="mt-2 inline-flex w-fit items-center gap-1 rounded-lg border-[1.5px] border-[#11131C] bg-[#4B55F6] px-2.5 py-1 text-[10px] font-extrabold text-white shadow-[1.5px_1.5px_0px_#06070C] transition-transform hover:-translate-y-0.5"
          >
            <Compass className="h-3 w-3" />
            <span>Open in Pulse</span>
          </button>
        </div>
      </div>

      {reel.note && (
        <div
          dir="auto"
          className="border-t border-white/10 bg-black/25 px-3 py-1.5 text-[11px] font-semibold italic text-[#FDE047]"
        >
          &ldquo;{reel.note}&rdquo;
        </div>
      )}
    </div>
  );
};
