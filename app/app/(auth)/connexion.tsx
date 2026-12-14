import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { Link } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { sendPasswordResetEmail } from 'firebase/auth';

import { colors } from '@engagement/shared';

import { firebaseErrorMessage, useAuth } from '../../src/auth-context';
import { getFirebaseAuth } from '../../src/firebase';
import { APP_TAGLINE } from '../../src/config';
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

export default function ConnexionScreen() {
  const { signIn } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const handleSubmit = async () => {
    setError(null);
    setNotice(null);

    if (!EMAIL_RE.test(email.trim())) {
      setError('Saisissez une adresse e-mail valide.');
      return;
    }
    if (password.length < 6) {
      setError('Le mot de passe doit contenir au moins 6 caractères.');
      return;
    }

    setBusy(true);
    try {
      await signIn(email, password);
    } catch (nextError) {
      setError(firebaseErrorMessage(nextError));
    } finally {
      setBusy(false);
    }
  };

  const handleReset = async () => {
    setError(null);
    setNotice(null);

    if (!EMAIL_RE.test(email.trim())) {
      setError('Renseignez votre adresse e-mail pour recevoir un lien de réinitialisation.');
      return;
    }

    try {
      await sendPasswordResetEmail(getFirebaseAuth(), email.trim());
      setNotice('Un e-mail de réinitialisation vient d’être envoyé.');
    } catch (nextError) {
      setError(firebaseErrorMessage(nextError));
    }
  };

  return (
    <Screen safeTop maxWidth={460}>
      <View style={{ alignItems: 'center', gap: 8, paddingTop: 28, paddingBottom: 8 }}>
        <View
          style={{
            width: 66,
            height: 66,
            borderRadius: 33,
            backgroundColor: colors.primary,
            alignItems: 'center',
            justifyContent: 'center',
            marginBottom: 6,
          }}
        >
          <Ionicons name="leaf" size={32} color={colors.accent} />
        </View>
        <AppText variant="caption" tone="muted" style={{ letterSpacing: 1.6, textTransform: 'uppercase' }}>
          Engagement
        </AppText>
        <AppText variant="title" align="center">
          Bon retour parmi nous
        </AppText>
        <AppText variant="body" tone="muted" align="center">
          {APP_TAGLINE} Connectez-vous pour déclarer vos activités et suivre vos points.
        </AppText>
      </View>

      <Card>
        <View style={{ gap: 14 }}>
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
            autoComplete="current-password"
            label="Mot de passe"
            onChangeText={setPassword}
            placeholder="••••••••"
            secureTextEntry
            value={password}
          />

          {error ? <Banner icon="alert-circle-outline" text={error} tone="error" /> : null}
          {notice ? <Banner icon="checkmark-circle-outline" text={notice} tone="success" /> : null}

          <Button
            icon="log-in-outline"
            loading={busy}
            onPress={handleSubmit}
            title="Se connecter"
          />

          <Pressable
            accessibilityRole="button"
            onPress={handleReset}
            style={{ alignSelf: 'center', paddingVertical: 4 }}
          >
            <AppText variant="label" tone="primary">
              Mot de passe oublié ?
            </AppText>
          </Pressable>
        </View>
      </Card>

      <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 6 }}>
        <AppText variant="body" tone="muted">
          Pas encore de compte ?
        </AppText>
        <Link href="/inscription" asChild>
          <Pressable accessibilityRole="link">
            <TextLink>Créer un compte</TextLink>
          </Pressable>
        </Link>
      </View>

      <AppText variant="caption" tone="muted" align="center" style={{ marginTop: 8 }}>
        Vos points sont attribués après validation par un responsable de votre groupe.
      </AppText>
    </Screen>
  );
}

function TextLink({ children }: { children: string }) {
  return (
    <AppText
      variant="body"
      style={{ color: colors.primaryLight, fontFamily: typefaces.semibold }}
    >
      {children}
    </AppText>
  );
}
