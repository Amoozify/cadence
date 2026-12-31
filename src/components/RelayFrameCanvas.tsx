import React, { useEffect, useRef } from 'react';

interface RelayFrameCanvasProps {
  peerUid?: string;
  relayFrameUrl?: string | null;
  subscribeRelayFrame?: (
    peerUid: string,
    cb: (dataUrl: string) => void
  ) => () => void;
  onHasFrameChange?: (hasFrame: boolean) => void;
  onFrameSizeChange?: (width: number, height: number) => void;
  className?: string;
  ariaLabel?: string;
}

/**
 * Double-buffered relay frame renderer.
 *
 * Repeatedly assigning `img.src = dataUrl` with `decoding="async"` causes Chromium/Electron
 * to clear the previously painted image to transparent/black while decoding the next frame,
 * creating a rapid 10ms black flicker. Decoding offscreen first and blitting atomically onto
 * an opaque `<canvas>` keeps the previous frame visible until the next frame is 100% ready.
 */
export const RelayFrameCanvas: React.FC<RelayFrameCanvasProps> = React.memo(
  ({
    peerUid,
    relayFrameUrl,
    subscribeRelayFrame,
    onHasFrameChange,
    onFrameSizeChange,
    className = '',
    ariaLabel,
  }) => {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const ctxRef = useRef<CanvasRenderingContext2D | null>(null);
    const decodingRef = useRef(false);
    const pendingUrlRef = useRef<string | null>(null);
    const lastDrawnUrlRef = useRef<string | null>(null);
    const lastSizeRef = useRef<{ w: number; h: number }>({ w: 0, h: 0 });
    const hasFrameRef = useRef(false);
    const mountedRef = useRef(true);
    const onHasFrameChangeRef = useRef(onHasFrameChange);
    onHasFrameChangeRef.current = onHasFrameChange;
    const onFrameSizeChangeRef = useRef(onFrameSizeChange);
    onFrameSizeChangeRef.current = onFrameSizeChange;

    const resetCanvas = () => {
      pendingUrlRef.current = null;
      lastDrawnUrlRef.current = null;
      lastSizeRef.current = { w: 0, h: 0 };
      decodingRef.current = false;
      if (hasFrameRef.current) {
        hasFrameRef.current = false;
        onHasFrameChangeRef.current?.(false);
      }
      const canvas = canvasRef.current;
      const ctx = ctxRef.current;
      if (canvas && ctx && canvas.width > 0 && canvas.height > 0) {
        ctx.fillStyle = '#000000';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      }
    };

    const drawDecodedImage = (img: HTMLImageElement, url: string) => {
      const canvas = canvasRef.current;
      if (!canvas || !mountedRef.current) return;
      const w = img.naturalWidth;
      const h = img.naturalHeight;
      if (w <= 0 || h <= 0) return;

      if (!ctxRef.current) {
        ctxRef.current = canvas.getContext('2d', { alpha: false });
      }
      const ctx = ctxRef.current;
      if (!ctx) return;

      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      if (lastSizeRef.current.w !== w || lastSizeRef.current.h !== h) {
        lastSizeRef.current = { w, h };
        onFrameSizeChangeRef.current?.(w, h);
      }
      ctx.drawImage(img, 0, 0, w, h);
      lastDrawnUrlRef.current = url;
      if (!hasFrameRef.current) {
        hasFrameRef.current = true;
        onHasFrameChangeRef.current?.(true);
      }
    };

    const flushDecodeQueue = () => {
      if (decodingRef.current || !mountedRef.current) return;
      const nextUrl = pendingUrlRef.current;
      if (!nextUrl || nextUrl === lastDrawnUrlRef.current) {
        pendingUrlRef.current = null;
        return;
      }
      pendingUrlRef.current = null;
      decodingRef.current = true;

      const loader = new Image();
      let finished = false;
      const finish = (ok: boolean) => {
        if (finished) return;
        finished = true;
        decodingRef.current = false;
        if (ok && mountedRef.current) {
          drawDecodedImage(loader, nextUrl);
        }
        loader.onload = null;
        loader.onerror = null;
        if (pendingUrlRef.current && mountedRef.current) {
          flushDecodeQueue();
        }
      };

      loader.onload = () => {
        if (typeof loader.decode === 'function') {
          void loader
            .decode()
            .then(() => finish(true))
            .catch(() => finish(loader.naturalWidth > 0 && loader.naturalHeight > 0));
        } else {
          finish(true);
        }
      };
      loader.onerror = () => finish(false);
      loader.src = nextUrl;
    };

    const enqueueFrame = (dataUrl: string) => {
      if (!dataUrl || !mountedRef.current) return;
      pendingUrlRef.current = dataUrl;
      if (!decodingRef.current) {
        flushDecodeQueue();
      }
    };

    useEffect(() => {
      mountedRef.current = true;
      return () => {
        mountedRef.current = false;
        pendingUrlRef.current = null;
      };
    }, []);

    useEffect(() => {
      if (!relayFrameUrl) {
        if (!subscribeRelayFrame) {
          resetCanvas();
        }
        return;
      }
      if (!hasFrameRef.current) {
        enqueueFrame(relayFrameUrl);
      }
    }, [peerUid, relayFrameUrl, subscribeRelayFrame]);

    useEffect(() => {
      if (!peerUid || !subscribeRelayFrame) return;
      const unsubscribe = subscribeRelayFrame(peerUid, (dataUrl) => {
        enqueueFrame(dataUrl);
      });
      return () => {
        unsubscribe();
      };
    }, [peerUid, subscribeRelayFrame]);

    return (
      <canvas
        ref={canvasRef}
        role="img"
        aria-label={ariaLabel || 'Screen share stream'}
        className={className}
      />
    );
  }
);

RelayFrameCanvas.displayName = 'RelayFrameCanvas';
