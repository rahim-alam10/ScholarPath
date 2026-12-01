import { Stack } from 'expo-router';
import { colors } from '../config/theme';
import { useAppState } from '../hooks/useAppState';

export default function AuthNavigator() {
  useAppState();

  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.white } }}>
      <Stack.Screen name="index" />
      <Stack.Screen name="account" />
      <Stack.Screen name="forgot-password" />
      <Stack.Screen name="reset-password" />
      <Stack.Screen name="academic-profile" />
    </Stack>
  );
}
