import { useCallback, useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { colors, formatPoints, type Role } from '@engagement/shared';
import { canManageMembers, isAdmin } from '@engagement/shared';

import { firebaseErrorMessage, useAuth } from '../auth-context';
import { createMemberAccount } from '../admin-accounts';
import { confirmAction } from '../confirm';
import {
  createGroup,
  createLeaderGroup,
  fetchGroups,
  saveActivityType,
  setMemberGroup,
  setMemberResponsable,
  setMemberRole,
  subscribeMembers,
  updateGroupName,
  type ActivityType,
  type GroupItem,
  type MemberItem,
} from '../db';
import { useActivityTypes } from '../hooks';
import { ROLE_LABELS } from '../labels';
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
} from '../ui';

const ROLES: Role[] = ['membre', 'validateur', 'leader', 'responsable', 'admin'];
const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

export default function GestionScreen() {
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
  const [leaderGroupName, setLeaderGroupName] = useState('');
  const [leaderRename, setLeaderRename] = useState('');
  const [newAccountName, setNewAccountName] = useState('');
  const [newAccountEmail, setNewAccountEmail] = useState('');
  const [newAccountPassword, setNewAccountPassword] = useState('');
  const [newAccountRole, setNewAccountRole] = useState<'membre' | 'leader' | 'responsable'>('membre');
  const [newAccountGroupId, setNewAccountGroupId] = useState<string | null>(null);
  const [newAccountResponsableId, setNewAccountResponsableId] = useState<string | null>(null);
  const [selectedMemberId, setSelectedMemberId] = useState<string | null>(null);

  const isAdminRole = isAdmin(profile?.role);
  const isLeaderRole = profile?.role === 'leader';
  const isResponsableRole = profile?.role === 'responsable';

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
    if (!profile || (!isAdminRole && !isLeaderRole && !isResponsableRole)) return;
    const unsubscribe = subscribeMembers(
      (items) => {
        setMembers(items);
        setMembersError(null);
      },
      (nextError) => setMembersError(firebaseErrorMessage(nextError)),
    );
    return unsubscribe;
  }, [profile, isAdminRole, isLeaderRole, isResponsableRole]);

  if (!profile) return <LoadingScreen />;

  if (!isAdminRole && !isLeaderRole && !isResponsableRole) {
    return (
      <Screen safeTop={false}>
        <Card>
          <EmptyState
            icon="lock-closed-outline"
            title="Accès réservé"
            text="Cet espace est réservé aux coordonnateurs, leaders et administrateurs."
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

  const groupName = (groupId: string | null) =>
    groups.find((item) => item.id === groupId)?.nom ?? 'Aucun groupe';
  const responsableName = (responsableUid: string | null | undefined) =>
    members.find((item) => item.id === responsableUid)?.nom ?? 'Aucun coordonnateur';
  const responsables = members.filter((item) => item.role === 'responsable');

  // ---------------------------- Admin actions ----------------------------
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
      'Barème mis a jour.',
    );

  const addType = () => {
    const points = Number.parseInt(newTypePoints.replace(/\D/g, ''), 10);
    if (newTypeName.trim().length < 2) {
      setError('Le libelle doit contenir au moins 2 caractères.');
      return;
    }
    if (!Number.isFinite(points) || points < 1 || points > 100) {
      setError('Les points doivent etre un nombre entre 1 et 100.');
      return;
    }
    const name = newTypeName;
    setNewTypeName('');
    setNewTypePoints('1');
    void run(
      'new-type',
      () =>
        saveActivityType({
          libelle: name,
          points,
          actif: true,
          ordre: types.items.length + 1,
        }),
      "Nouveau type d'activite créé.",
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

  const createAccount = (opts: {
    role: 'membre' | 'leader' | 'responsable';
    groupId: string | null;
    responsableUid?: string | null;
    onSuccess?: () => void;
  }) => {
    if (newAccountName.trim().length < 2) {
      setError('Indiquez le nom complet (2 caractères minimum).');
      return;
    }
    if (!EMAIL_RE.test(newAccountEmail.trim())) {
      setError('L’adresse e-mail n’est pas valide.');
      return;
    }
    if (newAccountPassword.length < 6) {
      setError('Le mot de passe provisoire doit contenir au moins 6 caractères.');
      return;
    }

    const nom = newAccountName.trim();
    const email = newAccountEmail.trim();
    const password = newAccountPassword;
    void run(
      'new-account',
      async () => {
        // Les règles imposent role:'membre' et responsableUid:null à la création.
        // Le leader/coordonnateur est promu ensuite avec la session admin connectée.
        const uid = await createMemberAccount({ nom, email, password });
        if (opts.role === 'leader' || opts.role === 'responsable') {
          await setMemberRole(uid, opts.role);
        }
        if (opts.groupId) {
          await setMemberGroup(uid, opts.groupId);
        }
        if (opts.role === 'leader' && opts.responsableUid) {
          await setMemberResponsable(uid, opts.responsableUid);
        }
        setNewAccountName('');
        setNewAccountEmail('');
        setNewAccountPassword('');
        setNewAccountRole('membre');
        setNewAccountGroupId(null);
        setNewAccountResponsableId(null);
        await refreshGroups();
        opts.onSuccess?.();
      },
      opts.role === 'leader'
        ? `Compte leader créé pour ${email}. Il pourra créer son équipe à sa connexion.`
        : opts.role === 'responsable'
          ? `Compte coordonnateur créé pour ${email}. Il pourra valider les déclarations des leaders rattachés.`
          : `Compte membre créé pour ${email}. Transmettez-lui son mot de passe provisoire.`,
    );
  };

  // ---------------------------- Leader actions ---------------------------
  const ownGroup = isLeaderRole ? groups.find((g) => g.id === profile.groupId) ?? null : null;
  const leaderMembers = isLeaderRole && profile.groupId
    ? members.filter((m) => m.groupId === profile.groupId)
    : [];

  const handleCreateOwnGroup = () => {
    if (leaderGroupName.trim().length < 2) {
      setError("Le nom de l'equipe doit contenir au moins 2 caracteres.");
      return;
    }
    const name = leaderGroupName.trim();
    void run(
      'create-own-group',
      async () => {
        await createLeaderGroup(profile, name);
        setLeaderGroupName('');
        await refreshGroups();
      },
      'Votre équipe a été créée. Vous pouvez maintenant y ajouter des membres.',
    );
  };

  const handleRenameOwnGroup = () => {
    if (!profile.groupId) return;
    if (leaderRename.trim().length < 2) {
      setError('Le nom doit contenir au moins 2 caractères.');
      return;
    }
    const name = leaderRename.trim();
    void run(
      'rename-group',
      async () => {
        await updateGroupName(profile.groupId as string, name);
        setLeaderRename('');
        await refreshGroups();
      },
      'Nom de l\'équipe mis a jour.',
    );
  };

  const handleAddMemberToOwnGroup = () => {
    if (!profile.groupId) return;
    createAccount({
      role: 'membre',
      groupId: profile.groupId,
      onSuccess: () => undefined,
    });
  };

  const handleRemoveFromGroup = async (member: MemberItem) => {
    const confirmed = await confirmAction({
      title: 'Retirer ce membre ?',
      message: `${member.nom} sera retiré de votre équipe. Il ne perdra pas son compte ni ses points.`,
      confirmLabel: 'Retirer',
      destructive: true,
    });
    if (!confirmed) return;
    void run(
      `remove-${member.id}`,
      () => setMemberGroup(member.id, null),
      `${member.nom} a ete retiré de votre équipe.`,
    );
  };

  const handleAddExistingMember = (member: MemberItem) => {
    if (!profile.groupId) return;
    void run(
      `add-${member.id}`,
      () => setMemberGroup(member.id, profile.groupId as string),
      `${member.nom} a ete ajoute a votre équipe.`,
    );
  };

  // --------------------------- Coordonnateur ------------------------------
  if (isResponsableRole) {
    const leaders = members.filter((item) => item.responsableUid === profile.id);
    return (
      <Screen safeTop={false}>
        <View style={{ gap: 4 }}>
          <AppText variant="title">Mes leaders</AppText>
          <AppText variant="body" tone="muted">
            Vous pilotez les leaders rattachés à votre compte. Validez leurs déclarations depuis l’onglet Validation.
          </AppText>
        </View>
        {membersError ? <Banner icon="alert-circle-outline" text={membersError} tone="error" /> : null}
        <Card style={{ gap: 12 }}>
          <SectionHeader title="Leaders rattachés" subtitle={`${leaders.length} leader(s)`} />
          {leaders.length === 0 ? (
            <EmptyState
              icon="people-outline"
              title="Aucun leader rattaché"
              text="Un administrateur peut rattacher des leaders à votre compte."
            />
          ) : (
            leaders.map((leader) => (
              <View key={leader.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <Avatar name={leader.nom} size={36} />
                <View style={{ flex: 1 }}>
                  <AppText variant="label" numberOfLines={1}>{leader.nom}</AppText>
                  <AppText variant="caption" tone="muted">{groupName(leader.groupId)}</AppText>
                </View>
                <Badge label={ROLE_LABELS[leader.role]} tone="primary" />
              </View>
            ))
          )}
        </Card>
      </Screen>
    );
  }

  // ---------------------------- Leader view ------------------------------
  if (isLeaderRole) {
    const unassignedMembers = members.filter((m) => m.role === 'membre' && !m.groupId);

    return (
      <Screen safeTop={false}>
        <View style={{ gap: 4 }}>
          <AppText variant="title">Mon équipe</AppText>
          <AppText variant="body" tone="muted">
            Créez votre équipe et ajoutez vos membres. Vous pouvez valider les déclarations de votre groupe.
          </AppText>
        </View>

        {notice ? <Banner icon="checkmark-circle-outline" text={notice} tone="success" /> : null}
        {error ? <Banner icon="alert-circle-outline" text={error} tone="error" /> : null}
        {membersError ? <Banner icon="alert-circle-outline" text={membersError} tone="error" /> : null}

        {!profile.groupId ? (
          <Card style={{ gap: 14 }}>
            <SectionHeader
              title="Creer mon equipe"
              subtitle="Donnez un nom a votre groupe pour commencer"
            />
            <Banner
              icon="information-circle-outline"
              text="Vous pourrez ensuite ajouter des membres et valider leurs declarations."
              tone="info"
            />
            <Field
              label="Nom de l'équipe"
              onChangeText={setLeaderGroupName}
              placeholder="Équipe quartier Nord"
              value={leaderGroupName}
            />
            <Button
              icon="people-outline"
              loading={busyKey === 'create-own-group'}
              onPress={handleCreateOwnGroup}
              title="Créer mon équipe"
            />
          </Card>
        ) : (
          <>
            <Card style={{ gap: 14 }}>
              <SectionHeader
                title={ownGroup?.nom ?? 'Mon equipe'}
                subtitle={`${leaderMembers.length} membre${leaderMembers.length > 1 ? 's' : ''}`}
              />
              <Field
                label="Renommer l'equipe"
                onChangeText={setLeaderRename}
                placeholder={ownGroup?.nom ?? "Nom de l'équipe"}
                value={leaderRename}
              />
              <Button
                icon="create-outline"
                loading={busyKey === 'rename-group'}
                onPress={handleRenameOwnGroup}
                size="sm"
                title="Renommer"
                variant="outline"
              />
            </Card>

            <Card style={{ gap: 14 }}>
              <SectionHeader title="Créer un compte membre" subtitle="Le membre sera ajoute a votre équipe" />
              <Field
                autoComplete="off"
                label="Nom complet"
                maxLength={80}
                onChangeText={setNewAccountName}
                placeholder="Grâce MABIALA"
                value={newAccountName}
              />
              <Field
                autoCapitalize="none"
                autoComplete="off"
                keyboardType="email-address"
                label="Adresse e-mail"
                onChangeText={setNewAccountEmail}
                placeholder="membre@exemple.com"
                value={newAccountEmail}
              />
              <Field
                autoCapitalize="none"
                autoComplete="new-password"
                label="Mot de passe provisoire"
                onChangeText={setNewAccountPassword}
                placeholder="********"
                secureTextEntry
                hint="6 caractères minimum. Communiquez-le au membre."
                value={newAccountPassword}
              />
              <Button
                icon="person-add-outline"
                loading={busyKey === 'new-account'}
                onPress={handleAddMemberToOwnGroup}
                size="sm"
                title="Créer et ajouter a mon équipe"
                variant="outline"
              />
            </Card>

            <Card style={{ gap: 12 }}>
              <SectionHeader title="Membres de l'equipe" subtitle="Retirez un membre si besoin" />
              {leaderMembers.length === 0 ? (
                <EmptyState
                  icon="people-outline"
                  title="Aucun membre"
                  text="Creez un compte membre ou ajoutez un membre existant sans groupe."
                />
              ) : (
                leaderMembers.map((member) => (
                  <View
                    key={member.id}
                    style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 4 }}
                  >
                    <Avatar name={member.nom} size={36} />
                    <View style={{ flex: 1 }}>
                      <AppText variant="label" numberOfLines={1}>{member.nom}</AppText>
                      <AppText variant="caption" tone="muted">{ROLE_LABELS[member.role]}</AppText>
                    </View>
                    {member.id !== profile.id ? (
                      <Button
                        disabled={busyKey === `remove-${member.id}`}
                        icon="person-remove-outline"
                        onPress={() => void handleRemoveFromGroup(member)}
                        size="sm"
                        title="Retirer"
                        variant="danger"
                      />
                    ) : (
                      <Badge label="Vous" tone="primary" />
                    )}
                  </View>
                ))
              )}
            </Card>

            {unassignedMembers.length > 0 ? (
              <Card style={{ gap: 12 }}>
                <SectionHeader title="Membres sans groupe" subtitle="Ajoutez-les a votre equipe" />
                {unassignedMembers.map((member) => (
                  <View
                    key={member.id}
                    style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 4 }}
                  >
                    <Avatar name={member.nom} size={36} tone="gold" />
                    <View style={{ flex: 1 }}>
                      <AppText variant="label" numberOfLines={1}>{member.nom}</AppText>
                      <AppText variant="caption" tone="muted">{member.email}</AppText>
                    </View>
                    <Button
                      disabled={busyKey === `add-${member.id}`}
                      icon="person-add-outline"
                      onPress={() => handleAddExistingMember(member)}
                      size="sm"
                      title="Ajouter"
                      variant="outline"
                    />
                  </View>
                ))}
              </Card>
            ) : null}
          </>
        )}

        <Banner
          icon="information-circle-outline"
          text="Un leader ne peut pas modifier les roles ni les baremes. Ces actions sont reservees a l'administrateur."
          tone="info"
        />
      </Screen>
    );
  }

  // ---------------------------- Admin view -------------------------------
  const selectedMember = members.find((item) => item.id === selectedMemberId) ?? null;

  return (
    <Screen safeTop={false}>
      <View style={{ gap: 4 }}>
        <AppText variant="title">Gestion</AppText>
        <AppText variant="body" tone="muted">
          Barèmes, groupes, comptes et roles. Les modifications s'appliquent immediatement.
        </AppText>
      </View>

      {notice ? <Banner icon="checkmark-circle-outline" text={notice} tone="success" /> : null}
      {error ? <Banner icon="alert-circle-outline" text={error} tone="error" /> : null}

      <Card style={{ gap: 14 }}>
        <SectionHeader title="Barème des activités" subtitle={`${types.items.length} type(s)`} />
        {types.loading ? <LoadingScreen label="Chargement..." /> : null}
        {types.items.map((type) => (
          <View
            key={type.id}
            style={{ borderWidth: 1, borderColor: colors.border, borderRadius: 10, padding: 12, gap: 10 }}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <View style={{ flex: 1, gap: 2 }}>
                <AppText variant="subtitle" numberOfLines={2}>{type.libelle}</AppText>
                <AppText variant="caption" tone="muted">
                  {type.actif ? 'Visible a la déclaration' : 'Désactivé'}
                </AppText>
              </View>
              <Badge label={type.actif ? 'Actif' : 'Inactif'} tone={type.actif ? 'success' : 'neutral'} />
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Pressable
                accessibilityLabel="Retirer un point"
                disabled={busyKey === `type-${type.id}`}
                onPress={() => void saveType(type, { points: Math.max(1, type.points - 1) })}
                style={{ width: 34, height: 34, borderRadius: 9, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' }}
              >
                <Ionicons name="remove" size={16} color={colors.primary} />
              </Pressable>
              <View style={{ minWidth: 64, alignItems: 'center' }}>
                <AppText variant="subtitle" tone="primary">{formatPoints(type.points)} pts</AppText>
              </View>
              <Pressable
                accessibilityLabel="Ajouter un point"
                disabled={busyKey === `type-${type.id}`}
                onPress={() => void saveType(type, { points: type.points + 1 })}
                style={{ width: 34, height: 34, borderRadius: 9, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' }}
              >
                <Ionicons name="add" size={16} color={colors.primary} />
              </Pressable>
              <View style={{ flex: 1 }} />
              <Button
                disabled={busyKey === `type-${type.id}`}
                onPress={() => void saveType(type, { actif: !type.actif })}
                size="sm"
                title={type.actif ? 'Désactivér' : 'Activer'}
                variant="outline"
              />
            </View>
          </View>
        ))}

        <View style={{ gap: 10, borderTopWidth: 1, borderTopColor: colors.border, paddingTop: 14 }}>
          <AppText variant="label">Creer un type d'activite</AppText>
          <Field label="Libelle" maxLength={120} onChangeText={setNewTypeName} placeholder="Visite a domicile" value={newTypeName} />
          <View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-end' }}>
            <View style={{ flex: 1 }}>
              <Field keyboardType="number-pad" label="Points" onChangeText={setNewTypePoints} value={newTypePoints} />
            </View>
            <View style={{ flex: 1.4 }}>
              <Button loading={busyKey === 'new-type'} onPress={addType} size="sm" title="Créer le type" variant="outline" />
            </View>
          </View>
        </View>
      </Card>

      <Card style={{ gap: 14 }}>
        <SectionHeader title="Groupes" subtitle={`${groups.length} groupe(s)`} />
        {groups.length === 0 ? (
          <AppText variant="caption" tone="muted">Aucun groupe. Créez le premier groupe pour organiser les membres.</AppText>
        ) : (
          groups.map((group) => {
            const count = members.filter((item) => item.groupId === group.id).length;
            return (
              <View key={group.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: 'rgba(27,42,92,0.06)', alignItems: 'center', justifyContent: 'center' }}>
                  <Ionicons name="people-outline" size={18} color={colors.primary} />
                </View>
                <View style={{ flex: 1 }}>
                  <AppText variant="subtitle" numberOfLines={1}>{group.nom}</AppText>
                  <AppText variant="caption" tone="muted">{count} membre{count > 1 ? 's' : ''}</AppText>
                </View>
                <AppText variant="caption" tone="muted">{group.id === group.responsableUid ? 'Equipe leader' : group.id}</AppText>
              </View>
            );
          })
        )}
        <View style={{ gap: 10, borderTopWidth: 1, borderTopColor: colors.border, paddingTop: 14 }}>
          <Field label="Nouveau groupe" onChangeText={setNewGroupName} placeholder="Groupe de quartier" value={newGroupName} />
          <Button loading={busyKey === 'new-group'} onPress={addGroup} size="sm" title="Créer le groupe" variant="outline" />
        </View>
      </Card>

      <Card style={{ gap: 14 }}>
        <SectionHeader title="Créer un compte" subtitle="Membre, leader ou coordonnateur" />
        <Field autoComplete="off" label="Nom complet" maxLength={80} onChangeText={setNewAccountName} placeholder="Grâce MABIALA" value={newAccountName} />
        <Field autoCapitalize="none" autoComplete="off" keyboardType="email-address" label="Adresse e-mail" onChangeText={setNewAccountEmail} placeholder="personne@exemple.com" value={newAccountEmail} />
        <Field autoCapitalize="none" autoComplete="new-password" label="Mot de passe provisoire" onChangeText={setNewAccountPassword} placeholder="********" secureTextEntry hint="6 caractères minimum. Communiquez-le a la personne." value={newAccountPassword} />

        <View style={{ gap: 8 }}>
          <AppText variant="label">Role du compte</AppText>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {(['membre', 'leader', 'responsable'] as const).map((role) => {
              const active = newAccountRole === role;
              return (
                <Pressable
                  key={role}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: active }}
                  onPress={() => {
                    setNewAccountRole(role);
                    if (role !== 'membre') setNewAccountGroupId(null);
                    if (role !== 'leader') setNewAccountResponsableId(null);
                  }}
                  style={{ paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999, borderWidth: 1, borderColor: active ? colors.primary : colors.border, backgroundColor: active ? colors.primary : colors.surface }}
                >
                  <AppText variant="caption" style={{ color: active ? '#FFFFFF' : colors.text, fontFamily: typefaces.medium }}>
                    {ROLE_LABELS[role]}
                  </AppText>
                </Pressable>
              );
            })}
          </View>
          {newAccountRole === 'leader' ? (
            <AppText variant="caption" tone="muted">Le leader sera créé sans groupe : il créera son équipe lors de sa première connexion.</AppText>
          ) : null}
          {newAccountRole === 'responsable' ? (
            <AppText variant="caption" tone="muted">Le coordonnateur pilote les leaders qui lui seront rattachés.</AppText>
          ) : null}
        </View>

        {newAccountRole === 'leader' ? (
          <View style={{ gap: 8 }}>
            <AppText variant="label">Coordonnateur</AppText>
            {responsables.length === 0 ? (
              <AppText variant="caption" tone="muted">Créez d’abord un compte coordonnateur.</AppText>
            ) : (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                {[{ id: null as string | null, nom: 'Aucun' }, ...responsables].map((item) => {
                  const active = newAccountResponsableId === item.id;
                  return (
                    <Pressable
                      key={item.id ?? 'none'}
                      accessibilityRole="radio"
                      accessibilityState={{ selected: active }}
                      onPress={() => setNewAccountResponsableId(item.id)}
                      style={{ paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999, borderWidth: 1, borderColor: active ? colors.primary : colors.border, backgroundColor: active ? colors.primary : colors.surface }}
                    >
                      <AppText variant="caption" style={{ color: active ? '#FFFFFF' : colors.text, fontFamily: typefaces.medium }}>
                        {item.nom}
                      </AppText>
                    </Pressable>
                  );
                })}
              </View>
            )}
          </View>
        ) : null}

        {newAccountRole === 'membre' ? (
          <View style={{ gap: 8 }}>
            <AppText variant="label">Groupe (optionnel)</AppText>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {[{ id: null as string | null, nom: 'Aucun groupe' }, ...groups].map((group) => {
                const active = newAccountGroupId === group.id;
                return (
                  <Pressable
                    key={group.id ?? 'none'}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: active }}
                    onPress={() => setNewAccountGroupId(group.id)}
                    style={{ paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999, borderWidth: 1, borderColor: active ? colors.primary : colors.border, backgroundColor: active ? colors.primary : colors.surface }}
                  >
                    <AppText variant="caption" style={{ color: active ? '#FFFFFF' : colors.text, fontFamily: typefaces.medium }}>
                      {group.nom}
                    </AppText>
                  </Pressable>
                );
              })}
            </View>
          </View>
        ) : null}

        <Button
          icon="person-add-outline"
          loading={busyKey === 'new-account'}
          onPress={() => createAccount({
            role: newAccountRole,
            groupId: newAccountRole === 'membre' ? newAccountGroupId : null,
            responsableUid: newAccountRole === 'leader' ? newAccountResponsableId : null,
          })}
          size="sm"
          title={newAccountRole === 'leader' ? 'Creer le compte leader' : newAccountRole === 'responsable' ? 'Creer le compte coordonnateur' : 'Creer le compte membre'}
          variant="outline"
        />
      </Card>

      <Card style={{ gap: 12 }}>
        <SectionHeader title="Membres" subtitle={`${members.length} compte(s)`} />
        {membersError ? <Banner icon="alert-circle-outline" text={membersError} tone="error" /> : null}
        {members.length === 0 ? (
          <AppText variant="caption" tone="muted">Aucun membre pour le moment.</AppText>
        ) : (
          members.map((member) => {
            const isSelected = member.id === selectedMemberId;
            return (
              <View key={member.id}>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => setSelectedMemberId(isSelected ? null : member.id)}
                  style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 6 }}
                >
                  <Avatar name={member.nom} size={36} tone={isSelected ? 'gold' : 'primary'} />
                  <View style={{ flex: 1 }}>
                    <AppText variant="label" numberOfLines={1}>{member.nom}</AppText>
                    <AppText variant="caption" tone="muted">
                      {ROLE_LABELS[member.role]} - {groupName(member.groupId)}
                    </AppText>
                  </View>
                  <Ionicons name={isSelected ? 'chevron-up' : 'chevron-down'} size={17} color={colors.textMuted} />
                </Pressable>

                {isSelected ? (
                  <View style={{ gap: 10, backgroundColor: colors.background, borderRadius: 10, padding: 12, marginTop: 4 }}>
                    <AppText variant="caption" tone="muted">Role</AppText>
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
                            onPress={() => void run(`role-${member.id}`, () => setMemberRole(member.id, role), `Role de ${member.nom} mis a jour.`)}
                            style={{ paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999, borderWidth: 1, borderColor: active ? colors.primary : colors.border, backgroundColor: active ? colors.primary : colors.surface, opacity: self ? 0.5 : 1 }}
                          >
                            <AppText variant="caption" style={{ color: active ? '#FFFFFF' : colors.text, fontFamily: typefaces.medium }}>
                              {ROLE_LABELS[role]}
                            </AppText>
                          </Pressable>
                        );
                      })}
                    </View>
                    {member.id === profile.id ? (
                      <AppText variant="caption" tone="muted">Vous ne pouvez pas modifier votre propre role.</AppText>
                    ) : null}

                    <AppText variant="caption" tone="muted">Groupe</AppText>
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                      {[{ id: null as string | null, nom: 'Aucun' }, ...groups].map((group) => {
                        const active = member.groupId === group.id;
                        return (
                          <Pressable
                            key={group.id ?? 'none'}
                            accessibilityRole="radio"
                            accessibilityState={{ selected: active }}
                            disabled={busyKey === `group-${member.id}`}
                            onPress={() => void run(`group-${member.id}`, () => setMemberGroup(member.id, group.id), `${member.nom} a ete affecte au groupe ${group.nom}.`)}
                            style={{ paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999, borderWidth: 1, borderColor: active ? colors.primary : colors.border, backgroundColor: active ? colors.primary : colors.surface }}
                          >
                            <AppText variant="caption" style={{ color: active ? '#FFFFFF' : colors.text, fontFamily: typefaces.medium }}>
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
        text="Un membre ne peut jamais modifier son role ni ses points : seul l'administrateur peut le faire."
        tone="info"
      />
    </Screen>
  );
}
