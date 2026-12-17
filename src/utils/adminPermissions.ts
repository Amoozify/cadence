import { HubRole } from '../types/voice';

export const OWNER_EMAIL = 'forverlaster@gmail.com';

export function isOwnerEmail(email?: string | null): boolean {
  if (!email) return false;
  return email.trim().toLowerCase() === OWNER_EMAIL;
}

export function isHubPrivilegedRole(role?: HubRole | null): boolean {
  return role === 'owner' || role === 'manager';
}

export function resolveHubRole(params: {
  email?: string | null;
  explicitRole?: HubRole | string | null;
  isOwnerFlag?: boolean;
}): HubRole {
  if (isOwnerEmail(params.email)) return 'owner';
  if (params.explicitRole === 'owner') return 'owner';
  if (params.explicitRole === 'manager') return 'manager';
  if (params.isOwnerFlag) return 'owner';
  return 'member';
}

export function isOwnerAccount(params: {
  email?: string | null;
  isOwnerFlag?: boolean;
  explicitRole?: HubRole | string | null;
}): boolean {
  return resolveHubRole(params) === 'owner';
}
