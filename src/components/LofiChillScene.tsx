import React, { useEffect, useRef } from 'react';

const DEFAULT_LOFI_CHILL_VIDEO_SRC =
  '/assets/aistudio/hailuo-03_animate_it-0_873a79f8.mp4';

interface LofiChillSceneProps {
  videoSrc?: string;
  ariaLabel?: string;
}

export const LofiChillScene: React.FC<LofiChillSceneProps> = ({
  videoSrc = DEFAULT_LOFI_CHILL_VIDEO_SRC,
  ariaLabel = 'Chilling 24/7 lofi ambient loop',
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    video.muted = true;
    video.loop = true;
    void video.play().catch(() => undefined);
  }, [videoSrc]);

  return (
    <div className="relative min-h-[280px] flex-1 overflow-hidden rounded-2xl border-2 border-[#11131C] bg-[#11131C] shadow-[4px_4px_0px_#11131C] dark:border-[#353D5E] dark:shadow-[4px_4px_0px_#06070C]">
      <video
        key={videoSrc}
        ref={videoRef}
        src={videoSrc}
        autoPlay
        loop
        muted
        playsInline
        preload="auto"
        disablePictureInPicture
        aria-label={ariaLabel}
        className="absolute inset-0 h-full w-full object-cover select-none"
      />
    </div>
  );
};
