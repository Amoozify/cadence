import React, { useEffect, useState } from 'react';
import {
  Disc3,
  Heart,
  Loader2,
  Music2,
  Pause,
  Play,
  Radio,
} from 'lucide-react';
import {
  MusicDeckSnapshot,
  MusicTrack,
  formatTrackTime,
  musicDeckEngine,
} from '../lib/musicDeckEngine';
import { MusicSharePayload } from '../utils/chatPayloads';
import { TwemojiText } from './Twemoji';

interface MusicShareEmbedProps {
  track: MusicSharePayload;
  onOpenMusicPlayer?: () => void;
}

function payloadToDeckTrack(share: MusicSharePayload): MusicTrack {
  return {
    id: share.id,
    title: share.title,
    artist: share.artist,
    genre: share.genre || (share.isLive ? 'Radio' : 'Music'),
    album: share.album,
    durationSec: share.durationSec,
    artworkUrl: share.artworkUrl,
    streamUrl: share.streamUrl,
    source: share.source,
    isPreview: share.isPreview,
    isLive: share.isLive,
    externalUrl: share.externalUrl,
  };
}

export const MusicShareEmbed: React.FC<MusicShareEmbedProps> = ({
  track,
  onOpenMusicPlayer,
}) => {
  const [snap, setSnap] = useState<MusicDeckSnapshot>(() =>
    musicDeckEngine.getSnapshot()
  );
  const [artFailed, setArtFailed] = useState(false);

  useEffect(() => {
    return musicDeckEngine.subscribe(setSnap);
  }, []);

  useEffect(() => {
    setArtFailed(false);
  }, [track.artworkUrl]);

  const deckTrack = payloadToDeckTrack(track);
  const isCurrent =
    snap.currentTrack?.id === track.id ||
    snap.currentTrack?.streamUrl === track.streamUrl;
  const isPlaying = isCurrent && snap.isPlaying;
  const isLoading = isCurrent && snap.isLoading;
  const isLiked = snap.likedTracks.some((t) => t.id === track.id);

  const effectiveDuration = isCurrent
    ? snap.duration || track.durationSec
    : track.durationSec;
  const progressPct =
    isCurrent && effectiveDuration > 0 && !track.isLive
      ? Math.min(100, Math.max(0, (snap.currentTime / effectiveDuration) * 100))
      : 0;

  const theme = track.isLive
    ? {
        cardBg:
          'from-[#0F3D3E] via-[#134E4A] to-[#0E7490] dark:from-[#0C2F30] dark:via-[#103D3A] dark:to-[#0C4A6E]',
        badgeBg: 'bg-[#38BDF8] text-[#11131C]',
        badgeText: 'LIVE RADIO',
        accentBar: 'from-[#38BDF8] to-[#48E58B]',
        eyebrow: 'text-[#A5F3FC]',
      }
    : track.isPreview
      ? {
          cardBg:
            'from-[#3B1D5A] via-[#581C87] to-[#9D174D] dark:from-[#2B1442] dark:via-[#3E1361] dark:to-[#6B1237]',
          badgeBg: 'bg-[#FDE047] text-[#11131C]',
          badgeText: '30S PREVIEW',
          accentBar: 'from-[#FDE047] to-[#FF6B9E]',
          eyebrow: 'text-[#FDE68A]',
        }
      : {
          cardBg:
            'from-[#1E245C] via-[#312E81] to-[#4C1D95] dark:from-[#171B42] dark:via-[#242161] dark:to-[#351668]',
          badgeBg: 'bg-[#48E58B] text-[#11131C]',
          badgeText: 'FULL SONG',
          accentBar: 'from-[#48E58B] to-[#38BDF8]',
          eyebrow: 'text-[#BBF7D0]',
        };

  const handleTogglePlay = () => {
    if (isCurrent) {
      musicDeckEngine.togglePlay();
    } else {
      musicDeckEngine.playTrack(deckTrack, [deckTrack]);
    }
  };

  return (
    <div
      className={`group relative mt-2 w-full max-w-[400px] overflow-hidden rounded-2xl border-2 border-[#11131C] bg-gradient-to-br ${theme.cardBg} p-3.5 text-white shadow-[3px_3px_0px_#11131C] dark:border-[#3A4369] dark:shadow-[3px_3px_0px_#05060B]`}
    >
      {/* Subtle decorative vinyl groove corner */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-8 -top-8 h-28 w-28 rounded-full border-[10px] border-white/5"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-10 left-16 h-24 w-24 rounded-full bg-[#48E58B]/10 blur-2xl"
      />

      {/* Top Header Strip */}
      <div className="relative z-10 mb-2.5 flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-1.5">
          {isPlaying ? (
            <span className="flex h-3.5 items-end gap-[2px]" aria-hidden="true">
              <span className="vosk-eq-bar h-3 w-[3px] rounded-full bg-[#48E58B]" style={{ animationDuration: '0.58s' }} />
              <span className="vosk-eq-bar h-3 w-[3px] rounded-full bg-[#FDE047]" style={{ animationDuration: '0.72s', animationDelay: '120ms' }} />
              <span className="vosk-eq-bar h-3 w-[3px] rounded-full bg-[#FF6B9E]" style={{ animationDuration: '0.64s', animationDelay: '220ms' }} />
            </span>
          ) : track.isLive ? (
            <Radio className="h-3.5 w-3.5 shrink-0 text-[#38BDF8]" />
          ) : (
            <Music2 className={`h-3.5 w-3.5 shrink-0 ${theme.eyebrow}`} />
          )}
          <span className={`truncate font-mono text-[10px] font-extrabold tracking-wider uppercase ${theme.eyebrow}`}>
            {isPlaying ? 'Playing now' : 'Track recommendation'}
          </span>
        </div>

        <span
          className={`shrink-0 rounded-md border-[1.5px] border-[#11131C] px-1.5 py-0.5 font-mono text-[9px] font-extrabold tracking-wide shadow-[1.5px_1.5px_0px_#11131C] ${theme.badgeBg}`}
        >
          {theme.badgeText}
        </span>
      </div>

      {/* Main Content Row */}
      <div className="relative z-10 flex items-center gap-3">
        {/* Artwork + Sliding Spinning Vinyl */}
        <button
          type="button"
          onClick={handleTogglePlay}
          aria-label={isPlaying ? `Pause ${track.title}` : `Play ${track.title}`}
          className="relative h-16 w-16 shrink-0 focus-visible:outline-none"
        >
          {/* Peeking Vinyl Disc */}
          <span
            aria-hidden="true"
            className={`absolute top-1 h-14 w-14 rounded-full border-2 border-[#11131C] bg-[#0B0D14] shadow-md transition-transform duration-300 ${
              isPlaying
                ? 'right-[-16px] animate-spin'
                : 'right-[-6px] group-hover:right-[-12px]'
            }`}
            style={{ animationDuration: '4.5s' }}
          >
            <span className="absolute inset-2 rounded-full border border-white/15" />
            <span className="absolute left-1/2 top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border border-[#11131C] bg-[#FDE047]" />
            <span className="absolute left-1/2 top-1/2 h-1.5 w-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#11131C]" />
          </span>

          {/* Square Album Sleeve */}
          <span className="relative z-10 flex h-16 w-16 items-center justify-center overflow-hidden rounded-xl border-2 border-[#11131C] bg-[#161A2B] shadow-[2px_2px_0px_#11131C]">
            {track.artworkUrl && !artFailed ? (
              <img
                src={track.artworkUrl}
                alt={track.title}
                onError={() => setArtFailed(true)}
                className="h-full w-full object-cover"
              />
            ) : track.isLive ? (
              <Radio className="h-7 w-7 text-[#38BDF8]" />
            ) : (
              <Disc3 className="h-7 w-7 text-[#FDE047]" />
            )}
          </span>
        </button>

        {/* Track Info */}
        <div className="min-w-0 flex-1 pl-2">
          <p
            dir="auto"
            className="truncate font-display text-[15px] font-extrabold leading-tight text-white"
          >
            {track.title}
          </p>
          <p
            dir="auto"
            className="mt-0.5 truncate text-xs font-bold text-white/80"
          >
            {track.artist}
          </p>
          <p className="mt-1 truncate font-mono text-[10px] font-bold text-white/60">
            {[
              track.genre,
              track.isLive
                ? '24/7 Live'
                : effectiveDuration > 0
                  ? formatTrackTime(effectiveDuration)
                  : null,
            ]
              .filter(Boolean)
              .join(' · ')}
          </p>
        </div>

        {/* Play / Pause Comic Button */}
        <button
          type="button"
          onClick={handleTogglePlay}
          aria-label={isPlaying ? 'Pause shared song' : 'Play shared song'}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border-2 border-[#11131C] bg-[#48E58B] text-[#11131C] shadow-[2.5px_2.5px_0px_#11131C] transition-transform hover:-translate-y-0.5 active:translate-y-0 active:shadow-none"
        >
          {isLoading ? (
            <Loader2 className="h-5 w-5 animate-spin" />
          ) : isPlaying ? (
            <Pause className="h-5 w-5 fill-current" />
          ) : (
            <Play className="h-5 w-5 fill-current" />
          )}
        </button>
      </div>

      {/* Live Seek Bar when active */}
      {isCurrent && !track.isLive && (
        <div className="relative z-10 mt-3 flex items-center gap-2">
          <span className="w-8 shrink-0 font-mono text-[10px] font-bold text-white/80 tabular-nums">
            {formatTrackTime(snap.currentTime)}
          </span>
          <div className="relative flex h-3.5 flex-1 items-center">
            <div className="h-2 w-full overflow-hidden rounded-full border-[1.5px] border-[#11131C] bg-black/40">
              <div
                className={`h-full bg-gradient-to-r ${theme.accentBar}`}
                style={{ width: `${progressPct}%` }}
              />
            </div>
            <input
              type="range"
              min={0}
              max={Math.max(1, effectiveDuration || 1)}
              step={0.5}
              value={Math.min(snap.currentTime, effectiveDuration || 1)}
              onChange={(e) => musicDeckEngine.seek(Number(e.target.value))}
              aria-label="Seek shared song"
              className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
            />
          </div>
          <span className="w-8 shrink-0 text-right font-mono text-[10px] font-bold text-white/80 tabular-nums">
            {formatTrackTime(effectiveDuration)}
          </span>
        </div>
      )}

      {/* Optional Recommendation Quote */}
      {track.note && (
        <div
          dir="auto"
          className="relative z-10 mt-2.5 rounded-xl border border-white/15 bg-black/25 px-3 py-1.5 text-xs font-semibold text-white/95"
        >
          &ldquo;<TwemojiText text={track.note} />&rdquo;
        </div>
      )}

      {/* Footer Actions */}
      <div className="relative z-10 mt-2.5 flex items-center justify-between gap-2 border-t border-white/10 pt-2">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => musicDeckEngine.toggleLike(deckTrack)}
            className={`inline-flex items-center gap-1 rounded-lg border-[1.5px] px-2 py-1 text-[11px] font-extrabold transition-colors ${
              isLiked
                ? 'border-[#11131C] bg-[#FF6B9E] text-white'
                : 'border-white/15 bg-white/10 text-white/90 hover:bg-white/20'
            }`}
          >
            <Heart className={`h-3 w-3 ${isLiked ? 'fill-current' : ''}`} />
            <span>{isLiked ? 'Liked' : 'Like'}</span>
          </button>

          {onOpenMusicPlayer && (
            <button
              type="button"
              onClick={onOpenMusicPlayer}
              className="inline-flex items-center gap-1 rounded-lg border-[1.5px] border-white/15 bg-white/10 px-2 py-1 text-[11px] font-extrabold text-white/90 transition-colors hover:bg-white/20"
            >
              <Disc3 className="h-3 w-3" />
              <span>Open Player</span>
            </button>
          )}
        </div>

        <span className="font-mono text-[9px] font-bold tracking-wider uppercase text-white/55">
          {track.source === 'audius'
            ? 'Audius'
            : track.source === 'itunes'
              ? 'iTunes'
              : 'Radio'}
        </span>
      </div>
    </div>
  );
};
