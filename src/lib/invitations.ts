import type { OrgInvitation, Role } from '../types/nexus.js';

export const INVITABLE_ROLES: readonly Role[] = [
  'admin',
  'finance_manager',
  'project_lead',
  'engineer',
  'qa_engineer',
  'researcher',
  'member',
];

const ID_PATTERN = /^[a-zA-Z0-9_-]{1,128}$/;

export function isInvitableRole(role: Role): boolean {
  return INVITABLE_ROLES.includes(role);
}

export function buildInvitationUrl(origin: string, orgId: string, inviteId: string): string {
  const url = new URL(origin);
  url.search = '';
  url.searchParams.set('inviteOrg', orgId);
  url.searchParams.set('inviteId', inviteId);
  return url.toString();
}

export interface PendingInviteParams {
  orgId: string;
  inviteId: string;
}

export function parseInvitationParams(search: string): PendingInviteParams | null {
  const params = new URLSearchParams(search);
  const orgId = params.get('inviteOrg')?.trim() || '';
  const inviteId = params.get('inviteId')?.trim() || '';
  if (!ID_PATTERN.test(orgId) || !ID_PATTERN.test(inviteId)) {
    return null;
  }
  return { orgId, inviteId };
}

export function isInvitationExpired(expiresAt: string, nowMs = Date.now()): boolean {
  const parsed = Date.parse(expiresAt);
  if (!Number.isFinite(parsed)) return true;
  return parsed <= nowMs;
}

export interface InvitationValidationResult {
  valid: boolean;
  error?: string;
}

export function validateInvitationForUser(
  invite: OrgInvitation | null,
  userEmail: string | null | undefined,
  emailVerified: boolean,
  nowMs = Date.now()
): InvitationValidationResult {
  if (!invite) {
    return { valid: false, error: 'Invitation not found or inaccessible for your account.' };
  }
  if (!emailVerified) {
    return { valid: false, error: 'Your email address must be verified before accepting an invitation.' };
  }
  if (!userEmail) {
    return { valid: false, error: 'Authenticated account does not provide an email address.' };
  }
  if (invite.email.trim().toLowerCase() !== userEmail.trim().toLowerCase()) {
    return {
      valid: false,
      error: `This invitation was issued for a different email address (${invite.email}). Sign in with the invited account.`,
    };
  }
  if (invite.status === 'accepted') {
    return { valid: false, error: 'This invitation has already been accepted and cannot be reused.' };
  }
  if (invite.status === 'revoked') {
    return { valid: false, error: 'This invitation has been revoked by an organization administrator.' };
  }
  if (invite.status !== 'pending') {
    return { valid: false, error: `Invitation status "${invite.status}" is not eligible for acceptance.` };
  }
  if (!isInvitableRole(invite.role)) {
    return { valid: false, error: `Invitation assigns an unpermitted role ("${invite.role}").` };
  }
  if (isInvitationExpired(invite.expiresAt, nowMs)) {
    return { valid: false, error: 'This invitation has expired. Request a new link from an administrator.' };
  }
  return { valid: true };
}
