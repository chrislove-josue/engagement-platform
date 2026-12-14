#!/usr/bin/env node
/**
 * Génère site/src/styles/theme.generated.css à partir de shared/src/theme.ts.
 * Une seule source de vérité pour les couleurs et les rayons.
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const sourcePath = join(root, 'shared', 'src', 'theme.ts');
const targetPath = join(root, 'site', 'src', 'styles', 'theme.generated.css');

const source = readFileSync(sourcePath, 'utf8');

/** Récupère le bloc `export const <name> = { ... }`. */
function block(name) {
  const match = source.match(new RegExp(`export const ${name} = \\{([\\s\\S]*?)\\} as const`));
  if (!match) throw new Error(`Bloc "${name}" introuvable dans shared/src/theme.ts`);
  return match[1];
}

const colorsBlock = block('colors');
const radiusBlock = block('radius');

const colorEntries = [...colorsBlock.matchAll(/([a-zA-Z]+):\s*'(#[0-9A-Fa-f]{3,8})'/g)].map(
  ([, key, value]) => [key, value],
);

const radiusEntries = [...radiusBlock.matchAll(/([a-zA-Z]+):\s*(\d+)/g)].map(
  ([, key, value]) => [key, value],
);

if (colorEntries.length === 0) {
  throw new Error('Aucune couleur trouvée dans shared/src/theme.ts');
}

/** Les noms CSS évitent les collisions avec les utilitaires Tailwind. */
const cssColorName = {
  primary: 'primary',
  primaryLight: 'primary-light',
  accent: 'accent',
  background: 'background',
  surface: 'surface',
  text: 'ink',
  textMuted: 'muted',
  border: 'line',
  success: 'success',
  pending: 'pending',
  danger: 'danger',
  night: 'night',
  nightSurface: 'night-surface',
  nightText: 'night-text',
};

const lines = [];
lines.push('/* Fichier généré par scripts/sync-theme.mjs — ne pas éditer à la main. */');
lines.push('/* Source : shared/src/theme.ts */');
lines.push('@theme {');
for (const [key, value] of colorEntries) {
  const name = cssColorName[key] ?? key;
  lines.push(`  --color-${name}: ${value};`);
}
for (const [key, value] of radiusEntries) {
  lines.push(`  --radius-${key}: ${value}px;`);
}
lines.push("  --font-sans: 'Inter Variable', 'Inter', ui-sans-serif, system-ui, sans-serif;");
lines.push("  --font-display: 'Poppins', ui-sans-serif, system-ui, sans-serif;");
lines.push('}');
lines.push('');

mkdirSync(dirname(targetPath), { recursive: true });
writeFileSync(targetPath, lines.join('\n'), 'utf8');

console.log(`Thème généré : ${targetPath} (${colorEntries.length} couleurs, ${radiusEntries.length} rayons)`);
