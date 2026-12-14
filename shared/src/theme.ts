/**
 * Charte graphique de la plateforme.
 * Source unique de vérité : l'application mobile l'importe directement et le
 * site vitrine la reprend via `npm run theme:sync` (site/src/styles/theme.generated.css).
 */
export const colors = {
  primary: '#1B2A5C',
  primaryLight: '#2F4BA2',
  accent: '#E0A526',
  background: '#FAF8F3',
  surface: '#FFFFFF',
  text: '#1F2430',
  textMuted: '#5B6275',
  border: '#E4E1D8',
  success: '#2E8B57',
  pending: '#D97706',
  danger: '#C0392B',
  // Mode sombre (optionnel)
  night: '#0F1630',
  nightSurface: '#18214A',
  nightText: '#F2F0EA',
} as const;

export const radius = {
  card: 12,
  pill: 999,
} as const;

/** Grille d'espacement de 8 px. */
export const spacing = (n: number) => n * 8;

export const fontSize = {
  screenTitle: 24,
  subtitle: 18,
  body: 16,
  caption: 13,
  points: 40,
} as const;

export const fonts = {
  display: 'Poppins',
  body: 'Inter',
} as const;
