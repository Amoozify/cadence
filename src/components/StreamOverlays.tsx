import React, { useEffect, useRef, useState } from 'react';
import { Eye } from 'lucide-react';
import { MemberPresence } from '../types/voice';
import { StreamQualityStats } from '../lib/voiceWebRtc';
import { DecoratedAvatar } from './AvatarDecorationFrame';

export function formatResolutionTag(height: number): string {
  if (!height || height <= 0) return '';
  if (height >= 2000) return '4K';
  if (height >= 1350) return '1440P';
  if (height >= 980) return '1080P';
  if (height >= 680) return '720P';
  if (height >= 510) return '540P';
  if (height >= 430) return '480P';
  if (height >= 320) return '360P';
  return `${Math.max(144, Math.round(height / 10) * 10)}P`;
}

/**
 * Measures real resolution & FPS from a live <video> element (local or P2P),
 * falling back to WebSocket relay frame stats when relay frames are active.
 */
export function useStreamQualityStats(
  videoRef: React.RefObject<HTMLVideoElement | null>,
  stream: MediaStream | null,
  hasVideoFrames: boolean,
  peerUid?: string,
  subscribeRelayStats?: (
    peerUid: string,
    cb: (stats: StreamQualityStats) => void
  ) => () => void,
  getVideoStats?: (peerUid: string) => Promise<StreamQualityStats | null>
): StreamQualityStats | null {
  const [videoStats, setVideoStats] = useState<StreamQualityStats | null>(null);
  const [relayStats, setRelayStats] = useState<StreamQualityStats | null>(null);

  useEffect(() => {
    if (!peerUid || !subscribeRelayStats) {
      setRelayStats(null);
      return;
    }
    return subscribeRelayStats(peerUid, (next) => {
      setRelayStats((prev) =>
        prev &&
        prev.width === next.width &&
        prev.height === next.height &&
        prev.fps === next.fps
          ? prev
          : next
      );
    });
  }, [peerUid, subscribeRelayStats]);

  useEffect(() => {
    const el = videoRef.current;
    if (!stream || !el) {
      setVideoStats(null);
      return;
    }

    let cancelled = false;
    let rvfcId: number | null = null;
    const frameTimes: number[] = [];

    const readTrackFallback = (): StreamQualityStats | null => {
      const track = stream.getVideoTracks()[0];
      const settings = track?.getSettings?.();
      const width =
        el.videoWidth > 0 ? el.videoWidth : Number(settings?.width ?? 0);
      const height =
        el.videoHeight > 0 ? el.videoHeight : Number(settings?.height ?? 0);
      const rawFps =
        typeof settings?.frameRate === 'number' && settings.frameRate > 0
          ? Math.round(settings.frameRate)
          : 0;
      if (height <= 0 && rawFps <= 0) return null;
      return { width, height, fps: rawFps };
    };

    const computeAndSet = async () => {
      if (cancelled) return;
      if (peerUid && hasVideoFrames && getVideoStats) {
        const rtcStats = await getVideoStats(peerUid);
        if (!cancelled && rtcStats && (rtcStats.height > 0 || rtcStats.fps > 0)) {
          setVideoStats((prev) =>
            prev &&
            prev.width === rtcStats.width &&
            prev.height === rtcStats.height &&
            prev.fps === rtcStats.fps
              ? prev
              : rtcStats
          );
          if (rtcStats.fps > 0) return;
        }
      }
      if (cancelled) return;
      const now = performance.now();
      const cutoff = now - 1500;
      while (frameTimes.length > 0 && frameTimes[0] < cutoff) {
        frameTimes.shift();
      }
      const fallback = readTrackFallback();
      const width = el.videoWidth > 0 ? el.videoWidth : (fallback?.width ?? 0);
      const height =
        el.videoHeight > 0 ? el.videoHeight : (fallback?.height ?? 0);
      let fps = 0;
      if (frameTimes.length >= 2) {
        const spanSec = Math.max(0.25, (now - frameTimes[0]) / 1000);
        fps = Math.max(1, Math.min(120, Math.round((frameTimes.length - 1) / spanSec)));
      } else {
        fps = fallback?.fps ?? 0;
      }
      // On local screen preview, OS capture uses VFR and drops duplicate frames when idle;
      // show the real configured capture rate (e.g. 30FPS) so an idle desktop doesn't read as 6FPS.
      if (!peerUid && fallback && fallback.fps > fps) {
        fps = fallback.fps;
      }
      if (height <= 0 && fps <= 0) return;
      setVideoStats((prev) =>
        prev && prev.width === width && prev.height === height && prev.fps === fps
          ? prev
          : { width, height, fps }
      );
    };

    const rvfcEl = el as HTMLVideoElement & {
      requestVideoFrameCallback?: (cb: () => void) => number;
      cancelVideoFrameCallback?: (id: number) => void;
    };

    if (typeof rvfcEl.requestVideoFrameCallback === 'function') {
      const onFrame = () => {
        if (cancelled) return;
        frameTimes.push(performance.now());
        rvfcId = rvfcEl.requestVideoFrameCallback!(onFrame);
      };
      rvfcId = rvfcEl.requestVideoFrameCallback(onFrame);
    }

    void computeAndSet();
    const timer = window.setInterval(() => {
      void computeAndSet();
    }, 1000);

    return () => {
      cancelled = true;
      window.clearInterval(timer);
      if (rvfcId !== null && typeof rvfcEl.cancelVideoFrameCallback === 'function') {
        try {
          rvfcEl.cancelVideoFrameCallback(rvfcId);
        } catch {
          // Ignore cancel error
        }
      }
    };
  }, [videoRef, stream, hasVideoFrames, peerUid, getVideoStats]);

  if (hasVideoFrames && videoStats && videoStats.height > 0) {
    return videoStats;
  }
  if (relayStats && relayStats.height > 0) {
    return relayStats;
  }
  return videoStats;
}

export const StreamQualityBadge: React.FC<{
  stats: StreamQualityStats | null;
  compact?: boolean;
}> = ({ stats, compact = false }) => {
  const resTag = stats ? formatResolutionTag(stats.height) : '';
  const fpsTag = stats && stats.fps > 0 ? `${stats.fps}FPS` : '';
  const metaText = [resTag, fpsTag].filter(Boolean).join(' ');

  return (
    <span
      className={`inline-flex items-stretch overflow-hidden rounded-full border border-[#11131C] font-extrabold tracking-wide shadow-[1px_1px_0px_#11131C] ${
        compact ? 'text-[9px] leading-none' : 'text-[10px] leading-none'
      }`}
    >
      {metaText && (
        <span
          className={`flex items-center bg-[#2E323B] font-mono text-[#E5E7EB] ${
            compact ? 'px-1.5 py-0.5' : 'px-2 py-1'
          }`}
        >
          {metaText}
        </span>
      )}
      <span
        className={`flex items-center bg-[#DA373C] text-white ${
          compact ? 'px-1.5 py-0.5' : 'px-2 py-1'
        }`}
      >
        LIVE
      </span>
    </span>
  );
};

export const StreamViewersBadge: React.FC<{
  viewers: MemberPresence[];
  compact?: boolean;
  align?: 'left' | 'right';
  onInspectMember?: (member: MemberPresence) => void;
}> = ({ viewers, compact = false, align = 'right', onInspectMember }) => {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (event: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const handleEsc = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [open]);

  const previewViewers = viewers.slice(0, 3);
  const overflow = Math.max(0, viewers.length - previewViewers.length);

  return (
    <div
      ref={rootRef}
      className="relative"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
    >
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setOpen((v) => !v);
        }}
        title={
          viewers.length === 0
            ? 'No one watching yet'
            : `${viewers.length} watching`
        }
        className={`inline-flex items-center gap-1.5 rounded-full border border-[#11131C] bg-[#1A1D29]/90 font-extrabold text-white shadow-[1px_1px_0px_#11131C] transition-colors hover:bg-[#262B3D] ${
          compact ? 'px-1.5 py-0.5 text-[10px]' : 'px-2 py-0.5 text-[11px]'
        }`}
      >
        <Eye className={compact ? 'h-3 w-3 text-[#C7D2FE]' : 'h-3.5 w-3.5 text-[#C7D2FE]'} />
        {previewViewers.length > 0 && (
          <span className="flex items-center -space-x-1.5">
            {previewViewers.map((viewer) => (
              <img
                key={viewer.uid}
                src={viewer.avatar}
                alt={viewer.displayName}
                className={`rounded-full border border-[#11131C] bg-[#2B3048] object-cover ${
                  compact ? 'h-3.5 w-3.5' : 'h-4 w-4'
                }`}
              />
            ))}
            {overflow > 0 && (
              <span
                className={`flex items-center justify-center rounded-full border border-[#11131C] bg-[#363C59] font-mono text-[8px] font-bold text-white ${
                  compact ? 'h-3.5 min-w-[14px] px-0.5' : 'h-4 min-w-[16px] px-1'
                }`}
              >
                +{overflow}
              </span>
            )}
          </span>
        )}
        <span className="font-mono leading-none">{viewers.length}</span>
      </button>

      {open && (
        <div
          onClick={(e) => e.stopPropagation()}
          className={`absolute top-full z-50 mt-1.5 w-56 rounded-xl border-2 border-[#11131C] bg-[#151824] p-2 text-left text-white shadow-[3px_3px_0px_#06070C] ${
            align === 'left' ? 'left-0' : 'right-0'
          }`}
        >
          <div className="mb-1.5 flex items-center justify-between border-b border-[#2A304A] px-1 pb-1 text-[10px] font-extrabold uppercase tracking-wider text-[#9FA9CF]">
            <span className="flex items-center gap-1">
              <Eye className="h-3 w-3" />
              Viewers
            </span>
            <span className="font-mono text-white">{viewers.length}</span>
          </div>
          {viewers.length === 0 ? (
            <p className="px-1 py-2 text-[11px] font-semibold text-[#8E98BC]">
              No one is watching yet
            </p>
          ) : (
            <div className="max-h-48 space-y-1 overflow-y-auto pr-0.5">
              {viewers.map((viewer) => (
                <button
                  key={viewer.uid}
                  type="button"
                  onClick={() => {
                    onInspectMember?.(viewer);
                    setOpen(false);
                  }}
                  className="flex w-full items-center gap-2 rounded-lg px-1.5 py-1 text-left transition-colors hover:bg-[#242940]"
                >
                  <DecoratedAvatar
                    src={viewer.avatar}
                    alt={viewer.displayName}
                    sizeClass="h-6 w-6"
                    decorationId={viewer.isBot ? null : viewer.avatarDecoration}
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-extrabold text-[#F1F4FF]">
                      {viewer.displayName}
                    </p>
                    {viewer.username && (
                      <p className="truncate text-[10px] font-semibold text-[#8E98BC]">
                        @{viewer.username}
                      </p>
                    )}
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
