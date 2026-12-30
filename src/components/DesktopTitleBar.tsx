import React, { useEffect, useState } from 'react';
import { Copy, Minus, Square, X } from 'lucide-react';
import { PixelMascotLogo } from './PixelMascotLogo';
import {
  APP_ICON_CHANGED_EVENT,
  AppIconId,
  getAppIconSpec,
  getSavedAppIcon,
} from '../utils/appIcons';

interface DesktopWindowBridge {
  isDesktop?: boolean;
  platform?: string;
  minimizeWindow?: () => Promise<boolean>;
  toggleMaximizeWindow?: () => Promise<boolean>;
  isWindowMaximized?: () => Promise<boolean>;
  closeWindow?: () => Promise<boolean>;
  onWindowMaximizedChange?: (cb: (isMaximized: boolean) => void) => () => void;
}

function getDesktopBridge(): DesktopWindowBridge | null {
  if (typeof window === 'undefined') return null;
  const bridge = (window as unknown as { voskDesktop?: DesktopWindowBridge })
    .voskDesktop;
  if (!bridge?.isDesktop) return null;
  if (
    typeof bridge.minimizeWindow !== 'function' ||
    typeof bridge.toggleMaximizeWindow !== 'function' ||
    typeof bridge.closeWindow !== 'function'
  ) {
    return null;
  }
  return bridge;
}

export const DesktopTitleBar: React.FC = () => {
  const [bridge] = useState<DesktopWindowBridge | null>(() => getDesktopBridge());
  const [isMaximized, setIsMaximized] = useState(false);
  const [appIconId, setAppIconId] = useState<AppIconId>(() => getSavedAppIcon());

  useEffect(() => {
    if (!bridge) return;
    document.documentElement.classList.add('vosk-frameless');

    let mounted = true;
    bridge
      .isWindowMaximized?.()
      .then((val) => {
        if (mounted) setIsMaximized(Boolean(val));
      })
      .catch(() => undefined);

    const unsubscribe = bridge.onWindowMaximizedChange?.((val) => {
      setIsMaximized(Boolean(val));
    });

    const onIconChanged = (ev: Event) => {
      const next = (ev as CustomEvent<AppIconId>).detail;
      if (next) setAppIconId(next);
    };
    window.addEventListener(APP_ICON_CHANGED_EVENT, onIconChanged);

    return () => {
      mounted = false;
      unsubscribe?.();
      window.removeEventListener(APP_ICON_CHANGED_EVENT, onIconChanged);
      document.documentElement.classList.remove('vosk-frameless');
    };
  }, [bridge]);

  if (!bridge) return null;

  const activeIcon = getAppIconSpec(appIconId);

  const handleMinimize = () => {
    void bridge.minimizeWindow?.();
  };

  const handleToggleMaximize = () => {
    void bridge.toggleMaximizeWindow?.().then((val) => {
      setIsMaximized(Boolean(val));
    });
  };

  const handleClose = () => {
    void bridge.closeWindow?.();
  };

  return (
    <header
      aria-label="Window title bar"
      onDoubleClick={handleToggleMaximize}
      className="vosk-titlebar-drag fixed inset-x-0 top-0 z-[200] flex h-8 items-center justify-between border-b border-[#11131C]/15 bg-[#C8CEFF] pl-2.5 text-[#11131C] select-none dark:border-[#262C46] dark:bg-[#0D0F18] dark:text-[#E5EAFF]"
    >
      {/* Left: Brand Icon + Title */}
      <div className="flex min-w-0 items-center gap-2">
        <span
          className={`flex h-5 w-5 shrink-0 items-center justify-center overflow-hidden rounded-md border border-[#11131C]/30 dark:border-white/15 ${activeIcon.bgClass}`}
        >
          <PixelMascotLogo
            size={15}
            monoColor={activeIcon.monoColor}
            orbColor={activeIcon.orbColor}
            animated={false}
          />
        </span>
        <span className="truncate font-display text-xs font-extrabold tracking-tight">
          Voskchat
        </span>
      </div>

      {/* Right: Custom Window Controls */}
      <div className="vosk-titlebar-no-drag flex h-full shrink-0 items-stretch">
        <button
          type="button"
          onClick={handleMinimize}
          onDoubleClick={(e) => e.stopPropagation()}
          aria-label="Minimize window"
          title="Minimize"
          className="flex h-full w-11 items-center justify-center text-[#2A304A] transition-colors hover:bg-[#11131C]/10 hover:text-[#11131C] dark:text-[#9AA3C2] dark:hover:bg-white/10 dark:hover:text-white"
        >
          <Minus className="h-3.5 w-3.5 stroke-[2.25]" />
        </button>

        <button
          type="button"
          onClick={handleToggleMaximize}
          onDoubleClick={(e) => e.stopPropagation()}
          aria-label={isMaximized ? 'Restore window' : 'Maximize window'}
          title={isMaximized ? 'Restore' : 'Maximize'}
          className="flex h-full w-11 items-center justify-center text-[#2A304A] transition-colors hover:bg-[#11131C]/10 hover:text-[#11131C] dark:text-[#9AA3C2] dark:hover:bg-white/10 dark:hover:text-white"
        >
          {isMaximized ? (
            <Copy className="h-3 w-3 rotate-90 stroke-[2.25]" />
          ) : (
            <Square className="h-3 w-3 stroke-[2.25]" />
          )}
        </button>

        <button
          type="button"
          onClick={handleClose}
          onDoubleClick={(e) => e.stopPropagation()}
          aria-label="Close window"
          title="Close"
          className="flex h-full w-11 items-center justify-center text-[#2A304A] transition-colors hover:bg-[#F43F5E] hover:text-white dark:text-[#9AA3C2] dark:hover:bg-[#F43F5E] dark:hover:text-white"
        >
          <X className="h-3.5 w-3.5 stroke-[2.25]" />
        </button>
      </div>
    </header>
  );
};
