import React, { useEffect, useState } from 'react';
import {
  Bookmark,
  Check,
  Clapperboard,
  Film,
  Play,
  Plus,
  Star,
  Tv,
} from 'lucide-react';
import {
  MovieSummary,
  loadWatchlist,
  toggleWatchlistItem,
} from '../lib/moviesEngine';
import { MovieSharePayload } from '../utils/chatPayloads';
import { TwemojiText } from './Twemoji';

interface MovieShareEmbedProps {
  movie: MovieSharePayload;
  onOpenMovie?: (movie: MovieSharePayload) => void;
}

export const MovieShareEmbed: React.FC<MovieShareEmbedProps> = ({
  movie,
  onOpenMovie,
}) => {
  const [posterFailed, setPosterFailed] = useState(false);
  const [watchlist, setWatchlist] = useState<MovieSummary[]>(() => loadWatchlist());

  useEffect(() => {
    setPosterFailed(false);
  }, [movie.posterUrl]);

  const isSaved = watchlist.some((w) => w.id === movie.id);

  const handleToggleWatchlist = () => {
    const summary: MovieSummary = {
      id: movie.id,
      type: movie.type,
      title: movie.title,
      year: movie.year ?? '',
      description: movie.description ?? '',
      genres: movie.genres ?? [],
      imdbRating: movie.imdbRating ?? null,
      voteCount: 0,
      runtime: movie.runtime ?? '',
      posterUrl: movie.posterUrl,
      posterSmallUrl: movie.posterUrl,
      backdropUrl: movie.backdropUrl || movie.posterUrl,
      logoUrl: '',
      cast: [],
      director: [],
      country: '',
      released: '',
      badge: null,
      trailerIds: [],
    };
    setWatchlist((prev) => toggleWatchlistItem(prev, summary));
  };

  return (
    <div className="group relative mt-2 w-full max-w-[430px] overflow-hidden rounded-2xl border-2 border-[#11131C] bg-[#121628] text-white shadow-[4px_4px_0px_#11131C] dark:border-[#3A4369] dark:shadow-[4px_4px_0px_#05060B]">
      {/* Blurred cinematic backdrop */}
      {(movie.backdropUrl || movie.posterUrl) && !posterFailed && (
        <img
          src={movie.backdropUrl || movie.posterUrl}
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full scale-110 object-cover opacity-30 blur-md transition-transform duration-500 group-hover:scale-125"
        />
      )}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-br from-[#0F1324]/92 via-[#191E3A]/86 to-[#2B1B4D]/92"
      />

      {/* Top Eyebrow Strip */}
      <div className="relative z-10 flex items-center justify-between gap-2 border-b border-white/10 px-3.5 py-2">
        <div className="flex min-w-0 items-center gap-1.5">
          {movie.type === 'series' ? (
            <Tv className="h-3.5 w-3.5 shrink-0 text-[#38BDF8]" />
          ) : (
            <Clapperboard className="h-3.5 w-3.5 shrink-0 text-[#FDE047]" />
          )}
          <span className="truncate font-mono text-[10px] font-black uppercase tracking-wider text-[#FDE047]">
            {movie.type === 'series' ? 'Series Recommendation' : 'Movie Recommendation'}
          </span>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {movie.imdbRating !== null && movie.imdbRating !== undefined && (
            <span className="inline-flex items-center gap-1 rounded-md border-[1.5px] border-[#11131C] bg-[#FDE047] px-1.5 py-0.5 font-mono text-[9px] font-black text-[#11131C] shadow-[1.5px_1.5px_0px_#11131C] tabular-nums">
              <Star className="h-2.5 w-2.5 fill-[#11131C]" />
              {movie.imdbRating.toFixed(1)}
            </span>
          )}
          <span className="rounded-md border-[1.5px] border-[#11131C] bg-[#48E58B] px-1.5 py-0.5 font-mono text-[9px] font-black uppercase text-[#11131C] shadow-[1.5px_1.5px_0px_#11131C]">
            {movie.type === 'series' ? 'SERIES' : 'MOVIE'}
          </span>
        </div>
      </div>

      {/* Main Card Body */}
      <div className="relative z-10 flex gap-3.5 p-3.5">
        {/* Crisp Poster Thumbnail */}
        <button
          type="button"
          onClick={() => onOpenMovie?.(movie)}
          aria-label={`Open ${movie.title}`}
          className="relative aspect-[2/3] w-24 shrink-0 overflow-hidden rounded-xl border-2 border-[#11131C] bg-[#0B0D14] shadow-[3px_3px_0px_#11131C] transition-transform duration-200 hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FDE047]"
        >
          {!posterFailed ? (
            <img
              src={movie.posterUrl}
              alt={movie.title}
              onError={() => setPosterFailed(true)}
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center bg-[#1E243B]">
              <Film className="h-7 w-7 text-[#FDE047]" />
            </div>
          )}
          <span className="absolute inset-0 flex items-center justify-center bg-black/35 opacity-0 transition-opacity group-hover:opacity-100">
            <span className="flex h-8 w-8 items-center justify-center rounded-full border-2 border-[#11131C] bg-[#FDE047] text-[#11131C] shadow-[2px_2px_0px_#11131C]">
              <Play className="ml-0.5 h-3.5 w-3.5 fill-[#11131C]" />
            </span>
          </span>
        </button>

        {/* Info Column */}
        <div className="flex min-w-0 flex-1 flex-col justify-between">
          <div>
            <h4
              dir="auto"
              className="line-clamp-2 font-display text-[15px] font-black leading-snug text-white drop-shadow-[0_2px_0px_#11131C]"
            >
              {movie.title}
            </h4>

            <div className="mt-1 flex flex-wrap items-center gap-1.5 font-mono text-[10px] font-bold text-white/75">
              {movie.year && <span className="tabular-nums">{movie.year}</span>}
              {movie.year && movie.runtime && <span>·</span>}
              {movie.runtime && <span>{movie.runtime}</span>}
            </div>

            {movie.genres && movie.genres.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-1">
                {movie.genres.slice(0, 3).map((g) => (
                  <span
                    key={g}
                    className="rounded-md border border-white/20 bg-white/10 px-1.5 py-0.5 font-display text-[10px] font-extrabold text-white/95 backdrop-blur-sm"
                  >
                    {g}
                  </span>
                ))}
              </div>
            )}

            {movie.description && (
              <p
                dir="auto"
                className="mt-2 line-clamp-2 text-[11px] font-medium leading-relaxed text-white/80"
              >
                {movie.description}
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Optional Recommendation Quote */}
      {movie.note && (
        <div className="relative z-10 px-3.5 pb-2.5">
          <div
            dir="auto"
            className="rounded-xl border border-white/15 bg-black/35 px-3 py-1.5 text-xs font-semibold text-[#FEF9C3]"
          >
            &ldquo;<TwemojiText text={movie.note} />&rdquo;
          </div>
        </div>
      )}

      {/* Footer Actions */}
      <div className="relative z-10 flex items-center justify-between gap-2 border-t border-white/10 bg-black/25 px-3.5 py-2.5">
        <button
          type="button"
          onClick={handleToggleWatchlist}
          className={`ink-btn inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 font-display text-[11px] font-extrabold ${
            isSaved
              ? 'bg-[#48E58B] text-[#11131C]'
              : 'bg-white/15 text-white hover:bg-white/25'
          }`}
        >
          {isSaved ? (
            <>
              <Check className="h-3.5 w-3.5 stroke-[3]" />
              <span>Saved</span>
            </>
          ) : (
            <>
              <Bookmark className="h-3.5 w-3.5 stroke-[2.5]" />
              <span>Watchlist</span>
            </>
          )}
        </button>

        {onOpenMovie && (
          <button
            type="button"
            onClick={() => onOpenMovie(movie)}
            className="ink-btn inline-flex items-center gap-1.5 rounded-xl bg-[#FDE047] px-3.5 py-1.5 font-display text-xs font-black text-[#11131C] hover:bg-[#FEF08A]"
          >
            <Play className="h-3.5 w-3.5 fill-[#11131C]" />
            <span>Open &amp; Watch</span>
          </button>
        )}
      </div>
    </div>
  );
};
