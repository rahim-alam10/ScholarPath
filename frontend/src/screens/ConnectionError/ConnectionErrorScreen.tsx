import { useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { router } from 'expo-router';
import * as Network from 'expo-network';
import { Button } from '../../components/common/Controls';
import { PageHeader } from '../../components/common/ScreenLayout';
import { routes } from '../../navigation/routes';
import type { Href } from 'expo-router';
import { styles } from '../../theme/styles';
import { colors } from '../../config/theme';

export default function ConnectionErrorScreen() {
  const [retrying, setRetrying] = useState(false);
  const [stillOffline, setStillOffline] = useState(false);
  const [retryError, setRetryError] = useState('');

  const retry = async () => {
    setRetrying(true);
    setStillOffline(false);
    setRetryError('');
    try {
      const networkState = await Network.getNetworkStateAsync();
      if (
        networkState.isConnected &&
        networkState.isInternetReachable !== false
      ) {
        router.replace(routes.home);
      } else {
        setStillOffline(true);
      }
    } catch (error) {
      setRetryError(error instanceof Error ? error.message : 'Unable to check your connection right now.');
    } finally {
      setRetrying(false);
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.pageContent}>
      <PageHeader title="No internet" onBack={() => router.back()} />
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 80 }}>
        <Text
          accessibilityRole="header"
          style={{ fontSize: 60, lineHeight: 72, color: colors.muted, marginBottom: 18 }}
        >
          ⚠
        </Text>
        <Text style={[styles.heading, { textAlign: 'center', marginBottom: 12 }]}>
          You&apos;re offline
        </Text>
        <Text style={[styles.mutedText, { textAlign: 'center', maxWidth: 320 }]}>
          Check your Wi-Fi or mobile data connection, then try again.
        </Text>
        {stillOffline ? (
          <Text accessibilityRole="alert" style={[styles.formError, { marginTop: 18, textAlign: 'center' }]}>
            Still offline. Please check your connection.
          </Text>
        ) : null}
        {retryError ? (
          <Text accessibilityRole="alert" style={[styles.formError, { marginTop: 18, textAlign: 'center' }]}>
            {retryError}
          </Text>
        ) : null}
        <View style={{ width: '100%', marginTop: 32 }}>
          <Button
            label={retrying ? 'Checking…' : 'Try again'}
            onPress={() => { void retry(); }}
            disabled={retrying}
          />
          <View style={{ marginTop: 12 }}>
            <Button
              label="Open offline document vault"
              variant="outline"
              onPress={() => router.push(routes.documentVault as Href)}
            />
          </View>
        </View>
      </View>
    </ScrollView>
  );
}
