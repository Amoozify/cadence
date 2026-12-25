import assert from 'node:assert/strict';
import test from 'node:test';
import type { MusicMixCard, MusicTrack } from './musicDeckEngine.ts';
import {
  buildPersonalizedShelves,
  type MusicTasteProfile,
} from './musicTasteEngine.ts';

function makeTrack(
  id: string,
  title: string,
  artist: string,
  genre: string,
  artworkUrl: string
): MusicTrack {
  return {
    id,
    title,
    artist,
    genre,
    album: 'Test Album',
    artworkUrl,
    streamUrl: `https://example.com/${id}.mp3`,
    source: 'audius',
    durationSec: 180,
    isLive: false,
  };
}

const SAMPLE_POOL: MusicTrack[] = [
  makeTrack('t1', 'Midnight Echo', 'Nova', 'R&B/Soul', 'https://img/1.jpg'),
  makeTrack('t2', 'Velvet Rain', 'Luma', 'R&B/Soul', 'https://img/2.jpg'),
  makeTrack('t3', 'Neon Pulse', 'ZeddX', 'Electronic', 'https://img/3.jpg'),
  makeTrack('t4', 'Cyber Drift', 'Kairo', 'Electronic', 'https://img/4.jpg'),
  makeTrack('t5', 'Starlight Pop', 'Mina', 'Pop', 'https://img/5.jpg'),
  makeTrack('t6', 'Golden Hour', 'Sora', 'Pop', 'https://img/6.jpg'),
  makeTrack('t7', 'City Flow', 'Rico', 'Hip-Hop', 'https://img/7.jpg'),
  makeTrack('t8', 'Street Crown', 'Vex', 'Hip-Hop', 'https://img/8.jpg'),
  makeTrack('t9', 'Desert Riff', 'Atlas', 'Rock', 'https://img/9.jpg'),
  makeTrack('t10', 'Cloud Guitar', 'Dune', 'Rock', 'https://img/10.jpg'),
  makeTrack('t11', 'Warm Coffee', 'Breeze', 'Lo-Fi', 'https://img/11.jpg'),
  makeTrack('t12', 'Rainy Study', 'Mochi', 'Lo-Fi', 'https://img/12.jpg'),
];

const BASE_DAILY: MusicMixCard[] = [
  {
    id: 'base_rnb',
    number: '01',
    title: 'Daily Mix 01',
    subtitle: 'R&B/Soul',
    accent: '#22D3EE',
    coverUrl: 'https://img/1.jpg',
    query: 'R&B/Soul',
    kind: 'daily',
    tracks: SAMPLE_POOL.slice(0, 2),
  },
  {
    id: 'base_pop',
    number: '02',
    title: 'Daily Mix 02',
    subtitle: 'Pop',
    accent: '#FF6B9E',
    coverUrl: 'https://img/5.jpg',
    query: 'Pop',
    kind: 'daily',
    tracks: SAMPLE_POOL.slice(4, 6),
  },
  {
    id: 'base_hip',
    number: '03',
    title: 'Daily Mix 03',
    subtitle: 'Hip-Hop',
    accent: '#FDE047',
    coverUrl: 'https://img/7.jpg',
    query: 'Hip-Hop',
    kind: 'daily',
    tracks: SAMPLE_POOL.slice(6, 8),
  },
  {
    id: 'base_elec',
    number: '04',
    title: 'Daily Mix 04',
    subtitle: 'Electronic',
    accent: '#FF9F68',
    coverUrl: 'https://img/3.jpg',
    query: 'Electronic',
    kind: 'daily',
    tracks: SAMPLE_POOL.slice(2, 4),
  },
];

function emptyProfile(overrides: Partial<MusicTasteProfile> = {}): MusicTasteProfile {
  return {
    hasTasteData: false,
    hasFavoriteArtists: false,
    totalSignals: 0,
    totalCompleted: 0,
    topArtists: [],
    topGenres: [],
    followedKeys: new Set<string>(),
    recentSearches: [],
    recentTracks: [],
    skippedTrackIds: [],
    ...overrides,
  };
}

test('different userSeeds generate distinct Daily Mix orders/covers even with zero history', () => {
  const fixedNow = new Date('2026-12-25T10:00:00Z');
  const signatures = new Set<string>();
  for (const uid of ['alice_01', 'bob_99', 'charlie_42', 'dina_7', 'reza_x']) {
    const res = buildPersonalizedShelves(
      BASE_DAILY,
      [],
      [],
      SAMPLE_POOL,
      emptyProfile(),
      { userSeed: uid, now: fixedNow }
    );
    assert.ok(res.dailyMixes.length >= 4);
    const sig = res.dailyMixes.map((m) => `${m.title}:${m.tracks[0]?.id}`).join('|');
    signatures.add(sig);
  }
  assert.ok(signatures.size >= 3, `Expected varied mixes across users, got ${signatures.size}`);
});

test('refreshNonce rotates Daily Mix lineup for the same user on the same day', () => {
  const fixedNow = new Date('2026-12-25T14:00:00Z');
  const sigs = new Set<string>();
  for (let nonce = 0; nonce < 5; nonce += 1) {
    const res = buildPersonalizedShelves(
      BASE_DAILY,
      [],
      [],
      SAMPLE_POOL,
      emptyProfile(),
      { userSeed: 'same_user', refreshNonce: nonce, now: fixedNow }
    );
    sigs.add(res.dailyMixes.map((m) => `${m.title}:${m.tracks[0]?.id}`).join('|'));
  }
  assert.ok(sigs.size >= 3, `Expected refreshNonce to rotate mixes, got ${sigs.size}`);
});

test('skipped tracks are excluded from Daily Mixes and personal taste drives top cards', () => {
  const fixedNow = new Date('2026-12-25T20:00:00Z');
  const liked = [SAMPLE_POOL[8], SAMPLE_POOL[9]]; // Rock tracks
  const profile = emptyProfile({
    hasTasteData: true,
    hasFavoriteArtists: true,
    totalSignals: 8,
    topArtists: [
      {
        name: 'Atlas',
        key: 'atlas',
        score: 20,
        plays: 4,
        likes: 2,
        shares: 0,
        followed: true,
        coverUrl: 'https://img/9.jpg',
        accent: '#48E58B',
        tracks: [SAMPLE_POOL[8]],
      },
    ],
    topGenres: [
      { genre: 'Rock', key: 'rock', score: 15, sharePct: 70, plays: 5, likes: 2 },
      { genre: 'Lo-Fi', key: 'lofi', score: 6, sharePct: 30, plays: 2, likes: 0 },
    ],
    recentTracks: liked,
    skippedTrackIds: ['t1', 't3'],
  });

  const res = buildPersonalizedShelves(
    BASE_DAILY,
    [],
    [],
    SAMPLE_POOL,
    profile,
    { userSeed: 'rock_fan', likedTracks: liked, now: fixedNow }
  );

  const allDailyIds = res.dailyMixes.flatMap((m) => m.tracks.map((t) => t.id));
  assert.ok(!allDailyIds.includes('t1'), 'Expected skipped track t1 to be excluded');
  assert.ok(!allDailyIds.includes('t3'), 'Expected skipped track t3 to be excluded');
  assert.ok(
    res.dailyMixes.some((m) => m.title.includes('Atlas') || m.title.includes('Rock')),
    'Expected personalized artist/genre mix card to appear'
  );
  assert.equal(res.favoriteArtists[0]?.title, 'Atlas');
});
