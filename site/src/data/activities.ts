export interface ActivityPresentation {
  typeId: string;
  libelle: string;
  points: number;
  icon: 'document' | 'calendar' | 'users' | 'megaphone' | 'sparkles';
  tone: 'blue' | 'green' | 'indigo' | 'amber' | 'gold';
  resume: string;
  details: string;
  exemples: string[];
}

/**
 * Présentation éditoriale des activités.
 * Le barème réel est défini dans la collection Firestore `activityTypes`
 * et reste modifiable par l'administration sans redéploiement.
 */
export const ACTIVITIES: ActivityPresentation[] = [
  {
    typeId: 'rapport',
    libelle: "Rapport d'activité",
    points: 1,
    icon: 'document',
    tone: 'blue',
    resume: "Racontez ce que vous avez accompli. Chaque rapport validé rapporte 1 point.",
    details:
      "Le rapport est le geste de base de la plateforme : il garde la mémoire de votre implication et permet aux responsables de suivre l'avancement du terrain.",
    exemples: [
      'Une action menée dans votre quartier',
      'Une visite ou un accompagnement',
      'Un compte rendu de mission',
    ],
  },
  {
    typeId: 'programme',
    libelle: 'Participation à un programme',
    points: 3,
    icon: 'calendar',
    tone: 'green',
    resume: 'Participez aux programmes proposés et faites vivre les rendez-vous collectifs.',
    details:
      "Les programmes structurent la vie de la communauté. Votre présence déclarée et validée est reconnue à sa juste valeur.",
    exemples: [
      'Un programme de formation',
      'Une campagne thématique',
      'Un parcours sur plusieurs semaines',
    ],
  },
  {
    typeId: 'reunion',
    libelle: 'Réunion en ligne',
    points: 2,
    icon: 'users',
    tone: 'indigo',
    resume: 'Rejoignez les réunions en ligne et consignez votre participation en quelques secondes.',
    details:
      "Le lien de la réunion est publié dans l'application. Après l'échange, votre participation est enregistrée puis validée par votre responsable.",
    exemples: [
      'Une réunion de coordination',
      'Une rencontre de prière',
      'Un temps de partage en visioconférence',
    ],
  },
  {
    typeId: 'mobilisation',
    libelle: "Mobilisation d'autres membres",
    points: 2,
    icon: 'megaphone',
    tone: 'amber',
    resume: "Faites grandir la communauté : chaque personne mobilisée compte.",
    details:
      "Mobiliser, c'est inviter, accompagner et faire venir. La plateforme valorise cet effort souvent invisible mais essentiel.",
    exemples: [
      'Inviter un nouveau membre',
      'Accompagner quelqu’un à un événement',
      'Fédérer un petit groupe autour d’une action',
    ],
  },
  {
    typeId: 'evangelisation',
    libelle: "Sortie d'évangélisation",
    points: 5,
    icon: 'sparkles',
    tone: 'gold',
    resume: "Les sorties sur le terrain sont au cœur de la mission et particulièrement valorisées.",
    details:
      "Déclarez votre sortie, son lieu et ce qui a été vécu. La validation par un responsable confirme les points attribués.",
    exemples: [
      'Une sortie de proximité',
      'Une action dans un quartier',
      'Une rencontre de rue',
    ],
  },
];
