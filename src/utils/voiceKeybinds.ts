export interface VoiceKeybindSettings {
  inputMode: 'voice_activity' | 'push_to_talk';
  pttKeyCode: string;
  pttKeyLabel: string;
  pttReleaseDelayMs: number;
  toggleMuteKeyCode: string;
  toggleMuteKeyLabel: string;
  toggleDeafenKeyCode: string;
  toggleDeafenKeyLabel: string;
}

export const DEFAULT_VOICE_KEYBIND_SETTINGS: VoiceKeybindSettings = {
  inputMode: 'voice_activity',
  pttKeyCode: 'KeyV',
  pttKeyLabel: 'V',
  pttReleaseDelayMs: 200,
  toggleMuteKeyCode: '',
  toggleMuteKeyLabel: '',
  toggleDeafenKeyCode: '',
  toggleDeafenKeyLabel: '',
};

const SPECIAL_CODE_LABELS: Record<string, string> = {
  Space: 'Space',
  AltLeft: 'Left Alt',
  AltRight: 'Right Alt',
  ControlLeft: 'Left Ctrl',
  ControlRight: 'Right Ctrl',
  ShiftLeft: 'Left Shift',
  ShiftRight: 'Right Shift',
  Backquote: '~',
  CapsLock: 'Caps Lock',
  Tab: 'Tab',
  Enter: 'Enter',
  Backspace: 'Backspace',
  Backslash: '\\',
  BracketLeft: '[',
  BracketRight: ']',
  Semicolon: ';',
  Quote: "'",
  Comma: ',',
  Period: '.',
  Slash: '/',
  Minus: '-',
  Equal: '=',
};

export function formatKeyCodeLabel(code: string, fallbackKey = ''): string {
  if (!code) return '';
  if (SPECIAL_CODE_LABELS[code]) return SPECIAL_CODE_LABELS[code];
  if (code.startsWith('Key') && code.length === 4) {
    return code.slice(3).toUpperCase();
  }
  if (code.startsWith('Digit') && code.length === 6) {
    return code.slice(5);
  }
  if (code.startsWith('Numpad')) {
    return `Num ${code.slice(6)}`;
  }
  if (fallbackKey && fallbackKey.trim().length > 0) {
    return fallbackKey.trim().toUpperCase();
  }
  return code;
}

export function isTypingTarget(target: EventTarget | null): boolean {
  if (!target || typeof HTMLElement === 'undefined') return false;
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
  if (target.isContentEditable) return true;
  return false;
}

export function loadVoiceKeybindSettings(uid: string): VoiceKeybindSettings {
  if (typeof window === 'undefined' || !uid) {
    return { ...DEFAULT_VOICE_KEYBIND_SETTINGS };
  }
  try {
    const raw = window.localStorage.getItem(`cadence_voice_settings_${uid}`);
    if (!raw) return { ...DEFAULT_VOICE_KEYBIND_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<VoiceKeybindSettings>;
    return {
      inputMode:
        parsed.inputMode === 'push_to_talk' ? 'push_to_talk' : 'voice_activity',
      pttKeyCode:
        typeof parsed.pttKeyCode === 'string' && parsed.pttKeyCode
          ? parsed.pttKeyCode
          : DEFAULT_VOICE_KEYBIND_SETTINGS.pttKeyCode,
      pttKeyLabel:
        typeof parsed.pttKeyLabel === 'string' && parsed.pttKeyLabel
          ? parsed.pttKeyLabel
          : DEFAULT_VOICE_KEYBIND_SETTINGS.pttKeyLabel,
      pttReleaseDelayMs:
        typeof parsed.pttReleaseDelayMs === 'number' &&
        Number.isFinite(parsed.pttReleaseDelayMs)
          ? Math.max(0, Math.min(1000, parsed.pttReleaseDelayMs))
          : DEFAULT_VOICE_KEYBIND_SETTINGS.pttReleaseDelayMs,
      toggleMuteKeyCode:
        typeof parsed.toggleMuteKeyCode === 'string'
          ? parsed.toggleMuteKeyCode
          : '',
      toggleMuteKeyLabel:
        typeof parsed.toggleMuteKeyLabel === 'string'
          ? parsed.toggleMuteKeyLabel
          : '',
      toggleDeafenKeyCode:
        typeof parsed.toggleDeafenKeyCode === 'string'
          ? parsed.toggleDeafenKeyCode
          : '',
      toggleDeafenKeyLabel:
        typeof parsed.toggleDeafenKeyLabel === 'string'
          ? parsed.toggleDeafenKeyLabel
          : '',
    };
  } catch {
    return { ...DEFAULT_VOICE_KEYBIND_SETTINGS };
  }
}

export function saveVoiceKeybindSettings(
  uid: string,
  settings: VoiceKeybindSettings
): void {
  if (typeof window === 'undefined' || !uid) return;
  try {
    window.localStorage.setItem(
      `cadence_voice_settings_${uid}`,
      JSON.stringify(settings)
    );
  } catch {
    // Ignore storage quota errors
  }
}
