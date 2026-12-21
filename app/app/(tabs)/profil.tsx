import { useEffect, useState, type ComponentProps } from 'react';
import { Pressable, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import {
  asDate,
  colors,
  formatLongDate,
  formatPoints,
  formatShortDate,
  levelForPoints,
  levelProgress,
  nextLevel,
  pointsToNextLevel,
} from '@engagement/shared';
import { canManageMembers, canValidate, isAdmin, isResponsable } from '@engagement/shared';

import { firebaseErrorMessage, useAuth } from '../../src/auth-context';
import { confirmAction } from '../../src/confirm';
import { appVersion } from '../../src/config';
import { fetchGroups, updateProfileName, type GroupItem } from '../../src/db';
import { useOwnLedger, useOwnSubmissions } from '../../src/hooks';
import { ROLE_LABELS, STATUS_META } from '../../src/labels';
import {
  AppText,
  Avatar,
  Badge,
  Banner,
  Button,
  Card,
  Divider,
  EmptyState,
  Field,
  LoadingScreen,
  ProgressBar,
  Screen,
  SectionHeader,
  typefaces,
} from '../../src/ui';

export default function ProfilScreen() {
  const { profile, signOutUser } = useAuth();
  const submissions = useOwnSubmissions(profile?.id ?? '');
  const ledger = useOwnLedger(profile?.id ?? '');
  const [groups, setGroups] = useState<GroupItem[]>([]);
  const [editing, setEditing] = useState(false);
  const [nom, setNom] = useState(profile?.nom ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    if (!profile) return;

    fetchGroups()
      .then((items) => {
        if (active) setGroups(items);
      })
      .catch(() => {
        // Le nom du groupe reste optionnel.
      });

    return () => {
      active = false;
    };
  }, [profile]);

  if (!profile) return <LoadingScreen />;

  const total = profile.totalPoints ?? 0;
  const level = levelForPoints(total);
  const upcoming = nextLevel(total);
  const group = groups.find((item) => item.id === profile.groupId);
  const joined = asDate(profile.createdAt);
  const showValidation = canValidate(profile.role);
  const showGestion = canManageMembers(profile.role) || isResponsable(profile.role);
  const showAdmin = isAdmin(profile.role);
  const validated = submissions.items.filter((item) => item.statut === 'valide').length;
  const rejected = submissions.items.filter((item) => item.statut === 'rejete').length;
  const pending = submissions.items.filter((item) => item.statut === 'en_attente').length;

  const handleSaveName = async () => {
    setError(null);
    setNotice(null);
    if (nom.trim().length < 2) {
      setError('Le nom doit contenir au moins 2 caractères.');
      return;
    }

    setBusy(true);
    try {
      await updateProfileName(profile.id, nom);
      setEditing(false);
      setNotice('Votre nom a été mis à jour.');
    } catch (nextError) {
      setError(firebaseErrorMessage(nextError));
    } finally {
      setBusy(false);
    }
  };

  const confirmSignOut = async () => {
    const confirmed = await confirmAction({
      title: 'Se déconnecter ?',
      message: 'Vous devrez saisir à nouveau vos identifiants.',
      confirmLabel: 'Se déconnecter',
      destructive: true,
    });
    if (confirmed) await signOutUser();
  };

  return (
    <Screen>
      <Card style={{ alignItems: 'center', gap: 8 }}>
        <Avatar name={profile.nom} size={72} />
        <AppText variant="title" align="center">
          {profile.nom}
        </AppText>
        <AppText variant="caption" tone="muted">
          {profile.email}
        </AppText>
        <View style={{ flexDirection: 'row', gap: 6, marginTop: 2 }}>
          <Badge icon="shield-checkmark-outline" label={ROLE_LABELS[profile.role]} tone="primary" />
          <Badge icon="ribbon-outline" label={level.label} tone="gold" />
        </View>
      </Card>

      {notice ? <Banner icon="checkmark-circle-outline" text={notice} tone="success" /> : null}
      {error ? <Banner icon="alert-circle-outline" text={error} tone="error" /> : null}

      <Card style={{ gap: 12 }}>
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' }}>
          <View style={{ gap: 2 }}>
            <AppText variant="caption" tone="muted" style={{ textTransform: 'uppercase', letterSpacing: 1.2 }}>
              Total de points
            </AppText>
            <AppText
              style={{
                fontFamily: typefaces.displayBold,
                fontSize: 34,
                lineHeight: 40,
                color: colors.primary,
              }}
            >
              {formatPoints(total)}
            </AppText>
          </View>
          <AppText variant="caption" tone="muted">
            {upcoming
              ? `${formatPoints(pointsToNextLevel(total))} pts avant ${upcoming.label}`
              : 'Niveau maximal'}
          </AppText>
        </View>
        <ProgressBar
          background="rgba(27,42,92,0.08)"
          color={level.color}
          height={9}
          value={levelProgress(total)}
        />
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          {[['Validées', validated], ['En attente', pending], ['Rejetées', rejected]].map(
            ([label, value]) => (
              <View key={String(label)} style={{ alignItems: 'center', flex: 1 }}>
                <AppText variant="subtitle">{String(value)}</AppText>
                <AppText variant="caption" tone="muted">
                  {String(label)}
                </AppText>
              </View>
            ),
          )}
        </View>
      </Card>

      <Card style={{ gap: 12 }}>
        <SectionHeader title="Mon compte" />
        {editing ? (
          <View style={{ gap: 10 }}>
            <Field
              autoCapitalize="words"
              label="Nom affiché"
              maxLength={80}
              onChangeText={setNom}
              value={nom}
            />
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <View style={{ flex: 1 }}>
                <Button
                  onPress={() => {
                    setEditing(false);
                    setNom(profile.nom);
                    setError(null);
                  }}
                  size="sm"
                  title="Annuler"
                  variant="outline"
                />
              </View>
              <View style={{ flex: 1 }}>
                <Button
                  loading={busy}
                  onPress={handleSaveName}
                  size="sm"
                  title="Enregistrer"
                />
              </View>
            </View>
          </View>
        ) : (
          <>
            <InfoRow icon="mail-outline" label="Adresse e-mail" value={profile.email} />
            <Divider />
            <InfoRow
              icon="people-outline"
              label="Groupe"
              value={group?.nom ?? 'Non affecté — contactez un administrateur'}
            />
            <Divider />
            <InfoRow icon="calendar-outline" label="Membre depuis" value={joined ? formatLongDate(joined) : '—'} />
            <Divider />
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                setNom(profile.nom);
                setEditing(true);
              }}
              style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <Ionicons name="create-outline" size={18} color={colors.primaryLight} />
                <AppText variant="body">Modifier mon nom</AppText>
              </View>
              <Ionicons name="chevron-forward" size={17} color={colors.textMuted} />
            </Pressable>
          </>
        )}
      </Card>

      {showValidation || showGestion ? (
        <Card style={{ gap: 10 }}>
          <SectionHeader title={showAdmin ? 'Administration' : profile.role === 'responsable' ? 'Coordination' : 'Responsable'} subtitle={profile.role === 'responsable' ? 'Suivi des leaders rattachés' : 'Outils de suivi de votre groupe'} />
          {showValidation ? (
            <Button
              icon="shield-checkmark-outline"
              onPress={() => router.push('/(tabs)/validation')}
              title="Ouvrir la file de validation"
              variant="outline"
            />
          ) : null}
          {showGestion ? (
            <Button
              icon="settings-outline"
              onPress={() => router.push('/(tabs)/gestion')}
              title={showAdmin ? 'Administration de la plateforme' : 'Gérer mon équipe'}
              variant="outline"
            />
          ) : null}
        </Card>
      ) : null}

      <View style={{ gap: 10 }}>
        <SectionHeader title="Journal des points" subtitle="Chaque ligne est définitive" />
        {ledger.error ? <Banner icon="alert-circle-outline" text={ledger.error} tone="error" /> : null}
        {ledger.items.length === 0 ? (
          <Card>
            <EmptyState
              icon="receipt-outline"
              title="Aucun point pour l’instant"
              text="Les points apparaîtront ici après la validation de vos déclarations."
            />
          </Card>
        ) : (
          <Card padded={false}>
            <View>
              {ledger.items.slice(0, 10).map((entry, index) => {
                const date = asDate(entry.createdAt);
                return (
                  <View key={entry.id}>
                    <View
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 12,
                        paddingHorizontal: 16,
                        paddingVertical: 12,
                      }}
                    >
                      <View
                        style={{
                          width: 34,
                          height: 34,
                          borderRadius: 17,
                          backgroundColor: 'rgba(46,139,87,0.12)',
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        <Ionicons name="add" size={18} color={colors.success} />
                      </View>
                      <View style={{ flex: 1, gap: 1 }}>
                        <AppText variant="label" numberOfLines={1}>
                          {entry.motif}
                        </AppText>
                        <AppText variant="caption" tone="muted">
                          {date ? formatShortDate(date) : '—'}
                        </AppText>
                      </View>
                      <AppText variant="subtitle" tone="success">
                        +{formatPoints(entry.points)}
                      </AppText>
                    </View>
                    {index < Math.min(ledger.items.length, 10) - 1 ? (
                      <Divider style={{ marginLeft: 62 }} />
                    ) : null}
                  </View>
                );
              })}
            </View>
          </Card>
        )}
      </View>

      <View style={{ gap: 10 }}>
        <SectionHeader title="Mes déclarations" subtitle="Les cinq plus récentes" />
        {submissions.items.length === 0 ? (
          <Card>
            <EmptyState
              icon="document-text-outline"
              title="Aucune déclaration"
              text="Déclarez une activité depuis l’onglet Déclarer."
            />
          </Card>
        ) : (
          <Card padded={false}>
            <View>
              {submissions.items.slice(0, 5).map((item, index) => {
                const meta = STATUS_META[item.statut];
                const date = asDate(item.createdAt);
                return (
                  <View key={item.id}>
                    <View
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 10,
                        paddingHorizontal: 16,
                        paddingVertical: 11,
                      }}
                    >
                      <View style={{ flex: 1, gap: 2 }}>
                        <AppText variant="label" numberOfLines={1}>
                          {item.contenu}
                        </AppText>
                        <AppText variant="caption" tone="muted">
                          {date ? formatShortDate(date) : '—'}
                        </AppText>
                      </View>
                      <Badge label={meta.label} tone={meta.tone} />
                    </View>
                    {index < Math.min(submissions.items.length, 5) - 1 ? (
                      <Divider style={{ marginLeft: 16 }} />
                    ) : null}
                  </View>
                );
              })}
            </View>
          </Card>
        )}
      </View>

      <Button
        icon="log-out-outline"
        onPress={confirmSignOut}
        title="Se déconnecter"
        variant="outline"
      />

      <AppText variant="caption" tone="muted" align="center">
        Engagement · version {appVersion}
      </AppText>
      <AppText variant="caption" tone="muted" align="center">
        Les points sont inscrits dans un journal immuable et ne peuvent pas être modifiés.
      </AppText>
    </Screen>
  );
}

function InfoRow({ icon, label, value }: { icon: ComponentProps<typeof Ionicons>['name']; label: string; value: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 10 }}>
      <Ionicons name={icon} size={18} color={colors.primaryLight} style={{ marginTop: 1 }} />
      <View style={{ flex: 1, gap: 1 }}>
        <AppText variant="caption" tone="muted">
          {label}
        </AppText>
        <AppText variant="body">{value}</AppText>
      </View>
    </View>
  );
}
