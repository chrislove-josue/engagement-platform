/**
 * Configuration générale du site.
 * Surchargeable via les variables PUBLIC_* (voir .env.example).
 */
export const site = {
  name: 'Engagement',
  tagline: 'Chaque engagement compte.',
  description:
    "Plateforme de suivi et de valorisation de l'engagement : rapports d'activité, programmes, réunions, mobilisation et évangélisation. Chaque action validée rapporte des points.",
  url: (import.meta.env.PUBLIC_SITE_URL || 'https://engagement-platform.web.app').replace(/\/$/, ''),
  appVersion: '1.0.0',
  apkUrl:
    import.meta.env.PUBLIC_APK_URL ||
    'https://github.com/OWNER/REPO/releases/latest/download/app.apk',
  githubUrl: import.meta.env.PUBLIC_GITHUB_URL || '',
  contactEmail: import.meta.env.PUBLIC_CONTACT_EMAIL || '',
} as const;

export const NAV = [
  { href: '/', label: 'Accueil' },
  { href: '/activites', label: 'Activités' },
  { href: '/fonctionnement', label: 'Fonctionnement' },
  { href: '/actualites', label: 'Actualités' },
  { href: '/contact', label: 'Contact' },
  { href: '/connexion', label: 'Connexion' },
  { href: '/tableau-de-bord/', label: 'Mon espace' },
] as const;

export function isActive(pathname: string, href: string): boolean {
  const current = pathname.replace(/\/+$/, '') || '/';
  const target = href.replace(/\/+$/, '') || '/';
  if (target === '/') return current === '/';
  return current === target || current.startsWith(`${target}/`);
}
