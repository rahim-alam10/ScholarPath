import { Platform, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import * as Notifications from 'expo-notifications';
import AppNavigator from '../navigation/AppNavigator';
import { GlobalLoadingIndicator } from '../components/common/GlobalLoadingIndicator';
import { NetworkGuard } from '../components/common/NetworkGuard';

if (Platform.OS !== 'web') {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldPlaySound: true,
      shouldSetBadge: false,
      shouldShowBanner: true,
      shouldShowList: true,
    }),
  });
}

export default function RootLayout() {
  return (
    <View style={{ flex: 1 }}>
      <StatusBar style="dark" />
      <AppNavigator />
      <GlobalLoadingIndicator />
      <NetworkGuard />
    </View>
  );
}
