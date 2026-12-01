import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';

const PREFERENCES_KEY = 'pathready.preferences';

export type AppPreferences = {
  reminders: boolean[];
  language: 'English' | 'اردو';
  darkMode: boolean;
};

function getWebStorage() {
  if (typeof globalThis.localStorage === 'undefined') {
    throw new Error('Local preference storage is unavailable in this browser.');
  }
  return globalThis.localStorage;
}

export async function loadAppPreferences(): Promise<Partial<AppPreferences>> {
  const raw = Platform.OS === 'web'
    ? getWebStorage().getItem(PREFERENCES_KEY)
    : await SecureStore.getItemAsync(PREFERENCES_KEY);
  if (!raw) return {};
  const parsed: unknown = JSON.parse(raw);
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('Saved app preferences are invalid.');
  }
  const preferences = parsed as Partial<AppPreferences>;
  if (preferences.reminders !== undefined && (
    !Array.isArray(preferences.reminders)
    || preferences.reminders.length !== 3
    || preferences.reminders.some((value) => typeof value !== 'boolean')
  )) {
    throw new Error('Saved reminder preferences are invalid.');
  }
  if (preferences.language !== undefined && !['English', 'اردو'].includes(preferences.language)) {
    throw new Error('Saved language preference is invalid.');
  }
  if (preferences.darkMode !== undefined && typeof preferences.darkMode !== 'boolean') {
    throw new Error('Saved display preference is invalid.');
  }
  return preferences;
}

export async function saveAppPreferences(preferences: AppPreferences) {
  const value = JSON.stringify(preferences);
  if (Platform.OS === 'web') {
    getWebStorage().setItem(PREFERENCES_KEY, value);
    return;
  }
  await SecureStore.setItemAsync(PREFERENCES_KEY, value);
}

export async function clearAppPreferences() {
  if (Platform.OS === 'web') {
    getWebStorage().removeItem(PREFERENCES_KEY);
    return;
  }
  await SecureStore.deleteItemAsync(PREFERENCES_KEY);
}
