import { Redirect, Tabs } from 'expo-router';
import { View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { colors } from '@engagement/shared';
import { canManageMembers, canValidate, isResponsable, needsGroupForValidation } from '@engagement/shared';

import { useAuth } from '../../src/auth-context';
import ConfigurationScreen from '../../src/components/ConfigurationScreen';
import {
  AppText,
  Banner,
  Button,
  LoadingScreen,
  typefaces,
} from '../../src/ui';

function PreparingProfile({
  error,
  onSignOut,
}: {
  error: string | null;
  onSignOut: () => void;
}) {
  return (
    <View
      style={{
        flex: 1,
        backgroundColor: colors.background,
        alignItems: 'center',
        justifyContent: 'center',
        padding: 24,
        gap: 16,
      }}
    >
      {error ? (
        <>
          <Banner icon="alert-circle-outline" text={error} tone="error" />
          <AppText variant="caption" tone="muted" align="center">
            Votre profil n'a pas pu etre charge. Deconnectez-vous puis reconnectez-vous.
          </AppText>
        </>
      ) : (
        <>
          <LoadingScreen label="Preparation de votre profil..." />
          <AppText variant="caption" tone="muted" align="center">
            Si cet ecran persiste, deconnectez-vous puis reconnectez-vous.
          </AppText>
        </>
      )}
      <Button onPress={onSignOut} title="Se deconnecter" variant="outline" />
    </View>
  );
}

export default function TabsLayout() {
  const { configured, initializing, user, profile, profileError, signOutUser } = useAuth();

  if (!configured) return <ConfigurationScreen />;
  if (initializing) return <LoadingScreen />;
  if (!user) return <Redirect href="/connexion" />;
  if (!profile) {
    return <PreparingProfile error={profileError} onSignOut={() => void signOutUser()} />;
  }

  const showValidation = canValidate(profile.role) && !(needsGroupForValidation(profile.role) && !profile.groupId);
  const showGestion = canManageMembers(profile.role) || isResponsable(profile.role);
  const showDeclarer = !isResponsable(profile.role);
  const showAgenda = !isResponsable(profile.role);

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: '#8B90A0',
        tabBarStyle: {
          backgroundColor: colors.surface,
          borderTopColor: colors.border,
          height: 64,
          paddingTop: 7,
          paddingBottom: 8,
        },
        tabBarLabelStyle: {
          fontFamily: typefaces.medium,
          fontSize: 11,
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Accueil',
          tabBarIcon: ({ color, focused }) => (
            <Ionicons name={focused ? 'home' : 'home-outline'} size={22} color={color as string} />
          ),
        }}
      />
      <Tabs.Screen
        name="declarer"
        options={{
          title: 'Déclarer',
          href: showDeclarer ? undefined : null,
          tabBarIcon: ({ color, focused }) => (
            <Ionicons
              name={focused ? 'add-circle' : 'add-circle-outline'}
              size={24}
              color={color as string}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="rapports"
        options={{
          title: 'Rapports',
          tabBarIcon: ({ color, focused }) => (
            <Ionicons
              name={focused ? 'document-text' : 'document-text-outline'}
              size={22}
              color={color as string}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="agenda"
        options={{
          title: 'Agenda',
          href: showAgenda ? undefined : null,
          tabBarIcon: ({ color, focused }) => (
            <Ionicons name={focused ? 'calendar' : 'calendar-outline'} size={22} color={color as string} />
          ),
        }}
      />
      <Tabs.Screen
        name="validation"
        options={{
          title: 'Validation',
          href: showValidation ? undefined : null,
          tabBarIcon: ({ color, focused }) => (
            <Ionicons
              name={focused ? 'shield-checkmark' : 'shield-checkmark-outline'}
              size={22}
              color={color as string}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="gestion"
        options={{
          title: 'Gestion',
          href: showGestion ? undefined : null,
          tabBarIcon: ({ color, focused }) => (
            <Ionicons name={focused ? 'settings' : 'settings-outline'} size={22} color={color as string} />
          ),
        }}
      />
      <Tabs.Screen
        name="profil"
        options={{
          title: 'Profil',
          tabBarIcon: ({ color, focused }) => (
            <Ionicons name={focused ? 'person' : 'person-outline'} size={22} color={color as string} />
          ),
        }}
      />
    </Tabs>
  );
}
