import { useEffect, useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { colors, formatPoints } from '@engagement/shared';

import { firebaseErrorMessage, useAuth } from '../../src/auth-context';
import { declareActivity, type ActivityType } from '../../src/db';
import { useActivityTypes, useOwnSubmissions } from '../../src/hooks';
import { activityIcon } from '../../src/labels';
import {
  AppText,
  Badge,
  Banner,
  Button,
  Card,
  EmptyState,
  Field,
  LoadingScreen,
  ProgressBar,
  Screen,
  typefaces,
} from '../../src/ui';

export default function DeclarerScreen() {
  const { profile } = useAuth();
  const types = useActivityTypes();
  const submissions = useOwnSubmissions(profile?.id ?? '');
  const [typeId, setTypeId] = useState<string | null>(null);
  const [contenu, setContenu] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [duplicate, setDuplicate] = useState<string | null>(null);
  const [success, setSuccess] = useState<{ type: ActivityType } | null>(null);

  const activeTypes = useMemo(() => types.items.filter((item) => item.actif), [types.items]);
  const selected = activeTypes.find((item) => item.id === typeId) ?? null;
  const length = contenu.trim().length;
  const remaining = 5000 - contenu.length;

  useEffect(() => {
    if (typeId && !activeTypes.some((item) => item.id === typeId)) {
      setTypeId(null);
    }
  }, [activeTypes, typeId]);

  if (!profile) return <LoadingScreen />;

  const today = new Date();
  const todayId = (id: string) =>
    `${profile.id}_${id}_${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  const alreadyToday = new Set(
    submissions.items
      .filter((item) => item.createdAt && item.id.startsWith(`${profile.id}_`))
      .map((item) => item.id),
  );

  const handleSubmit = async () => {
    setError(null);
    setDuplicate(null);

    if (!selected) {
      setError('Choisissez un type d’activité.');
      return;
    }
    if (length < 10) {
      setError('Décrivez votre activité en quelques mots (10 caractères minimum).');
      return;
    }

    setBusy(true);
    try {
      const result = await declareActivity({ profile, type: selected, contenu });
      if (result === 'duplicate') {
        setDuplicate(selected.libelle);
        return;
      }
      setSuccess({ type: selected });
    } catch (nextError) {
      setError(firebaseErrorMessage(nextError));
    } finally {
      setBusy(false);
    }
  };

  const reset = () => {
    setSuccess(null);
    setContenu('');
    setTypeId(null);
    setDuplicate(null);
    setError(null);
  };

  if (success) {
    return (
      <Screen>
        <View style={{ alignItems: 'center', gap: 10, paddingTop: 26 }}>
          <View
            style={{
              width: 70,
              height: 70,
              borderRadius: 35,
              backgroundColor: 'rgba(46,139,87,0.12)',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Ionicons name="checkmark-circle" size={40} color={colors.success} />
          </View>
          <AppText variant="title" align="center">
            Déclaration envoyée
          </AppText>
          <AppText variant="body" tone="muted" align="center">
            Votre {success.type.libelle.toLowerCase()} est en attente de validation par un
            responsable de votre groupe.
          </AppText>
        </View>

        <Card style={{ gap: 12 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <Badge icon={activityIcon(success.type.id)} label={success.type.libelle} tone="primary" />
            <Badge icon="time-outline" label="En attente" tone="pending" />
          </View>
          <AppText variant="body" tone="muted" numberOfLines={4}>
            {contenu.trim()}
          </AppText>
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              borderTopWidth: 1,
              borderTopColor: colors.border,
              paddingTop: 12,
            }}
          >
            <AppText variant="caption" tone="muted">
              Points prévus après validation
            </AppText>
            <AppText variant="heading" tone="primary">
              +{formatPoints(success.type.points)} pts
            </AppText>
          </View>
        </Card>

        <Banner
          icon="information-circle-outline"
          text="Les points ne sont pas encore crédités. Vous serez notifié dans votre historique dès la validation."
          tone="info"
        />

        <Button
          icon="home-outline"
          onPress={() => router.push('/')}
          title="Retour à l’accueil"
        />
        <Button
          icon="add"
          onPress={reset}
          title="Déclarer une autre activité"
          variant="outline"
        />
      </Screen>
    );
  }

  return (
    <Screen>
      <View style={{ gap: 4 }}>
        <AppText variant="title">Déclarer une activité</AppText>
        <AppText variant="body" tone="muted">
          Une déclaration par type et par jour. Votre responsable vérifie ensuite chaque rapport.
        </AppText>
      </View>

      <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }} tone="muted">
        <Ionicons name="calendar-outline" size={18} color={colors.primary} />
        <AppText variant="caption" tone="muted" style={{ flex: 1 }}>
          {today.toLocaleDateString('fr-FR', {
            weekday: 'long',
            day: 'numeric',
            month: 'long',
            year: 'numeric',
          })}
        </AppText>
        <Badge label="Aujourd’hui" tone="gold" />
      </Card>

      {types.error ? (
        <Banner icon="alert-circle-outline" text={types.error} tone="error" />
      ) : null}

      {!types.loading && activeTypes.length === 0 ? (
        <Card>
          <EmptyState
            icon="options-outline"
            title="Aucun barème disponible"
            text="Un administrateur doit configurer les types d’activité avant la première déclaration."
          />
        </Card>
      ) : (
        <View style={{ gap: 10 }}>
          <AppText variant="heading" tone="primary">
            1. Choisissez l’activité
          </AppText>
          {types.loading ? <LoadingScreen label="Chargement des barèmes…" /> : null}
          {activeTypes.map((type) => {
            const isSelected = type.id === typeId;
            const done = alreadyToday.has(todayId(type.id));
            return (
              <Pressable
                key={type.id}
                accessibilityRole="radio"
                accessibilityState={{ selected: isSelected, disabled: done }}
                disabled={done}
                onPress={() => {
                  setTypeId(type.id);
                  setError(null);
                  setDuplicate(null);
                }}
                style={({ pressed }) => [
                  {
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 12,
                    padding: 14,
                    borderRadius: 12,
                    borderWidth: 1.5,
                    borderColor: isSelected ? colors.primary : colors.border,
                    backgroundColor: isSelected ? 'rgba(27,42,92,0.04)' : colors.surface,
                    opacity: done ? 0.55 : pressed ? 0.85 : 1,
                  },
                ]}
              >
                <View
                  style={{
                    width: 42,
                    height: 42,
                    borderRadius: 21,
                    backgroundColor: isSelected ? colors.primary : 'rgba(27,42,92,0.06)',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Ionicons
                    name={activityIcon(type.id)}
                    size={20}
                    color={isSelected ? '#FFFFFF' : colors.primary}
                  />
                </View>
                <View style={{ flex: 1, gap: 2 }}>
                  <AppText variant="subtitle">{type.libelle}</AppText>
                  <AppText variant="caption" tone="muted">
                    {done ? 'Déjà déclarée aujourd’hui' : 'Validation par un responsable'}
                  </AppText>
                </View>
                <View style={{ alignItems: 'flex-end', gap: 4 }}>
                  <AppText variant="subtitle" tone="primary">
                    +{formatPoints(type.points)}
                  </AppText>
                  <AppText variant="caption" tone="muted">
                    points
                  </AppText>
                </View>
                <Ionicons
                  name={isSelected ? 'checkmark-circle' : 'ellipse-outline'}
                  size={22}
                  color={isSelected ? colors.primary : colors.border}
                />
              </Pressable>
            );
          })}
        </View>
      )}

      <View style={{ gap: 10 }}>
        <AppText variant="heading" tone="primary">
          2. Décrivez votre action
        </AppText>
        <Field
          error={
            length > 0 && length < 10 ? 'Encore quelques mots (10 caractères minimum).' : null
          }
          hint={`${length} caractère${length > 1 ? 's' : ''} · ${remaining} restants`}
          label="Rapport"
          maxLength={5000}
          multiline
          onChangeText={setContenu}
          placeholder={
            selected
              ? `Ex. : ${selected.libelle.toLowerCase()} — ce que j’ai fait, où et avec qui…`
              : 'Choisissez d’abord un type d’activité, puis racontez ce que vous avez accompli.'
          }
          value={contenu}
        />
      </View>

      {duplicate ? (
        <Banner
          icon="time-outline"
          text={`Cette activité (${duplicate}) a déjà été déclarée aujourd’hui. Vous pourrez la déclarer à nouveau demain.`}
          tone="warning"
        />
      ) : null}
      {error ? <Banner icon="alert-circle-outline" text={error} tone="error" /> : null}

      <Button
        disabled={!selected || length < 10}
        icon="send-outline"
        loading={busy}
        onPress={handleSubmit}
        title={selected ? `Envoyer (+${formatPoints(selected.points)} pts prévus)` : 'Envoyer la déclaration'}
      />

      <View style={{ gap: 6 }}>
        <AppText variant="caption" tone="muted">
          Rappel
        </AppText>
        <ProgressBar value={Math.min(1, length / 180)} color={colors.primaryLight} background="rgba(27,42,92,0.08)" />
        <AppText variant="caption" tone="muted">
          Un rapport clair facilite la validation : contexte, lieu, personnes concernées et
          résultat.
        </AppText>
      </View>

      <View style={{ height: 8 }} />
    </Screen>
  );
}
