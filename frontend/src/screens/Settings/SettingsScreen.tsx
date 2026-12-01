import { useState } from 'react';
import { Alert, Platform, Pressable, Text, View } from 'react-native';
import { router } from 'expo-router';
import type { Href } from 'expo-router';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Button } from '../../components/common/Controls';
import { MainLayout } from '../../components/common/ScreenLayout';
import { routes } from '../../navigation/routes';
import { useAppState } from '../../hooks/useAppState';
import { styles } from '../../theme/styles';
import { syncDeadlineReminders } from '../../utils/deadlineReminders';
import { deleteAccountData, exportAccountData, saveUserProfile } from '../../api/pathReadyApi';
import { clearLocalPersonalData, exportLocalData } from '../../utils/vaultStorage';
import { clearAppPreferences, loadAppPreferences } from '../../utils/appPreferencesStorage';

const reminderLabels = [
  'Local reminder 7 days before deadline',
  'Local reminder 3 days before deadline',
  'Urgent local reminder 1 day before deadline',
];

export default function SettingsScreen() {
  const {
    reminders,
    setReminders,
    language,
    setLanguage,
    darkMode,
    setDarkMode,
    authenticatedUser,
    authToken,
    signOut,
  } = useAppState();
  const [reminderError, setReminderError] = useState('');
  const [privacyError, setPrivacyError] = useState('');
  const [preferenceError, setPreferenceError] = useState('');
  const [privacyBusy, setPrivacyBusy] = useState(false);

  const toggleReminder = async (index: number) => {
    const next = reminders.map((value, i) => i === index ? !value : value);
    if (!authToken && next.some(Boolean)) {
      setReminderError('Sign in to schedule reminders for your tracked opportunities.');
      return;
    }
    setReminders(next);
    setReminderError('');
    try {
      await syncDeadlineReminders(authToken, next);
    } catch (syncError) {
      setReminders(reminders);
      setReminderError(syncError instanceof Error ? syncError.message : 'Unable to update deadline reminders.');
      return;
    }
    if (authToken) {
      try {
        await saveUserProfile(authToken, { preferences: { language, reminders: next } });
      } catch (saveError) {
        setPreferenceError(saveError instanceof Error
          ? `Reminder settings are local but could not be saved to your account: ${saveError.message}`
          : 'Reminder settings are local but could not be saved to your account.');
      }
    }
  };

  const changeLanguage = async () => {
    const nextLanguage = language === 'English' ? 'اردو' : 'English';
    setLanguage(nextLanguage);
    setPreferenceError('');
    if (!authToken) return;
    try {
      await saveUserProfile(authToken, {
        preferences: { language: nextLanguage, reminders },
      });
    } catch (saveError) {
      setPreferenceError(saveError instanceof Error
        ? `Language is saved on this device but not your account: ${saveError.message}`
        : 'Language is saved on this device but not your account.');
    }
  };

  const exportData = async () => {
    if (!authToken) return;
    setPrivacyBusy(true);
    setPrivacyError('');
    try {
      const [cloudData, localData, preferences] = await Promise.all([
        exportAccountData(authToken),
        exportLocalData(),
        loadAppPreferences(),
      ]);
      const data = { ...cloudData, localData, preferences };
      const fileName = `pathready-data-export-${Date.now()}.json`;
      if (Platform.OS === 'web') {
        const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const anchor = document.createElement('a');
        anchor.href = url;
        anchor.download = fileName;
        anchor.click();
        URL.revokeObjectURL(url);
        return;
      }
      const file = new File(Paths.cache, fileName);
      file.create({ intermediates: true });
      await file.write(JSON.stringify(data, null, 2));
      if (!await Sharing.isAvailableAsync()) {
        throw new Error('File sharing is not available on this device.');
      }
      await Sharing.shareAsync(file.uri, {
        dialogTitle: 'Export your PathReady data',
        mimeType: 'application/json',
      });
    } catch (exportError) {
      setPrivacyError(exportError instanceof Error ? exportError.message : 'Unable to export account data.');
    } finally {
      setPrivacyBusy(false);
    }
  };

  const deleteAccount = async () => {
    if (!authToken) return;
    setPrivacyBusy(true);
    setPrivacyError('');
    try {
      await deleteAccountData(authToken);
      let localCleanupError = '';
      try {
        await clearLocalPersonalData();
        await clearAppPreferences();
      } catch (cleanupError) {
        localCleanupError = cleanupError instanceof Error
          ? cleanupError.message
          : 'Some files in your local document vault could not be removed.';
      }
      await signOut();
      if (localCleanupError) {
        Alert.alert('Account deleted', `Your account was deleted, but local vault cleanup failed: ${localCleanupError}`);
      }
      router.replace(routes.welcome as Href);
    } catch (deleteError) {
      setPrivacyError(deleteError instanceof Error ? deleteError.message : 'Unable to delete your account.');
    } finally {
      setPrivacyBusy(false);
    }
  };

  const confirmDeleteAccount = () => {
    if (Platform.OS === 'web') {
      if (globalThis.confirm(
        'Permanently delete your PathReady account, cloud records, local drafts, and document vault?',
      )) {
        void deleteAccount();
      }
      return;
    }
    Alert.alert(
      'Delete your account?',
      'This permanently deletes your PathReady account and cloud-saved profile, tracker, and checklist data. Your local document vault will also be cleared.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Delete account', style: 'destructive', onPress: () => { void deleteAccount(); } },
      ],
    );
  };

  return (
    <MainLayout title="Settings" onBack={() => router.back()}>
      <Text style={styles.heading}>Account & Notification Settings</Text>
      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Deadline Reminder Alerts</Text>
        {reminderLabels.map((label, index) => (
          <View key={label} style={styles.toggleRow}>
            <Text style={styles.toggleLabel}>{label}</Text>
            <Pressable
              accessibilityRole="switch"
              accessibilityState={{ checked: reminders[index] }}
              onPress={() => { void toggleReminder(index); }}
              style={[styles.switch, reminders[index] && styles.switchOn]}
            >
              <View style={[styles.switchKnob, reminders[index] && styles.switchKnobOn]} />
            </Pressable>
          </View>
        ))}
        <Text style={styles.smallMuted}>
          Reminders are scheduled on this device for opportunities in your tracker.
        </Text>
        {reminderError ? <Text accessibilityRole="alert" style={styles.formError}>{reminderError}</Text> : null}
      </View>
      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Display & Language</Text>
        <View style={styles.toggleRow}>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={styles.toggleLabel}>Dark mode</Text>
            <Text style={styles.smallMuted}>Use a darker colour theme throughout the app.</Text>
          </View>
          <Pressable
            accessibilityRole="switch"
            accessibilityLabel="Enable dark mode"
            accessibilityState={{ checked: darkMode }}
            onPress={() => setDarkMode(!darkMode)}
            style={[styles.switch, darkMode && styles.switchOn]}
          >
            <View style={[styles.switchKnob, darkMode && styles.switchKnobOn]} />
          </Pressable>
        </View>
        <Text style={styles.mutedText}>Language: {language} (Urdu available)</Text>
        <Button
          label={language}
          variant="outline"
          onPress={() => { void changeLanguage(); }}
        />
        {preferenceError ? <Text accessibilityRole="alert" style={styles.formError}>{preferenceError}</Text> : null}
      </View>
      <Button
        label="Open document vault"
        variant="outline"
        onPress={() => router.push(routes.documentVault as Href)}
      />
      <Button
        label="Open deadline agenda"
        variant="outline"
        onPress={() => router.push(routes.deadlineAgenda as Href)}
      />
      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Privacy & account data</Text>
        <Text style={styles.mutedText}>
          Export a copy of your cloud data, or permanently delete your account and its cloud records.
        </Text>
        {privacyError ? <Text accessibilityRole="alert" style={styles.formError}>{privacyError}</Text> : null}
        <Button
          label={privacyBusy ? 'Working…' : 'Export my data'}
          variant="outline"
          onPress={() => { void exportData(); }}
          disabled={!authToken || privacyBusy}
        />
        <Button
          label="Delete my account"
          variant="outline"
          onPress={confirmDeleteAccount}
          disabled={!authToken || privacyBusy}
        />
        {!authToken ? <Text style={styles.smallMuted}>Sign in to manage account data.</Text> : null}
      </View>
      {authenticatedUser?.role === 'admin' ? (
        <Button label="Admin dashboard" variant="outline" onPress={() => router.push(routes.admin as Href)} />
      ) : null}
      <Button label="Connection help" variant="outline" onPress={() => router.push(routes.connectionError as Href)} />
    </MainLayout>
  );
}
