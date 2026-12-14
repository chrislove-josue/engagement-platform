import { useCallback, useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { colors, formatPoints, type Role } from '@engagement/shared';

import { firebaseErrorMessage, useAuth } from '../src/auth-context';
import { createMemberAccount } from '../src/admin-accounts';
import {
  createGroup,
  fetchGroups,
  saveActivityType,
  setMemberGroup,
  setMemberRole,
  subscribeMembers,
  type ActivityType,
  type GroupItem,
  type MemberItem,
} from '../src/db';
import { useActivityTypes } from '../src/hooks';
import { ROLE_LABELS } from '../src/labels';
import {
  AppText,
  Avatar,
  Badge,
  Banner,
  Button,
  Card,
  EmptyState,
  Field,
  LoadingScreen,
  Screen,
  SectionHeader,
  typefaces,
} from '../src/ui';

const ROLES: Role[] = ['membre', 'validateur', 'admin'];
const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

export default function AdminScreen() {
  const { profile } = useAuth();
  const types = useActivityTypes();
  const [groups, setGroups] = useState<GroupItem[]>([]);
  const [members, setMembers] = useState<MemberItem[]>([]);
  const [membersError, setMembersError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busyKey, setBusyKey] = useState<string | null>(null);

  const [newTypeName, setNewTypeName] = useState('');
  const [newTypePoints, setNewTypePoints] = useState('1');
  const [newGroupName, setNewGroupName] = useState('');
  const [newMemberName, setNewMemberName] = useState('');
  const [newMemberEmail, setNewMemberEmail] = useState('');
  const [newMemberPassword, setNewMemberPassword] = useState('');
  const [newMemberGroupId, setNewMemberGroupId] = useState<string | null>(null);
  const [selectedMemberId, setSelectedMemberId] = useState<string | null>(null);

  const refreshGroups = useCallback(async () => {
    try {
      const items = await fetchGroups();
      setGroups(items);
    } catch (nextError) {
      setError(firebaseErrorMessage(nextError));
    }
  }, []);

  useEffect(() => {
    void refreshGroups();
  }, [refreshGroups]);

  useEffect(() => {
    const unsubscribe = subscribeMembers(
      (items) => {
        setMembers(items);
        setMembersError(null);
      },
      (nextError) => setMembersError(firebaseErrorMessage(nextError)),
    );
    return unsubscribe;
  }, []);

  if (!profile) return <LoadingScreen />;

  if (profile.role !== 'admin') {
    return (
      <Screen safeTop={false}>
        <Card>
          <EmptyState
            icon="lock-closed-outline"
            title="Accès réservé aux administrateurs"
            text="Seul un administrateur peut gérer les barèmes, les groupes et les rôles."
          />
        </Card>
      </Screen>
    );
  }

  const run = async (key: string, action: () => Promise<void>, success?: string) => {
    setError(null);
    setNotice(null);
    setBusyKey(key);
    try {
      await action();
      if (success) setNotice(success);
    } catch (nextError) {
      setError(firebaseErrorMessage(nextError));
    } finally {
      setBusyKey(null);
    }
  };

  const saveType = (type: ActivityType, patch: Partial<Pick<ActivityType, 'points' | 'actif' | 'libelle'>>) =>
    run(
      `type-${type.id}`,
      () =>
        saveActivityType({
          id: type.id,
          libelle: patch.libelle ?? type.libelle,
          points: patch.points ?? type.points,
          actif: patch.actif ?? type.actif,
          ordre: type.ordre ?? 99,
        }),
      'Barème mis à jour.',
    );

  const addType = () => {
    const points = Number.parseInt(newTypePoints.replace(/\D/g, ''), 10);
    if (newTypeName.trim().length < 2) {
      setError('Le libellé doit contenir au moins 2 caractères.');
      return;
    }
    if (!Number.isFinite(points) || points < 1 || points > 100) {
      setError('Les points doivent être un nombre entre 1 et 100.');
      return;
    }
    setNewTypeName('');
    setNewTypePoints('1');
    void run(
      'new-type',
      () =>
        saveActivityType({
          libelle: newTypeName,
          points,
          actif: true,
          ordre: types.items.length + 1,
        }),
      'Nouveau type d’activité créé.',
    );
  };

  const addGroup = () => {
    if (newGroupName.trim().length < 2) {
      setError('Le nom du groupe doit contenir au moins 2 caractères.');
      return;
    }
    const name = newGroupName;
    setNewGroupName('');
    void run(
      'new-group',
      async () => {
        await createGroup(name);
        await refreshGroups();
      },
      'Groupe créé.',
    );
  };

  const addMember = () => {
    if (newMemberName.trim().length < 2) {
      setError('Indiquez le nom complet du membre (2 caractères minimum).');
      return;
    }
    if (!EMAIL_RE.test(newMemberEmail.trim())) {
      setError('L’adresse e-mail du membre n’est pas valide.');
      return;
    }
    if (newMemberPassword.length < 6) {
      setError('Le mot de passe provisoire doit contenir au moins 6 caractères.');
      return;
    }

    const name = newMemberName.trim();
    const email = newMemberEmail.trim();
    const password = newMemberPassword;
    const groupId = newMemberGroupId;

    void run(
      'new-member',
      async () => {
        await createMemberAccount({ nom: name, email, password, groupId });
        setNewMemberName('');
        setNewMemberEmail('');
        setNewMemberPassword('');
        setNewMemberGroupId(null);
      },
      `Compte créé pour ${email}. Transmettez-lui son mot de passe provisoire.`,
    );
  };

  const selectedMember = members.find((item) => item.id === selectedMemberId) ?? null;
  const groupName = (groupId: string | null) =>
    groups.find((item) => item.id === groupId)?.nom ?? 'Aucun groupe';

  return (
    <Screen safeTop={false}>
      <View style={{ gap: 4 }}>
        <AppText variant="title">Administration</AppText>
        <AppText variant="body" tone="muted">
          Barèmes, groupes et rôles. Les modifications s’appliquent immédiatement.
        </AppText>
      </View>

      {notice ? <Banner icon="checkmark-circle-outline" text={notice} tone="success" /> : null}
      {error ? <Banner icon="alert-circle-outline" text={error} tone="error" /> : null}

      <Card style={{ gap: 14 }}>
        <SectionHeader title="Barème des activités" subtitle={`${types.items.length} type(s)`} />
        {types.loading ? <LoadingScreen label="Chargement…" /> : null}
        {types.items.map((type) => (
          <View
            key={type.id}
            style={{
              borderWidth: 1,
              borderColor: colors.border,
              borderRadius: 10,
              padding: 12,
              gap: 10,
            }}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <View style={{ flex: 1, gap: 2 }}>
                <AppText variant="subtitle" numberOfLines={2}>
                  {type.libelle}
                </AppText>
                <AppText variant="caption" tone="muted">
                  {type.actif ? 'Visible à la déclaration' : 'Désactivé'}
                </AppText>
              </View>
              <Badge label={type.actif ? 'Actif' : 'Inactif'} tone={type.actif ? 'success' : 'neutral'} />
            </View>

            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Pressable
                accessibilityLabel="Retirer un point"
                disabled={busyKey === `type-${type.id}`}
                onPress={() => void saveType(type, { points: Math.max(1, type.points - 1) })}
                style={{
                  width: 34,
                  height: 34,
                  borderRadius: 9,
                  borderWidth: 1,
                  borderColor: colors.border,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Ionicons name="remove" size={16} color={colors.primary} />
              </Pressable>
              <View style={{ minWidth: 64, alignItems: 'center' }}>
                <AppText variant="subtitle" tone="primary">
                  {formatPoints(type.points)} pts
                </AppText>
              </View>
              <Pressable
                accessibilityLabel="Ajouter un point"
                disabled={busyKey === `type-${type.id}`}
                onPress={() => void saveType(type, { points: type.points + 1 })}
                style={{
                  width: 34,
                  height: 34,
                  borderRadius: 9,
                  borderWidth: 1,
                  borderColor: colors.border,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Ionicons name="add" size={16} color={colors.primary} />
              </Pressable>
              <View style={{ flex: 1 }} />
              <Button
                disabled={busyKey === `type-${type.id}`}
                onPress={() => void saveType(type, { actif: !type.actif })}
                size="sm"
                title={type.actif ? 'Désactiver' : 'Activer'}
                variant="outline"
              />
            </View>
          </View>
        ))}

        <View style={{ gap: 10, borderTopWidth: 1, borderTopColor: colors.border, paddingTop: 14 }}>
          <AppText variant="label">Créer un type d’activité</AppText>
          <Field
            label="Libellé"
            maxLength={120}
            onChangeText={setNewTypeName}
            placeholder="Visite à domicile"
            value={newTypeName}
          />
          <View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-end' }}>
            <View style={{ flex: 1 }}>
              <Field
                keyboardType="number-pad"
                label="Points"
                onChangeText={setNewTypePoints}
                value={newTypePoints}
              />
            </View>
            <View style={{ flex: 1.4 }}>
              <Button
                loading={busyKey === 'new-type'}
                onPress={addType}
                size="sm"
                title="Créer le type"
                variant="outline"
              />
            </View>
          </View>
        </View>
      </Card>

      <Card style={{ gap: 14 }}>
        <SectionHeader title="Groupes" subtitle={`${groups.length} groupe(s)`} />
        {groups.length === 0 ? (
          <AppText variant="caption" tone="muted">
            Aucun groupe. Créez le premier groupe pour organiser les membres.
          </AppText>
        ) : (
          groups.map((group) => {
            const count = members.filter((item) => item.groupId === group.id).length;
            return (
              <View
                key={group.id}
                style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}
              >
                <View
                  style={{
                    width: 36,
                    height: 36,
                    borderRadius: 18,
                    backgroundColor: 'rgba(27,42,92,0.06)',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Ionicons name="people-outline" size={18} color={colors.primary} />
                </View>
                <View style={{ flex: 1 }}>
                  <AppText variant="subtitle" numberOfLines={1}>
                    {group.nom}
                  </AppText>
                  <AppText variant="caption" tone="muted">
                    {count} membre{count > 1 ? 's' : ''}
                  </AppText>
                </View>
                <AppText variant="caption" tone="muted">
                  {group.id}
                </AppText>
              </View>
            );
          })
        )}

        <View style={{ gap: 10, borderTopWidth: 1, borderTopColor: colors.border, paddingTop: 14 }}>
          <Field
            label="Nouveau groupe"
            onChangeText={setNewGroupName}
            placeholder="Groupe de quartier"
            value={newGroupName}
          />
          <Button
            loading={busyKey === 'new-group'}
            onPress={addGroup}
            size="sm"
            title="Créer le groupe"
            variant="outline"
          />
        </View>
      </Card>

      <Card style={{ gap: 14 }}>
        <SectionHeader
          title="Créer un compte membre"
          subtitle="Le membre se connectera avec ces identifiants"
        />
        <Field
          autoComplete="off"
          label="Nom complet"
          maxLength={80}
          onChangeText={setNewMemberName}
          placeholder="Grâce MABIALA"
          value={newMemberName}
        />
        <Field
          autoCapitalize="none"
          autoComplete="off"
          keyboardType="email-address"
          label="Adresse e-mail"
          onChangeText={setNewMemberEmail}
          placeholder="membre@exemple.com"
          value={newMemberEmail}
        />
        <Field
          autoCapitalize="none"
          autoComplete="new-password"
          label="Mot de passe provisoire"
          onChangeText={setNewMemberPassword}
          placeholder="••••••••"
          secureTextEntry
          hint="6 caractères minimum. Communiquez-le au membre ; il pourra le réinitialiser ensuite."
          value={newMemberPassword}
        />

        <View style={{ gap: 8 }}>
          <AppText variant="label">Groupe (optionnel)</AppText>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {([{ id: null as string | null, nom: 'Aucun groupe' }, ...groups]).map((group) => {
              const active = newMemberGroupId === group.id;
              return (
                <Pressable
                  key={group.id ?? 'none'}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: active }}
                  onPress={() => setNewMemberGroupId(group.id)}
                  style={{
                    paddingHorizontal: 12,
                    paddingVertical: 7,
                    borderRadius: 999,
                    borderWidth: 1,
                    borderColor: active ? colors.primary : colors.border,
                    backgroundColor: active ? colors.primary : colors.surface,
                  }}
                >
                  <AppText
                    variant="caption"
                    style={{
                      color: active ? '#FFFFFF' : colors.text,
                      fontFamily: typefaces.medium,
                    }}
                  >
                    {group.nom}
                  </AppText>
                </Pressable>
              );
            })}
          </View>
        </View>

        <Button
          icon="person-add-outline"
          loading={busyKey === 'new-member'}
          onPress={addMember}
          size="sm"
          title="Créer le compte"
          variant="outline"
        />
      </Card>

      <Card style={{ gap: 12 }}>
        <SectionHeader title="Membres" subtitle={`${members.length} compte(s)`} />
        {membersError ? <Banner icon="alert-circle-outline" text={membersError} tone="error" /> : null}
        {members.length === 0 ? (
          <AppText variant="caption" tone="muted">
            Aucun membre pour le moment.
          </AppText>
        ) : (
          members.map((member) => {
            const isSelected = member.id === selectedMemberId;
            return (
              <View key={member.id}>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => setSelectedMemberId(isSelected ? null : member.id)}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 10,
                    paddingVertical: 6,
                  }}
                >
                  <Avatar name={member.nom} size={36} tone={isSelected ? 'gold' : 'primary'} />
                  <View style={{ flex: 1 }}>
                    <AppText variant="label" numberOfLines={1}>
                      {member.nom}
                    </AppText>
                    <AppText variant="caption" tone="muted">
                      {ROLE_LABELS[member.role]} · {groupName(member.groupId)}
                    </AppText>
                  </View>
                  <Ionicons
                    name={isSelected ? 'chevron-up' : 'chevron-down'}
                    size={17}
                    color={colors.textMuted}
                  />
                </Pressable>

                {isSelected ? (
                  <View
                    style={{
                      gap: 10,
                      backgroundColor: colors.background,
                      borderRadius: 10,
                      padding: 12,
                      marginTop: 4,
                    }}
                  >
                    <AppText variant="caption" tone="muted">
                      Rôle
                    </AppText>
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                      {ROLES.map((role) => {
                        const active = member.role === role;
                        const self = member.id === profile.id;
                        return (
                          <Pressable
                            key={role}
                            accessibilityRole="radio"
                            accessibilityState={{ selected: active, disabled: self }}
                            disabled={self || busyKey === `role-${member.id}`}
                            onPress={() =>
                              void run(
                                `role-${member.id}`,
                                () => setMemberRole(member.id, role),
                                `Rôle de ${member.nom} mis à jour.`,
                              )
                            }
                            style={{
                              paddingHorizontal: 12,
                              paddingVertical: 7,
                              borderRadius: 999,
                              borderWidth: 1,
                              borderColor: active ? colors.primary : colors.border,
                              backgroundColor: active ? colors.primary : colors.surface,
                              opacity: self ? 0.5 : 1,
                            }}
                          >
                            <AppText
                              variant="caption"
                              style={{
                                color: active ? '#FFFFFF' : colors.text,
                                fontFamily: typefaces.medium,
                              }}
                            >
                              {ROLE_LABELS[role]}
                            </AppText>
                          </Pressable>
                        );
                      })}
                    </View>
                    {member.id === profile.id ? (
                      <AppText variant="caption" tone="muted">
                        Vous ne pouvez pas modifier votre propre rôle.
                      </AppText>
                    ) : null}

                    <AppText variant="caption" tone="muted">
                      Groupe
                    </AppText>
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                      {[{ id: null as string | null, nom: 'Aucun' }, ...groups].map((group) => {
                        const active = member.groupId === group.id;
                        return (
                          <Pressable
                            key={group.id ?? 'none'}
                            accessibilityRole="radio"
                            accessibilityState={{ selected: active }}
                            disabled={busyKey === `group-${member.id}`}
                            onPress={() =>
                              void run(
                                `group-${member.id}`,
                                () => setMemberGroup(member.id, group.id),
                                `${member.nom} a été affecté au groupe ${group.nom}.`,
                              )
                            }
                            style={{
                              paddingHorizontal: 12,
                              paddingVertical: 7,
                              borderRadius: 999,
                              borderWidth: 1,
                              borderColor: active ? colors.primary : colors.border,
                              backgroundColor: active ? colors.primary : colors.surface,
                            }}
                          >
                            <AppText
                              variant="caption"
                              style={{
                                color: active ? '#FFFFFF' : colors.text,
                                fontFamily: typefaces.medium,
                              }}
                            >
                              {group.nom}
                            </AppText>
                          </Pressable>
                        );
                      })}
                    </View>
                  </View>
                ) : null}
              </View>
            );
          })
        )}
      </Card>

      <Banner
        icon="information-circle-outline"
        text="Un membre ne peut jamais modifier son rôle ni ses points : seules les règles Firestore et un administrateur peuvent le faire."
        tone="info"
      />
    </Screen>
  );
}
