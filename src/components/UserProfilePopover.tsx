import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Check,
  ChevronRight,
  Copy,
  Edit3,
  MoreHorizontal,
  Plus,
  UserCheck,
  X,
} from 'lucide-react';
import { MemberPresence, PresenceStatus } from '../types/voice';
import { ACCOUNT_LIMITS } from '../utils/onboardingValidation';
import { DecoratedAvatar } from './AvatarDecorationFrame';
import { ProfileBadgeTray } from './OwnerBadge';
import { resolveProfileThemeStyle } from '../utils/profileThemes';
import { ListeningActivityCard } from './ListeningActivityCard';
import { GameActivityCard } from './GameActivityCard';
import { MediaShelfCard } from './HangoutProfileAndVoiceWidgets';

interface UserProfilePopoverProps {
  selfMember: MemberPresence;
  banner?: string;
  onEditProfile: () => void;
  onOpenMusic?: () => void;
  onChangeStatus: (status: PresenceStatus) => void;
  onChangeCustomStatus: (customStatus: string) => void;
  onSignOut: () => void;
  onClose: () => void;
}

const STATUS_META: Record<
  PresenceStatus,
  { label: string; dotClass: string; desc?: string }
> = {
  online: { label: 'Online', dotClass: 'bg-[#22C55E]' },
  idle: { label: 'Idle', dotClass: 'bg-[#F59E0B]' },
  dnd: {
    label: 'Do Not Disturb',
    dotClass: 'bg-[#F43F5E]',
    desc: 'You will not receive desktop notifications',
  },
  offline: {
    label: 'Invisible',
    dotClass: 'bg-[#94A3B8]',
    desc: 'You will appear offline to others',
  },
};

function formatMemberSince(createdAt?: string): string | null {
  if (!createdAt) return null;
  const ms = Date.parse(createdAt);
  if (!Number.isFinite(ms)) return null;
  try {
    return new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    }).format(new Date(ms));
  } catch {
    return null;
  }
}

export const UserProfilePopover: React.FC<UserProfilePopoverProps> = ({
  selfMember,
  banner,
  onEditProfile,
  onOpenMusic,
  onChangeStatus,
  onChangeCustomStatus,
  onSignOut,
  onClose,
}) => {
  const effectiveBanner = banner ?? selfMember.banner ?? '';
  const markerRef = useRef<HTMLSpanElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const [coords, setCoords] = useState<{ left: number; bottom: number; maxHeight: number } | null>(null);
  const [statusMenuOpen, setStatusMenuOpen] = useState(false);
  const [editingCustomStatus, setEditingCustomStatus] = useState(false);
  const [customStatusDraft, setCustomStatusDraft] = useState(
    selfMember.customStatus
  );
  const [copiedId, setCopiedId] = useState(false);

  useLayoutEffect(() => {
    const updatePosition = () => {
      const marker = markerRef.current;
      if (!marker) return;
      const rect = marker.getBoundingClientRect();
      const viewportW = window.innerWidth;
      const viewportH = window.innerHeight;
      const popoverW = viewportW < 640 ? 286 : 296;
      const margin = 8;
      const desiredLeft = rect.left + margin;
      const clampedLeft = Math.max(
        margin,
        Math.min(desiredLeft, viewportW - popoverW - margin)
      );
      const bottom = Math.max(margin, viewportH - rect.top + margin);
      const titlebarH = document.documentElement.classList.contains('vosk-frameless') ? 32 : 0;
      const maxHeight = Math.max(220, viewportH - bottom - margin - titlebarH);
      setCoords({ left: clampedLeft, bottom, maxHeight });
    };
    updatePosition();
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);
    return () => {
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
    };
  }, []);

  useEffect(() => {
    setCustomStatusDraft(selfMember.customStatus);
  }, [selfMember.customStatus]);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    const handlePointerDown = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (
        popoverRef.current &&
        !popoverRef.current.contains(target) &&
        !target.closest('[data-user-dock-trigger="true"]')
      ) {
        onClose();
      }
    };
    document.addEventListener('keydown', handleKey);
    document.addEventListener('mousedown', handlePointerDown);
    return () => {
      document.removeEventListener('keydown', handleKey);
      document.removeEventListener('mousedown', handlePointerDown);
    };
  }, [onClose]);

  const handleSaveCustomStatus = (e: React.FormEvent) => {
    e.preventDefault();
    onChangeCustomStatus(
      customStatusDraft.trim().slice(0, ACCOUNT_LIMITS.CUSTOM_STATUS_MAX)
    );
    setEditingCustomStatus(false);
  };

  const handleCopyId = async () => {
    try {
      await navigator.clipboard.writeText(selfMember.uid);
      setCopiedId(true);
      setTimeout(() => setCopiedId(false), 1800);
    } catch {
      setCopiedId(false);
    }
  };

  const activeStatus = STATUS_META[selfMember.status];
  const memberSinceLabel = formatMemberSince(selfMember.createdAt);
  const profileThemeStyle = resolveProfileThemeStyle(selfMember.profileTheme);

  const popoverNode = (
    <div
      ref={popoverRef}
      role="dialog"
      aria-label="User profile menu"
      style={{
        left: coords ? `${coords.left}px` : undefined,
        bottom: coords ? `${coords.bottom}px` : undefined,
        maxHeight: coords ? `${coords.maxHeight}px` : undefined,
        visibility: coords ? 'visible' : 'hidden',
        ...(profileThemeStyle
          ? {
              backgroundImage: profileThemeStyle.cardBackground,
              color: profileThemeStyle.textColor,
              borderColor: profileThemeStyle.isDarkText ? '#11131C' : profileThemeStyle.accent,
            }
          : {}),
      }}
      className="vosk-popover-in fixed z-[100] w-[286px] overflow-hidden rounded-2xl border-2 border-[#11131C] bg-[#ECEEFF] text-[#11131C] shadow-[4px_4px_0px_#11131C] dark:border-[#323958] dark:bg-[#1E2336] dark:text-[#F1F4FF] dark:shadow-[4px_4px_0px_#06070C] sm:w-[296px]"
    >
      <div
        style={coords ? { maxHeight: `${Math.max(216, coords.maxHeight - 4)}px` } : undefined}
        className="overflow-y-auto"
      >
        {/* Top Banner matching Discord profile card */}
        <div
          className="relative h-16 border-b-2 border-[#11131C] bg-[#4B55F6] bg-cover bg-center dark:border-[#323958]"
          style={
            effectiveBanner
              ? { backgroundImage: `url(${effectiveBanner})` }
              : profileThemeStyle
              ? { backgroundImage: profileThemeStyle.bannerBackground }
              : undefined
          }
        >
          {!effectiveBanner && !profileThemeStyle && (
            <div
              aria-hidden="true"
              className="absolute inset-0 opacity-20"
              style={{
                backgroundImage:
                  'radial-gradient(#FFFFFF 1.5px, transparent 1.5px)',
                backgroundSize: '12px 12px',
              }}
            />
          )}
          <button
            type="button"
            onClick={() => {
              onClose();
              onEditProfile();
            }}
            aria-label="More profile options"
            title="Edit Profile"
            className="absolute right-2 top-2 flex h-6 w-6 items-center justify-center rounded-full border-[1.5px] border-[#11131C] bg-[#11131C]/75 text-white hover:bg-[#11131C] dark:border-[#07090E]"
          >
            <MoreHorizontal className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Avatar + Speech-Bubble Status Row */}
        <div className="relative px-3 pb-2.5">
          <div className="flex items-end gap-2">
            <div className="relative z-10 -mt-8 shrink-0">
              <DecoratedAvatar
                src={selfMember.avatar}
                alt={selfMember.displayName}
                decorationId={selfMember.avatarDecoration}
                sizeClass="h-16 w-16"
                imgClassName="border-[3px] border-[#11131C] bg-white shadow-[2px_2px_0px_#11131C] dark:border-[#07090E] dark:shadow-[2px_2px_0px_#06070C]"
                statusDotClass={activeStatus.dotClass}
                statusDotSizeClass="h-4 w-4 border-[2.5px]"
                statusTitle={activeStatus.label}
              />
            </div>

          {/* Speech Bubble Custom Status */}
          <div className="-mt-3 min-w-0 flex-1">
            {editingCustomStatus ? (
              <form
                onSubmit={handleSaveCustomStatus}
                className="flex items-center gap-1 rounded-xl border-2 border-[#11131C] bg-white px-2 py-1 shadow-[2px_2px_0px_#11131C] dark:border-[#353D5E] dark:bg-[#151928] dark:shadow-[2px_2px_0px_#06070C]"
              >
                <input
                  type="text"
                  autoFocus
                  maxLength={ACCOUNT_LIMITS.CUSTOM_STATUS_MAX}
                  value={customStatusDraft}
                  onChange={(e) => setCustomStatusDraft(e.target.value)}
                  placeholder="What are you up to?"
                  className="min-w-0 flex-1 bg-transparent text-xs font-semibold text-[#11131C] focus:outline-none dark:text-[#F1F4FF] dark:placeholder:text-[#8E98C2]"
                />
                <button
                  type="submit"
                  aria-label="Save custom status"
                  className="flex h-5 w-5 shrink-0 items-center justify-center rounded bg-[#48E58B] text-[#11131C]"
                >
                  <Check className="h-3 w-3" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setCustomStatusDraft(selfMember.customStatus);
                    setEditingCustomStatus(false);
                  }}
                  aria-label="Cancel custom status"
                  className="flex h-5 w-5 shrink-0 items-center justify-center rounded text-[#4B5270] hover:text-[#11131C] dark:text-[#8E98C2] dark:hover:text-[#F1F4FF]"
                >
                  <X className="h-3 w-3" />
                </button>
              </form>
            ) : (
              <button
                type="button"
                onClick={() => setEditingCustomStatus(true)}
                className="flex w-full items-center gap-1.5 rounded-xl border-2 border-[#11131C] bg-white px-2.5 py-1.5 text-left text-xs font-semibold text-[#3B4260] shadow-[2px_2px_0px_#11131C] hover:bg-[#F5F6FF] dark:border-[#353D5E] dark:bg-[#242A42] dark:text-[#CBD3F2] dark:shadow-[2px_2px_0px_#06070C] dark:hover:bg-[#2C3352]"
              >
                <Plus className="h-3.5 w-3.5 shrink-0 text-[#4B55F6] dark:text-[#8B95FF]" />
                <span className="truncate">
                  {selfMember.customStatus || 'Set a custom status'}
                </span>
              </button>
            )}
          </div>
        </div>

        {/* Display Name & @username */}
        <div className="mt-1.5">
          <div className="flex items-center gap-1.5">
            <h3
              style={profileThemeStyle ? { color: profileThemeStyle.textColor } : undefined}
              className="truncate font-display text-base font-extrabold leading-tight text-[#11131C] dark:text-[#F1F4FF]"
            >
              {selfMember.displayName}
            </h3>
            <ProfileBadgeTray
              role={selfMember.hubRole}
              isOwner={selfMember.isOwner}
              voskPlusTier={selfMember.voskPlusTier}
              size="sm"
            />
          </div>
          <p
            style={profileThemeStyle ? { color: profileThemeStyle.subTextColor } : undefined}
            className="truncate font-mono text-[11px] font-bold text-[#3B4260] dark:text-[#8E98C2]"
          >
            @{selfMember.username}
          </p>
        </div>

        {selfMember.aboutMe?.trim() && (
          <div
            style={
              profileThemeStyle
                ? {
                    backgroundColor: profileThemeStyle.surfaceBg,
                    borderColor: profileThemeStyle.surfaceBorder,
                    color: profileThemeStyle.textColor,
                  }
                : undefined
            }
            className="mt-1.5 rounded-xl border-2 border-[#11131C] bg-white px-2.5 py-1.5 shadow-[2px_2px_0px_#11131C] dark:border-[#323958] dark:bg-[#242A42] dark:shadow-[2px_2px_0px_#06070C]"
          >
            <p
              style={profileThemeStyle ? { color: profileThemeStyle.subTextColor } : undefined}
              className="text-[10px] font-bold text-[#4B5270] dark:text-[#9CA6CF]"
            >
              About Me
            </p>
            <p
              dir="auto"
              style={profileThemeStyle ? { color: profileThemeStyle.textColor } : undefined}
              className="mt-0.5 line-clamp-2 whitespace-pre-wrap break-words text-[11px] font-semibold leading-snug text-[#11131C] dark:text-[#E5EAFF]"
            >
              {selfMember.aboutMe.trim()}
            </p>
          </div>
        )}

        {memberSinceLabel && (
          <div
            style={
              profileThemeStyle
                ? {
                    backgroundColor: profileThemeStyle.surfaceBg,
                    borderColor: profileThemeStyle.surfaceBorder,
                    color: profileThemeStyle.textColor,
                  }
                : undefined
            }
            className="mt-1.5 flex items-center justify-between rounded-xl border-2 border-[#11131C] bg-white px-2.5 py-1.5 shadow-[2px_2px_0px_#11131C] dark:border-[#323958] dark:bg-[#242A42] dark:shadow-[2px_2px_0px_#06070C]"
          >
            <p
              style={profileThemeStyle ? { color: profileThemeStyle.subTextColor } : undefined}
              className="text-[10px] font-bold text-[#4B5270] dark:text-[#9CA6CF]"
            >
              Member Since
            </p>
            <p
              style={profileThemeStyle ? { color: profileThemeStyle.textColor } : undefined}
              className="text-[11px] font-extrabold text-[#11131C] dark:text-[#F1F4FF]"
            >
              {memberSinceLabel}
            </p>
          </div>
        )}

        {/* Live PC Game Activity card (desktop app) */}
        {selfMember.gameActivity && (
          <GameActivityCard
            compact
            className="mt-1.5"
            activity={selfMember.gameActivity}
            styleOverride={
              profileThemeStyle
                ? {
                    backgroundColor: profileThemeStyle.surfaceBg,
                    borderColor: profileThemeStyle.surfaceBorder,
                    color: profileThemeStyle.textColor,
                  }
                : undefined
            }
            textColor={profileThemeStyle?.textColor}
            subTextColor={profileThemeStyle?.subTextColor}
          />
        )}

        {/* Discord-style live "Listening to Vosk Music" Rich Presence card */}
        <ListeningActivityCard
          compact
          className="mt-1.5"
          onOpenMusic={
            onOpenMusic
              ? () => {
                  onClose();
                  onOpenMusic();
                }
              : undefined
          }
          styleOverride={
            profileThemeStyle
              ? {
                  backgroundColor: profileThemeStyle.surfaceBg,
                  borderColor: profileThemeStyle.surfaceBorder,
                  color: profileThemeStyle.textColor,
                }
              : undefined
          }
          textColor={profileThemeStyle?.textColor}
          subTextColor={profileThemeStyle?.subTextColor}
        />

        <MediaShelfCard userUid={selfMember.uid} editable compact className="mt-1.5" />

        {/* Full-width Edit Profile Button */}
        <button
          type="button"
          onClick={() => {
            onClose();
            onEditProfile();
          }}
          className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-xl border-2 border-[#11131C] bg-[#4B55F6] py-1.5 text-xs font-extrabold text-white shadow-[2px_2px_0px_#11131C] transition-transform hover:-translate-y-0.5 dark:border-[#07090E] dark:shadow-[2px_2px_0px_#06070C]"
        >
          <Edit3 className="h-3.5 w-3.5" />
          <span>Edit Profile</span>
        </button>

        {/* Grouped Action Cards */}
        <div className="mt-2 space-y-1.5">
          {/* Status Card */}
          <div className="overflow-hidden rounded-xl border-2 border-[#11131C] bg-white shadow-[2px_2px_0px_#11131C] dark:border-[#323958] dark:bg-[#242A42] dark:shadow-[2px_2px_0px_#06070C]">
            <button
              type="button"
              onClick={() => setStatusMenuOpen((v) => !v)}
              aria-expanded={statusMenuOpen}
              className="flex w-full items-center justify-between px-2.5 py-2 text-left text-xs font-extrabold text-[#11131C] hover:bg-[#F4F5FF] dark:text-[#F1F4FF] dark:hover:bg-[#2C3352]"
            >
              <span className="flex items-center gap-2.5">
                <span
                  className={`h-3 w-3 rounded-full border-[1.5px] border-[#11131C] dark:border-[#07090E] ${activeStatus.dotClass}`}
                />
                <span>{activeStatus.label}</span>
              </span>
              <ChevronRight
                className={`h-4 w-4 text-[#4B5270] transition-transform dark:text-[#8E98C2] ${
                  statusMenuOpen ? 'rotate-90' : ''
                }`}
              />
            </button>

            {statusMenuOpen && (
              <div className="border-t-[1.5px] border-[#11131C]/15 bg-[#F7F8FF] p-1.5 dark:border-[#323958] dark:bg-[#1A1F30]">
                {(Object.keys(STATUS_META) as PresenceStatus[]).map((key) => {
                  const meta = STATUS_META[key];
                  const selected = selfMember.status === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => {
                        onChangeStatus(key);
                        setStatusMenuOpen(false);
                      }}
                      className={`flex w-full items-start justify-between rounded-lg px-2.5 py-2 text-left text-xs transition-colors ${
                        selected
                          ? 'bg-[#4B55F6] text-white'
                          : 'text-[#11131C] hover:bg-[#DCE0FF] dark:text-[#F1F4FF] dark:hover:bg-[#242A42]'
                      }`}
                    >
                      <span className="flex items-start gap-2">
                        <span
                          className={`mt-0.5 h-2.5 w-2.5 shrink-0 rounded-full border border-[#11131C] dark:border-[#07090E] ${meta.dotClass}`}
                        />
                        <span>
                          <span className="block font-extrabold">
                            {meta.label}
                          </span>
                          {meta.desc && (
                            <span
                              className={`block text-[10px] font-medium ${
                                selected
                                  ? 'text-white/80'
                                  : 'text-[#4B5270] dark:text-[#8E98C2]'
                              }`}
                            >
                              {meta.desc}
                            </span>
                          )}
                        </span>
                      </span>
                      {selected && <Check className="mt-0.5 h-3.5 w-3.5 shrink-0" />}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Account & Copy ID Card */}
          <div className="overflow-hidden rounded-xl border-2 border-[#11131C] bg-white shadow-[2px_2px_0px_#11131C] dark:border-[#323958] dark:bg-[#242A42] dark:shadow-[2px_2px_0px_#06070C]">
            <button
              type="button"
              onClick={() => {
                onClose();
                onSignOut();
              }}
              className="flex w-full items-center justify-between px-2.5 py-2 text-left text-xs font-extrabold text-[#11131C] hover:bg-[#F4F5FF] dark:text-[#F1F4FF] dark:hover:bg-[#2C3352]"
            >
              <span className="flex items-center gap-2.5">
                <UserCheck className="h-4 w-4 text-[#4B55F6] dark:text-[#8B95FF]" />
                <span>Switch Accounts / Log Out</span>
              </span>
              <ChevronRight className="h-4 w-4 text-[#4B5270] dark:text-[#8E98C2]" />
            </button>

            <div className="border-t-[1.5px] border-[#11131C]/15 dark:border-[#323958]">
              <button
                type="button"
                onClick={() => void handleCopyId()}
                className="flex w-full items-center justify-between px-2.5 py-2 text-left text-xs font-extrabold text-[#11131C] hover:bg-[#F4F5FF] dark:text-[#F1F4FF] dark:hover:bg-[#2C3352]"
              >
                <span className="flex items-center gap-2.5">
                  <span className="flex h-4 w-4 items-center justify-center rounded border border-[#11131C] bg-[#D0D6FF] font-mono text-[8px] font-extrabold text-[#11131C] dark:border-[#353D5E] dark:bg-[#171B2A] dark:text-[#F1F4FF]">
                    ID
                  </span>
                  <span>{copiedId ? 'Copied User ID!' : 'Copy User ID'}</span>
                </span>
                {copiedId ? (
                  <Check className="h-3.5 w-3.5 text-[#15803D] dark:text-[#48E58B]" />
                ) : (
                  <Copy className="h-3.5 w-3.5 text-[#4B5270] dark:text-[#8E98C2]" />
                )}
              </button>
            </div>
          </div>
        </div>
      </div>
      </div>
    </div>
  );

  return (
    <>
      <span
        ref={markerRef}
        aria-hidden="true"
        className="pointer-events-none absolute left-0 top-0 h-0 w-0"
      />
      {typeof document !== 'undefined'
        ? createPortal(popoverNode, document.body)
        : null}
    </>
  );
};
