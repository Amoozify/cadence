import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  Laptop,
  Loader2,
  MonitorDown,
  X,
} from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface InstallerMeta {
  available: boolean;
  url: string | null;
  name: string | null;
  version: string | null;
  size: number | null;
  patchUrl?: string | null;
  patchName?: string | null;
  patchSize?: number | null;
  patchElectronMajor?: number | null;
  reason?: string;
}

function getDirectEnvInstallerUrl(): string | null {
  const configured = import.meta.env.VITE_DESKTOP_DOWNLOAD_URL;
  if (typeof configured !== 'string' || !configured.trim()) return null;
  try {
    const parsed = new URL(configured.trim());
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
    if (
      parsed.hostname.toLowerCase() === 'github.com' &&
      /\/releases(\/latest)?\/?$/i.test(parsed.pathname)
    ) {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

function formatBytes(bytes: number | null): string | null {
  if (!bytes || bytes <= 0) return null;
  const mb = bytes / (1024 * 1024);
  if (mb >= 1) return `${mb.toFixed(1)} MB`;
  return `${Math.round(bytes / 1024)} KB`;
}

function triggerDirectDownload(url: string, fileName?: string | null) {
  const link = document.createElement('a');
  link.href = url;
  if (fileName) {
    link.download = fileName;
  } else {
    link.download = '';
  }
  link.rel = 'noopener noreferrer';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

interface DownloadDesktopModalProps {
  open: boolean;
  onClose: () => void;
}

export const DownloadDesktopModal: React.FC<DownloadDesktopModalProps> = ({
  open,
  onClose,
}) => {
  const { isInstallable, isInstalled, install } = usePWAInstall();
  const [status, setStatus] = useState<
    'idle' | 'checking' | 'downloading' | 'unavailable'
  >('idle');
  const [meta, setMeta] = useState<InstallerMeta | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setErrorMsg(null);

    const directEnvUrl = getDirectEnvInstallerUrl();
    if (directEnvUrl) {
      setMeta({
        available: true,
        url: directEnvUrl,
        name: 'Voskchat-Setup.exe',
        version: null,
        size: null,
      });
      setStatus('idle');
      return;
    }

    let cancelled = false;
    setStatus('checking');
    fetch(`/api/desktop/download?meta=1&t=${Date.now()}`, { cache: 'no-store' })
      .then(async (res) => {
        if (!res.ok) throw new Error('lookup_failed');
        return (await res.json()) as InstallerMeta;
      })
      .then((data) => {
        if (cancelled) return;
        setMeta(data);
        setStatus(data.available ? 'idle' : 'unavailable');
      })
      .catch(() => {
        if (cancelled) return;
        setMeta(null);
        setStatus('unavailable');
      });

    return () => {
      cancelled = true;
    };
  }, [open]);

  if (!open) return null;

  const desktopBridge =
    typeof window !== 'undefined'
      ? (
          window as unknown as {
            voskDesktop?: {
              isDesktop?: boolean;
              electronMajor?: number | null;
              installUpdate?: (candidate?: {
                url?: string | null;
                version?: string | null;
                name?: string | null;
                size?: number | null;
                isPatch?: boolean;
                electronMajor?: number | null;
              }) => Promise<{ ok: boolean; error?: string }>;
            };
          }
        ).voskDesktop
      : undefined;
  const isDesktopShell = Boolean(desktopBridge?.isDesktop);
  const hasInAppUpdater =
    isDesktopShell && typeof desktopBridge?.installUpdate === 'function';

  const handleDownloadExe = async () => {
    setErrorMsg(null);

    if (hasInAppUpdater && desktopBridge?.installUpdate) {
      setStatus('downloading');
      const runningMajor =
        typeof desktopBridge.electronMajor === 'number' && desktopBridge.electronMajor > 0
          ? desktopBridge.electronMajor
          : null;
      const canUsePatch =
        Boolean(meta?.patchUrl) &&
        (!meta?.patchElectronMajor || !runningMajor || meta.patchElectronMajor === runningMajor);
      const res = await desktopBridge.installUpdate(
        meta?.available
          ? {
              url: canUsePatch ? meta.patchUrl : meta.url,
              version: meta.version,
              name: canUsePatch ? meta.patchName : meta.name,
              size: canUsePatch ? meta.patchSize : meta.size,
              isPatch: canUsePatch,
              electronMajor: runningMajor ?? meta.patchElectronMajor ?? null,
            }
          : undefined
      );
      if (res?.ok) {
        onClose();
        return;
      }
      setStatus('idle');
      setErrorMsg(res?.error || 'Could not start in-app update. Please try again.');
      return;
    }

    const directEnvUrl = getDirectEnvInstallerUrl();
    if (directEnvUrl) {
      setStatus('downloading');
      triggerDirectDownload(directEnvUrl, 'Voskchat-Setup.exe');
      window.setTimeout(() => setStatus('idle'), 2000);
      return;
    }

    if (meta?.available && meta.url) {
      setStatus('downloading');
      triggerDirectDownload('/api/desktop/download', meta.name || 'Voskchat-Setup.exe');
      window.setTimeout(() => setStatus('idle'), 2000);
      return;
    }

    setStatus('checking');
    try {
      const res = await fetch('/api/desktop/download?meta=1', { cache: 'no-store' });
      if (!res.ok) throw new Error('lookup_failed');
      const data = (await res.json()) as InstallerMeta;
      setMeta(data);
      if (data.available && data.url) {
        setStatus('downloading');
        triggerDirectDownload('/api/desktop/download', data.name || 'Voskchat-Setup.exe');
        window.setTimeout(() => setStatus('idle'), 2000);
      } else {
        setStatus('unavailable');
        setErrorMsg(
          'The Windows installer (.exe) has not been published yet. Run the Build PC Desktop Installer workflow on GitHub to enable direct download here, or use Quick Install below.'
        );
      }
    } catch {
      setStatus('unavailable');
      setErrorMsg(
        'Could not locate a published Windows installer right now. Use Quick Install below to run Voskchat as a PC app immediately.'
      );
    }
  };

  const sizeLabel = formatBytes(meta?.size ?? null);
  const exeSubtitle = meta?.available
    ? [meta.name || 'Voskchat-Setup.exe', meta.version, sizeLabel]
        .filter(Boolean)
        .join(' • ')
    : 'Classic Next → Next → Install wizard with Desktop shortcut, System Tray, and native screen share.';

  return (
    <div
      className="vosk-backdrop-fade fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="download-desktop-title"
      onClick={onClose}
    >
      <div
        className="ink-card vosk-card-pop relative w-full max-w-md rounded-2xl bg-[#ECEEFF] p-6 text-[#11131C] dark:bg-[#171B2A] dark:text-[#F1F4FF]"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close download dialog"
          className="absolute right-4 top-4 flex h-8 w-8 items-center justify-center rounded-lg border-2 border-[#11131C] bg-white text-[#11131C] shadow-[2px_2px_0px_#11131C] transition-transform hover:-translate-y-0.5 dark:border-[#353D5E] dark:bg-[#242A42] dark:text-[#F1F4FF] dark:shadow-[2px_2px_0px_#06070C]"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="flex items-center gap-3.5 pr-8">
          <img
            src="/pwa-192x192.png"
            alt="Voskchat Desktop"
            className="h-14 w-14 rounded-full border-2 border-[#11131C] bg-[#080612] shadow-[2px_2px_0px_#11131C] dark:border-[#353D5E] dark:shadow-[2px_2px_0px_#06070C]"
          />
          <div>
            <h2
              id="download-desktop-title"
              className="font-display text-xl font-extrabold leading-tight"
            >
              Voskchat for PC
            </h2>
            <p className="mt-0.5 text-xs font-semibold text-[#3B4260] dark:text-[#A5AEFF]">
              Connected live to this web app
            </p>
          </div>
        </div>

        <div className="mt-5 space-y-3">
          {/* Option 1: Direct Windows NSIS Setup Installer (.exe) */}
          <div className="rounded-xl border-2 border-[#11131C] bg-white p-4 shadow-[2px_2px_0px_#11131C] dark:border-[#323958] dark:bg-[#0F111A] dark:shadow-[2px_2px_0px_#06070C]">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border-2 border-[#11131C] bg-[#4B55F6] text-white dark:border-[#353D5E]">
                <MonitorDown className="h-5 w-5" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-extrabold">
                  Windows Setup Installer (.exe)
                </p>
                <p className="mt-0.5 text-xs text-[#3B4260] dark:text-[#B8C1E6]">
                  {exeSubtitle}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleDownloadExe}
              disabled={status === 'checking'}
              className="ink-btn mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-[#48E58B] px-4 py-2.5 text-sm font-extrabold text-[#11131C] disabled:opacity-70 dark:border-[#07090E]"
            >
              {status === 'checking' ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Checking installer...</span>
                </>
              ) : status === 'downloading' ? (
                <>
                  <CheckCircle2 className="h-4 w-4" />
                  <span>Starting Download...</span>
                </>
              ) : (
                <>
                  <Download className="h-4 w-4" />
                  <span>
                    {hasInAppUpdater
                      ? 'Update & Restart Now'
                      : isDesktopShell
                        ? 'Upgrade Installer (One-Time)'
                        : status === 'unavailable'
                          ? 'Retry Download (.exe)'
                          : 'Download Setup (.exe)'}
                  </span>
                </>
              )}
            </button>

            {(errorMsg || status === 'unavailable') && (
              <div className="mt-2.5 flex items-start gap-2 rounded-lg border border-[#F59E0B]/40 bg-[#FEF3C7]/70 px-3 py-2 text-[11px] font-medium leading-snug text-[#78350F] dark:border-[#F59E0B]/30 dark:bg-[#F59E0B]/10 dark:text-[#FDE68A]">
                <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span>
                  {errorMsg ||
                    'Direct .exe installer is not published yet. Once built via GitHub Actions, this button downloads the file directly—or use Quick Install below right now.'}
                </span>
              </div>
            )}
          </div>

          {/* Option 2: Instant Browser-to-Desktop Install (PWA) */}
          <div className="rounded-xl border-2 border-[#11131C] bg-white p-4 shadow-[2px_2px_0px_#11131C] dark:border-[#323958] dark:bg-[#0F111A] dark:shadow-[2px_2px_0px_#06070C]">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border-2 border-[#11131C] bg-[#FDE047] text-[#11131C] dark:border-[#353D5E]">
                {isInstalled ? (
                  <CheckCircle2 className="h-5 w-5 text-[#15803D]" />
                ) : (
                  <Laptop className="h-5 w-5" />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-extrabold">
                  {isInstalled
                    ? 'Desktop App Already Installed'
                    : 'Quick Install (No Installer Needed)'}
                </p>
                <p className="mt-0.5 text-xs text-[#3B4260] dark:text-[#B8C1E6]">
                  {isInstalled
                    ? 'You are already running Voskchat in standalone desktop mode.'
                    : isInstallable
                      ? 'Installs Voskchat directly as a standalone PC window with its own shortcut.'
                      : 'Open your browser menu (Chrome / Edge) and choose "Install Voskchat" or "Save and share → Install page as app".'}
                </p>
              </div>
            </div>

            {!isInstalled && isInstallable && (
              <button
                type="button"
                onClick={async () => {
                  const accepted = await install();
                  if (accepted) onClose();
                }}
                className="ink-btn mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-[#4B55F6] px-4 py-2.5 text-sm font-extrabold text-white dark:border-[#353D5E]"
              >
                <Download className="h-4 w-4" />
                <span>Install PC App Now</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
