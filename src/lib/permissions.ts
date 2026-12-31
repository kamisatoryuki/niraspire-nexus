import type { Role } from '../types/nexus';

export type Permission =
  | 'org:manage'
  | 'members:manage'
  | 'crm:write'
  | 'projects:write'
  | 'finance:read'
  | 'finance:write'
  | 'ai:approve'
  | 'knowledge:write'
  | 'engineering:write'
  | 'qa:write'
  | 'research:write'
  | 'learning:write'
  | 'world_logic:write'
  | 'workspace:post';

export const ROLE_PERMISSIONS: Record<Role, Permission[]> = {
  owner: [
    'org:manage', 'members:manage', 'crm:write', 'projects:write',
    'finance:read', 'finance:write', 'ai:approve', 'knowledge:write',
    'engineering:write', 'qa:write', 'research:write', 'learning:write',
    'world_logic:write', 'workspace:post',
  ],
  admin: [
    'org:manage', 'members:manage', 'crm:write', 'projects:write',
    'finance:read', 'finance:write', 'ai:approve', 'knowledge:write',
    'engineering:write', 'qa:write', 'research:write', 'learning:write',
    'world_logic:write', 'workspace:post',
  ],
  finance_manager: [
    'crm:write', 'finance:read', 'finance:write', 'knowledge:write',
    'learning:write', 'workspace:post',
  ],
  project_lead: [
    'crm:write', 'projects:write', 'finance:read', 'ai:approve',
    'knowledge:write', 'engineering:write', 'qa:write', 'research:write',
    'learning:write', 'world_logic:write', 'workspace:post',
  ],
  engineer: [
    'projects:write', 'knowledge:write', 'engineering:write', 'qa:write',
    'research:write', 'learning:write', 'world_logic:write', 'workspace:post',
  ],
  qa_engineer: [
    'projects:write', 'knowledge:write', 'qa:write', 'learning:write',
    'world_logic:write', 'workspace:post',
  ],
  researcher: [
    'knowledge:write', 'research:write', 'learning:write', 'world_logic:write',
    'workspace:post',
  ],
  member: [
    'knowledge:write', 'learning:write', 'world_logic:write', 'workspace:post',
  ],
};

export function hasPermission(role: Role, permission: Permission): boolean {
  return ROLE_PERMISSIONS[role]?.includes(permission) ?? false;
}

export const ROLE_LABELS: Record<Role, { en: string; id: string }> = {
  owner: { en: 'Owner', id: 'Pemilik' },
  admin: { en: 'Admin', id: 'Admin' },
  finance_manager: { en: 'Finance Manager', id: 'Manajer Keuangan' },
  project_lead: { en: 'Project Lead', id: 'Pimpinan Proyek' },
  engineer: { en: 'Engineer', id: 'Engineer' },
  qa_engineer: { en: 'QA Engineer', id: 'QA Engineer' },
  researcher: { en: 'Researcher', id: 'Peneliti' },
  member: { en: 'Member', id: 'Anggota' },
};
