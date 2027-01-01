import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AtSign,
  BarChart3,
  Bot,
  ChevronRight,
  Clock,
  CornerUpLeft,
  Download,
  Eye,
  EyeOff,
  FileAudio,
  FileCode2,
  FileText,
  Film,
  Forward,
  Gift,
  Hash,
  ImagePlus,
  Loader2,
  LogOut,
  Menu,
  Mic,
  MicOff,
  Music,
  PanelRight,
  Paperclip,
  Pencil,
  Phone,
  PhoneOff,
  Pin,
  Plus,
  Search,
  SendHorizontal,
  ShieldAlert,
  Smile,
  SmilePlus,
  Sparkles,
  Trash2,
  UserCircle2,
  UserPlus,
  Users,
  Video,
  VideoOff,
  X,
} from 'lucide-react';
import { DiscordServer, HubRole, MemberPresence, MessageReaction } from '../types/voice';
import { HeaderNotificationBell } from './NotificationCenter';
import {
  MusicChannelKind,
  VOSKCHAT_SERVER_LOGO,
  extractInviteCodesFromText,
  shouldGroupWithPrevious,
} from '../utils/onboardingValidation';
import {
  ChatAttachment,
  encodeRichMessage,
  formatFileSize,
  formatReplySnippetForDisplay,
  getFileExtension,
  isProxiedGifCdnUrl,
  parseCustomEmojiToken,
  parseRichMessage,
  rebuildEditedMessageContent,
  stripCustomEmojiTokensForDisplay,
  summarizeMessageForSearch,
  toProxiedMediaUrl,
} from '../utils/chatPayloads';
import {
  ANIMATED_REACTION_STICKERS,
  ReactionSticker,
} from '../utils/discordEmojiPack';
import {
  hasUserMention,
} from '../utils/channelPermissions';
import { isTypingTarget } from '../utils/voiceKeybinds';
import { downloadAttachmentFile, uploadChatFile } from '../lib/supabaseStorage';
import { DecoratedAvatar } from './AvatarDecorationFrame';
import { EmojiGifPicker, StickerMotionIcon } from './EmojiGifPicker';
import { HubRoleBadge, VoskPlusBadge, VoskPlusIcon } from './OwnerBadge';
import { getMemberHighestRole } from '../lib/rolesEngine';
import { VcoinLogoIcon } from './QuestsView';
import {
  EMOJI_SEGMENT_PATTERN,
  TwemojiIcon,
  TwemojiText,
  containsStandardEmoji,
  getTwemojiUrl,
  isEmojiOnlyText,
} from './Twemoji';
import { MusicShareEmbed } from './MusicShareEmbed';
import { ReelShareEmbed } from './ReelShareEmbed';
import { MovieShareEmbed } from './MovieShareEmbed';
import { MovieSharePayload } from '../utils/chatPayloads';
import {
  LinkEmbedCard,
  extractEmbedUrlsFromText,
} from './LinkEmbedCard';
import { ServerInviteCard } from './ServerInviteCard';
import {
  CodeBlockCard,
  CreatePollModal,
  ForwardMessageModal,
  ForwardedBadge,
  PinnedMessagesDrawer,
  PollCard,
  ScheduledMessagesModal,
  SpoilerMediaWrap,
  SpoilerText,
  VoiceNotePlayer,
  VoiceNoteRecorder,
  WelcomeCardBanner,
  parseCodeAndSpoilers,
} from './ChatRichWidgets';
import { GroupDmCallModal } from './VoiceAndServerWidgets';
import {
  GroupCallRoom,
  checkAutoModMessage,
  createGroupCallRoom,
  endGroupCallRoom,
  getScheduledMessages,
  removeScheduledMessage,
  subscribeCommunityStore,
} from '../lib/communityFeaturesStore';
import {
  TypingPersonalityBadge,
  TypingPersonalityPicker,
} from './HangoutProfileAndVoiceWidgets';
import {
  getTypingPersonality,
  subscribeHangoutStore,
} from '../lib/hangoutFeaturesStore';

export interface DisplayMessage {
  id: string;
  authorUid: string;
  authorName: string;
  authorUsername?: string;
  authorAvatar: string;
  authorIsOwner?: boolean;
  authorHubRole?: HubRole;
  content: string;
  timestampLabel: string;
  reactions?: MessageReaction[];
}

interface MentionOption {
  id: string;
  handle: string;
  label: string;
  sublabel: string;
  avatar?: string;
  isEveryone?: boolean;
}

interface ChatPanelProps {
  mode: 'channel' | 'dm';
  title: string;
  subtitle?: string;
  conversationKey?: string;
  peer?: MemberPresence | null;
  messages: DisplayMessage[];
  isLoadingMessages?: boolean;
  selfUid: string;
  selfUsername?: string;
  mentionCandidates?: MemberPresence[];
  allMembers?: MemberPresence[];
  canModerate?: boolean;
  onSendMessage: (content: string) => void;
  onEditMessage?: (messageId: string, nextContent: string) => void;
  onDeleteMessage?: (messageId: string) => void;
  onToggleReaction?: (messageId: string, emoji: string) => void;
  onOpenMobileSidebar?: () => void;
  isRightPanelOpen?: boolean;
  onToggleRightPanel?: () => void;
  onInspectAuthor?: (uid: string) => void;
  hideHeader?: boolean;
  activeDmCall?: { video: boolean; muted: boolean; status?: 'ringing' | 'connected' } | null;
  dmVideoStream?: MediaStream | null;
  onStartDmCall?: (withVideo: boolean) => void;
  onToggleDmCallMute?: () => void;
  onEndDmCall?: () => void;
  onJoinInvite?: (inviteCode: string) => Promise<string | null>;
  onOpenInvite?: () => void;
  onOpenServerSettings?: () => void;
  onOpenCreateChannel?: () => void;
  onOpenVoskPlus?: () => void;
  servers?: DiscordServer[];
  activeServer?: DiscordServer | null;
  disableInputReason?: string | null;
  slowmodeNotice?: string | null;
  onDismissSlowmodeNotice?: () => void;
  onOpenSendGift?: () => void;
  selfVcoinBalance?: number;
  isInVoiceChannel?: boolean;
  activeVoiceChannelName?: string | null;
  activeVoiceSummonedBot?: MusicChannelKind | null;
  onExecuteSlashBotCommand?: (
    action: 'play' | 'join' | 'leave',
    botKind?: MusicChannelKind,
    query?: string
  ) => string | null;
  onContextMenuMember?: (member: MemberPresence, event: React.MouseEvent) => void;
  typingUsers?: Array<{ uid: string; displayName: string }>;
  onTypingChange?: (isTyping: boolean) => void;
  onOpenMusicPlayer?: () => void;
  onOpenExplore?: (reelId?: string) => void;
  onOpenMovie?: (movie: MovieSharePayload) => void;
}

const SLASH_MUSIC_BOTS: Array<{
  kind: MusicChannelKind;
  name: string;
  handle: string;
  subtitle: string;
  accentClass: string;
  tagLabel: string;
}> = [
  {
    kind: 'lofi',
    name: 'Vosk Lofi Bot',
    handle: 'lofi',
    subtitle: 'LO-FI · Chill and calm · radiox.pro',
    accentClass: 'bg-[#48E58B] text-[#11131C]',
    tagLabel: 'LO-FI',
  },
  {
    kind: 'hiphop',
    name: 'Vosk Hip-Hop Bot',
    handle: 'hiphop',
    subtitle: 'HIPHOP · English · radiox.pro',
    accentClass: 'bg-[#FF9F68] text-[#11131C]',
    tagLabel: 'HIPHOP',
  },
  {
    kind: 'pop',
    name: 'Vosk Pop Bot',
    handle: 'pop',
    subtitle: 'POP · English · radiox.pro',
    accentClass: 'bg-[#C084FC] text-[#11131C]',
    tagLabel: 'POP',
  },
  {
    kind: 'metal',
    name: 'Vosk Metal Bot',
    handle: 'metal',
    subtitle: 'METAL · Strong and heavy · radiox.pro',
    accentClass: 'bg-[#F59E0B] text-[#11131C]',
    tagLabel: 'METAL',
  },
];

type SlashMenuOption =
  | {
      type: 'bot';
      id: string;
      bot: (typeof SLASH_MUSIC_BOTS)[number];
    }
  | {
      type: 'cmd';
      id: string;
      command: '/play' | '/join' | '/leave';
      label: string;
      description: string;
      action: 'play' | 'join' | 'leave';
      botKind?: MusicChannelKind;
    };

interface ActiveSlashPill {
  command: 'play' | 'join';
  botKind: MusicChannelKind;
  paramName: string;
  paramDesc: string;
  value: string;
}

const QUICK_EMOJIS = ['👍', '🔥', '😂', '❤️', '💀', '😭', '🎉'];

const STATUS_DOT: Record<MemberPresence['status'], string> = {
  online: 'bg-[#22C55E]',
  idle: 'bg-[#F59E0B]',
  dnd: 'bg-[#F43F5E]',
  offline: 'bg-[#94A3B8]',
};

const INLINE_CE_REGEX = /\[\[ce:([^|\]]+)\|(https:\/\/[^\]\s]+)\]\]/g;

function createInlineSuperEmojiImg(
  token: string,
  name: string,
  url: string
): HTMLImageElement {
  const img = document.createElement('img');
  img.src = url;
  img.alt = `:${name}:`;
  img.title = `:${name}:`;
  img.draggable = false;
  img.setAttribute('contenteditable', 'false');
  img.setAttribute('data-ce-token', token);
  img.setAttribute('referrerpolicy', 'no-referrer');
  img.className =
    'inline-block h-[22px] w-[22px] align-middle mx-[2px] -mt-[2px] object-contain select-none rounded-sm';
  img.onerror = () => {
    if (!img.dataset.proxied) {
      img.dataset.proxied = '1';
      img.src = toProxiedMediaUrl(url);
    }
  };
  return img;
}

function createInlineTwemojiImg(emoji: string): HTMLImageElement {
  const img = document.createElement('img');
  img.src = getTwemojiUrl(emoji);
  img.alt = emoji;
  img.draggable = false;
  img.setAttribute('contenteditable', 'false');
  img.setAttribute('data-twemoji', '1');
  img.setAttribute('referrerpolicy', 'no-referrer');
  img.className =
    'inline-block h-[22px] w-[22px] align-middle mx-[1px] -mt-[2px] object-contain select-none';
  img.onerror = () => {
    const fallback = document.createTextNode(emoji);
    img.parentNode?.replaceChild(fallback, img);
  };
  return img;
}

function appendTextAndBreaks(parent: HTMLElement, segment: string) {
  const parts = segment.split('\n');
  parts.forEach((part, idx) => {
    if (part.length > 0) {
      parent.appendChild(document.createTextNode(part));
    }
    if (idx < parts.length - 1) {
      parent.appendChild(document.createElement('br'));
    }
  });
}

function serializeRichComposerNode(node: Node): string {
  if (node.nodeType === Node.TEXT_NODE) {
    return (node.nodeValue ?? '').replace(/\u200B/g, '');
  }
  if (node.nodeType !== Node.ELEMENT_NODE) return '';
  const el = node as HTMLElement;
  if (el.tagName === 'IMG') {
    const token = el.getAttribute('data-ce-token');
    return token ?? el.getAttribute('alt') ?? '';
  }
  if (el.tagName === 'BR') {
    return '\n';
  }
  let out = '';
  el.childNodes.forEach((child) => {
    out += serializeRichComposerNode(child);
  });
  return out;
}

function serializeRichComposer(root: HTMLElement): string {
  let out = '';
  const children = Array.from(root.childNodes);
  for (let i = 0; i < children.length; i += 1) {
    const child = children[i];
    if (
      child.nodeType === Node.ELEMENT_NODE &&
      (child as HTMLElement).tagName === 'DIV'
    ) {
      if (i > 0 && !out.endsWith('\n')) out += '\n';
      out += serializeRichComposerNode(child);
    } else {
      out += serializeRichComposerNode(child);
    }
  }
  return out === '\n' ? '' : out.replace(/\u200B/g, '');
}

function getSerializedSelectionRange(
  root: HTMLElement
): { start: number; end: number } | null {
  const sel = window.getSelection();
  if (!sel || sel.rangeCount === 0) return null;
  const range = sel.getRangeAt(0);
  if (
    !root.contains(range.startContainer) ||
    !root.contains(range.endContainer)
  ) {
    return null;
  }

  const computeOffset = (container: Node, offset: number): number => {
    const pre = document.createRange();
    pre.selectNodeContents(root);
    pre.setEnd(container, offset);
    const fragment = pre.cloneContents();
    const temp = document.createElement('div');
    temp.appendChild(fragment);
    return serializeRichComposer(temp).length;
  };

  const a = computeOffset(range.startContainer, range.startOffset);
  const b = computeOffset(range.endContainer, range.endOffset);
  return { start: Math.min(a, b), end: Math.max(a, b) };
}

function renderTextWithSuperEmojisInto(root: HTMLElement, text: string) {
  root.innerHTML = '';
  if (!text) return;
  const regex = new RegExp(EMOJI_SEGMENT_PATTERN, 'gu');
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(text)) !== null) {
    const [full] = match;
    if (match.index > lastIndex) {
      appendTextAndBreaks(root, text.slice(lastIndex, match.index));
    }
    const parsed = parseCustomEmojiToken(full);
    if (parsed) {
      root.appendChild(createInlineSuperEmojiImg(full, parsed.name, parsed.url));
    } else if (containsStandardEmoji(full)) {
      root.appendChild(createInlineTwemojiImg(full));
    } else {
      appendTextAndBreaks(root, full);
    }
    lastIndex = match.index + full.length;
  }
  if (lastIndex < text.length) {
    appendTextAndBreaks(root, text.slice(lastIndex));
  }
}

function setSerializedCaretPos(root: HTMLElement, targetPos: number) {
  const sel = window.getSelection();
  if (!sel) return;

  let remaining = Math.max(0, targetPos);
  const children = Array.from(root.childNodes);
  const range = document.createRange();

  for (let i = 0; i < children.length; i += 1) {
    const child = children[i];
    if (child.nodeType === Node.TEXT_NODE) {
      const len = (child.nodeValue ?? '').length;
      if (remaining <= len) {
        range.setStart(child, remaining);
        range.collapse(true);
        sel.removeAllRanges();
        sel.addRange(range);
        return;
      }
      remaining -= len;
    } else if (child.nodeType === Node.ELEMENT_NODE) {
      const el = child as HTMLElement;
      if (el.tagName === 'IMG') {
        const tokenLen = (
          el.getAttribute('data-ce-token') ??
          el.getAttribute('alt') ??
          ''
        ).length;
        if (remaining === 0) {
          range.setStartBefore(el);
          range.collapse(true);
          sel.removeAllRanges();
          sel.addRange(range);
          return;
        }
        if (remaining <= tokenLen) {
          range.setStartAfter(el);
          range.collapse(true);
          sel.removeAllRanges();
          sel.addRange(range);
          return;
        }
        remaining -= tokenLen;
      } else if (el.tagName === 'BR') {
        if (remaining === 0) {
          range.setStartBefore(el);
          range.collapse(true);
          sel.removeAllRanges();
          sel.addRange(range);
          return;
        }
        if (remaining === 1) {
          range.setStartAfter(el);
          range.collapse(true);
          sel.removeAllRanges();
          sel.addRange(range);
          return;
        }
        remaining -= 1;
      } else {
        remaining -= serializeRichComposerNode(el).length;
      }
    }
  }

  range.selectNodeContents(root);
  range.collapse(false);
  sel.removeAllRanges();
  sel.addRange(range);
}

const AttachmentCard: React.FC<{
  att: ChatAttachment;
  onOpenLightbox: (att: ChatAttachment) => void;
}> = ({ att, onOpenLightbox }) => {
  const [showTextPreview, setShowTextPreview] = useState(false);
  const canProxy = isProxiedGifCdnUrl(att.url);
  const [mediaStage, setMediaStage] = useState<'proxy' | 'direct' | 'failed'>(
    canProxy ? 'proxy' : 'direct'
  );

  useEffect(() => {
    setMediaStage(isProxiedGifCdnUrl(att.url) ? 'proxy' : 'direct');
  }, [att.url]);

  if (att.kind === 'sticker') {
    const stickerId = att.url.replace('sticker:', '');
    const sticker =
      ANIMATED_REACTION_STICKERS.find((s) => s.id === stickerId) ??
      ANIMATED_REACTION_STICKERS[0];
    return (
      <div
        className={`mt-1.5 inline-flex items-center gap-3 rounded-2xl border-2 border-[#11131C] bg-gradient-to-br ${sticker.bgClass} px-4 py-3 text-white shadow-[3px_3px_0px_#11131C]`}
      >
        <StickerMotionIcon sticker={sticker} size="md" />
        <div>
          <p className="font-display text-sm font-extrabold">{sticker.label}</p>
          <p className="text-[11px] font-semibold text-white/85">
            {sticker.sublabel}
          </p>
        </div>
      </div>
    );
  }

  if (att.kind === 'image' || att.kind === 'gif') {
    const activeSrc =
      mediaStage === 'proxy' && canProxy
        ? toProxiedMediaUrl(att.url)
        : att.url;

    return (
      <div className="mt-2 inline-block max-w-full overflow-hidden rounded-2xl border-2 border-[#11131C] bg-[#11131C] shadow-[3px_3px_0px_#11131C]">
        <div className="relative min-h-[112px] min-w-[180px] bg-[#1E2235]">
          {mediaStage === 'failed' ? (
            <div className="flex h-36 w-64 flex-col items-center justify-center gap-2 bg-[#1E2235] px-4 text-center text-white">
              <Film className="h-6 w-6 text-[#A5AEFF]" />
              <p className="text-xs font-bold text-[#CBD3F2]">
                {att.kind === 'gif'
                  ? 'GIF could not be loaded'
                  : 'Image could not be loaded'}
              </p>
              <button
                type="button"
                onClick={() => setMediaStage(canProxy ? 'proxy' : 'direct')}
                className="rounded-lg border border-white/25 bg-white/10 px-2.5 py-1 font-mono text-[10px] font-extrabold text-white hover:bg-[#4B55F6]"
              >
                Retry
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => onOpenLightbox(att)}
              className="block max-w-full focus:outline-none"
              aria-label={`View ${att.name}`}
            >
              <SpoilerMediaWrap spoiler={att.spoiler}>
                <img
                  src={activeSrc}
                  alt={att.name}
                  referrerPolicy="no-referrer"
                  onError={() => {
                    if (mediaStage === 'proxy') {
                      setMediaStage('direct');
                    } else {
                      setMediaStage('failed');
                    }
                  }}
                  className="max-h-72 min-h-[112px] max-w-[320px] min-w-[180px] cursor-zoom-in bg-[#1E2235] object-contain sm:max-w-[380px]"
                />
              </SpoilerMediaWrap>
            </button>
          )}
          {att.kind === 'gif' && (
            <span className="pointer-events-none absolute left-2 top-2 rounded border border-[#11131C] bg-[#11131C]/85 px-1.5 py-0.5 font-mono text-[10px] font-extrabold text-white">
              GIF
            </span>
          )}
          <button
            type="button"
            onClick={() => void downloadAttachmentFile(att)}
            aria-label={`Download ${att.name}`}
            title={`Download ${att.name}`}
            className="absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-lg border border-[#11131C] bg-white/95 text-[#11131C] shadow-sm hover:bg-[#48E58B]"
          >
            <Download className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    );
  }

  if (att.kind === 'video') {
    return (
      <div className="mt-2 w-full max-w-[400px] overflow-hidden rounded-2xl border-2 border-[#11131C] bg-[#11131C] shadow-[3px_3px_0px_#11131C]">
        <div className="flex items-center justify-between gap-2 border-b border-white/10 bg-[#1B1F32] px-3 py-1.5 text-white">
          <div className="flex min-w-0 items-center gap-1.5">
            <Film className="h-3.5 w-3.5 shrink-0 text-[#48E58B]" />
            <span className="truncate text-xs font-bold">{att.name}</span>
            {att.size > 0 && (
              <span className="shrink-0 font-mono text-[10px] text-[#A5AEFF] tabular-nums">
                {formatFileSize(att.size)}
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={() => void downloadAttachmentFile(att)}
            aria-label={`Download ${att.name}`}
            className="flex h-6 w-6 shrink-0 items-center justify-center rounded bg-white/10 text-white hover:bg-[#4B55F6]"
          >
            <Download className="h-3.5 w-3.5" />
          </button>
        </div>
        <SpoilerMediaWrap spoiler={att.spoiler}>
          <video
            src={att.url}
            controls
            playsInline
            preload="metadata"
            className="max-h-72 w-full bg-black"
          />
        </SpoilerMediaWrap>
      </div>
    );
  }

  if (att.kind === 'audio') {
    return (
      <div className="mt-2 w-full max-w-sm rounded-2xl border-2 border-[#11131C] bg-[#ECEEFF] p-3 shadow-[2px_2px_0px_#11131C] dark:border-[#323958] dark:bg-[#242A42] dark:shadow-[2px_2px_0px_#06070C]">
        <div className="mb-2 flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border-[1.5px] border-[#11131C] bg-[#4B55F6] text-white dark:border-[#07090E]">
              <FileAudio className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <p className="truncate text-xs font-extrabold text-[#11131C] dark:text-[#F1F4FF]">
                {att.name}
              </p>
              {att.size > 0 && (
                <p className="font-mono text-[10px] font-semibold text-[#4B5270] tabular-nums dark:text-[#8E98C2]">
                  {formatFileSize(att.size)}
                </p>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={() => void downloadAttachmentFile(att)}
            aria-label={`Download ${att.name}`}
            className="ink-btn flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white text-[#11131C] dark:bg-[#171B2A] dark:text-[#F1F4FF]"
          >
            <Download className="h-3.5 w-3.5" />
          </button>
        </div>
        <audio src={att.url} controls className="h-9 w-full" />
      </div>
    );
  }

  // .txt, code, or any arbitrary file format (.pdf, .zip, .docx, .exe, etc.)
  const ext = (getFileExtension(att.name) || 'FILE').toUpperCase().slice(0, 6);
  const isText = att.kind === 'text';

  return (
    <div className="mt-2 w-full max-w-md rounded-2xl border-2 border-[#11131C] bg-[#ECEEFF] p-3 shadow-[2px_2px_0px_#11131C] dark:border-[#323958] dark:bg-[#242A42] dark:shadow-[2px_2px_0px_#06070C]">
      <div className="flex items-center justify-between gap-2.5">
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="flex h-10 w-10 shrink-0 flex-col items-center justify-center rounded-xl border-2 border-[#11131C] bg-[#4B55F6] text-white dark:border-[#07090E]">
            {isText ? (
              <FileCode2 className="h-4 w-4" />
            ) : (
              <FileText className="h-4 w-4" />
            )}
            <span className="font-mono text-[8px] font-extrabold leading-none">
              {ext}
            </span>
          </div>
          <div className="min-w-0">
            <p className="truncate text-xs font-extrabold text-[#11131C] dark:text-[#F1F4FF]">
              {att.name}
            </p>
            <p className="font-mono text-[10px] font-semibold text-[#4B5270] tabular-nums dark:text-[#8E98C2]">
              {att.size > 0 ? formatFileSize(att.size) : ext}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {isText && att.previewText && (
            <button
              type="button"
              onClick={() => setShowTextPreview((v) => !v)}
              className="ink-btn flex h-8 items-center gap-1 rounded-lg bg-white px-2.5 text-[11px] font-extrabold text-[#11131C] dark:bg-[#171B2A] dark:text-[#F1F4FF]"
            >
              {showTextPreview ? (
                <>
                  <EyeOff className="h-3.5 w-3.5" />
                  <span>Hide</span>
                </>
              ) : (
                <>
                  <Eye className="h-3.5 w-3.5" />
                  <span>Preview</span>
                </>
              )}
            </button>
          )}
          <button
            type="button"
            onClick={() => void downloadAttachmentFile(att)}
            className="ink-btn flex h-8 items-center gap-1 rounded-lg bg-[#48E58B] px-2.5 text-[11px] font-extrabold text-[#11131C]"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Download</span>
          </button>
        </div>
      </div>

      {isText && att.previewText && showTextPreview && (
        <pre className="mt-2.5 max-h-56 overflow-auto rounded-xl border-2 border-[#11131C] bg-[#11131C] p-3 font-mono text-[11px] leading-relaxed text-[#E2E8F0] whitespace-pre-wrap break-words dark:border-[#323958]">
          {att.previewText}
        </pre>
      )}
    </div>
  );
};

export const ChatPanel: React.FC<ChatPanelProps> = ({
  mode,
  title,
  subtitle,
  conversationKey,
  peer,
  messages,
  isLoadingMessages = false,
  selfUid,
  selfUsername,
  mentionCandidates = [],
  allMembers = [],
  canModerate = false,
  onSendMessage,
  onEditMessage,
  onDeleteMessage,
  onToggleReaction,
  onOpenMobileSidebar,
  isRightPanelOpen,
  onToggleRightPanel,
  onInspectAuthor,
  hideHeader = false,
  activeDmCall,
  dmVideoStream,
  onStartDmCall,
  onToggleDmCallMute,
  onEndDmCall,
  onJoinInvite,
  onOpenInvite,
  onOpenServerSettings,
  onOpenCreateChannel,
  onOpenVoskPlus,
  servers,
  activeServer = null,
  disableInputReason = null,
  slowmodeNotice = null,
  onDismissSlowmodeNotice,
  onOpenSendGift,
  selfVcoinBalance = 0,
  isInVoiceChannel = false,
  activeVoiceChannelName = null,
  activeVoiceSummonedBot = null,
  onExecuteSlashBotCommand,
  onContextMenuMember,
  typingUsers = [],
  onTypingChange,
  onOpenMusicPlayer,
  onOpenExplore,
  onOpenMovie,
}) => {
  const [draft, setDraft] = useState('');
  const [caretPos, setCaretPos] = useState<number>(0);
  const [mentionActiveIdx, setMentionActiveIdx] = useState<number>(0);
  const [mentionDismissedToken, setMentionDismissedToken] = useState<
    string | null
  >(null);
  const [selectedSlashBot, setSelectedSlashBot] =
    useState<MusicChannelKind | null>(null);
  const [activeSlashPill, setActiveSlashPill] =
    useState<ActiveSlashPill | null>(null);
  const [slashActiveIdx, setSlashActiveIdx] = useState<number>(0);
  const [slashDismissed, setSlashDismissed] = useState<boolean>(false);
  const [slashNotice, setSlashNotice] = useState<{
    kind: 'ok' | 'error';
    text: string;
  } | null>(null);
  const [confirmDeleteMsg, setConfirmDeleteMsg] =
    useState<DisplayMessage | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [showPinnedOnly, setShowPinnedOnly] = useState(false);
  const [replyingTo, setReplyingTo] = useState<DisplayMessage | null>(null);
  const [pickerForId, setPickerForId] = useState<string | null>(null);
  const [fullReactForId, setFullReactForId] = useState<string | null>(null);
  const [hoveredReactionKey, setHoveredReactionKey] = useState<string | null>(
    null
  );
  const [composerPickerTab, setComposerPickerTab] = useState<
    'emoji' | 'gif' | null
  >(null);

  const [pendingAttachments, setPendingAttachments] = useState<ChatAttachment[]>(
    []
  );
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [isDraggingFile, setIsDraggingFile] = useState(false);
  const [lightboxAtt, setLightboxAtt] = useState<ChatAttachment | null>(null);

  useEffect(() => {
    if (!lightboxAtt) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setLightboxAtt(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [lightboxAtt]);

  const [editingMsgId, setEditingMsgId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState('');
  const [highlightedMsgId, setHighlightedMsgId] = useState<string | null>(null);
  const [clickedDeletedReplyMsgId, setClickedDeletedReplyMsgId] = useState<
    string | null
  >(null);
  const [joiningInviteCode, setJoiningInviteCode] = useState<string | null>(
    null
  );
  const [isRecordingVoice, setIsRecordingVoice] = useState(false);
  const [showPollModal, setShowPollModal] = useState(false);
  const [forwardTarget, setForwardTarget] = useState<DisplayMessage | null>(null);
  const [showPinnedDrawer, setShowPinnedDrawer] = useState(false);
  const [showScheduledModal, setShowScheduledModal] = useState(false);
  const [activeGroupCall, setActiveGroupCall] = useState<GroupCallRoom | null>(null);
  const [groupCallMuted, setGroupCallMuted] = useState(false);
  const [groupCallDeafened, setGroupCallDeafened] = useState(false);
  const [automodNotice, setAutomodNotice] = useState<{
    kind: 'block' | 'warn' | 'timeout';
    text: string;
  } | null>(null);
  const [forwardToast, setForwardToast] = useState<string | null>(null);
  const [communityTick, setCommunityTick] = useState(0);

  useEffect(() => subscribeCommunityStore(() => setCommunityTick((n) => n + 1)), []);
  useEffect(() => subscribeHangoutStore(() => setCommunityTick((n) => n + 1)), []);

  const scheduledForCurrent = useMemo(() => {
    void communityTick;
    return getScheduledMessages().filter((item) => {
      if (mode === 'dm') {
        return item.targetType === 'dm' && item.peerUid === peer?.uid;
      }
      return (
        item.targetType === 'channel' &&
        item.serverId === activeServer?.id &&
        item.channelId === (conversationKey ?? title)
      );
    });
  }, [communityTick, mode, peer?.uid, activeServer?.id, conversationKey, title]);

  const onSendMessageRef = useRef(onSendMessage);
  onSendMessageRef.current = onSendMessage;

  useEffect(() => {
    const checkDue = () => {
      const now = Date.now();
      const due = getScheduledMessages().filter((item) => {
        if (item.sendAtMs > now) return false;
        if (mode === 'dm') {
          return item.targetType === 'dm' && item.peerUid === peer?.uid;
        }
        return (
          item.targetType === 'channel' &&
          item.serverId === activeServer?.id &&
          item.channelId === (conversationKey ?? title)
        );
      });
      for (const item of due) {
        onSendMessageRef.current(item.body);
        removeScheduledMessage(item.id);
      }
    };
    const timer = window.setInterval(checkDue, 10000);
    return () => window.clearInterval(timer);
  }, [mode, peer?.uid, activeServer?.id, conversationKey, title]);
  const [inviteJoinStatus, setInviteJoinStatus] = useState<
    Record<string, string>
  >({});
  const messagesScrollRef = useRef<HTMLDivElement | null>(null);
  const messagesContentRef = useRef<HTMLDivElement | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLDivElement | null>(null);
  const lastSelectionRef = useRef<{ start: number; end: number } | null>(null);
  const lastRenderedDraftRef = useRef<string>('');
  const slashPillInputRef = useRef<HTMLInputElement | null>(null);
  const editTextareaRef = useRef<HTMLTextAreaElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const messageRowRefs = useRef<Record<string, HTMLElement | null>>({});
  const onTypingChangeRef = useRef(onTypingChange);
  onTypingChangeRef.current = onTypingChange;
  const isCurrentlyTypingRef = useRef(false);
  const typingIdleTimerRef = useRef<number | null>(null);
  const dragDepthRef = useRef(0);
  const lastConvKeyRef = useRef<string | null>(null);
  const lastMsgCountRef = useRef<number>(0);
  const lastTailMsgIdRef = useRef<string | null>(null);
  const shouldAutoScrollRef = useRef<boolean>(true);
  const initialSettleUntilRef = useRef<number>(0);
  const lastKnownScrollHeightRef = useRef<number>(0);
  const lastKnownScrollTopRef = useRef<number>(0);

  const emitTypingState = (nextTyping: boolean) => {
    if (typingIdleTimerRef.current !== null) {
      window.clearTimeout(typingIdleTimerRef.current);
      typingIdleTimerRef.current = null;
    }
    if (nextTyping) {
      isCurrentlyTypingRef.current = true;
      onTypingChangeRef.current?.(true);
      typingIdleTimerRef.current = window.setTimeout(() => {
        typingIdleTimerRef.current = null;
        if (isCurrentlyTypingRef.current) {
          isCurrentlyTypingRef.current = false;
          onTypingChangeRef.current?.(false);
        }
      }, 3200);
    } else if (isCurrentlyTypingRef.current) {
      isCurrentlyTypingRef.current = false;
      onTypingChangeRef.current?.(false);
    }
  };

  useEffect(() => {
    return () => {
      if (typingIdleTimerRef.current !== null) {
        window.clearTimeout(typingIdleTimerRef.current);
        typingIdleTimerRef.current = null;
      }
      if (isCurrentlyTypingRef.current) {
        isCurrentlyTypingRef.current = false;
        onTypingChangeRef.current?.(false);
      }
    };
  }, []);

  useEffect(() => {
    const handleSelectionChange = () => {
      const root = inputRef.current;
      if (!root) return;
      const range = getSerializedSelectionRange(root);
      if (range) {
        lastSelectionRef.current = range;
        setCaretPos(range.end);
      }
    };
    document.addEventListener('selectionchange', handleSelectionChange);
    return () => {
      document.removeEventListener('selectionchange', handleSelectionChange);
    };
  }, []);

  useEffect(() => {
    const root = inputRef.current;
    if (!root || activeSlashPill) return;
    if (lastRenderedDraftRef.current !== draft) {
      renderTextWithSuperEmojisInto(root, draft);
      lastRenderedDraftRef.current = draft;
    }
  }, [draft, activeSlashPill]);

  const applyDraftProgrammatically = (
    nextText: string,
    nextCaret: number,
    focusEditor = true
  ) => {
    lastRenderedDraftRef.current = nextText;
    setDraft(nextText);
    setCaretPos(nextCaret);
    lastSelectionRef.current = { start: nextCaret, end: nextCaret };
    const root = inputRef.current;
    if (root) {
      renderTextWithSuperEmojisInto(root, nextText);
      if (focusEditor) {
        window.requestAnimationFrame(() => {
          const el = inputRef.current;
          if (!el) return;
          el.focus();
          setSerializedCaretPos(el, nextCaret);
        });
      }
    }
  };

  const activeConvId = `${mode}_${conversationKey ?? peer?.uid ?? title}`;
  const pinStorageKey = `cadence_pins_${conversationKey ?? `${mode}_${title}`}`;
  const [pinnedIds, setPinnedIds] = useState<string[]>(() => {
    if (typeof window === 'undefined') return [];
    try {
      const raw = window.localStorage.getItem(pinStorageKey);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed.map(String) : [];
    } catch {
      return [];
    }
  });
  const [pinNoticeMsgId, setPinNoticeMsgId] = useState<string | null>(null);

  useEffect(() => {
    if (typingIdleTimerRef.current !== null) {
      window.clearTimeout(typingIdleTimerRef.current);
      typingIdleTimerRef.current = null;
    }
    if (isCurrentlyTypingRef.current) {
      isCurrentlyTypingRef.current = false;
      onTypingChangeRef.current?.(false);
    }
    setReplyingTo(null);
    setSearchQuery('');
    setShowPinnedOnly(false);
    setPickerForId(null);
    setFullReactForId(null);
    setHoveredReactionKey(null);
    setComposerPickerTab(null);
    setPendingAttachments([]);
    setUploadError(null);
    setMentionDismissedToken(null);
    setMentionActiveIdx(0);
    setSelectedSlashBot(null);
    setActiveSlashPill(null);
    setSlashActiveIdx(0);
    setSlashDismissed(false);
    setSlashNotice(null);
    setConfirmDeleteMsg(null);
    setEditingMsgId(null);
    setEditDraft('');
    setHighlightedMsgId(null);
    setPinNoticeMsgId(null);
    setClickedDeletedReplyMsgId(null);
    try {
      const raw = window.localStorage.getItem(pinStorageKey);
      const parsed = raw ? JSON.parse(raw) : [];
      setPinnedIds(Array.isArray(parsed) ? parsed.map(String) : []);
    } catch {
      setPinnedIds([]);
    }
  }, [pinStorageKey]);

  // Keep latest composer flags in refs so global type-anywhere listener stays fresh
  const draftRef = useRef(draft);
  draftRef.current = draft;
  const disableInputReasonRef = useRef(disableInputReason);
  disableInputReasonRef.current = disableInputReason;
  const activeSlashPillRef = useRef(activeSlashPill);
  activeSlashPillRef.current = activeSlashPill;
  const editingMsgIdRef = useRef(editingMsgId);
  editingMsgIdRef.current = editingMsgId;
  const isRecordingVoiceRef = useRef(isRecordingVoice);
  isRecordingVoiceRef.current = isRecordingVoice;
  const hasModalOpenRef = useRef(false);
  hasModalOpenRef.current = Boolean(
    lightboxAtt || showPollModal || forwardTarget || showScheduledModal
  );

  const isAnyBlockingOverlayOpen = () => {
    if (hasModalOpenRef.current) return true;
    if (typeof document === 'undefined') return false;
    return Boolean(
      document.querySelector('[role="dialog"][aria-modal="true"], [aria-modal="true"]')
    );
  };

  const focusComposerAtEnd = (skipIfTypingElsewhere = true) => {
    const el = inputRef.current;
    if (!el) return;
    if (
      disableInputReasonRef.current ||
      activeSlashPillRef.current ||
      editingMsgIdRef.current ||
      isRecordingVoiceRef.current
    ) {
      return;
    }
    if (isAnyBlockingOverlayOpen()) return;
    if (
      skipIfTypingElsewhere &&
      document.activeElement !== el &&
      isTypingTarget(document.activeElement)
    ) {
      return;
    }
    if (document.activeElement !== el) {
      el.focus({ preventScroll: true });
    }
    const targetPos = lastSelectionRef.current?.end ?? draftRef.current.length;
    setSerializedCaretPos(el, targetPos);
  };

  // Auto-focus chat composer when switching servers, channels, or DMs (desktop only)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const isCoarsePointer = window.matchMedia?.('(pointer: coarse)').matches;
    if (isCoarsePointer) return;
    if (disableInputReason) return;

    const rafId = window.requestAnimationFrame(() => {
      focusComposerAtEnd(true);
    });
    const timerId = window.setTimeout(() => {
      focusComposerAtEnd(true);
    }, 60);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(timerId);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeConvId, disableInputReason]);

  // Discord-style "type anywhere" redirect into the chat composer
  useEffect(() => {
    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      if (e.defaultPrevented) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (
        disableInputReasonRef.current ||
        activeSlashPillRef.current ||
        editingMsgIdRef.current ||
        isRecordingVoiceRef.current
      ) {
        return;
      }
      if (isAnyBlockingOverlayOpen()) return;

      const el = inputRef.current;
      if (!el) return;
      if (document.activeElement === el) return;
      if (isTypingTarget(e.target) || isTypingTarget(document.activeElement)) {
        return;
      }

      // Respect Space key when user has focused a button or link for accessibility
      const activeEl = document.activeElement;
      if (
        e.key === ' ' &&
        activeEl instanceof HTMLElement &&
        (activeEl.tagName === 'BUTTON' ||
          activeEl.tagName === 'A' ||
          activeEl.getAttribute('role') === 'button')
      ) {
        return;
      }

      const isPrintable = e.key.length === 1;
      const isImeProcess = e.key === 'Process';
      const isBackspaceWithDraft =
        e.key === 'Backspace' && draftRef.current.length > 0;

      if (!isPrintable && !isImeProcess && !isBackspaceWithDraft) return;

      el.focus({ preventScroll: true });
      const targetPos = lastSelectionRef.current?.end ?? draftRef.current.length;
      setSerializedCaretPos(el, targetPos);
    };

    window.addEventListener('keydown', handleGlobalKeyDown);
    return () => {
      window.removeEventListener('keydown', handleGlobalKeyDown);
    };
  }, []);

  useEffect(() => {
    if (disableInputReason) {
      emitTypingState(false);
      setComposerPickerTab(null);
      setIsRecordingVoice(false);
      setIsDraggingFile(false);
      dragDepthRef.current = 0;
    }
  }, [disableInputReason]);

  useEffect(() => {
    if (!highlightedMsgId) return;
    const timer = window.setTimeout(() => {
      setHighlightedMsgId((cur) => (cur === highlightedMsgId ? null : cur));
    }, 1700);
    return () => window.clearTimeout(timer);
  }, [highlightedMsgId]);

  useEffect(() => {
    if (!clickedDeletedReplyMsgId) return;
    const timer = window.setTimeout(() => {
      setClickedDeletedReplyMsgId((cur) =>
        cur === clickedDeletedReplyMsgId ? null : cur
      );
    }, 3800);
    return () => window.clearTimeout(timer);
  }, [clickedDeletedReplyMsgId]);

  useEffect(() => {
    if (!confirmDeleteMsg) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setConfirmDeleteMsg(null);
      }
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [confirmDeleteMsg]);

  useEffect(() => {
    if (!slashNotice) return;
    const timer = window.setTimeout(() => {
      setSlashNotice(null);
    }, 4500);
    return () => window.clearTimeout(timer);
  }, [slashNotice]);

  useEffect(() => {
    if (!pickerForId) return;
    const handlePointerDown = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target?.closest('[data-quick-reaction-bar="true"]') ||
        target?.closest('[data-quick-reaction-trigger="true"]')
      ) {
        return;
      }
      setPickerForId(null);
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setPickerForId(null);
      }
    };
    window.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [pickerForId]);

  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.srcObject = dmVideoStream ?? null;
    }
  }, [dmVideoStream]);

  const snapToBottomInstant = () => {
    const el = messagesScrollRef.current;
    if (!el) return;
    el.scrollTop = el.scrollHeight;
    lastKnownScrollHeightRef.current = el.scrollHeight;
    lastKnownScrollTopRef.current = el.scrollTop;
  };

  const handleMessagesWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    if (e.deltaY < 0) {
      initialSettleUntilRef.current = 0;
      shouldAutoScrollRef.current = false;
    }
  };

  const handleMessagesScroll = () => {
    const el = messagesScrollRef.current;
    if (!el) return;
    const scrollHeight = el.scrollHeight;
    const clientHeight = el.clientHeight;
    const scrollTop = el.scrollTop;
    const prevHeight = lastKnownScrollHeightRef.current;
    const prevTop = lastKnownScrollTopRef.current;
    const distanceFromBottom = scrollHeight - scrollTop - clientHeight;

    if (scrollHeight !== prevHeight) {
      if (shouldAutoScrollRef.current || Date.now() < initialSettleUntilRef.current) {
        shouldAutoScrollRef.current = true;
        el.scrollTop = el.scrollHeight;
        lastKnownScrollHeightRef.current = el.scrollHeight;
        lastKnownScrollTopRef.current = el.scrollTop;
        return;
      }
      lastKnownScrollHeightRef.current = scrollHeight;
      lastKnownScrollTopRef.current = scrollTop;
      return;
    }

    if (scrollTop < prevTop - 2) {
      initialSettleUntilRef.current = 0;
      shouldAutoScrollRef.current = false;
    } else if (distanceFromBottom <= 48) {
      shouldAutoScrollRef.current = true;
    } else if (Date.now() >= initialSettleUntilRef.current) {
      shouldAutoScrollRef.current = false;
    }

    lastKnownScrollHeightRef.current = scrollHeight;
    lastKnownScrollTopRef.current = scrollTop;
  };

  useEffect(() => {
    const scrollEl = messagesScrollRef.current;
    const contentEl = messagesContentRef.current;
    if (!scrollEl) return;

    const syncIfPinned = () => {
      if (!shouldAutoScrollRef.current && Date.now() >= initialSettleUntilRef.current) {
        return;
      }
      shouldAutoScrollRef.current = true;
      snapToBottomInstant();
    };

    const resizeObserver =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => {
            syncIfPinned();
          })
        : null;
    resizeObserver?.observe(scrollEl);
    if (contentEl) {
      resizeObserver?.observe(contentEl);
    }

    const handleMediaLoad = () => {
      if (!shouldAutoScrollRef.current && Date.now() >= initialSettleUntilRef.current) {
        return;
      }
      window.requestAnimationFrame(() => {
        syncIfPinned();
      });
    };

    scrollEl.addEventListener('load', handleMediaLoad, true);
    return () => {
      resizeObserver?.disconnect();
      scrollEl.removeEventListener('load', handleMediaLoad, true);
    };
  }, [activeConvId]);

  const tailMsg = messages.length > 0 ? messages[messages.length - 1] : null;
  const tailMsgId = tailMsg?.id ?? null;

  useLayoutEffect(() => {
    const convChanged = lastConvKeyRef.current !== activeConvId;

    if (convChanged) {
      lastConvKeyRef.current = activeConvId;
      lastMsgCountRef.current = messages.length;
      lastTailMsgIdRef.current = tailMsgId;
      shouldAutoScrollRef.current = true;
      initialSettleUntilRef.current = Date.now() + 2500;
      snapToBottomInstant();
      const raf1 = window.requestAnimationFrame(() => {
        if (shouldAutoScrollRef.current) {
          snapToBottomInstant();
        }
      });
      return () => window.cancelAnimationFrame(raf1);
    }

    const prevCount = lastMsgCountRef.current;
    const prevTailId = lastTailMsgIdRef.current;
    lastMsgCountRef.current = messages.length;
    lastTailMsgIdRef.current = tailMsgId;

    const appendedNewMessage =
      messages.length > prevCount || (tailMsgId !== null && tailMsgId !== prevTailId);
    const inInitialSettle = Date.now() < initialSettleUntilRef.current;
    const isSelfTail = tailMsg?.authorUid === selfUid;

    if (inInitialSettle || (appendedNewMessage && (shouldAutoScrollRef.current || isSelfTail))) {
      shouldAutoScrollRef.current = true;
      snapToBottomInstant();
      if (inInitialSettle) {
        const raf = window.requestAnimationFrame(() => {
          if (shouldAutoScrollRef.current) {
            snapToBottomInstant();
          }
        });
        return () => window.cancelAnimationFrame(raf);
      }
    }
    return undefined;
  }, [activeConvId, messages.length, tailMsgId, tailMsg?.authorUid, selfUid]);

  const togglePinMessage = (msgId: string) => {
    const isCurrentlyPinned = pinnedIds.includes(msgId);
    const next = isCurrentlyPinned
      ? pinnedIds.filter((id) => id !== msgId)
      : [msgId, ...pinnedIds];
    setPinnedIds(next);
    if (isCurrentlyPinned) {
      setPinNoticeMsgId((cur) => (cur === msgId ? null : cur));
    } else {
      setPinNoticeMsgId(msgId);
    }
    try {
      window.localStorage.setItem(pinStorageKey, JSON.stringify(next));
    } catch {
      // Ignore storage errors
    }
  };

  const stageFiles = async (fileList: File[] | FileList) => {
    if (disableInputReason) return;
    const files = Array.from(fileList);
    if (files.length === 0) return;

    setUploadError(null);
    setIsUploading(true);
    try {
      const uploaded: ChatAttachment[] = [];
      for (const file of files.slice(0, 6)) {
        const att = await uploadChatFile(file, selfUid);
        uploaded.push(att);
      }
      setPendingAttachments((prev) => [...prev, ...uploaded].slice(0, 8));
      inputRef.current?.focus();
    } catch (err) {
      setUploadError(
        err instanceof Error ? err.message : 'Unable to attach file.'
      );
    } finally {
      setIsUploading(false);
    }
  };

  const insertEmojiAtCursor = (emoji: string) => {
    if (disableInputReason) return;
    const root = inputRef.current;
    const sel =
      (root ? getSerializedSelectionRange(root) : null) ??
      lastSelectionRef.current ?? {
        start: draft.length,
        end: draft.length,
      };
    const start = Math.min(Math.max(0, sel.start), draft.length);
    const end = Math.min(Math.max(start, sel.end), draft.length);
    const next = `${draft.slice(0, start)}${emoji}${draft.slice(end)}`;
    const nextPos = start + emoji.length;
    applyDraftProgrammatically(next, nextPos, true);
    emitTypingState(next.trim().length > 0 && !next.startsWith('/'));
  };

  const sendStickerAttachment = (sticker: ReactionSticker) => {
    if (disableInputReason) return;
    const att: ChatAttachment = {
      id: `stk-${Date.now()}`,
      name: `${sticker.label}.sticker`,
      mime: 'application/x-cadence-sticker',
      size: 0,
      kind: 'sticker',
      url: `sticker:${sticker.id}`,
    };
    const payload = encodeRichMessage({
      replyTo: replyingTo
        ? {
            id: replyingTo.id,
            authorName: replyingTo.authorName,
            content: replyingTo.content,
          }
        : null,
      attachments: [att],
      body: '',
    });
    if (!payload) return;
    shouldAutoScrollRef.current = true;
    emitTypingState(false);
    onSendMessage(payload);
    setReplyingTo(null);
  };

  const sendGifUrlAttachment = (gifUrl: string) => {
    if (disableInputReason) return;
    const att: ChatAttachment = {
      id: `gif-${Date.now()}`,
      name: 'animated.gif',
      mime: 'image/gif',
      size: 0,
      kind: 'gif',
      url: gifUrl,
    };
    const payload = encodeRichMessage({
      replyTo: replyingTo
        ? {
            id: replyingTo.id,
            authorName: replyingTo.authorName,
            content: replyingTo.content,
          }
        : null,
      attachments: [att],
      body: '',
    });
    if (!payload) return;
    shouldAutoScrollRef.current = true;
    emitTypingState(false);
    onSendMessage(payload);
    setReplyingTo(null);
  };

  const memberLookupByUid = useMemo(() => {
    const map = new Map<
      string,
      {
        uid: string;
        displayName: string;
        username: string;
        avatar: string;
        avatarDecoration?: string | null;
        member?: MemberPresence;
      }
    >();
    const addEntry = (m: {
      uid: string;
      displayName: string;
      username?: string;
      avatar: string;
      avatarDecoration?: string | null;
      member?: MemberPresence;
    }) => {
      if (!m.uid) return;
      const existing = map.get(m.uid);
      map.set(m.uid, {
        uid: m.uid,
        displayName: m.displayName || existing?.displayName || 'Member',
        username: m.username || existing?.username || 'member',
        avatar: m.avatar || existing?.avatar || '',
        avatarDecoration:
          m.avatarDecoration !== undefined
            ? m.avatarDecoration
            : existing?.avatarDecoration,
        member: m.member ?? existing?.member,
      });
    };
    allMembers.forEach((m) => addEntry({ ...m, member: m }));
    mentionCandidates.forEach((m) => addEntry({ ...m, member: m }));
    if (peer) addEntry({ ...peer, member: peer });
    messages.forEach((msg) => {
      if (!map.has(msg.authorUid)) {
        addEntry({
          uid: msg.authorUid,
          displayName: msg.authorName,
          username: msg.authorUsername,
          avatar: msg.authorAvatar,
        });
      }
    });
    return map;
  }, [allMembers, mentionCandidates, peer, messages]);

  const resolveAuthorMember = (msg: DisplayMessage): MemberPresence => {
    const found = memberLookupByUid.get(msg.authorUid)?.member;
    if (found) return found;
    return {
      uid: msg.authorUid,
      displayName: msg.authorName,
      username: msg.authorUsername || msg.authorName.toLowerCase().replace(/\s+/g, '_'),
      avatar: msg.authorAvatar,
      status: 'offline',
      customStatus: '',
      isDirectoryListed: true,
      activeVoiceServerId: '',
      activeVoiceChannelId: '',
      isMuted: false,
      isDeafened: false,
      isSharingScreen: false,
      isOwner: msg.authorIsOwner,
      hubRole: msg.authorHubRole,
    };
  };

  const { knownMentionUsernames, memberUidByUsername } = useMemo(() => {
    const set = new Set<string>();
    const uidByUsername = new Map<string, string>();
    const register = (username?: string, uid?: string, isBot?: boolean) => {
      if (isBot || !username) return;
      const lower = username.toLowerCase();
      set.add(lower);
      if (uid && !uidByUsername.has(lower)) {
        uidByUsername.set(lower, uid);
      }
    };
    register(selfUsername, selfUid);
    mentionCandidates.forEach((m) => register(m.username, m.uid, m.isBot));
    allMembers.forEach((m) => register(m.username, m.uid, m.isBot));
    if (peer) register(peer.username, peer.uid, peer.isBot);
    messages.forEach((msg) => register(msg.authorUsername, msg.authorUid));
    return { knownMentionUsernames: set, memberUidByUsername: uidByUsername };
  }, [selfUsername, selfUid, mentionCandidates, allMembers, peer, messages]);

  const activeMentionTrigger = useMemo(() => {
    if (mode !== 'channel' || disableInputReason) return null;
    const clampedPos = Math.min(Math.max(0, caretPos), draft.length);
    const beforeCursor = draft.slice(0, clampedPos);
    const match = beforeCursor.match(/(?:^|[\s\u200c])@([a-z0-9_]*)$/i);
    if (!match) return null;
    const query = (match[1] ?? '').toLowerCase();
    const atIndex = beforeCursor.lastIndexOf('@');
    if (atIndex < 0) return null;
    const tokenKey = `${atIndex}:${query}`;
    if (mentionDismissedToken === tokenKey) return null;
    return { atIndex, endIndex: clampedPos, query, tokenKey };
  }, [mode, disableInputReason, draft, caretPos, mentionDismissedToken]);

  const mentionOptions: MentionOption[] = useMemo(() => {
    if (!activeMentionTrigger) return [];
    const q = activeMentionTrigger.query;
    const opts: MentionOption[] = [];

    if (!q || 'everyone'.startsWith(q)) {
      opts.push({
        id: '__everyone__',
        handle: 'everyone',
        label: '@everyone',
        sublabel: 'Notify everyone in this channel',
        isEveryone: true,
      });
    }

    const humanCandidates = mentionCandidates
      .filter((m) => !m.isBot && m.username)
      .slice()
      .sort((a, b) => {
        const aOnline = a.status !== 'offline' ? 0 : 1;
        const bOnline = b.status !== 'offline' ? 0 : 1;
        if (aOnline !== bOnline) return aOnline - bOnline;
        return a.displayName.localeCompare(b.displayName);
      });

    humanCandidates.forEach((m) => {
      const uname = m.username.toLowerCase();
      const dname = m.displayName.toLowerCase();
      if (!q || uname.includes(q) || dname.includes(q)) {
        opts.push({
          id: m.uid,
          handle: m.username,
          label: m.displayName,
          sublabel: `@${m.username}${m.uid === selfUid ? ' · You' : ''}`,
          avatar: m.avatar,
        });
      }
    });

    return opts.slice(0, 8);
  }, [activeMentionTrigger, mentionCandidates, selfUid]);

  useEffect(() => {
    setMentionActiveIdx(0);
  }, [activeMentionTrigger?.tokenKey, mentionOptions.length]);

  const insertMentionOption = (opt: MentionOption) => {
    if (!activeMentionTrigger) return;
    const before = draft.slice(0, activeMentionTrigger.atIndex);
    const after = draft.slice(activeMentionTrigger.endIndex);
    const inserted = `@${opt.handle} `;
    const next = `${before}${inserted}${after.replace(/^\s+/, '')}`;
    const nextCursor = before.length + inserted.length;
    setMentionDismissedToken(null);
    applyDraftProgrammatically(next, nextCursor, true);
    emitTypingState(next.trim().length > 0 && !next.startsWith('/'));
  };

  const triggerAtMentionButton = () => {
    if (disableInputReason) return;
    const root = inputRef.current;
    const sel =
      (root ? getSerializedSelectionRange(root) : null) ??
      lastSelectionRef.current ?? {
        start: draft.length,
        end: draft.length,
      };
    const start = Math.min(Math.max(0, sel.start), draft.length);
    const end = Math.min(Math.max(start, sel.end), draft.length);
    const needsSpace = start > 0 && !/\s$/.test(draft.slice(0, start));
    const inserted = needsSpace ? ' @' : '@';
    const next = `${draft.slice(0, start)}${inserted}${draft.slice(end)}`;
    const nextPos = start + inserted.length;
    setMentionDismissedToken(null);
    applyDraftProgrammatically(next, nextPos, true);
  };

  const isSlashTriggerOpen = useMemo(() => {
    if (
      mode !== 'channel' ||
      disableInputReason ||
      !onExecuteSlashBotCommand ||
      slashDismissed ||
      activeSlashPill !== null
    ) {
      return false;
    }
    return draft.startsWith('/') && !draft.includes('\n');
  }, [
    mode,
    disableInputReason,
    onExecuteSlashBotCommand,
    slashDismissed,
    activeSlashPill,
    draft,
  ]);

  const slashQueryRaw = useMemo(() => {
    if (!isSlashTriggerOpen) return '';
    return draft.slice(1).trim().toLowerCase();
  }, [isSlashTriggerOpen, draft]);

  const slashOptions: SlashMenuOption[] = useMemo(() => {
    if (!isSlashTriggerOpen) return [];
    const q = slashQueryRaw;
    const opts: SlashMenuOption[] = [];

    const activeBotMeta =
      SLASH_MUSIC_BOTS.find((b) => b.kind === selectedSlashBot) ??
      SLASH_MUSIC_BOTS[0];

    const isPlayQuery = q.startsWith('play');
    const isJoinQuery = q.startsWith('join');
    const isLeaveQuery = q.startsWith('leave') || q.startsWith('stop');

    if (isPlayQuery) {
      const arg = q.slice(4).trim();
      opts.push({
        type: 'cmd',
        id: 'cmd-play-pill',
        command: '/play',
        label: `/play${arg ? ` ${arg}` : ''}`,
        description: `Song name or URL (${activeBotMeta.name})`,
        action: 'play',
        botKind: activeBotMeta.kind,
      });
      SLASH_MUSIC_BOTS.forEach((bot) => {
        if (
          !arg ||
          bot.kind.includes(arg) ||
          bot.name.toLowerCase().includes(arg)
        ) {
          opts.push({
            type: 'cmd',
            id: `cmd-play-${bot.kind}`,
            command: '/play',
            label: `/play ${bot.handle}`,
            description: `Play with ${bot.name} (${bot.subtitle})`,
            action: 'play',
            botKind: bot.kind,
          });
        }
      });
      return opts;
    }

    if (isJoinQuery) {
      const arg = q.slice(4).trim();
      if (!arg) {
        opts.push({
          type: 'cmd',
          id: 'cmd-join-active',
          command: '/join',
          label: `/join ${selectedSlashBot ? activeBotMeta.name : ''}`.trim(),
          description: isInVoiceChannel
            ? `Summon ${activeBotMeta.name} into ${activeVoiceChannelName ?? 'voice'}`
            : 'Join a voice channel first, then run /join',
          action: 'join',
          botKind: activeBotMeta.kind,
        });
      }
      SLASH_MUSIC_BOTS.forEach((bot) => {
        if (
          !arg ||
          bot.kind.includes(arg) ||
          bot.name.toLowerCase().includes(arg)
        ) {
          opts.push({
            type: 'cmd',
            id: `cmd-join-${bot.kind}`,
            command: '/join',
            label: `/join ${bot.handle}`,
            description: `Summon ${bot.name} (${bot.subtitle})`,
            action: 'join',
            botKind: bot.kind,
          });
        }
      });
      return opts;
    }

    if (isLeaveQuery) {
      opts.push({
        type: 'cmd',
        id: 'cmd-leave',
        command: '/leave',
        label: '/leave',
        description: activeVoiceSummonedBot
          ? `Disconnect active music bot from ${activeVoiceChannelName ?? 'voice'}`
          : 'Disconnect any music bot from your voice channel',
        action: 'leave',
      });
      return opts;
    }

    // Bots section
    SLASH_MUSIC_BOTS.forEach((bot) => {
      if (
        !q ||
        bot.kind.includes(q) ||
        bot.name.toLowerCase().includes(q) ||
        bot.subtitle.toLowerCase().includes(q)
      ) {
        opts.push({
          type: 'bot',
          id: `bot-${bot.kind}`,
          bot,
        });
      }
    });

    // Commands section
    if (!q || 'play'.includes(q)) {
      opts.push({
        type: 'cmd',
        id: 'cmd-play-active',
        command: '/play',
        label: `/play${selectedSlashBot ? ` (${activeBotMeta.name})` : ''}`,
        description: 'Song name or URL — play with inline command bar',
        action: 'play',
        botKind: activeBotMeta.kind,
      });
    }
    if (!q || 'join'.includes(q)) {
      opts.push({
        type: 'cmd',
        id: 'cmd-join-active',
        command: '/join',
        label: `/join${selectedSlashBot ? ` (${activeBotMeta.name})` : ''}`,
        description: isInVoiceChannel
          ? `Invite ${selectedSlashBot ? activeBotMeta.name : 'a bot'} to ${activeVoiceChannelName ?? 'voice'}`
          : 'Pick a bot & channel to summon into voice',
        action: 'join',
        botKind: activeBotMeta.kind,
      });
    }
    if (!q || 'leave'.includes(q) || 'stop'.includes(q)) {
      opts.push({
        type: 'cmd',
        id: 'cmd-leave',
        command: '/leave',
        label: '/leave',
        description: activeVoiceSummonedBot
          ? `Remove ${
              SLASH_MUSIC_BOTS.find((b) => b.kind === activeVoiceSummonedBot)?.name ??
              'music bot'
            } from voice`
          : 'Remove summoned music bot from voice channel',
        action: 'leave',
      });
    }

    return opts;
  }, [
    isSlashTriggerOpen,
    slashQueryRaw,
    selectedSlashBot,
    isInVoiceChannel,
    activeVoiceChannelName,
    activeVoiceSummonedBot,
  ]);

  useEffect(() => {
    setSlashActiveIdx(0);
  }, [slashQueryRaw, slashOptions.length]);

  const openSlashPillMode = (
    command: 'play' | 'join',
    botKind: MusicChannelKind,
    initialValue = ''
  ) => {
    setSelectedSlashBot(botKind);
    setSlashDismissed(false);
    applyDraftProgrammatically('', 0, false);
    setActiveSlashPill({
      command,
      botKind,
      paramName: command === 'play' ? 'query' : 'bot',
      paramDesc:
        command === 'play'
          ? 'Song name or URL'
          : 'Bot vibe (lofi, hiphop, rock, pop, metal)',
      value: initialValue,
    });
    window.requestAnimationFrame(() => {
      slashPillInputRef.current?.focus();
    });
  };

  const exitSlashPillMode = () => {
    setActiveSlashPill(null);
    setSelectedSlashBot(null);
    setSlashDismissed(false);
    window.requestAnimationFrame(() => {
      inputRef.current?.focus();
    });
  };

  const runSlashAction = (
    action: 'play' | 'join' | 'leave',
    botKind?: MusicChannelKind,
    query?: string
  ): boolean => {
    if (!onExecuteSlashBotCommand) return false;
    const resolvedKind = botKind ?? selectedSlashBot ?? 'lofi';
    const err = onExecuteSlashBotCommand(action, resolvedKind, query);
    if (err) {
      setSlashNotice({ kind: 'error', text: err });
      setSlashDismissed(true);
      return false;
    }
    const botMeta =
      SLASH_MUSIC_BOTS.find((b) => b.kind === resolvedKind) ??
      SLASH_MUSIC_BOTS[0];
    setSlashNotice({
      kind: 'ok',
      text:
        action === 'play'
          ? query?.trim()
            ? `${botMeta.name} playing "${query.trim()}" in ${activeVoiceChannelName ?? 'voice'}!`
            : `${botMeta.name} started playing in ${activeVoiceChannelName ?? 'your voice channel'}!`
          : action === 'join'
          ? `${botMeta.name} joined ${activeVoiceChannelName ?? 'your voice channel'}!`
          : 'Music bot left the voice channel.',
    });
    emitTypingState(false);
    applyDraftProgrammatically('', 0, false);
    setSelectedSlashBot(null);
    setActiveSlashPill(null);
    setSlashDismissed(false);
    return true;
  };

  const handleSelectSlashOption = (opt: SlashMenuOption) => {
    if (opt.type === 'bot') {
      openSlashPillMode('play', opt.bot.kind, '');
      return;
    }
    if (opt.action === 'play' || opt.action === 'join') {
      openSlashPillMode(
        opt.action,
        opt.botKind ?? selectedSlashBot ?? 'lofi',
        opt.action === 'join' && opt.botKind ? opt.botKind : ''
      );
      return;
    }
    runSlashAction(opt.action, opt.botKind);
  };

  const parseDirectSlashText = (
    raw: string
  ): {
    action: 'play' | 'join' | 'leave';
    botKind?: MusicChannelKind;
    query?: string;
  } | null => {
    const trimmed = raw.trim();
    if (!trimmed.startsWith('/')) return null;
    const parts = trimmed.slice(1).split(/\s+/).filter(Boolean);
    const cmd = (parts[0] ?? '').toLowerCase();
    const arg = (parts[1] ?? '').toLowerCase();
    const restQuery = parts.slice(1).join(' ');

    const matchBot = (token: string): MusicChannelKind | undefined => {
      if (!token) return undefined;
      if (token.startsWith('lo') || token.includes('chill')) return 'lofi';
      if (token.startsWith('hip') || token.includes('rap') || token.includes('rnb'))
        return 'hiphop';
      if (token.startsWith('ro')) return 'rock';
      if (token.startsWith('po')) return 'pop';
      if (token.startsWith('me')) return 'metal';
      return undefined;
    };

    if (cmd === 'play') {
      return {
        action: 'play',
        botKind: matchBot(arg) ?? selectedSlashBot ?? 'lofi',
        query: restQuery,
      };
    }
    if (cmd === 'join') {
      return {
        action: 'join',
        botKind: matchBot(arg) ?? selectedSlashBot ?? 'lofi',
        query: restQuery,
      };
    }
    if (cmd === 'leave' || cmd === 'stop' || cmd === 'disconnect') {
      return { action: 'leave' };
    }
    const directBot = matchBot(cmd);
    if (directBot) {
      return { action: 'join', botKind: directBot };
    }
    return null;
  };

  const renderMentionsAndEmoji = (
    segment: string,
    keyPrefix: string,
    allowJumbo = false
  ) => {
    const tokenRe =
      /(@(?:everyone|[a-z0-9_]+))(?=$|[\s.,!?:;'"()\[\]{}،؛])/gi;
    const nodes: React.ReactNode[] = [];
    let lastIndex = 0;
    let match: RegExpExecArray | null;
    tokenRe.lastIndex = 0;

    while ((match = tokenRe.exec(segment)) !== null) {
      const idx = match.index;
      const fullTag = match[1];
      const handle = fullTag.slice(1).toLowerCase();
      const prevChar = idx > 0 ? segment[idx - 1] : '';
      const validBoundary =
        idx === 0 || /[\s\u200c(\[{"'،؛]/.test(prevChar);
      const isValidTag =
        validBoundary &&
        (handle === 'everyone' || knownMentionUsernames.has(handle));

      if (!isValidTag) {
        continue;
      }

      if (idx > lastIndex) {
        nodes.push(
          <TwemojiText
            key={`${keyPrefix}-t-${lastIndex}`}
            text={segment.slice(lastIndex, idx)}
            linkify={false}
          />
        );
      }

      const targetUid =
        handle === 'everyone' ? undefined : memberUidByUsername.get(handle);
      const targetMember = targetUid
        ? memberLookupByUid.get(targetUid)?.member
        : undefined;

      if (targetUid && onInspectAuthor) {
        nodes.push(
          <button
            key={`${keyPrefix}-m-${idx}-${handle}`}
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onInspectAuthor(targetUid);
            }}
            onContextMenu={(e) => {
              if (!onContextMenuMember || !targetMember) return;
              e.preventDefault();
              e.stopPropagation();
              onContextMenuMember(targetMember, e);
            }}
            aria-label={`Inspect ${fullTag} profile`}
            className="mx-0.5 inline-flex cursor-pointer items-center rounded-md border border-[#CA8A04]/70 bg-[#FDE047] px-1.5 py-0.2 font-extrabold text-[#11131C] shadow-[1px_1px_0px_#11131C]/40 transition-colors hover:bg-[#FEF08A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4B55F6]"
          >
            {fullTag}
          </button>
        );
      } else {
        nodes.push(
          <span
            key={`${keyPrefix}-m-${idx}-${handle}`}
            className="mx-0.5 inline-flex items-center rounded-md border border-[#CA8A04]/70 bg-[#FDE047] px-1.5 py-0.2 font-extrabold text-[#11131C] shadow-[1px_1px_0px_#11131C]/40"
          >
            {fullTag}
          </span>
        );
      }
      lastIndex = idx + fullTag.length;
    }

    if (lastIndex < segment.length) {
      nodes.push(
        <TwemojiText
          key={`${keyPrefix}-t-${lastIndex}`}
          text={segment.slice(lastIndex)}
          linkify={false}
        />
      );
    }

    return nodes.length > 0 ? (
      nodes
    ) : (
      <TwemojiText
        key={`${keyPrefix}-all`}
        text={segment}
        allowJumbo={allowJumbo}
        linkify={false}
      />
    );
  };

  const renderMessageText = (text: string) => {
    const isWholeMessageEmojiOnly = isEmojiOnlyText(text);

    const renderPlainSegment = (segment: string, segPrefix: string) => {
      const urlRe = /((?:https?:\/\/|www\.)[^\s<>"'`\]]+)/gi;
      const parts: React.ReactNode[] = [];
      let cursor = 0;
      let m: RegExpExecArray | null;
      urlRe.lastIndex = 0;

      while ((m = urlRe.exec(segment)) !== null) {
        const start = m.index;
        const raw = m[1];
        const trailingMatch = raw.match(/[.,!?;:)\]}،؛]+$/);
        const trailing = trailingMatch ? trailingMatch[0] : '';
        const display = trailing ? raw.slice(0, -trailing.length) : raw;
        const candidate = /^https?:\/\//i.test(display)
          ? display
          : `https://${display}`;

        let safeHref = '';
        try {
          const parsedUrl = new URL(candidate);
          if (
            (parsedUrl.protocol === 'http:' ||
              parsedUrl.protocol === 'https:') &&
            parsedUrl.hostname.includes('.')
          ) {
            safeHref = parsedUrl.toString();
          }
        } catch {
          safeHref = '';
        }

        if (!safeHref) continue;

        if (start > cursor) {
          parts.push(
            <React.Fragment key={`${segPrefix}-seg-${cursor}`}>
              {renderMentionsAndEmoji(
                segment.slice(cursor, start),
                `${segPrefix}-s${cursor}`
              )}
            </React.Fragment>
          );
        }

        parts.push(
          <a
            key={`${segPrefix}-url-${start}`}
            href={safeHref}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e) => e.stopPropagation()}
            className="font-semibold text-[#1D4ED8] underline decoration-[#1D4ED8]/55 underline-offset-2 break-all transition-colors hover:text-[#1E40AF] hover:decoration-current dark:text-[#38BDF8] dark:decoration-[#38BDF8]/55 dark:hover:text-[#7DD3FC]"
          >
            {display}
          </a>
        );

        if (trailing) {
          parts.push(
            <React.Fragment key={`${segPrefix}-tr-${start}`}>
              {trailing}
            </React.Fragment>
          );
        }

        cursor = start + raw.length;
      }

      if (cursor < segment.length) {
        parts.push(
          <React.Fragment key={`${segPrefix}-seg-${cursor}`}>
            {renderMentionsAndEmoji(
              segment.slice(cursor),
              `${segPrefix}-s${cursor}`,
              isWholeMessageEmojiOnly
            )}
          </React.Fragment>
        );
      }

      return parts.length > 0
        ? parts
        : renderMentionsAndEmoji(
            segment,
            `${segPrefix}-s0`,
            isWholeMessageEmojiOnly
          );
    };

    // Split out inline custom emoji tokens BEFORE URL linkification so their URLs stay intact
    const out: React.ReactNode[] = [];
    let ceCursor = 0;
    let ceMatch: RegExpExecArray | null;
    INLINE_CE_REGEX.lastIndex = 0;

    while ((ceMatch = INLINE_CE_REGEX.exec(text)) !== null) {
      const token = ceMatch[0];
      const idx = ceMatch.index;
      if (idx > ceCursor) {
        out.push(
          <React.Fragment key={`ce-txt-${ceCursor}`}>
            {renderPlainSegment(text.slice(ceCursor, idx), `p${ceCursor}`)}
          </React.Fragment>
        );
      }
      out.push(
        <TwemojiIcon
          key={`ce-ico-${idx}`}
          emoji={token}
          className={
            isWholeMessageEmojiOnly
              ? 'inline-block h-12 w-12 align-middle mx-0.5 my-0.5'
              : 'inline-block h-[1.35em] w-[1.35em] align-[-0.26em] mx-[0.06em]'
          }
        />
      );
      ceCursor = idx + token.length;
    }

    if (ceCursor < text.length) {
      out.push(
        <React.Fragment key={`ce-txt-${ceCursor}`}>
          {renderPlainSegment(text.slice(ceCursor), `p${ceCursor}`)}
        </React.Fragment>
      );
    }

    return out.length > 0 ? out : renderPlainSegment(text, 'p0');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isUploading || disableInputReason) return;

    if (activeSlashPill && mode === 'channel' && onExecuteSlashBotCommand) {
      runSlashAction(
        activeSlashPill.command,
        activeSlashPill.botKind,
        activeSlashPill.value
      );
      return;
    }

    if (
      mode === 'channel' &&
      onExecuteSlashBotCommand &&
      pendingAttachments.length === 0 &&
      draft.trim().startsWith('/')
    ) {
      const parsedCmd = parseDirectSlashText(draft);
      if (parsedCmd) {
        runSlashAction(parsedCmd.action, parsedCmd.botKind, parsedCmd.query);
        return;
      }
      setSlashNotice({
        kind: 'error',
        text: 'Pick a bot from the / menu, then use /play, /join, or /leave.',
      });
      return;
    }

    if (mode === 'channel' && activeServer?.id && draft.trim()) {
      const modRes = checkAutoModMessage(
        activeServer.id,
        selfUid,
        selfUsername || 'Member',
        draft.trim()
      );
      if (!modRes.allowed) {
        setAutomodNotice({
          kind: modRes.action ?? 'block',
          text: modRes.reason || 'Message blocked by server AutoMod rules.',
        });
        return;
      }
      if (modRes.action === 'warn' && modRes.reason) {
        setAutomodNotice({ kind: 'warn', text: `AutoMod Warning: ${modRes.reason}` });
      } else {
        setAutomodNotice(null);
      }
    }

    const payload = encodeRichMessage({
      replyTo: replyingTo
        ? {
            id: replyingTo.id,
            authorName: replyingTo.authorName,
            content: replyingTo.content,
          }
        : null,
      attachments: pendingAttachments,
      body: draft.trim(),
    });
    if (!payload) return;
    shouldAutoScrollRef.current = true;
    emitTypingState(false);
    onSendMessage(payload);
    applyDraftProgrammatically('', 0, false);
    setMentionDismissedToken(null);
    setSelectedSlashBot(null);
    setSlashDismissed(false);
    setPendingAttachments([]);
    setUploadError(null);
    setReplyingTo(null);
    setComposerPickerTab(null);
  };

  const { messageById, messageIndexById } = useMemo(() => {
    const byId = new Map<string, DisplayMessage>();
    const idxById = new Map<string, number>();
    messages.forEach((m, index) => {
      byId.set(m.id, m);
      idxById.set(m.id, index);
    });
    return { messageById: byId, messageIndexById: idxById };
  }, [messages]);

  const resolveReplyTarget = (
    replyTo: { authorName: string; messageId?: string; snippet: string },
    msgId: string
  ): { targetMsg: DisplayMessage | null; isDeleted: boolean } => {
    if (replyTo.messageId) {
      const target = messageById.get(replyTo.messageId) ?? null;
      return { targetMsg: target, isDeleted: target === null };
    }

    const currentIdx = messageIndexById.get(msgId) ?? messages.length;
    const normalizedSnippet = replyTo.snippet.replace(/\s+/g, ' ').trim();
    const targetAuthorLower = replyTo.authorName.trim().toLowerCase();

    for (let i = currentIdx - 1; i >= 0; i -= 1) {
      const candidate = messages[i];
      if (candidate.authorName.trim().toLowerCase() !== targetAuthorLower) {
        continue;
      }
      const parsedCand = parseRichMessage(candidate.content);
      const candBase =
        parsedCand.body.trim() ||
        (parsedCand.giftReceipt
          ? parsedCand.giftReceipt.giftKind === 'decoration' &&
            parsedCand.giftReceipt.decorationName
            ? `Avatar Gift (${parsedCand.giftReceipt.decorationName})`
            : `Vcoin Gift (+${parsedCand.giftReceipt.amount})`
          : parsedCand.musicShare
          ? `♪ ${parsedCand.musicShare.title} — ${parsedCand.musicShare.artist}`
          : parsedCand.reelShare
          ? `✦ Pulse Drop (@${parsedCand.reelShare.creatorHandle})`
          : parsedCand.movieShare
          ? `🎬 ${parsedCand.movieShare.title}`
          : parsedCand.attachments.length > 0
          ? `[${parsedCand.attachments[0].name}]`
          : 'Attachment');
      const normalizedCand = candBase
        .replace(/\s+/g, ' ')
        .replace(/[|\]]/g, '')
        .trim()
        .slice(0, 72);
      if (
        normalizedCand === normalizedSnippet ||
        (normalizedSnippet.length >= 4 &&
          normalizedCand.startsWith(normalizedSnippet))
      ) {
        return { targetMsg: candidate, isDeleted: false };
      }
    }

    return {
      targetMsg: null,
      isDeleted: messages.length < 180,
    };
  };

  const handleClickReplyReference = (
    replyMsgId: string,
    targetMsg: DisplayMessage | null
  ) => {
    if (!targetMsg) {
      setClickedDeletedReplyMsgId((cur) =>
        cur === replyMsgId ? null : replyMsgId
      );
      return;
    }

    const scrollToTarget = () => {
      initialSettleUntilRef.current = 0;
      shouldAutoScrollRef.current = false;
      const node = messageRowRefs.current[targetMsg.id];
      if (node) {
        node.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
      setHighlightedMsgId(targetMsg.id);
    };

    const isFilteredOut = showPinnedOnly || Boolean(searchQuery.trim());
    if (isFilteredOut && !messageRowRefs.current[targetMsg.id]) {
      setShowPinnedOnly(false);
      setSearchQuery('');
      window.requestAnimationFrame(() => {
        window.requestAnimationFrame(scrollToTarget);
      });
      return;
    }
    scrollToTarget();
  };

  const activeTypingUsers = useMemo(
    () => typingUsers.filter((u) => u.uid && u.uid !== selfUid),
    [typingUsers, selfUid]
  );

  const visibleMessages = useMemo(() => {
    let list = messages;
    if (showPinnedOnly) {
      list = list.filter((m) => pinnedIds.includes(m.id));
    }
    const q = searchQuery.trim().toLowerCase();
    if (q) {
      list = list.filter(
        (m) =>
          summarizeMessageForSearch(m.content).toLowerCase().includes(q) ||
          m.authorName.toLowerCase().includes(q)
      );
    }
    return list;
  }, [messages, showPinnedOnly, pinnedIds, searchQuery]);

  const dmDisplayLabel = peer?.displayName ?? subtitle ?? title;
  const dmHandle = peer?.username ?? title;

  return (
    <section
      aria-label={`Chat in ${mode === 'dm' ? dmDisplayLabel : title}`}
      onDragEnter={(e) => {
        if (disableInputReason) return;
        if (e.dataTransfer?.types?.includes('Files')) {
          e.preventDefault();
          dragDepthRef.current += 1;
          setIsDraggingFile(true);
        }
      }}
      onDragOver={(e) => {
        if (disableInputReason) return;
        if (e.dataTransfer?.types?.includes('Files')) {
          e.preventDefault();
        }
      }}
      onDragLeave={(e) => {
        if (disableInputReason) return;
        if (e.dataTransfer?.types?.includes('Files')) {
          e.preventDefault();
          dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
          if (dragDepthRef.current === 0) {
            setIsDraggingFile(false);
          }
        }
      }}
      onDrop={(e) => {
        e.preventDefault();
        dragDepthRef.current = 0;
        setIsDraggingFile(false);
        if (disableInputReason) return;
        if (e.dataTransfer?.files?.length) {
          void stageFiles(e.dataTransfer.files);
        }
      }}
      className="relative flex h-full min-w-0 flex-1 flex-col bg-[#E2E6FF] dark:bg-[#1D2235]"
    >
      {/* Drag & Drop File Overlay */}
      {isDraggingFile && (
        <div className="pointer-events-none absolute inset-3 z-40 flex flex-col items-center justify-center rounded-2xl border-4 border-dashed border-[#4B55F6] bg-[#ECEEFF]/95 p-6 text-center shadow-[6px_6px_0px_#11131C] dark:border-[#8B95FF] dark:bg-[#242A42]/95 dark:shadow-[6px_6px_0px_#06070C]">
          <Paperclip className="mb-2 h-10 w-10 text-[#4B55F6] dark:text-[#8B95FF]" />
          <p className="font-display text-lg font-extrabold text-[#11131C] dark:text-[#F1F4FF]">
            Drop to Upload to {mode === 'channel' ? `#${title}` : `@${dmDisplayLabel}`}
          </p>
          <p className="mt-1 text-xs font-semibold text-[#3B4260] dark:text-[#B8C1E6]">
            Photos, GIFs, videos, audio, .txt, or any file format
          </p>
        </div>
      )}

      {!hideHeader && (
        <header className="relative z-20 flex h-14 shrink-0 items-center justify-between gap-2 border-b-2 border-[#11131C] bg-[#D8DCFF] px-3 dark:border-[#323958] dark:bg-[#1A1F30] sm:px-4">
          <div className="flex min-w-0 items-center gap-2.5">
            {onOpenMobileSidebar && (
              <button
                type="button"
                onClick={onOpenMobileSidebar}
                aria-label="Open navigation"
                className="ink-btn flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#ECEEFF] text-[#11131C] dark:bg-[#242A42] dark:text-[#F1F4FF] md:hidden"
              >
                <Menu className="h-4 w-4" />
              </button>
            )}

            {mode === 'dm' && peer ? (
              <button
                type="button"
                onClick={() => onInspectAuthor?.(peer.uid)}
                className="flex min-w-0 items-center gap-2.5 rounded-lg px-1 py-0.5 text-left hover:bg-[#ECEEFF] dark:hover:bg-[#242A42]"
                aria-label={`Inspect ${peer.displayName}`}
              >
                <DecoratedAvatar
                  src={peer.avatar}
                  alt={peer.displayName}
                  decorationId={peer.avatarDecoration}
                  sizeClass="h-7 w-7"
                  imgClassName="border-[1.5px] border-[#11131C] bg-white dark:border-[#07090E]"
                  statusDotClass={STATUS_DOT[peer.status]}
                />
                <h1 className="truncate font-display text-sm font-extrabold text-[#11131C] dark:text-[#F1F4FF]">
                  {peer.displayName}
                </h1>
                <HubRoleBadge
                  role={peer.hubRole}
                  isOwner={peer.isOwner}
                  size="xs"
                  tooltipSide="bottom"
                />
                <VoskPlusBadge
                  tier={peer.voskPlusTier}
                  size="xs"
                  tooltipSide="bottom"
                />
              </button>
            ) : (
              <>
                {mode === 'channel' ? (
                  <Hash className="h-4 w-4 shrink-0 text-[#11131C] dark:text-[#8B95FF]" />
                ) : (
                  <AtSign className="h-4 w-4 shrink-0 text-[#4B55F6] dark:text-[#8B95FF]" />
                )}
                {mode === 'channel' && isLoadingMessages && visibleMessages.length === 0 ? (
                  <span
                    aria-label="Loading channel"
                    className="vosk-skeleton-pulse h-4 w-32 rounded-full bg-[#BFC7F5] dark:bg-[#2A314C]"
                  />
                ) : (
                  <div className="vosk-channel-header-enter flex min-w-0 items-center gap-2.5">
                    <h1 className="truncate font-display text-sm font-extrabold text-[#11131C] dark:text-[#F1F4FF]">
                      {mode === 'dm' ? dmDisplayLabel : title}
                    </h1>
                    {subtitle && mode === 'channel' && (
                      <span className="hidden truncate text-xs font-medium text-[#3B4260] dark:text-[#8E98C2] sm:inline">
                        · {subtitle}
                      </span>
                    )}
                  </div>
                )}
              </>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            {mode === 'dm' && (
              <>
                {onStartDmCall && (
                  <>
                    <button
                      type="button"
                      onClick={() => onStartDmCall(false)}
                      aria-label="Start Voice Call"
                      title="Start Voice Call"
                      className={`ink-btn flex h-8 w-8 items-center justify-center rounded-lg ${
                        activeDmCall && !activeDmCall.video
                          ? 'bg-[#48E58B] text-[#11131C]'
                          : 'bg-[#ECEEFF] text-[#11131C] dark:bg-[#242A42] dark:text-[#F1F4FF]'
                      }`}
                    >
                      <Phone className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onStartDmCall(true)}
                      aria-label="Start Video Call"
                      title="Start Video Call"
                      className={`ink-btn flex h-8 w-8 items-center justify-center rounded-lg ${
                        activeDmCall?.video
                          ? 'bg-[#48E58B] text-[#11131C]'
                          : 'bg-[#ECEEFF] text-[#11131C] dark:bg-[#242A42] dark:text-[#F1F4FF]'
                      }`}
                    >
                      <Video className="h-4 w-4" />
                    </button>
                  </>
                )}

                <button
                  type="button"
                  onClick={() => {
                    const participants = peer?.uid ? [peer.uid] : [];
                    const room = createGroupCallRoom(
                      `Group Call · ${peer?.displayName || title}`,
                      selfUid,
                      participants,
                      'voice'
                    );
                    setActiveGroupCall(room);
                    setGroupCallMuted(false);
                    setGroupCallDeafened(false);
                  }}
                  aria-label="Start Group Voice or Video Call"
                  title="Group DM Call"
                  className="ink-btn flex h-8 w-8 items-center justify-center rounded-lg bg-[#ECEEFF] text-[#11131C] hover:bg-[#48E58B] dark:bg-[#242A42] dark:text-[#F1F4FF]"
                >
                  <Users className="h-4 w-4" />
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() => setShowPinnedDrawer((v) => !v)}
              aria-label="Open pinned messages drawer"
              aria-pressed={showPinnedDrawer}
              title="Pinned Messages History"
              className={`ink-btn relative flex h-8 w-8 items-center justify-center rounded-lg ${
                showPinnedDrawer || showPinnedOnly
                  ? 'bg-[#4B55F6] text-white'
                  : 'bg-[#ECEEFF] text-[#11131C] dark:bg-[#242A42] dark:text-[#F1F4FF]'
              }`}
            >
              <Pin className="h-4 w-4" />
              {pinnedIds.length > 0 && (
                <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full border border-[#11131C] bg-[#F43F5E] px-1 font-mono text-[9px] font-extrabold text-white dark:border-[#07090E]">
                  {pinnedIds.length}
                </span>
              )}
            </button>

            <HeaderNotificationBell />

            {onToggleRightPanel && (
              <button
                type="button"
                onClick={onToggleRightPanel}
                aria-label={
                  mode === 'dm' ? 'Toggle user profile' : 'Toggle members list'
                }
                aria-pressed={isRightPanelOpen}
                title={mode === 'dm' ? 'Show User Profile' : 'Show Members List'}
                className={`ink-btn flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                  isRightPanelOpen
                    ? 'bg-[#4B55F6] text-white'
                    : 'bg-[#ECEEFF] text-[#11131C] dark:bg-[#242A42] dark:text-[#F1F4FF]'
                }`}
              >
                {mode === 'dm' ? (
                  <UserCircle2 className="h-4 w-4" />
                ) : (
                  <PanelRight className="h-4 w-4" />
                )}
              </button>
            )}

            {mode === 'dm' && (
              <div className="hidden items-center gap-1.5 rounded-lg border-2 border-[#11131C] bg-white px-2.5 py-1 shadow-[1.5px_1.5px_0px_#11131C] dark:border-[#353D5E] dark:bg-[#151928] dark:shadow-[1.5px_1.5px_0px_#06070C] sm:flex">
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={`Search @${dmHandle}`}
                  aria-label={`Search messages with ${dmHandle}`}
                  className="w-28 bg-transparent text-xs font-semibold text-[#11131C] placeholder:text-[#64748B] focus:outline-none dark:text-[#F1F4FF] dark:placeholder:text-[#8E98C2] md:w-36"
                />
                {searchQuery ? (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    aria-label="Clear search"
                    className="text-[#4B5270] hover:text-[#11131C] dark:text-[#8E98C2] dark:hover:text-[#F1F4FF]"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                ) : (
                  <Search className="h-3.5 w-3.5 text-[#4B5270] dark:text-[#8E98C2]" />
                )}
              </div>
            )}
          </div>
        </header>
      )}

      {/* Active DM Call Strip */}
      {mode === 'dm' && activeDmCall && (
        <div className="flex shrink-0 flex-col gap-2 border-b-2 border-[#11131C] bg-[#4B55F6] px-4 py-3 text-white dark:border-[#323958]">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              {peer && (
                <div className="relative">
                  <DecoratedAvatar
                    src={peer.avatar}
                    alt={peer.displayName}
                    decorationId={peer.avatarDecoration}
                    sizeClass="h-8 w-8"
                    imgClassName="border-2 border-[#11131C] bg-white"
                  />
                  {activeDmCall.status === 'ringing' && (
                    <span className="absolute -right-0.5 -bottom-0.5 h-3 w-3 animate-ping rounded-full bg-[#48E58B]" />
                  )}
                </div>
              )}
              <div>
                <p className="text-xs font-extrabold">
                  {activeDmCall.status === 'ringing'
                    ? `Calling ${dmDisplayLabel}...`
                    : `${activeDmCall.video ? 'Video Call' : 'Voice Call'} with ${dmDisplayLabel}`}
                </p>
                <p className="font-mono text-[10px] text-[#DCE0FF]">
                  {activeDmCall.status === 'ringing'
                    ? 'Ringing · Waiting for answer...'
                    : `Mic ${activeDmCall.muted ? 'Muted' : 'Live'}`}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {onToggleDmCallMute && (
                <button
                  type="button"
                  onClick={onToggleDmCallMute}
                  aria-label={activeDmCall.muted ? 'Unmute call' : 'Mute call'}
                  className={`flex h-8 w-8 items-center justify-center rounded-lg border-[1.5px] border-[#11131C] ${
                    activeDmCall.muted
                      ? 'bg-[#F43F5E] text-white'
                      : 'bg-white text-[#11131C]'
                  }`}
                >
                  {activeDmCall.muted ? (
                    <MicOff className="h-4 w-4" />
                  ) : (
                    <Mic className="h-4 w-4" />
                  )}
                </button>
              )}
              {onStartDmCall && (
                <button
                  type="button"
                  onClick={() => onStartDmCall(!activeDmCall.video)}
                  aria-label={
                    activeDmCall.video ? 'Turn off camera' : 'Turn on camera'
                  }
                  className="flex h-8 w-8 items-center justify-center rounded-lg border-[1.5px] border-[#11131C] bg-white text-[#11131C]"
                >
                  {activeDmCall.video ? (
                    <Video className="h-4 w-4" />
                  ) : (
                    <VideoOff className="h-4 w-4" />
                  )}
                </button>
              )}
              {onEndDmCall && (
                <button
                  type="button"
                  onClick={onEndDmCall}
                  aria-label={
                    activeDmCall.status === 'ringing' ? 'Cancel call' : 'Leave call'
                  }
                  className="flex h-8 items-center gap-1 rounded-lg border-[1.5px] border-[#11131C] bg-[#F43F5E] px-2.5 text-xs font-extrabold text-white"
                >
                  <PhoneOff className="h-3.5 w-3.5" />
                  <span>{activeDmCall.status === 'ringing' ? 'Cancel' : 'Leave'}</span>
                </button>
              )}
            </div>
          </div>

          {activeDmCall.video && dmVideoStream && (
            <video
              ref={videoRef}
              autoPlay
              muted
              playsInline
              className="max-h-44 w-full rounded-xl border-2 border-[#11131C] bg-[#11131C] object-cover"
            />
          )}
        </div>
      )}

      {/* Filter Indicator */}
      {showPinnedOnly && (
        <div className="flex shrink-0 items-center justify-between border-b-2 border-[#11131C]/15 bg-[#ECEEFF] px-4 py-1.5 text-xs font-bold text-[#11131C] dark:border-white/10 dark:bg-[#242A42] dark:text-[#F1F4FF]">
          <span>Showing {visibleMessages.length} pinned message(s)</span>
          <button
            type="button"
            onClick={() => setShowPinnedOnly(false)}
            className="text-[#4B55F6] hover:underline dark:text-[#8B95FF]"
          >
            Show all
          </button>
        </div>
      )}

      {/* Messages */}
      <div
        ref={messagesScrollRef}
        onScroll={handleMessagesScroll}
        onWheel={handleMessagesWheel}
        onClick={(e) => {
          const target = e.target as HTMLElement | null;
          if (!target) return;
          if (
            target.closest(
              'button, a, input, textarea, select, video, audio, img, [role="button"], [contenteditable="true"]'
            )
          ) {
            return;
          }
          const sel = window.getSelection();
          if (sel && !sel.isCollapsed) return;
          const isCoarsePointer = window.matchMedia?.('(pointer: coarse)').matches;
          if (!isCoarsePointer) {
            focusComposerAtEnd(true);
          }
        }}
        className="flex-1 overflow-y-auto px-3 py-4 sm:px-4"
      >
        <div
          ref={messagesContentRef}
          className={visibleMessages.length === 0 ? 'h-full' : undefined}
        >
        {visibleMessages.length === 0 && isLoadingMessages ? (
          <div
            key="loading"
            aria-busy="true"
            aria-label="Loading messages"
            className="vosk-channel-fade flex h-full flex-col justify-end gap-5 px-2 py-4"
          >
            {[
              { nameW: 'w-24', line1W: 'w-64', line2W: 'w-44', delay: '0ms' },
              { nameW: 'w-28', line1W: 'w-72', line2W: '', delay: '70ms' },
              { nameW: 'w-20', line1W: 'w-56', line2W: 'w-80', delay: '140ms' },
              { nameW: 'w-32', line1W: 'w-48', line2W: '', delay: '210ms' },
              { nameW: 'w-24', line1W: 'w-72', line2W: 'w-52', delay: '280ms' },
              { nameW: 'w-28', line1W: 'w-60', line2W: '', delay: '350ms' },
            ].map((row, idx) => (
              <div
                key={idx}
                className="flex items-start gap-3.5"
                style={{ animationDelay: row.delay }}
              >
                <div className="vosk-skeleton-pulse h-10 w-10 shrink-0 rounded-full bg-[#C8CEFA] dark:bg-[#272D45]" />
                <div className="min-w-0 flex-1 space-y-2 pt-0.5">
                  <div className="flex items-center gap-2">
                    <div
                      className={`vosk-skeleton-pulse h-3.5 ${row.nameW} rounded-full bg-[#BFC7F5] dark:bg-[#2E3552]`}
                    />
                    <div className="vosk-skeleton-pulse h-2.5 w-12 rounded-full bg-[#C8CEFA]/75 dark:bg-[#232940]" />
                  </div>
                  <div
                    className={`vosk-skeleton-pulse h-3 ${row.line1W} max-w-[85%] rounded-full bg-[#C8CEFA]/85 dark:bg-[#252B43]`}
                  />
                  {row.line2W && (
                    <div
                      className={`vosk-skeleton-pulse h-3 ${row.line2W} max-w-[75%] rounded-full bg-[#C8CEFA]/65 dark:bg-[#21263B]`}
                    />
                  )}
                </div>
              </div>
            ))}
          </div>
        ) : visibleMessages.length === 0 ? (
          <div
            key={`empty:${mode}:${title}:${showPinnedOnly ? 'pin' : searchQuery ? 'q' : 'base'}`}
            className="vosk-channel-enter flex h-full flex-col items-center justify-center py-12 text-center"
          >
            {mode === 'dm' && peer && !searchQuery && !showPinnedOnly ? (
              <>
                <DecoratedAvatar
                  src={peer.avatar}
                  alt={peer.displayName}
                  decorationId={peer.avatarDecoration}
                  sizeClass="h-16 w-16"
                  wrapperClassName="mb-3"
                  imgClassName="border-2 border-[#11131C] bg-white shadow-[3px_3px_0px_#11131C] dark:border-[#07090E] dark:shadow-[3px_3px_0px_#06070C]"
                />
                <div className="flex items-center justify-center gap-1.5">
                  <p className="font-display text-lg font-extrabold text-[#11131C] dark:text-[#F1F4FF]">
                    {peer.displayName}
                  </p>
                  <HubRoleBadge
                    role={peer.hubRole}
                    isOwner={peer.isOwner}
                    size="sm"
                  />
                  <VoskPlusBadge tier={peer.voskPlusTier} size="sm" />
                </div>
                <p className="font-mono text-xs font-bold text-[#4B5270] dark:text-[#8E98C2]">
                  @{peer.username}
                </p>
                <p className="mt-2 max-w-xs text-xs font-medium text-[#3B4260] dark:text-[#B8C1E6]">
                  This is the beginning of your direct message history with{' '}
                  <span className="font-bold text-[#11131C] dark:text-[#F1F4FF]">
                    {peer.displayName}
                  </span>
                  .
                </p>
              </>
            ) : mode === 'channel' && !showPinnedOnly && !searchQuery && activeServer && !isLoadingMessages && messages.length === 0 ? (
              <div
                key={activeServer.id}
                className="mx-auto w-full max-w-md px-2 py-4"
              >
                <h2 className="font-display text-2xl font-extrabold leading-tight tracking-tight text-[#11131C] dark:text-[#F1F4FF]">
                  Welcome to
                  <br />
                  {activeServer.name}
                </h2>
                <p className="mx-auto mt-2 max-w-sm text-xs leading-relaxed font-medium text-[#3B4260] dark:text-[#B8C1E6]">
                  This is your brand new server. Here are a few quick steps to
                  help you get started in <span className="font-bold">#{title}</span>.
                </p>

                <div className="mt-5 space-y-2 text-left">
                  {[
                    {
                      id: 'invite',
                      label: 'Invite your friends',
                      icon: <UserPlus className="h-[18px] w-[18px] stroke-[1.9]" />,
                      iconClass:
                        'bg-[#DCFCE7] text-[#059669] group-hover:bg-[#BBF7D0] dark:bg-[#0D2B22] dark:text-[#34D399] dark:group-hover:bg-[#113A2E]',
                      onClick: onOpenInvite,
                    },
                    {
                      id: 'icon',
                      label: 'Personalize your server with an icon',
                      icon: <ImagePlus className="h-[18px] w-[18px] stroke-[1.9]" />,
                      iconClass:
                        'bg-[#FFE4E6] text-[#E11D48] group-hover:bg-[#FECDD3] dark:bg-[#321222] dark:text-[#FB7185] dark:group-hover:bg-[#41172C]',
                      onClick: onOpenServerSettings,
                    },
                    {
                      id: 'first-msg',
                      label: 'Send your first message',
                      icon: <SendHorizontal className="h-[18px] w-[18px] stroke-[1.9]" />,
                      iconClass:
                        'bg-[#CFFAFE] text-[#0891B2] group-hover:bg-[#A5F3FC] dark:bg-[#0C2A33] dark:text-[#22D3EE] dark:group-hover:bg-[#113845]',
                      onClick: () => inputRef.current?.focus(),
                    },
                    {
                      id: 'channel',
                      label: 'Create a voice or text channel',
                      icon: <Plus className="h-[18px] w-[18px] stroke-[1.9]" />,
                      iconClass:
                        'bg-[#FEF3C7] text-[#D97706] group-hover:bg-[#FDE68A] dark:bg-[#33240C] dark:text-[#FBBF24] dark:group-hover:bg-[#422F10]',
                      onClick: onOpenCreateChannel,
                    },
                    {
                      id: 'voskplus',
                      label: 'Unlock perks with Vosk+',
                      icon: <Sparkles className="h-[18px] w-[18px] stroke-[1.9]" />,
                      iconClass:
                        'bg-[#F3E8FF] text-[#9333EA] group-hover:bg-[#E9D5FF] dark:bg-[#27163E] dark:text-[#C084FC] dark:group-hover:bg-[#341D52]',
                      onClick: onOpenVoskPlus,
                    },
                  ]
                    .filter((step) => typeof step.onClick === 'function')
                    .map((step, idx) => (
                      <button
                        key={step.id}
                        type="button"
                        onClick={step.onClick}
                        style={{ animationDelay: `${55 + idx * 35}ms` }}
                        className="vosk-channel-step group flex w-full items-center gap-3.5 rounded-2xl border border-[#DCE1F5] bg-[#F5F7FF] px-3.5 py-2.5 text-left transition-colors duration-150 hover:bg-[#ECEFFF] dark:border-white/[0.06] dark:bg-[#1E2236] dark:hover:bg-[#262B44]"
                      >
                        <span
                          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-[14px] transition-colors duration-150 ${step.iconClass}`}
                        >
                          {step.icon}
                        </span>
                        <span className="min-w-0 flex-1 truncate text-sm font-semibold text-[#11131C] dark:text-[#F1F4FF]">
                          {step.label}
                        </span>
                        <ChevronRight className="h-4 w-4 shrink-0 text-[#66708D] transition-transform duration-150 group-hover:translate-x-0.5 dark:text-[#7D87AD]" />
                      </button>
                    ))}
                </div>
              </div>
            ) : (
              <>
                <p className="font-display text-base font-extrabold text-[#11131C] dark:text-[#F1F4FF]">
                  {showPinnedOnly
                    ? 'No pinned messages yet'
                    : searchQuery
                    ? `No messages matching "${searchQuery}"`
                    : `Welcome to ${
                        mode === 'channel' ? `#${title}` : `@${dmHandle}`
                      }`}
                </p>
                <p className="mt-1 max-w-xs text-xs font-medium text-[#3B4260] dark:text-[#B8C1E6]">
                  {showPinnedOnly
                    ? 'Hover over any message and click the pin icon to save it here.'
                    : searchQuery
                    ? 'Try a different keyword or clear the search box.'
                    : 'Send a message, drop photos/videos/GIFs, or attach any file below.'}
                </p>
              </>
            )}
          </div>
        ) : (
          <div key="messages" className="vosk-channel-enter space-y-0.5">
            {visibleMessages.map((msg, idx) => {
              const prev = idx > 0 ? visibleMessages[idx - 1] : undefined;
              const isGrouped = shouldGroupWithPrevious(prev, msg);
              const parsed = parseRichMessage(msg.content);
              const isPinned = pinnedIds.includes(msg.id);
              const isMentionedSelf =
                mode === 'channel' && hasUserMention(msg.content, selfUsername);

              return (
                <article
                  key={msg.id}
                  ref={(el) => {
                    if (el) {
                      messageRowRefs.current[msg.id] = el;
                    } else {
                      delete messageRowRefs.current[msg.id];
                    }
                  }}
                  onMouseLeave={() => {
                    if (pickerForId === msg.id) {
                      setPickerForId(null);
                    }
                  }}
                  className={`group relative transition-colors ${
                    highlightedMsgId === msg.id
                      ? 'rounded-xl border-[1.5px] border-[#4B55F6] bg-[#DDE2FF] px-2.5 ring-2 ring-[#4B55F6] dark:border-[#8B95FF] dark:bg-[#2A3150] dark:ring-[#8B95FF]'
                      : isMentionedSelf
                      ? `-mx-3 rounded-none border-0 border-l-[3px] border-l-[#F0B232] bg-[#FEF9C3]/85 pl-[20.5px] pr-[23.5px] hover:bg-[#FEF08A]/75 dark:border-l-[#F0B232] dark:bg-[#F0B232]/[0.1] dark:hover:bg-[#F0B232]/[0.15] sm:-mx-4 sm:pl-[24.5px] sm:pr-[27.5px] ${
                          idx === 0 ? '-mt-4 pt-5 pb-2' : ''
                        }`
                      : isPinned
                      ? 'rounded-xl border-[1.5px] border-[#4B55F6]/35 bg-[#ECEEFF]/75 px-2.5 hover:border-[#11131C]/20 hover:bg-[#ECEEFF] dark:border-[#8B95FF]/40 dark:bg-[#242A42]/80 dark:hover:border-[#353D5E] dark:hover:bg-[#242A42]'
                      : 'rounded-xl border-[1.5px] border-transparent px-2.5 hover:border-[#11131C]/20 hover:bg-[#ECEEFF] dark:hover:border-[#353D5E] dark:hover:bg-[#242A42]'
                  } ${
                    isMentionedSelf && idx === 0
                      ? ''
                      : isGrouped
                      ? 'py-0.5'
                      : 'mt-2.5 pt-1.5 pb-1'
                  }`}
                >
                  {/* Reply Reference Line */}
                  {parsed.replyTo && (() => {
                    const replyTarget = resolveReplyTarget(parsed.replyTo, msg.id);
                    const isDeleted =
                      replyTarget.isDeleted || replyTarget.targetMsg === null;
                    const showDeletedNotice = clickedDeletedReplyMsgId === msg.id;

                    return (
                      <div className="mb-1 flex flex-wrap items-center gap-1.5 pl-[18px] text-xs text-[#3B4260] dark:text-[#B8C1E6]">
                        <span
                          aria-hidden="true"
                          className={`h-2.5 w-4 shrink-0 rounded-tl-md border-l-2 border-t-2 ${
                            replyTarget.isDeleted
                              ? 'border-[#94A3B8] dark:border-[#64748B]'
                              : 'border-[#4B55F6] dark:border-[#8B95FF]'
                          }`}
                        />
                        <button
                          type="button"
                          onClick={() =>
                            handleClickReplyReference(msg.id, replyTarget.targetMsg)
                          }
                          title={
                            isDeleted
                              ? 'Original message was deleted by user'
                              : `Jump to @${parsed.replyTo.authorName}'s message`
                          }
                          className={`group/reply inline-flex min-w-0 max-w-full cursor-pointer items-center gap-1.5 rounded-md px-1.5 py-0.5 text-left transition-colors ${
                            replyTarget.isDeleted
                              ? 'bg-[#11131C]/5 text-[#64748B] hover:bg-[#FFE4E8]/80 hover:text-[#9F1239] dark:bg-white/5 dark:text-[#94A3B8] dark:hover:bg-[#3A1924]/70 dark:hover:text-[#FDA4AF]'
                              : 'hover:bg-[#DCE0FF] dark:hover:bg-[#2C3352]'
                          }`}
                        >
                          {replyTarget.isDeleted ? (
                            <>
                              <Trash2 className="h-3 w-3 shrink-0 opacity-80" />
                              <span className="truncate text-[11px] font-semibold italic">
                                Original message was deleted
                              </span>
                            </>
                          ) : (
                            <>
                              <span className="shrink-0 font-extrabold text-[#4B55F6] group-hover/reply:underline dark:text-[#8B95FF]">
                                @{parsed.replyTo.authorName}
                              </span>
                              <span
                                dir="auto"
                                className="truncate text-[11px] font-medium text-[#3B4260] dark:text-[#B8C1E6]"
                              >
                                {formatReplySnippetForDisplay(parsed.replyTo.snippet)}
                              </span>
                            </>
                          )}
                        </button>
                        {showDeletedNotice && (
                          <span
                            role="status"
                            className="inline-flex items-center gap-1 rounded-md border border-[#E11D48]/50 bg-[#FFE4E8] px-2 py-0.5 text-[10px] font-extrabold text-[#9F1239] shadow-[1px_1px_0px_#11131C]/25 dark:border-[#FB7185]/45 dark:bg-[#3A1924] dark:text-[#FDA4AF]"
                          >
                            <Trash2 className="h-2.5 w-2.5 shrink-0" />
                            <span>Message deleted by user</span>
                          </span>
                        )}
                      </div>
                    );
                  })()}

                  <div className="flex items-start gap-3">
                    {isGrouped ? (
                      <div className="flex w-9 shrink-0 items-center justify-end pt-0.5">
                        <span className="font-mono text-[10px] font-semibold text-[#4B5270] opacity-0 transition-opacity duration-75 group-hover:opacity-100 dark:text-[#8E98C2]">
                          {msg.timestampLabel}
                        </span>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onInspectAuthor?.(msg.authorUid)}
                        onContextMenu={(e) => {
                          if (!onContextMenuMember) return;
                          e.preventDefault();
                          e.stopPropagation();
                          onContextMenuMember(resolveAuthorMember(msg), e);
                        }}
                        className="mt-0.5 shrink-0 rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4B55F6]"
                        aria-label={`Inspect ${msg.authorName}`}
                      >
                        <DecoratedAvatar
                          src={memberLookupByUid.get(msg.authorUid)?.avatar || msg.authorAvatar}
                          alt={msg.authorName}
                          decorationId={memberLookupByUid.get(msg.authorUid)?.avatarDecoration}
                          sizeClass="h-9 w-9"
                          imgClassName="border-2 border-[#11131C] bg-white dark:border-[#07090E]"
                        />
                      </button>
                    )}

                    <div className="min-w-0 flex-1">
                      {!isGrouped && (
                        <div className="flex items-center gap-2">
                          <span className="inline-flex items-center gap-1.5">
                            {(() => {
                              const authorRole =
                                mode === 'channel' && activeServer
                                  ? getMemberHighestRole(activeServer, msg.authorUid)
                                  : null;
                              const roleColor =
                                authorRole && !authorRole.isEveryone
                                  ? authorRole.color
                                  : undefined;
                              return (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => onInspectAuthor?.(msg.authorUid)}
                                    onContextMenu={(e) => {
                                      if (!onContextMenuMember) return;
                                      e.preventDefault();
                                      e.stopPropagation();
                                      onContextMenuMember(resolveAuthorMember(msg), e);
                                    }}
                                    style={roleColor ? { color: roleColor } : undefined}
                                    className="text-sm font-extrabold text-[#11131C] hover:underline dark:text-[#F1F4FF]"
                                  >
                                    {msg.authorName}
                                  </button>
                                  {authorRole?.icon && !authorRole.icon.startsWith('https://') && (
                                    <span
                                      title={authorRole.name}
                                      className="text-xs leading-none"
                                    >
                                      {authorRole.icon}
                                    </span>
                                  )}
                                </>
                              );
                            })()}
                            <HubRoleBadge
                              role={msg.authorHubRole}
                              isOwner={msg.authorIsOwner}
                              size="xs"
                            />
                            <VoskPlusBadge
                              tier={memberLookupByUid.get(msg.authorUid)?.member?.voskPlusTier ?? null}
                              size="xs"
                            />
                          </span>
                          <span className="font-mono text-[11px] font-semibold text-[#4B5270] dark:text-[#8E98C2]">
                            {msg.timestampLabel}
                          </span>
                          {isPinned && (
                            <span className="inline-flex items-center gap-0.5 rounded border border-[#11131C]/30 bg-[#A5AEFF]/50 px-1 py-0.2 font-mono text-[9px] font-extrabold text-[#11131C] dark:border-[#8B95FF]/40 dark:bg-[#4B55F6]/30 dark:text-[#CBD3F2]">
                              <Pin className="h-2.5 w-2.5" />
                              PINNED
                            </span>
                          )}
                        </div>
                      )}

                      {editingMsgId === msg.id ? (
                        <form
                          onSubmit={(e) => {
                            e.preventDefault();
                            const clean = editDraft.trim();
                            if (!clean && parsed.attachments.length === 0) return;
                            if (clean !== parsed.body.trim()) {
                              const nextEncoded = rebuildEditedMessageContent(
                                msg.content,
                                clean
                              );
                              if (nextEncoded) {
                                onEditMessage?.(msg.id, nextEncoded);
                              }
                            }
                            setEditingMsgId(null);
                            setEditDraft('');
                          }}
                          className="my-1.5 space-y-1.5"
                        >
                          <textarea
                            ref={editTextareaRef}
                            value={editDraft}
                            onChange={(e) => setEditDraft(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Escape') {
                                e.preventDefault();
                                setEditingMsgId(null);
                                setEditDraft('');
                                return;
                              }
                              if (e.key === 'Enter' && !e.shiftKey) {
                                e.preventDefault();
                                const clean = editDraft.trim();
                                if (!clean && parsed.attachments.length === 0) return;
                                if (clean !== parsed.body.trim()) {
                                  const nextEncoded = rebuildEditedMessageContent(
                                    msg.content,
                                    clean
                                  );
                                  if (nextEncoded) {
                                    onEditMessage?.(msg.id, nextEncoded);
                                  }
                                }
                                setEditingMsgId(null);
                                setEditDraft('');
                              }
                            }}
                            rows={Math.min(8, Math.max(2, editDraft.split('\n').length))}
                            dir="auto"
                            className="w-full resize-y rounded-xl border-2 border-[#4B55F6] bg-white px-3 py-2 text-sm font-medium text-[#11131C] focus:outline-none dark:border-[#8B95FF] dark:bg-[#151928] dark:text-[#F1F4FF]"
                          />
                          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                            <span className="font-mono font-semibold text-[#4B5270] dark:text-[#8E98C2]">
                              Esc to cancel · Enter to save
                            </span>
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingMsgId(null);
                                  setEditDraft('');
                                }}
                                className="rounded-lg border border-[#11131C]/25 bg-white px-2.5 py-1 text-xs font-bold text-[#11131C] hover:bg-[#ECEEFF] dark:border-[#353D5E] dark:bg-[#1A1F30] dark:text-[#F1F4FF]"
                              >
                                Cancel
                              </button>
                              <button
                                type="submit"
                                disabled={
                                  !editDraft.trim() && parsed.attachments.length === 0
                                }
                                className="ink-btn rounded-lg bg-[#48E58B] px-3 py-1 text-xs font-extrabold text-[#11131C] disabled:opacity-50"
                              >
                                Save
                              </button>
                            </div>
                          </div>
                        </form>
                      ) : (
                        <>
                          {parsed.forwarded && (
                            <ForwardedBadge meta={parsed.forwarded} />
                          )}

                          {parsed.body && (
                            <div className="space-y-1.5 text-left text-sm leading-relaxed font-medium text-[#1F2437] break-words dark:text-[#E5EAFF]">
                              {(() => {
                                const segs = parseCodeAndSpoilers(parsed.body);
                                const hasBlock = segs.some((s) => s.type === 'codeblock');
                                if (!hasBlock && !segs.some((s) => s.type === 'spoiler')) {
                                  return (
                                    <p className="whitespace-pre-wrap">
                                      <span dir="auto">{renderMessageText(parsed.body)}</span>
                                    </p>
                                  );
                                }
                                return segs.map((seg, sIdx) => {
                                  if (seg.type === 'codeblock') {
                                    return (
                                      <CodeBlockCard
                                        key={sIdx}
                                        code={seg.code}
                                        language={seg.language}
                                      />
                                    );
                                  }
                                  if (seg.type === 'spoiler') {
                                    return (
                                      <SpoilerText key={sIdx}>
                                        {renderMessageText(seg.content)}
                                      </SpoilerText>
                                    );
                                  }
                                  return (
                                    <span key={sIdx} dir="auto" className="whitespace-pre-wrap">
                                      {renderMessageText(seg.content)}
                                    </span>
                                  );
                                });
                              })()}
                            </div>
                          )}

                          {parsed.voiceNote && (
                            <div className="mt-1.5">
                              <VoiceNotePlayer voiceNote={parsed.voiceNote} />
                            </div>
                          )}

                          {parsed.poll && (
                            <div className="mt-1.5">
                              <PollCard poll={parsed.poll} selfUid={selfUid} />
                            </div>
                          )}

                          {parsed.welcomeCard && (
                            <div className="mt-1.5">
                              <WelcomeCardBanner card={parsed.welcomeCard} />
                            </div>
                          )}

                          {parsed.giftReceipt && (
                            <div className="mt-2 w-full max-w-sm overflow-hidden rounded-2xl border-2 border-[#11131C] bg-gradient-to-br from-[#FFFBEB] via-[#FEF08A] to-[#FDE047] p-3.5 text-[#11131C] shadow-[3px_3px_0px_#11131C] dark:border-[#FACC15] dark:from-[#3B2F0E] dark:via-[#2E250B] dark:to-[#241C08] dark:text-[#FEF9C3] dark:shadow-[3px_3px_0px_#06070C]">
                              <div className="flex items-center justify-between gap-3">
                                <div className="flex min-w-0 items-center gap-2.5">
                                  {parsed.giftReceipt.giftKind === 'decoration' &&
                                  parsed.giftReceipt.decorationId ? (
                                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border-2 border-[#11131C] bg-[#161923] shadow-[1.5px_1.5px_0px_#11131C]">
                                      <DecoratedAvatar
                                        src={
                                          memberLookupByUid.get(msg.authorUid)
                                            ?.avatar || msg.authorAvatar
                                        }
                                        alt={
                                          parsed.giftReceipt.decorationName ||
                                          'Avatar Decoration'
                                        }
                                        decorationId={
                                          parsed.giftReceipt.decorationId
                                        }
                                        sizeClass="h-8 w-8"
                                        imgClassName="border border-[#232736] bg-[#2D3244]"
                                      />
                                    </div>
                                  ) : parsed.giftReceipt.giftKind === 'voskplus' ? (
                                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border-2 border-[#11131C] bg-gradient-to-br from-[#6D28D9] to-[#EC4899] text-white shadow-[1.5px_1.5px_0px_#11131C]">
                                      <VoskPlusIcon className="h-5 w-5" />
                                    </span>
                                  ) : (
                                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border-2 border-[#11131C] bg-white shadow-[1.5px_1.5px_0px_#11131C] dark:border-[#07090E] dark:bg-[#171B2A]">
                                      <VcoinLogoIcon className="h-6 w-6" />
                                    </span>
                                  )}
                                  <div className="min-w-0">
                                    <div className="flex items-center gap-1.5">
                                      <Gift className="h-3.5 w-3.5 shrink-0 text-[#B45309] dark:text-[#FDE047]" />
                                      <span className="font-mono text-[10px] font-extrabold tracking-wider uppercase text-[#92400E] dark:text-[#FDE68A]">
                                        {parsed.giftReceipt.giftKind ===
                                        'decoration'
                                          ? 'Avatar Decoration Gift'
                                          : parsed.giftReceipt.giftKind ===
                                            'voskplus'
                                          ? 'Vosk+ Membership Gift'
                                          : 'Vcoin Gift'}
                                      </span>
                                    </div>
                                    <p className="truncate font-display text-base font-extrabold tabular-nums">
                                      {parsed.giftReceipt.giftKind ===
                                      'decoration'
                                        ? parsed.giftReceipt.decorationName ||
                                          'Avatar Decoration'
                                        : parsed.giftReceipt.giftKind ===
                                          'voskplus'
                                        ? `${
                                            parsed.giftReceipt.voskPlusTier ===
                                            'basic'
                                              ? 'Vosk+ Basic'
                                              : 'Vosk+'
                                          } · ${
                                            parsed.giftReceipt
                                              .voskPlusBilling === 'yearly'
                                              ? '1 Year'
                                              : '1 Month'
                                          }`
                                        : `+${parsed.giftReceipt.amount.toLocaleString()} Vcoin`}
                                    </p>
                                  </div>
                                </div>
                                <span className="shrink-0 rounded-full border-[1.5px] border-[#11131C] bg-[#48E58B] px-2.5 py-0.5 font-mono text-[10px] font-extrabold text-[#11131C] dark:border-[#07090E]">
                                  GIFTED
                                </span>
                              </div>
                              <p className="mt-2 text-xs font-bold text-[#3B2F0E] dark:text-[#FDE68A]">
                                Delivered to {parsed.giftReceipt.toName}&apos;s Gift Box
                              </p>
                              {parsed.giftReceipt.note && (
                                <p className="mt-1 rounded-lg border border-[#11131C]/15 bg-white/75 px-2.5 py-1.5 text-xs font-medium text-[#11131C] italic dark:border-white/10 dark:bg-black/25 dark:text-[#FEF9C3]">
                                  &ldquo;<TwemojiText text={parsed.giftReceipt.note} />&rdquo;
                                </p>
                              )}
                            </div>
                          )}

                          {parsed.musicShare && (
                            <MusicShareEmbed
                              track={parsed.musicShare}
                              onOpenMusicPlayer={onOpenMusicPlayer}
                            />
                          )}

                          {parsed.reelShare && (
                            <ReelShareEmbed
                              reel={parsed.reelShare}
                              onOpenExplore={onOpenExplore}
                            />
                          )}

                          {parsed.movieShare && (
                            <MovieShareEmbed
                              movie={parsed.movieShare}
                              onOpenMovie={onOpenMovie}
                            />
                          )}

                          {parsed.body &&
                            extractEmbedUrlsFromText(parsed.body, 2).map((url) => (
                              <LinkEmbedCard key={url} url={url} />
                            ))}

                          {parsed.attachments.length > 0 && (
                            <div className="flex flex-col items-start gap-1.5">
                              {parsed.attachments.map((att) => (
                                <AttachmentCard
                                  key={att.id}
                                  att={att}
                                  onOpenLightbox={setLightboxAtt}
                                />
                              ))}
                            </div>
                          )}

                          {parsed.isEdited && (
                            <span className="mt-0.5 inline-block font-mono text-[10px] font-bold text-[#4B5270] dark:text-[#8E98C2]">
                              (edited)
                            </span>
                          )}
                        </>
                      )}

                      {onJoinInvite &&
                        parsed.body &&
                        extractInviteCodesFromText(parsed.body).map((code) => (
                          <ServerInviteCard
                            key={code}
                            inviteCode={code}
                            servers={servers}
                            allMembers={allMembers}
                            selfUid={selfUid}
                            joining={joiningInviteCode === code}
                            error={inviteJoinStatus[code]}
                            onJoin={async (targetCode) => {
                              setJoiningInviteCode(targetCode);
                              const msgErr = await onJoinInvite(targetCode);
                              setJoiningInviteCode(null);
                              if (msgErr) {
                                setInviteJoinStatus((prev) => ({
                                  ...prev,
                                  [targetCode]: msgErr,
                                }));
                              } else {
                                setInviteJoinStatus((prev) => {
                                  if (!prev[targetCode]) return prev;
                                  const next = { ...prev };
                                  delete next[targetCode];
                                  return next;
                                });
                              }
                            }}
                          />
                        ))}

                      {msg.reactions &&
                        msg.reactions.length > 0 &&
                        onToggleReaction && (
                          <div className="mt-2 flex flex-wrap items-center gap-2">
                            {msg.reactions.map((rx) => {
                              const reacted = rx.userIds.includes(selfUid);
                              const rxKey = `${msg.id}::${rx.emoji}`;
                              const isTooltipOpen = hoveredReactionKey === rxKey;
                              const reactors = rx.userIds.map((uid) => {
                                const info = memberLookupByUid.get(uid);
                                return {
                                  uid,
                                  displayName: info?.displayName ?? 'Member',
                                  username: info?.username ?? 'member',
                                  avatar: info?.avatar ?? '',
                                };
                              });

                              return (
                                <div
                                  key={rx.emoji}
                                  className="relative inline-flex"
                                  onMouseEnter={() => setHoveredReactionKey(rxKey)}
                                  onMouseLeave={() =>
                                    setHoveredReactionKey((cur) =>
                                      cur === rxKey ? null : cur
                                    )
                                  }
                                >
                                  <button
                                    type="button"
                                    onClick={() =>
                                      onToggleReaction(msg.id, rx.emoji)
                                    }
                                    onFocus={() => setHoveredReactionKey(rxKey)}
                                    onBlur={() =>
                                      setHoveredReactionKey((cur) =>
                                        cur === rxKey ? null : cur
                                      )
                                    }
                                    className={`inline-flex items-center gap-1.5 rounded-lg border-[1.5px] px-2.5 py-1 text-sm font-bold transition-transform hover:-translate-y-0.5 ${
                                      reacted
                                        ? 'border-[#11131C] bg-[#4B55F6] text-white dark:border-[#8B95FF]'
                                        : 'border-[#11131C] bg-white text-[#11131C] dark:border-[#353D5E] dark:bg-[#1A1F30] dark:text-[#F1F4FF]'
                                    }`}
                                  >
                                    <span className="inline-flex items-center">
                                      <TwemojiIcon
                                        emoji={rx.emoji}
                                        className="h-5 w-5"
                                      />
                                    </span>
                                    <span className="font-mono text-[13px] leading-none tabular-nums">
                                      {rx.userIds.length}
                                    </span>
                                  </button>

                                  {isTooltipOpen && reactors.length > 0 && (
                                    <div
                                      role="tooltip"
                                      className="pointer-events-none absolute bottom-[calc(100%+6px)] left-0 z-30 w-56 rounded-xl border-2 border-[#11131C] bg-white p-2 shadow-[3px_3px_0px_#11131C] dark:border-[#353D5E] dark:bg-[#151928] dark:shadow-[3px_3px_0px_#06070C]"
                                    >
                                      <div className="mb-1.5 flex items-center justify-between border-b border-[#11131C]/10 pb-1 dark:border-white/10">
                                        <span className="flex items-center gap-1.5 text-xs font-extrabold text-[#11131C] dark:text-[#F1F4FF]">
                                          <TwemojiIcon
                                            emoji={rx.emoji}
                                            className="h-4 w-4"
                                          />
                                          <span>
                                            {rx.userIds.length}{' '}
                                            {rx.userIds.length === 1
                                              ? 'Reaction'
                                              : 'Reactions'}
                                          </span>
                                        </span>
                                      </div>
                                      <ul className="max-h-44 space-y-1 overflow-y-auto">
                                        {reactors.map((r) => (
                                          <li
                                            key={r.uid}
                                            className="flex items-center gap-2 rounded-lg px-1 py-0.5"
                                          >
                                            {r.avatar ? (
                                              <img
                                                src={r.avatar}
                                                alt={r.displayName}
                                                className="h-5 w-5 shrink-0 rounded-full border border-[#11131C] bg-white object-cover dark:border-[#353D5E]"
                                              />
                                            ) : (
                                              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-[#11131C] bg-[#4B55F6] text-[10px] font-extrabold text-white">
                                                {r.displayName.slice(0, 1).toUpperCase()}
                                              </span>
                                            )}
                                            <div className="min-w-0 flex-1">
                                              <p className="truncate text-[11px] font-extrabold text-[#11131C] dark:text-[#F1F4FF]">
                                                {r.displayName}
                                                {r.uid === selfUid ? ' (You)' : ''}
                                              </p>
                                              <p className="truncate font-mono text-[10px] font-semibold text-[#4B5270] dark:text-[#8E98C2]">
                                                @{r.username}
                                              </p>
                                            </div>
                                          </li>
                                        ))}
                                      </ul>
                                    </div>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        )}
                    </div>

                    {/* Hover Actions Bar */}
                    <div
                      className={`pointer-events-none absolute right-1 z-10 flex items-center gap-0.5 rounded-lg border-2 border-[#11131C] bg-white p-0.5 opacity-0 shadow-[2px_2px_0px_#11131C] transition-opacity duration-75 group-hover:pointer-events-auto group-hover:opacity-100 group-focus-within:pointer-events-auto group-focus-within:opacity-100 dark:border-[#353D5E] dark:bg-[#1A1F30] dark:shadow-[2px_2px_0px_#06070C] ${
                        idx === 0 ? 'top-1.5 sm:top-1.5 sm:right-3' : 'top-1 sm:-top-2.5 sm:right-2.5'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setReplyingTo(msg);
                          inputRef.current?.focus();
                        }}
                        aria-label={`Reply to ${msg.authorName}`}
                        title="Reply"
                        className="flex h-7 w-7 items-center justify-center rounded-md text-[#11131C] hover:bg-[#DCE0FF] dark:text-[#F1F4FF] dark:hover:bg-[#2C3352]"
                      >
                        <CornerUpLeft className="h-3.5 w-3.5" />
                      </button>

                      <button
                        type="button"
                        onClick={() => togglePinMessage(msg.id)}
                        aria-label={isPinned ? 'Unpin message' : 'Pin message'}
                        title={isPinned ? 'Unpin message' : 'Pin message'}
                        className={`flex h-7 w-7 items-center justify-center rounded-md hover:bg-[#DCE0FF] dark:hover:bg-[#2C3352] ${
                          isPinned
                            ? 'text-[#4B55F6] dark:text-[#8B95FF]'
                            : 'text-[#11131C] dark:text-[#F1F4FF]'
                        }`}
                      >
                        <Pin className="h-3.5 w-3.5" />
                      </button>

                      <button
                        type="button"
                        onClick={() => setForwardTarget(msg)}
                        aria-label="Forward message"
                        title="Forward Message"
                        className="flex h-7 w-7 items-center justify-center rounded-md text-[#11131C] hover:bg-[#DCE0FF] dark:text-[#F1F4FF] dark:hover:bg-[#2C3352]"
                      >
                        <Forward className="h-3.5 w-3.5" />
                      </button>

                      {onToggleReaction && (
                        <button
                          type="button"
                          data-quick-reaction-trigger="true"
                          onClick={() => {
                            setFullReactForId(null);
                            setPickerForId((cur) =>
                              cur === msg.id ? null : msg.id
                            );
                          }}
                          aria-label="Add reaction"
                          title="Add Reaction"
                          className="flex h-7 w-7 items-center justify-center rounded-md text-[#11131C] hover:bg-[#DCE0FF] dark:text-[#F1F4FF] dark:hover:bg-[#2C3352]"
                        >
                          <SmilePlus className="h-3.5 w-3.5" />
                        </button>
                      )}

                      {onEditMessage &&
                        msg.authorUid === selfUid &&
                        !(parsed.giftReceipt && !parsed.body) &&
                        !(parsed.musicShare && !parsed.body) &&
                        !(parsed.reelShare && !parsed.body) &&
                        !(parsed.movieShare && !parsed.body) &&
                        !(parsed.voiceNote && !parsed.body) &&
                        !(parsed.poll && !parsed.body) &&
                        !(parsed.welcomeCard && !parsed.body) && (
                        <button
                          type="button"
                          onClick={() => {
                            setEditingMsgId(msg.id);
                            setEditDraft(parsed.body);
                            window.setTimeout(() => {
                              editTextareaRef.current?.focus();
                            }, 20);
                          }}
                          aria-label="Edit message"
                          title="Edit"
                          className="flex h-7 w-7 items-center justify-center rounded-md text-[#11131C] hover:bg-[#DCE0FF] dark:text-[#F1F4FF] dark:hover:bg-[#2C3352]"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                      )}

                      {onDeleteMessage &&
                        (msg.authorUid === selfUid ||
                          (mode === 'channel' && canModerate)) && (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteMsg(msg)}
                          aria-label="Delete message"
                          title="Delete"
                          className="flex h-7 w-7 items-center justify-center rounded-md text-[#E11D48] hover:bg-[#FFE4E8] dark:text-[#FB7185] dark:hover:bg-[#3A1924]"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>

                    {pickerForId === msg.id && onToggleReaction && (
                      <div
                        data-quick-reaction-bar="true"
                        className="absolute right-3 top-6 z-20 flex items-center gap-0.5 rounded-lg border-2 border-[#11131C] bg-white p-1 shadow-[2px_2px_0px_#11131C] dark:border-[#353D5E] dark:bg-[#1A1F30] dark:shadow-[2px_2px_0px_#06070C]"
                      >
                        {QUICK_EMOJIS.map((emoji) => (
                          <button
                            key={emoji}
                            type="button"
                            onClick={() => {
                              onToggleReaction(msg.id, emoji);
                              setPickerForId(null);
                            }}
                            className="flex h-7 w-7 items-center justify-center rounded hover:bg-[#DCE0FF] dark:hover:bg-[#2C3352]"
                          >
                            <TwemojiIcon emoji={emoji} className="h-[18px] w-[18px]" />
                          </button>
                        ))}
                        <button
                          type="button"
                          onClick={() => {
                            setPickerForId(null);
                            setFullReactForId(msg.id);
                          }}
                          aria-label="More emojis"
                          title="Full Discord Emoji Pack"
                          className="flex h-6 w-6 items-center justify-center rounded bg-[#ECEEFF] text-[#11131C] hover:bg-[#4B55F6] hover:text-white dark:bg-[#242A42] dark:text-[#F1F4FF]"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    )}

                    {fullReactForId === msg.id && onToggleReaction && (
                      <div className="fixed bottom-20 right-4 z-50">
                        <EmojiGifPicker
                          reactionMode
                          onSelectEmoji={(emoji) => {
                            onToggleReaction(msg.id, emoji);
                            setFullReactForId(null);
                          }}
                          onClose={() => setFullReactForId(null)}
                        />
                      </div>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
        <div ref={endRef} />
        </div>
      </div>

      {/* Red Pin Confirmation Notice at the bottom of the chat */}
      {pinNoticeMsgId && (
        <div
          role="status"
          aria-live="polite"
          className="flex shrink-0 items-center justify-between gap-2 border-t-2 border-[#EF4444]/60 bg-[#FEF2F2] px-3.5 py-2 text-xs font-extrabold text-[#DC2626] dark:bg-[#2A151D] dark:text-[#FF5C77]"
        >
          <div className="flex min-w-0 items-center gap-2">
            <Pin className="h-3.5 w-3.5 shrink-0 rotate-45 fill-current" />
            <span className="truncate">You pinned a message to this chat.</span>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => setShowPinnedOnly(true)}
              className="underline decoration-2 underline-offset-2 transition-opacity hover:opacity-80"
            >
              View pinned
            </button>
            <button
              type="button"
              onClick={() => setPinNoticeMsgId(null)}
              aria-label="Dismiss pin notice"
              className="flex h-5 w-5 items-center justify-center rounded-md hover:bg-[#EF4444]/15"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Message Composer */}
      <form
        onSubmit={handleSubmit}
        className="relative shrink-0 border-t-2 border-[#11131C]/15 bg-[#D8DCFF] px-3 pt-2.5 pb-[max(0.5rem,env(safe-area-inset-bottom))] dark:border-[#323958] dark:bg-[#1A1F30]"
      >
        {/* Floating / Slash Bot & Command Popup */}
        {isSlashTriggerOpen && slashOptions.length > 0 && (
          <div
            role="listbox"
            aria-label="Music bots and slash commands"
            className="absolute bottom-[calc(100%+8px)] left-3 right-3 z-40 max-h-80 overflow-y-auto rounded-2xl border-2 border-[#11131C] bg-white p-2 shadow-[4px_4px_0px_#11131C] dark:border-[#353D5E] dark:bg-[#1A1F30] dark:shadow-[4px_4px_0px_#06070C] sm:max-w-md"
          >
            <div className="mb-1.5 flex items-center justify-between gap-2 border-b border-[#11131C]/10 px-2 pb-1.5 dark:border-white/10">
              <div className="flex items-center gap-1.5">
                <Bot className="h-3.5 w-3.5 text-[#4B55F6] dark:text-[#8B95FF]" />
                <span className="font-mono text-[10px] font-extrabold tracking-wider text-[#3B4260] uppercase dark:text-[#8E98C2]">
                  {selectedSlashBot
                    ? 'Bot Selected · Run /join'
                    : 'Bots & Voice Commands'}
                </span>
              </div>
              {selectedSlashBot && (
                <div className="flex items-center gap-1">
                  <span className="rounded-md border border-[#11131C] bg-[#48E58B] px-1.5 py-0.5 font-mono text-[9px] font-extrabold uppercase text-[#11131C]">
                    {selectedSlashBot}
                  </span>
                  <button
                    type="button"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      setSelectedSlashBot(null);
                    }}
                    className="rounded px-1 font-mono text-[10px] font-bold text-[#4B5270] hover:bg-[#ECEEFF] dark:text-[#8E98C2] dark:hover:bg-[#242A42]"
                  >
                    Clear
                  </button>
                </div>
              )}
            </div>

            <div className="space-y-1">
              {slashOptions.map((opt, idx) => {
                const isSelected = idx === slashActiveIdx;
                if (opt.type === 'bot') {
                  const isChosen = selectedSlashBot === opt.bot.kind;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      onMouseDown={(e) => {
                        e.preventDefault();
                        handleSelectSlashOption(opt);
                      }}
                      onMouseEnter={() => setSlashActiveIdx(idx)}
                      className={`flex w-full items-center justify-between gap-2.5 rounded-xl px-2.5 py-2 text-left transition-colors ${
                        isSelected
                          ? 'bg-[#ECEEFF] ring-2 ring-[#4B55F6] dark:bg-[#242A42] dark:ring-[#8B95FF]'
                          : isChosen
                          ? 'bg-[#D1FAE5]/60 dark:bg-[#103227]/60'
                          : 'hover:bg-[#ECEEFF] dark:hover:bg-[#242A42]'
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <img
                          src={VOSKCHAT_SERVER_LOGO}
                          alt={opt.bot.name}
                          className="h-8 w-8 shrink-0 rounded-full border-[1.5px] border-[#11131C] bg-white object-cover dark:border-[#07090E]"
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="truncate text-xs font-extrabold text-[#11131C] dark:text-[#F1F4FF]">
                              {opt.bot.name}
                            </span>
                            <span className="rounded border border-[#11131C] bg-[#4B55F6] px-1 py-0.2 font-mono text-[8px] font-extrabold text-white dark:border-[#07090E]">
                              BOT
                            </span>
                          </div>
                          <p className="truncate text-[11px] font-medium text-[#4B5270] dark:text-[#8E98C2]">
                            {opt.bot.subtitle}
                          </p>
                        </div>
                      </div>
                      <span
                        className={`shrink-0 rounded-md border border-[#11131C] px-1.5 py-0.5 font-mono text-[9px] font-extrabold dark:border-[#07090E] ${opt.bot.accentClass}`}
                      >
                        {isChosen ? 'SELECTED' : opt.bot.tagLabel}
                      </span>
                    </button>
                  );
                }

                return (
                  <button
                    key={opt.id}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onMouseDown={(e) => {
                      e.preventDefault();
                      handleSelectSlashOption(opt);
                    }}
                    onMouseEnter={() => setSlashActiveIdx(idx)}
                    className={`flex w-full items-center justify-between gap-2.5 rounded-xl px-2.5 py-2 text-left transition-colors ${
                      isSelected
                        ? opt.action === 'join'
                          ? 'bg-[#48E58B]/30 ring-2 ring-[#11131C] dark:bg-[#48E58B]/20 dark:ring-[#48E58B]'
                          : 'bg-[#FFE4E8] ring-2 ring-[#F43F5E] dark:bg-[#3A1924]'
                        : 'hover:bg-[#ECEEFF] dark:hover:bg-[#242A42]'
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span
                        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border-[1.5px] border-[#11131C] dark:border-[#07090E] ${
                          opt.action === 'join'
                            ? 'bg-[#48E58B] text-[#11131C]'
                            : 'bg-[#F43F5E] text-white'
                        }`}
                      >
                        {opt.action === 'join' ? (
                          <Music className="h-4 w-4" />
                        ) : (
                          <LogOut className="h-4 w-4" />
                        )}
                      </span>
                      <div className="min-w-0">
                        <p className="font-mono text-xs font-extrabold text-[#11131C] dark:text-[#F1F4FF]">
                          {opt.label}
                        </p>
                        <p className="truncate text-[11px] font-medium text-[#4B5270] dark:text-[#8E98C2]">
                          {opt.description}
                        </p>
                      </div>
                    </div>
                    <span className="shrink-0 rounded-md border border-[#11131C]/20 bg-white px-1.5 py-0.5 font-mono text-[9px] font-extrabold uppercase text-[#11131C] dark:border-[#353D5E] dark:bg-[#171B2A] dark:text-[#CBD3F2]">
                      {opt.action === 'leave' ? 'LEAVE' : 'SELECT'}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Floating @ Mention Autocomplete Popup */}
        {activeMentionTrigger && mentionOptions.length > 0 && (
          <div
            role="listbox"
            aria-label="Mention someone"
            className="absolute bottom-[calc(100%+8px)] left-3 right-3 z-40 max-h-64 overflow-y-auto rounded-2xl border-2 border-[#11131C] bg-white p-1.5 shadow-[4px_4px_0px_#11131C] dark:border-[#353D5E] dark:bg-[#1A1F30] dark:shadow-[4px_4px_0px_#06070C] sm:max-w-sm"
          >
            <p className="px-2 py-1 font-mono text-[10px] font-extrabold tracking-wider text-[#4B5270] uppercase dark:text-[#8E98C2]">
              Tag someone in #{title}
            </p>
            <div className="space-y-0.5">
              {mentionOptions.map((opt, idx) => {
                const isSelected = idx === mentionActiveIdx;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onMouseDown={(e) => {
                      e.preventDefault();
                      insertMentionOption(opt);
                    }}
                    onMouseEnter={() => setMentionActiveIdx(idx)}
                    className={`flex w-full items-center justify-between gap-2.5 rounded-xl px-2.5 py-2 text-left transition-colors ${
                      isSelected
                        ? 'bg-[#FEF08A] text-[#11131C] dark:bg-[#FDE047] dark:text-[#11131C]'
                        : 'text-[#11131C] hover:bg-[#ECEEFF] dark:text-[#F1F4FF] dark:hover:bg-[#242A42]'
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      {opt.isEveryone ? (
                        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-[1.5px] border-[#11131C] bg-[#FDE047] text-[#11131C]">
                          <AtSign className="h-3.5 w-3.5 stroke-[2.5]" />
                        </span>
                      ) : opt.avatar ? (
                        <img
                          src={opt.avatar}
                          alt={opt.label}
                          className="h-7 w-7 shrink-0 rounded-full border-[1.5px] border-[#11131C] bg-white object-cover dark:border-[#07090E]"
                        />
                      ) : null}
                      <div className="min-w-0">
                        <p className="truncate text-xs font-extrabold">
                          {opt.label}
                        </p>
                        <p
                          className={`truncate font-mono text-[10px] font-semibold ${
                            isSelected
                              ? 'text-[#11131C]/80'
                              : 'text-[#4B5270] dark:text-[#8E98C2]'
                          }`}
                        >
                          {opt.sublabel}
                        </p>
                      </div>
                    </div>
                    <span className="shrink-0 rounded border border-[#11131C]/30 bg-[#FDE047] px-1.5 py-0.5 font-mono text-[10px] font-extrabold text-[#11131C]">
                      @{opt.handle}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Discord-style Floating Emoji & GIF Drawer */}
        {composerPickerTab && !disableInputReason && (
          <div className="absolute bottom-[calc(100%+8px)] right-3 z-40">
            <EmojiGifPicker
              initialTab={composerPickerTab}
              onSelectEmoji={insertEmojiAtCursor}
              onSelectSticker={sendStickerAttachment}
              onSendGifUrl={sendGifUrlAttachment}
              onUploadGifFile={(file) => void stageFiles([file])}
              onClose={() => setComposerPickerTab(null)}
            />
          </div>
        )}

        <input
          ref={fileInputRef}
          type="file"
          multiple
          disabled={Boolean(disableInputReason)}
          className="hidden"
          onChange={(e) => {
            if (!disableInputReason && e.target.files?.length) {
              void stageFiles(e.target.files);
            }
            e.target.value = '';
          }}
        />

        {disableInputReason && (
          <div className="mb-1.5 flex items-center justify-between gap-2 rounded-xl border-2 border-[#11131C] bg-[#FFE4E8] px-3 py-1.5 text-xs font-extrabold text-[#9F1239] dark:border-[#6B2137] dark:bg-[#3A1924] dark:text-[#FDA4AF]">
            <span>{disableInputReason}</span>
          </div>
        )}

        {slashNotice && !disableInputReason && (
          <div
            role="status"
            className={`mb-1.5 flex items-center justify-between gap-2 rounded-xl border-2 border-[#11131C] px-3 py-1.5 text-xs font-extrabold dark:border-[#353D5E] ${
              slashNotice.kind === 'ok'
                ? 'bg-[#D1FAE5] text-[#065F46] dark:bg-[#103227] dark:text-[#6EE7B7]'
                : 'bg-[#FFE4E8] text-[#9F1239] dark:bg-[#3A1924] dark:text-[#FDA4AF]'
            }`}
          >
            <span className="flex items-center gap-1.5">
              <Bot className="h-3.5 w-3.5 shrink-0" />
              <span>{slashNotice.text}</span>
            </span>
            <button
              type="button"
              onClick={() => setSlashNotice(null)}
              aria-label="Dismiss bot notice"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {slowmodeNotice && !disableInputReason && (
          <div className="mb-1.5 flex items-center justify-between gap-2 rounded-xl border-2 border-[#11131C] bg-[#FEF3C7] px-3 py-1.5 text-xs font-bold text-[#92400E] dark:border-[#92400E]/60 dark:bg-[#451A03] dark:text-[#FDE68A]">
            <span>{slowmodeNotice}</span>
            {onDismissSlowmodeNotice && (
              <button
                type="button"
                onClick={onDismissSlowmodeNotice}
                aria-label="Dismiss notice"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        )}

        {uploadError && (
          <div className="mb-1.5 flex items-center justify-between gap-2 rounded-xl border-2 border-[#11131C] bg-[#FFE4E8] px-3 py-1.5 text-xs font-bold text-[#9F1239] dark:border-[#6B2137] dark:bg-[#3A1924] dark:text-[#FDA4AF]">
            <span>{uploadError}</span>
            <button
              type="button"
              onClick={() => setUploadError(null)}
              aria-label="Dismiss error"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {automodNotice && (
          <div className="mb-1.5 flex items-center justify-between gap-2 rounded-xl border-2 border-[#11131C] bg-[#FEF08A] px-3 py-1.5 text-xs font-bold text-[#11131C] dark:border-[#FACC15] dark:bg-[#3B2F0E] dark:text-[#FEF9C3]">
            <span className="flex items-center gap-1.5">
              <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
              <span>{automodNotice.text}</span>
            </span>
            <button
              type="button"
              onClick={() => setAutomodNotice(null)}
              aria-label="Dismiss AutoMod notice"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {forwardToast && (
          <div className="mb-1.5 flex items-center justify-between gap-2 rounded-xl border-2 border-[#11131C] bg-[#48E58B] px-3 py-1.5 text-xs font-extrabold text-[#11131C]">
            <span>{forwardToast}</span>
            <button
              type="button"
              onClick={() => setForwardToast(null)}
              aria-label="Dismiss notice"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {replyingTo && (
          <div className="mb-1.5 flex items-center justify-between gap-2 rounded-t-xl border-2 border-b-0 border-[#11131C] bg-[#ECEEFF] px-3 py-1.5 text-xs dark:border-[#353D5E] dark:bg-[#242A42]">
            <div className="flex min-w-0 items-center gap-1.5">
              <CornerUpLeft className="h-3.5 w-3.5 shrink-0 text-[#4B55F6] dark:text-[#8B95FF]" />
              <span className="font-bold text-[#3B4260] dark:text-[#B8C1E6]">Replying to</span>
              <span className="font-extrabold text-[#11131C] dark:text-[#F1F4FF]">
                @{replyingTo.authorName}
              </span>
              <span dir="auto" className="truncate text-[#4B5270] dark:text-[#8E98C2]">
                {(() => {
                  const p = parseRichMessage(replyingTo.content);
                  if (p.body) return stripCustomEmojiTokensForDisplay(p.body);
                  if (p.giftReceipt) return `Vcoin Gift (+${p.giftReceipt.amount})`;
                  if (p.musicShare) return `♪ ${p.musicShare.title} — ${p.musicShare.artist}`;
                  if (p.reelShare) return `✦ Pulse Drop (@${p.reelShare.creatorHandle})`;
                  if (p.movieShare) return `🎬 ${p.movieShare.title}`;
                  return p.attachments[0]?.name || 'Attachment';
                })()}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setReplyingTo(null)}
              aria-label="Cancel reply"
              className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-[#11131C] bg-white text-[#11131C] hover:bg-[#FFE4E8] dark:border-[#353D5E] dark:bg-[#151928] dark:text-[#F1F4FF] dark:hover:bg-[#3A1924]"
            >
              <X className="h-3 w-3" />
            </button>
          </div>
        )}

        {/* Staged Attachments Preview Strip */}
        {(pendingAttachments.length > 0 || isUploading) && (
          <div className="mb-2 flex flex-wrap items-center gap-2 rounded-xl border-2 border-[#11131C] bg-[#ECEEFF] p-2 dark:border-[#353D5E] dark:bg-[#242A42]">
            {pendingAttachments.map((att) => (
              <div
                key={att.id}
                className="relative flex w-36 flex-col overflow-hidden rounded-xl border-2 border-[#11131C] bg-white p-1.5 shadow-[2px_2px_0px_#11131C] dark:border-[#353D5E] dark:bg-[#171B2A] dark:shadow-[2px_2px_0px_#06070C]"
              >
                <button
                  type="button"
                  onClick={() =>
                    setPendingAttachments((prev) =>
                      prev.filter((item) => item.id !== att.id)
                    )
                  }
                  aria-label={`Remove ${att.name}`}
                  className="absolute right-1 top-1 z-10 flex h-5 w-5 items-center justify-center rounded-full border border-[#11131C] bg-[#F43F5E] text-white dark:border-[#07090E]"
                >
                  <X className="h-3 w-3" />
                </button>
                {(att.kind === 'image' || att.kind === 'gif' || att.kind === 'video') && (
                  <button
                    type="button"
                    onClick={() =>
                      setPendingAttachments((prev) =>
                        prev.map((item) =>
                          item.id === att.id
                            ? { ...item, spoiler: !item.spoiler }
                            : item
                        )
                      )
                    }
                    title={att.spoiler ? 'Remove Spoiler Blur' : 'Mark as Spoiler'}
                    aria-label={att.spoiler ? 'Remove spoiler' : 'Mark as spoiler'}
                    className={`absolute left-1 top-1 z-10 flex h-5 items-center gap-0.5 rounded-full border border-[#11131C] px-1.5 font-mono text-[8px] font-extrabold ${
                      att.spoiler
                        ? 'bg-[#11131C] text-[#FDE047]'
                        : 'bg-white/90 text-[#11131C]'
                    }`}
                  >
                    {att.spoiler ? <EyeOff className="h-2.5 w-2.5" /> : <Eye className="h-2.5 w-2.5" />}
                  </button>
                )}
                {att.kind === 'image' || att.kind === 'gif' ? (
                  <img
                    src={att.url}
                    alt={att.name}
                    className={`h-20 w-full rounded-lg bg-[#11131C] object-cover ${
                      att.spoiler ? 'blur-md brightness-75' : ''
                    }`}
                  />
                ) : (
                  <div className="flex h-20 w-full flex-col items-center justify-center rounded-lg bg-[#DCE0FF] text-[#11131C] dark:bg-[#111522] dark:text-[#F1F4FF]">
                    {att.kind === 'video' ? (
                      <Film className="h-6 w-6 text-[#4B55F6] dark:text-[#8B95FF]" />
                    ) : att.kind === 'audio' ? (
                      <FileAudio className="h-6 w-6 text-[#4B55F6] dark:text-[#8B95FF]" />
                    ) : (
                      <FileText className="h-6 w-6 text-[#4B55F6] dark:text-[#8B95FF]" />
                    )}
                    <span className="mt-1 font-mono text-[9px] font-extrabold uppercase">
                      {getFileExtension(att.name) || att.kind}
                    </span>
                  </div>
                )}
                <p className="mt-1 truncate text-[11px] font-bold text-[#11131C] dark:text-[#F1F4FF]">
                  {att.name}
                </p>
                <p className="font-mono text-[9px] font-semibold text-[#4B5270] tabular-nums dark:text-[#8E98C2]">
                  {formatFileSize(att.size)}
                </p>
              </div>
            ))}
            {isUploading && (
              <div className="flex items-center gap-2 px-3 py-2 text-xs font-bold text-[#4B55F6] dark:text-[#8B95FF]">
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Preparing file...</span>
              </div>
            )}
          </div>
        )}

        {activeSlashPill ? (
          <div className="overflow-hidden rounded-xl border-2 border-[#11131C] bg-white shadow-[2px_2px_0px_#11131C] dark:border-[#353D5E] dark:bg-[#1B1E29] dark:shadow-[2px_2px_0px_#06070C]">
            {/* Top Parameter Hint Row (matches Discord /play & /join inline pill bar) */}
            <div className="flex items-center justify-between gap-2 border-b border-[#11131C]/15 bg-[#ECEEFF] px-3.5 py-2 dark:border-white/10 dark:bg-[#232734]">
              <div className="flex min-w-0 flex-wrap items-center gap-2 text-xs">
                <span className="font-mono font-extrabold text-[#11131C] dark:text-white">
                  {activeSlashPill.paramName}
                </span>
                <span className="truncate font-medium text-[#4B5270] dark:text-[#9CA3AF]">
                  {activeSlashPill.paramDesc}
                </span>
                <div className="ml-1 flex items-center gap-1">
                  {(['play', 'join'] as const).map((cmd) => {
                    const active = activeSlashPill.command === cmd;
                    return (
                      <button
                        key={cmd}
                        type="button"
                        onClick={() =>
                          setActiveSlashPill((cur) =>
                            cur
                              ? {
                                  ...cur,
                                  command: cmd,
                                  paramName: cmd === 'play' ? 'query' : 'bot',
                                  paramDesc:
                                    cmd === 'play'
                                      ? 'Song name or URL'
                                      : 'Bot vibe (lofi, hiphop, rock, pop, metal)',
                                }
                              : null
                          )
                        }
                        className={`rounded-md px-1.5 py-0.5 font-mono text-[10px] font-extrabold transition-colors ${
                          active
                            ? 'bg-[#3B82F6] text-white'
                            : 'bg-white/75 text-[#4B5270] hover:bg-white dark:bg-[#151822] dark:text-[#9CA3AF] dark:hover:text-white'
                        }`}
                      >
                        /{cmd}
                      </button>
                    );
                  })}
                </div>
              </div>

              <button
                type="button"
                onClick={exitSlashPillMode}
                aria-label="Cancel slash command"
                title="Cancel command (Esc)"
                className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#4B5270]/20 text-[#11131C] hover:bg-[#F43F5E] hover:text-white dark:bg-[#9CA3AF]/30 dark:text-[#181B24] dark:hover:bg-[#F43F5E] dark:hover:text-white"
              >
                <X className="h-3 w-3 stroke-[2.75]" />
              </button>
            </div>

            {/* Bottom Active Command Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
              <div className="flex min-w-0 flex-1 items-center gap-2.5">
                <img
                  src={VOSKCHAT_SERVER_LOGO}
                  alt={
                    SLASH_MUSIC_BOTS.find(
                      (b) => b.kind === activeSlashPill.botKind
                    )?.name ?? 'Music Bot'
                  }
                  className="h-7 w-7 shrink-0 rounded-full border border-[#11131C] bg-white object-cover dark:border-[#353D5E]"
                />
                <span className="shrink-0 font-display text-sm font-extrabold text-[#11131C] dark:text-white">
                  /{activeSlashPill.command}
                </span>

                {/* Blue-bordered Discord Inline Parameter Pill */}
                <label className="flex min-w-[160px] flex-1 items-center overflow-hidden rounded-lg border-2 border-[#3B82F6] bg-[#EFF6FF] dark:bg-[#1B263B]">
                  <span className="shrink-0 border-r border-[#3B82F6]/30 bg-[#DBEAFE] px-2.5 py-1 font-mono text-xs font-extrabold text-[#1E3A8A] dark:bg-[#23324D] dark:text-[#E2E8F0]">
                    {activeSlashPill.paramName}
                  </span>
                  <input
                    ref={slashPillInputRef}
                    type="text"
                    dir="auto"
                    value={activeSlashPill.value}
                    onChange={(e) => {
                      const val = e.target.value;
                      setActiveSlashPill((cur) =>
                        cur ? { ...cur, value: val } : null
                      );
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Escape') {
                        e.preventDefault();
                        exitSlashPillMode();
                        return;
                      }
                      if (
                        e.key === 'Backspace' &&
                        activeSlashPill.value.length === 0
                      ) {
                        e.preventDefault();
                        exitSlashPillMode();
                        return;
                      }
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        runSlashAction(
                          activeSlashPill.command,
                          activeSlashPill.botKind,
                          activeSlashPill.value
                        );
                      }
                    }}
                    placeholder={
                      activeSlashPill.command === 'play'
                        ? 'lofi beats, rock, hiphop...'
                        : activeSlashPill.botKind
                    }
                    className="min-w-0 flex-1 bg-transparent px-2.5 py-1 text-sm font-semibold text-[#11131C] placeholder:text-[#64748B] focus:outline-none dark:text-white dark:placeholder:text-[#7C86A2]"
                  />
                </label>
              </div>

              {/* Quick Bot Vibe Selector + Run Button */}
              <div className="flex shrink-0 items-center gap-1.5">
                <div className="hidden items-center gap-1 sm:flex">
                  {SLASH_MUSIC_BOTS.map((bot) => {
                    const isPicked = activeSlashPill.botKind === bot.kind;
                    return (
                      <button
                        key={bot.kind}
                        type="button"
                        onClick={() =>
                          setActiveSlashPill((cur) =>
                            cur
                              ? {
                                  ...cur,
                                  botKind: bot.kind,
                                  value:
                                    cur.command === 'join' ? bot.handle : cur.value,
                                }
                              : null
                          )
                        }
                        className={`rounded-md border px-1.5 py-0.5 font-mono text-[9px] font-extrabold transition-all ${
                          isPicked
                            ? `border-[#11131C] shadow-[1px_1px_0px_#11131C] dark:border-white ${bot.accentClass}`
                            : 'border-[#11131C]/15 bg-[#ECEEFF] text-[#4B5270] hover:bg-[#DCE0FF] dark:border-[#353D5E] dark:bg-[#232734] dark:text-[#8E98C2]'
                        }`}
                      >
                        {bot.tagLabel}
                      </button>
                    );
                  })}
                </div>
                <button
                  type="submit"
                  aria-label={`Execute /${activeSlashPill.command}`}
                  className="flex h-8 items-center gap-1 rounded-lg border-[1.5px] border-[#11131C] bg-[#48E58B] px-2.5 text-xs font-extrabold text-[#11131C] hover:brightness-95 dark:border-[#07090E]"
                >
                  <SendHorizontal className="h-3.5 w-3.5" />
                  <span>Run</span>
                </button>
              </div>
            </div>
          </div>
        ) : isRecordingVoice ? (
          <VoiceNoteRecorder
            onSend={(voiceNote) => {
              const payload = encodeRichMessage({
                replyTo: replyingTo
                  ? {
                      id: replyingTo.id,
                      authorName: replyingTo.authorName,
                      content: replyingTo.content,
                    }
                  : null,
                voiceNote,
                body: '',
              });
              if (payload) {
                shouldAutoScrollRef.current = true;
                onSendMessage(payload);
              }
              setReplyingTo(null);
              setIsRecordingVoice(false);
            }}
            onCancel={() => setIsRecordingVoice(false)}
          />
        ) : (
        <div className="flex items-center gap-1.5 rounded-xl border-2 border-[#11131C] bg-white p-1.5 shadow-[2px_2px_0px_#11131C] dark:border-[#353D5E] dark:bg-[#151928] dark:shadow-[2px_2px_0px_#06070C]">
          {/* + Attach File (Any Format: Photo, Video, GIF, TXT, PDF, ZIP, etc.) */}
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={isUploading || Boolean(disableInputReason)}
            aria-label="Attach files"
            title="Upload photo, video, GIF, .txt, or any file"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border-[1.5px] border-[#11131C] bg-[#ECEEFF] text-[#11131C] hover:bg-[#4B55F6] hover:text-white disabled:opacity-50 dark:border-[#353D5E] dark:bg-[#242A42] dark:text-[#F1F4FF] dark:hover:bg-[#4B55F6]"
          >
            <Plus className="h-4 w-4" />
          </button>

          {/* Inline Rich Composer: displays Super Emojis right inside the input line alongside text */}
          <div
            onClick={(e) => {
              if (e.target === e.currentTarget) {
                focusComposerAtEnd(false);
              }
            }}
            className="relative flex min-h-[36px] min-w-0 flex-1 cursor-text items-center"
          >
            {draft.length === 0 && (
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-2 truncate text-sm font-medium text-[#64748B] select-none dark:text-[#8E98C2]"
              >
                {disableInputReason
                  ? disableInputReason
                  : mode === 'channel'
                  ? `Message #${title} (/ for bots, @ to tag)`
                  : `Message @${dmDisplayLabel}`}
              </span>
            )}
            <div
              ref={inputRef}
              role="textbox"
              aria-multiline="true"
              aria-label={`Message ${mode === 'dm' ? dmDisplayLabel : title}`}
              aria-disabled={Boolean(disableInputReason)}
              contentEditable={!disableInputReason}
              suppressContentEditableWarning
              dir="auto"
              onInput={(e) => {
                const el = e.currentTarget;
                const rawVal = serializeRichComposer(el);
                const nativeEvent = e.nativeEvent as InputEvent;
                if (!nativeEvent.isComposing) {
                  const hasLiteralToken = Array.from(el.childNodes).some((n) => {
                    if (n.nodeType !== Node.TEXT_NODE) return false;
                    const val = n.nodeValue ?? '';
                    return val.includes('[[ce:') || containsStandardEmoji(val);
                  });
                  if (hasLiteralToken) {
                    const selRange = getSerializedSelectionRange(el);
                    applyDraftProgrammatically(
                      rawVal,
                      selRange?.end ?? rawVal.length,
                      true
                    );
                    setMentionDismissedToken(null);
                    setSlashDismissed(false);
                    emitTypingState(
                      rawVal.trim().length > 0 && !rawVal.startsWith('/')
                    );
                    return;
                  }
                }
                lastRenderedDraftRef.current = rawVal;
                setDraft(rawVal);
                const selRange = getSerializedSelectionRange(el);
                if (selRange) {
                  lastSelectionRef.current = selRange;
                  setCaretPos(selRange.end);
                }
                setMentionDismissedToken(null);
                setSlashDismissed(false);
                emitTypingState(
                  rawVal.trim().length > 0 && !rawVal.startsWith('/')
                );
              }}
              onClick={(e) => {
                const selRange = getSerializedSelectionRange(e.currentTarget);
                if (selRange) {
                  lastSelectionRef.current = selRange;
                  setCaretPos(selRange.end);
                }
              }}
              onKeyUp={(e) => {
                const selRange = getSerializedSelectionRange(e.currentTarget);
                if (selRange) {
                  lastSelectionRef.current = selRange;
                  setCaretPos(selRange.end);
                }
              }}
              onBlur={(e) => {
                const selRange = getSerializedSelectionRange(e.currentTarget);
                if (selRange) {
                  lastSelectionRef.current = selRange;
                }
              }}
              onKeyDown={(e) => {
                if (isSlashTriggerOpen && slashOptions.length > 0) {
                  if (e.key === 'ArrowDown') {
                    e.preventDefault();
                    setSlashActiveIdx((prev) => (prev + 1) % slashOptions.length);
                    return;
                  }
                  if (e.key === 'ArrowUp') {
                    e.preventDefault();
                    setSlashActiveIdx(
                      (prev) =>
                        (prev - 1 + slashOptions.length) % slashOptions.length
                    );
                    return;
                  }
                  if (e.key === 'Tab') {
                    e.preventDefault();
                    const picked = slashOptions[slashActiveIdx] ?? slashOptions[0];
                    if (picked) handleSelectSlashOption(picked);
                    return;
                  }
                  if (e.key === 'Enter' && !e.shiftKey) {
                    const directCmd = parseDirectSlashText(draft);
                    if (directCmd) {
                      e.preventDefault();
                      runSlashAction(
                        directCmd.action,
                        directCmd.botKind,
                        directCmd.query
                      );
                      return;
                    }
                    const picked = slashOptions[slashActiveIdx] ?? slashOptions[0];
                    if (picked) {
                      e.preventDefault();
                      handleSelectSlashOption(picked);
                      return;
                    }
                  }
                  if (e.key === 'Escape') {
                    e.preventDefault();
                    setSlashDismissed(true);
                    return;
                  }
                }

                if (activeMentionTrigger && mentionOptions.length > 0) {
                  if (e.key === 'ArrowDown') {
                    e.preventDefault();
                    setMentionActiveIdx(
                      (prev) => (prev + 1) % mentionOptions.length
                    );
                    return;
                  }
                  if (e.key === 'ArrowUp') {
                    e.preventDefault();
                    setMentionActiveIdx(
                      (prev) =>
                        (prev - 1 + mentionOptions.length) %
                        mentionOptions.length
                    );
                    return;
                  }
                  if (e.key === 'Enter' || e.key === 'Tab') {
                    e.preventDefault();
                    const picked =
                      mentionOptions[mentionActiveIdx] ?? mentionOptions[0];
                    if (picked) insertMentionOption(picked);
                    return;
                  }
                  if (e.key === 'Escape') {
                    e.preventDefault();
                    setMentionDismissedToken(activeMentionTrigger.tokenKey);
                    return;
                  }
                }

                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  e.currentTarget.closest('form')?.requestSubmit();
                }
              }}
              onPaste={(e) => {
                if (disableInputReason) return;
                const files = Array.from(e.clipboardData?.files ?? []);
                if (files.length > 0) {
                  e.preventDefault();
                  void stageFiles(files);
                  return;
                }
                const pastedText = e.clipboardData?.getData('text/plain') ?? '';
                if (!pastedText) return;
                e.preventDefault();
                const el = e.currentTarget;
                const sel =
                  getSerializedSelectionRange(el) ??
                  lastSelectionRef.current ?? {
                    start: draft.length,
                    end: draft.length,
                  };
                const start = Math.min(Math.max(0, sel.start), draft.length);
                const end = Math.min(Math.max(start, sel.end), draft.length);
                const next = `${draft.slice(0, start)}${pastedText}${draft.slice(end)}`;
                const nextPos = start + pastedText.length;
                applyDraftProgrammatically(next, nextPos, true);
                emitTypingState(next.trim().length > 0 && !next.startsWith('/'));
              }}
              onCopy={(e) => {
                const el = e.currentTarget;
                const sel = getSerializedSelectionRange(el);
                if (!sel || sel.start === sel.end) return;
                e.clipboardData.setData(
                  'text/plain',
                  draft.slice(sel.start, sel.end)
                );
                e.preventDefault();
              }}
              className="max-h-24 min-h-[24px] w-full overflow-y-auto overflow-x-hidden whitespace-pre-wrap break-words bg-transparent px-2 py-1 text-sm leading-6 font-medium text-[#11131C] focus:outline-none dark:text-[#F1F4FF]"
            />
          </div>

          {/* @ Tag Member / @everyone Button */}
          {mode === 'channel' && !disableInputReason && (
            <button
              type="button"
              onClick={triggerAtMentionButton}
              aria-label="Mention member or @everyone"
              title="Tag @user or @everyone"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border-[1.5px] border-[#11131C] bg-[#FEF08A] text-[#11131C] hover:bg-[#FDE047] dark:border-[#07090E]"
            >
              <AtSign className="h-4 w-4 stroke-[2.5]" />
            </button>
          )}

          {/* DM Gift Vcoin Button */}
          {mode === 'dm' && onOpenSendGift && !peer?.isBot && !disableInputReason && (
            <button
              type="button"
              onClick={onOpenSendGift}
              aria-label="Send Vcoin Gift"
              title={`Send Vcoin Gift (Balance: ${selfVcoinBalance.toLocaleString()} Vcoin)`}
              className="flex h-9 shrink-0 items-center gap-1.5 rounded-lg border-[1.5px] border-[#11131C] bg-gradient-to-b from-[#FEF08A] to-[#FDE047] px-2.5 text-xs font-extrabold text-[#11131C] shadow-[1.5px_1.5px_0px_#11131C] transition-transform hover:-translate-y-0.5 dark:border-[#07090E] dark:shadow-[1.5px_1.5px_0px_#06070C]"
            >
              <Gift className="h-3.5 w-3.5 text-[#B45309]" />
              <span className="hidden sm:inline">Gift</span>
            </button>
          )}

          {/* GIFs & Stickers Drawer Button */}
          {!disableInputReason && (
            <button
              type="button"
              onClick={() =>
                setComposerPickerTab((cur) => (cur === 'gif' ? null : 'gif'))
              }
              aria-label="Open GIF and sticker picker"
              title="GIFs & Stickers"
              className={`flex h-9 shrink-0 items-center justify-center rounded-lg border-[1.5px] border-[#11131C] px-2 font-mono text-[11px] font-extrabold dark:border-[#353D5E] ${
                composerPickerTab === 'gif'
                  ? 'bg-[#4B55F6] text-white'
                  : 'bg-[#ECEEFF] text-[#11131C] hover:bg-[#DCE0FF] dark:bg-[#242A42] dark:text-[#F1F4FF] dark:hover:bg-[#2C3352]'
              }`}
            >
              GIF
            </button>
          )}

          {/* Voice Note Recorder Button */}
          {!disableInputReason && (
            <button
              type="button"
              onClick={() => setIsRecordingVoice(true)}
              aria-label="Record voice note"
              title="Record Voice Note"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border-[1.5px] border-[#11131C] bg-[#ECEEFF] text-[#11131C] hover:bg-[#F43F5E] hover:text-white dark:border-[#353D5E] dark:bg-[#242A42] dark:text-[#F1F4FF]"
            >
              <Mic className="h-4 w-4" />
            </button>
          )}

          {/* Create Live Poll Button */}
          {!disableInputReason && (
            <button
              type="button"
              onClick={() => setShowPollModal(true)}
              aria-label="Create poll"
              title="Create Live Poll"
              className="hidden h-9 w-9 shrink-0 items-center justify-center rounded-lg border-[1.5px] border-[#11131C] bg-[#ECEEFF] text-[#11131C] hover:bg-[#4B55F6] hover:text-white dark:border-[#353D5E] dark:bg-[#242A42] dark:text-[#F1F4FF] sm:flex"
            >
              <BarChart3 className="h-4 w-4" />
            </button>
          )}

          {/* Schedule Message Button */}
          {!disableInputReason && (
            <button
              type="button"
              onClick={() => setShowScheduledModal(true)}
              aria-label="Schedule message"
              title="Schedule Message"
              className="relative hidden h-9 w-9 shrink-0 items-center justify-center rounded-lg border-[1.5px] border-[#11131C] bg-[#ECEEFF] text-[#11131C] hover:bg-[#FDE047] hover:text-[#11131C] dark:border-[#353D5E] dark:bg-[#242A42] dark:text-[#F1F4FF] sm:flex"
            >
              <Clock className="h-4 w-4" />
              {scheduledForCurrent.length > 0 && (
                <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full border border-[#11131C] bg-[#4B55F6] px-1 font-mono text-[9px] font-extrabold text-white">
                  {scheduledForCurrent.length}
                </span>
              )}
            </button>
          )}

          {/* Complete Discord Emoji Pack Drawer Button */}
          {!disableInputReason && (
            <button
              type="button"
              onClick={() =>
                setComposerPickerTab((cur) => (cur === 'emoji' ? null : 'emoji'))
              }
              aria-label="Open emoji picker"
              title="Emoji Pack"
              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border-[1.5px] border-[#11131C] dark:border-[#353D5E] ${
                composerPickerTab === 'emoji'
                  ? 'bg-[#4B55F6] text-white'
                  : 'bg-[#ECEEFF] text-[#11131C] hover:bg-[#DCE0FF] dark:bg-[#242A42] dark:text-[#F1F4FF] dark:hover:bg-[#2C3352]'
              }`}
            >
              <Smile className="h-4 w-4" />
            </button>
          )}

          <button
            type="submit"
            disabled={
              isUploading ||
              Boolean(disableInputReason) ||
              (!draft.trim() && pendingAttachments.length === 0)
            }
            aria-label="Send message"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border-[1.5px] border-[#11131C] bg-[#48E58B] text-[#11131C] disabled:opacity-45 dark:border-[#07090E]"
          >
            <SendHorizontal className="h-4 w-4" />
          </button>
        </div>
        )}

        {/* Live Typing Indicator Strip */}
        <div
          aria-live="polite"
          className="mt-1 flex min-h-[18px] items-center gap-2 px-1"
        >
          {activeTypingUsers.length > 0 && (
            <div className="flex min-w-0 items-center gap-2 text-[11px] font-medium text-[#3B4260] dark:text-[#B8C1E6]">
              {(() => {
                void communityTick;
                return <TypingPersonalityBadge personality={getTypingPersonality()} />;
              })()}
              <p className="truncate leading-tight">
                {activeTypingUsers.length === 1 ? (
                  <>
                    <span className="font-extrabold text-[#11131C] dark:text-[#F1F4FF]">
                      {activeTypingUsers[0].displayName}
                    </span>{' '}
                    is typing...
                  </>
                ) : activeTypingUsers.length === 2 ? (
                  <>
                    <span className="font-extrabold text-[#11131C] dark:text-[#F1F4FF]">
                      {activeTypingUsers[0].displayName}
                    </span>{' '}
                    and{' '}
                    <span className="font-extrabold text-[#11131C] dark:text-[#F1F4FF]">
                      {activeTypingUsers[1].displayName}
                    </span>{' '}
                    are typing...
                  </>
                ) : activeTypingUsers.length === 3 ? (
                  <>
                    <span className="font-extrabold text-[#11131C] dark:text-[#F1F4FF]">
                      {activeTypingUsers[0].displayName}
                    </span>
                    ,{' '}
                    <span className="font-extrabold text-[#11131C] dark:text-[#F1F4FF]">
                      {activeTypingUsers[1].displayName}
                    </span>
                    , and{' '}
                    <span className="font-extrabold text-[#11131C] dark:text-[#F1F4FF]">
                      {activeTypingUsers[2].displayName}
                    </span>{' '}
                    are typing...
                  </>
                ) : (
                  <span className="font-bold">Several people are typing...</span>
                )}
              </p>
            </div>
          )}
          <TypingPersonalityPicker />
        </div>
      </form>

      {/* Delete Message Confirmation Modal */}
      {confirmDeleteMsg && onDeleteMessage && (
        <div
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="delete-msg-dialog-title"
          aria-describedby="delete-msg-dialog-desc"
          onClick={() => setConfirmDeleteMsg(null)}
          className="fixed inset-0 z-[70] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md overflow-hidden rounded-2xl border-2 border-[#11131C] bg-white shadow-[6px_6px_0px_#11131C] dark:border-[#353D5E] dark:bg-[#171B2A] dark:shadow-[6px_6px_0px_#06070C]"
          >
            <div className="p-5">
              <div className="flex items-start gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border-2 border-[#11131C] bg-[#FFE4E8] text-[#E11D48] dark:border-[#6B2137] dark:bg-[#3A1924] dark:text-[#FB7185]">
                  <Trash2 className="h-5 w-5" />
                </span>
                <div>
                  <h2
                    id="delete-msg-dialog-title"
                    className="font-display text-lg font-extrabold text-[#11131C] dark:text-[#F1F4FF]"
                  >
                    Delete Message
                  </h2>
                  <p
                    id="delete-msg-dialog-desc"
                    className="mt-0.5 text-xs font-medium text-[#4B5270] dark:text-[#B8C1E6]"
                  >
                    Are you sure you want to delete this message? This cannot be undone.
                  </p>
                </div>
              </div>

              {/* Quoted Message Preview */}
              <div className="mt-4 flex items-start gap-2.5 rounded-xl border-2 border-[#11131C]/15 bg-[#ECEEFF] p-3 dark:border-[#353D5E] dark:bg-[#242A42]">
                <img
                  src={
                    memberLookupByUid.get(confirmDeleteMsg.authorUid)?.avatar ||
                    confirmDeleteMsg.authorAvatar
                  }
                  alt={confirmDeleteMsg.authorName}
                  className="mt-0.5 h-8 w-8 shrink-0 rounded-full border-[1.5px] border-[#11131C] bg-white object-cover dark:border-[#07090E]"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="truncate text-xs font-extrabold text-[#11131C] dark:text-[#F1F4FF]">
                      {confirmDeleteMsg.authorName}
                    </span>
                    <span className="font-mono text-[10px] font-semibold text-[#4B5270] dark:text-[#8E98C2]">
                      {confirmDeleteMsg.timestampLabel}
                    </span>
                  </div>
                  <p
                    dir="auto"
                    className="mt-0.5 line-clamp-3 break-words text-xs font-medium text-[#3B4260] dark:text-[#CBD3F2]"
                  >
                    {summarizeMessageForSearch(confirmDeleteMsg.content) ||
                      'Attachment / Gift'}
                  </p>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 border-t-2 border-[#11131C]/10 bg-[#ECEEFF]/60 px-5 py-3 dark:border-[#323958] dark:bg-[#131724]">
              <button
                type="button"
                onClick={() => setConfirmDeleteMsg(null)}
                className="ink-btn rounded-xl bg-white px-4 py-2 text-xs font-extrabold text-[#11131C] dark:bg-[#242A42] dark:text-[#F1F4FF]"
              >
                Cancel
              </button>
              <button
                type="button"
                autoFocus
                onClick={() => {
                  onDeleteMessage(confirmDeleteMsg.id);
                  setConfirmDeleteMsg(null);
                }}
                className="ink-btn rounded-xl bg-[#F43F5E] px-4 py-2 text-xs font-extrabold text-white hover:bg-[#E11D48]"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Media Lightbox Modal */}
      {lightboxAtt &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label={lightboxAtt.name}
            onClick={() => setLightboxAtt(null)}
            className="fixed inset-0 z-[160] flex flex-col items-center justify-center bg-black/85 p-4 backdrop-blur-sm"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="flex max-h-[calc(100dvh-var(--vosk-titlebar-h,0px)-32px)] min-w-[280px] max-w-[92vw] flex-col overflow-hidden rounded-2xl border-2 border-[#11131C] bg-[#11131C] shadow-[6px_6px_0px_#4B55F6]"
            >
              <div className="flex shrink-0 items-center justify-between gap-4 border-b border-white/15 px-4 py-2.5 text-white">
                <span className="min-w-0 truncate text-xs font-bold">
                  {lightboxAtt.name}
                </span>
                <div className="flex shrink-0 items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void downloadAttachmentFile(lightboxAtt)}
                    className="flex items-center gap-1 rounded-lg bg-[#48E58B] px-2.5 py-1 text-xs font-extrabold text-[#11131C]"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>Download</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setLightboxAtt(null)}
                    aria-label="Close preview"
                    className="flex h-7 w-7 items-center justify-center rounded-lg bg-white/15 text-white hover:bg-[#F43F5E]"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>
              <div className="flex min-h-[120px] items-center justify-center overflow-auto bg-[#090B12]/70 p-2">
                <img
                  src={
                    isProxiedGifCdnUrl(lightboxAtt.url)
                      ? toProxiedMediaUrl(lightboxAtt.url)
                      : lightboxAtt.url
                  }
                  alt={lightboxAtt.name}
                  referrerPolicy="no-referrer"
                  onError={(e) => {
                    const img = e.currentTarget;
                    if (img.src !== lightboxAtt.url) {
                      img.src = lightboxAtt.url;
                    }
                  }}
                  className="max-h-[calc(100dvh-var(--vosk-titlebar-h,0px)-110px)] max-w-[88vw] rounded object-contain"
                />
              </div>
            </div>
          </div>,
          document.body
        )}
      {showPollModal && (
        <CreatePollModal
          onClose={() => setShowPollModal(false)}
          onCreate={(poll) => {
            const payload = encodeRichMessage({
              replyTo: null,
              poll,
              body: '',
            });
            if (payload) {
              shouldAutoScrollRef.current = true;
              onSendMessage(payload);
            }
            setShowPollModal(false);
          }}
        />
      )}

      {forwardTarget && (
        <ForwardMessageModal
          sourceLabel={mode === 'dm' ? `@${dmDisplayLabel}` : `#${title}`}
          authorName={forwardTarget.authorName}
          messageContent={forwardTarget.content}
          servers={servers ?? (activeServer ? [activeServer] : [])}
          dmPeers={allMembers.filter((m) => m.uid !== selfUid)}
          onClose={() => setForwardTarget(null)}
          onForward={(target, note) => {
            const parsedFwd = parseRichMessage(forwardTarget.content);
            const payload = encodeRichMessage({
              replyTo: null,
              forwarded: {
                originalAuthor: forwardTarget.authorName,
                originalSource: mode === 'dm' ? `@${dmDisplayLabel}` : `#${title}`,
                originalMessageId: forwardTarget.id,
                snippet: summarizeMessageForSearch(forwardTarget.content).slice(0, 120),
              },
              attachments: parsedFwd.attachments,
              body: note.trim() ? `${note.trim()}\n${parsedFwd.body}` : parsedFwd.body,
            });
            if (payload) {
              const targetLabel =
                target.kind === 'dm'
                  ? allMembers.find((m) => m.uid === target.peerUid)?.displayName || 'DM'
                  : `#${servers?.flatMap((s) => s.textChannels).find((c) => c.id === target.channelId)?.name || 'channel'}`;
              onSendMessage(payload);
              setForwardToast(`Forwarded with attribution (tagged for ${targetLabel}).`);
              window.setTimeout(() => setForwardToast(null), 2800);
            }
            setForwardTarget(null);
          }}
        />
      )}

      {showPinnedDrawer && (
        <PinnedMessagesDrawer
          title={mode === 'dm' ? `@${dmDisplayLabel}` : `#${title}`}
          pinnedMessages={messages
            .filter((m) => pinnedIds.includes(m.id))
            .map((m) => ({
              id: m.id,
              authorName: m.authorName,
              authorAvatar: m.authorAvatar,
              content: summarizeMessageForSearch(m.content),
              timestampLabel: m.timestampLabel,
            }))}
          onJumpToMessage={(msgId) => {
            setShowPinnedDrawer(false);
            setShowPinnedOnly(false);
            setSearchQuery('');
            window.requestAnimationFrame(() => {
              const node = messageRowRefs.current[msgId];
              if (node) {
                node.scrollIntoView({ behavior: 'smooth', block: 'center' });
              }
              setHighlightedMsgId(msgId);
              window.setTimeout(
                () => setHighlightedMsgId((cur) => (cur === msgId ? null : cur)),
                2200
              );
            });
          }}
          onUnpin={(msgId) => togglePinMessage(msgId)}
          onClose={() => setShowPinnedDrawer(false)}
        />
      )}

      {showScheduledModal && (
        <ScheduledMessagesModal
          targetType={mode}
          serverId={activeServer?.id}
          channelId={conversationKey ?? title}
          peerUid={peer?.uid}
          targetLabel={mode === 'dm' ? `@${dmDisplayLabel}` : `#${title}`}
          initialBody={draft.trim()}
          onSendNow={(item) => {
            onSendMessage(item.body);
            removeScheduledMessage(item.id);
          }}
          onClose={() => setShowScheduledModal(false)}
        />
      )}

      {activeGroupCall && (
        <GroupDmCallModal
          room={activeGroupCall}
          selfMember={
            allMembers.find((m) => m.uid === selfUid) ?? {
              uid: selfUid,
              displayName: selfUsername || 'You',
              username: selfUsername || 'you',
              avatar: '',
              status: 'online',
              customStatus: '',
              isDirectoryListed: false,
              activeVoiceServerId: '',
              activeVoiceChannelId: '',
              isMuted: groupCallMuted,
              isDeafened: groupCallDeafened,
              isSharingScreen: false,
            }
          }
          members={allMembers}
          friendPeerUids={allMembers.filter((m) => m.uid !== selfUid).map((m) => m.uid)}
          isMuted={groupCallMuted}
          isDeafened={groupCallDeafened}
          onToggleMute={() => setGroupCallMuted((m) => !m)}
          onToggleDeafen={() => setGroupCallDeafened((d) => !d)}
          onEndCall={() => {
            endGroupCallRoom(activeGroupCall.id);
            setActiveGroupCall(null);
          }}
        />
      )}
    </section>
  );
};
