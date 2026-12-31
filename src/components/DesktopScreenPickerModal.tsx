import React, { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { AppWindow, Check, Monitor, RefreshCw, Volume2, VolumeX, X } from 'lucide-react';

export interface DesktopDisplaySource {
  id: string;
  name: string;
  kind: 'screen' | 'window';
  thumbnail: string;
  appIcon: string;
}

interface DesktopScreenPickerModalProps {
  onSelect: (source: DesktopDisplaySource, withAudio: boolean) => void;
  onClose: () => void;
}

export const DesktopScreenPickerModal: React.FC<DesktopScreenPickerModalProps> = ({
  onSelect,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<'window' | 'screen'>('window');
  const [sources, setSources] = useState<DesktopDisplaySource[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedId, setSelectedId] = useState<string>('');
  const [withAudio, setWithAudio] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadSources = useCallback(async (keepSelection = true) => {
    const bridge = (
      window as unknown as {
        voskDesktop?: {
          getDisplaySources?: () => Promise<DesktopDisplaySource[]>;
        };
      }
    ).voskDesktop;

    if (!bridge || typeof bridge.getDisplaySources !== 'function') {
      setError('Screen picker is only available in the Voskchat desktop app.');
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const list = await bridge.getDisplaySources();
      const safeList = Array.isArray(list) ? list : [];
      setSources(safeList);
      setSelectedId((prev) => {
        if (keepSelection && prev && safeList.some((s) => s.id === prev)) {
          return prev;
        }
        return safeList[0]?.id ?? '';
      });
      if (safeList.length > 0 && !keepSelection) {
        const hasWindow = safeList.some((s) => s.kind === 'window');
        setActiveTab(hasWindow ? 'window' : 'screen');
      }
    } catch {
      setError('Could not load windows and screens. Please try refreshing.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadSources(false);
  }, [loadSources]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const windows = sources.filter((s) => s.kind === 'window');
  const screens = sources.filter((s) => s.kind === 'screen');
  const visibleSources = activeTab === 'window' ? windows : screens;
  const selectedSource =
    sources.find((s) => s.id === selectedId) ?? visibleSources[0] ?? null;

  const handleConfirm = (target?: DesktopDisplaySource) => {
    const chosen = target ?? selectedSource;
    if (!chosen) return;
    onSelect(chosen, withAudio);
  };

  const modalContent = (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="desktop-screen-picker-title"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-[140] flex items-center justify-center bg-[#090B12]/72 p-4 backdrop-blur-xs"
    >
      <div className="flex max-h-[88vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border-2 border-[#11131C] bg-[#1E2235] text-white shadow-[0_24px_60px_rgba(0,0,0,0.65)] dark:border-[#323958]">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-white/10 px-5 py-3.5">
          <div className="min-w-0">
            <h3
              id="desktop-screen-picker-title"
              className="font-display text-base font-extrabold tracking-tight text-white"
            >
              Share Your Screen
            </h3>
            <p className="text-xs text-[#9AA5CE]">
              Choose an application window or an entire display to stream.
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => void loadSources(true)}
              disabled={loading}
              title="Refresh list"
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-white/10 bg-white/5 text-[#CBD3F2] transition hover:bg-white/12 hover:text-white disabled:opacity-50"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-white/10 bg-white/5 text-[#CBD3F2] transition hover:bg-[#F43F5E]/25 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Segmented Tabs (Applications / Entire Screen) */}
        <div className="border-b border-white/10 px-5 py-3">
          <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-[#131624] p-1">
            <button
              type="button"
              onClick={() => {
                setActiveTab('window');
                if (windows.length > 0 && !windows.some((w) => w.id === selectedId)) {
                  setSelectedId(windows[0].id);
                }
              }}
              className={`flex cursor-pointer items-center justify-center gap-2 rounded-lg px-3 py-2 text-xs font-extrabold transition ${
                activeTab === 'window'
                  ? 'bg-[#2B314E] text-white shadow-sm'
                  : 'text-[#9AA5CE] hover:text-white'
              }`}
            >
              <AppWindow className="h-4 w-4" />
              <span>Applications</span>
              <span className="rounded-md bg-white/10 px-1.5 py-0.5 font-mono text-[10px]">
                {windows.length}
              </span>
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveTab('screen');
                if (screens.length > 0 && !screens.some((s) => s.id === selectedId)) {
                  setSelectedId(screens[0].id);
                }
              }}
              className={`flex cursor-pointer items-center justify-center gap-2 rounded-lg px-3 py-2 text-xs font-extrabold transition ${
                activeTab === 'screen'
                  ? 'bg-[#2B314E] text-white shadow-sm'
                  : 'text-[#9AA5CE] hover:text-white'
              }`}
            >
              <Monitor className="h-4 w-4" />
              <span>Entire Screen</span>
              <span className="rounded-md bg-white/10 px-1.5 py-0.5 font-mono text-[10px]">
                {screens.length}
              </span>
            </button>
          </div>
        </div>

        {/* Source Grid */}
        <div className="flex-1 overflow-y-auto px-5 py-4">
          {error ? (
            <div className="flex flex-col items-center justify-center gap-3 py-12 text-center">
              <p className="text-sm font-bold text-[#FDA4AF]">{error}</p>
              <button
                type="button"
                onClick={() => void loadSources(true)}
                className="cursor-pointer rounded-xl border border-white/15 bg-white/10 px-4 py-2 text-xs font-bold text-white hover:bg-white/15"
              >
                Try Again
              </button>
            </div>
          ) : loading && visibleSources.length === 0 ? (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {[0, 1, 2, 3].map((idx) => (
                <div key={idx} className="space-y-2">
                  <div className="vosk-skeleton-pulse aspect-video w-full rounded-xl bg-[#272D47]" />
                  <div className="vosk-skeleton-pulse h-3.5 w-2/3 rounded bg-[#272D47]" />
                </div>
              ))}
            </div>
          ) : visibleSources.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2 py-14 text-center text-[#9AA5CE]">
              {activeTab === 'window' ? (
                <AppWindow className="h-8 w-8 opacity-50" />
              ) : (
                <Monitor className="h-8 w-8 opacity-50" />
              )}
              <p className="text-sm font-bold text-white">
                {activeTab === 'window'
                  ? 'No open application windows found.'
                  : 'No displays detected.'}
              </p>
              <p className="text-xs">
                Click refresh or switch tabs to pick another source.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {visibleSources.map((src) => {
                const isSelected = selectedSource?.id === src.id;
                return (
                  <button
                    key={src.id}
                    type="button"
                    onClick={() => setSelectedId(src.id)}
                    onDoubleClick={() => handleConfirm(src)}
                    className="group flex cursor-pointer flex-col gap-2 text-left focus:outline-none"
                  >
                    <div
                      className={`relative aspect-video w-full overflow-hidden rounded-xl border-2 bg-[#111524] transition ${
                        isSelected
                          ? 'border-[#4B55F6] shadow-[0_0_0_3px_rgba(75,85,246,0.32)]'
                          : 'border-white/10 group-hover:border-[#9CA6FF]/60'
                      }`}
                    >
                      {src.thumbnail ? (
                        <img
                          src={src.thumbnail}
                          alt={src.name}
                          className="h-full w-full object-contain bg-[#0E111D]"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-[#64748B]">
                          {src.kind === 'screen' ? (
                            <Monitor className="h-8 w-8" />
                          ) : (
                            <AppWindow className="h-8 w-8" />
                          )}
                        </div>
                      )}
                      {isSelected && (
                        <span className="absolute right-2 top-2 flex h-6 w-6 items-center justify-center rounded-full bg-[#4B55F6] text-white shadow-md">
                          <Check className="h-3.5 w-3.5 stroke-[3]" />
                        </span>
                      )}
                    </div>
                    <div className="flex min-w-0 items-center gap-2 px-0.5">
                      {src.appIcon ? (
                        <img
                          src={src.appIcon}
                          alt=""
                          className="h-4 w-4 shrink-0 rounded-[4px] object-contain"
                        />
                      ) : src.kind === 'screen' ? (
                        <Monitor className="h-4 w-4 shrink-0 text-[#9AA5CE]" />
                      ) : (
                        <AppWindow className="h-4 w-4 shrink-0 text-[#9AA5CE]" />
                      )}
                      <span
                        dir="auto"
                        className={`min-w-0 truncate text-xs font-bold ${
                          isSelected
                            ? 'text-white'
                            : 'text-[#CBD3F2] group-hover:text-white'
                        }`}
                      >
                        {src.name}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 bg-[#171A29] px-5 py-3.5">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setWithAudio((v) => !v)}
              className={`inline-flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-1.5 text-xs font-bold transition ${
                withAudio
                  ? 'border-[#48E58B]/45 bg-[#48E58B]/15 text-[#86EFAC]'
                  : 'border-white/12 bg-white/5 text-[#9AA5CE] hover:text-white'
              }`}
            >
              {withAudio ? (
                <Volume2 className="h-3.5 w-3.5" />
              ) : (
                <VolumeX className="h-3.5 w-3.5" />
              )}
              <span>{withAudio ? 'Share Audio' : 'Audio Off'}</span>
            </button>
            <span className="hidden font-mono text-[11px] font-semibold text-[#7E88B0] sm:inline">
              1080p · 30fps
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="cursor-pointer rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-xs font-bold text-[#CBD3F2] transition hover:bg-white/12 hover:text-white"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={!selectedSource}
              onClick={() => handleConfirm()}
              className="ink-btn cursor-pointer rounded-xl bg-[#4B55F6] px-5 py-2 text-xs font-extrabold text-white transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-45"
            >
              Go Live
            </button>
          </div>
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined'
    ? createPortal(modalContent, document.body)
    : modalContent;
};
