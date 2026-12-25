import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeSyncedPosition,
  generateMediaRoomCode,
  sanitizeMediaRoomCode,
  sortMediaPartyMembers,
} from './mediaPartyNet';

test('sanitizeMediaRoomCode cleans invalid characters and provides fallback', () => {
  assert.equal(sanitizeMediaRoomCode('mus-ab 12!', 'music'), 'MUS-AB12');
  assert.equal(sanitizeMediaRoomCode('   ', 'music'), 'MUS-ROOM01');
  assert.equal(sanitizeMediaRoomCode('   ', 'movie'), 'MOV-ROOM01');
  assert.equal(sanitizeMediaRoomCode('abcdefghijklmnopqrst', 'movie').length, 14);
});

test('generateMediaRoomCode uses kind-specific prefix', () => {
  assert.match(generateMediaRoomCode('music'), /^MUS-[A-Z2-9]{6}$/);
  assert.match(generateMediaRoomCode('movie'), /^MOV-[A-Z2-9]{6}$/);
});

test('computeSyncedPosition projects forward when playing and clamps to duration', () => {
  assert.equal(computeSyncedPosition(40, false, 1000, 6000, 200), 40);
  assert.equal(computeSyncedPosition(40, true, 1000, 6000, 200), 45);
  assert.equal(computeSyncedPosition(198, true, 1000, 10000, 200), 200);
  assert.equal(computeSyncedPosition(-5, true, 5000, 2000), 0);
});

test('sortMediaPartyMembers deduplicates by uid and keeps earliest join time', () => {
  const members = sortMediaPartyMembers([
    { uid: 'b', displayName: 'Sara', username: 'sara', avatar: '', joinedAt: 200 },
    { uid: 'a', displayName: 'Ali', username: 'ali', avatar: '', joinedAt: 150 },
    { uid: 'a', displayName: 'Ali Updated', username: 'ali', avatar: '', joinedAt: 300 },
  ]);
  assert.equal(members.length, 2);
  assert.equal(members[0].uid, 'a');
  assert.equal(members[0].joinedAt, 150);
  assert.equal(members[0].displayName, 'Ali Updated');
  assert.equal(members[1].uid, 'b');
});
