import React, { useCallback, useEffect, useRef, useState } from 'react';
import { RefreshCw, Wifi, WifiOff } from 'lucide-react';

async function checkInternetReachable(): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return false;
  }
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 5000);
  try {
    const res = await fetch('/api/ping', {
      method: 'GET',
      cache: 'no-store',
      signal: controller.signal,
    });
    return res.ok || res.status === 204 || res.status < 500;
  } catch {
    return false;
  } finally {
    window.clearTimeout(timer);
  }
}

export const OfflineBanner: React.FC = () => {
  const [status, setStatus] = useState<'online' | 'offline' | 'recovered'>(
    () => (typeof navigator !== 'undefined' && !navigator.onLine ? 'offline' : 'online')
  );
  const [isRetrying, setIsRetrying] = useState(false);
  const statusRef = useRef(status);
  statusRef.current = status;
  const recoveryTimerRef = useRef<number | null>(null);
  const failureCountRef = useRef(0);

  const runProbe = useCallback(async (forceImmediate = false) => {
    const ok = await checkInternetReachable();
    if (ok) {
      failureCountRef.current = 0;
      if (statusRef.current === 'offline') {
        setStatus('recovered');
        if (recoveryTimerRef.current !== null) {
          window.clearTimeout(recoveryTimerRef.current);
        }
        recoveryTimerRef.current = window.setTimeout(() => {
          setStatus('online');
          recoveryTimerRef.current = null;
        }, 2500);
      }
      return true;
    }

    failureCountRef.current += 1;
    // Show immediately on navigator.onLine=false or manual retry; otherwise require 2 failed probes to avoid transient blips
    if (
      forceImmediate ||
      (typeof navigator !== 'undefined' && !navigator.onLine) ||
      failureCountRef.current >= 2
    ) {
      if (recoveryTimerRef.current !== null) {
        window.clearTimeout(recoveryTimerRef.current);
        recoveryTimerRef.current = null;
      }
      setStatus('offline');
    }
    return false;
  }, []);

  useEffect(() => {
    const handleOffline = () => {
      if (recoveryTimerRef.current !== null) {
        window.clearTimeout(recoveryTimerRef.current);
        recoveryTimerRef.current = null;
      }
      failureCountRef.current = 2;
      setStatus('offline');
    };

    const handleOnline = () => {
      void runProbe(true);
    };

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        void runProbe(false);
      }
    };

    window.addEventListener('offline', handleOffline);
    window.addEventListener('online', handleOnline);
    document.addEventListener('visibilitychange', handleVisibility);

    // Poll faster while offline so recovery is detected quickly
    const pollId = window.setInterval(() => {
      void runProbe(false);
    }, status === 'offline' ? 5000 : 25000);

    return () => {
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('online', handleOnline);
      document.removeEventListener('visibilitychange', handleVisibility);
      window.clearInterval(pollId);
    };
  }, [runProbe, status]);

  useEffect(() => {
    return () => {
      if (recoveryTimerRef.current !== null) {
        window.clearTimeout(recoveryTimerRef.current);
      }
    };
  }, []);

  if (status === 'online') return null;

  const isOffline = status === 'offline';

  return (
    <div
      role="alert"
      aria-live="assertive"
      className={`fixed inset-x-0 top-[var(--vosk-titlebar-h,0px)] z-[120] flex items-center justify-center gap-3 border-b-2 border-[#11131C] px-4 py-2 text-xs font-extrabold shadow-[0_3px_0_#11131C] transition-all duration-200 sm:text-sm ${
        isOffline
          ? 'bg-[#DC2626] text-white'
          : 'bg-[#16A34A] text-white'
      }`}
    >
      {isOffline ? (
        <WifiOff className="h-4 w-4 shrink-0 animate-pulse" />
      ) : (
        <Wifi className="h-4 w-4 shrink-0" />
      )}
      <span className="truncate">
        {isOffline
          ? 'Internet connection failed — trying to reconnect…'
          : 'Back online! Connection restored.'}
      </span>
      {isOffline && (
        <button
          type="button"
          disabled={isRetrying}
          onClick={async () => {
            setIsRetrying(true);
            await runProbe(true);
            setIsRetrying(false);
          }}
          className="vosk-press inline-flex shrink-0 items-center gap-1.5 rounded-lg border-[1.5px] border-[#11131C] bg-white px-2.5 py-1 text-[11px] font-extrabold text-[#11131C] shadow-[1.5px_1.5px_0_#11131C] hover:bg-[#FEE2E2] disabled:opacity-60"
        >
          <RefreshCw
            className={`h-3 w-3 ${isRetrying ? 'animate-spin' : ''}`}
          />
          <span>Retry</span>
        </button>
      )}
    </div>
  );
};
