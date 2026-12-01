import { Stack } from 'expo-router';
import { AppStateProvider } from '../state/AppState';
import { useAppState } from '../hooks/useAppState';
import { colors } from '../config/theme';

function ThemedStack() {
  useAppState();

  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.white } }}>
      <Stack.Screen name="(auth)" />
      <Stack.Screen name="(tabs)" />
      <Stack.Screen name="scholarship/[id]" />
      <Stack.Screen name="opportunity/[id]" />
      <Stack.Screen name="saved" />
      <Stack.Screen name="profile" />
      <Stack.Screen name="settings" />
      <Stack.Screen name="admin" />
      <Stack.Screen name="application-kit" />
      <Stack.Screen name="compare" />
      <Stack.Screen name="document-vault" />
      <Stack.Screen name="deadline-agenda" />
      <Stack.Screen name="no-matches" />
      <Stack.Screen name="connection-error" />
    </Stack>
  );
}

export default function AppNavigator() {
  return (
    <AppStateProvider>
      <ThemedStack />
    </AppStateProvider>
  );
}
