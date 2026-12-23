import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ModeProposal,
  WorldLobbyMember,
  getModeProposalStatus,
  getPartyStartState,
  sortPartyMembers,
} from './voskWorldNet';

function makeMember(overrides: Partial<WorldLobbyMember> & { uid: string; joinedAt: number }): WorldLobbyMember {
  return {
    displayName: overrides.uid,
    username: overrides.uid,
    avatar: '',
    inWorld: false,
    isReady: false,
    isMuted: false,
    isSpeaking: false,
    ...overrides,
  };
}

test('sortPartyMembers deduplicates by uid and keeps earliest joinedAt', () => {
  const sorted = sortPartyMembers([
    makeMember({ uid: 'bob', joinedAt: 200, isReady: false }),
    makeMember({ uid: 'alice', joinedAt: 500, isReady: true }),
    makeMember({ uid: 'alice', joinedAt: 100, isReady: false }),
    makeMember({ uid: 'bob', joinedAt: 900, isReady: true }),
  ]);

  assert.equal(sorted.length, 2);
  assert.equal(sorted[0].uid, 'alice');
  assert.equal(sorted[0].joinedAt, 100);
  assert.equal(sorted[0].isReady, true);
  assert.equal(sorted[1].uid, 'bob');
  assert.equal(sorted[1].joinedAt, 200);
  assert.equal(sorted[1].isReady, true);
});

test('sortPartyMembers breaks identical joinedAt ties deterministically by uid', () => {
  const a = sortPartyMembers([
    makeMember({ uid: 'zoe', joinedAt: 1000 }),
    makeMember({ uid: 'amy', joinedAt: 1000 }),
  ]);
  const b = sortPartyMembers([
    makeMember({ uid: 'amy', joinedAt: 1000 }),
    makeMember({ uid: 'zoe', joinedAt: 1000 }),
  ]);
  assert.deepEqual(a.map((m) => m.uid), ['amy', 'zoe']);
  assert.deepEqual(b.map((m) => m.uid), ['amy', 'zoe']);
});

test('getPartyStartState enforces solo ready gate before host can start', () => {
  const notReady = getPartyStartState([makeMember({ uid: 'host', joinedAt: 10, isReady: false })], 'host');
  assert.equal(notReady.isHost, true);
  assert.equal(notReady.allReady, false);
  assert.equal(notReady.canStart, false);

  const ready = getPartyStartState([makeMember({ uid: 'host', joinedAt: 10, isReady: true })], 'host');
  assert.equal(ready.isHost, true);
  assert.equal(ready.allReady, true);
  assert.equal(ready.canStart, true);
});

test('getPartyStartState requires both members ready and restricts start to party leader', () => {
  const oneReady = [
    makeMember({ uid: 'leader', joinedAt: 10, isReady: true }),
    makeMember({ uid: 'guest', joinedAt: 20, isReady: false }),
  ];
  const leaderViewPartial = getPartyStartState(oneReady, 'leader');
  assert.equal(leaderViewPartial.hostUid, 'leader');
  assert.equal(leaderViewPartial.isHost, true);
  assert.equal(leaderViewPartial.readyCount, 1);
  assert.equal(leaderViewPartial.totalCount, 2);
  assert.equal(leaderViewPartial.allReady, false);
  assert.equal(leaderViewPartial.canStart, false);

  const bothReady = [
    makeMember({ uid: 'guest', joinedAt: 20, isReady: true }),
    makeMember({ uid: 'leader', joinedAt: 10, isReady: true }),
  ];
  const leaderViewReady = getPartyStartState(bothReady, 'leader');
  assert.equal(leaderViewReady.hostUid, 'leader');
  assert.equal(leaderViewReady.isHost, true);
  assert.equal(leaderViewReady.allReady, true);
  assert.equal(leaderViewReady.canStart, true);

  const guestViewReady = getPartyStartState(bothReady, 'guest');
  assert.equal(guestViewReady.hostUid, 'leader');
  assert.equal(guestViewReady.isHost, false);
  assert.equal(guestViewReady.allReady, true);
  assert.equal(guestViewReady.canStart, false);
});

test('getModeProposalStatus requires all party members to ready up before launching a mode', () => {
  const squad = [
    makeMember({ uid: 'p1', displayName: 'Ali', joinedAt: 10 }),
    makeMember({ uid: 'p2', displayName: 'Sara', joinedAt: 20 }),
  ];
  const partial: ModeProposal = {
    id: 'prop-1',
    mode: 'cityrp',
    proposerUid: 'p1',
    proposerName: 'Ali',
    readyUids: ['p1'],
    createdAt: 100,
  };
  const s1 = getModeProposalStatus(partial, squad, 'p2');
  assert.equal(s1.totalCount, 2);
  assert.equal(s1.readyCount, 1);
  assert.equal(s1.allReady, false);
  assert.equal(s1.selfReady, false);
  assert.deepEqual(s1.missingNames, ['Sara']);

  const done: ModeProposal = { ...partial, readyUids: ['p1', 'p2'] };
  const s2 = getModeProposalStatus(done, squad, 'p2');
  assert.equal(s2.allReady, true);
  assert.equal(s2.selfReady, true);
  assert.deepEqual(s2.missingNames, []);
});
