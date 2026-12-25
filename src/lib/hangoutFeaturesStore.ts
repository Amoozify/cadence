// Reactive localStorage store for Pixel Apartments, Media Shelf, Typing Personalities,
// Voice Changer Presets, and Ticket / Help Desk Threads.

export const HANGOUT_STORE_EVENT = 'voskchat:hangout-features-changed';
const STORAGE_KEY = 'voskchat_hangout_features_v1';

export type ApartmentThemeId = 'cozy_loft' | 'neon_arcade' | 'rooftop_garden' | 'sunset_studio';

export type FurnitureKey = 'couch' | 'lamp' | 'plant' | 'arcade' | 'catbed' | 'fairylights' | 'bookshelf';

export interface ApartmentNote {
  id: string;
  authorName: string;
  authorUid: string;
  text: string;
  color: string;
  createdAtMs: number;
}

export interface ApartmentRoomState {
  serverId: string;
  theme: ApartmentThemeId;
  wallColor: string;
  rugColor: string;
  furniture: Record<FurnitureKey, boolean>;
  notes: ApartmentNote[];
  activeJukeboxId: string | null;
  jukeboxPlaying: boolean;
  selfPos: { x: number; y: number };
  selfSeat: string | null;
}

export type MediaShelfKind = 'reading' | 'watching' | 'playing';

export interface MediaShelfItem {
  id: string;
  kind: MediaShelfKind;
  title: string;
  creator: string;
  progress: number;
  total: number;
  unit: string;
  rating: number; // 1..5
  note?: string;
  updatedAtMs: number;
}

export type TypingPersonalityId = 'bouncing' | 'typewriter' | 'lightning' | 'ghost';

export type VoiceChangerPresetId =
  | 'normal'
  | 'radio'
  | 'deep'
  | 'chipmunk'
  | 'robot'
  | 'underwater'
  | 'cave_echo';

export interface VoiceChangerPrefs {
  preset: VoiceChangerPresetId;
  intensity: number; // 0..100
  enabled: boolean;
}

export type TicketCategory = 'support' | 'report' | 'appeal' | 'bug' | 'billing';
export type TicketStatus = 'open' | 'pending' | 'resolved';

export interface TicketMessage {
  id: string;
  authorUid: string;
  authorName: string;
  authorRole: 'member' | 'staff';
  text: string;
  createdAtMs: number;
}

export interface SupportTicket {
  id: string;
  serverId: string;
  ticketNumber: number;
  title: string;
  category: TicketCategory;
  status: TicketStatus;
  creatorUid: string;
  creatorName: string;
  creatorAvatar: string;
  createdAtMs: number;
  updatedAtMs: number;
  messages: TicketMessage[];
}

interface HangoutStoreData {
  apartments: Record<string, ApartmentRoomState>;
  mediaShelves: Record<string, MediaShelfItem[]>;
  typingPersonality: TypingPersonalityId;
  voiceChanger: VoiceChangerPrefs;
  tickets: SupportTicket[];
  ticketSeq: number;
}

export const DEFAULT_FURNITURE: Record<FurnitureKey, boolean> = {
  couch: true,
  lamp: true,
  plant: true,
  arcade: true,
  catbed: true,
  fairylights: true,
  bookshelf: true,
};

export const DEFAULT_APARTMENT_THEME_META: Record<
  ApartmentThemeId,
  { label: string; wall: string; floor: string; rug: string; accent: string; sky: string }
> = {
  cozy_loft: {
    label: 'Cozy Loft',
    wall: '#FDE8D7',
    floor: '#D4A373',
    rug: '#FF6B9E',
    accent: '#4B55F6',
    sky: '#1E2A5A',
  },
  neon_arcade: {
    label: 'Neon Arcade',
    wall: '#21193D',
    floor: '#1A1630',
    rug: '#48E58B',
    accent: '#F472B6',
    sky: '#0D0B1F',
  },
  rooftop_garden: {
    label: 'Rooftop Garden',
    wall: '#D8F3DC',
    floor: '#95D5B2',
    rug: '#FDE047',
    accent: '#2D6A4F',
    sky: '#4EA8DE',
  },
  sunset_studio: {
    label: 'Sunset Studio',
    wall: '#FFCAD4',
    floor: '#E5989B',
    rug: '#6D597A',
    accent: '#F4A261',
    sky: '#E76F51',
  },
};

export const DEFAULT_VOICE_CHANGER: VoiceChangerPrefs = {
  preset: 'normal',
  intensity: 70,
  enabled: false,
};

function defaultStore(): HangoutStoreData {
  return {
    apartments: {},
    mediaShelves: {},
    typingPersonality: 'bouncing',
    voiceChanger: { ...DEFAULT_VOICE_CHANGER },
    tickets: [],
    ticketSeq: 100,
  };
}

function readState(): HangoutStoreData {
  if (typeof window === 'undefined') return defaultStore();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultStore();
    const parsed = JSON.parse(raw) as Partial<HangoutStoreData>;
    return {
      apartments: parsed.apartments ?? {},
      mediaShelves: parsed.mediaShelves ?? {},
      typingPersonality: parsed.typingPersonality ?? 'bouncing',
      voiceChanger: { ...DEFAULT_VOICE_CHANGER, ...(parsed.voiceChanger ?? {}) },
      tickets: Array.isArray(parsed.tickets) ? parsed.tickets : [],
      ticketSeq: typeof parsed.ticketSeq === 'number' ? parsed.ticketSeq : 100,
    };
  } catch {
    return defaultStore();
  }
}

function commitState(next: HangoutStoreData): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    window.dispatchEvent(new CustomEvent(HANGOUT_STORE_EVENT));
  } catch {
    // Ignore storage quota errors
  }
}

export function subscribeHangoutStore(cb: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  const onLocal = () => cb();
  const onStorage = (e: StorageEvent) => {
    if (e.key === STORAGE_KEY) cb();
  };
  window.addEventListener(HANGOUT_STORE_EVENT, onLocal);
  window.addEventListener('storage', onStorage);
  return () => {
    window.removeEventListener(HANGOUT_STORE_EVENT, onLocal);
    window.removeEventListener('storage', onStorage);
  };
}

// ============================================================================
// 1. PIXEL APARTMENT HANGOUTS
// ============================================================================

export function getApartmentState(serverId: string): ApartmentRoomState {
  const st = readState();
  const existing = st.apartments[serverId];
  if (existing) {
    return {
      ...existing,
      furniture: { ...DEFAULT_FURNITURE, ...(existing.furniture ?? {}) },
      notes: Array.isArray(existing.notes) ? existing.notes : [],
      selfPos: existing.selfPos ?? { x: 50, y: 66 },
    };
  }
  const meta = DEFAULT_APARTMENT_THEME_META.cozy_loft;
  return {
    serverId,
    theme: 'cozy_loft',
    wallColor: meta.wall,
    rugColor: meta.rug,
    furniture: { ...DEFAULT_FURNITURE },
    notes: [
      {
        id: 'welcome_note_1',
        authorName: 'House Host',
        authorUid: 'system',
        text: 'Welcome to the loft! Click a couch to chill or hit the jukebox.',
        color: '#FEF08A',
        createdAtMs: Date.now() - 3600000,
      },
    ],
    activeJukeboxId: 'lofi_rain',
    jukeboxPlaying: false,
    selfPos: { x: 50, y: 68 },
    selfSeat: null,
  };
}

export function updateApartmentState(
  serverId: string,
  patch: Partial<ApartmentRoomState>
): ApartmentRoomState {
  const st = readState();
  const current = getApartmentState(serverId);
  const nextRoom: ApartmentRoomState = {
    ...current,
    ...patch,
    furniture: patch.furniture ? { ...current.furniture, ...patch.furniture } : current.furniture,
  };
  commitState({
    ...st,
    apartments: {
      ...st.apartments,
      [serverId]: nextRoom,
    },
  });
  return nextRoom;
}

export function addApartmentNote(
  serverId: string,
  note: Omit<ApartmentNote, 'id' | 'createdAtMs'>
): void {
  const room = getApartmentState(serverId);
  const created: ApartmentNote = {
    ...note,
    id: `apt_note_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    createdAtMs: Date.now(),
  };
  updateApartmentState(serverId, {
    notes: [created, ...room.notes].slice(0, 18),
  });
}

export function deleteApartmentNote(serverId: string, noteId: string): void {
  const room = getApartmentState(serverId);
  updateApartmentState(serverId, {
    notes: room.notes.filter((n) => n.id !== noteId),
  });
}

// ============================================================================
// 2. LIVE "CURRENTLY READING / WATCHING / PLAYING" SHELF
// ============================================================================

export function getMediaShelf(userUid: string): MediaShelfItem[] {
  const st = readState();
  return st.mediaShelves[userUid] ?? [];
}

export function upsertMediaShelfItem(
  userUid: string,
  item: Omit<MediaShelfItem, 'id' | 'updatedAtMs'> & { id?: string }
): MediaShelfItem {
  const st = readState();
  const existingList = st.mediaShelves[userUid] ?? [];
  const nextItem: MediaShelfItem = {
    id: item.id ?? `shelf_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    kind: item.kind,
    title: item.title.trim(),
    creator: item.creator.trim(),
    progress: Math.max(0, Math.min(Math.max(1, item.total), item.progress)),
    total: Math.max(1, item.total),
    unit: item.unit.trim() || (item.kind === 'reading' ? 'pg' : item.kind === 'watching' ? 'ep' : '%'),
    rating: Math.max(1, Math.min(5, Math.round(item.rating))),
    note: item.note?.trim() || undefined,
    updatedAtMs: Date.now(),
  };
  const nextList = item.id
    ? existingList.map((entry) => (entry.id === item.id ? nextItem : entry))
    : [nextItem, ...existingList];
  commitState({
    ...st,
    mediaShelves: {
      ...st.mediaShelves,
      [userUid]: nextList.slice(0, 15),
    },
  });
  return nextItem;
}

export function incrementMediaShelfProgress(userUid: string, itemId: string, delta = 1): void {
  const st = readState();
  const existingList = st.mediaShelves[userUid] ?? [];
  const nextList = existingList.map((entry) =>
    entry.id === itemId
      ? {
          ...entry,
          progress: Math.max(0, Math.min(entry.total, entry.progress + delta)),
          updatedAtMs: Date.now(),
        }
      : entry
  );
  commitState({
    ...st,
    mediaShelves: {
      ...st.mediaShelves,
      [userUid]: nextList,
    },
  });
}

export function deleteMediaShelfItem(userUid: string, itemId: string): void {
  const st = readState();
  const existingList = st.mediaShelves[userUid] ?? [];
  commitState({
    ...st,
    mediaShelves: {
      ...st.mediaShelves,
      [userUid]: existingList.filter((entry) => entry.id !== itemId),
    },
  });
}

// ============================================================================
// 3. ANIMATED TYPING PERSONALITIES
// ============================================================================

export function getTypingPersonality(): TypingPersonalityId {
  return readState().typingPersonality;
}

export function setTypingPersonality(personality: TypingPersonalityId): void {
  const st = readState();
  commitState({ ...st, typingPersonality: personality });
}

// ============================================================================
// 4. FUN VOICE CHANGER FILTERS
// ============================================================================

export function getVoiceChangerPrefs(): VoiceChangerPrefs {
  return readState().voiceChanger;
}

export function updateVoiceChangerPrefs(patch: Partial<VoiceChangerPrefs>): VoiceChangerPrefs {
  const st = readState();
  const next = { ...st.voiceChanger, ...patch };
  commitState({ ...st, voiceChanger: next });
  return next;
}

// ============================================================================
// 5. TICKET & HELP DESK THREADS
// ============================================================================

export function getTicketsForServer(serverId: string): SupportTicket[] {
  return readState()
    .tickets.filter((t) => t.serverId === serverId)
    .sort((a, b) => b.updatedAtMs - a.updatedAtMs);
}

export function createSupportTicket(input: {
  serverId: string;
  title: string;
  category: TicketCategory;
  creatorUid: string;
  creatorName: string;
  creatorAvatar: string;
  initialMessage: string;
}): SupportTicket {
  const st = readState();
  const nextSeq = st.ticketSeq + 1;
  const now = Date.now();
  const ticket: SupportTicket = {
    id: `tkt_${now}_${Math.random().toString(36).slice(2, 6)}`,
    serverId: input.serverId,
    ticketNumber: nextSeq,
    title: input.title.trim(),
    category: input.category,
    status: 'open',
    creatorUid: input.creatorUid,
    creatorName: input.creatorName,
    creatorAvatar: input.creatorAvatar,
    createdAtMs: now,
    updatedAtMs: now,
    messages: [
      {
        id: `tmsg_${now}`,
        authorUid: input.creatorUid,
        authorName: input.creatorName,
        authorRole: 'member',
        text: input.initialMessage.trim(),
        createdAtMs: now,
      },
    ],
  };
  commitState({
    ...st,
    ticketSeq: nextSeq,
    tickets: [ticket, ...st.tickets],
  });
  return ticket;
}

export function addTicketMessage(
  ticketId: string,
  msg: Omit<TicketMessage, 'id' | 'createdAtMs'>
): void {
  const st = readState();
  const now = Date.now();
  commitState({
    ...st,
    tickets: st.tickets.map((t) =>
      t.id === ticketId
        ? {
            ...t,
            updatedAtMs: now,
            messages: [
              ...t.messages,
              {
                ...msg,
                id: `tmsg_${now}_${Math.random().toString(36).slice(2, 5)}`,
                createdAtMs: now,
              },
            ],
          }
        : t
    ),
  });
}

export function updateTicketStatus(ticketId: string, status: TicketStatus): void {
  const st = readState();
  commitState({
    ...st,
    tickets: st.tickets.map((t) =>
      t.id === ticketId ? { ...t, status, updatedAtMs: Date.now() } : t
    ),
  });
}

export function deleteSupportTicket(ticketId: string): void {
  const st = readState();
  commitState({
    ...st,
    tickets: st.tickets.filter((t) => t.id !== ticketId),
  });
}

export function formatTicketTranscript(ticket: SupportTicket, serverName: string): string {
  const header = [
    `==============================================`,
    `SUPPORT TICKET TRANSCRIPT #${ticket.ticketNumber}`,
    `Server: ${serverName}`,
    `Subject: ${ticket.title}`,
    `Category: ${ticket.category.toUpperCase()}`,
    `Status: ${ticket.status.toUpperCase()}`,
    `Opened by: ${ticket.creatorName}`,
    `Opened at: ${new Date(ticket.createdAtMs).toLocaleString()}`,
    `==============================================`,
    ``,
  ];
  const body = ticket.messages.map((m) => {
    const ts = new Date(m.createdAtMs).toLocaleTimeString();
    const roleTag = m.authorRole === 'staff' ? '[STAFF]' : '[MEMBER]';
    return `[${ts}] ${roleTag} ${m.authorName}: ${m.text}`;
  });
  return [...header, ...body, ``, `--- End of Transcript (${ticket.messages.length} messages) ---`].join('\n');
}
