import { useState } from 'react';
import { View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { asDate, colors, formatPoints, formatShortDate } from '@engagement/shared';
import { canValidate, isResponsable, needsGroupForValidation } from '@engagement/shared';

import { firebaseErrorMessage, useAuth } from '../src/auth-context';
import { confirmAction } from '../src/confirm';
import {
  approveSubmission,
  rejectSubmission,
  type Submission,
} from '../src/db';
import { useActivityTypes, useValidationQueue } from '../src/hooks';
import { activityIcon } from '../src/labels';
import {
  AppText,
  Avatar,
  Badge,
  Banner,
  Button,
  Card,
  EmptyState,
  LoadingScreen,
  Screen,
  SectionHeader,
  typefaces,
} from '../src/ui';

export default function ValidationScreen() {
  const { profile } = useAuth();
  const queue = useValidationQueue(profile);
  const types = useActivityTypes();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  if (!profile) return <LoadingScreen />;

  if (!canValidate(profile.role)) {
    return (
      <Screen safeTop={false}>
        <Card>
          <EmptyState
            icon="lock-closed-outline"
            title="Accès réservé"
            text="Seuls les validateurs, leaders, coordonnateurs et administrateurs peuvent valider des déclarations."
          />
        </Card>
      </Screen>
    );
  }

  const lacksGroup = needsGroupForValidation(profile.role) && !profile.groupId;
  const scopeLabel = isResponsable(profile.role)
    ? 'Mes leaders'
    : profile.role === 'admin'
      ? 'Tous les groupes'
      : 'Mon groupe';
  const typeById = new Map(types.items.map((item) => [item.id, item]));

  const runAction = async (submission: Submission, action: 'approve' | 'reject') => {
    setError(null);
    setNotice(null);

    const type = typeById.get(submission.typeId);
    const points = type?.points ?? 0;
    const verb = action === 'approve' ? 'Valider' : 'Rejeter';

    const confirmed = await confirmAction({
      title: `${verb} cette declaration ?`,
      message:
        action === 'approve'
          ? `${points} point${points > 1 ? 's' : ''} seront attribues a ${submission.auteurNom}. L'operation est definitive.`
          : `Aucun point ne sera attribue a ${submission.auteurNom}.`,
      confirmLabel: verb,
      destructive: action === 'reject',
    });
    if (!confirmed) return;

    setBusyId(submission.id);
    try {
      if (action === 'approve') {
        const awarded = await approveSubmission(profile, submission);
        setNotice(`${formatPoints(awarded)} point${awarded > 1 ? 's' : ''} attribue${awarded > 1 ? 's' : ''} a ${submission.auteurNom}.`);
      } else {
        await rejectSubmission(profile, submission);
        setNotice(`La declaration de ${submission.auteurNom} a ete rejetee.`);
      }
    } catch (nextError) {
      setError(firebaseErrorMessage(nextError));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <Screen safeTop={false}>
      <View style={{ gap: 4 }}>
        <AppText variant="title">File de validation</AppText>
        <AppText variant="body" tone="muted">
          {isResponsable(profile.role)
            ? 'Vérifiez les déclarations des leaders qui vous sont rattachés avant d’attribuer les points.'
            : 'Vérifiez les déclarations de votre groupe avant d’attribuer les points.'}
        </AppText>
      </View>

      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Card style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <View
            style={{
              width: 38,
              height: 38,
              borderRadius: 19,
              backgroundColor: 'rgba(217,119,6,0.12)',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Ionicons name="time-outline" size={18} color={colors.pending} />
          </View>
          <View>
            <AppText style={{ fontFamily: typefaces.displayBold, fontSize: 22, color: colors.pending }}>
              {queue.items.length}
            </AppText>
            <AppText variant="caption" tone="muted">
              en attente
            </AppText>
          </View>
        </Card>
        <Card style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <View
            style={{
              width: 38,
              height: 38,
              borderRadius: 19,
              backgroundColor: 'rgba(46,139,87,0.12)',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Ionicons name="shield-checkmark-outline" size={18} color={colors.success} />
          </View>
          <View>
                          <AppText variant="caption" tone="muted">
                {profile.role === 'admin' ? 'Portée' : isResponsable(profile.role) ? 'Périmètre' : 'Groupe'}
              </AppText>
              <AppText variant="label" numberOfLines={1} style={{ maxWidth: 110 }}>
                {scopeLabel}
              </AppText>
          </View>
        </Card>
      </View>

      {lacksGroup ? (
        <Banner
          icon="information-circle-outline"
          text="Votre compte n'est rattaché à aucun groupe : aucune déclaration ne peut vous être affectée. Créez votre équipe ou contactez un administrateur."
          tone="warning"
        />
      ) : null}

      {notice ? <Banner icon="checkmark-circle-outline" text={notice} tone="success" /> : null}
      {error ? <Banner icon="alert-circle-outline" text={error} tone="error" /> : null}
      {queue.error ? <Banner icon="alert-circle-outline" text={queue.error} tone="error" /> : null}
      {types.error ? <Banner icon="alert-circle-outline" text={types.error} tone="error" /> : null}

      {queue.loading ? <LoadingScreen label="Chargement des declarations..." /> : null}

      {!queue.loading && queue.items.length === 0 ? (
        <Card>
          <EmptyState
            icon="checkmark-done-outline"
            title="Tout est à jour"
            text="Aucune declaration n'attend de validation pour le moment."
          />
        </Card>
      ) : (
        <View style={{ gap: 12 }}>
          <SectionHeader
            title={`${queue.items.length} declaration${queue.items.length > 1 ? 's' : ''}`}
            subtitle="Les plus recentes en premier"
          />
          {queue.items.map((submission) => {
            const type = typeById.get(submission.typeId);
            const date = asDate(submission.createdAt);
            const busy = busyId === submission.id;

            return (
              <Card key={submission.id} style={{ gap: 12 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                  <Avatar name={submission.auteurNom} size={38} />
                  <View style={{ flex: 1, gap: 1 }}>
                    <AppText variant="subtitle" numberOfLines={1}>
                      {submission.auteurNom}
                    </AppText>
                    <AppText variant="caption" tone="muted">
                      {date ? formatShortDate(date) : 'Date inconnue'}
                    </AppText>
                  </View>
                  <Badge
                    icon={activityIcon(submission.typeId)}
                    label={type?.libelle ?? submission.typeId}
                    tone="primary"
                  />
                </View>

                <View
                  style={{
                    backgroundColor: colors.background,
                    borderRadius: 10,
                    padding: 12,
                  }}
                >
                  <AppText variant="body">{submission.contenu}</AppText>
                </View>

                <View
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 10,
                  }}
                >
                  <AppText variant="caption" tone="muted">
                    Bareme
                  </AppText>
                  <AppText variant="subtitle" tone="primary">
                    +{formatPoints(type?.points ?? 0)} pts
                  </AppText>
                </View>

                <View style={{ flexDirection: 'row', gap: 10 }}>
                  <View style={{ flex: 1 }}>
                    <Button
                      disabled={busy}
                      icon="close-circle-outline"
                      onPress={() => runAction(submission, 'reject')}
                      size="sm"
                      title="Rejeter"
                      variant="outline"
                    />
                  </View>
                  <View style={{ flex: 1.3 }}>
                    <Button
                      disabled={busy || !type || type.points <= 0}
                      icon="checkmark-circle-outline"
                      loading={busy}
                      onPress={() => runAction(submission, 'approve')}
                      size="sm"
                      title={`Valider +${formatPoints(type?.points ?? 0)}`}
                      variant="success"
                    />
                  </View>
                </View>
              </Card>
            );
          })}
        </View>
      )}
    </Screen>
  );
}
