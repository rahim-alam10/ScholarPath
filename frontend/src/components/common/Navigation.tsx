import type { ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, usePathname } from 'expo-router';
import type { Href } from 'expo-router';
import { colors } from '../../config/theme';
import { routes } from '../../navigation/routes';
import { useAppState } from '../../hooks/useAppState';
import { createThemedStyles } from '../../theme/styles';

const tabs = [
  { label: 'Home', glyph: '⌂', path: routes.home },
  { label: 'Discover', glyph: '◇', path: routes.discover },
  { label: 'Saved', glyph: '♡', path: routes.saved },
  { label: 'Tracker', glyph: '☷', path: routes.tracker },
  { label: 'Profile', glyph: '○', path: routes.profile },
] as const;

export function MainLayout({
  title,
  onBack,
  children,
  footer,
}: {
  title: string;
  onBack?: () => void;
  children: ReactNode;
  footer?: ReactNode;
}) {
  const pathname = usePathname();
  const showTabs = ![
    '/',
    '/account',
    '/academic-profile',
    '/forgot-password',
    '/reset-password',
  ].includes(pathname);
  const { profile } = useAppState();
  const initials = profile.fullName
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');

  return (
    <SafeAreaView
      edges={['top']}
      style={[styles.fill, { backgroundColor: colors.white }]}
    >
      <View style={[styles.mainHeader, { backgroundColor: colors.white }]}>
        <View style={styles.headerLeft}>
          {onBack ? (
            <Pressable onPress={onBack} style={styles.backButton} accessibilityRole="button">
              <Text style={styles.backGlyph}>‹</Text>
            </Pressable>
          ) : null}
          <Text
            numberOfLines={1}
            ellipsizeMode="tail"
            style={[styles.headerTitle, { color: colors.ink }]}
          >
            {title}
          </Text>
        </View>
        <Pressable
          onPress={() => router.push(routes.profile as Href)}
          style={styles.avatar}
          accessibilityRole="button"
          accessibilityLabel="Open profile"
        >
          <Text style={styles.avatarText}>{initials || '?'}</Text>
        </Pressable>
      </View>
      <ScrollView
        style={styles.fill}
        contentContainerStyle={styles.mainContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {children}
      </ScrollView>
      {footer ? <View style={[styles.detailFooter, { backgroundColor: colors.white }]}>{footer}</View> : null}
      {showTabs ? <BottomNavigation pathname={pathname} /> : null}
    </SafeAreaView>
  );
}

export function PageHeader({ title, onBack }: { title: string; onBack: () => void }) {
  return (
    <SafeAreaView edges={['top']} style={{ backgroundColor: colors.white }}>
      <View style={styles.pageHeader}>
        <Pressable onPress={onBack} accessibilityRole="button">
          <Text style={styles.backGlyph}>‹</Text>
        </Pressable>
        <Text
          numberOfLines={1}
          ellipsizeMode="tail"
          style={[styles.headerTitle, { color: colors.ink }]}
        >
          {title}
        </Text>
      </View>
    </SafeAreaView>
  );
}

function BottomNavigation({ pathname }: { pathname: string }) {
  const tabPath = pathname.startsWith('/scholarship')
    || pathname.startsWith('/opportunity')
    ? routes.discover
    : pathname === '/saved'
      ? routes.saved
      : pathname === '/settings'
        ? routes.profile
        : pathname;
  const activeTab = tabs.find(({ path }) => path === tabPath);
  return (
    <View style={[styles.tabBar, { backgroundColor: colors.soft, borderColor: colors.border }]}>
      {tabs.map(({ label, glyph, path }) => {
        const selected = activeTab?.label === label;
        return (
          <Pressable
            key={label}
            onPress={() => router.navigate(path as Href)}
            style={styles.tabItem}
            accessibilityRole="button"
            accessibilityState={{ selected }}
          >
            <View style={[styles.tabIconWrap, selected && styles.tabIconWrapActive]}>
              <Text style={[styles.tabIcon, selected && styles.tabIconActive]}>{glyph}</Text>
            </View>
            <Text style={[styles.tabLabel, selected && styles.tabLabelActive]}>{label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const createStyles = () => StyleSheet.create({
  fill: { flex: 1 },
  mainHeader: { minHeight: 60, paddingHorizontal: 20, paddingTop: 12, paddingBottom: 8, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  headerLeft: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 14 },
  headerTitle: { color: colors.ink, flex: 1, minWidth: 0, fontSize: 22, lineHeight: 28, fontWeight: '700' },
  backButton: { width: 30, alignItems: 'flex-start' },
  backGlyph: { color: colors.blue, fontSize: 36, lineHeight: 38, fontWeight: '300' },
  avatar: { width: 44, height: 44, flexShrink: 0, borderRadius: 22, backgroundColor: colors.paleBlue, alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: colors.blueDark, fontSize: 14, fontWeight: '600' },
  pageHeader: { minHeight: 38, flexDirection: 'row', alignItems: 'center', gap: 20, marginBottom: 32 },
  mainContent: { paddingHorizontal: 24, paddingTop: 18, paddingBottom: 24, gap: 20 },
  detailFooter: { paddingHorizontal: 24, paddingTop: 10, paddingBottom: 12, backgroundColor: colors.white },
  tabBar: { minHeight: 80, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-around', borderTopWidth: 1, borderColor: colors.border, backgroundColor: colors.soft, paddingHorizontal: 4, paddingTop: 6, paddingBottom: 4 },
  tabItem: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 2 },
  tabIconWrap: { minWidth: 54, height: 32, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  tabIconWrapActive: { backgroundColor: colors.paleBlue },
  tabIcon: { color: colors.muted, fontSize: 24, lineHeight: 28 },
  tabIconActive: { color: colors.blueDark },
  tabLabel: { color: colors.muted, fontSize: 12, fontWeight: '500' },
  tabLabelActive: { color: colors.blueDark, fontWeight: '600' },
});

const styles = createThemedStyles(createStyles);
