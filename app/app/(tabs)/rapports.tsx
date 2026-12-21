import { View } from 'react-native';

import { asDate, formatPoints, formatShortDate } from '@engagement/shared';
import { canManageMembers, isAdmin } from '@engagement/shared';

import { useAuth } from '../../src/auth-context';
import { useOwnLedger, useOwnSubmissions, useValidationQueue } from '../../src/hooks';
import { STATUS_META } from '../../src/labels';
import {
  AppText,
  Badge,
  Banner,
  Card,
  EmptyState,
  LoadingScreen,
  Screen,
  SectionHeader,
} from '../../src/ui';

export default function RapportsScreen() {
  const { profile } = useAuth();
  const ownSubmissions = useOwnSubmissions(profile?.id ?? '');
  const ownLedger = useOwnLedger(profile?.id ?? '');
  const canSeeGroup = canManageMembers(profile?.role) || isAdmin(profile?.role);
  const groupQueue = useValidationQueue(canSeeGroup ? profile : null);

  if (!profile) return <LoadingScreen />;

  const groupId = profile.groupId;

  return (
    <Screen>
      <View style={{ gap: 4 }}>
        <AppText variant="title">Rapports</AppText>
        <AppText variant="body" tone="muted">
          Suivez vos d?clarations, vos points et, selon votre r?le, l?activit? de votre groupe.
        </AppText>
      </View>

      {ownSubmissions.error ? <Banner icon="alert-circle-outline" text={ownSubmissions.error} tone="error" /> : null}
      {ownLedger.error ? <Banner icon="alert-circle-outline" text={ownLedger.error} tone="error" /> : null}

      <View style={{ gap: 10 }}>
        <SectionHeader title="Mes d?clarations" subtitle={`${ownSubmissions.items.length} au total`} />
        {ownSubmissions.loading ? <LoadingScreen label="Chargement..." /> : null}
        {!ownSubmissions.loading && ownSubmissions.items.length === 0 ? (
          <Card>
            <EmptyState
              icon="document-text-outline"
              title="Aucune d?claration"
              text="Vos d?clarations appara?tront ici avec leur statut."
            />
          </Card>
        ) : (
          <Card padded={false}>
            <View>
              {ownSubmissions.items.slice(0, 20).map((item, index) => {
                const meta = STATUS_META[item.statut];
                const date = asDate(item.createdAt);
                return (
                  <View key={item.id} style={{ paddingHorizontal: 16, paddingVertical: 11, gap: 6, borderTopWidth: index === 0 ? 0 : 1, borderTopColor: '#E6E1D6' }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                      <View style={{ flex: 1, gap: 2 }}>
                        <AppText variant="label" numberOfLines={2}>{item.contenu}</AppText>
                        <AppText variant="caption" tone="muted">{date ? formatShortDate(date) : 'Date inconnue'}</AppText>
                      </View>
                      <Badge label={meta.label} tone={meta.tone} />
                    </View>
                    {item.statut === 'valide' ? (
                      <AppText variant="caption" tone="success">+{formatPoints(item.pointsAttribues)} pts attribu?s</AppText>
                    ) : null}
                  </View>
                );
              })}
            </View>
          </Card>
        )}
      </View>

      <View style={{ gap: 10 }}>
        <SectionHeader title="Journal des points" subtitle="Derni?res entr?es" />
        {ownLedger.items.length === 0 ? (
          <Card>
            <EmptyState
              icon="receipt-outline"
              title="Aucun point"
              text="Les points valid?s appara?tront ici."
            />
          </Card>
        ) : (
          <Card padded={false}>
            <View>
              {ownLedger.items.slice(0, 15).map((entry, index) => {
                const date = asDate(entry.createdAt);
                return (
                  <View key={entry.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, paddingVertical: 11, borderTopWidth: index === 0 ? 0 : 1, borderTopColor: '#E6E1D6' }}>
                    <View style={{ flex: 1, gap: 2 }}>
                      <AppText variant="label" numberOfLines={1}>{entry.motif}</AppText>
                      <AppText variant="caption" tone="muted">{date ? formatShortDate(date) : '—'}</AppText>
                    </View>
                    <AppText variant="subtitle" tone="success">+{formatPoints(entry.points)}</AppText>
                  </View>
                );
              })}
            </View>
          </Card>
        )}
      </View>

      {canSeeGroup ? (
        <View style={{ gap: 10 }}>
          <SectionHeader
            title="D?clarations ? valider"
            subtitle={groupId ? 'En attente de validation' : 'Aucun groupe rattach?'}
          />
          {!groupId ? (
            <Banner
              icon="information-circle-outline"
              text="Vous n’êtes rattaché à aucun groupe. Créez ou rejoignez une équipe pour voir les rapports du groupe."
              tone="warning"
            />
          ) : groupQueue.error ? (
            <Banner icon="alert-circle-outline" text={groupQueue.error} tone="error" />
          ) : groupQueue.loading ? (
            <LoadingScreen label="Chargement..." />
          ) : groupQueue.items.length === 0 ? (
            <Card>
              <EmptyState
                icon="checkmark-done-outline"
                title="Aucune d?claration en attente"
                text="Les d?clarations en attente appara?tront ici."
              />
            </Card>
          ) : (
            <Card padded={false}>
              <View>
                {groupQueue.items.slice(0, 20).map((item, index) => {
                  const meta = STATUS_META[item.statut];
                  const date = asDate(item.createdAt);
                  return (
                    <View key={item.id} style={{ paddingHorizontal: 16, paddingVertical: 11, gap: 4, borderTopWidth: index === 0 ? 0 : 1, borderTopColor: '#E6E1D6' }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                        <View style={{ flex: 1, gap: 2 }}>
                          <AppText variant="label" numberOfLines={1}>{item.auteurNom}</AppText>
                          <AppText variant="caption" tone="muted" numberOfLines={2}>{item.contenu}</AppText>
                          <AppText variant="caption" tone="muted">{date ? formatShortDate(date) : 'Date inconnue'}</AppText>
                        </View>
                        <Badge label={meta.label} tone={meta.tone} />
                      </View>
                    </View>
                  );
                })}
              </View>
            </Card>
          )}
        </View>
      ) : null}
    </Screen>
  );
}
