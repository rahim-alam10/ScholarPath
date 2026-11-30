import { useEffect, useRef } from 'react';
import { useNetworkState } from 'expo-network';
import { router, usePathname } from 'expo-router';
import type { Href } from 'expo-router';
import { routes } from '../../navigation/routes';

export function NetworkGuard() {
  const networkState = useNetworkState();
  const pathname = usePathname();
  const priorPath = useRef('/');
  const offline = useRef(false);

  useEffect(() => {
    if (pathname !== routes.connectionError) {
      priorPath.current = pathname;
    }
  }, [pathname]);

  useEffect(() => {
    const noConnection =
      networkState.isConnected === false ||
      networkState.isInternetReachable === false;

    const canWorkOffline = pathname === routes.documentVault
      || pathname === routes.applicationKit;
    if (noConnection && !canWorkOffline) {
      offline.current = true;
      if (pathname !== routes.connectionError) {
        router.replace(routes.connectionError);
      }
      return;
    }

    if (!noConnection && offline.current) {
      offline.current = false;
      if (pathname === routes.connectionError) {
        router.replace((priorPath.current || routes.home) as Href);
      }
    }
  }, [networkState.isConnected, networkState.isInternetReachable, pathname]);

  return null;
}
