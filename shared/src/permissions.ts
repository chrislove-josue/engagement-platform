import type { Role } from './types';

/** Rôles disponibles, dans l'ordre affiché dans les interfaces. */
export const ROLES: readonly Role[] = ['membre', 'validateur', 'leader', 'admin'];

/** L'administrateur est le seul à pouvoir créer des leaders. */
export function isAdmin(role: Role | string | null | undefined): boolean {
  return role === 'admin';
}

/** Peut valider/rejeter des déclarations (dans son groupe, sauf admin). */
export function canValidate(role: Role | string | null | undefined): boolean {
  return role === 'validateur' || role === 'leader' || role === 'admin';
}

/** Doit appartenir à un groupe pour valider ou créer un événement. */
export function needsGroupForValidation(role: Role | string | null | undefined): boolean {
  return role === 'validateur' || role === 'leader';
}

/** Peut créer des événements. */
export function canCreateEvent(role: Role | string | null | undefined): boolean {
  return canValidate(role);
}

/** Peut créer et modifier des événements (portée limitée au groupe, sauf admin). */
export function canManageEvents(role: Role | string | null | undefined): boolean {
  return canValidate(role);
}

/** Peut gérer les membres : leader dans son groupe, admin partout. */
export function canManageMembers(role: Role | string | null | undefined): boolean {
  return role === 'leader' || role === 'admin';
}

/** Peut changer les rôles (réservé à l'admin). */
export function canChangeRole(role: Role | string | null | undefined): boolean {
  return isAdmin(role);
}

/** Peut créer un compte leader (réservé à l'admin). */
export function canCreateLeader(role: Role | string | null | undefined): boolean {
  return isAdmin(role);
}

/** Peut gérer les barèmes d'activité (réservé à l'admin). */
export function canManageActivityTypes(role: Role | string | null | undefined): boolean {
  return isAdmin(role);
}

/** Peut voir et gérer tous les groupes (réservé à l'admin). */
export function canManageAllGroups(role: Role | string | null | undefined): boolean {
  return isAdmin(role);
}

/** Un leader peut créer son équipe seulement s'il n'a pas encore de groupe. */
export function canCreateOwnGroup(role: Role | string | null | undefined, groupId: string | null): boolean {
  return role === 'leader' && !groupId;
}
