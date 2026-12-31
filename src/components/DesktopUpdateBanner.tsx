import React, { useEffect, useState } from 'react';
import { Download, Loader2, RefreshCw, Sparkles, X } from 'lucide-react';

export interface DesktopUpdateStatus {
  state: 'idle' | 'up-to-date' | 'available' | 'downloading' | 'installing' | 'error';
  currentVersion?: string | null;
  version?: string | null;
  name?: string | null;
  size?: number | null;
  url?: string | null;
  isPatch?: boolean;
  progress?: number;
  received?: number;
  total?: number;
  error?: string | null;
  dismissed?: boolean;
}

interface DesktopUpdateBridge {
  isDesktop?: boolean;
  electronMajor?: number | null;
  getVersion?: () => Promise<string>;
  getUpdateStatus?: () => Promise<DesktopUpdateStatus>;
  installUpdate?: (candidate?: {
    url?: string | null;
    version?: string | null;
    name?: string | null;
    size?: number | null;
    isPatch?: boolean;
    electronMajor?: number | null;
  }) => Promise<{ ok: boolean; error?: string }>;
  dismissUpdate?: () => Promise<boolean>;
  onUpdateStatus?: (cb: (status: DesktopUpdateStatus) => void) => () => void;
}

function getUpdateBridge(): DesktopUpdateBridge | null {
  if (typeof window === 'undefined') return null;
  const bridge = (window as unknown as { voskDesktop?: DesktopUpdateBridge })
    .voskDesktop;
  if (!bridge?.isDesktop) return null;
  if (typeof bridge.onUpdateStatus !== 'function') return null;
  return bridge;
}

function parseSemverTuple(raw?: string | null): number[] {
  if (!raw) return [0, 0, 0];
  const cleaned = raw.trim().replace(/^v/i, '').split('-')[0];
  const parts = cleaned.split('.').map((p) => Number.parseInt(p, 10));
  return [parts[0] || 0, parts[1] || 0, parts[2] || 0];
}

function isNewerSemver(candidate?: string | null, current?: string | null): boolean {
  const a = parseSemverTuple(candidate);
  const b = parseSemverTuple(current);
  for (let i = 0; i < 3; i += 1) {
    if (a[i] !== b[i]) return a[i] > b[i];
  }
  return false;
}

function getRunningElectronMajor(bridge: DesktopUpdateBridge | null): number | null {
  if (typeof bridge?.electronMajor === 'number' && bridge.electronMajor > 0) {
    return bridge.electronMajor;
  }
  if (typeof navigator !== 'undefined') {
    const match = navigator.userAgent.match(/Electron\/(\d+)/i);
    if (match) return Number.parseInt(match[1], 10) || null;
  }
  return null;
}

function compareSemverTuples(aRaw?: string | null, bRaw?: string | null): number {
  const a = parseSemverTuple(aRaw);
  const b = parseSemverTuple(bRaw);
  for (let i = 0; i < 3; i += 1) {
    if (a[i] !== b[i]) return a[i] - b[i];
  }
  return 0;
}

function supportsAsarDeltaPatch(version?: string | null): boolean {
  if (!version) return false;
  return compareSemverTuples(version, '1.2.1') >= 0;
}

function formatVersionTag(raw?: string | null): string | null {
  if (!raw || !raw.trim()) return null;
  const clean = raw.trim();
  return clean.startsWith('v') || clean.startsWith('V') ? `v${clean.slice(1)}` : `v${clean}`;
}

export const DesktopUpdateBanner: React.FC = () => {
  const [bridge] = useState<DesktopUpdateBridge | null>(() => getUpdateBridge());
  const [status, setStatus] = useState<DesktopUpdateStatus | null>(null);
  const [currentVersion, setCurrentVersion] = useState<string | null>(null);
  const [localDismissed, setLocalDismissed] = useState(false);
  const [installerUrl, setInstallerUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!bridge) return;
    let mounted = true;
    let resolvedVersion: string | null = null;

    Promise.resolve(bridge.getVersion?.())
      .then((ver) => {
        if (mounted && typeof ver === 'string' && ver.trim()) {
          resolvedVersion = ver.trim();
          setCurrentVersion(resolvedVersion);
        }
      })
      .catch(() => undefined)
      .finally(async () => {
        if (!mounted) return;
        try {
          const initial = await bridge.getUpdateStatus?.();
          if (mounted && initial) {
            if (!resolvedVersion && initial.currentVersion?.trim()) {
              resolvedVersion = initial.currentVersion.trim();
              setCurrentVersion(resolvedVersion);
            }
            if (
              resolvedVersion &&
              initial.state === 'available' &&
              initial.version &&
              !isNewerSemver(initial.version, resolvedVersion)
            ) {
              setStatus({ ...initial, state: 'up-to-date', currentVersion: resolvedVersion });
            } else {
              setStatus(initial);
              if (initial.state === 'available' && !initial.dismissed) {
                setLocalDismissed(false);
              }
            }
          }
        } catch {
          // Ignore initial status read errors
        }

        if (!mounted || !resolvedVersion) return;

        fetch(`/api/desktop/download?meta=1&t=${Date.now()}`, { cache: 'no-store' })
          .then((res) => (res.ok ? res.json() : null))
          .then(
            (
              meta: {
                available?: boolean;
                version?: string | null;
                url?: string | null;
                name?: string | null;
                size?: number | null;
                patchUrl?: string | null;
                patchName?: string | null;
                patchSize?: number | null;
                patchElectronMajor?: number | null;
              } | null
            ) => {
              if (!mounted || !meta?.available || !meta.version || !resolvedVersion) return;
              if (isNewerSemver(meta.version, resolvedVersion)) {
                const runningMajor = getRunningElectronMajor(bridge);
                const canUsePatch =
                  supportsAsarDeltaPatch(resolvedVersion) &&
                  Boolean(meta.patchUrl) &&
                  (!meta.patchElectronMajor ||
                    !runningMajor ||
                    meta.patchElectronMajor === runningMajor);
                const chosenUrl = canUsePatch ? meta.patchUrl : meta.url;
                const chosenName = canUsePatch ? meta.patchName : meta.name;
                const chosenSize = canUsePatch ? meta.patchSize : meta.size;

                setStatus((prev) => {
                  if (
                    prev?.state === 'downloading' ||
                    prev?.state === 'installing' ||
                    prev?.state === 'error'
                  ) {
                    return prev;
                  }
                  if (
                    prev?.state === 'available' &&
                    prev.version &&
                    !isNewerSemver(meta.version, prev.version)
                  ) {
                    return prev;
                  }
                  return {
                    state: 'available',
                    currentVersion: resolvedVersion,
                    version: meta.version,
                    name: chosenName ?? null,
                    size: typeof chosenSize === 'number' ? chosenSize : null,
                    url: chosenUrl ?? null,
                    isPatch: canUsePatch,
                  };
                });
              } else {
                setStatus((prev) =>
                  prev?.state === 'downloading' || prev?.state === 'installing'
                    ? prev
                    : { state: 'up-to-date', currentVersion: resolvedVersion, version: meta.version }
                );
              }
            }
          )
          .catch(() => undefined);
      });

    const unsubscribe = bridge.onUpdateStatus?.((next) => {
      if (!mounted || !next) return;
      const nextCurrent = next.currentVersion?.trim() || resolvedVersion;
      if (next.currentVersion?.trim()) {
        resolvedVersion = next.currentVersion.trim();
        setCurrentVersion(resolvedVersion);
      }
      setStatus((prev) => {
        if (
          next.state === 'available' &&
          nextCurrent &&
          next.version &&
          !isNewerSemver(next.version, nextCurrent)
        ) {
          return { ...next, state: 'up-to-date', currentVersion: nextCurrent };
        }
        if (
          prev?.state === 'available' &&
          prev.version &&
          next.state === 'up-to-date' &&
          (!nextCurrent || isNewerSemver(prev.version, nextCurrent))
        ) {
          return prev;
        }
        if (
          prev?.state === 'available' &&
          prev.version &&
          next.state === 'available' &&
          next.version &&
          isNewerSemver(prev.version, next.version)
        ) {
          return prev;
        }
        return nextCurrent ? { ...next, currentVersion: nextCurrent } : next;
      });
      if (next.state === 'downloading' || next.state === 'installing') {
        setLocalDismissed(false);
      } else if (next.state === 'available' && !next.dismissed) {
        setLocalDismissed(false);
      }
    });

    return () => {
      mounted = false;
      unsubscribe?.();
    };
  }, [bridge]);

  const isVisible =
    Boolean(bridge) &&
    Boolean(status) &&
    !localDismissed &&
    !status?.dismissed &&
    (status?.state === 'available' ||
      status?.state === 'downloading' ||
      status?.state === 'installing' ||
      status?.state === 'error');

  useEffect(() => {
    if (typeof document === 'undefined') return;
    document.documentElement.style.setProperty(
      '--vosk-update-h',
      isVisible ? '44px' : '0px'
    );
    return () => {
      document.documentElement.style.setProperty('--vosk-update-h', '0px');
    };
  }, [isVisible]);

  const isError = status?.state === 'error';

  useEffect(() => {
    if (!isError || installerUrl) return;
    let cancelled = false;
    fetch('/api/desktop/download?meta=1', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { url?: string | null } | null) => {
        if (!cancelled && data?.url && typeof data.url === 'string') {
          setInstallerUrl(data.url);
        }
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [isError, installerUrl]);

  if (!isVisible || !status) return null;

  const isDownloading = status.state === 'downloading';
  const isInstalling = status.state === 'installing';
  const isHelperError = Boolean(
    isError && status.error && /helper/i.test(status.error)
  );
  const progress = Math.max(0, Math.min(100, Math.round(status.progress ?? 0)));
  const effectiveCurrent = status.currentVersion || currentVersion;
  const currentTag = formatVersionTag(effectiveCurrent);
  const targetTag = formatVersionTag(status.version);
  const versionLabel =
    currentTag && targetTag && currentTag !== targetTag
      ? `${currentTag} → ${targetTag}`
      : targetTag;

  const fallbackExeUrl =
    installerUrl ||
    (status.url && /\.exe(\?|$)/i.test(status.url) ? status.url : null) ||
    'https://github.com/Amoozify/cadence/releases/latest';

  const handleUpdate = () => {
    const canPatch = supportsAsarDeltaPatch(effectiveCurrent) && Boolean(status.isPatch);
    void bridge?.installUpdate?.({
      url: status.url ?? null,
      version: status.version ?? null,
      name: status.name ?? null,
      size: status.size ?? null,
      isPatch: canPatch,
      electronMajor: getRunningElectronMajor(bridge),
    });
  };

  const handleDismiss = () => {
    setLocalDismissed(true);
    void bridge?.dismissUpdate?.();
  };

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed inset-x-0 top-[var(--vosk-titlebar-h,0px)] z-[115] flex h-[44px] items-center justify-center gap-2.5 overflow-hidden border-b-2 border-[#11131C] bg-[#48E58B] px-3 text-[#11131C] shadow-[0_3px_0_#11131C] select-none sm:gap-3 sm:px-4"
    >
      {/* Subtle animated download fill bar */}
      {(isDownloading || isInstalling) && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-0 bg-[#22C55E]/60 transition-[width] duration-200 ease-out"
          style={{ width: `${isInstalling ? 100 : progress}%` }}
        />
      )}

      <div className="relative z-10 flex min-w-0 items-center gap-2">
        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border-[1.5px] border-[#11131C] bg-[#FDE047] shadow-[1.5px_1.5px_0_#11131C]">
          {isDownloading || isInstalling ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin stroke-[2.5] text-[#11131C]" />
          ) : (
            <Sparkles className="h-3.5 w-3.5 stroke-[2.5] text-[#11131C]" />
          )}
        </span>

        <p className="truncate font-display text-xs font-extrabold tracking-tight sm:text-[13px]">
          {isInstalling
            ? 'Installing update & restarting...'
            : isDownloading
              ? `Downloading update... ${progress}%`
              : isError
                ? isHelperError
                  ? 'Auto-update helper failed — download the .exe installer directly.'
                  : status.error || 'Update download failed. Please retry.'
                : 'New update released! Please update'}
        </p>

        {versionLabel && !isError && (
          <span className="hidden shrink-0 rounded-md border-[1.5px] border-[#11131C] bg-white/90 px-1.5 py-0.5 font-mono text-[10px] font-extrabold text-[#11131C] shadow-[1px_1px_0_#11131C] sm:inline-block">
            {versionLabel}
          </span>
        )}
      </div>

      <div className="relative z-10 flex shrink-0 items-center gap-1.5">
        {isError && (
          <a
            href={fallbackExeUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="vosk-press inline-flex items-center gap-1.5 rounded-lg border-2 border-[#11131C] bg-white px-2.5 py-1 font-display text-[11px] font-extrabold text-[#11131C] shadow-[2px_2px_0_#11131C] hover:bg-[#F1F5F9] sm:text-xs"
          >
            <Download className="h-3 w-3 stroke-[2.5]" />
            <span>Download .exe</span>
          </a>
        )}

        {!isDownloading && !isInstalling && (
          <button
            type="button"
            onClick={handleUpdate}
            className="vosk-press inline-flex items-center gap-1.5 rounded-lg border-2 border-[#11131C] bg-[#FDE047] px-3 py-1 font-display text-[11px] font-extrabold text-[#11131C] shadow-[2px_2px_0_#11131C] hover:bg-[#FEF08A] sm:text-xs"
          >
            {isError ? (
              <RefreshCw className="h-3 w-3 stroke-[2.5]" />
            ) : (
              <Download className="h-3 w-3 stroke-[2.5]" />
            )}
            <span>{isError ? 'Retry' : 'Update'}</span>
          </button>
        )}

        {!isDownloading && !isInstalling && (
          <button
            type="button"
            onClick={handleDismiss}
            aria-label="Dismiss update banner"
            title="Remind me later"
            className="vosk-press flex h-6 w-6 items-center justify-center rounded-md border-[1.5px] border-[#11131C]/40 bg-white/40 text-[#11131C] hover:border-[#11131C] hover:bg-white/80"
          >
            <X className="h-3.5 w-3.5 stroke-[2.5]" />
          </button>
        )}
      </div>
    </div>
  );
};
