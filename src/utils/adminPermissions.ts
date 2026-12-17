export const OWNER_EMAIL = 'forverlaster@gmail.com';

export function isOwnerEmail(email?: string | null): boolean {
  if (!email) return false;
  return email.trim().toLowerCase() === OWNER_EMAIL;
}

export function isOwnerAccount(params: {
  email?: string | null;
  isOwnerFlag?: boolean;
}): boolean {
  return Boolean(params.isOwnerFlag) || isOwnerEmail(params.email);
}
