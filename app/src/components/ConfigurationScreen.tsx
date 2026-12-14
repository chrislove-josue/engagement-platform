import { View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { colors } from '@engagement/shared';

import { AppText, Card, Screen } from '../ui';

const REQUIRED = [
  'EXPO_PUBLIC_FIREBASE_API_KEY',
  'EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN',
  'EXPO_PUBLIC_FIREBASE_PROJECT_ID',
  'EXPO_PUBLIC_FIREBASE_APP_ID',
];

export default function ConfigurationScreen() {
  return (
    <Screen safeTop>
      <View style={{ alignItems: 'center', gap: 12, paddingTop: 24 }}>
        <View
          style={{
            width: 64,
            height: 64,
            borderRadius: 32,
            backgroundColor: colors.primary,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Ionicons name="leaf" size={30} color={colors.accent} />
        </View>
        <AppText variant="title" align="center">
          Configuration requise
        </AppText>
        <AppText variant="body" tone="muted" align="center">
          L’application n’est pas encore reliée au projet Firebase. Renseignez les variables
          d’environnement puis relancez Expo.
        </AppText>
      </View>

      <Card>
        <AppText variant="subtitle">Variables minimales</AppText>
        <View style={{ gap: 8, marginTop: 10 }}>
          {REQUIRED.map((name) => (
            <View
              key={name}
              style={{
                backgroundColor: colors.background,
                borderRadius: 8,
                paddingHorizontal: 10,
                paddingVertical: 8,
              }}
            >
              <AppText variant="caption" tone="muted" style={{ fontFamily: 'monospace' }}>
                {name}
              </AppText>
            </View>
          ))}
        </View>
        <AppText variant="caption" tone="muted" style={{ marginTop: 12 }}>
          Copiez `app/.env.example` vers `app/.env`, complétez les valeurs depuis la console
          Firebase (Paramètres du projet → Vos applications → Web), puis relancez `npm run
          dev:app`.
        </AppText>
      </Card>

      <Card tone="muted">
        <AppText variant="subtitle">Besoin d’aide ?</AppText>
        <AppText variant="caption" tone="muted" style={{ marginTop: 4 }}>
          La procédure complète est décrite dans `docs/mise-en-place.md`. Tant que Firebase n’est
          pas configuré, aucune donnée ne peut être lue ni enregistrée.
        </AppText>
      </Card>
    </Screen>
  );
}
