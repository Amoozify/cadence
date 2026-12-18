import { DiscordServer, ServerCategory } from '../types/voice';
import {
  DEFAULT_COMMUNITY_SERVER,
  isChillingChannel,
} from './onboardingValidation';

export const TEXT_SECTION_ID = '__text__';
export const VOICE_SECTION_ID = '__voice__';
export const CHILLING_SECTION_ID = '__chilling__';

export function hasUncategorizedChillingChannel(server: DiscordServer): boolean {
  if (server.id !== DEFAULT_COMMUNITY_SERVER.id) return false;
  const catIds = new Set((server.categories ?? []).map((c) => c.id));
  return server.voiceChannels.some(
    (vc) => isChillingChannel(vc) && (!vc.categoryId || !catIds.has(vc.categoryId))
  );
}

export function resolveOrderedSections(server: DiscordServer): string[] {
  const validIds: string[] = [
    TEXT_SECTION_ID,
    VOICE_SECTION_ID,
    ...(hasUncategorizedChillingChannel(server) ? [CHILLING_SECTION_ID] : []),
    ...(server.categories ?? []).map((c) => c.id),
  ];
  const validSet = new Set(validIds);

  const ordered: string[] = [];
  const seen = new Set<string>();
  for (const id of server.sectionOrder ?? []) {
    if (validSet.has(id) && !seen.has(id)) {
      ordered.push(id);
      seen.add(id);
    }
  }
  for (const id of validIds) {
    if (!seen.has(id)) {
      ordered.push(id);
      seen.add(id);
    }
  }
  return ordered;
}

export function reorderServerSections(
  server: DiscordServer,
  sourceSectionId: string,
  targetSectionId: string,
  position: 'before' | 'after'
): DiscordServer {
  if (sourceSectionId === targetSectionId) return server;
  const current = resolveOrderedSections(server);
  if (!current.includes(sourceSectionId) || !current.includes(targetSectionId)) {
    return server;
  }

  const withoutSource = current.filter((id) => id !== sourceSectionId);
  const targetIndex = withoutSource.indexOf(targetSectionId);
  if (targetIndex < 0) return server;

  const insertIndex = position === 'before' ? targetIndex : targetIndex + 1;
  const nextOrder = [
    ...withoutSource.slice(0, insertIndex),
    sourceSectionId,
    ...withoutSource.slice(insertIndex),
  ];

  // Keep custom categories array synced to their relative order in nextOrder
  const existingCategories = server.categories ?? [];
  const catMap = new Map<string, ServerCategory>(
    existingCategories.map((c) => [c.id, c])
  );
  const nextCategories: ServerCategory[] = [];
  nextOrder.forEach((id) => {
    const cat = catMap.get(id);
    if (cat) nextCategories.push(cat);
  });

  return {
    ...server,
    sectionOrder: nextOrder,
    categories:
      existingCategories.length > 0 || nextCategories.length > 0
        ? nextCategories
        : server.categories,
  };
}

export function canDropChannelOnSection(
  server: DiscordServer,
  channelKind: 'text' | 'voice',
  channelId: string,
  sectionId: string
): boolean {
  if (channelKind === 'text') {
    if (sectionId === TEXT_SECTION_ID) return true;
    return Boolean(server.categories?.some((c) => c.id === sectionId));
  }
  const vc = server.voiceChannels.find((v) => v.id === channelId);
  if (!vc) return false;
  const isChill =
    server.id === DEFAULT_COMMUNITY_SERVER.id && isChillingChannel(vc);
  if (sectionId === CHILLING_SECTION_ID) return isChill;
  if (sectionId === VOICE_SECTION_ID) return !isChill;
  return Boolean(server.categories?.some((c) => c.id === sectionId));
}

export function canDropChannelOnChannel(
  server: DiscordServer,
  sourceKind: 'text' | 'voice',
  sourceId: string,
  targetKind: 'text' | 'voice',
  targetId: string
): boolean {
  if (sourceKind !== targetKind || sourceId === targetId) return false;
  if (sourceKind === 'text') return true;
  const srcVc = server.voiceChannels.find((v) => v.id === sourceId);
  const tgtVc = server.voiceChannels.find((v) => v.id === targetId);
  if (!srcVc || !tgtVc) return false;

  const srcIsChill =
    server.id === DEFAULT_COMMUNITY_SERVER.id && isChillingChannel(srcVc);
  const tgtIsChill =
    server.id === DEFAULT_COMMUNITY_SERVER.id && isChillingChannel(tgtVc);
  const catIds = new Set((server.categories ?? []).map((c) => c.id));
  const tgtInCustomCat = Boolean(tgtVc.categoryId && catIds.has(tgtVc.categoryId));

  // Uncategorized chilling channels live in the CHILLING section; uncategorized regular voice channels live in VOICE CHANNELS
  if (!tgtInCustomCat && srcIsChill !== tgtIsChill) {
    return false;
  }
  return true;
}

export function moveTextChannel(
  server: DiscordServer,
  sourceChannelId: string,
  target:
    | { kind: 'text'; channelId: string; position: 'before' | 'after' }
    | { kind: 'section'; sectionId: string }
): DiscordServer {
  const sourceIdx = server.textChannels.findIndex((tc) => tc.id === sourceChannelId);
  if (sourceIdx < 0) return server;

  const catIds = new Set((server.categories ?? []).map((c) => c.id));
  const sourceChannel = server.textChannels[sourceIdx];

  if (target.kind === 'text') {
    if (target.channelId === sourceChannelId) return server;
    const withoutSource = server.textChannels.filter(
      (tc) => tc.id !== sourceChannelId
    );
    const targetIdx = withoutSource.findIndex((tc) => tc.id === target.channelId);
    if (targetIdx < 0) return server;

    const targetChannel = withoutSource[targetIdx];
    const nextCatId =
      targetChannel.categoryId && catIds.has(targetChannel.categoryId)
        ? targetChannel.categoryId
        : undefined;

    const updatedSource = {
      ...sourceChannel,
      categoryId: nextCatId,
    };

    const insertIdx = target.position === 'before' ? targetIdx : targetIdx + 1;
    const nextText = [
      ...withoutSource.slice(0, insertIdx),
      updatedSource,
      ...withoutSource.slice(insertIdx),
    ];

    return { ...server, textChannels: nextText };
  }

  // Drop directly onto a section header / category container
  if (!canDropChannelOnSection(server, 'text', sourceChannelId, target.sectionId)) {
    return server;
  }

  const nextCatId =
    target.sectionId === TEXT_SECTION_ID ? undefined : target.sectionId;

  const withoutSource = server.textChannels.filter(
    (tc) => tc.id !== sourceChannelId
  );
  const updatedSource = {
    ...sourceChannel,
    categoryId: nextCatId,
  };

  // Place after the last channel belonging to that target category (or at end)
  let lastMatchingIdx = -1;
  withoutSource.forEach((tc, idx) => {
    const tcCat = tc.categoryId && catIds.has(tc.categoryId) ? tc.categoryId : undefined;
    if (tcCat === nextCatId) {
      lastMatchingIdx = idx;
    }
  });

  const insertIdx = lastMatchingIdx >= 0 ? lastMatchingIdx + 1 : withoutSource.length;
  const nextText = [
    ...withoutSource.slice(0, insertIdx),
    updatedSource,
    ...withoutSource.slice(insertIdx),
  ];

  return { ...server, textChannels: nextText };
}

export function moveVoiceChannel(
  server: DiscordServer,
  sourceChannelId: string,
  target:
    | { kind: 'voice'; channelId: string; position: 'before' | 'after' }
    | { kind: 'section'; sectionId: string }
): DiscordServer {
  const sourceIdx = server.voiceChannels.findIndex(
    (vc) => vc.id === sourceChannelId
  );
  if (sourceIdx < 0) return server;

  const catIds = new Set((server.categories ?? []).map((c) => c.id));
  const sourceChannel = server.voiceChannels[sourceIdx];

  if (target.kind === 'voice') {
    if (
      !canDropChannelOnChannel(
        server,
        'voice',
        sourceChannelId,
        'voice',
        target.channelId
      )
    ) {
      return server;
    }
    const withoutSource = server.voiceChannels.filter(
      (vc) => vc.id !== sourceChannelId
    );
    const targetIdx = withoutSource.findIndex((vc) => vc.id === target.channelId);
    if (targetIdx < 0) return server;

    const targetChannel = withoutSource[targetIdx];
    const nextCatId =
      targetChannel.categoryId && catIds.has(targetChannel.categoryId)
        ? targetChannel.categoryId
        : undefined;

    const updatedSource = {
      ...sourceChannel,
      categoryId: nextCatId,
    };

    const insertIdx = target.position === 'before' ? targetIdx : targetIdx + 1;
    const nextVoice = [
      ...withoutSource.slice(0, insertIdx),
      updatedSource,
      ...withoutSource.slice(insertIdx),
    ];

    return { ...server, voiceChannels: nextVoice };
  }

  if (!canDropChannelOnSection(server, 'voice', sourceChannelId, target.sectionId)) {
    return server;
  }

  const nextCatId =
    target.sectionId === VOICE_SECTION_ID || target.sectionId === CHILLING_SECTION_ID
      ? undefined
      : target.sectionId;

  const withoutSource = server.voiceChannels.filter(
    (vc) => vc.id !== sourceChannelId
  );
  const updatedSource = {
    ...sourceChannel,
    categoryId: nextCatId,
  };

  let lastMatchingIdx = -1;
  withoutSource.forEach((vc, idx) => {
    const vcCat = vc.categoryId && catIds.has(vc.categoryId) ? vc.categoryId : undefined;
    if (vcCat === nextCatId) {
      lastMatchingIdx = idx;
    }
  });

  const insertIdx = lastMatchingIdx >= 0 ? lastMatchingIdx + 1 : withoutSource.length;
  const nextVoice = [
    ...withoutSource.slice(0, insertIdx),
    updatedSource,
    ...withoutSource.slice(insertIdx),
  ];

  return { ...server, voiceChannels: nextVoice };
}
