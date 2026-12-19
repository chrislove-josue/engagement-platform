import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { Link } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { colors } from '@engagement/shared';

import { firebaseErrorMessage, useAuth } from '../../src/auth-context';
import {
  AppText,
  Banner,
  Button,
  Card,
  Field,
  Screen,
  typefaces,
} from '../../src/ui';

const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

export default function InscriptionScreen() {
  const { signUp } = useAuth();
  const [nom, setNom] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const handleSubmit = async () => {
    setError(null);

    if (nom.trim().length < 2) {
      setError('Indiquez votre nom complet (2 caractères minimum).');
      return;
    }
    if (!EMAIL_RE.test(email.trim())) {
      setError('Saisissez une adresse e-mail valide.');
      return;
    }
    if (password.length < 6) {
      setError('Le mot de passe doit contenir au moins 6 caractères.');
      return;
    }
    if (password !== confirm) {
      setError('Les deux mots de passe ne correspondent pas.');
      return;
    }

    setBusy(true);
    try {
      await signUp(nom, email, password);
    } catch (nextError) {
      setError(firebaseErrorMessage(nextError));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen safeTop maxWidth={460}>
      <View style={{ alignItems: 'center', gap: 8, paddingTop: 16, paddingBottom: 4 }}>
        <View
          style={{
            width: 58,
            height: 58,
            borderRadius: 29,
            backgroundColor: colors.primary,
            alignItems: 'center',
            justifyContent: 'center',
            marginBottom: 4,
          }}
        >
          <Ionicons name="person-add" size={26} color={colors.accent} />
        </View>
        <AppText variant="title" align="center">
          Rejoindre la plateforme
        </AppText>
        <AppText variant="body" tone="muted" align="center">
          Créez votre compte membre. Un leader ou un administrateur pourra ensuite vous ajouter à une équipe.
        </AppText>
      </View>

      <Card>
        <View style={{ gap: 14 }}>
          <Field
            autoCapitalize="words"
            autoComplete="name"
            label="Nom complet"
            onChangeText={setNom}
            placeholder="Prénom et nom"
            value={nom}
          />
          <Field
            autoCapitalize="none"
            autoComplete="email"
            keyboardType="email-address"
            label="Adresse e-mail"
            onChangeText={setEmail}
            placeholder="vous@exemple.com"
            value={email}
          />
          <Field
            autoCapitalize="none"
            autoComplete="new-password"
            hint="6 caractères minimum."
            label="Mot de passe"
            onChangeText={setPassword}
            placeholder="••••••••"
            secureTextEntry
            value={password}
          />
          <Field
            autoCapitalize="none"
            autoComplete="new-password"
            label="Confirmer le mot de passe"
            onChangeText={setConfirm}
            placeholder="••••••••"
            secureTextEntry
            value={confirm}
          />

          {error ? <Banner icon="alert-circle-outline" text={error} tone="error" /> : null}

          <Button
            icon="checkmark-circle-outline"
            loading={busy}
            onPress={handleSubmit}
            title="Créer mon compte"
          />
        </View>
      </Card>

      <Banner
        icon="shield-checkmark-outline"
        text="Vous démarrez avec 0 point. Chaque activité déclarée est vérifiée par un responsable avant l’attribution des points."
        tone="info"
      />

      <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 6 }}>
        <AppText variant="body" tone="muted">
          Vous avez déjà un compte ?
        </AppText>
        <Link href="/connexion" asChild>
          <Pressable accessibilityRole="link">
            <AppText
              variant="body"
              style={{ color: colors.primaryLight, fontFamily: typefaces.semibold }}
            >
              Se connecter
            </AppText>
          </Pressable>
        </Link>
      </View>
    </Screen>
  );
}
