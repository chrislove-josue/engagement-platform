export interface Level {
  key: string;
  label: string;
  /** Seuil minimum (inclus). */
  min: number;
  /** Seuil maximum (inclus), null pour le dernier niveau. */
  max: number | null;
  color: string;
}

/** Niveaux de reconnaissance â€” se calcule depuis totalPoints, sans stockage. */
export const LEVELS: readonly Level[] = [
  { key: 'semeur', label: 'Semeur', min: 0, max: 49, color: '#4C9A6A' },
  { key: 'serviteur', label: 'Serviteur', min: 50, max: 149, color: '#2F4BA2' },
  { key: 'ouvrier', label: 'Ouvrier', min: 150, max: 349, color: '#1B2A5C' },
  { key: 'ambassadeur', label: 'Ambassadeur', min: 350, max: null, color: '#E0A526' },
] as const;

export function levelForPoints(points: number): Level {
  const safe = Number.isFinite(points) ? Math.max(0, points) : 0;
  let current = LEVELS[0]!;
  for (const level of LEVELS) {
    if (safe >= level.min) current = level;
  }
  return current;
}

export function nextLevel(points: number): Level | null {
  const current = levelForPoints(points);
  const index = LEVELS.findIndex((level) => level.key === current.key);
  return LEVELS[index + 1] ?? null;
}

/** Progression (0 Ã  1) vers le niveau suivant, 1 pour le niveau maximum. */
export function levelProgress(points: number): number {
  const current = levelForPoints(points);
  const next = nextLevel(points);
  if (!next) return 1;
  const span = next.min - current.min;
  if (span <= 0) return 1;
  return Math.min(1, Math.max(0, (points - current.min) / span));
}

/** Nombre de points restants avant le niveau suivant (0 si maximum). */
export function pointsToNextLevel(points: number): number {
  const next = nextLevel(points);
  if (!next) return 0;
  return Math.max(0, next.min - points);
}
