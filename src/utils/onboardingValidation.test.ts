import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildUserProfilePayload,
  CARTOON_AVATAR_PRESETS,
  computeMutualServers,
  DEFAULT_COMMUNITY_SERVER,
  encodeReplyMessage,
  extractInviteCode,
  extractInviteCodesFromText,
  filterMembersList,
  filterServerMembers,
  makeDmKey,
  parseReplyMessage,
  resolvePendingTimestampMs,
  sanitizeUsername,
  shouldGroupWithPrevious,
  suggestUsernameFromName,
  toggleMessageReaction,
  validateProfileDraft,
} from './onboardingValidation';
import {
  detectAttachmentKind,
  encodeRichMessage,
  formatFileSize,
  parseRichMessage,
} from './chatPayloads';
import {
  ALL_EMOJIS,
  DISCORD_EMOJI_CATEGORIES,
} from './discordEmojiPack';
import {
  DEFAULT_VOICE_KEYBIND_SETTINGS,
  formatKeyCodeLabel,
} from './voiceKeybinds';
import {
  CHILLING_SECTION_ID,
  TEXT_SECTION_ID,
  VOICE_SECTION_ID,
  moveTextChannel,
  moveVoiceChannel,
  reorderServerSections,
  resolveOrderedSections,
} from './sidebarReorder';

test('validateProfileDraft rejects invalid display names and usernames', () => {
  const invalid = validateProfileDraft({
    displayName: 'A',
    username: 'Bad User!',
    avatar: '',
  });
  assert.ok(invalid.displayName);
  assert.ok(invalid.username);
  assert.ok(invalid.avatar);
});

test('validateProfileDraft accepts clean Discord profile inputs', () => {
  const valid = validateProfileDraft({
    displayName: 'Maya',
    username: 'maya_99',
    avatar: CARTOON_AVATAR_PRESETS[0].image,
  });
  assert.deepEqual(valid, {});
});

test('sanitizeUsername and suggestUsernameFromName normalize inputs', () => {
  assert.equal(sanitizeUsername('@Alex.Dev!'), 'alex_dev_');
  assert.equal(suggestUsernameFromName('Al', 'al@example.com'), 'al_dc');
});

test('buildUserProfilePayload produces bounded UserProfile', () => {
  const payload = buildUserProfilePayload('uid_1', 'maya@example.com', {
    displayName: '  Maya  ',
    username: 'Maya_99',
    avatar: CARTOON_AVATAR_PRESETS[1].image,
    status: 'online',
    customStatus: '  Playing Valorant  ',
  });
  assert.equal(payload.displayName, 'Maya');
  assert.equal(payload.username, 'maya_99');
  assert.equal(payload.customStatus, 'Playing Valorant');
  assert.equal(payload.onboardingCompleted, true);
});

test('makeDmKey produces deterministic sorted key regardless of order', () => {
  assert.equal(makeDmKey('user_b', 'user_a'), 'user_a__user_b');
  assert.equal(makeDmKey('user_a', 'user_b'), 'user_a__user_b');
});

test('filterMembersList and toggleMessageReaction behave deterministically', () => {
  const members = [
    {
      uid: 'u1',
      displayName: 'Samir',
      username: 'samir_gg',
      avatar: 'a.jpg',
      status: 'online' as const,
      customStatus: 'In lobby',
      isDirectoryListed: true,
      activeVoiceServerId: '',
      activeVoiceChannelId: '',
      isMuted: false,
      isDeafened: false,
      isSharingScreen: false,
    },
  ];
  assert.equal(filterMembersList(members, 'samir').length, 1);
  assert.equal(filterMembersList(members, 'nobody').length, 0);

  const added = toggleMessageReaction([], '🔥', 'u1');
  assert.deepEqual(added, [{ emoji: '🔥', userIds: ['u1'] }]);
  const removed = toggleMessageReaction(added, '🔥', 'u1');
  assert.deepEqual(removed, []);
});

test('extractInviteCode handles raw codes and full invite URLs', () => {
  assert.equal(extractInviteCode('k7m2x9p4'), 'k7m2x9p4');
  assert.equal(
    extractInviteCode('https://cadence.app/?invite=k7m2x9p4'),
    'k7m2x9p4'
  );
  assert.equal(extractInviteCode('/?invite=abc_123'), 'abc_123');
});

test('filterServerMembers scopes private servers and computeMutualServers finds shared servers', () => {
  const privateSrv = {
    ...DEFAULT_COMMUNITY_SERVER,
    id: 'srv-1',
    name: 'Private Squad',
    shortCode: 'PS',
    isPublic: false,
    ownerId: 'u1',
    inviteCode: 'sq123456',
    memberIds: ['u1', 'u2'],
  };
  const allMembers = [
    {
      uid: 'u1',
      displayName: 'One',
      username: 'one',
      avatar: 'a.jpg',
      status: 'online' as const,
      customStatus: '',
      isDirectoryListed: true,
      activeVoiceServerId: '',
      activeVoiceChannelId: '',
      isMuted: false,
      isDeafened: false,
      isSharingScreen: false,
    },
    {
      uid: 'u2',
      displayName: 'Two',
      username: 'two',
      avatar: 'b.jpg',
      status: 'online' as const,
      customStatus: '',
      isDirectoryListed: true,
      activeVoiceServerId: '',
      activeVoiceChannelId: '',
      isMuted: false,
      isDeafened: false,
      isSharingScreen: false,
    },
    {
      uid: 'u3',
      displayName: 'Outsider',
      username: 'outsider',
      avatar: 'c.jpg',
      status: 'online' as const,
      customStatus: '',
      isDirectoryListed: true,
      activeVoiceServerId: '',
      activeVoiceChannelId: '',
      isMuted: false,
      isDeafened: false,
      isSharingScreen: false,
    },
  ];
  assert.deepEqual(
    filterServerMembers(allMembers, privateSrv).map((m) => m.uid),
    ['u1', 'u2']
  );
  assert.deepEqual(
    computeMutualServers([DEFAULT_COMMUNITY_SERVER, privateSrv], 'u1', 'u2').map(
      (s) => s.id
    ),
    ['cadence-community', 'srv-1']
  );
  assert.deepEqual(
    computeMutualServers([DEFAULT_COMMUNITY_SERVER, privateSrv], 'u1', 'u3').map(
      (s) => s.id
    ),
    ['cadence-community']
  );
});

test('encodeReplyMessage, parseReplyMessage, and shouldGroupWithPrevious handle replies & grouping', () => {
  const encoded = encodeReplyMessage(
    { authorName: 'Ada', content: 'Russia\nU?' },
    'im 21'
  );
  const parsed = parseReplyMessage(encoded);
  assert.deepEqual(parsed.replyTo, { authorName: 'Ada', snippet: 'Russia U?' });
  assert.equal(parsed.body, 'im 21');

  const plain = parseReplyMessage('Oo cool');
  assert.equal(plain.replyTo, null);
  assert.equal(plain.body, 'Oo cool');

  assert.equal(
    shouldGroupWithPrevious({ authorUid: 'u1' }, { authorUid: 'u1', content: 'second line' }),
    true
  );
  assert.equal(
    shouldGroupWithPrevious({ authorUid: 'u1' }, { authorUid: 'u1', content: encoded }),
    false
  );
  assert.equal(
    shouldGroupWithPrevious({ authorUid: 'u1' }, { authorUid: 'u2', content: 'hey' }),
    false
  );
});

test('resolvePendingTimestampMs keeps optimistic messages at the bottom and extractInviteCodesFromText parses invite URLs', () => {
  assert.equal(
    resolvePendingTimestampMs('dm-1797490000123', null, 999),
    1797490000123
  );
  assert.equal(
    resolvePendingTimestampMs('msg-custom', { toMillis: () => 55555 }, 999),
    55555
  );
  assert.equal(resolvePendingTimestampMs('legacy-id', null, 88888), 88888);

  assert.deepEqual(
    extractInviteCodesFromText(
      'Join my server: https://cadence.app/?invite=k7m2x9p4 right now'
    ),
    ['k7m2x9p4']
  );
});

test('chatPayloads encodes/decodes multi-format attachments with replies and preserves file metadata', () => {
  assert.equal(detectAttachmentKind('clip.mp4', 'video/mp4'), 'video');
  assert.equal(detectAttachmentKind('funny.gif', 'image/gif'), 'gif');
  assert.equal(detectAttachmentKind('notes.txt', 'text/plain'), 'text');
  assert.equal(detectAttachmentKind('archive.zip', 'application/zip'), 'file');
  assert.equal(formatFileSize(1536), '1.5 KB');

  const encoded = encodeRichMessage({
    replyTo: { authorName: 'Maya', content: 'Check this file' },
    attachments: [
      {
        id: 'att-1',
        name: 'readme.txt',
        mime: 'text/plain',
        size: 128,
        kind: 'text',
        url: 'data:text/plain;base64,SGVsbG8=',
        previewText: 'Hello world from txt',
      },
      {
        id: 'att-2',
        name: 'party.gif',
        mime: 'image/gif',
        size: 4096,
        kind: 'gif',
        url: 'https://example.com/party.gif',
      },
    ],
    body: 'Here are the files!',
  });

  const parsed = parseRichMessage(encoded);
  assert.deepEqual(parsed.replyTo, {
    authorName: 'Maya',
    snippet: 'Check this file',
  });
  assert.equal(parsed.attachments.length, 2);
  assert.equal(parsed.attachments[0].name, 'readme.txt');
  assert.equal(parsed.attachments[0].previewText, 'Hello world from txt');
  assert.equal(parsed.attachments[1].kind, 'gif');
  assert.equal(parsed.body, 'Here are the files!');
});

test('discordEmojiPack provides complete categorized Discord-style emoji set', () => {
  assert.ok(DISCORD_EMOJI_CATEGORIES.length >= 9);
  assert.ok(ALL_EMOJIS.length >= 300);
  assert.ok(ALL_EMOJIS.some((e) => e.name === 'fire' && e.emoji === '🔥'));
  assert.ok(ALL_EMOJIS.some((e) => e.name === 'flag_ir' && e.emoji === '🇮🇷'));
});

test('parseRichMessage handles CRLF and leading spaces around attachment/sticker tokens', () => {
  const raw =
    'سلام\r\n  [[att:[{"id":"stk-1","name":"GG EZ!.sticker","mime":"application/x-cadence-sticker","size":0,"kind":"sticker","url":"sticker:stk_gg"}]]]\r\nپشمام';
  const parsed = parseRichMessage(raw);
  assert.equal(parsed.attachments.length, 1);
  assert.equal(parsed.attachments[0].kind, 'sticker');
  assert.equal(parsed.attachments[0].url, 'sticker:stk_gg');
  assert.ok(parsed.body.includes('سلام'));
  assert.ok(parsed.body.includes('پشمام'));
});

test('voiceKeybinds formats keyboard codes into readable labels', () => {
  assert.equal(DEFAULT_VOICE_KEYBIND_SETTINGS.pttKeyCode, 'KeyV');
  assert.equal(formatKeyCodeLabel('KeyV'), 'V');
  assert.equal(formatKeyCodeLabel('Space'), 'Space');
  assert.equal(formatKeyCodeLabel('AltLeft'), 'Left Alt');
  assert.equal(formatKeyCodeLabel('Backquote'), '~');
  assert.equal(formatKeyCodeLabel('Digit4'), '4');
});

test('sidebarReorder reorders categories with children and moves individual channels', () => {
  const baseServer = {
    ...DEFAULT_COMMUNITY_SERVER,
    categories: [
      { id: 'cat-ann', name: 'Announcement' },
      { id: 'cat-dev', name: 'Dev' },
    ],
    textChannels: [
      { id: 'tc-1', name: 'general', topic: '' },
      { id: 'tc-2', name: 'memes', topic: '' },
      { id: 'tc-3', name: 'news', topic: '', categoryId: 'cat-ann' },
    ],
    voiceChannels: [
      { id: 'vc-1', name: 'General', kind: 'voice' as const },
      { id: 'vc-2', name: 'Lounge', kind: 'voice' as const },
      { id: 'vc-chilling', name: 'Chilling 24/7', kind: 'chilling' as const },
    ],
  };

  assert.deepEqual(resolveOrderedSections(baseServer), [
    TEXT_SECTION_ID,
    VOICE_SECTION_ID,
    CHILLING_SECTION_ID,
    'cat-ann',
    'cat-dev',
  ]);

  // Moving a category moves it in sectionOrder while preserving its channels' categoryIds
  const afterSectionMove = reorderServerSections(
    baseServer,
    'cat-ann',
    TEXT_SECTION_ID,
    'before'
  );
  assert.deepEqual(resolveOrderedSections(afterSectionMove), [
    'cat-ann',
    TEXT_SECTION_ID,
    VOICE_SECTION_ID,
    CHILLING_SECTION_ID,
    'cat-dev',
  ]);
  assert.equal(
    afterSectionMove.textChannels.find((c) => c.id === 'tc-3')?.categoryId,
    'cat-ann'
  );

  // Moving an individual text channel into a custom category updates only that channel
  const afterTextMove = moveTextChannel(afterSectionMove, 'tc-2', {
    kind: 'section',
    sectionId: 'cat-ann',
  });
  assert.equal(
    afterTextMove.textChannels.find((c) => c.id === 'tc-2')?.categoryId,
    'cat-ann'
  );
  assert.equal(
    afterTextMove.textChannels.find((c) => c.id === 'tc-1')?.categoryId,
    undefined
  );

  // Reordering individual voice channels swaps only that channel's position
  const afterVoiceMove = moveVoiceChannel(afterTextMove, 'vc-2', {
    kind: 'voice',
    channelId: 'vc-1',
    position: 'before',
  });
  assert.deepEqual(
    afterVoiceMove.voiceChannels.map((v) => v.id),
    ['vc-2', 'vc-1', 'vc-chilling']
  );
});
