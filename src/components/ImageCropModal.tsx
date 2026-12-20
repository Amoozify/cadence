import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Image as ImageIcon, Loader2, RotateCw, X } from 'lucide-react';

interface ImageCropModalProps {
  imageSrc: string;
  title?: string;
  outputSize?: number;
  maxDataUrlBytes?: number;
  onCancel: () => void;
  onApply: (croppedDataUrl: string) => void;
}

export function dataUrlToFile(dataUrl: string, baseName = 'avatar'): File {
  const [header, base64 = ''] = dataUrl.split(',');
  const mimeMatch = header?.match(/data:([^;]+)/i);
  const mime = mimeMatch ? mimeMatch[1] : 'image/webp';
  const ext =
    mime === 'image/png'
      ? 'png'
      : mime === 'image/jpeg'
        ? 'jpg'
        : 'webp';
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new File([bytes], `${baseName}.${ext}`, { type: mime });
}

const MIN_ZOOM = 1;
const MAX_ZOOM = 3.5;

function clamp(val: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, val));
}

function getEffectiveDims(
  naturalWidth: number,
  naturalHeight: number,
  rotDeg: number
): { effW: number; effH: number } {
  const normalized = ((rotDeg % 360) + 360) % 360;
  if (normalized === 90 || normalized === 270) {
    return { effW: naturalHeight, effH: naturalWidth };
  }
  return { effW: naturalWidth, effH: naturalHeight };
}

function computeCropDiameter(viewW: number, viewH: number): number {
  return Math.max(140, Math.min(248, Math.min(viewW, viewH) - 44));
}

export const ImageCropModal: React.FC<ImageCropModalProps> = ({
  imageSrc,
  title = 'Edit Image',
  outputSize = 256,
  maxDataUrlBytes = 44_000,
  onCancel,
  onApply,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const pointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const pinchStartRef = useRef<{ dist: number; zoom: number } | null>(null);
  const viewSizeRef = useRef<{ w: number; h: number }>({ w: 420, h: 300 });

  const [imgLoaded, setImgLoaded] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [applyError, setApplyError] = useState<string | null>(null);
  const [zoom, setZoom] = useState(1);
  const [rotDeg, setRotDeg] = useState(0);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);

  // Keep latest transform values in a ref so ResizeObserver & native wheel never read stale closures
  const stateRef = useRef({ zoom: 1, rotDeg: 0, pan: { x: 0, y: 0 }, imgLoaded: false });
  stateRef.current = { zoom, rotDeg, pan, imgLoaded };

  const clampPanFor = useCallback(
    (
      nextPan: { x: number; y: number },
      nextZoom: number,
      nextRot: number
    ): { x: number; y: number } => {
      const img = imgRef.current;
      if (!img) return { x: 0, y: 0 };
      const { w, h } = viewSizeRef.current;
      const cropD = computeCropDiameter(w, h);
      const { effW, effH } = getEffectiveDims(
        img.naturalWidth || 1,
        img.naturalHeight || 1,
        nextRot
      );
      const baseScale = Math.max(cropD / effW, cropD / effH);
      const scale = baseScale * nextZoom;
      const maxPanX = Math.max(0, (effW * scale - cropD) / 2);
      const maxPanY = Math.max(0, (effH * scale - cropD) / 2);
      return {
        x: clamp(nextPan.x, -maxPanX, maxPanX),
        y: clamp(nextPan.y, -maxPanY, maxPanY),
      };
    },
    []
  );

  // Load image cleanly
  useEffect(() => {
    let active = true;
    imgRef.current = null;
    setImgLoaded(false);
    setLoadError(null);
    setApplyError(null);
    setZoom(1);
    setRotDeg(0);
    setPan({ x: 0, y: 0 });

    const isRemote = /^https?:\/\//i.test(imageSrc);
    const img = new Image();
    if (isRemote) {
      img.crossOrigin = 'anonymous';
    }
    img.onload = () => {
      if (!active) return;
      imgRef.current = img;
      setImgLoaded(true);
    };
    img.onerror = () => {
      if (!active) return;
      setLoadError(
        isRemote
          ? 'Unable to crop this remote image directly. Upload it from your device to crop.'
          : 'Unable to load this image for cropping.'
      );
    };
    img.src = imageSrc;

    return () => {
      active = false;
    };
  }, [imageSrc]);

  // Draw canvas preview
  const drawPreview = useCallback(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const rect = container.getBoundingClientRect();
    const w = Math.max(200, Math.round(rect.width));
    const h = Math.max(200, Math.round(rect.height));
    viewSizeRef.current = { w, h };

    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const targetW = Math.round(w * dpr);
    const targetH = Math.round(h * dpr);
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    // Stage background
    ctx.fillStyle = '#11131C';
    ctx.fillRect(0, 0, w, h);

    const cx = w / 2;
    const cy = h / 2;
    const cropD = computeCropDiameter(w, h);
    const cropR = cropD / 2;

    const img = imgRef.current;
    const cur = stateRef.current;
    if (cur.imgLoaded && img) {
      const { effW, effH } = getEffectiveDims(
        img.naturalWidth || 1,
        img.naturalHeight || 1,
        cur.rotDeg
      );
      const baseScale = Math.max(cropD / effW, cropD / effH);
      const scale = baseScale * cur.zoom;

      ctx.save();
      ctx.translate(cx + cur.pan.x, cy + cur.pan.y);
      ctx.rotate((cur.rotDeg * Math.PI) / 180);
      ctx.scale(scale, scale);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, -img.naturalWidth / 2, -img.naturalHeight / 2);
      ctx.restore();
    }

    // Dark scrim outside the circular crop area (evenodd cutout)
    ctx.save();
    ctx.fillStyle = 'rgba(10, 12, 18, 0.72)';
    ctx.beginPath();
    ctx.rect(0, 0, w, h);
    ctx.arc(cx, cy, cropR, 0, Math.PI * 2, true);
    ctx.fill('evenodd');
    ctx.restore();

    // Subtle dashed square guide showing the rounded-square active server icon corners
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 4]);
    ctx.strokeRect(cx - cropR, cy - cropR, cropD, cropD);
    ctx.restore();

    // Crisp white circle border matching Discord's Edit Image overlay
    ctx.save();
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(cx, cy, cropR, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }, []);

  const drawRef = useRef(drawPreview);
  drawRef.current = drawPreview;

  useEffect(() => {
    drawPreview();
  }, [drawPreview, imgLoaded, pan.x, pan.y, rotDeg, zoom]);

  // Attach ResizeObserver once so dragging never reconnects it
  useEffect(() => {
    const container = containerRef.current;
    if (!container || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => {
      drawRef.current();
      const cur = stateRef.current;
      if (cur.imgLoaded) {
        const clamped = clampPanFor(cur.pan, cur.zoom, cur.rotDeg);
        if (clamped.x !== cur.pan.x || clamped.y !== cur.pan.y) {
          setPan(clamped);
        }
      }
    });
    ro.observe(container);
    return () => ro.disconnect();
  }, [clampPanFor]);

  // Native non-passive wheel listener so zoom never scrolls the page or triggers passive warnings
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const onWheel = (e: WheelEvent) => {
      const cur = stateRef.current;
      if (!cur.imgLoaded) return;
      e.preventDefault();
      const nextZoom = clamp(cur.zoom - e.deltaY * 0.0018, MIN_ZOOM, MAX_ZOOM);
      setZoom(nextZoom);
      setPan((p) => clampPanFor(p, nextZoom, cur.rotDeg));
    };
    canvas.addEventListener('wheel', onWheel, { passive: false });
    return () => canvas.removeEventListener('wheel', onWheel);
  }, [clampPanFor]);

  // Escape key closes the cropper cleanly
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onCancel();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onCancel]);

  const updateZoom = useCallback(
    (nextZoomRaw: number) => {
      const nextZoom = clamp(nextZoomRaw, MIN_ZOOM, MAX_ZOOM);
      const curRot = stateRef.current.rotDeg;
      setZoom(nextZoom);
      setPan((cur) => clampPanFor(cur, nextZoom, curRot));
    },
    [clampPanFor]
  );

  const handleRotate = () => {
    const nextRot = (stateRef.current.rotDeg + 90) % 360;
    const curZoom = stateRef.current.zoom;
    setRotDeg(nextRot);
    setPan((cur) => clampPanFor(cur, curZoom, nextRot));
  };

  const handleReset = () => {
    setZoom(1);
    setRotDeg(0);
    setPan({ x: 0, y: 0 });
    setApplyError(null);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!stateRef.current.imgLoaded) return;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Some browsers/iframes may throw on synthetic pointer capture
    }
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (pointersRef.current.size === 1) {
      setIsDragging(true);
      pinchStartRef.current = null;
    } else if (pointersRef.current.size === 2) {
      const pts = Array.from(pointersRef.current.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      pinchStartRef.current = { dist: Math.max(1, dist), zoom: stateRef.current.zoom };
      setIsDragging(false);
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const prev = pointersRef.current.get(e.pointerId);
    const cur = stateRef.current;
    if (!prev || !cur.imgLoaded) return;

    const dx = e.clientX - prev.x;
    const dy = e.clientY - prev.y;
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (pointersRef.current.size === 2 && pinchStartRef.current) {
      const pts = Array.from(pointersRef.current.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      const nextZoom = clamp(
        pinchStartRef.current.zoom * (dist / pinchStartRef.current.dist),
        MIN_ZOOM,
        MAX_ZOOM
      );
      setZoom(nextZoom);
      setPan((p) => clampPanFor(p, nextZoom, cur.rotDeg));
      return;
    }

    if (pointersRef.current.size === 1) {
      setPan((p) => clampPanFor({ x: p.x + dx, y: p.y + dy }, cur.zoom, cur.rotDeg));
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore release errors
    }
    pointersRef.current.delete(e.pointerId);
    if (pointersRef.current.size < 2) {
      pinchStartRef.current = null;
    }
    if (pointersRef.current.size === 0) {
      setIsDragging(false);
    }
  };

  const handleApply = () => {
    const img = imgRef.current;
    if (!img || !stateRef.current.imgLoaded) return;
    setApplyError(null);

    try {
      const { w, h } = viewSizeRef.current;
      const cropD = computeCropDiameter(w, h);
      const { zoom: curZoom, rotDeg: curRot, pan: curPan } = stateRef.current;
      const { effW, effH } = getEffectiveDims(
        img.naturalWidth || 1,
        img.naturalHeight || 1,
        curRot
      );
      const baseScale = Math.max(cropD / effW, cropD / effH);
      const scale = baseScale * curZoom;

      const renderToDataUrl = (dim: number, mime: string, quality: number): string => {
        const out = document.createElement('canvas');
        out.width = dim;
        out.height = dim;
        const octx = out.getContext('2d');
        if (!octx) {
          throw new Error('Canvas unavailable');
        }
        const ratio = dim / cropD;
        octx.imageSmoothingEnabled = true;
        octx.imageSmoothingQuality = 'high';
        octx.translate(dim / 2 + curPan.x * ratio, dim / 2 + curPan.y * ratio);
        octx.rotate((curRot * Math.PI) / 180);
        octx.scale(scale * ratio, scale * ratio);
        octx.drawImage(img, -img.naturalWidth / 2, -img.naturalHeight / 2);
        return out.toDataURL(mime, quality);
      };

      const attempts: Array<{ dim: number; mime: string; q: number }> = [
        { dim: outputSize, mime: 'image/webp', q: 0.88 },
        { dim: outputSize, mime: 'image/webp', q: 0.76 },
        { dim: outputSize, mime: 'image/webp', q: 0.64 },
        { dim: 192, mime: 'image/webp', q: 0.78 },
        { dim: 192, mime: 'image/jpeg', q: 0.8 },
        { dim: 160, mime: 'image/jpeg', q: 0.72 },
      ];

      let best = renderToDataUrl(attempts[0].dim, attempts[0].mime, attempts[0].q);
      for (const a of attempts) {
        const candidate = renderToDataUrl(a.dim, a.mime, a.q);
        best = candidate;
        if (candidate.length <= maxDataUrlBytes) {
          break;
        }
      }

      onApply(best);
    } catch {
      setApplyError('Could not crop this image. Try uploading a local file instead.');
    }
  };

  const modalContent = (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="image-crop-modal-title"
      className="fixed inset-0 z-[9999] flex items-center justify-center bg-[#090B12]/80 p-3 backdrop-blur-xs sm:p-4"
    >
      <div className="ink-card flex w-full max-w-[460px] flex-col overflow-hidden rounded-2xl bg-[#ECEEFF] dark:bg-[#1E2336]">
        {/* Header */}
        <div className="flex items-center justify-between border-b-2 border-[#11131C]/15 px-5 py-3.5 dark:border-[#323958]">
          <h3
            id="image-crop-modal-title"
            className="font-display text-base font-extrabold text-[#11131C] dark:text-[#F1F4FF]"
          >
            {title}
          </h3>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Close image editor"
            className="flex h-8 w-8 items-center justify-center rounded-lg border-[1.5px] border-[#11131C] bg-white text-[#11131C] hover:bg-[#FFE4E8] dark:border-[#353D5E] dark:bg-[#242A42] dark:text-[#F1F4FF] dark:hover:bg-[#3A1924]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Interactive Crop Stage */}
        <div className="px-5 pt-4">
          <div
            ref={containerRef}
            className="relative h-[260px] w-full overflow-hidden rounded-xl border-2 border-[#11131C] bg-[#11131C] dark:border-[#323958] sm:h-[300px]"
          >
            <canvas
              ref={canvasRef}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              onDoubleClick={handleReset}
              className={`h-full w-full touch-none select-none ${
                imgLoaded
                  ? isDragging
                    ? 'cursor-grabbing'
                    : 'cursor-grab'
                  : 'cursor-default'
              }`}
            />

            {!imgLoaded && !loadError && (
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-[#11131C]/75">
                <Loader2 className="h-6 w-6 animate-spin text-white" />
              </div>
            )}

            {loadError && (
              <div className="absolute inset-0 flex items-center justify-center bg-[#11131C]/92 px-6 text-center text-xs font-bold leading-relaxed text-[#FDA4AF]">
                {loadError}
              </div>
            )}
          </div>

          <p className="mt-2 text-center text-[11px] font-semibold text-[#4B5270] dark:text-[#8E98C2]">
            Drag to reposition · Scroll or slide to zoom
          </p>

          {/* Zoom Slider & Rotate Button */}
          <div className="mt-3 flex items-center gap-3">
            <button
              type="button"
              onClick={() => updateZoom(zoom - 0.15)}
              disabled={!imgLoaded}
              aria-label="Zoom out"
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-[#3B4260] hover:bg-[#D0D6FF] disabled:opacity-40 dark:text-[#B8C1E6] dark:hover:bg-[#2A314C]"
            >
              <ImageIcon className="h-3.5 w-3.5" />
            </button>

            <input
              type="range"
              aria-label="Zoom level"
              min={MIN_ZOOM}
              max={MAX_ZOOM}
              step={0.01}
              value={zoom}
              disabled={!imgLoaded}
              onChange={(e) => updateZoom(Number(e.target.value))}
              className="h-1.5 flex-1 cursor-pointer appearance-none rounded-full bg-[#BFC7FF] accent-[#4B55F6] disabled:opacity-40 dark:bg-[#3A4266]"
            />

            <button
              type="button"
              onClick={() => updateZoom(zoom + 0.15)}
              disabled={!imgLoaded}
              aria-label="Zoom in"
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-[#3B4260] hover:bg-[#D0D6FF] disabled:opacity-40 dark:text-[#B8C1E6] dark:hover:bg-[#2A314C]"
            >
              <ImageIcon className="h-5 w-5" />
            </button>

            <button
              type="button"
              onClick={handleRotate}
              disabled={!imgLoaded}
              aria-label="Rotate 90 degrees"
              title="Rotate 90°"
              className="ml-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border-[1.5px] border-[#11131C]/20 bg-white text-[#11131C] hover:bg-[#D0D6FF] disabled:opacity-40 dark:border-[#353D5E] dark:bg-[#242A42] dark:text-[#F1F4FF] dark:hover:bg-[#2E3654]"
            >
              <RotateCw className="h-4 w-4" />
            </button>
          </div>

          {applyError && (
            <p className="mt-2.5 rounded-lg border border-[#EF4444]/40 bg-[#FEF2F2] px-3 py-1.5 text-center text-xs font-bold text-[#DC2626] dark:bg-[#2A151D] dark:text-[#FF5C77]">
              {applyError}
            </p>
          )}
        </div>

        {/* Footer Actions */}
        <div className="mt-4 flex items-center justify-between border-t-2 border-[#11131C]/15 bg-[#DFE4FF] px-5 py-3.5 dark:border-[#323958] dark:bg-[#171B2A]">
          <button
            type="button"
            onClick={handleReset}
            disabled={!imgLoaded}
            className="text-xs font-extrabold text-[#4B55F6] hover:underline disabled:opacity-40 dark:text-[#8B95FF]"
          >
            Reset
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onCancel}
              className="ink-btn rounded-lg bg-white px-4 py-2 text-xs font-bold text-[#11131C] dark:bg-[#242A42] dark:text-[#F1F4FF]"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleApply}
              disabled={!imgLoaded}
              className="ink-btn rounded-lg bg-[#4B55F6] px-5 py-2 text-xs font-extrabold text-white disabled:opacity-50"
            >
              Apply
            </button>
          </div>
        </div>
      </div>
    </div>
  );

  if (typeof document !== 'undefined') {
    return createPortal(modalContent, document.body);
  }
  return modalContent;
};
