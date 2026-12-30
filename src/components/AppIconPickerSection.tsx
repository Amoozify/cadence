import React, { useEffect, useState } from 'react';
import { Check, Eye, Lock, Sparkles } from 'lucide-react';
import {
  APP_ICONS,
  APP_ICON_CHANGED_EVENT,
  AppIconId,
  AppIconSpec,
  getSavedAppIcon,
  saveAppIcon,
} from '../utils/appIcons';
import { PixelMascotLogo } from './PixelMascotLogo';

interface AppIconPickerSectionProps {
  hasVoskPlus: boolean;
  onOpenVoskPlus?: () => void;
}

export const AppIconPickerSection: React.FC<AppIconPickerSectionProps> = ({
  hasVoskPlus,
  onOpenVoskPlus,
}) => {
  const [selectedIcon, setSelectedIcon] = useState<AppIconId>(() => getSavedAppIcon());
  const [previewMode, setPreviewMode] = useState(false);

  useEffect(() => {
    const onChanged = (ev: Event) => {
      const detail = (ev as CustomEvent<AppIconId>).detail;
      if (detail) setSelectedIcon(detail);
    };
    window.addEventListener(APP_ICON_CHANGED_EVENT, onChanged);
    return () => window.removeEventListener(APP_ICON_CHANGED_EVENT, onChanged);
  }, []);

  const mainIcons = APP_ICONS.filter((i) => !i.limited);
  const limitedIcons = APP_ICONS.filter((i) => i.limited);

  const handlePick = (icon: AppIconSpec) => {
    if (icon.requiresVoskPlus && !hasVoskPlus && !previewMode) {
      onOpenVoskPlus?.();
      return;
    }
    setSelectedIcon(icon.id);
    if (!icon.requiresVoskPlus || hasVoskPlus) {
      saveAppIcon(icon.id);
    } else if (previewMode) {
      // Broadcast temporary preview to ServerRail without locking non-subscribers permanently
      window.dispatchEvent(new CustomEvent(APP_ICON_CHANGED_EVENT, { detail: icon.id }));
    }
  };

  const renderTile = (icon: AppIconSpec) => {
    const isActive = selectedIcon === icon.id;
    const locked = icon.requiresVoskPlus && !hasVoskPlus && !previewMode;
    return (
      <button
        key={icon.id}
        type="button"
        onClick={() => handlePick(icon)}
        title={locked ? `${icon.name} (Vosk+)` : icon.name}
        aria-label={icon.name}
        className={`vosk-press group relative flex h-12 w-12 items-center justify-center rounded-2xl border-2 transition-all ${icon.bgClass} ${
          isActive
            ? 'border-white ring-2 ring-[#48E58B] shadow-[0_6px_18px_-4px_rgba(72,229,139,0.55)]'
            : 'border-white/15 hover:scale-105 hover:border-white/45'
        }`}
      >
        <PixelMascotLogo
          size={32}
          monoColor={icon.monoColor}
          orbColor={icon.orbColor}
          animated={icon.animated && isActive}
        />
        {isActive && (
          <span className="absolute -right-1.5 -top-1.5 flex h-4.5 w-4.5 items-center justify-center rounded-full border border-[#11131C] bg-[#5865F2] text-white shadow">
            <Check className="h-2.5 w-2.5 stroke-[3]" />
          </span>
        )}
        {!isActive && locked && (
          <span className="absolute -bottom-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full border border-white/20 bg-[#11131C]/90 text-white/80">
            <Lock className="h-2.5 w-2.5" />
          </span>
        )}
      </button>
    );
  };

  return (
    <div className="rounded-2xl border-2 border-[#11131C] bg-[#171A29] p-5 shadow-[3px_3px_0px_#11131C]">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="font-display text-sm font-extrabold text-white">App Icon</h3>
          <p className="mt-0.5 text-xs text-[#8A95C5]">
            Change the Voskchat in-app home icon — custom icons unlock with Vosk+.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {!hasVoskPlus && (
            <button
              type="button"
              onClick={() => {
                const next = !previewMode;
                setPreviewMode(next);
                if (!next) {
                  const saved = getSavedAppIcon();
                  setSelectedIcon(saved);
                  window.dispatchEvent(new CustomEvent(APP_ICON_CHANGED_EVENT, { detail: saved }));
                }
              }}
              className={`vosk-press inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition-colors ${
                previewMode
                  ? 'border-[#48E58B] bg-[#48E58B]/15 text-[#86EFAC]'
                  : 'border-white/15 bg-[#252B43] text-[#DDE2FF] hover:bg-[#2F3755]'
              }`}
            >
              <Eye className="h-3.5 w-3.5" />
              <span>{previewMode ? 'Previewing' : 'Preview Icon'}</span>
            </button>
          )}
          {!hasVoskPlus && onOpenVoskPlus && (
            <button
              type="button"
              onClick={onOpenVoskPlus}
              className="vosk-press inline-flex items-center gap-1.5 rounded-xl bg-white px-3 py-1.5 text-xs font-extrabold text-[#11131C] shadow-[0_0_20px_rgba(168,85,247,0.45)] hover:brightness-95"
            >
              <Sparkles className="h-3.5 w-3.5 text-[#7C3AED]" />
              <span>Get Vosk+</span>
            </button>
          )}
        </div>
      </div>

      <div className="mt-4 flex flex-wrap gap-2.5">{mainIcons.map(renderTile)}</div>

      {limitedIcons.length > 0 && (
        <div className="mt-4 border-t border-white/10 pt-3.5">
          <p className="text-xs font-extrabold text-white">Limited Time App Icon</p>
          <p className="mt-0.5 text-[11px] text-[#8A95C5]">
            Special seasonal edition — free to preview, yours forever with Vosk+.
          </p>
          <div className="mt-2.5 flex flex-wrap gap-2.5">{limitedIcons.map(renderTile)}</div>
        </div>
      )}
    </div>
  );
};
