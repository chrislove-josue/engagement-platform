import { Redirect, Stack } from 'expo-router';

import { useAuth } from '../../src/auth-context';
import ConfigurationScreen from '../../src/components/ConfigurationScreen';
import { LoadingScreen } from '../../src/ui';

export default function AuthLayout() {
  const { configured, initializing, user } = useAuth();

  if (!configured) return <ConfigurationScreen />;
  if (initializing) return <LoadingScreen />;
  if (user) return <Redirect href="/" />;

  return <Stack screenOptions={{ headerShown: false, animation: 'fade' }} />;
}
