import React, { useState } from 'react';
import { ArcadeGameItem } from '../lib/gamesCatalog';
import { STRIKE_ZONE_ASSETS } from '../lib/strikeZoneConfig';
import { DUSTDOWN_COVER_IMAGE } from '../lib/dustdownConfig';

interface GameCoverArtProps {
  game: ArcadeGameItem;
  className?: string;
}

export const GameCoverArt: React.FC<GameCoverArtProps> = ({
  game,
  className = '',
}) => {
  const [imgFailed, setImgFailed] = useState(false);
  const coverSrc =
    game.id === 'dustdown'
      ? DUSTDOWN_COVER_IMAGE
      : game.id === 'astro'
      ? STRIKE_ZONE_ASSETS.cover
      : null;

  return (
    <div
      className={`relative aspect-[3/4] w-full overflow-hidden rounded-2xl border-2 border-[#11131C] bg-gradient-to-br ${game.gradientClass} shadow-[3px_3px_0px_#11131C] transition-transform duration-150 group-hover:-translate-y-1 dark:border-[#353D5E] dark:shadow-[3px_3px_0px_#06070C] ${className}`}
    >
      {coverSrc && !imgFailed ? (
        <img
          src={coverSrc}
          alt={game.title}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="h-full w-full object-cover object-top transition-transform duration-300 group-hover:scale-105"
        />
      ) : (
        <div className="flex h-full w-full items-center justify-center p-4">
          <div className="h-24 w-24 rounded-full bg-white/15" />
        </div>
      )}

      {/* Contrast bottom scrim */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-[#090B12]/95 via-[#090B12]/50 to-transparent"
      />

      {/* Crisp Title Label */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 p-3 text-center">
        <p className="font-display text-sm font-black tracking-tight text-white drop-shadow-[0_2px_4px_rgba(0,0,0,0.9)]">
          {game.displayLabel}
        </p>
        <p className="mt-0.5 text-[10px] font-bold uppercase tracking-wider text-[#FDE047]">
          {game.modeTag}
        </p>
      </div>
    </div>
  );
};
