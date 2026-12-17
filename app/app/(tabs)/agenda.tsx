import { useState } from 'react';
import { Linking, Pressable, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { asDate, colors } from '@engagement/shared';
import { canManageEvents, needsGroupForValidation } from '@engagement/shared';

import { firebaseErrorMessage, useAuth } from '../../src/auth-context';
import { confirmAction } from '../../src/confirm';
import { createEvent, deleteEvent, updateEvent, type EventItem } from '../../src/db';
import { useUpcomingEvents } from '../../src/hooks';
import { EVENT_META, EVENT_TYPES } from '../../src/labels';
import {
  AppText,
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
} from '../../src/ui';

function pad(value: number): string {
  return String(value).padStart(2, '0');
}

function tomorrow(): Date {
  const date = new Date();
  date.setDate(date.getDate() + 1);
  date.setHours(18, 30, 0, 0);
  return date;
}

function formatInputDate(date: Date): string {
  return `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()}`;
}

function parseDateTime(dateValue: string, timeValue: string): Date | null {
  const dateMatch = dateValue.trim().match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  const timeMatch = timeValue.trim().match(/^(\d{1,2}):(\d{2})$/);
  if (!dateMatch || !timeMatch) return null;

  const day = Number(dateMatch[1]);
  const month = Number(dateMatch[2]);
  const year = Number(dateMatch[3]);
  const hour = Number(timeMatch[1]);
  const minute = Number(timeMatch[2]);

  if (month < 1 || month > 12 || hour > 23 || minute > 59) return null;

  const date = new Date(year, month - 1, day, hour, minute, 0, 0);
  if (Number.isNaN(date.getTime())) return null;
  if (date.getDate() !== day || date.getMonth() !== month - 1) return null;
  if (date.getTime() < Date.now()) return null;

  return date;
}

function EventCard({
  event,
  canManage,
  onEdit,
  onDelete,
}: {
  event: EventItem;
  canManage: boolean;
  onEdit: (event: EventItem) => void;
  onDelete: (event: EventItem) => void;
}) {
  const date = asDate(event.dateDebut);
  const meta = EVENT_META[event.type];

  const openLink = async () => {
    if (!event.lien) return;
    try {
      await Linking.openURL(event.lien);
    } catch {
      // Lien invalide : on ignore silencieusement.
    }
  };

  return (
    <Card style={{ gap: 12 }}>
      <View style={{ flexDirection: 'row', gap: 12 }}>
        <View
          style={{
            width: 56,
            borderRadius: 10,
            backgroundColor: 'rgba(27,42,92,0.06)',
            alignItems: 'center',
            paddingVertical: 8,
            alignSelf: 'flex-start',
          }}
        >
          <AppText
            variant="caption"
            tone="muted"
            style={{ textTransform: 'uppercase', letterSpacing: 0.6 }}
          >
            {date ? date.toLocaleDateString('fr-FR', { month: 'short' }).replace('.', '') : '—'}
          </AppText>
          <AppText
            style={{ fontFamily: typefaces.displayBold, fontSize: 22, color: colors.primary }}
          >
            {date ? pad(date.getDate()) : '--'}
          </AppText>
        </View>

        <View style={{ flex: 1, gap: 4 }}>
          <Badge icon={meta.icon} label={meta.label} tone="primary" />
          <AppText variant="subtitle">{event.titre}</AppText>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Ionicons name="time-outline" size={14} color={colors.textMuted} />
            <AppText variant="caption" tone="muted">
              {date
                ? `${date.toLocaleDateString('fr-FR', {
                    weekday: 'long',
                    day: 'numeric',
                    month: 'long',
                  })} · ${pad(date.getHours())}:${pad(date.getMinutes())}`
                : 'Date à confirmer'}
            </AppText>
          </View>
        </View>
      </View>

      {event.description ? (
        <AppText variant="body" tone="muted">
          {event.description}
        </AppText>
      ) : null}

      {event.lien ? (
        <Button
          icon="open-outline"
          onPress={() => void openLink()}
          size="sm"
          title="Rejoindre la rencontre"
          variant="outline"
        />
      ) : null}

      {canManage ? (
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <View style={{ flex: 1 }}>
            <Button
              icon="create-outline"
              onPress={() => onEdit(event)}
              size="sm"
              title="Modifier"
              variant="outline"
            />
          </View>
          <View style={{ flex: 1 }}>
            <Button
              icon="trash-outline"
              onPress={() => onDelete(event)}
              size="sm"
              title="Supprimer"
              variant="danger"
            />
          </View>
        </View>
      ) : null}
    </Card>
  );
}

export default function AgendaScreen() {
  const { profile } = useAuth();
  const events = useUpcomingEvents();
  const canCreate = canManageEvents(profile?.role);
  const canManage = canManageEvents(profile?.role);
  const lacksGroup = needsGroupForValidation(profile?.role) && !profile?.groupId;

  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [titre, setTitre] = useState('');
  const [type, setType] = useState<EventItem['type']>('reunion');
  const initial = tomorrow();
  const [dateValue, setDateValue] = useState(formatInputDate(initial));
  const [timeValue, setTimeValue] = useState('18:30');
  const [lien, setLien] = useState('');
  const [description, setDescription] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  if (!profile) return <LoadingScreen />;

  const resetForm = () => {
    const next = tomorrow();
    setTitre('');
    setType('reunion');
    setDateValue(formatInputDate(next));
    setTimeValue('18:30');
    setLien('');
    setDescription('');
    setError(null);
  };

  const closeForm = () => {
    setFormOpen(false);
    setEditingId(null);
    setError(null);
  };

  const openCreate = () => {
    resetForm();
    setEditingId(null);
    setNotice(null);
    setFormOpen(true);
  };

  const openEdit = (event: EventItem) => {
    const date = asDate(event.dateDebut) ?? tomorrow();
    setTitre(event.titre);
    setType(event.type);
    setDateValue(formatInputDate(date));
    setTimeValue(`${pad(date.getHours())}:${pad(date.getMinutes())}`);
    setLien(event.lien ?? '');
    setDescription(event.description ?? '');
    setEditingId(event.id);
    setError(null);
    setNotice(null);
    setFormOpen(true);
  };

  const handleSave = async () => {
    setError(null);
    setNotice(null);

    if (titre.trim().length < 2) {
      setError('Donnez un titre à la rencontre (2 caractères minimum).');
      return;
    }

    const date = parseDateTime(dateValue, timeValue);
    if (!date) {
      setError('Date ou heure invalide. Utilisez le format JJ/MM/AAAA et HH:MM, dans le futur.');
      return;
    }

    if (lien.trim() && (!/^https?:\/\//i.test(lien.trim()) || lien.trim().length < 5)) {
      setError('Le lien doit commencer par http:// ou https://.');
      return;
    }

    if (description.trim().length > 2000) {
      setError('La description ne peut pas dépasser 2 000 caractères.');
      return;
    }

    setBusy(true);
    try {
      if (editingId) {
        await updateEvent(editingId, {
          titre,
          type,
          dateDebut: date,
          lien: lien.trim() || null,
          description: description.trim() || null,
        });
        setNotice('La rencontre a été mise à jour.');
      } else {
        await createEvent({
          profile,
          titre,
          type,
          dateDebut: date,
          lien: lien.trim() || null,
          description: description.trim() || null,
        });
        setNotice('La rencontre a été publiée pour les membres.');
      }
      closeForm();
      resetForm();
    } catch (nextError) {
      setError(firebaseErrorMessage(nextError));
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (event: EventItem) => {
    const confirmed = await confirmAction({
      title: 'Supprimer cette rencontre ?',
      message: `« ${event.titre} » sera retirée de l’agenda de tous les membres. Cette action est définitive.`,
      confirmLabel: 'Supprimer',
      destructive: true,
    });
    if (!confirmed) return;

    setError(null);
    setNotice(null);
    setBusy(true);
    try {
      await deleteEvent(event.id);
      if (editingId === event.id) {
        closeForm();
        resetForm();
      }
      setNotice('La rencontre a été supprimée.');
    } catch (nextError) {
      setError(firebaseErrorMessage(nextError));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 12 }}>
        <View style={{ flex: 1, gap: 4 }}>
          <AppText variant="title">Agenda</AppText>
          <AppText variant="body" tone="muted">
            Réunions, programmes et mobilisations à venir.
          </AppText>
        </View>
        {canCreate && !lacksGroup ? (
          <Button
            icon={formOpen ? 'close' : 'add'}
            onPress={() => {
              if (formOpen) {
                closeForm();
              } else {
                openCreate();
              }
            }}
            size="sm"
            title={formOpen ? 'Fermer' : 'Créer'}
            variant="outline"
          />
        ) : null}
      </View>

      {notice ? <Banner icon="checkmark-circle-outline" text={notice} tone="success" /> : null}

      {canCreate && lacksGroup ? (
        <Banner
          icon="information-circle-outline"
          text="Votre compte n'est rattache a aucun groupe. Creez votre equipe ou contactez un administrateur pour publier des rencontres."
          tone="warning"
        />
      ) : null}

      {formOpen ? (
        <Card style={{ gap: 14 }}>
          <SectionHeader
            title={editingId ? 'Modifier la rencontre' : 'Nouvelle rencontre'}
            subtitle={
              editingId
                ? 'Les membres verront les changements immédiatement'
                : 'Visible par tous les membres'
            }
          />
          <Field
            label="Titre"
            maxLength={120}
            onChangeText={setTitre}
            placeholder="Réunion de coordination"
            value={titre}
          />

          <View style={{ gap: 6 }}>
            <AppText variant="label">Type</AppText>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {EVENT_TYPES.map((item) => {
                const selected = item === type;
                return (
                  <Pressable
                    key={item}
                    accessibilityRole="radio"
                    accessibilityState={{ selected }}
                    onPress={() => setType(item)}
                    style={{
                      paddingHorizontal: 12,
                      paddingVertical: 8,
                      borderRadius: 999,
                      borderWidth: 1,
                      borderColor: selected ? colors.primary : colors.border,
                      backgroundColor: selected ? colors.primary : colors.surface,
                    }}
                  >
                    <AppText
                      variant="caption"
                      style={{ color: selected ? '#FFFFFF' : colors.text, fontFamily: typefaces.medium }}
                    >
                      {EVENT_META[item].label}
                    </AppText>
                  </Pressable>
                );
              })}
            </View>
          </View>

          <View style={{ flexDirection: 'row', gap: 10 }}>
            <View style={{ flex: 1.4 }}>
              <Field
                keyboardType="numbers-and-punctuation"
                label="Date"
                onChangeText={setDateValue}
                placeholder="JJ/MM/AAAA"
                value={dateValue}
              />
            </View>
            <View style={{ flex: 1 }}>
              <Field
                keyboardType="numbers-and-punctuation"
                label="Heure"
                onChangeText={setTimeValue}
                placeholder="HH:MM"
                value={timeValue}
              />
            </View>
          </View>

          <Field
            autoCapitalize="none"
            keyboardType="url"
            label="Lien de la rencontre (optionnel)"
            onChangeText={setLien}
            placeholder="https://meet.example.com/…"
            value={lien}
          />
          <Field
            label="Description (optionnel)"
            maxLength={2000}
            multiline
            onChangeText={setDescription}
            placeholder="Ordre du jour, lieu, informations pratiques…"
            value={description}
          />

          {error ? <Banner icon="alert-circle-outline" text={error} tone="error" /> : null}

          <Button
            icon={editingId ? 'save-outline' : 'calendar-outline'}
            loading={busy}
            onPress={handleSave}
            title={editingId ? 'Enregistrer les modifications' : 'Publier la rencontre'}
          />
        </Card>
      ) : null}

      {events.error ? (
        <Banner icon="alert-circle-outline" text={events.error} tone="error" />
      ) : null}

      {events.loading ? <LoadingScreen label="Chargement de l’agenda…" /> : null}

      {!events.loading && events.items.length === 0 ? (
        <Card>
          <EmptyState
            icon="calendar-outline"
            title="Aucune rencontre à venir"
            text={
              canCreate
                ? 'Publiez la prochaine réunion ou le prochain programme de votre groupe.'
                : 'Les rencontres publiées par votre responsable apparaîtront ici.'
            }
            action={
              canCreate && !lacksGroup && !formOpen ? (
                <Button
                  onPress={openCreate}
                  size="sm"
                  title="Créer une rencontre"
                  variant="outline"
                />
              ) : undefined
            }
          />
        </Card>
      ) : (
        <View style={{ gap: 12 }}>
          {events.items.map((event) => (
            <EventCard
              canManage={canManage}
              event={event}
              key={event.id}
              onDelete={(item) => void handleDelete(item)}
              onEdit={openEdit}
            />
          ))}
        </View>
      )}
    </Screen>
  );
}
