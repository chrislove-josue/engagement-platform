import type { EventType, Role, SubmissionStatus } from '@engagement/shared';

import type { BadgeTone, IconName } from './ui';

export const ROLE_LABELS: Record<Role, string> = {
  membre: 'Membre',
  validateur: 'Validateur',
  leader: "Leader d'équipe",
  responsable: 'Responsable général',
  admin: 'Administrateur',
};

export const STATUS_META: Record<
  SubmissionStatus,
  { label: string; tone: BadgeTone; icon: IconName }
> = {
  en_attente: { label: 'En attente', tone: 'pending', icon: 'time-outline' },
  valide: { label: 'Validée', tone: 'success', icon: 'checkmark-circle-outline' },
  rejete: { label: 'Rejetée', tone: 'danger', icon: 'close-circle-outline' },
};

export const EVENT_META: Record<EventType, { label: string; icon: IconName }> = {
  programme: { label: 'Programme', icon: 'calendar-outline' },
  reunion: { label: 'Réunion', icon: 'people-outline' },
  mobilisation: { label: 'Mobilisation', icon: 'megaphone-outline' },
  evangelisation: { label: 'Évangélisation', icon: 'sparkles-outline' },
  autre: { label: 'Autre', icon: 'ellipsis-horizontal-circle-outline' },
};

export const EVENT_TYPES: EventType[] = [
  'programme',
  'reunion',
  'mobilisation',
  'evangelisation',
  'autre',
];

const ACTIVITY_ICONS: Record<string, IconName> = {
  rapport: 'document-text-outline',
  programme: 'calendar-outline',
  reunion: 'people-outline',
  mobilisation: 'megaphone-outline',
  evangelisation: 'sparkles-outline',
};

export function activityIcon(typeId: string): IconName {
  return ACTIVITY_ICONS[typeId] ?? 'leaf-outline';
}

