import React, { useEffect, useState } from 'react';
import {
  Ban,
  Check,
  EyeOff,
  Globe,
  Lock,
  MessageCircle,
  Repeat2,
  Settings,
  Shield,
  Sparkles,
  UserCheck,
  Volume2,
  X,
} from 'lucide-react';
import { MemberPresence } from '../types/voice';
import {
  PulseAudience,
  formatRelativeTime,
  pulseStore,
  slugHandle,
} from '../lib/pulseEngine';

interface PulseSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  selfMember: MemberPresence;
  onOpenProfileByHandle: (handle: string) => void;
}

const AUDIENCE_OPTIONS: Array<{ value: PulseAudience; label: string }> = [
  { value: 'everyone', label: 'Everyone' },
  { value: 'followers', label: 'Followers' },
  { value: 'none', label: 'No one' },
];

const ToggleRow: React.FC<{
  icon: React.ReactNode;
  title: string;
  description: string;
  checked: boolean;
  onToggle: () => void;
  accentClass?: string;
}> = ({
  icon,
  title,
  description,
  checked,
  onToggle,
  accentClass = 'bg-[#48E58B]',
}) => (
  <button
    type="button"
    onClick={onToggle}
    className="flex w-full items-center justify-between gap-3 rounded-2xl border-2 border-[#252B46] bg-[#101320] p-3 text-left transition-colors hover:border-[#4B55F6]"
  >
    <div className="flex min-w-0 items-center gap-3">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border-2 border-[#11131C] bg-[#1E2338] text-[#FDE047] shadow-[2px_2px_0px_#06070C]">
        {icon}
      </span>
      <div className="min-w-0">
        <p className="font-display text-xs font-extrabold text-white">{title}</p>
        <p className="mt-0.5 text-[11px] font-medium leading-snug text-[#94A3B8]">
          {description}
        </p>
      </div>
    </div>

    <span
      role="switch"
      aria-checked={checked}
      className={`relative flex h-6 w-11 shrink-0 items-center rounded-full border-2 border-[#11131C] p-0.5 transition-colors ${
        checked ? accentClass : 'bg-[#2B314E]'
      }`}
    >
      <span
        className={`h-4 w-4 rounded-full bg-white shadow transition-transform ${
          checked ? 'translate-x-5' : 'translate-x-0'
        }`}
      />
    </span>
  </button>
);

export const PulseSettingsModal: React.FC<PulseSettingsModalProps> = ({
  isOpen,
  onClose,
  selfMember,
  onOpenProfileByHandle,
}) => {
  const [, setTick] = useState(0);
  const [activeTab, setActiveTab] = useState<'privacy' | 'requests' | 'experience' | 'blocked'>('privacy');
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => pulseStore.subscribe(() => setTick((t) => t + 1)), []);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const selfHandle = slugHandle(selfMember.username || selfMember.displayName);
  const settings = pulseStore.getSettings(selfHandle);
  const incomingRequests = pulseStore.getIncomingFollowRequests(selfHandle);
  const blockedHandles = pulseStore.getSnapshot().blockedHandles ?? [];

  const update = (patch: Partial<typeof settings>) => {
    pulseStore.updateSettings(selfHandle, patch);
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 1200);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 backdrop-blur-xs sm:p-5"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="ink-card flex max-h-[86dvh] w-full max-w-lg flex-col overflow-hidden rounded-[28px] bg-[#16192A] text-white"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b-2 border-[#252A42] px-4 py-3.5">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl border-2 border-[#11131C] bg-[#FDE047] text-[#11131C] shadow-[2px_2px_0px_#06070C]">
              <Settings className="h-4.5 w-4.5 stroke-[2.5]" />
            </span>
            <div>
              <h3 className="font-display text-base font-extrabold leading-none text-white">
                Pulse Settings
              </h3>
              <p className="mt-0.5 font-mono text-[11px] font-bold text-[#9CA6FF]">
                @{selfHandle} · {settings.isPrivate ? 'Private Account' : 'Public Account'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {savedNotice && (
              <span className="inline-flex items-center gap-1 rounded-full border border-[#48E58B]/50 bg-[#123325] px-2.5 py-1 text-[10px] font-extrabold text-[#48E58B]">
                <Check className="h-3 w-3 stroke-[3]" />
                Saved
              </span>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Pulse settings"
              className="ink-btn flex h-8 w-8 items-center justify-center rounded-xl bg-[#22273D] text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Section Tabs */}
        <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto border-b border-[#252A42] bg-[#101320] px-4 py-2.5">
          {(
            [
              { id: 'privacy', label: 'Privacy', icon: Shield },
              {
                id: 'requests',
                label: `Requests (${incomingRequests.length})`,
                icon: UserCheck,
              },
              { id: 'experience', label: 'Feed', icon: Sparkles },
              {
                id: 'blocked',
                label: `Blocked (${blockedHandles.length})`,
                icon: Ban,
              },
            ] as const
          ).map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setActiveTab(id)}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl border-2 px-3 py-1.5 text-[11px] font-extrabold whitespace-nowrap transition-all ${
                activeTab === id
                  ? 'border-[#11131C] bg-[#48E58B] text-[#11131C] shadow-[2px_2px_0px_#06070C]'
                  : 'border-[#2B314E] bg-[#1A1E30] text-[#CBD3F2] hover:text-white'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{label}</span>
            </button>
          ))}
        </div>

        {/* Body */}
        <div className="flex-1 space-y-3 overflow-y-auto p-4">
          {activeTab === 'privacy' && (
            <>
              {/* Account Public / Private Switch */}
              <div className="rounded-2xl border-2 border-[#323958] bg-[#101320] p-3.5">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <span
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border-2 border-[#11131C] shadow-[2px_2px_0px_#06070C] ${
                        settings.isPrivate
                          ? 'bg-[#FDE047] text-[#11131C]'
                          : 'bg-[#48E58B] text-[#11131C]'
                      }`}
                    >
                      {settings.isPrivate ? (
                        <Lock className="h-5 w-5 stroke-[2.5]" />
                      ) : (
                        <Globe className="h-5 w-5 stroke-[2.5]" />
                      )}
                    </span>
                    <div>
                      <h4 className="font-display text-sm font-extrabold text-white">
                        {settings.isPrivate ? 'Private Account' : 'Public Account'}
                      </h4>
                      <p className="mt-1 text-[11px] font-medium leading-relaxed text-[#94A3B8]">
                        {settings.isPrivate
                          ? 'Only approved followers can view your reels, posts, reposts, and stories. New followers must send a request.'
                          : 'Anyone on Voskchat Pulse can see your profile, reels, posts, and stories.'}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="mt-3 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => update({ isPrivate: false })}
                    className={`flex h-9 items-center justify-center gap-1.5 rounded-xl border-2 text-xs font-extrabold transition-all ${
                      !settings.isPrivate
                        ? 'border-[#11131C] bg-[#48E58B] text-[#11131C] shadow-[2px_2px_0px_#06070C]'
                        : 'border-[#2B314E] bg-[#16192A] text-[#CBD3F2] hover:text-white'
                    }`}
                  >
                    <Globe className="h-3.5 w-3.5" />
                    <span>Public</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => update({ isPrivate: true })}
                    className={`flex h-9 items-center justify-center gap-1.5 rounded-xl border-2 text-xs font-extrabold transition-all ${
                      settings.isPrivate
                        ? 'border-[#11131C] bg-[#FDE047] text-[#11131C] shadow-[2px_2px_0px_#06070C]'
                        : 'border-[#2B314E] bg-[#16192A] text-[#CBD3F2] hover:text-white'
                    }`}
                  >
                    <Lock className="h-3.5 w-3.5" />
                    <span>Private</span>
                  </button>
                </div>
              </div>

              {/* Who can comment */}
              <div className="rounded-2xl border-2 border-[#252B46] bg-[#101320] p-3">
                <div className="flex items-center gap-2">
                  <MessageCircle className="h-4 w-4 text-[#38BDF8]" />
                  <p className="font-display text-xs font-extrabold text-white">
                    Who can comment on my drops
                  </p>
                </div>
                <div className="mt-2.5 grid grid-cols-3 gap-1.5">
                  {AUDIENCE_OPTIONS.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => update({ commentPermission: opt.value })}
                      className={`h-8 rounded-xl border-2 text-[11px] font-extrabold transition-all ${
                        settings.commentPermission === opt.value
                          ? 'border-[#11131C] bg-[#4B55F6] text-white shadow-[2px_2px_0px_#06070C]'
                          : 'border-[#2B314E] bg-[#16192A] text-[#94A3B8] hover:text-white'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Who can reply to stories */}
              <div className="rounded-2xl border-2 border-[#252B46] bg-[#101320] p-3">
                <div className="flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-[#FF6B9E]" />
                  <p className="font-display text-xs font-extrabold text-white">
                    Who can reply to my stories
                  </p>
                </div>
                <div className="mt-2.5 grid grid-cols-3 gap-1.5">
                  {AUDIENCE_OPTIONS.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => update({ storyReplyPermission: opt.value })}
                      className={`h-8 rounded-xl border-2 text-[11px] font-extrabold transition-all ${
                        settings.storyReplyPermission === opt.value
                          ? 'border-[#11131C] bg-[#FF6B9E] text-[#11131C] shadow-[2px_2px_0px_#06070C]'
                          : 'border-[#2B314E] bg-[#16192A] text-[#94A3B8] hover:text-white'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <ToggleRow
                icon={<Repeat2 className="h-4 w-4" />}
                title="Allow Reposts"
                description="Let other users repost your Pulse drops to their profile grid."
                checked={settings.allowReposts}
                onToggle={() => update({ allowReposts: !settings.allowReposts })}
              />

              <ToggleRow
                icon={<Shield className="h-4 w-4" />}
                title="Show Online Status"
                description="Display your active green/yellow dot on your Pulse profile."
                checked={settings.showActivityStatus}
                onToggle={() => update({ showActivityStatus: !settings.showActivityStatus })}
              />
            </>
          )}

          {activeTab === 'requests' && (
            <>
              {incomingRequests.length === 0 ? (
                <div className="flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-[#2B314E] bg-[#101320] px-6 py-12 text-center">
                  <UserCheck className="h-9 w-9 text-[#5B6488]" />
                  <h4 className="mt-3 font-display text-sm font-extrabold text-white">
                    No pending follow requests
                  </h4>
                  <p className="mt-1 max-w-xs text-xs font-medium text-[#8E98C2]">
                    {settings.isPrivate
                      ? 'When someone requests to follow your private account, approve or decline them right here.'
                      : 'Switch your account to Private to review and approve new followers first.'}
                  </p>
                </div>
              ) : (
                <div className="space-y-2">
                  {incomingRequests.map((req) => (
                    <div
                      key={req.handle}
                      className="flex items-center justify-between gap-2.5 rounded-2xl border-2 border-[#252B46] bg-[#101320] p-2.5"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          onOpenProfileByHandle(req.handle);
                          onClose();
                        }}
                        className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                      >
                        <span
                          className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-[#11131C] font-display text-xs font-extrabold text-[#11131C]"
                          style={{ backgroundColor: req.accent || '#4B55F6' }}
                        >
                          {req.avatar ? (
                            <img
                              src={req.avatar}
                              alt={req.displayName}
                              referrerPolicy="no-referrer"
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            req.displayName.slice(0, 2).toUpperCase()
                          )}
                        </span>
                        <div className="min-w-0">
                          <p className="truncate font-display text-xs font-extrabold text-white">
                            {req.displayName}
                          </p>
                          <p className="truncate font-mono text-[10px] font-bold text-[#9CA6FF]">
                            @{req.handle} · {formatRelativeTime(req.requestedAtMs)}
                          </p>
                        </div>
                      </button>

                      <div className="flex shrink-0 items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            pulseStore.acceptFollowRequest(selfHandle, req.handle)
                          }
                          className="rounded-xl border-2 border-[#11131C] bg-[#48E58B] px-3 py-1.5 text-[11px] font-extrabold text-[#11131C] shadow-[2px_2px_0px_#06070C]"
                        >
                          Accept
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            pulseStore.declineFollowRequest(selfHandle, req.handle)
                          }
                          className="rounded-xl border-2 border-[#2B314E] bg-[#1E2338] px-2.5 py-1.5 text-[11px] font-extrabold text-[#FDA4AF] hover:bg-[#3A1622]"
                        >
                          Decline
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}

          {activeTab === 'experience' && (
            <>
              <ToggleRow
                icon={<Volume2 className="h-4 w-4" />}
                title="Auto-play Reels with Sound"
                description="Start Pulse reels unmuted automatically at your saved volume."
                checked={settings.autoPlayWithSound}
                onToggle={() =>
                  update({ autoPlayWithSound: !settings.autoPlayWithSound })
                }
              />

              <ToggleRow
                icon={<EyeOff className="h-4 w-4" />}
                title="Hide Like Counts"
                description="Keep like counts hidden on your own Pulse drops and profile."
                checked={settings.hideLikeCounts}
                onToggle={() => update({ hideLikeCounts: !settings.hideLikeCounts })}
                accentClass="bg-[#FDE047]"
              />
            </>
          )}

          {activeTab === 'blocked' && (
            <>
              {blockedHandles.length === 0 ? (
                <div className="flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-[#2B314E] bg-[#101320] px-6 py-12 text-center">
                  <Ban className="h-9 w-9 text-[#5B6488]" />
                  <h4 className="mt-3 font-display text-sm font-extrabold text-white">
                    No blocked accounts
                  </h4>
                  <p className="mt-1 text-xs font-medium text-[#8E98C2]">
                    Users you block on Pulse will appear here.
                  </p>
                </div>
              ) : (
                <div className="space-y-2">
                  {blockedHandles.map((handle) => (
                    <div
                      key={handle}
                      className="flex items-center justify-between gap-2 rounded-2xl border-2 border-[#252B46] bg-[#101320] px-3 py-2.5"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          onOpenProfileByHandle(handle);
                          onClose();
                        }}
                        className="truncate font-mono text-xs font-extrabold text-[#FDA4AF] hover:underline"
                      >
                        @{handle}
                      </button>
                      <button
                        type="button"
                        onClick={() => pulseStore.toggleBlock(handle)}
                        className="rounded-xl border-2 border-[#11131C] bg-[#48E58B] px-3 py-1 text-[11px] font-extrabold text-[#11131C] shadow-[2px_2px_0px_#06070C]"
                      >
                        Unblock
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
