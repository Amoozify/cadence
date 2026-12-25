import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  ChevronLeft,
  Copy,
  Crop,
  Hash,
  ImagePlus,
  Keyboard,
  Link2,
  Loader2,
  Lock,
  LogOut,
  Mic,
  MonitorUp,
  Palette,
  Plus,
  Receipt,
  Search,
  ShoppingBag,
  Sparkles,
  Trash2,
  Upload,
  UserPlus,
  Volume2,
  X,
} from 'lucide-react';
import { uploadProfileMedia } from '../lib/supabaseStorage';
import {
  DEFAULT_VOICE_KEYBIND_SETTINGS,
  VoiceKeybindSettings,
  formatKeyCodeLabel,
} from '../utils/voiceKeybinds';
import {
  ChannelPermissionRole,
  DiscordServer,
  MemberPresence,
  PresenceStatus,
  PurchaseInvoice,
  UserProfile,
} from '../types/voice';
import {
  ACCOUNT_LIMITS,
  CARTOON_AVATAR_PRESETS,
  OnboardingDraft,
  sanitizeUsername,
  validateProfileDraft,
} from '../utils/onboardingValidation';
import { ThemeMode } from '../utils/theme';
import { DecoratedAvatar } from './AvatarDecorationFrame';
import { ChannelPermissionPicker } from './EditChannelModal';
import { ImageCropModal, dataUrlToFile } from './ImageCropModal';
import { VcoinLogoIcon } from './QuestsView';
import {
  PROFILE_THEME_PRESETS,
  buildCustomProfileTheme,
  parseCustomProfileColors,
  resolveProfileThemeStyle,
} from '../utils/profileThemes';
import {
  AppWorldThemeId,
  VOSK_PLUS_THEMES,
  VoskPlusThemePreset,
} from '../utils/voskPlus';

interface CreateChannelModalProps {
  kind: 'voice' | 'text' | 'choose';
  serverName: string;
  categoryName?: string;
  onClose: () => void;
  onCreate: (
    name: string,
    topic: string,
    kind: 'voice' | 'text',
    allowedRoles?: ChannelPermissionRole[]
  ) => void;
}

export const CreateChannelModal: React.FC<CreateChannelModalProps> = ({
  kind,
  serverName,
  categoryName,
  onClose,
  onCreate,
}) => {
  const [selectedKind, setSelectedKind] = useState<'voice' | 'text'>(
    kind === 'voice' ? 'voice' : 'text'
  );
  const [name, setName] = useState('');
  const [topic, setTopic] = useState('');
  const [allowedRoles, setAllowedRoles] = useState<
    ChannelPermissionRole[] | undefined
  >(undefined);
  const [error, setError] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (trimmed.length < ACCOUNT_LIMITS.CHANNEL_NAME_MIN) {
      setError('Channel name must be at least 2 characters.');
      return;
    }
    onCreate(
      trimmed,
      topic.trim() || `${serverName} channel`,
      selectedKind,
      allowedRoles
    );
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="create-channel-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#11131C]/55 p-4 backdrop-blur-xs"
    >
      <div className="ink-card w-full max-w-md rounded-2xl bg-[#DCE0FF] p-6 dark:bg-[#1E2336]">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            {selectedKind === 'voice' ? (
              <Volume2 className="h-4 w-4 text-[#4B55F6] dark:text-[#8B95FF]" />
            ) : (
              <Hash className="h-4 w-4 text-[#4B55F6] dark:text-[#8B95FF]" />
            )}
            <div>
              <h2
                id="create-channel-title"
                className="font-display text-base font-extrabold text-[#11131C] dark:text-[#F1F4FF]"
              >
                {kind === 'choose'
                  ? 'Create Channel'
                  : selectedKind === 'voice'
                  ? 'Create Voice Channel'
                  : 'Create Text Channel'}
              </h2>
              {categoryName && (
                <p className="text-[11px] font-bold text-[#4B5270] dark:text-[#8E98C2]">
                  in <span className="uppercase">{categoryName}</span>
                </p>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="flex h-8 w-8 items-center justify-center rounded-lg border-[1.5px] border-[#11131C] bg-white text-[#11131C] dark:border-[#353D5E] dark:bg-[#242A42] dark:text-[#F1F4FF]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          {kind === 'choose' && (
            <div>
              <span className="mb-2 block text-xs font-bold text-[#11131C] dark:text-[#E5EAFF]">
                Channel Type
              </span>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setSelectedKind('text')}
                  aria-pressed={selectedKind === 'text'}
                  className={`flex items-start gap-2.5 rounded-xl border-2 p-3 text-left transition-all ${
                    selectedKind === 'text'
                      ? 'border-[#11131C] bg-[#4B55F6] text-white shadow-[2px_2px_0px_#11131C] dark:border-[#8B95FF] dark:shadow-[2px_2px_0px_#06070C]'
                      : 'border-[#11131C] bg-white text-[#11131C] hover:bg-[#ECEEFF] dark:border-[#353D5E] dark:bg-[#151928] dark:text-[#F1F4FF] dark:hover:bg-[#242A42]'
                  }`}
                >
                  <Hash
                    className={`mt-0.5 h-4 w-4 shrink-0 ${
                      selectedKind === 'text'
                        ? 'text-white'
                        : 'text-[#4B55F6] dark:text-[#8B95FF]'
                    }`}
                  />
                  <div className="min-w-0">
                    <p className="text-xs font-extrabold">Text</p>
                    <p
                      className={`mt-0.5 text-[11px] font-medium ${
                        selectedKind === 'text'
                          ? 'text-white/85'
                          : 'text-[#4B5270] dark:text-[#8E98C2]'
                      }`}
                    >
                      Messages, images & GIFs
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setSelectedKind('voice')}
                  aria-pressed={selectedKind === 'voice'}
                  className={`flex items-start gap-2.5 rounded-xl border-2 p-3 text-left transition-all ${
                    selectedKind === 'voice'
                      ? 'border-[#11131C] bg-[#4B55F6] text-white shadow-[2px_2px_0px_#11131C] dark:border-[#8B95FF] dark:shadow-[2px_2px_0px_#06070C]'
                      : 'border-[#11131C] bg-white text-[#11131C] hover:bg-[#ECEEFF] dark:border-[#353D5E] dark:bg-[#151928] dark:text-[#F1F4FF] dark:hover:bg-[#242A42]'
                  }`}
                >
                  <Volume2
                    className={`mt-0.5 h-4 w-4 shrink-0 ${
                      selectedKind === 'voice'
                        ? 'text-white'
                        : 'text-[#4B55F6] dark:text-[#8B95FF]'
                    }`}
                  />
                  <div className="min-w-0">
                    <p className="text-xs font-extrabold">Voice</p>
                    <p
                      className={`mt-0.5 text-[11px] font-medium ${
                        selectedKind === 'voice'
                          ? 'text-white/85'
                          : 'text-[#4B5270] dark:text-[#8E98C2]'
                      }`}
                    >
                      Hang out with voice & video
                    </p>
                  </div>
                </button>
              </div>
            </div>
          )}

          <div>
            <label
              htmlFor="channel-name-input"
              className="mb-1.5 block text-xs font-bold text-[#11131C] dark:text-[#E5EAFF]"
            >
              Channel Name
            </label>
            <input
              id="channel-name-input"
              type="text"
              autoFocus
              maxLength={ACCOUNT_LIMITS.CHANNEL_NAME_MAX}
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                setError('');
              }}
              placeholder={selectedKind === 'voice' ? 'Lounge' : 'general-chat'}
              className="h-10 w-full rounded-lg border-2 border-[#11131C] bg-white px-3.5 text-sm font-medium text-[#11131C] shadow-[2px_2px_0px_#11131C] focus:outline-none dark:border-[#353D5E] dark:bg-[#151928] dark:text-[#F1F4FF] dark:placeholder:text-[#8E98C2] dark:shadow-[2px_2px_0px_#06070C]"
            />
            {error && <p className="mt-1.5 text-xs font-bold text-[#E11D48] dark:text-[#FB7185]">{error}</p>}
          </div>

          {selectedKind === 'text' && (
            <div>
              <label
                htmlFor="channel-topic-input"
                className="mb-1.5 block text-xs font-bold text-[#11131C] dark:text-[#E5EAFF]"
              >
                Topic (optional)
              </label>
              <input
                id="channel-topic-input"
                type="text"
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                placeholder="What is this channel about?"
                className="h-10 w-full rounded-lg border-2 border-[#11131C] bg-white px-3.5 text-sm font-medium text-[#11131C] shadow-[2px_2px_0px_#11131C] focus:outline-none dark:border-[#353D5E] dark:bg-[#151928] dark:text-[#F1F4FF] dark:placeholder:text-[#8E98C2] dark:shadow-[2px_2px_0px_#06070C]"
              />
            </div>
          )}

          <ChannelPermissionPicker
            kind={selectedKind}
            value={allowedRoles}
            onChange={setAllowedRoles}
          />

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="ink-btn rounded-lg bg-[#ECEEFF] px-4 py-2 text-xs font-bold text-[#11131C] dark:bg-[#242A42] dark:text-[#F1F4FF]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="ink-btn rounded-lg bg-[#48E58B] px-4 py-2 text-xs font-extrabold text-[#11131C]"
            >
              Create Channel
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

interface ServerTemplateOption {
  id: string;
  label: string;
  defaultSuffix: string;
  colorClass: string;
}

const SERVER_TEMPLATES: ServerTemplateOption[] = [
  { id: 'gaming', label: 'Gaming', defaultSuffix: 'Gaming Lounge', colorClass: 'bg-[#EEF2FF] dark:bg-[#23273D]' },
  { id: 'friends', label: 'Friends', defaultSuffix: 'Friends Hangout', colorClass: 'bg-[#FDF2F8] dark:bg-[#2A2236]' },
  { id: 'study', label: 'Study Group', defaultSuffix: 'Study Group', colorClass: 'bg-[#FEFCE8] dark:bg-[#2A2820]' },
  { id: 'school', label: 'School Club', defaultSuffix: 'Club Hub', colorClass: 'bg-[#EFF6FF] dark:bg-[#1F273B]' },
  { id: 'local', label: 'Local Community', defaultSuffix: 'Community', colorClass: 'bg-[#ECFDF5] dark:bg-[#1D2B27]' },
  { id: 'creators', label: 'Artists & Creators', defaultSuffix: 'Creator Studio', colorClass: 'bg-[#F5F3FF] dark:bg-[#26213B]' },
];

/** Crisp pixel-art cartoon template icons matching the Voskchat aesthetic */
const PixelTemplateIcon: React.FC<{ id: string }> = ({ id }) => {
  switch (id) {
    case 'custom':
      return (
        <svg width="26" height="26" viewBox="0 0 12 12" shapeRendering="crispEdges">
          <rect x="3" y="1" width="6" height="4" fill="#22C55E" />
          <rect x="2" y="2" width="8" height="3" fill="#4ADE80" />
          <rect x="3" y="4" width="6" height="2" fill="#F97316" />
          <rect x="4" y="6" width="4" height="3" fill="#3B82F6" />
          <rect x="5" y="9" width="2" height="2" fill="#1E293B" />
          <rect x="3" y="1" width="6" height="1" fill="#11131C" />
          <rect x="2" y="5" width="8" height="1" fill="#11131C" />
        </svg>
      );
    case 'gaming':
      return (
        <svg width="26" height="26" viewBox="0 0 12 12" shapeRendering="crispEdges">
          <rect x="2" y="4" width="8" height="4" fill="#6366F1" />
          <rect x="1" y="5" width="10" height="4" fill="#4F46E5" />
          <rect x="1" y="8" width="2" height="2" fill="#312E81" />
          <rect x="9" y="8" width="2" height="2" fill="#312E81" />
          <rect x="3" y="5" width="1" height="3" fill="#F8FAFC" />
          <rect x="2" y="6" width="3" height="1" fill="#F8FAFC" />
          <rect x="8" y="5" width="1" height="1" fill="#FDE047" />
          <rect x="9" y="6" width="1" height="1" fill="#48E58B" />
          <rect x="7" y="6" width="1" height="1" fill="#FB7185" />
          <rect x="8" y="7" width="1" height="1" fill="#38BDF8" />
        </svg>
      );
    case 'friends':
      return (
        <svg width="26" height="26" viewBox="0 0 12 12" shapeRendering="crispEdges">
          <rect x="2" y="2" width="3" height="2" fill="#EC4899" />
          <rect x="7" y="2" width="3" height="2" fill="#EC4899" />
          <rect x="1" y="3" width="10" height="3" fill="#F472B6" />
          <rect x="2" y="6" width="8" height="2" fill="#EC4899" />
          <rect x="3" y="8" width="6" height="1" fill="#DB2777" />
          <rect x="4" y="9" width="4" height="1" fill="#DB2777" />
          <rect x="5" y="10" width="2" height="1" fill="#BE185D" />
          <rect x="3" y="3" width="1" height="1" fill="#FCE7F3" />
          <rect x="2" y="4" width="1" height="1" fill="#FFFFFF" />
        </svg>
      );
    case 'study':
      return (
        <svg width="26" height="26" viewBox="0 0 12 12" shapeRendering="crispEdges">
          <rect x="5" y="1" width="2" height="2" fill="#4ADE80" />
          <rect x="6" y="0" width="2" height="1" fill="#16A34A" />
          <rect x="2" y="3" width="8" height="6" fill="#FB7185" />
          <rect x="3" y="2" width="6" height="8" fill="#F43F5E" />
          <rect x="3" y="3" width="6" height="3" fill="#FDE047" />
          <rect x="4" y="4" width="1" height="1" fill="#FFFFFF" />
          <rect x="4" y="9" width="4" height="1" fill="#BE123C" />
        </svg>
      );
    case 'school':
      return (
        <svg width="26" height="26" viewBox="0 0 12 12" shapeRendering="crispEdges">
          <rect x="2" y="1" width="8" height="10" fill="#3B82F6" />
          <rect x="2" y="1" width="2" height="10" fill="#1D4ED8" />
          <rect x="4" y="2" width="5" height="2" fill="#DBEAFE" />
          <rect x="4" y="8" width="6" height="2" fill="#F8FAFC" />
          <rect x="5" y="5" width="4" height="1" fill="#93C5FD" />
          <rect x="6" y="9" width="1" height="2" fill="#EF4444" />
        </svg>
      );
    case 'local':
      return (
        <svg width="26" height="26" viewBox="0 0 12 12" shapeRendering="crispEdges">
          <rect x="3" y="1" width="6" height="10" fill="#38BDF8" />
          <rect x="1" y="3" width="10" height="6" fill="#0EA5E9" />
          <rect x="2" y="2" width="8" height="8" fill="#0284C7" />
          <rect x="3" y="3" width="3" height="3" fill="#4ADE80" />
          <rect x="6" y="6" width="3" height="2" fill="#22C55E" />
          <rect x="2" y="6" width="2" height="2" fill="#4ADE80" />
        </svg>
      );
    default:
      return (
        <svg width="26" height="26" viewBox="0 0 12 12" shapeRendering="crispEdges">
          <rect x="2" y="2" width="8" height="8" fill="#FDE68A" />
          <rect x="3" y="1" width="6" height="10" fill="#FCD34D" />
          <rect x="3" y="3" width="2" height="2" fill="#EF4444" />
          <rect x="6" y="3" width="2" height="2" fill="#3B82F6" />
          <rect x="3" y="6" width="2" height="2" fill="#22C55E" />
          <rect x="7" y="7" width="2" height="2" fill="#1E293B" />
        </svg>
      );
  }
};

interface CreateServerModalProps {
  onClose: () => void;
  onCreate: (
    name: string,
    options?: { iconUrl?: string; templateId?: string }
  ) => void;
  onJoinByInvite: (inviteInput: string) => Promise<string | null>;
  defaultOwnerName?: string;
}

export const CreateServerModal: React.FC<CreateServerModalProps> = ({
  onClose,
  onCreate,
  onJoinByInvite,
  defaultOwnerName = '',
}) => {
  const [step, setStep] = useState<'templates' | 'customize' | 'join'>('templates');
  const [selectedTemplate, setSelectedTemplate] = useState<string>('custom');
  const [name, setName] = useState('');
  const [iconUrl, setIconUrl] = useState<string>('');
  const [inviteInput, setInviteInput] = useState('');
  const [error, setError] = useState('');
  const [creating, setCreating] = useState(false);
  const [joining, setJoining] = useState(false);
  const fileInputRef = React.useRef<HTMLInputElement | null>(null);

  const openCustomize = (templateId: string, suggestedLabel?: string) => {
    setSelectedTemplate(templateId);
    setError('');
    const cleanOwner = defaultOwnerName.trim();
    if (templateId === 'custom') {
      setName(cleanOwner ? `${cleanOwner}'s server` : 'My Vosk Server');
    } else if (suggestedLabel) {
      setName(cleanOwner ? `${cleanOwner}'s ${suggestedLabel}` : suggestedLabel);
    }
    setStep('customize');
  };

  const handleIconFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setError('Please upload an image file (PNG, JPG, GIF, WebP).');
      return;
    }
    if (file.size > 2.5 * 1024 * 1024) {
      setError('Icon image must be smaller than 2.5 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setIconUrl(reader.result);
        setError('');
      }
    };
    reader.readAsDataURL(file);
  };

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (trimmed.length < ACCOUNT_LIMITS.SERVER_NAME_MIN) {
      setError('Server name must be at least 2 characters.');
      return;
    }
    setError('');
    setCreating(true);
    window.setTimeout(() => {
      onCreate(trimmed, {
        iconUrl: iconUrl || undefined,
        templateId: selectedTemplate,
      });
      onClose();
    }, 620);
  };

  const handleJoinSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteInput.trim()) {
      setError('Paste an invite link or code to join.');
      return;
    }
    setJoining(true);
    setError('');
    try {
      const errMsg = await onJoinByInvite(inviteInput);
      if (errMsg) {
        setError(errMsg);
      } else {
        onClose();
      }
    } finally {
      setJoining(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="create-server-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#090B14]/65 p-4 backdrop-blur-sm"
      onClick={() => {
        if (!creating && !joining) onClose();
      }}
    >
      <div
        className="ink-card relative w-full max-w-[440px] overflow-hidden rounded-3xl border-[3px] border-[#11131C] bg-white text-[#11131C] shadow-[6px_6px_0px_#11131C] dark:border-[#353D5E] dark:bg-[#1E2130] dark:text-[#F1F4FF] dark:shadow-[6px_6px_0px_#05060B]"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          disabled={creating || joining}
          aria-label="Close modal"
          className="absolute right-4 top-4 z-10 flex h-8 w-8 items-center justify-center rounded-xl border-2 border-[#11131C] bg-[#ECEEFF] text-[#11131C] transition-transform hover:scale-105 disabled:opacity-50 dark:border-[#353D5E] dark:bg-[#2A2E44] dark:text-[#CBD3F2]"
        >
          <X className="h-4 w-4 stroke-[2.5]" />
        </button>

        {/* STEP 1: TEMPLATES */}
        {step === 'templates' && (
          <div className="flex flex-col">
            <div className="px-6 pt-6 pb-3 text-center">
              <h2
                id="create-server-title"
                className="font-display text-2xl font-black tracking-tight text-[#11131C] dark:text-white"
              >
                Create Your Server
              </h2>
              <p className="mt-1.5 text-xs font-semibold leading-relaxed text-[#4B5270] dark:text-[#9CA6C9]">
                Your server is where you and your friends hang out. Make yours and
                start talking.
              </p>
            </div>

            <div className="max-h-[54vh] space-y-2.5 overflow-y-auto px-5 pb-4">
              {/* Create My Own */}
              <button
                type="button"
                onClick={() => openCustomize('custom')}
                className="ink-btn flex w-full items-center justify-between gap-3 rounded-2xl border-2 border-[#11131C] bg-[#F4F5FF] px-4 py-3 text-left transition-colors hover:bg-[#ECEEFF] dark:border-[#353D5E] dark:bg-[#25293B] dark:hover:bg-[#2E3349]"
              >
                <span className="flex items-center gap-3">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl border-2 border-[#11131C] bg-[#48E58B]/30">
                    <PixelTemplateIcon id="custom" />
                  </span>
                  <span className="font-display text-sm font-black">Create My Own</span>
                </span>
                <span className="font-mono text-lg font-black opacity-60">›</span>
              </button>

              <p className="pt-2 pl-1 font-mono text-[10px] font-black tracking-wider text-[#4B5270] uppercase dark:text-[#9CA6C9]">
                Start from a template
              </p>

              <div className="space-y-2">
                {SERVER_TEMPLATES.map((tpl) => (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => openCustomize(tpl.id, tpl.defaultSuffix)}
                    className={`ink-btn flex w-full items-center justify-between gap-3 rounded-2xl border-2 border-[#11131C] px-4 py-2.5 text-left transition-transform hover:-translate-y-0.5 dark:border-[#353D5E] ${tpl.colorClass}`}
                  >
                    <span className="flex items-center gap-3">
                      <span className="flex h-9 w-9 items-center justify-center rounded-xl border-2 border-[#11131C] bg-white/80 dark:bg-[#161925]">
                        <PixelTemplateIcon id={tpl.id} />
                      </span>
                      <span className="font-display text-sm font-extrabold">
                        {tpl.label}
                      </span>
                    </span>
                    <span className="font-mono text-lg font-black opacity-60">›</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="border-t-2 border-[#11131C]/15 bg-[#ECEEFF] px-5 py-4 text-center dark:border-[#353D5E] dark:bg-[#171A27]">
              <p className="font-display text-sm font-black">
                Have an invite already?
              </p>
              <button
                type="button"
                onClick={() => {
                  setError('');
                  setStep('join');
                }}
                className="ink-btn mt-2.5 w-full rounded-xl bg-[#4B55F6] py-2.5 font-display text-xs font-black text-white hover:bg-[#5B64FF]"
              >
                Join a Server
              </button>
            </div>
          </div>
        )}

        {/* STEP 2: CUSTOMIZE YOUR SERVER */}
        {step === 'customize' && (
          <form onSubmit={handleCreateSubmit} className="flex flex-col">
            <div className="px-6 pt-6 pb-2 text-center">
              <h2
                id="create-server-title"
                className="font-display text-2xl font-black tracking-tight text-[#11131C] dark:text-white"
              >
                Customize Your Server
              </h2>
              <p className="mt-1.5 text-xs font-semibold leading-relaxed text-[#4B5270] dark:text-[#9CA6C9]">
                Give your new server a personality with a name and an icon. You can
                always change it later.
              </p>
            </div>

            <div className="space-y-5 px-6 py-4">
              {/* Dashed Circular Upload Picker */}
              <div className="flex flex-col items-center">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleIconFile}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="group relative flex h-24 w-24 items-center justify-center rounded-full border-[3px] border-dashed border-[#4B55F6]/70 bg-[#F4F5FF] transition-transform hover:scale-105 dark:border-[#8B95FF]/70 dark:bg-[#171A27]"
                >
                  {iconUrl ? (
                    <img
                      src={iconUrl}
                      alt="Server icon preview"
                      className="h-full w-full rounded-full border-2 border-[#11131C] object-cover"
                    />
                  ) : (
                    <div className="flex flex-col items-center gap-1 text-[#4B5270] dark:text-[#CBD3F2]">
                      <svg width="26" height="22" viewBox="0 0 13 11" shapeRendering="crispEdges">
                        <rect x="4" y="0" width="5" height="2" fill="currentColor" />
                        <rect x="1" y="2" width="11" height="8" rx="1" fill="currentColor" />
                        <rect x="4" y="4" width="5" height="4" fill="#1E2130" />
                        <rect x="5" y="5" width="3" height="2" fill="#9CA6C9" />
                      </svg>
                      <span className="font-mono text-[10px] font-black uppercase">
                        Upload
                      </span>
                    </div>
                  )}
                  <span className="absolute -right-0.5 -top-0.5 flex h-7 w-7 items-center justify-center rounded-full border-2 border-[#11131C] bg-[#4B55F6] font-display text-base font-black text-white shadow-[1.5px_1.5px_0px_#11131C]">
                    +
                  </span>
                </button>
                {iconUrl && (
                  <button
                    type="button"
                    onClick={() => setIconUrl('')}
                    className="mt-2 font-mono text-[10px] font-bold text-[#F43F5E] hover:underline"
                  >
                    Remove icon
                  </button>
                )}
              </div>

              <div>
                <label
                  htmlFor="srv-name-input"
                  className="mb-1.5 block font-mono text-[11px] font-black tracking-wider text-[#11131C] uppercase dark:text-[#E5EAFF]"
                >
                  Server Name <span className="text-[#F43F5E]">*</span>
                </label>
                <input
                  id="srv-name-input"
                  type="text"
                  dir="auto"
                  autoFocus
                  disabled={creating}
                  maxLength={ACCOUNT_LIMITS.SERVER_NAME_MAX}
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    setError('');
                  }}
                  placeholder="My Awesome Server"
                  className="h-11 w-full rounded-xl border-2 border-[#4B55F6] bg-white px-3.5 text-sm font-bold text-[#11131C] shadow-[2px_2px_0px_#11131C] focus:outline-none focus:ring-2 focus:ring-[#4B55F6]/40 disabled:opacity-60 dark:border-[#6366F1] dark:bg-[#131622] dark:text-white dark:shadow-[2px_2px_0px_#06070C]"
                />
                {error && (
                  <p className="mt-1.5 text-xs font-bold text-[#E11D48] dark:text-[#FB7185]">
                    {error}
                  </p>
                )}
                <p className="mt-2 text-[11px] font-medium text-[#4B5270] dark:text-[#8E98C2]">
                  By creating a server, you agree to keep it friendly and awesome.
                </p>
              </div>
            </div>

            <div className="flex items-center justify-between border-t-2 border-[#11131C]/15 bg-[#ECEEFF] px-6 py-4 dark:border-[#353D5E] dark:bg-[#171A27]">
              <button
                type="button"
                disabled={creating}
                onClick={() => {
                  setError('');
                  setStep('templates');
                }}
                className="font-display text-xs font-black text-[#4B5270] hover:text-[#11131C] disabled:opacity-40 dark:text-[#CBD3F2] dark:hover:text-white"
              >
                Back
              </button>
              <button
                type="submit"
                disabled={creating}
                className="ink-btn inline-flex h-10 min-w-[104px] items-center justify-center rounded-xl bg-[#4B55F6] px-6 font-display text-xs font-black text-white hover:bg-[#5B64FF] disabled:opacity-90"
              >
                {creating ? (
                  <span className="flex items-center gap-1" aria-label="Creating server">
                    <span className="h-2 w-2 animate-bounce rounded-full bg-white [animation-delay:-0.2s]" />
                    <span className="h-2 w-2 animate-bounce rounded-full bg-white [animation-delay:-0.1s]" />
                    <span className="h-2 w-2 animate-bounce rounded-full bg-white" />
                  </span>
                ) : (
                  'Create'
                )}
              </button>
            </div>
          </form>
        )}

        {/* JOIN BY INVITE VIEW */}
        {step === 'join' && (
          <form onSubmit={(e) => void handleJoinSubmit(e)} className="flex flex-col">
            <div className="px-6 pt-6 pb-2 text-center">
              <h2
                id="create-server-title"
                className="font-display text-2xl font-black tracking-tight text-[#11131C] dark:text-white"
              >
                Join a Server
              </h2>
              <p className="mt-1.5 text-xs font-semibold text-[#4B5270] dark:text-[#9CA6C9]">
                Enter an invite link or code below to join an existing server.
              </p>
            </div>

            <div className="space-y-4 px-6 py-4">
              <div>
                <label
                  htmlFor="srv-invite-input"
                  className="mb-1.5 block font-mono text-[11px] font-black tracking-wider text-[#11131C] uppercase dark:text-[#E5EAFF]"
                >
                  Invite Link or Code <span className="text-[#F43F5E]">*</span>
                </label>
                <input
                  id="srv-invite-input"
                  type="text"
                  autoFocus
                  value={inviteInput}
                  onChange={(e) => {
                    setInviteInput(e.target.value);
                    setError('');
                  }}
                  placeholder="e.g. k7m2x9p4 or https://.../?invite=k7m2x9p4"
                  className="h-11 w-full rounded-xl border-2 border-[#4B55F6] bg-white px-3.5 font-mono text-xs font-bold text-[#11131C] shadow-[2px_2px_0px_#11131C] focus:outline-none dark:border-[#6366F1] dark:bg-[#131622] dark:text-white dark:shadow-[2px_2px_0px_#06070C]"
                />
                {error && (
                  <p className="mt-1.5 text-xs font-bold text-[#E11D48] dark:text-[#FB7185]">
                    {error}
                  </p>
                )}
              </div>
            </div>

            <div className="flex items-center justify-between border-t-2 border-[#11131C]/15 bg-[#ECEEFF] px-6 py-4 dark:border-[#353D5E] dark:bg-[#171A27]">
              <button
                type="button"
                disabled={joining}
                onClick={() => {
                  setError('');
                  setStep('templates');
                }}
                className="font-display text-xs font-black text-[#4B5270] hover:text-[#11131C] dark:text-[#CBD3F2] dark:hover:text-white"
              >
                Back
              </button>
              <button
                type="submit"
                disabled={joining}
                className="ink-btn inline-flex h-10 min-w-[116px] items-center justify-center rounded-xl bg-[#48E58B] px-5 font-display text-xs font-black text-[#11131C] disabled:opacity-75"
              >
                {joining ? 'Joining...' : 'Join Server'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};

interface ServerInviteModalProps {
  server: DiscordServer;
  friends: MemberPresence[];
  onSendDmInvite: (peerUid: string, inviteUrl: string) => void;
  onClose: () => void;
}

export const ServerInviteModal: React.FC<ServerInviteModalProps> = ({
  server,
  friends,
  onSendDmInvite,
  onClose,
}) => {
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [sentTo, setSentTo] = useState<string[]>([]);

  const inviteUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/?invite=${server.inviteCode}`
      : `/?invite=${server.inviteCode}`;

  const copyText = async (text: string, kind: 'link' | 'code') => {
    try {
      await navigator.clipboard.writeText(text);
      if (kind === 'link') {
        setCopiedLink(true);
        setTimeout(() => setCopiedLink(false), 1800);
      } else {
        setCopiedCode(true);
        setTimeout(() => setCopiedCode(false), 1800);
      }
    } catch {
      // Clipboard unavailable
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="server-invite-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#11131C]/55 p-4 backdrop-blur-xs"
    >
      <div className="ink-card w-full max-w-md rounded-2xl bg-[#DCE0FF] p-6 dark:bg-[#1E2336]">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Link2 className="h-4 w-4 text-[#4B55F6] dark:text-[#8B95FF]" />
            <h2
              id="server-invite-title"
              className="font-display text-base font-extrabold text-[#11131C] dark:text-[#F1F4FF]"
            >
              Invite Friends to {server.name}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close invite modal"
            className="flex h-8 w-8 items-center justify-center rounded-lg border-[1.5px] border-[#11131C] bg-white text-[#11131C] dark:border-[#353D5E] dark:bg-[#242A42] dark:text-[#F1F4FF]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="mt-2 text-xs font-medium text-[#3B4260] dark:text-[#B8C1E6]">
          Share this link or invite code so friends can join this server.
        </p>

        <div className="mt-4 space-y-3">
          <div>
            <p className="mb-1 text-[11px] font-extrabold tracking-wide text-[#2A304A] uppercase dark:text-[#8E98C2]">
              Server Invite Link
            </p>
            <div className="flex items-center gap-2 rounded-xl border-2 border-[#11131C] bg-white p-1.5 shadow-[2px_2px_0px_#11131C] dark:border-[#353D5E] dark:bg-[#151928] dark:shadow-[2px_2px_0px_#06070C]">
              <input
                type="text"
                readOnly
                value={inviteUrl}
                aria-label="Server invite link"
                className="min-w-0 flex-1 bg-transparent px-2 font-mono text-xs font-bold text-[#11131C] focus:outline-none dark:text-[#F1F4FF]"
              />
              <button
                type="button"
                onClick={() => void copyText(inviteUrl, 'link')}
                className="inline-flex shrink-0 items-center gap-1 rounded-lg border-[1.5px] border-[#11131C] bg-[#48E58B] px-3 py-1.5 text-xs font-extrabold text-[#11131C]"
              >
                {copiedLink ? (
                  <Check className="h-3.5 w-3.5" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
                <span>{copiedLink ? 'Copied' : 'Copy'}</span>
              </button>
            </div>
          </div>

          <div>
            <p className="mb-1 text-[11px] font-extrabold tracking-wide text-[#2A304A] uppercase dark:text-[#8E98C2]">
              Invite Code
            </p>
            <div className="flex items-center justify-between rounded-xl border-2 border-[#11131C] bg-[#ECEEFF] px-3 py-2 dark:border-[#323958] dark:bg-[#242A42]">
              <span className="font-mono text-sm font-extrabold text-[#4B55F6] dark:text-[#8B95FF]">
                {server.inviteCode}
              </span>
              <button
                type="button"
                onClick={() => void copyText(server.inviteCode, 'code')}
                className="rounded-lg border-[1.5px] border-[#11131C] bg-white px-2.5 py-1 text-xs font-extrabold text-[#11131C] hover:bg-[#A5AEFF] dark:border-[#353D5E] dark:bg-[#171B2A] dark:text-[#F1F4FF] dark:hover:bg-[#4B55F6]"
              >
                {copiedCode ? 'Copied!' : 'Copy Code'}
              </button>
            </div>
          </div>
        </div>

        {friends.length > 0 && (
          <div className="mt-4 border-t-2 border-[#11131C]/15 pt-4 dark:border-[#323958]">
            <p className="mb-2 text-[11px] font-extrabold tracking-wide text-[#2A304A] uppercase dark:text-[#8E98C2]">
              Send directly to a friend
            </p>
            <ul className="max-h-40 space-y-1.5 overflow-y-auto">
              {friends.map((friend) => {
                const alreadySent = sentTo.includes(friend.uid);
                return (
                  <li
                    key={friend.uid}
                    className="flex items-center justify-between rounded-xl border-[1.5px] border-[#11131C] bg-[#ECEEFF] px-3 py-2 dark:border-[#323958] dark:bg-[#242A42]"
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <img
                        src={friend.avatar}
                        alt={friend.displayName}
                        className="h-7 w-7 rounded-full border-[1.5px] border-[#11131C] object-cover dark:border-[#07090E]"
                      />
                      <span className="truncate text-xs font-extrabold text-[#11131C] dark:text-[#F1F4FF]">
                        {friend.displayName}
                      </span>
                    </div>
                    <button
                      type="button"
                      disabled={alreadySent}
                      onClick={() => {
                        onSendDmInvite(friend.uid, inviteUrl);
                        setSentTo((prev) => [...prev, friend.uid]);
                      }}
                      className="rounded-lg border-[1.5px] border-[#11131C] bg-[#4B55F6] px-2.5 py-1 text-[11px] font-extrabold text-white disabled:bg-[#48E58B] disabled:text-[#11131C] dark:border-[#07090E]"
                    >
                      {alreadySent ? 'Sent!' : 'Invite'}
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
};

interface AddFriendModalProps {
  selfUid: string;
  members: MemberPresence[];
  existingPeerUids: Set<string>;
  onSendRequest: (targetUid: string) => Promise<void>;
  onClose: () => void;
}

export const AddFriendModal: React.FC<AddFriendModalProps> = ({
  selfUid,
  members,
  existingPeerUids,
  onSendRequest,
  onClose,
}) => {
  const [usernameInput, setUsernameInput] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);

  const normalized = usernameInput.trim().toLowerCase().replace(/^@+/, '');
  const otherMembers = members.filter((m) => m.uid !== selfUid);
  const filtered = normalized
    ? otherMembers.filter(
        (m) =>
          m.username.includes(normalized) ||
          m.displayName.toLowerCase().includes(normalized)
      )
    : otherMembers;

  const handleDirectSend = async (e: React.FormEvent) => {
    e.preventDefault();
    const match = otherMembers.find((m) => m.username === normalized);
    if (!match) {
      setFeedback('No registered user found with that exact username.');
      return;
    }
    if (existingPeerUids.has(match.uid)) {
      setFeedback('You already have a connection or pending request with this user.');
      return;
    }
    await onSendRequest(match.uid);
    setFeedback(`Friend request sent to @${match.username}!`);
    setUsernameInput('');
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-friend-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#11131C]/55 p-4 backdrop-blur-xs"
    >
      <div className="ink-card w-full max-w-md rounded-2xl bg-[#DCE0FF] p-6 dark:bg-[#1E2336]">
        <div className="flex items-center justify-between">
          <h2
            id="add-friend-title"
            className="font-display text-base font-extrabold text-[#11131C] dark:text-[#F1F4FF]"
          >
            Add Friend
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="flex h-8 w-8 items-center justify-center rounded-lg border-[1.5px] border-[#11131C] bg-white text-[#11131C] dark:border-[#353D5E] dark:bg-[#242A42] dark:text-[#F1F4FF]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="mt-1.5 text-xs font-medium text-[#3B4260] dark:text-[#B8C1E6]">
          Enter a member&apos;s username or pick from registered users below.
        </p>

        <form onSubmit={handleDirectSend} className="mt-4 flex gap-2">
          <input
            type="text"
            value={usernameInput}
            onChange={(e) => {
              setUsernameInput(e.target.value);
              setFeedback(null);
            }}
            placeholder="Enter a username..."
            className="h-10 min-w-0 flex-1 rounded-lg border-2 border-[#11131C] bg-white px-3 text-sm font-medium text-[#11131C] focus:outline-none dark:border-[#353D5E] dark:bg-[#151928] dark:text-[#F1F4FF] dark:placeholder:text-[#8E98C2]"
          />
          <button
            type="submit"
            className="ink-btn shrink-0 rounded-lg bg-[#48E58B] px-3.5 text-xs font-extrabold text-[#11131C]"
          >
            Send Request
          </button>
        </form>

        {feedback && (
          <p className="mt-2 text-xs font-bold text-[#4B55F6] dark:text-[#8B95FF]">{feedback}</p>
        )}

        <div className="mt-4 max-h-52 space-y-1.5 overflow-y-auto">
          {filtered.length === 0 ? (
            <p className="py-4 text-center text-xs font-medium text-[#4B5270] dark:text-[#8E98C2]">
              No other registered users match right now.
            </p>
          ) : (
            filtered.map((member) => {
              const alreadyConnected = existingPeerUids.has(member.uid);
              return (
                <div
                  key={member.uid}
                  className="flex items-center justify-between rounded-xl border-[1.5px] border-[#11131C] bg-[#ECEEFF] px-3 py-2 dark:border-[#323958] dark:bg-[#242A42]"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <img
                      src={member.avatar}
                      alt={member.displayName}
                      className="h-8 w-8 rounded-full border-[1.5px] border-[#11131C] object-cover dark:border-[#07090E]"
                    />
                    <div className="min-w-0">
                      <p className="truncate text-xs font-extrabold text-[#11131C] dark:text-[#F1F4FF]">
                        {member.displayName}
                      </p>
                      <p className="truncate font-mono text-[11px] text-[#4B5270] dark:text-[#8E98C2]">
                        @{member.username}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={alreadyConnected}
                    onClick={() => void onSendRequest(member.uid)}
                    className="inline-flex items-center gap-1 rounded-lg border-[1.5px] border-[#11131C] bg-[#48E58B] px-2.5 py-1 text-[11px] font-extrabold text-[#11131C] disabled:bg-white disabled:opacity-50 dark:border-[#07090E] dark:disabled:bg-[#171B2A] dark:disabled:text-[#8E98C2]"
                  >
                    <UserPlus className="h-3 w-3" />
                    <span>{alreadyConnected ? 'Added' : 'Add'}</span>
                  </button>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};

interface QuickSearchModalProps {
  servers: DiscordServer[];
  members: MemberPresence[];
  selfUid: string;
  onClose: () => void;
  onJumpChannel: (
    serverId: string,
    channelId: string,
    kind: 'voice' | 'text'
  ) => void;
  onJumpDm: (peerUid: string) => void;
}

export const QuickSearchModal: React.FC<QuickSearchModalProps> = ({
  servers,
  members,
  selfUid,
  onClose,
  onJumpChannel,
  onJumpDm,
}) => {
  const [queryText, setQueryText] = useState('');
  const q = queryText.trim().toLowerCase();

  const channelItems = servers.flatMap((srv) => [
    ...srv.textChannels.map((tc) => ({
      serverId: srv.id,
      serverName: srv.name,
      channelId: tc.id,
      channelName: tc.name,
      kind: 'text' as const,
    })),
    ...srv.voiceChannels.map((vc) => ({
      serverId: srv.id,
      serverName: srv.name,
      channelId: vc.id,
      channelName: vc.name,
      kind: 'voice' as const,
    })),
  ]);

  const matchedChannels = q
    ? channelItems.filter(
        (i) =>
          i.channelName.toLowerCase().includes(q) ||
          i.serverName.toLowerCase().includes(q)
      )
    : channelItems;

  const matchedMembers = members
    .filter((m) => m.uid !== selfUid)
    .filter(
      (m) =>
        !q ||
        m.displayName.toLowerCase().includes(q) ||
        m.username.toLowerCase().includes(q)
    );

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Quick switcher"
      className="fixed inset-0 z-50 flex items-start justify-center bg-[#11131C]/55 p-4 pt-20 backdrop-blur-xs"
    >
      <div className="ink-card w-full max-w-lg overflow-hidden rounded-2xl bg-[#DCE0FF] dark:bg-[#1E2336]">
        <div className="flex items-center gap-2.5 border-b-2 border-[#11131C] bg-white px-4 py-3 dark:border-[#323958] dark:bg-[#151928]">
          <Search className="h-4 w-4 text-[#11131C] dark:text-[#8E98C2]" />
          <input
            type="text"
            autoFocus
            value={queryText}
            onChange={(e) => setQueryText(e.target.value)}
            placeholder="Where would you like to go?"
            className="flex-1 bg-transparent text-sm font-medium text-[#11131C] focus:outline-none dark:text-[#F1F4FF] dark:placeholder:text-[#8E98C2]"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close search"
            className="flex h-7 w-7 items-center justify-center rounded-md border-[1.5px] border-[#11131C] bg-[#ECEEFF] text-[#11131C] dark:border-[#353D5E] dark:bg-[#242A42] dark:text-[#F1F4FF]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <ul className="max-h-80 overflow-y-auto p-2">
          {matchedMembers.map((member) => (
            <li key={member.uid}>
              <button
                type="button"
                onClick={() => {
                  onJumpDm(member.uid);
                  onClose();
                }}
                className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm font-bold text-[#11131C] hover:bg-[#A5AEFF] dark:text-[#F1F4FF] dark:hover:bg-[#2C3352]"
              >
                <span className="flex items-center gap-2.5">
                  <img
                    src={member.avatar}
                    alt={member.displayName}
                    className="h-6 w-6 rounded-full border border-[#11131C] object-cover dark:border-[#07090E]"
                  />
                  <span>{member.displayName}</span>
                </span>
                <span className="font-mono text-xs text-[#3B4260] dark:text-[#8E98C2]">
                  @{member.username}
                </span>
              </button>
            </li>
          ))}

          {matchedChannels.map((item) => (
            <li key={`${item.serverId}-${item.channelId}`}>
              <button
                type="button"
                onClick={() => {
                  onJumpChannel(item.serverId, item.channelId, item.kind);
                  onClose();
                }}
                className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm font-bold text-[#11131C] hover:bg-[#A5AEFF] dark:text-[#F1F4FF] dark:hover:bg-[#2C3352]"
              >
                <span className="flex items-center gap-2.5">
                  {item.kind === 'voice' ? (
                    <Volume2 className="h-4 w-4 text-[#4B55F6] dark:text-[#8B95FF]" />
                  ) : (
                    <Hash className="h-4 w-4 text-[#3B4260] dark:text-[#8E98C2]" />
                  )}
                  <span>{item.channelName}</span>
                </span>
                <span className="text-xs font-semibold text-[#3B4260] dark:text-[#8E98C2]">
                  {item.serverName}
                </span>
              </button>
            </li>
          ))}

          {matchedMembers.length === 0 && matchedChannels.length === 0 && (
            <li className="py-8 text-center text-xs font-semibold text-[#4B5270] dark:text-[#8E98C2]">
              No channels or members found
            </li>
          )}
        </ul>
      </div>
    </div>
  );
};

interface UserSettingsModalProps {
  profile: UserProfile;
  voiceSettings?: VoiceKeybindSettings;
  purchaseInvoices?: PurchaseInvoice[];
  vcoinBalance?: number;
  onOpenShop?: () => void;
  initialTab?:
    | 'profile'
    | 'account'
    | 'connections'
    | 'appearance'
    | 'voice'
    | 'keybinds'
    | 'notifications'
    | 'privacy'
    | 'invoices'
    | 'nitro';
  onPreviewTheme?: (mode: ThemeMode) => void;
  activeWorldTheme?: AppWorldThemeId;
  hasVoskPlus?: boolean;
  onApplyWorldTheme?: (preset: VoskPlusThemePreset) => void;
  onOpenVoskPlus?: () => void;
  onSave: (draft: OnboardingDraft) => Promise<void>;
  onSaveVoiceSettings?: (settings: VoiceKeybindSettings) => void;
  onSignOut: () => void;
  onClose: () => void;
}

export const UserSettingsModal: React.FC<UserSettingsModalProps> = ({
  profile,
  voiceSettings = DEFAULT_VOICE_KEYBIND_SETTINGS,
  purchaseInvoices = [],
  vcoinBalance = 0,
  onOpenShop,
  initialTab = 'profile',
  onPreviewTheme,
  activeWorldTheme = 'default',
  hasVoskPlus = false,
  onApplyWorldTheme,
  onOpenVoskPlus,
  onSave,
  onSaveVoiceSettings,
  onSignOut,
  onClose,
}) => {
  const [tab, setTab] = useState<
    | 'profile'
    | 'account'
    | 'connections'
    | 'appearance'
    | 'voice'
    | 'keybinds'
    | 'notifications'
    | 'privacy'
    | 'invoices'
    | 'nitro'
  >(initialTab);
  const [mobilePanel, setMobilePanel] = useState<'menu' | 'detail'>(() =>
    initialTab && initialTab !== 'profile' ? 'detail' : 'menu'
  );
  const [invoiceSearch, setInvoiceSearch] = useState('');
  const [copiedInvoiceId, setCopiedInvoiceId] = useState<string | null>(null);

  useEffect(() => {
    setTab(initialTab);
    if (initialTab && initialTab !== 'profile') {
      setMobilePanel('detail');
    }
  }, [initialTab]);

  const selectSettingsTab = (nextTab: typeof tab) => {
    setTab(nextTab);
    setMobilePanel('detail');
  };

  const handleCopyInvoice = async (invoiceId: string) => {
    try {
      await navigator.clipboard.writeText(invoiceId);
      setCopiedInvoiceId(invoiceId);
      window.setTimeout(() => {
        setCopiedInvoiceId((cur) => (cur === invoiceId ? null : cur));
      }, 1800);
    } catch {
      setCopiedInvoiceId(null);
    }
  };

  const [draft, setDraft] = useState<OnboardingDraft>({
    displayName: profile.displayName,
    username: profile.username,
    avatar: profile.avatar,
    status: profile.status,
    customStatus: profile.customStatus,
    banner: profile.banner || '',
    aboutMe: profile.aboutMe || '',
    accentColor: profile.accentColor || '#4B55F6',
    profileEffect: profile.profileEffect || 'sparkle',
    profileTheme: profile.profileTheme ?? null,
    theme: profile.theme || 'periwinkle',
    soundEnabled: profile.soundEnabled ?? true,
    developerMode: profile.developerMode ?? false,
  });
  const [customThemeOpen, setCustomThemeOpen] = useState(
    Boolean(profile.profileTheme?.startsWith('custom:'))
  );
  const [customPrimaryColor, setCustomPrimaryColor] = useState(
    () => parseCustomProfileColors(profile.profileTheme).primary
  );
  const [customSecondaryColor, setCustomSecondaryColor] = useState(
    () => parseCustomProfileColors(profile.profileTheme).secondary
  );

  const [voiceDraft, setVoiceDraft] = useState<VoiceKeybindSettings>(voiceSettings);
  const [recordingKeyFor, setRecordingKeyFor] = useState<
    'ptt' | 'mute' | 'deafen' | null
  >(null);

  useEffect(() => {
    if (!recordingKeyFor) return;
    const handleCaptureKey = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (e.code === 'Escape') {
        setRecordingKeyFor(null);
        return;
      }
      const label = formatKeyCodeLabel(e.code, e.key);
      setVoiceDraft((prev) => {
        if (recordingKeyFor === 'ptt') {
          return {
            ...prev,
            pttKeyCode: e.code,
            pttKeyLabel: label,
            inputMode: 'push_to_talk',
          };
        }
        if (recordingKeyFor === 'mute') {
          return {
            ...prev,
            toggleMuteKeyCode: e.code,
            toggleMuteKeyLabel: label,
          };
        }
        return {
          ...prev,
          toggleDeafenKeyCode: e.code,
          toggleDeafenKeyLabel: label,
        };
      });
      setRecordingKeyFor(null);
    };

    window.addEventListener('keydown', handleCaptureKey, true);
    return () => window.removeEventListener('keydown', handleCaptureKey, true);
  }, [recordingKeyFor]);

  const [emailRevealed, setEmailRevealed] = useState(false);
  const [phoneRevealed, setPhoneRevealed] = useState(false);
  const [twoFaEnabled, setTwoFaEnabled] = useState(true);
  const [micTesting, setMicTesting] = useState(false);
  const [micTestLevel, setMicTestLevel] = useState(0);
  const [micTestDetected, setMicTestDetected] = useState(false);
  const [micTestError, setMicTestError] = useState<string | null>(null);
  const [inputDevices, setInputDevices] = useState<MediaDeviceInfo[]>([]);
  const [selectedInputDeviceId, setSelectedInputDeviceId] = useState('default');
  const [micVolume, setMicVolume] = useState(85);
  const [outputVolume, setOutputVolume] = useState(90);
  const micTestStreamRef = useRef<MediaStream | null>(null);
  const micTestAudioCtxRef = useRef<AudioContext | null>(null);
  const micTestRafRef = useRef<number | null>(null);
  const micTestPeakAtRef = useRef(0);
  const micTestSmoothLevelRef = useRef(0);
  const micVolumeRef = useRef(micVolume);
  micVolumeRef.current = micVolume;

  const stopMicTest = () => {
    if (micTestRafRef.current !== null) {
      window.cancelAnimationFrame(micTestRafRef.current);
      micTestRafRef.current = null;
    }
    if (micTestStreamRef.current) {
      micTestStreamRef.current.getTracks().forEach((track) => track.stop());
      micTestStreamRef.current = null;
    }
    if (micTestAudioCtxRef.current) {
      void micTestAudioCtxRef.current.close().catch(() => undefined);
      micTestAudioCtxRef.current = null;
    }
    micTestSmoothLevelRef.current = 0;
    micTestPeakAtRef.current = 0;
    setMicTestLevel(0);
    setMicTestDetected(false);
    setMicTesting(false);
  };

  const refreshInputDevices = async () => {
    if (!navigator.mediaDevices?.enumerateDevices) return;
    try {
      const devices = await navigator.mediaDevices.enumerateDevices();
      const audioInputs = devices.filter((d) => d.kind === 'audioinput');
      setInputDevices(audioInputs);
    } catch {
      // Ignore enumerateDevices errors
    }
  };

  const startMicTest = async (deviceIdOverride?: string) => {
    stopMicTest();
    setMicTestError(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setMicTestError('Your browser does not support microphone testing.');
      return;
    }
    const targetDeviceId = deviceIdOverride ?? selectedInputDeviceId;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          channelCount: 1,
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
          ...(targetDeviceId && targetDeviceId !== 'default'
            ? { deviceId: { exact: targetDeviceId } }
            : {}),
        },
      });
      micTestStreamRef.current = stream;
      void refreshInputDevices();

      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      const ctx = new AudioCtx({ latencyHint: 'interactive' });
      if (ctx.state === 'suspended') {
        void ctx.resume().catch(() => undefined);
      }
      const source = ctx.createMediaStreamSource(stream);
      const gain = ctx.createGain();
      gain.gain.value = Math.max(0, micVolumeRef.current / 100);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 512;
      analyser.smoothingTimeConstant = 0.25;
      source.connect(gain);
      gain.connect(analyser);

      micTestAudioCtxRef.current = ctx;
      setMicTesting(true);
      const buf = new Uint8Array(analyser.fftSize);

      const tick = () => {
        if (!micTestStreamRef.current || !micTestAudioCtxRef.current) return;
        gain.gain.value = Math.max(0, micVolumeRef.current / 100);
        analyser.getByteTimeDomainData(buf);
        let sumSq = 0;
        let peak = 0;
        for (let i = 0; i < buf.length; i += 1) {
          const sample = (buf[i] - 128) / 128;
          const abs = Math.abs(sample);
          if (abs > peak) peak = abs;
          sumSq += sample * sample;
        }
        const rms = Math.sqrt(sumSq / buf.length);
        // Scale speech RMS naturally across the full bar meter (like Discord)
        const rawLevel = Math.min(1, Math.max(rms * 5.2, peak * 1.15));
        const prev = micTestSmoothLevelRef.current;
        const smoothed =
          rawLevel > prev ? prev * 0.35 + rawLevel * 0.65 : prev * 0.82 + rawLevel * 0.18;
        micTestSmoothLevelRef.current = smoothed < 0.008 ? 0 : smoothed;
        setMicTestLevel(micTestSmoothLevelRef.current);

        if (rms > 0.012 || peak > 0.05) {
          micTestPeakAtRef.current = Date.now();
          setMicTestDetected(true);
        } else if (Date.now() - micTestPeakAtRef.current > 1800) {
          setMicTestDetected(false);
        }
        micTestRafRef.current = window.requestAnimationFrame(tick);
      };
      micTestRafRef.current = window.requestAnimationFrame(tick);
    } catch (err) {
      stopMicTest();
      const name = err instanceof Error ? err.name : '';
      if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
        setMicTestError('Microphone permission denied. Allow mic access in your browser settings.');
      } else if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
        setMicTestError('No microphone detected on this device.');
      } else {
        setMicTestError(
          err instanceof Error && err.message
            ? err.message
            : 'Unable to access microphone.'
        );
      }
    }
  };

  useEffect(() => {
    if (tab === 'voice') {
      void refreshInputDevices();
    } else if (micTesting) {
      stopMicTest();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab]);

  useEffect(() => {
    return () => {
      stopMicTest();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const [connectedServices, setConnectedServices] = useState({
    github: true,
    discord: false,
    spotify: true,
    steam: false,
  });
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [uploadingBanner, setUploadingBanner] = useState(false);
  const [cropAvatarSrc, setCropAvatarSrc] = useState<string | null>(null);
  const avatarFileInputRef = useRef<HTMLInputElement | null>(null);
  const bannerFileInputRef = useRef<HTMLInputElement | null>(null);

  const handleApplyCroppedAvatar = async (croppedDataUrl: string) => {
    setCropAvatarSrc(null);
    setError(null);
    setUploadingAvatar(true);
    try {
      const croppedFile = dataUrlToFile(croppedDataUrl, 'profile-avatar');
      const uploadedUrl = await uploadProfileMedia(
        croppedFile,
        profile.uid,
        'avatar'
      );
      setDraft((d) => ({ ...d, avatar: uploadedUrl }));
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to upload cropped avatar to Cloudflare R2.'
      );
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleUploadFile = async (
    file: File | undefined,
    kind: 'avatar' | 'banner'
  ) => {
    if (!file) return;
    setError(null);

    if (kind === 'avatar') {
      const isImage =
        file.type.startsWith('image/') ||
        /\.(png|jpe?g|webp|gif|bmp|avif)$/i.test(file.name || '');
      if (!isImage) {
        setError('Please select an image file for your avatar.');
        return;
      }
      const isGif =
        file.type === 'image/gif' || /\.gif$/i.test(file.name || '');
      if (!isGif) {
        try {
          const rawDataUrl = await new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(String(reader.result ?? ''));
            reader.onerror = () =>
              reject(new Error('Failed to read image file.'));
            reader.readAsDataURL(file);
          });
          if (!rawDataUrl) {
            setError('Unable to read that image file.');
            return;
          }
          setCropAvatarSrc(rawDataUrl);
          return;
        } catch {
          setError('Unable to read that image file.');
          return;
        }
      }
    }

    if (kind === 'avatar') setUploadingAvatar(true);
    else setUploadingBanner(true);

    try {
      const uploadedUrl = await uploadProfileMedia(file, profile.uid, kind);
      setDraft((d) =>
        kind === 'avatar'
          ? { ...d, avatar: uploadedUrl }
          : { ...d, banner: uploadedUrl }
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to upload image file.'
      );
    } finally {
      if (kind === 'avatar') setUploadingAvatar(false);
      else setUploadingBanner(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const v = validateProfileDraft(draft);
    if (v.displayName || v.username || v.avatar) {
      setError(v.displayName || v.username || v.avatar || 'Invalid input.');
      return;
    }
    setSaving(true);
    try {
      onSaveVoiceSettings?.(voiceDraft);
      await onSave(draft);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const ANIMATED_VIBES = [
    '⚡ Gaming & Hacking',
    '🔥 Leveling Up',
    '🎧 Vibing to Music',
    '☕ Coding & Coffee',
    '🌙 AFK / Late Night',
    '👑 Server Owner',
  ];

  const PROFILE_EFFECTS = [
    { id: 'sparkle', label: '✨ Cyberpunk Sparkle', desc: 'Floating neon particles' },
    { id: 'nebula', label: '🌌 Nebula Stars', desc: 'Cosmic sparkling aura' },
    { id: 'flame', label: '🔥 Neon Flame', desc: 'Warm animated energy' },
    { id: 'crown', label: '👑 Royal Crown', desc: 'Elite member glow' },
  ];

  const ACCENT_COLORS = [
    { id: '#4B55F6', label: 'Periwinkle Blue', bg: '#4B55F6' },
    { id: '#48E58B', label: 'Matrix Emerald', bg: '#48E58B' },
    { id: '#F43F5E', label: 'Crimson Rose', bg: '#F43F5E' },
    { id: '#F59E0B', label: 'Amber Gold', bg: '#F59E0B' },
    { id: '#8B5CF6', label: 'Electric Purple', bg: '#8B5CF6' },
    { id: '#EC4899', label: 'Hot Pink', bg: '#EC4899' },
  ];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="user-settings-title"
      className="fixed inset-0 z-50 flex h-[100dvh] w-full flex-col overflow-hidden bg-[#1E2235]"
    >
      <div className="flex h-full w-full overflow-hidden rounded-none border-0 bg-[#1E2235] text-white">
        {/* Left Sidebar navigation matching Discord settings (full-screen menu on mobile) */}
        <aside
          aria-label="User settings navigation"
          className={`${
            mobilePanel === 'menu' ? 'flex' : 'hidden'
          } w-full shrink-0 flex-col justify-between overflow-y-auto border-r-0 border-[#11131C] bg-[#171A29] p-4 pb-[max(1rem,env(safe-area-inset-bottom))] md:flex md:w-64 md:border-r-2 md:pb-4`}
        >
          <div className="space-y-6">
            {/* Mobile-only Settings Menu Header */}
            <div className="flex items-center justify-between border-b border-white/10 pb-3 md:hidden">
              <span className="font-display text-base font-extrabold text-white">
                Settings
              </span>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close settings"
                className="flex h-8 w-8 items-center justify-center rounded-lg border-[1.5px] border-[#11131C] bg-white text-[#11131C] hover:bg-[#FFE4E8]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div>
              <p className="px-3 pb-2 font-mono text-[10px] font-extrabold tracking-wider text-[#8A95C5] uppercase">
                User Settings
              </p>
              <nav aria-label="Settings sections" className="space-y-1">
                <button
                  type="button"
                  onClick={() => selectSettingsTab('profile')}
                  className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-xs font-extrabold transition-colors md:py-2 ${
                    tab === 'profile'
                      ? 'bg-[#4B55F6] text-white shadow-[2px_2px_0px_#11131C]'
                      : 'text-[#C5CDFA] hover:bg-[#252B43] hover:text-white'
                  }`}
                >
                  <span>Edit Profile & Vibe</span>
                </button>
                <button
                  type="button"
                  onClick={() => selectSettingsTab('account')}
                  className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-xs font-extrabold transition-colors md:py-2 ${
                    tab === 'account'
                      ? 'bg-[#4B55F6] text-white shadow-[2px_2px_0px_#11131C]'
                      : 'text-[#C5CDFA] hover:bg-[#252B43] hover:text-white'
                  }`}
                >
                  <span>My Account & Security</span>
                </button>
                <button
                  type="button"
                  onClick={() => selectSettingsTab('connections')}
                  className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-xs font-extrabold transition-colors md:py-2 ${
                    tab === 'connections'
                      ? 'bg-[#4B55F6] text-white shadow-[2px_2px_0px_#11131C]'
                      : 'text-[#C5CDFA] hover:bg-[#252B43] hover:text-white'
                  }`}
                >
                  <span>Connected Accounts</span>
                </button>
              </nav>
            </div>

            <div className="border-t border-white/10 pt-4">
              <p className="px-3 pb-2 font-mono text-[10px] font-extrabold tracking-wider text-[#8A95C5] uppercase">
                App Settings
              </p>
              <nav aria-label="App settings sections" className="space-y-1">
                <button
                  type="button"
                  onClick={() => selectSettingsTab('appearance')}
                  className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-xs font-extrabold transition-colors md:py-2 ${
                    tab === 'appearance'
                      ? 'bg-[#4B55F6] text-white shadow-[2px_2px_0px_#11131C]'
                      : 'text-[#C5CDFA] hover:bg-[#252B43] hover:text-white'
                  }`}
                >
                  <span>Appearance & Themes</span>
                </button>
                <button
                  type="button"
                  onClick={() => selectSettingsTab('voice')}
                  className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-xs font-extrabold transition-colors md:py-2 ${
                    tab === 'voice'
                      ? 'bg-[#4B55F6] text-white shadow-[2px_2px_0px_#11131C]'
                      : 'text-[#C5CDFA] hover:bg-[#252B43] hover:text-white'
                  }`}
                >
                  <span>Voice & Video</span>
                </button>
                <button
                  type="button"
                  onClick={() => selectSettingsTab('keybinds')}
                  className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-xs font-extrabold transition-colors md:py-2 ${
                    tab === 'keybinds'
                      ? 'bg-[#4B55F6] text-white shadow-[2px_2px_0px_#11131C]'
                      : 'text-[#C5CDFA] hover:bg-[#252B43] hover:text-white'
                  }`}
                >
                  <span>Keybinds</span>
                </button>
                <button
                  type="button"
                  onClick={() => selectSettingsTab('notifications')}
                  className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-xs font-extrabold transition-colors md:py-2 ${
                    tab === 'notifications'
                      ? 'bg-[#4B55F6] text-white shadow-[2px_2px_0px_#11131C]'
                      : 'text-[#C5CDFA] hover:bg-[#252B43] hover:text-white'
                  }`}
                >
                  <span>Notifications</span>
                </button>
                <button
                  type="button"
                  onClick={() => selectSettingsTab('privacy')}
                  className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-xs font-extrabold transition-colors md:py-2 ${
                    tab === 'privacy'
                      ? 'bg-[#4B55F6] text-white shadow-[2px_2px_0px_#11131C]'
                      : 'text-[#C5CDFA] hover:bg-[#252B43] hover:text-white'
                  }`}
                >
                  <span>Privacy & Safety</span>
                </button>
              </nav>
            </div>

            <div className="border-t border-white/10 pt-4">
              <p className="px-3 pb-2 font-mono text-[10px] font-extrabold tracking-wider text-[#8A95C5] uppercase">
                Billing & Nitro
              </p>
              <div className="space-y-1">
                <button
                  type="button"
                  onClick={() => selectSettingsTab('invoices')}
                  className={`flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-left text-xs font-extrabold transition-colors md:py-2 ${
                    tab === 'invoices'
                      ? 'bg-[#48E58B] text-[#11131C] shadow-[2px_2px_0px_#11131C]'
                      : 'text-[#C5CDFA] hover:bg-[#252B43] hover:text-white'
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <Receipt className="h-3.5 w-3.5" />
                    <span>Purchase Invoices</span>
                  </span>
                  {purchaseInvoices.length > 0 && (
                    <span
                      className={`rounded-md px-1.5 py-0.5 font-mono text-[10px] font-extrabold tabular-nums ${
                        tab === 'invoices'
                          ? 'bg-[#11131C] text-[#48E58B]'
                          : 'bg-[#252B43] text-[#48E58B]'
                      }`}
                    >
                      {purchaseInvoices.length}
                    </span>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => selectSettingsTab('nitro')}
                  className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-xs font-extrabold transition-colors md:py-2 ${
                    tab === 'nitro'
                      ? 'bg-[#F43F5E] text-white shadow-[2px_2px_0px_#11131C]'
                      : 'text-[#F43F5E] hover:bg-[#252B43]'
                  }`}
                >
                  <span>⚡ Voskchat Nitro &amp; Boosts</span>
                </button>
              </div>
            </div>
          </div>

          <div className="mt-6 border-t border-white/10 pt-4">
            <button
              type="button"
              onClick={onSignOut}
              className="flex w-full items-center gap-2 rounded-xl border-[1.5px] border-[#11131C] bg-[#FFE4E8] px-3 py-2.5 text-xs font-extrabold text-[#9F1239] shadow-[2px_2px_0px_#11131C] hover:bg-[#F43F5E] hover:text-white"
            >
              <LogOut className="h-4 w-4" />
              <span>Log Out</span>
            </button>
          </div>
        </aside>

        {/* Main Content Body (full-screen detail on mobile with Back button) */}
        <div
          className={`${
            mobilePanel === 'detail' ? 'flex' : 'hidden'
          } min-w-0 flex-1 flex-col overflow-hidden bg-[#1E2235] md:flex`}
        >
          <header className="flex h-14 shrink-0 items-center justify-between gap-2 border-b-2 border-[#11131C] px-3 sm:px-6">
            <div className="flex min-w-0 items-center gap-2">
              <button
                type="button"
                onClick={() => setMobilePanel('menu')}
                aria-label="Back to settings menu"
                className="flex h-8 shrink-0 items-center gap-1 rounded-lg border-[1.5px] border-white/20 bg-[#252B43] px-2 text-xs font-extrabold text-white hover:bg-[#313857] md:hidden"
              >
                <ChevronLeft className="h-4 w-4" />
                <span>Back</span>
              </button>
              <h2
                id="user-settings-title"
                className="truncate font-display text-sm font-extrabold text-white sm:text-base"
              >
                {tab === 'profile'
                  ? 'User Profile & Customization'
                  : tab === 'account'
                  ? 'My Account & Security'
                  : tab === 'connections'
                  ? 'Connected Accounts'
                  : tab === 'appearance'
                  ? 'Appearance & Themes'
                  : tab === 'voice'
                  ? 'Voice & Video Settings'
                  : tab === 'keybinds'
                  ? 'Keybinds & Push to Talk'
                  : tab === 'notifications'
                  ? 'Notification & Sound Cues'
                  : tab === 'privacy'
                  ? 'Privacy & Safety'
                  : tab === 'invoices'
                  ? 'Purchase History & Invoices'
                  : 'Voskchat Nitro & Server Boosts'}
              </h2>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close settings"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border-[1.5px] border-[#11131C] bg-white text-[#11131C] hover:bg-[#FFE4E8]"
            >
              <X className="h-4 w-4" />
            </button>
          </header>

          <form
            onSubmit={handleSubmit}
            className="flex min-h-0 flex-1 flex-col overflow-hidden"
          >
            <div className="min-h-0 flex-1 space-y-6 overflow-y-auto p-4 sm:p-6">
            {tab === 'profile' ? (
              <div className="space-y-6">
                {/* Banner Customization */}
                <div>
                  <label className="mb-2 block text-xs font-extrabold tracking-wide text-[#8A95C5] uppercase">
                    Profile Banner
                  </label>
                  <input
                    ref={bannerFileInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      e.target.value = '';
                      void handleUploadFile(file, 'banner');
                    }}
                  />
                  <div
                    role="button"
                    tabIndex={0}
                    onClick={() => bannerFileInputRef.current?.click()}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        bannerFileInputRef.current?.click();
                      }
                    }}
                    className="group relative h-24 w-full cursor-pointer overflow-hidden rounded-xl border-2 border-[#11131C] bg-[#171A29] bg-cover bg-center shadow-[3px_3px_0px_#11131C]"
                    style={{
                      backgroundImage: draft.banner
                        ? `url(${draft.banner})`
                        : 'linear-gradient(135deg, #4B55F6, #8B5CF6)',
                    }}
                  >
                    <div className="absolute inset-0 flex items-center justify-center bg-[#11131C]/35 opacity-0 transition-opacity group-hover:opacity-100">
                      <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#11131C] bg-white px-3 py-1.5 text-xs font-extrabold text-[#11131C] shadow-[2px_2px_0px_#11131C]">
                        <ImagePlus className="h-3.5 w-3.5" />
                        <span>Click to upload banner</span>
                      </span>
                    </div>
                  </div>
                  <div className="mt-2.5 flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={uploadingBanner}
                      onClick={() => bannerFileInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 rounded-xl border-2 border-[#11131C] bg-[#4B55F6] px-3.5 py-2 text-xs font-extrabold text-white shadow-[2px_2px_0px_#11131C] hover:bg-[#3B44D9] disabled:opacity-60"
                    >
                      {uploadingBanner ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Upload className="h-3.5 w-3.5" />
                      )}
                      <span>
                        {uploadingBanner
                          ? 'Uploading Banner...'
                          : 'Upload Banner from Computer'}
                      </span>
                    </button>
                    {draft.banner && (
                      <button
                        type="button"
                        onClick={() =>
                          setDraft((d) => ({ ...d, banner: '' }))
                        }
                        className="inline-flex items-center gap-1 rounded-xl border-2 border-[#11131C] bg-[#171A29] px-3 py-2 text-xs font-bold text-[#FCA5A5] shadow-[2px_2px_0px_#11131C] hover:bg-[#252B43]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>Remove</span>
                      </button>
                    )}
                    <span className="text-[11px] font-medium text-[#8A95C5]">
                      PNG, JPG, GIF, or WebP
                    </span>
                  </div>
                </div>

                {/* Avatar selection & direct file upload */}
                <div>
                  <label className="mb-2 block text-xs font-extrabold tracking-wide text-[#8A95C5] uppercase">
                    Profile Avatar
                  </label>
                  <input
                    ref={avatarFileInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      e.target.value = '';
                      void handleUploadFile(file, 'avatar');
                    }}
                  />
                  <div className="mb-3 flex flex-wrap items-center gap-3 rounded-xl border-2 border-[#11131C] bg-[#171A29] p-3 shadow-[2px_2px_0px_#11131C]">
                    <img
                      src={draft.avatar}
                      alt="Current avatar preview"
                      className="h-14 w-14 shrink-0 rounded-full border-2 border-[#48E58B] bg-white object-cover"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-extrabold text-white">
                        Upload Photo or GIF
                      </p>
                      <p className="text-[11px] text-[#8A95C5]">
                        Pick any picture or animated GIF directly from your computer.
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      {draft.avatar && (
                        <button
                          type="button"
                          disabled={uploadingAvatar}
                          onClick={() => setCropAvatarSrc(draft.avatar)}
                          className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border-2 border-[#11131C] bg-white px-3 py-2 text-xs font-extrabold text-[#11131C] shadow-[2px_2px_0px_#11131C] hover:-translate-y-0.5 disabled:opacity-60"
                        >
                          <Crop className="h-3.5 w-3.5" />
                          <span>Crop</span>
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={uploadingAvatar}
                        onClick={() => avatarFileInputRef.current?.click()}
                        className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border-2 border-[#11131C] bg-[#48E58B] px-3.5 py-2 text-xs font-extrabold text-[#11131C] shadow-[2px_2px_0px_#11131C] hover:-translate-y-0.5 disabled:opacity-60"
                      >
                        {uploadingAvatar ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Upload className="h-3.5 w-3.5" />
                        )}
                        <span>
                          {uploadingAvatar ? 'Uploading...' : 'Choose File'}
                        </span>
                      </button>
                    </div>
                  </div>

                  <p className="mb-2 text-[11px] font-bold text-[#8A95C5]">
                    Or Pick a Cartoon Preset
                  </p>
                  <div className="flex flex-wrap items-center gap-3">
                    {CARTOON_AVATAR_PRESETS.map((preset) => (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() =>
                          setDraft((d) => ({ ...d, avatar: preset.image }))
                        }
                        className={`group relative rounded-full border-2 border-[#11131C] p-0.5 transition-transform hover:scale-105 ${
                          draft.avatar === preset.image
                            ? 'bg-[#48E58B] ring-4 ring-[#48E58B]/30'
                            : 'bg-white'
                        }`}
                      >
                        <img
                          src={preset.image}
                          alt={preset.label}
                          className="h-14 w-14 rounded-full object-cover"
                        />
                        <span className="absolute -bottom-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full border border-[#11131C] bg-[#4B55F6] text-[10px] text-white">
                          ✨
                        </span>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1.5 block text-xs font-bold text-[#C5CDFA]">
                      Display Name
                    </label>
                    <input
                      type="text"
                      maxLength={ACCOUNT_LIMITS.DISPLAY_NAME_MAX}
                      value={draft.displayName}
                      onChange={(e) =>
                        setDraft((d) => ({ ...d, displayName: e.target.value }))
                      }
                      className="h-11 w-full rounded-xl border-2 border-[#11131C] bg-[#171A29] px-3.5 text-sm font-semibold text-white shadow-[2px_2px_0px_#11131C] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-bold text-[#C5CDFA]">
                      Username
                    </label>
                    <input
                      type="text"
                      maxLength={ACCOUNT_LIMITS.USERNAME_MAX}
                      value={draft.username}
                      onChange={(e) =>
                        setDraft((d) => ({
                          ...d,
                          username: sanitizeUsername(e.target.value),
                        }))
                      }
                      className="h-11 w-full rounded-xl border-2 border-[#11131C] bg-[#171A29] px-3.5 font-mono text-sm font-bold text-white shadow-[2px_2px_0px_#11131C] focus:outline-none"
                    />
                  </div>
                </div>

                {/* About Me / Bio */}
                <div>
                  <label className="mb-1.5 block text-xs font-bold text-[#C5CDFA]">
                    About Me / Bio (Markdown Supported)
                  </label>
                  <textarea
                    rows={3}
                    maxLength={190}
                    value={draft.aboutMe}
                    onChange={(e) =>
                      setDraft((d) => ({ ...d, aboutMe: e.target.value }))
                    }
                    placeholder="Tell the world about yourself, your tech stack, or gaming setup..."
                    className="w-full rounded-xl border-2 border-[#11131C] bg-[#171A29] p-3 text-sm text-white shadow-[2px_2px_0px_#11131C] focus:outline-none"
                  />
                  <p className="mt-1 text-[11px] text-[#8A95C5]">
                    You can use markdown and links in your bio. (190 characters max)
                  </p>
                </div>

                {/* Profile Card Theme (10 Presets + Custom + Color Picker) */}
                <div>
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <label className="text-xs font-extrabold tracking-wide text-[#8A95C5] uppercase">
                      Profile Card Theme
                    </label>
                    <span className="font-mono text-[10px] font-bold text-[#A5AEFF]">
                      Visible to everyone
                    </span>
                  </div>

                  {/* Mini Live Preview Card */}
                  {(() => {
                    const previewStyle = resolveProfileThemeStyle(draft.profileTheme);
                    return (
                      <div
                        style={
                          previewStyle
                            ? {
                                backgroundImage: previewStyle.cardBackground,
                                color: previewStyle.textColor,
                                borderColor: previewStyle.isDarkText ? '#11131C' : previewStyle.accent,
                              }
                            : undefined
                        }
                        className="mb-3 overflow-hidden rounded-2xl border-2 border-[#11131C] bg-[#242A42] p-3.5 shadow-[3px_3px_0px_#11131C]"
                      >
                        <div className="flex items-center gap-3">
                          <img
                            src={draft.avatar}
                            alt=""
                            className="h-11 w-11 shrink-0 rounded-full border-2 border-[#11131C] bg-white object-cover"
                          />
                          <div className="min-w-0 flex-1">
                            <p
                              style={previewStyle ? { color: previewStyle.textColor } : undefined}
                              className="truncate font-display text-sm font-extrabold text-white"
                            >
                              {draft.displayName || 'Your Name'}
                            </p>
                            <p
                              style={previewStyle ? { color: previewStyle.subTextColor } : undefined}
                              className="truncate font-mono text-[11px] font-semibold text-[#C5CDFA]"
                            >
                              @{draft.username || 'you'} ·{' '}
                              {previewStyle ? previewStyle.name : 'Classic Card'}
                            </p>
                          </div>
                        </div>
                      </div>
                    );
                  })()}

                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {/* Reset / Default option */}
                    <button
                      type="button"
                      onClick={() => {
                        setCustomThemeOpen(false);
                        setDraft((d) => ({ ...d, profileTheme: null }));
                      }}
                      className={`flex items-center gap-2 rounded-xl border-2 px-2.5 py-2 text-left text-xs font-bold transition-all ${
                        !draft.profileTheme
                          ? 'border-[#48E58B] bg-[#252B43] text-white ring-2 ring-[#48E58B]/40'
                          : 'border-[#11131C] bg-[#171A29] text-[#C5CDFA] hover:bg-[#252B43]'
                      }`}
                    >
                      <span className="h-5 w-5 shrink-0 rounded-full border border-white/25 bg-[#242A42]" />
                      <span className="truncate">Default</span>
                    </button>

                    {/* 10 Handcrafted Gradient Models */}
                    {PROFILE_THEME_PRESETS.map((preset) => {
                      const active = draft.profileTheme === preset.id;
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => {
                            setCustomThemeOpen(false);
                            setCustomPrimaryColor(preset.primary);
                            setCustomSecondaryColor(preset.secondary);
                            setDraft((d) => ({ ...d, profileTheme: preset.id }));
                          }}
                          className={`flex items-center gap-2 rounded-xl border-2 px-2.5 py-2 text-left text-xs font-bold transition-all ${
                            active
                              ? 'border-white bg-[#252B43] text-white ring-2 ring-[#48E58B]/50'
                              : 'border-[#11131C] bg-[#171A29] text-[#C5CDFA] hover:bg-[#252B43]'
                          }`}
                        >
                          <span
                            className="h-5 w-5 shrink-0 rounded-full border border-[#11131C]"
                            style={{
                              backgroundImage: `linear-gradient(135deg, ${preset.primary} 0%, ${preset.secondary} 100%)`,
                            }}
                          />
                          <span className="truncate">{preset.name}</span>
                        </button>
                      );
                    })}

                    {/* + Custom Color Picker Trigger */}
                    <button
                      type="button"
                      onClick={() => {
                        setCustomThemeOpen(true);
                        setDraft((d) => ({
                          ...d,
                          profileTheme: buildCustomProfileTheme(
                            customPrimaryColor,
                            customSecondaryColor
                          ),
                        }));
                      }}
                      className={`flex items-center gap-2 rounded-xl border-2 border-dashed px-2.5 py-2 text-left text-xs font-extrabold transition-all ${
                        draft.profileTheme?.startsWith('custom:') || customThemeOpen
                          ? 'border-[#48E58B] bg-[#252B43] text-white'
                          : 'border-[#4B55F6] bg-[#171A29] text-[#A5AEFF] hover:bg-[#252B43]'
                      }`}
                    >
                      <span
                        className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-[#11131C] bg-[#4B55F6] text-white"
                        style={
                          draft.profileTheme?.startsWith('custom:')
                            ? {
                                backgroundImage: `linear-gradient(135deg, ${customPrimaryColor} 0%, ${customSecondaryColor} 100%)`,
                              }
                            : undefined
                        }
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </span>
                      <span className="truncate">Custom Color</span>
                    </button>
                  </div>

                  {customThemeOpen && (
                    <div className="mt-3 flex flex-wrap items-center gap-4 rounded-xl border-2 border-[#11131C] bg-[#171A29] p-3">
                      <label className="flex items-center gap-2.5 text-xs font-bold text-[#C5CDFA]">
                        <input
                          type="color"
                          value={customPrimaryColor}
                          onChange={(e) => {
                            const nextPrimary = e.target.value;
                            setCustomPrimaryColor(nextPrimary);
                            setDraft((d) => ({
                              ...d,
                              profileTheme: buildCustomProfileTheme(
                                nextPrimary,
                                customSecondaryColor
                              ),
                            }));
                          }}
                          className="h-9 w-11 cursor-pointer rounded-lg border border-white/20 bg-transparent"
                        />
                        <span>
                          Top Color
                          <span className="block font-mono text-[10px] text-[#8A95C5]">
                            {customPrimaryColor.toUpperCase()}
                          </span>
                        </span>
                      </label>

                      <label className="flex items-center gap-2.5 text-xs font-bold text-[#C5CDFA]">
                        <input
                          type="color"
                          value={customSecondaryColor}
                          onChange={(e) => {
                            const nextSecondary = e.target.value;
                            setCustomSecondaryColor(nextSecondary);
                            setDraft((d) => ({
                              ...d,
                              profileTheme: buildCustomProfileTheme(
                                customPrimaryColor,
                                nextSecondary
                              ),
                            }));
                          }}
                          className="h-9 w-11 cursor-pointer rounded-lg border border-white/20 bg-transparent"
                        />
                        <span>
                          Bottom Color
                          <span className="block font-mono text-[10px] text-[#8A95C5]">
                            {customSecondaryColor.toUpperCase()}
                          </span>
                        </span>
                      </label>
                    </div>
                  )}
                </div>

                {/* Accent Color */}
                <div>
                  <label className="mb-2 block text-xs font-extrabold tracking-wide text-[#8A95C5] uppercase">
                    Profile Accent Color
                  </label>
                  <div className="flex flex-wrap gap-3">
                    {ACCENT_COLORS.map((col) => (
                      <button
                        key={col.id}
                        type="button"
                        onClick={() =>
                          setDraft((d) => ({ ...d, accentColor: col.id }))
                        }
                        className={`flex items-center gap-2 rounded-xl border-2 border-[#11131C] px-3 py-2 text-xs font-bold shadow-[2px_2px_0px_#11131C] ${
                          draft.accentColor === col.id
                            ? 'ring-4 ring-white/30'
                            : ''
                        }`}
                        style={{ backgroundColor: col.bg }}
                      >
                        <span className="h-3 w-3 rounded-full bg-white shadow-sm" />
                        <span>{col.label}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Profile Effect / Vibe */}
                <div>
                  <label className="mb-2 block text-xs font-extrabold tracking-wide text-[#8A95C5] uppercase">
                    Animated Profile Effect & Avatar Vibe
                  </label>
                  <div className="grid gap-3 sm:grid-cols-2">
                    {PROFILE_EFFECTS.map((eff) => (
                      <button
                        key={eff.id}
                        type="button"
                        onClick={() =>
                          setDraft((d) => ({ ...d, profileEffect: eff.id }))
                        }
                        className={`flex flex-col rounded-xl border-2 border-[#11131C] p-3 text-left transition-all shadow-[2px_2px_0px_#11131C] ${
                          draft.profileEffect === eff.id
                            ? 'bg-[#4B55F6] text-white ring-2 ring-white/50'
                            : 'bg-[#171A29] text-[#C5CDFA] hover:bg-[#252B43]'
                        }`}
                      >
                        <span className="text-xs font-extrabold">{eff.label}</span>
                        <span className="text-[11px] opacity-80">{eff.desc}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-bold text-[#C5CDFA]">
                    Custom Status / Quick Vibe
                  </label>
                  <input
                    type="text"
                    maxLength={ACCOUNT_LIMITS.CUSTOM_STATUS_MAX}
                    value={draft.customStatus}
                    onChange={(e) =>
                      setDraft((d) => ({ ...d, customStatus: e.target.value }))
                    }
                    placeholder="e.g. ⚡ Gaming & Hacking"
                    className="h-11 w-full rounded-xl border-2 border-[#11131C] bg-[#171A29] px-3.5 text-sm font-medium text-white shadow-[2px_2px_0px_#11131C] focus:outline-none"
                  />
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {ANIMATED_VIBES.map((vibe) => (
                      <button
                        key={vibe}
                        type="button"
                        onClick={() =>
                          setDraft((d) => ({ ...d, customStatus: vibe }))
                        }
                        className="rounded-lg border border-white/15 bg-[#171A29] px-2.5 py-1 text-[11px] font-bold text-[#C5CDFA] hover:bg-[#4B55F6] hover:text-white"
                      >
                        {vibe}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Quick Shortcut to Shop Purchase Invoices */}
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border-2 border-[#11131C] bg-[#171A29] p-4 shadow-[3px_3px_0px_#11131C]">
                  <div className="flex items-center gap-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-[#103227] text-[#48E58B]">
                      <Receipt className="h-5 w-5" />
                    </span>
                    <div>
                      <p className="text-xs font-extrabold text-white">
                        Shop Purchases &amp; Invoices ({purchaseInvoices.length})
                      </p>
                      <p className="font-mono text-[11px] text-[#8A95C5]">
                        {purchaseInvoices[0]
                          ? `Latest: ${purchaseInvoices[0].itemName} · ${purchaseInvoices[0].invoiceId}`
                          : 'View your Vcoin decoration receipts and Invoice IDs'}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setTab('invoices')}
                    className="ink-btn rounded-xl bg-[#48E58B] px-3.5 py-2 text-xs font-extrabold text-[#11131C]"
                  >
                    View Invoices
                  </button>
                </div>
              </div>
            ) : tab === 'account' ? (
              <div className="space-y-4">
                <div className="rounded-2xl border-2 border-[#11131C] bg-[#171A29] p-5 shadow-[3px_3px_0px_#11131C]">
                  <p className="font-mono text-[10px] font-extrabold tracking-wider text-[#8A95C5] uppercase">
                    Account Information
                  </p>
                  <div className="mt-4 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-[#8A95C5]">Username</p>
                        <p className="truncate font-mono text-sm font-extrabold text-white">
                          @{draft.username}
                        </p>
                      </div>
                      <span className="shrink-0 rounded-xl border border-white/20 bg-[#252B43] px-3 py-1.5 text-xs font-bold text-white">
                        Verified Tag
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-[#8A95C5]">Email Address</p>
                        <p className="truncate font-mono text-sm font-semibold text-white">
                          {emailRevealed ? profile.email : '••••••••••••@gmail.com'}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setEmailRevealed(!emailRevealed)}
                        className="shrink-0 rounded-xl border border-white/20 bg-[#252B43] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#4B55F6]"
                      >
                        {emailRevealed ? 'Hide' : 'Reveal'}
                      </button>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-[#8A95C5]">Phone Number</p>
                        <p className="truncate font-mono text-sm font-semibold text-white">
                          {phoneRevealed ? '+1 (555) 382-9028' : '+1 ••••••••• 9028'}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setPhoneRevealed(!phoneRevealed)}
                        className="shrink-0 rounded-xl border border-white/20 bg-[#252B43] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#4B55F6]"
                      >
                        {phoneRevealed ? 'Hide' : 'Reveal'}
                      </button>
                    </div>
                  </div>
                </div>

                <div className="rounded-2xl border-2 border-[#11131C] bg-[#171A29] p-5 shadow-[3px_3px_0px_#11131C]">
                  <h3 className="font-display text-sm font-extrabold text-white">
                    Password & Authentication
                  </h3>
                  <div className="mt-4 flex items-center justify-between">
                    <div>
                      <p className="text-xs font-bold text-white">Two-Factor Authentication (2FA)</p>
                      <p className="text-xs text-[#8A95C5]">Protect your server ownership with authenticator app.</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setTwoFaEnabled(!twoFaEnabled)}
                      className={`rounded-xl border-2 border-[#11131C] px-4 py-2 text-xs font-extrabold shadow-[2px_2px_0px_#11131C] ${
                        twoFaEnabled ? 'bg-[#48E58B] text-[#11131C]' : 'bg-[#F43F5E] text-white'
                      }`}
                    >
                      {twoFaEnabled ? 'Enabled 🛡️' : 'Disabled'}
                    </button>
                  </div>
                </div>

                <div className="rounded-2xl border-2 border-[#11131C] bg-[#171A29] p-5 shadow-[3px_3px_0px_#11131C]">
                  <h3 className="font-display text-sm font-extrabold text-[#F43F5E]">
                    Account Management
                  </h3>
                  <p className="mt-1 text-xs text-[#8A95C5]">
                    Disable your account or permanently delete your Voskchat profile and messages.
                  </p>
                  <div className="mt-4 flex gap-3">
                    <button
                      type="button"
                      onClick={onSignOut}
                      className="rounded-xl border-2 border-[#11131C] bg-[#FFE4E8] px-4 py-2 text-xs font-extrabold text-[#9F1239] shadow-[2px_2px_0px_#11131C]"
                    >
                      Disable Account
                    </button>
                  </div>
                </div>
              </div>
            ) : tab === 'connections' ? (
              <div className="space-y-4">
                <div className="rounded-2xl border-2 border-[#11131C] bg-[#171A29] p-5 shadow-[3px_3px_0px_#11131C]">
                  <h3 className="font-display text-sm font-extrabold text-white">
                    Connected Accounts & Integrations
                  </h3>
                  <p className="mt-1 text-xs text-[#8A95C5]">
                    Link your external accounts to display badges on your profile card.
                  </p>

                  <div className="mt-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#1E2235] p-3">
                      <div className="flex min-w-0 items-center gap-3">
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-black font-extrabold text-white">
                          GH
                        </span>
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-white">GitHub</p>
                          <p className="truncate text-[11px] text-[#48E58B]">Connected successfully</p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setConnectedServices((s) => ({ ...s, github: !s.github }))
                        }
                        className="shrink-0 rounded-xl border border-white/20 bg-[#252B43] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#F43F5E]"
                      >
                        {connectedServices.github ? 'Disconnect' : 'Connect'}
                      </button>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#1E2235] p-3">
                      <div className="flex min-w-0 items-center gap-3">
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#5865F2] font-extrabold text-white">
                          DC
                        </span>
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-white">Discord</p>
                          <p className="truncate text-[11px] text-[#8A95C5]">Sync roles & friends</p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setConnectedServices((s) => ({ ...s, discord: !s.discord }))
                        }
                        className="shrink-0 rounded-xl border border-white/20 bg-[#252B43] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#48E58B]"
                      >
                        {connectedServices.discord ? 'Disconnect' : 'Connect'}
                      </button>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#1E2235] p-3">
                      <div className="flex min-w-0 items-center gap-3">
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#1DB954] font-extrabold text-white">
                          SP
                        </span>
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-white">Spotify</p>
                          <p className="truncate text-[11px] text-[#48E58B]">Display listening activity</p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setConnectedServices((s) => ({ ...s, spotify: !s.spotify }))
                        }
                        className="shrink-0 rounded-xl border border-white/20 bg-[#252B43] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#F43F5E]"
                      >
                        {connectedServices.spotify ? 'Disconnect' : 'Connect'}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ) : tab === 'appearance' ? (
              <div className="space-y-4">
                <div className="rounded-2xl border-2 border-[#11131C] bg-[#171A29] p-5 shadow-[3px_3px_0px_#11131C]">
                  <h3 className="font-display text-sm font-extrabold text-white">
                    Theme & Style Mode
                  </h3>
                  <p className="mt-1 text-xs text-[#8A95C5]">
                    Select your custom app interface aesthetic.
                  </p>
                  <div className="mt-4 grid gap-3 sm:grid-cols-2">
                    <button
                      type="button"
                      onClick={() => {
                        setDraft((d) => ({ ...d, theme: 'periwinkle' }));
                        onPreviewTheme?.('light');
                      }}
                      className={`flex flex-col rounded-xl border-2 border-[#11131C] p-3 text-left shadow-[2px_2px_0px_#11131C] ${
                        draft.theme === 'periwinkle'
                          ? 'bg-[#4B55F6] text-white'
                          : 'bg-[#1E2235] text-[#C5CDFA]'
                      }`}
                    >
                      <span className="text-xs font-extrabold">Periwinkle Light (Default)</span>
                      <span className="text-[11px] opacity-85">Bright neo-cartoon periwinkle &amp; crisp ink</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setDraft((d) => ({ ...d, theme: 'midnight' }));
                        onPreviewTheme?.('dark');
                      }}
                      className={`flex flex-col rounded-xl border-2 border-[#11131C] p-3 text-left shadow-[2px_2px_0px_#11131C] ${
                        draft.theme === 'midnight'
                          ? 'bg-[#11131C] text-white ring-2 ring-[#48E58B]'
                          : 'bg-[#1E2235] text-[#C5CDFA]'
                      }`}
                    >
                      <span className="text-xs font-extrabold">Midnight Dark</span>
                      <span className="text-[11px] opacity-85">Deep slate night mode &amp; emerald accents</span>
                    </button>
                  </div>
                </div>

                <div className="rounded-2xl border-2 border-[#11131C] bg-[#171A29] p-5 shadow-[3px_3px_0px_#11131C]">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="flex items-center gap-2 font-display text-sm font-extrabold text-white">
                        <Palette className="h-4 w-4 text-[#A5AEFF]" />
                        <span>World Themes ({VOSK_PLUS_THEMES.length})</span>
                      </h3>
                      <p className="mt-1 text-xs text-[#8A95C5]">
                        Recolor the entire app in both Light and Dark mode. Pick any world below to apply instantly.
                      </p>
                    </div>
                    {activeWorldTheme !== 'default' && onApplyWorldTheme && (
                      <button
                        type="button"
                        onClick={() => onApplyWorldTheme(VOSK_PLUS_THEMES[0])}
                        className="rounded-xl border border-white/15 bg-[#252B43] px-3 py-1.5 text-[11px] font-bold text-[#DDE2FF] transition-colors hover:border-[#48E58B] hover:text-white"
                      >
                        Reset to Classic
                      </button>
                    )}
                  </div>

                  <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
                    {VOSK_PLUS_THEMES.map((preset) => {
                      const isActive = activeWorldTheme === preset.id;
                      const locked = preset.requiresVoskPlus && !hasVoskPlus;
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => {
                            if (locked) {
                              onOpenVoskPlus?.();
                              return;
                            }
                            onApplyWorldTheme?.(preset);
                          }}
                          className={`flex items-center gap-3 rounded-xl border-2 p-2.5 text-left transition-colors ${
                            isActive
                              ? 'border-[#48E58B] bg-[#242B49] text-white shadow-[2px_2px_0px_#06070C]'
                              : 'border-[#11131C] bg-[#1E2235] text-[#C5CDFA] hover:border-[#6366F1] hover:bg-[#252B43]'
                          }`}
                        >
                          <div
                            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border-2 border-[#11131C] bg-gradient-to-br ${preset.previewAtmosphereClass}`}
                          >
                            {isActive ? (
                              <Check className="h-4 w-4 text-white drop-shadow" />
                            ) : locked ? (
                              <Lock className="h-3.5 w-3.5 text-white/80" />
                            ) : null}
                          </div>

                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-2">
                              <span className="truncate text-xs font-extrabold text-white">
                                {preset.name}
                              </span>
                              <span className="shrink-0 font-mono text-[9px] font-bold uppercase tracking-wider text-[#A5AEFF]">
                                {isActive ? 'Active' : locked ? 'Vosk+' : preset.requiresVoskPlus ? 'Ready' : 'Free'}
                              </span>
                            </div>
                            <p className="truncate text-[10px] text-[#8A95C5]">
                              {preset.subtitle}
                            </p>
                            <div className="mt-1 flex items-center gap-1">
                              {preset.swatchClasses.map((swatch, idx) => (
                                <span
                                  key={idx}
                                  className={`h-2.5 w-4 rounded-sm border border-black/40 ${swatch}`}
                                />
                              ))}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  {!hasVoskPlus && onOpenVoskPlus && (
                    <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#4B55F6]/40 bg-[#4B55F6]/10 px-3.5 py-2.5">
                      <p className="text-xs font-medium text-[#DDE2FF]">
                        Unlock all {VOSK_PLUS_THEMES.length} full-app World Themes with Vosk+.
                      </p>
                      <button
                        type="button"
                        onClick={onOpenVoskPlus}
                        className="rounded-lg border-2 border-[#11131C] bg-[#4B55F6] px-3 py-1 text-xs font-extrabold text-white shadow-[2px_2px_0px_#11131C] hover:bg-[#3B44D9]"
                      >
                        Open Vosk+
                      </button>
                    </div>
                  )}
                </div>

                <div className="rounded-2xl border-2 border-[#11131C] bg-[#171A29] p-5 shadow-[3px_3px_0px_#11131C]">
                  <h3 className="font-display text-sm font-extrabold text-white">
                    Advanced Developer Tools
                  </h3>
                  <div className="mt-3 flex items-center justify-between">
                    <div>
                      <p className="text-xs font-bold text-white">Developer Mode</p>
                      <p className="text-xs text-[#8A95C5]">Exposes copy ID buttons in context menus and channel lists.</p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setDraft((d) => ({ ...d, developerMode: !d.developerMode }))
                      }
                      className={`rounded-xl border-2 border-[#11131C] px-4 py-2 text-xs font-extrabold shadow-[2px_2px_0px_#11131C] ${
                        draft.developerMode ? 'bg-[#48E58B] text-[#11131C]' : 'bg-[#252B43] text-white'
                      }`}
                    >
                      {draft.developerMode ? 'Enabled ⚡' : 'Disabled'}
                    </button>
                  </div>
                </div>
              </div>
            ) : tab === 'voice' ? (
              <div className="space-y-4">
                <div className="rounded-2xl border-2 border-[#11131C] bg-[#171A29] p-5 shadow-[3px_3px_0px_#11131C]">
                  <h3 className="font-display text-sm font-extrabold text-white">
                    Voice Input Mode
                  </h3>
                  <p className="mt-1 text-xs text-[#8A95C5]">
                    Choose between open mic (Voice Activity) or holding a key to speak (Push to Talk).
                  </p>

                  <div className="mt-4 grid gap-3 sm:grid-cols-2">
                    <button
                      type="button"
                      onClick={() =>
                        setVoiceDraft((v) => ({
                          ...v,
                          inputMode: 'voice_activity',
                        }))
                      }
                      className={`flex flex-col rounded-xl border-2 border-[#11131C] p-3.5 text-left shadow-[2px_2px_0px_#11131C] transition-colors ${
                        voiceDraft.inputMode === 'voice_activity'
                          ? 'bg-[#4B55F6] text-white ring-2 ring-white/40'
                          : 'bg-[#1E2235] text-[#C5CDFA] hover:bg-[#252B43]'
                      }`}
                    >
                      <span className="flex items-center gap-1.5 text-xs font-extrabold">
                        <Mic className="h-3.5 w-3.5" />
                        <span>Voice Activity</span>
                      </span>
                      <span className="mt-1 text-[11px] opacity-85">
                        Mic automatically transmits whenever you speak.
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        setVoiceDraft((v) => ({
                          ...v,
                          inputMode: 'push_to_talk',
                        }))
                      }
                      className={`flex flex-col rounded-xl border-2 border-[#11131C] p-3.5 text-left shadow-[2px_2px_0px_#11131C] transition-colors ${
                        voiceDraft.inputMode === 'push_to_talk'
                          ? 'bg-[#48E58B] text-[#11131C] ring-2 ring-white/40'
                          : 'bg-[#1E2235] text-[#C5CDFA] hover:bg-[#252B43]'
                      }`}
                    >
                      <span className="flex items-center gap-1.5 text-xs font-extrabold">
                        <Keyboard className="h-3.5 w-3.5" />
                        <span>Push to Talk</span>
                      </span>
                      <span className="mt-1 text-[11px] opacity-85">
                        Hold [{voiceDraft.pttKeyLabel || 'V'}] to transmit in voice channels.
                      </span>
                    </button>
                  </div>

                  {voiceDraft.inputMode === 'push_to_talk' && (
                    <div className="mt-4 space-y-3 rounded-xl border border-white/10 bg-[#1E2235] p-3.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <p className="text-xs font-extrabold text-white">
                            Push-to-Talk Shortcut
                          </p>
                          <p className="text-[11px] text-[#8A95C5]">
                            Click the button and press any key on your keyboard.
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setRecordingKeyFor((cur) =>
                              cur === 'ptt' ? null : 'ptt'
                            )
                          }
                          className={`rounded-xl border-2 border-[#11131C] px-3.5 py-2 font-mono text-xs font-extrabold shadow-[2px_2px_0px_#11131C] ${
                            recordingKeyFor === 'ptt'
                              ? 'animate-pulse bg-[#F43F5E] text-white'
                              : 'bg-[#48E58B] text-[#11131C]'
                          }`}
                        >
                          {recordingKeyFor === 'ptt'
                            ? 'Press any key...'
                            : `Key: ${voiceDraft.pttKeyLabel || 'V'}`}
                        </button>
                      </div>

                      <div>
                        <div className="mb-1 flex justify-between text-xs font-bold text-[#C5CDFA]">
                          <span>Push-to-Talk Release Delay</span>
                          <span>{voiceDraft.pttReleaseDelayMs} ms</span>
                        </div>
                        <input
                          type="range"
                          min="0"
                          max="1000"
                          step="50"
                          value={voiceDraft.pttReleaseDelayMs}
                          onChange={(e) =>
                            setVoiceDraft((v) => ({
                              ...v,
                              pttReleaseDelayMs: Number(e.target.value),
                            }))
                          }
                          className="w-full accent-[#48E58B]"
                        />
                      </div>
                    </div>
                  )}
                </div>

                <div className="rounded-2xl border-2 border-[#11131C] bg-[#171A29] p-5 shadow-[3px_3px_0px_#11131C]">
                  <h3 className="font-display text-sm font-extrabold text-white">
                    Voice & Video Settings (WebRTC Engine)
                  </h3>
                  <div className="mt-4 space-y-4">
                    <div>
                      <label className="mb-1.5 block text-xs font-bold text-[#C5CDFA]">
                        Input Device (Microphone)
                      </label>
                      <select
                        value={selectedInputDeviceId}
                        onChange={(e) => {
                          const nextId = e.target.value;
                          setSelectedInputDeviceId(nextId);
                          if (micTesting) {
                            void startMicTest(nextId);
                          }
                        }}
                        className="h-11 w-full rounded-xl border-2 border-[#11131C] bg-[#1E2235] px-3 text-sm font-semibold text-white shadow-[2px_2px_0px_#11131C]"
                      >
                        <option value="default">Default Microphone (System Default)</option>
                        {inputDevices
                          .filter((d) => d.deviceId && d.deviceId !== 'default')
                          .map((d, idx) => (
                            <option key={d.deviceId} value={d.deviceId}>
                              {d.label || `Microphone ${idx + 1}`}
                            </option>
                          ))}
                      </select>
                    </div>

                    <div>
                      <label className="mb-1.5 block text-xs font-bold text-[#C5CDFA]">
                        Output Device (Speaker / Headphones)
                      </label>
                      <select className="h-11 w-full rounded-xl border-2 border-[#11131C] bg-[#1E2235] px-3 text-sm font-semibold text-white shadow-[2px_2px_0px_#11131C]">
                        <option>Default Output (System Audio / Headphones)</option>
                        <option>Wireless Gaming Headset</option>
                      </select>
                    </div>

                    <div>
                      <div className="flex justify-between text-xs font-bold text-[#C5CDFA] mb-1">
                        <span>Input Volume</span>
                        <span>{micVolume}%</span>
                      </div>
                      <input
                        type="range"
                        min="0"
                        max="100"
                        value={micVolume}
                        onChange={(e) => setMicVolume(Number(e.target.value))}
                        className="w-full accent-[#48E58B]"
                      />
                    </div>

                    <div>
                      <div className="flex justify-between text-xs font-bold text-[#C5CDFA] mb-1">
                        <span>Output Volume</span>
                        <span>{outputVolume}%</span>
                      </div>
                      <input
                        type="range"
                        min="0"
                        max="100"
                        value={outputVolume}
                        onChange={(e) => setOutputVolume(Number(e.target.value))}
                        className="w-full accent-[#4B55F6]"
                      />
                    </div>

                    <div className="pt-2">
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                        <button
                          type="button"
                          onClick={() => {
                            if (micTesting) {
                              stopMicTest();
                            } else {
                              void startMicTest();
                            }
                          }}
                          className={`shrink-0 rounded-xl border-2 border-[#11131C] px-4 py-2.5 text-xs font-extrabold shadow-[2px_2px_0px_#11131C] transition-colors ${
                            micTesting
                              ? 'bg-[#F43F5E] text-white'
                              : 'bg-[#48E58B] text-[#11131C] hover:bg-[#5EF09D]'
                          }`}
                        >
                          {micTesting ? 'Stop Testing' : 'Let’s Check (Mic Test)'}
                        </button>

                        <div
                          className="flex h-9 flex-1 items-center gap-[3px] overflow-hidden rounded-xl border border-white/10 bg-[#111420] px-2.5"
                          role="meter"
                          aria-label="Microphone input level"
                          aria-valuemin={0}
                          aria-valuemax={100}
                          aria-valuenow={Math.round(micTestLevel * 100)}
                        >
                          {Array.from({ length: 42 }).map((_, idx) => {
                            const threshold = (idx + 1) / 42;
                            const active = micTesting && micTestLevel >= threshold * 0.92;
                            const hot = active && threshold > 0.85;
                            return (
                              <span
                                key={idx}
                                className={`h-5 flex-1 rounded-full transition-colors duration-75 ${
                                  active
                                    ? hot
                                      ? 'bg-[#FACC15] shadow-[0_0_6px_rgba(250,204,21,0.55)]'
                                      : 'bg-[#48E58B] shadow-[0_0_6px_rgba(72,229,139,0.5)]'
                                    : 'bg-[#2C3148]'
                                }`}
                              />
                            );
                          })}
                        </div>
                      </div>

                      {micTestError ? (
                        <p className="mt-2.5 text-xs font-semibold text-[#F87171]">
                          {micTestError}
                        </p>
                      ) : micTesting ? (
                        <p
                          className={`mt-2.5 text-xs font-semibold ${
                            micTestDetected ? 'text-[#48E58B]' : 'text-[#8A95C5]'
                          }`}
                        >
                          {micTestDetected
                            ? 'Microphone is working! Input audio detected.'
                            : 'Speak into your microphone to see the green bar move.'}
                        </p>
                      ) : (
                        <p className="mt-2 text-[11px] font-medium text-[#7C86B2]">
                          Click Let’s Check and speak to verify your microphone input works.
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            ) : tab === 'keybinds' ? (
              <div className="space-y-4">
                <div className="rounded-2xl border-2 border-[#11131C] bg-[#171A29] p-5 shadow-[3px_3px_0px_#11131C]">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 className="font-display text-sm font-extrabold text-white">
                        Voice Keybinds & Push to Talk
                      </h3>
                      <p className="mt-1 text-xs text-[#8A95C5]">
                        Bind keyboard keys for Push to Talk, Mute, and Deafen while in voice channels.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setVoiceDraft((v) => ({
                          ...v,
                          inputMode:
                            v.inputMode === 'push_to_talk'
                              ? 'voice_activity'
                              : 'push_to_talk',
                        }))
                      }
                      className={`rounded-xl border-2 border-[#11131C] px-3.5 py-2 text-xs font-extrabold shadow-[2px_2px_0px_#11131C] ${
                        voiceDraft.inputMode === 'push_to_talk'
                          ? 'bg-[#48E58B] text-[#11131C]'
                          : 'bg-[#252B43] text-white'
                      }`}
                    >
                      {voiceDraft.inputMode === 'push_to_talk'
                        ? 'Push to Talk: ON'
                        : 'Push to Talk: OFF (Voice Activity)'}
                    </button>
                  </div>

                  <div className="mt-5 space-y-3">
                    {/* Push to Talk Keybind */}
                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#1E2235] p-3.5">
                      <div>
                        <p className="text-xs font-extrabold text-white">
                          Push to Talk
                        </p>
                        <p className="text-[11px] text-[#8A95C5]">
                          Hold this key to talk when Push to Talk mode is enabled.
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            setRecordingKeyFor((cur) =>
                              cur === 'ptt' ? null : 'ptt'
                            )
                          }
                          className={`min-w-[130px] rounded-xl border-2 border-[#11131C] px-3.5 py-2 font-mono text-xs font-extrabold shadow-[2px_2px_0px_#11131C] ${
                            recordingKeyFor === 'ptt'
                              ? 'animate-pulse bg-[#F43F5E] text-white'
                              : 'bg-[#4B55F6] text-white hover:bg-[#3D46DC]'
                          }`}
                        >
                          {recordingKeyFor === 'ptt'
                            ? 'Press any key...'
                            : voiceDraft.pttKeyLabel || 'Unassigned'}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setVoiceDraft((v) => ({
                              ...v,
                              pttKeyCode: DEFAULT_VOICE_KEYBIND_SETTINGS.pttKeyCode,
                              pttKeyLabel: DEFAULT_VOICE_KEYBIND_SETTINGS.pttKeyLabel,
                            }))
                          }
                          className="rounded-lg border border-white/15 bg-[#171A29] px-2.5 py-2 text-[11px] font-bold text-[#C5CDFA] hover:bg-[#252B43]"
                        >
                          Reset
                        </button>
                      </div>
                    </div>

                    {/* Toggle Mute Keybind */}
                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#1E2235] p-3.5">
                      <div>
                        <p className="text-xs font-extrabold text-white">
                          Toggle Mute
                        </p>
                        <p className="text-[11px] text-[#8A95C5]">
                          Quickly mute or unmute your microphone with one keypress.
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            setRecordingKeyFor((cur) =>
                              cur === 'mute' ? null : 'mute'
                            )
                          }
                          className={`min-w-[130px] rounded-xl border-2 border-[#11131C] px-3.5 py-2 font-mono text-xs font-extrabold shadow-[2px_2px_0px_#11131C] ${
                            recordingKeyFor === 'mute'
                              ? 'animate-pulse bg-[#F43F5E] text-white'
                              : 'bg-[#252B43] text-white hover:bg-[#333B5C]'
                          }`}
                        >
                          {recordingKeyFor === 'mute'
                            ? 'Press any key...'
                            : voiceDraft.toggleMuteKeyLabel || 'Record Keybind'}
                        </button>
                        {voiceDraft.toggleMuteKeyCode && (
                          <button
                            type="button"
                            onClick={() =>
                              setVoiceDraft((v) => ({
                                ...v,
                                toggleMuteKeyCode: '',
                                toggleMuteKeyLabel: '',
                              }))
                            }
                            className="rounded-lg border border-white/15 bg-[#171A29] px-2.5 py-2 text-[11px] font-bold text-[#FCA5A5] hover:bg-[#252B43]"
                          >
                            Clear
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Toggle Deafen Keybind */}
                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#1E2235] p-3.5">
                      <div>
                        <p className="text-xs font-extrabold text-white">
                          Toggle Deafen
                        </p>
                        <p className="text-[11px] text-[#8A95C5]">
                          Quickly deafen or undeafen incoming voice audio.
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            setRecordingKeyFor((cur) =>
                              cur === 'deafen' ? null : 'deafen'
                            )
                          }
                          className={`min-w-[130px] rounded-xl border-2 border-[#11131C] px-3.5 py-2 font-mono text-xs font-extrabold shadow-[2px_2px_0px_#11131C] ${
                            recordingKeyFor === 'deafen'
                              ? 'animate-pulse bg-[#F43F5E] text-white'
                              : 'bg-[#252B43] text-white hover:bg-[#333B5C]'
                          }`}
                        >
                          {recordingKeyFor === 'deafen'
                            ? 'Press any key...'
                            : voiceDraft.toggleDeafenKeyLabel || 'Record Keybind'}
                        </button>
                        {voiceDraft.toggleDeafenKeyCode && (
                          <button
                            type="button"
                            onClick={() =>
                              setVoiceDraft((v) => ({
                                ...v,
                                toggleDeafenKeyCode: '',
                                toggleDeafenKeyLabel: '',
                              }))
                            }
                            className="rounded-lg border border-white/15 bg-[#171A29] px-2.5 py-2 text-[11px] font-bold text-[#FCA5A5] hover:bg-[#252B43]"
                          >
                            Clear
                          </button>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Release Delay Slider */}
                  <div className="mt-4 rounded-xl border border-white/10 bg-[#1E2235] p-3.5">
                    <div className="mb-1 flex justify-between text-xs font-bold text-[#C5CDFA]">
                      <span>Push-to-Talk Release Delay</span>
                      <span>{voiceDraft.pttReleaseDelayMs} ms</span>
                    </div>
                    <input
                      type="range"
                      min="0"
                      max="1000"
                      step="50"
                      value={voiceDraft.pttReleaseDelayMs}
                      onChange={(e) =>
                        setVoiceDraft((v) => ({
                          ...v,
                          pttReleaseDelayMs: Number(e.target.value),
                        }))
                      }
                      className="w-full accent-[#48E58B]"
                    />
                    <p className="mt-1 text-[11px] text-[#8A95C5]">
                      Keeps your mic open briefly after releasing the key so words don&apos;t cut off.
                    </p>
                  </div>
                </div>
              </div>
            ) : tab === 'notifications' ? (
              <div className="space-y-4">
                <div className="rounded-2xl border-2 border-[#11131C] bg-[#171A29] p-5 shadow-[3px_3px_0px_#11131C]">
                  <h3 className="font-display text-sm font-extrabold text-white">
                    Sound Cues & Desktop Alerts
                  </h3>
                  <div className="mt-4 space-y-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-xs font-bold text-white">Sound Effects</p>
                        <p className="text-xs text-[#8A95C5]">Play sound when joining/leaving voice rooms or receiving DMs.</p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setDraft((d) => ({ ...d, soundEnabled: !d.soundEnabled }))
                        }
                        className={`rounded-xl border-2 border-[#11131C] px-4 py-2 text-xs font-extrabold shadow-[2px_2px_0px_#11131C] ${
                          draft.soundEnabled ? 'bg-[#48E58B] text-[#11131C]' : 'bg-[#252B43] text-white'
                        }`}
                      >
                        {draft.soundEnabled ? 'Enabled 🔔' : 'Muted'}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ) : tab === 'privacy' ? (
              <div className="space-y-4">
                <div className="rounded-2xl border-2 border-[#11131C] bg-[#171A29] p-5 shadow-[3px_3px_0px_#11131C]">
                  <h3 className="font-display text-sm font-extrabold text-white">
                    Direct Message Privacy & Safety
                  </h3>
                  <p className="mt-1 text-xs text-[#8A95C5]">
                    Manage who can message you and filter explicit media.
                  </p>
                  <div className="mt-4 space-y-3">
                    <label className="flex items-center gap-3 text-xs font-bold text-white cursor-pointer">
                      <input type="checkbox" defaultChecked className="h-4 w-4 rounded accent-[#4B55F6]" />
                      <span>Allow direct messages from server members</span>
                    </label>
                    <label className="flex items-center gap-3 text-xs font-bold text-white cursor-pointer">
                      <input type="checkbox" defaultChecked className="h-4 w-4 rounded accent-[#4B55F6]" />
                      <span>Keep me safe (Scan direct messages for explicit images)</span>
                    </label>
                  </div>
                </div>
              </div>
            ) : tab === 'invoices' ? (
              (() => {
                const q = invoiceSearch.trim().toLowerCase();
                const filteredInvoices = q
                  ? purchaseInvoices.filter(
                      (inv) =>
                        inv.invoiceId.toLowerCase().includes(q) ||
                        inv.itemName.toLowerCase().includes(q) ||
                        inv.itemCategory.toLowerCase().includes(q)
                    )
                  : purchaseInvoices;
                const totalSpent = purchaseInvoices.reduce(
                  (sum, inv) => sum + inv.price,
                  0
                );

                return (
                  <div className="space-y-5">
                    {/* Summary Strip */}
                    <div className="grid gap-3 sm:grid-cols-3">
                      <div className="rounded-2xl border-2 border-[#11131C] bg-[#171A29] p-4 shadow-[3px_3px_0px_#11131C]">
                        <p className="font-mono text-[10px] font-extrabold tracking-wider text-[#8A95C5] uppercase">
                          Total Invoices
                        </p>
                        <p className="mt-1 font-display text-2xl font-extrabold text-white tabular-nums">
                          {purchaseInvoices.length}
                        </p>
                      </div>

                      <div className="rounded-2xl border-2 border-[#11131C] bg-[#171A29] p-4 shadow-[3px_3px_0px_#11131C]">
                        <p className="font-mono text-[10px] font-extrabold tracking-wider text-[#8A95C5] uppercase">
                          Total Vcoin Spent
                        </p>
                        <p className="mt-1 flex items-center gap-1.5 font-display text-2xl font-extrabold text-[#FDE047] tabular-nums">
                          <VcoinLogoIcon className="h-5 w-5 shrink-0" />
                          <span>{totalSpent.toLocaleString()}</span>
                        </p>
                      </div>

                      <div className="rounded-2xl border-2 border-[#11131C] bg-[#171A29] p-4 shadow-[3px_3px_0px_#11131C]">
                        <p className="font-mono text-[10px] font-extrabold tracking-wider text-[#8A95C5] uppercase">
                          Current Wallet
                        </p>
                        <div className="mt-1 flex items-center justify-between gap-2">
                          <span className="flex items-center gap-1.5 font-display text-2xl font-extrabold text-[#48E58B] tabular-nums">
                            <VcoinLogoIcon className="h-5 w-5 shrink-0" />
                            <span>{vcoinBalance.toLocaleString()}</span>
                          </span>
                          {onOpenShop && (
                            <button
                              type="button"
                              onClick={onOpenShop}
                              className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-[#252B43] px-2.5 py-1 text-[11px] font-extrabold text-white hover:bg-[#4B55F6]"
                            >
                              <ShoppingBag className="h-3 w-3" />
                              <span>Shop</span>
                            </button>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Search Invoices */}
                    <div className="relative">
                      <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8A95C5]" />
                      <input
                        type="text"
                        value={invoiceSearch}
                        onChange={(e) => setInvoiceSearch(e.target.value)}
                        placeholder="Search by Invoice ID (e.g. INV-VSK-...) or item name..."
                        className="h-10 w-full rounded-xl border-2 border-[#11131C] bg-[#171A29] pl-10 pr-9 font-mono text-xs font-semibold text-white placeholder:text-[#8A95C5] focus:border-[#48E58B] focus:outline-none"
                      />
                      {invoiceSearch && (
                        <button
                          type="button"
                          onClick={() => setInvoiceSearch('')}
                          aria-label="Clear invoice search"
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-[#8A95C5] hover:text-white"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      )}
                    </div>

                    {/* Invoices List */}
                    {filteredInvoices.length === 0 ? (
                      <div className="rounded-2xl border-2 border-[#11131C] bg-[#171A29] p-10 text-center shadow-[3px_3px_0px_#11131C]">
                        <Receipt className="mx-auto h-10 w-10 text-[#8A95C5] opacity-75" />
                        <h3 className="mt-3 font-display text-base font-extrabold text-white">
                          {purchaseInvoices.length === 0
                            ? 'No purchase invoices yet'
                            : 'No invoices match your search'}
                        </h3>
                        <p className="mt-1 text-xs font-medium text-[#8A95C5]">
                          {purchaseInvoices.length === 0
                            ? 'When you unlock an avatar decoration in the Vcoin Shop, your Invoice ID and receipt will appear here.'
                            : 'Try clearing the search query to see all receipts.'}
                        </p>
                        {purchaseInvoices.length === 0 && onOpenShop && (
                          <button
                            type="button"
                            onClick={onOpenShop}
                            className="ink-btn mt-4 inline-flex items-center gap-1.5 rounded-xl bg-[#4B55F6] px-4 py-2 text-xs font-extrabold text-white"
                          >
                            <Sparkles className="h-3.5 w-3.5" />
                            <span>Browse Decoration Shop</span>
                          </button>
                        )}
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {filteredInvoices.map((inv) => {
                          const isCopied = copiedInvoiceId === inv.invoiceId;
                          return (
                            <article
                              key={inv.invoiceId}
                              className="rounded-2xl border-2 border-[#11131C] bg-[#171A29] p-4 shadow-[3px_3px_0px_#11131C]"
                            >
                              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                                <div className="flex min-w-0 items-center gap-3.5">
                                  <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-white/10 bg-[#111420]">
                                    <DecoratedAvatar
                                      src={profile.avatar}
                                      alt={inv.itemName}
                                      decorationId={inv.itemId}
                                      sizeClass="h-10 w-10"
                                      imgClassName="border border-[#232736] bg-[#2D3244]"
                                    />
                                  </div>
                                  <div className="min-w-0">
                                    <div className="flex flex-wrap items-center gap-2">
                                      <h4 className="truncate font-display text-sm font-extrabold text-white">
                                        {inv.itemName}
                                      </h4>
                                      <span className="rounded-md bg-[#103227] px-2 py-0.5 font-mono text-[9px] font-extrabold text-[#48E58B] uppercase">
                                        PAID
                                      </span>
                                    </div>
                                    <p className="mt-0.5 text-[11px] font-semibold text-[#8A95C5]">
                                      {inv.itemCategory} · Purchased by @{profile.username}
                                    </p>
                                    <p className="mt-0.5 font-mono text-[10px] text-[#64748B]">
                                      {new Date(inv.purchasedAtMs).toLocaleString(
                                        undefined,
                                        {
                                          year: 'numeric',
                                          month: 'short',
                                          day: 'numeric',
                                          hour: '2-digit',
                                          minute: '2-digit',
                                        }
                                      )}
                                    </p>
                                  </div>
                                </div>

                                <div className="flex flex-row items-center justify-between gap-3 border-t border-white/10 pt-3 sm:flex-col sm:items-end sm:border-t-0 sm:pt-0">
                                  <div className="flex items-center gap-1.5 font-display text-base font-extrabold text-[#FDE047] tabular-nums">
                                    <VcoinLogoIcon className="h-4 w-4 shrink-0" />
                                    <span>{inv.price.toLocaleString()} Vcoin</span>
                                  </div>

                                  <div className="flex items-center gap-1.5">
                                    <span className="rounded-lg border border-white/10 bg-[#1E2235] px-2.5 py-1 font-mono text-[11px] font-extrabold text-[#A5AEFF]">
                                      {inv.invoiceId}
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        void handleCopyInvoice(inv.invoiceId)
                                      }
                                      aria-label={`Copy invoice ${inv.invoiceId}`}
                                      className="flex h-7 items-center gap-1 rounded-lg border border-white/15 bg-[#252B43] px-2 font-mono text-[10px] font-bold text-white hover:bg-[#4B55F6]"
                                    >
                                      {isCopied ? (
                                        <>
                                          <Check className="h-3 w-3 text-[#48E58B]" />
                                          <span>Copied</span>
                                        </>
                                      ) : (
                                        <>
                                          <Copy className="h-3 w-3" />
                                          <span>Copy</span>
                                        </>
                                      )}
                                    </button>
                                  </div>
                                </div>
                              </div>
                            </article>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })()
            ) : (
              <div className="space-y-5">
                <div className="rounded-2xl border-2 border-[#11131C] bg-gradient-to-r from-[#4B55F6] to-[#8B5CF6] p-6 text-white shadow-[4px_4px_0px_#11131C]">
                  <span className="rounded-full bg-white/20 px-3 py-1 font-mono text-[10px] font-extrabold uppercase">
                    Voskchat Nitro V1 Active
                  </span>
                  <h3 className="font-display text-xl font-black mt-2">Unlock Ultimate Chat & Voice Perks</h3>
                  <p className="mt-1 text-xs text-white/80">
                    Enjoy animated avatars, 500MB file uploads, HD video streaming, custom server boost badges, and custom per-server profiles.
                  </p>
                  <div className="mt-4 flex gap-3">
                    <button
                      type="button"
                      onClick={() => alert('Voskchat Nitro Boost Active! All premium features unlocked.')}
                      className="rounded-xl border-2 border-[#11131C] bg-[#48E58B] px-5 py-2.5 text-xs font-black text-[#11131C] shadow-[2px_2px_0px_#11131C]"
                    >
                      Redeem Server Boost 🚀
                    </button>
                  </div>
                </div>
              </div>
            )}

            </div>

            <div className="shrink-0 border-t border-white/10 bg-[#1B1F32] px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-6 sm:py-4">
              {error && (
                <p className="mb-2 text-xs font-bold text-[#F43F5E]">{error}</p>
              )}
              <div className="flex justify-end gap-2.5 sm:gap-3">
                <button
                  type="button"
                  onClick={onClose}
                  className="ink-btn flex-1 rounded-xl bg-[#171A29] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#252B43] sm:flex-none sm:px-5"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="ink-btn flex-1 rounded-xl bg-[#48E58B] px-4 py-2.5 text-xs font-extrabold text-[#11131C] disabled:opacity-60 sm:flex-none sm:px-5"
                >
                  {saving ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </div>
          </form>
        </div>
      </div>

      {cropAvatarSrc && (
        <ImageCropModal
          imageSrc={cropAvatarSrc}
          title="Edit Image"
          outputSize={512}
          maxDataUrlBytes={180_000}
          onCancel={() => setCropAvatarSrc(null)}
          onApply={(croppedDataUrl) => {
            void handleApplyCroppedAvatar(croppedDataUrl);
          }}
        />
      )}
    </div>
  );
};

export interface ScreenSharePickerModalProps {
  onClose: () => void;
  onStartFallback: () => void;
}

export const ScreenSharePickerModal: React.FC<ScreenSharePickerModalProps> = ({
  onClose,
  onStartFallback,
}) => {
  const currentUrl = typeof window !== 'undefined' ? window.location.href : '';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="screen-share-dialog-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#11131C]/60 p-4 backdrop-blur-xs"
    >
      <div className="w-full max-w-md rounded-2xl border-2 border-[#11131C] bg-[#ECEEFF] p-6 shadow-[5px_5px_0px_#11131C] dark:border-[#323958] dark:bg-[#1E2336] dark:shadow-[5px_5px_0px_#06070C]">
        <div className="flex items-center justify-between border-b-2 border-[#11131C] pb-3 dark:border-[#323958]">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg border-[1.5px] border-[#11131C] bg-[#4B55F6] text-white dark:border-[#07090E]">
              <MonitorUp className="h-4 w-4" />
            </span>
            <h3
              id="screen-share-dialog-title"
              className="font-display text-base font-extrabold text-[#11131C] dark:text-[#F1F4FF]"
            >
              Share Your Screen
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex h-7 w-7 items-center justify-center rounded-lg border border-[#11131C] bg-white text-[#11131C] hover:bg-[#FFE4E8] dark:border-[#353D5E] dark:bg-[#242A42] dark:text-[#F1F4FF] dark:hover:bg-[#3A1924]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 space-y-3 text-xs leading-relaxed text-[#2D334D] dark:text-[#B8C1E6]">
          <p className="font-bold text-[#11131C] dark:text-[#F1F4FF]">
            To select your actual desktop monitor, window, or Chrome tab:
          </p>
          <p>
            Chrome security blocks the native screen picker popup inside embedded preview iframes. Open Voskchat in a full browser tab to select and share your actual screen with zero restrictions:
          </p>

          <a
            href={currentUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex w-full items-center justify-center gap-2 rounded-xl border-2 border-[#11131C] bg-[#48E58B] px-4 py-3 text-sm font-extrabold text-[#11131C] shadow-[2.5px_2.5px_0px_#11131C] transition-transform hover:-translate-y-0.5 dark:border-[#07090E] dark:shadow-[2.5px_2.5px_0px_#06070C]"
          >
            <span>Open in Full Tab to Select Screen ↗</span>
          </a>

          <div className="my-2 flex items-center gap-2">
            <div className="h-[1.5px] flex-1 bg-[#11131C]/20 dark:bg-[#323958]" />
            <span className="font-mono text-[10px] font-bold text-[#64748B] uppercase dark:text-[#8E98C2]">
              Or Test Here
            </span>
            <div className="h-[1.5px] flex-1 bg-[#11131C]/20 dark:bg-[#323958]" />
          </div>

          <button
            type="button"
            onClick={() => {
              onStartFallback();
              onClose();
            }}
            className="flex w-full items-center justify-center gap-2 rounded-xl border-2 border-[#11131C] bg-white px-4 py-2.5 text-xs font-extrabold text-[#11131C] shadow-[2px_2px_0px_#11131C] hover:bg-[#DCE0FF] dark:border-[#353D5E] dark:bg-[#242A42] dark:text-[#F1F4FF] dark:shadow-[2px_2px_0px_#06070C] dark:hover:bg-[#2C3352]"
          >
            <span>Preview with Simulated Screen</span>
          </button>
        </div>
      </div>
    </div>
  );
};


