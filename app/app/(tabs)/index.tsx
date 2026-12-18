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
import { canValidate, isAdmin, isResponsable, needsGroupForValidation } from '@engagement/shared';

import { useAuth } from '../../src/auth-context';
import {
  useActivityTypes,
  useLeaderboard,
  useOwnSubmissions,
  usePublishedNews,
  useUpcomingEvents,
  useValidationQueue,
} from '../../src/hooks';
import { EVENT_META, ROLE_LABELS, STATUS_META } from '../../src/labels';
import {
  AppText,
  Avatar,
  Badge,
  Banner,
  Button,
  Card,
  EmptyState,
  LoadingScreen,
  ProgressBar,
  Screen,
  SectionHeader,
  typefaces,
} from '../../src/ui';

function capitalize(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

function Stat({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <View
      style={{
        flex: 1,
        backgroundColor: colors.surface,
        borderWidth: 1,
        borderColor: colors.border,
        borderRadius: 12,
        paddingVertical: 12,
        paddingHorizontal: 10,
        gap: 2,
      }}
    >
      <AppText
        style={{ fontFamily: typefaces.displayBold, fontSize: 22, lineHeight: 28, color }}
      >
        {value}
      </AppText>
      <AppText variant="caption" tone="muted" numberOfLines={1}>
        {label}
      </AppText>
    </View>
  );
}

export default function HomeScreen() {
  const { profile } = useAuth();
  const submissions = useOwnSubmissions(profile?.id ?? '');
  const events = useUpcomingEvents();
  const news = usePublishedNews();
  const leaderboard = useLeaderboard();
  const types = useActivityTypes();
  const canDoValidation = canValidate(profile?.role) && !(needsGroupForValidation(profile?.role) && !profile?.groupId);
  const queue = useValidationQueue(canDoValidation ? profile : null);

  if (!profile) return <LoadingScreen />;

  const isCoordonnateur = isResponsable(profile.role);
  const isAdminRole = isAdmin(profile.role);
  const total = profile.totalPoints ?? 0;
  const level = levelForPoints(total);
  const upcoming = nextLevel(total);
  const canNext = Boolean(upcoming);
  const typeById = new Map(types.items.map((item) => [item.id, item]));
  const validated = submissions.items.filter((item) => item.statut === 'valide');
  const pending = submissions.items.filter((item) => item.statut === 'en_attente');
  const rejected = submissions.items.filter((item) => item.statut === 'rejete');
  const nextEvent = events.items[0] ?? null;
  const nextEventDate = nextEvent ? asDate(nextEvent.dateDebut) : null;
  const recent = submissions.items.slice(0, 3);
  const meIndex = leaderboard.items.findIndex((item) => item.id === profile.id);

  return (
    <Screen>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <Avatar name={profile.nom} size={46} />
        <View style={{ flex: 1 }}>
          <AppText variant="caption" tone="muted">
            {capitalize(formatLongDate(new Date()))}
          </AppText>
          <AppText variant="heading" numberOfLines={1}>
            Bonjour, {profile.nom.split(' ')[0]}
          </AppText>
        </View>
        <Badge icon="shield-checkmark-outline" label={ROLE_LABELS[profile.role]} tone="primary" />
      </View>

      <Card tone="primary" style={{ gap: 16 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
          <View style={{ gap: 2 }}>
            <AppText
              variant="caption"
              tone="whiteMuted"
              style={{ letterSpacing: 1.4, textTransform: 'uppercase' }}
            >
              Mes points
            </AppText>
            <AppText
              style={{
                fontFamily: typefaces.displayBold,
                fontSize: 44,
                lineHeight: 52,
                color: '#FFFFFF',
              }}
            >
              {formatPoints(total)}
            </AppText>
          </View>
          <Badge icon="ribbon-outline" label={level.label} tone="gold" />
        </View>

        <View style={{ gap: 6 }}>
          <ProgressBar
            value={levelProgress(total)}
            color={colors.accent}
            background="rgba(255,255,255,0.16)"
            height={9}
          />
          <AppText variant="caption" tone="whiteMuted">
            {canNext && upcoming
              ? `${formatPoints(pointsToNextLevel(total))} points avant le niveau ${upcoming.label}`
              : 'Vous avez atteint le niveau le plus élevé.'}
          </AppText>
        </View>

        {isCoordonnateur || isAdminRole ? (
          <Button
            icon="shield-checkmark-outline"
            onPress={() => router.push('/(tabs)/validation')}
            title={isCoordonnateur ? 'Voir mes validations' : 'Valider les déclarations'}
            variant="gold"
          />
        ) : (
          <Button
            icon="add"
            onPress={() => router.push('/declarer')}
            title="Déclarer une activité"
            variant="gold"
          />
        )}
      </Card>

      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Stat color={colors.success} label="Validées" value={validated.length} />
        <Stat color={colors.pending} label="En attente" value={pending.length} />
        <Stat color={colors.danger} label="Rejetées" value={rejected.length} />
      </View>

      {canDoValidation && queue.items.length > 0 ? (
        <Pressable onPress={() => router.push('/(tabs)/validation')} accessibilityRole="button">
          <Card
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 12,
              borderColor: '#EFD9A0',
              backgroundColor: '#FBF3DE',
            }}
          >
            <View
              style={{
                width: 42,
                height: 42,
                borderRadius: 21,
                backgroundColor: colors.accent,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Ionicons name="shield-checkmark" size={20} color={colors.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <AppText variant="subtitle">
                {queue.items.length} déclaration{queue.items.length > 1 ? 's' : ''} à valider
              </AppText>
              <AppText variant="caption" tone="muted">
                {isCoordonnateur
                  ? 'Les leaders rattachés attendent votre vérification.'
                  : isAdminRole
                    ? 'Les déclarations de tous les groupes attendent votre vérification.'
                    : 'Votre équipe attend votre vérification.'}
              </AppText>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
          </Card>
        </Pressable>
      ) : null}

      {isCoordonnateur ? null : (
      <View style={{ gap: 10 }}>
        <SectionHeader
          title="Prochaine rencontre"
          action={
            <Pressable onPress={() => router.push('/agenda')} accessibilityRole="button">
              <AppText variant="label" tone="primary">
                Agenda
              </AppText>
            </Pressable>
          }
        />
        {events.error ? <Banner icon="alert-circle-outline" text={events.error} tone="error" /> : null}
        {nextEvent && nextEventDate ? (
          <Pressable onPress={() => router.push('/agenda')} accessibilityRole="button">
            <Card style={{ flexDirection: 'row', gap: 14, alignItems: 'center' }}>
              <View
                style={{
                  width: 54,
                  borderRadius: 10,
                  backgroundColor: 'rgba(27,42,92,0.06)',
                  alignItems: 'center',
                  paddingVertical: 8,
                }}
              >
                <AppText variant="caption" tone="muted" style={{ textTransform: 'uppercase' }}>
                  {nextEventDate.toLocaleDateString('fr-FR', { month: 'short' }).replace('.', '')}
                </AppText>
                <AppText
                  style={{ fontFamily: typefaces.displayBold, fontSize: 22, color: colors.primary }}
                >
                  {String(nextEventDate.getDate()).padStart(2, '0')}
                </AppText>
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <Badge
                  icon={EVENT_META[nextEvent.type].icon}
                  label={EVENT_META[nextEvent.type].label}
                  tone="primary"
                />
                <AppText variant="subtitle" numberOfLines={2} style={{ marginTop: 2 }}>
                  {nextEvent.titre}
                </AppText>
                <AppText variant="caption" tone="muted">
                  {nextEventDate.toLocaleTimeString('fr-FR', {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </AppText>
              </View>
            </Card>
          </Pressable>
        ) : (
          <Card>
            <EmptyState
              icon="calendar-outline"
              title="Aucune rencontre à venir"
              text="Les réunions et programmes publiés par votre leader ou l’administration apparaîtront ici."
            />
          </Card>
        )}
      </View>
      )}

      {news.items.length > 0 ? (
        <View style={{ gap: 10 }}>
          <SectionHeader title="Dernières actualités" />
          {news.items.slice(0, 2).map((item) => {
            const date = asDate(item.date);
            return (
              <Card key={item.id} style={{ gap: 6 }}>
                <AppText variant="caption" tone="muted">
                  {date ? formatShortDate(date) : 'Actualité'}
                </AppText>
                <AppText variant="subtitle">{item.titre}</AppText>
                {item.resume ? (
                  <AppText variant="body" tone="muted" numberOfLines={3}>
                    {item.resume}
                  </AppText>
                ) : null}
              </Card>
            );
          })}
        </View>
      ) : null}

      <View style={{ gap: 10 }}>
        <SectionHeader title="Mon historique récent" subtitle="Vos trois dernières déclarations" />
        {submissions.error ? (
          <Banner icon="alert-circle-outline" text={submissions.error} tone="error" />
        ) : null}
        {recent.length === 0 ? (
          <Card>
            <EmptyState
              icon="document-text-outline"
              title="Aucune déclaration"
              text={isCoordonnateur
                ? 'Les coordonnateurs ne déclarent pas d’activité : votre rôle est de valider celles des leaders rattachés.'
                : 'Déclarez votre première activité pour commencer à cumuler des points.'}
              action={isCoordonnateur ? undefined : (
                <Button
                  onPress={() => router.push('/declarer')}
                  size="sm"
                  title="Déclarer maintenant"
                  variant="outline"
                />
              )}
            />
          </Card>
        ) : (
          <Card padded={false}>
            <View>
              {recent.map((item, index) => {
                const meta = STATUS_META[item.statut];
                const type = typeById.get(item.typeId);
                const date = asDate(item.createdAt);
                return (
                  <View key={item.id}>
                    <View
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 12,
                        paddingHorizontal: 16,
                        paddingVertical: 13,
                      }}
                    >
                      <View
                        style={{
                          width: 38,
                          height: 38,
                          borderRadius: 19,
                          backgroundColor: 'rgba(27,42,92,0.06)',
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        <Ionicons name={meta.icon} size={18} color={meta.tone === 'danger' ? colors.danger : meta.tone === 'success' ? colors.success : colors.pending} />
                      </View>
                      <View style={{ flex: 1, gap: 2 }}>
                        <AppText variant="subtitle" numberOfLines={1}>
                          {type?.libelle ?? item.typeId}
                        </AppText>
                        <AppText variant="caption" tone="muted">
                          {date ? formatShortDate(date) : '—'}
                        </AppText>
                      </View>
                      <View style={{ alignItems: 'flex-end', gap: 4 }}>
                        <Badge label={meta.label} tone={meta.tone} />
                        {item.statut === 'valide' ? (
                          <AppText variant="label" tone="success">
                            +{formatPoints(item.pointsAttribues)}
                          </AppText>
                        ) : null}
                      </View>
                    </View>
                    {index < recent.length - 1 ? (
                      <View
                        style={{ height: 1, backgroundColor: colors.border, marginLeft: 66 }}
                      />
                    ) : null}
                  </View>
                );
              })}
            </View>
          </Card>
        )}
      </View>

      <View style={{ gap: 10 }}>
        <SectionHeader title="Classement" subtitle="Les dix membres les plus engagés" />
        {leaderboard.error ? (
          <Banner icon="alert-circle-outline" text={leaderboard.error} tone="error" />
        ) : null}
        {leaderboard.items.length === 0 ? (
          <Card>
            <EmptyState icon="podium-outline" title="Classement en préparation" />
          </Card>
        ) : (
          <Card padded={false}>
            <View>
              {leaderboard.items.slice(0, 5).map((member, index) => {
                const mine = member.id === profile.id;
                return (
                  <View key={member.id}>
                    <View
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 12,
                        paddingHorizontal: 16,
                        paddingVertical: 11,
                        backgroundColor: mine ? 'rgba(224,165,38,0.10)' : 'transparent',
                      }}
                    >
                      <AppText
                        style={{
                          width: 20,
                          fontFamily: typefaces.display,
                          color: index === 0 ? '#8A6209' : colors.textMuted,
                        }}
                      >
                        {index + 1}
                      </AppText>
                      <Avatar name={member.nom} size={34} tone={mine ? 'gold' : 'primary'} />
                      <View style={{ flex: 1 }}>
                        <AppText variant="label" numberOfLines={1}>
                          {member.nom}
                          {mine ? ' (vous)' : ''}
                        </AppText>
                        <AppText variant="caption" tone="muted">
                          {ROLE_LABELS[member.role]}
                        </AppText>
                      </View>
                      <AppText variant="subtitle" tone="primary">
                        {formatPoints(member.totalPoints ?? 0)} pts
                      </AppText>
                    </View>
                  </View>
                );
              })}
            </View>
          </Card>
        )}
        {meIndex >= 5 ? (
          <AppText variant="caption" tone="muted" align="center">
            Vous êtes {meIndex + 1}e du classement.
          </AppText>
        ) : null}
      </View>
    </Screen>
  );
}
