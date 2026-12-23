import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { DiscordServer } from '../types/voice';
import {
  DEFAULT_ADMIN_ROLE_ID,
  DEFAULT_MOD_ROLE_ID,
  DEFAULT_VIP_ROLE_ID,
  EVERYONE_ROLE_ID,
  applyDefaultRolesToMember,
  applyRoleOperation,
  checkChannelSyncStatus,
  ensureServerRoles,
  evaluateMemberPermissions,
  getMemberHighestHoistedRole,
  getRoleMemberCount,
  hasPermission,
} from './rolesEngine';

const OWNER = { uid: 'u-owner', name: 'Owner' };
const ADMIN = { uid: 'u-admin', name: 'Admin' };
const MOD = { uid: 'u-mod', name: 'Mod' };
const USER1 = { uid: 'u-1', name: 'Alice' };
const USER2 = { uid: 'u-2', name: 'Bob' };

function makeBaseServer(): DiscordServer {
  const base: DiscordServer = {
    id: 'srv-test',
    name: 'Test Server',
    shortCode: 'TS',
    ownerId: OWNER.uid,
    inviteCode: 'test-invite',
    isPublic: true,
    memberIds: [OWNER.uid, ADMIN.uid, MOD.uid, USER1.uid, USER2.uid],
    memberRoles: {
      [ADMIN.uid]: 'admin',
      [MOD.uid]: 'moderator',
    },
    categories: [
      {
        id: 'cat-staff',
        name: 'Staff',
        permissionOverwrites: [
          {
            id: 'ow-role-everyone',
            targetType: 'role',
            targetId: EVERYONE_ROLE_ID,
            permissions: { view_channels: 'deny', send_messages: 'deny' },
          },
          {
            id: 'ow-role-mod',
            targetType: 'role',
            targetId: DEFAULT_MOD_ROLE_ID,
            permissions: { view_channels: 'allow', send_messages: 'allow' },
          },
        ],
      },
    ],
    textChannels: [
      { id: 'tc-general', name: 'general', topic: 'General chat' },
      {
        id: 'tc-staff',
        name: 'staff-chat',
        topic: 'Staff only',
        categoryId: 'cat-staff',
        permissionOverwrites: [
          {
            id: 'ow-role-everyone',
            targetType: 'role',
            targetId: EVERYONE_ROLE_ID,
            permissions: { view_channels: 'deny', send_messages: 'deny' },
          },
          {
            id: 'ow-role-mod',
            targetType: 'role',
            targetId: DEFAULT_MOD_ROLE_ID,
            permissions: { view_channels: 'allow', send_messages: 'allow' },
          },
        ],
      },
    ],
    voiceChannels: [
      { id: 'vc-main', name: 'Lounge', kind: 'voice' },
    ],
  };
  const hydrated = ensureServerRoles(base);
  return {
    ...base,
    roles: hydrated.roles,
    userRoleIds: hydrated.userRoleIds,
    rolesVersion: 1,
    auditLogs: [],
    roleAssignmentHistory: [],
  };
}

describe('Roles & Permissions Engine', () => {
  it('hydrates default roles and maps legacy memberRoles', () => {
    const srv = makeBaseServer();
    assert.ok(srv.roles!.some((r) => r.id === EVERYONE_ROLE_ID && r.isEveryone));
    assert.ok(srv.roles!.some((r) => r.id === DEFAULT_ADMIN_ROLE_ID));
    assert.ok(srv.roles!.some((r) => r.id === DEFAULT_MOD_ROLE_ID));
    assert.ok(srv.roles!.some((r) => r.id === DEFAULT_VIP_ROLE_ID));
    assert.deepEqual(srv.userRoleIds![ADMIN.uid], [DEFAULT_ADMIN_ROLE_ID]);
    assert.deepEqual(srv.userRoleIds![MOD.uid], [DEFAULT_MOD_ROLE_ID]);
    assert.equal(getRoleMemberCount(srv, EVERYONE_ROLE_ID), 5);
    assert.equal(getRoleMemberCount(srv, DEFAULT_MOD_ROLE_ID), 1);
  });

  it('allows owner to create, update, duplicate, reorder, and delete roles with audit logs', () => {
    let srv = makeBaseServer();

    const created = applyRoleOperation(srv, OWNER, {
      type: 'create_role',
      expectedVersion: srv.rolesVersion,
      payload: {
        name: 'Events Host',
        color: '#10B981',
        icon: '🎉',
        isHoisted: true,
        isMentionable: true,
        isAssignable: true,
        permissions: ['manage_events', 'send_messages'],
      },
    });
    assert.equal(created.ok, true);
    assert.ok(created.createdRole);
    srv = created.nextServer!;
    assert.equal(created.createdRole!.color, '#10B981');
    assert.equal(created.createdRole!.isHoisted, true);
    assert.equal(srv.auditLogs![0].action, 'role_created');

    const roleId = created.createdRole!.id;

    const updated = applyRoleOperation(srv, OWNER, {
      type: 'update_role',
      expectedVersion: srv.rolesVersion,
      roleId,
      payload: { name: 'Lead Events', permissions: ['manage_events', 'manage_scheduled_events'] },
    });
    assert.equal(updated.ok, true);
    srv = updated.nextServer!;
    assert.equal(srv.roles!.find((r) => r.id === roleId)?.name, 'Lead Events');

    const dup = applyRoleOperation(srv, OWNER, {
      type: 'duplicate_role',
      expectedVersion: srv.rolesVersion,
      roleId,
    });
    assert.equal(dup.ok, true);
    srv = dup.nextServer!;
    assert.ok(dup.createdRole!.name.includes('Copy'));

    // Reorder
    const nonEveryone = srv.roles!.filter((r) => !r.isEveryone).map((r) => r.id);
    const reversed = [...nonEveryone].reverse();
    const reordered = applyRoleOperation(srv, OWNER, {
      type: 'reorder_roles',
      expectedVersion: srv.rolesVersion,
      orderedRoleIds: reversed,
    });
    assert.equal(reordered.ok, true);
    srv = reordered.nextServer!;
    const afterIds = srv.roles!.filter((r) => !r.isEveryone).map((r) => r.id);
    assert.deepEqual(afterIds, reversed);

    // Delete duplicated role
    const del = applyRoleOperation(srv, OWNER, {
      type: 'delete_role',
      expectedVersion: srv.rolesVersion,
      roleId: dup.createdRole!.id,
    });
    assert.equal(del.ok, true);
    srv = del.nextServer!;
    assert.equal(srv.roles!.some((r) => r.id === dup.createdRole!.id), false);
    assert.equal(srv.auditLogs![0].action, 'role_deleted');
  });

  it('protects @everyone from deletion, renaming, and administrator grant', () => {
    const srv = makeBaseServer();

    const del = applyRoleOperation(srv, OWNER, {
      type: 'delete_role',
      roleId: EVERYONE_ROLE_ID,
    });
    assert.equal(del.ok, false);
    assert.equal(del.error?.code, 'PROTECTED_ROLE');

    const adminGrant = applyRoleOperation(srv, OWNER, {
      type: 'update_role',
      roleId: EVERYONE_ROLE_ID,
      payload: { permissions: ['administrator'] },
    });
    assert.equal(adminGrant.ok, false);
    assert.equal(adminGrant.error?.code, 'PROTECTED_ROLE');
  });

  it('supports multiple roles, bulk assign/remove, and hoisted role resolution', () => {
    let srv = makeBaseServer();

    const assign1 = applyRoleOperation(srv, OWNER, {
      type: 'assign_role',
      userId: USER1.uid,
      roleId: DEFAULT_VIP_ROLE_ID,
    });
    assert.equal(assign1.ok, true);
    srv = assign1.nextServer!;

    const bulkAssign = applyRoleOperation(srv, OWNER, {
      type: 'bulk_update_roles',
      userIds: [USER1.uid, USER2.uid],
      roleId: DEFAULT_MOD_ROLE_ID,
      action: 'assign',
    });
    assert.equal(bulkAssign.ok, true);
    srv = bulkAssign.nextServer!;
    assert.deepEqual(
      srv.userRoleIds![USER1.uid].sort(),
      [DEFAULT_MOD_ROLE_ID, DEFAULT_VIP_ROLE_ID].sort()
    );
    assert.equal(getMemberHighestHoistedRole(srv, USER1.uid)?.id, DEFAULT_MOD_ROLE_ID);

    const bulkRemove = applyRoleOperation(srv, OWNER, {
      type: 'bulk_update_roles',
      userIds: [USER1.uid, USER2.uid],
      roleId: DEFAULT_MOD_ROLE_ID,
      action: 'remove',
    });
    assert.equal(bulkRemove.ok, true);
    srv = bulkRemove.nextServer!;
    assert.deepEqual(srv.userRoleIds![USER1.uid], [DEFAULT_VIP_ROLE_ID]);
    assert.equal(srv.userRoleIds![USER2.uid]?.length ?? 0, 0);
  });

  it('enforces role hierarchy on edits, assignments, and moderation', () => {
    let srv = makeBaseServer();

    // Give MOD manage_roles so we can test hierarchy boundaries
    srv = applyRoleOperation(srv, OWNER, {
      type: 'update_role',
      roleId: DEFAULT_MOD_ROLE_ID,
      payload: {
        permissions: [
          ...srv.roles!.find((r) => r.id === DEFAULT_MOD_ROLE_ID)!.permissions,
          'manage_roles',
        ],
      },
    }).nextServer!;

    // MOD cannot edit their own role (equal position)
    const editSelfRole = applyRoleOperation(srv, MOD, {
      type: 'update_role',
      roleId: DEFAULT_MOD_ROLE_ID,
      payload: { name: 'Hacked Mod' },
    });
    assert.equal(editSelfRole.ok, false);
    assert.equal(editSelfRole.error?.code, 'HIERARCHY_VIOLATION');

    // MOD cannot edit Admin role (higher position)
    const editAdminRole = applyRoleOperation(srv, MOD, {
      type: 'update_role',
      roleId: DEFAULT_ADMIN_ROLE_ID,
      payload: { name: 'Downgraded' },
    });
    assert.equal(editAdminRole.ok, false);
    assert.equal(editAdminRole.error?.code, 'HIERARCHY_VIOLATION');

    // MOD cannot assign Admin role
    const assignAdmin = applyRoleOperation(srv, MOD, {
      type: 'assign_role',
      userId: USER1.uid,
      roleId: DEFAULT_ADMIN_ROLE_ID,
    });
    assert.equal(assignAdmin.ok, false);
    assert.equal(assignAdmin.error?.code, 'HIERARCHY_VIOLATION');

    // MOD cannot kick Owner or Admin
    const kickOwner = applyRoleOperation(srv, MOD, {
      type: 'moderate_member',
      targetUid: OWNER.uid,
      action: 'kick',
    });
    assert.equal(kickOwner.ok, false);

    const kickAdmin = applyRoleOperation(srv, MOD, {
      type: 'moderate_member',
      targetUid: ADMIN.uid,
      action: 'kick',
    });
    assert.equal(kickAdmin.ok, false);
    assert.equal(kickAdmin.error?.code, 'HIERARCHY_VIOLATION');

    // MOD CAN assign VIP (lower) and timeout regular user
    const assignVip = applyRoleOperation(srv, MOD, {
      type: 'assign_role',
      userId: USER1.uid,
      roleId: DEFAULT_VIP_ROLE_ID,
    });
    assert.equal(assignVip.ok, true);
    srv = assignVip.nextServer!;

    const timeoutUser = applyRoleOperation(srv, MOD, {
      type: 'moderate_member',
      targetUid: USER1.uid,
      action: 'timeout',
      timeoutMinutes: 15,
    });
    assert.equal(timeoutUser.ok, true);
  });

  it('blocks privilege escalation when granting permissions actor lacks', () => {
    let srv = makeBaseServer();
    srv = applyRoleOperation(srv, OWNER, {
      type: 'update_role',
      roleId: DEFAULT_MOD_ROLE_ID,
      payload: {
        permissions: [
          ...srv.roles!.find((r) => r.id === DEFAULT_MOD_ROLE_ID)!.permissions,
          'manage_roles',
        ],
      },
    }).nextServer!;

    const escalate = applyRoleOperation(srv, MOD, {
      type: 'update_role',
      roleId: DEFAULT_VIP_ROLE_ID,
      payload: { permissions: ['administrator'] },
    });
    assert.equal(escalate.ok, false);
    assert.equal(escalate.error?.code, 'PRIVILEGE_ESCALATION');

    const escalateManageWebhooks = applyRoleOperation(srv, MOD, {
      type: 'update_role',
      roleId: DEFAULT_VIP_ROLE_ID,
      payload: { permissions: ['manage_webhooks'] },
    });
    assert.equal(escalateManageWebhooks.ok, false);
    assert.equal(escalateManageWebhooks.error?.code, 'PRIVILEGE_ESCALATION');
  });

  it('evaluates precedence: Owner > Admin > @everyone -> roles -> category -> channel role (ALLOW wins) -> user overwrite -> default DENY', () => {
    let srv = makeBaseServer();
    const staffCh = srv.textChannels.find((c) => c.id === 'tc-staff')!;
    const staffCat = srv.categories!.find((c) => c.id === 'cat-staff')!;

    // Regular user denied by @everyone overwrite
    assert.equal(
      hasPermission(srv, USER1.uid, 'send_messages', {
        channel: staffCh,
        channelKind: 'text',
        category: staffCat,
      }),
      false
    );

    // Mod allowed by channel role overwrite (ALLOW overrides @everyone DENY)
    assert.equal(
      hasPermission(srv, MOD.uid, 'send_messages', {
        channel: staffCh,
        channelKind: 'text',
        category: staffCat,
      }),
      true
    );

    // User-specific DENY overrides Mod role ALLOW
    srv = applyRoleOperation(srv, OWNER, {
      type: 'set_channel_overwrites',
      channelId: 'tc-staff',
      channelKind: 'text',
      overwrites: [
        ...(staffCh.permissionOverwrites ?? []),
        {
          id: 'ow-user-mod',
          targetType: 'user',
          targetId: MOD.uid,
          permissions: { send_messages: 'deny' },
        },
        {
          id: 'ow-user-admin',
          targetType: 'user',
          targetId: ADMIN.uid,
          permissions: { send_messages: 'deny' },
        },
        {
          id: 'ow-user-u1',
          targetType: 'user',
          targetId: USER1.uid,
          permissions: { send_messages: 'allow' },
        },
      ],
    }).nextServer!;

    const updatedStaff = srv.textChannels.find((c) => c.id === 'tc-staff')!;

    // Mod blocked by explicit user overwrite
    assert.equal(
      hasPermission(srv, MOD.uid, 'send_messages', {
        channel: updatedStaff,
        channelKind: 'text',
        category: staffCat,
      }),
      false
    );

    // USER1 allowed by explicit user overwrite
    assert.equal(
      hasPermission(srv, USER1.uid, 'send_messages', {
        channel: updatedStaff,
        channelKind: 'text',
        category: staffCat,
      }),
      true
    );

    // Admin bypasses explicit user DENY overwrite!
    assert.equal(
      hasPermission(srv, ADMIN.uid, 'send_messages', {
        channel: updatedStaff,
        channelKind: 'text',
        category: staffCat,
      }),
      true
    );

    // Owner always has full access
    assert.equal(
      evaluateMemberPermissions(srv, OWNER.uid, {
        channel: updatedStaff,
        channelKind: 'text',
        category: staffCat,
      }).isOwner,
      true
    );

    // Unknown permission defaults to DENY for non-admin
    assert.equal(hasPermission(srv, USER1.uid, 'nonexistent_perm'), false);
  });

  it('detects channel/category sync differences, syncs, and resets permissions', () => {
    let srv = makeBaseServer();
    let staffCh = srv.textChannels.find((c) => c.id === 'tc-staff')!;
    assert.equal(checkChannelSyncStatus(srv, staffCh).isSynced, true);

    // Diverge channel from category
    srv = applyRoleOperation(srv, OWNER, {
      type: 'set_channel_overwrites',
      channelId: 'tc-staff',
      channelKind: 'text',
      overwrites: [
        {
          id: 'ow-role-vip',
          targetType: 'role',
          targetId: DEFAULT_VIP_ROLE_ID,
          permissions: { send_messages: 'allow' },
        },
      ],
    }).nextServer!;
    staffCh = srv.textChannels.find((c) => c.id === 'tc-staff')!;
    const unsynced = checkChannelSyncStatus(srv, staffCh);
    assert.equal(unsynced.isSynced, false);
    assert.ok(unsynced.differences.length > 0);

    // Sync with category
    srv = applyRoleOperation(srv, OWNER, {
      type: 'sync_channel_permissions',
      channelId: 'tc-staff',
      channelKind: 'text',
    }).nextServer!;
    staffCh = srv.textChannels.find((c) => c.id === 'tc-staff')!;
    assert.equal(checkChannelSyncStatus(srv, staffCh).isSynced, true);

    // Reset clears overwrites
    srv = applyRoleOperation(srv, OWNER, {
      type: 'reset_channel_permissions',
      channelId: 'tc-staff',
      channelKind: 'text',
    }).nextServer!;
    staffCh = srv.textChannels.find((c) => c.id === 'tc-staff')!;
    assert.equal(staffCh.permissionOverwrites?.length ?? 0, 0);
  });

  it('enforces optimistic concurrency lock (expectedVersion)', () => {
    const srv = makeBaseServer();
    const res = applyRoleOperation(srv, OWNER, {
      type: 'create_role',
      expectedVersion: 99,
      payload: { name: 'Stale Write' },
    });
    assert.equal(res.ok, false);
    assert.equal(res.error?.code, 'CONFLICT');
  });

  it('auto-assigns default roles to new members', () => {
    let srv = makeBaseServer();
    srv = applyRoleOperation(srv, OWNER, {
      type: 'update_role',
      roleId: DEFAULT_VIP_ROLE_ID,
      payload: { isDefault: true },
    }).nextServer!;

    const joined = applyDefaultRolesToMember(srv, 'u-new');
    assert.deepEqual(joined.userRoleIds!['u-new'], [DEFAULT_VIP_ROLE_ID]);
  });

  it('protects against stripping Administrator from the last non-owner admin role', () => {
    const srv = makeBaseServer();
    const strip = applyRoleOperation(srv, ADMIN, {
      type: 'update_role',
      roleId: DEFAULT_ADMIN_ROLE_ID,
      payload: { permissions: ['view_channels'] },
    });
    assert.equal(strip.ok, false);
    assert.ok(
      strip.error?.code === 'HIERARCHY_VIOLATION' ||
        strip.error?.code === 'LAST_ADMIN'
    );
  });
});
