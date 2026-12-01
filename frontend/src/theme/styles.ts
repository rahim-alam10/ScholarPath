import { StyleSheet } from 'react-native';
import { colors, isDarkMode } from '../config/theme';

export function createThemedStyles<T extends object>(createStyles: () => T): T {
  let cachedMode: boolean | null = null;
  let cachedStyles: T | null = null;

  function getStyles(): T {
    const darkMode = isDarkMode();
    if (!cachedStyles || cachedMode !== darkMode) {
      const nextStyles = createStyles();
      cachedMode = darkMode;
      cachedStyles = nextStyles;
      return nextStyles;
    }
    return cachedStyles;
  }

  return new Proxy({} as T, {
    get(_target, property) {
      return getStyles()[property as keyof T];
    },
  });
}

const createStyles = () => StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.white },
  pageContent: { flexGrow: 1, paddingHorizontal: 24, paddingTop: 16, paddingBottom: 28, backgroundColor: colors.white },
  welcomePage: { flexGrow: 1, paddingHorizontal: 24, paddingTop: 20, paddingBottom: 38, backgroundColor: colors.white },
  brand: { color: colors.ink, fontSize: 22, fontWeight: '700' },
  welcomeTitle: { color: colors.ink, fontSize: 34, lineHeight: 40, fontWeight: '700', marginTop: 40 },
  welcomeDescription: { color: colors.muted, fontSize: 17, lineHeight: 25, marginTop: 72 },
  welcomeActions: { marginTop: 208, gap: 18 },
  heading: { color: colors.ink, fontSize: 25, lineHeight: 33, fontWeight: '700' },
  sectionTitle: { color: colors.ink, fontSize: 22, lineHeight: 29, fontWeight: '700' },
  bodyStrong: { color: colors.ink, fontSize: 14, lineHeight: 21, fontWeight: '600' },
  mutedText: { color: colors.muted, fontSize: 15, lineHeight: 22 },
  smallMuted: { color: colors.muted, fontSize: 12, lineHeight: 17 },
  card: { borderWidth: 1, borderColor: colors.border, backgroundColor: colors.white, borderRadius: 20, padding: 20, gap: 14 },
  softCard: { borderRadius: 20, backgroundColor: colors.soft, borderWidth: 1, borderColor: colors.border, padding: 20, gap: 14 },
  row: { flexDirection: 'row', gap: 14 },
  fullChip: { flex: 0, width: '100%' },
  searchInput: { minHeight: 80, textAlignVertical: 'top', backgroundColor: colors.white, paddingTop: 12, borderWidth: 1, borderColor: colors.border, borderRadius: 12, paddingHorizontal: 15, paddingVertical: 12, color: colors.ink, fontSize: 16 },
  statValue: { fontSize: 36, lineHeight: 42, fontWeight: '700' },
  deadlineSummary: { paddingVertical: 16, gap: 8, backgroundColor: colors.soft },
  inline: { flexDirection: 'row', alignItems: 'center', gap: 30 },
  detailsList: { gap: 18, marginVertical: 22 },
  detailRow: { flexDirection: 'row', gap: 18 },
  detailLabel: { color: colors.muted, width: 74, fontSize: 14 },
  detailValue: { color: colors.ink, fontSize: 16, lineHeight: 23, fontWeight: '500', flexShrink: 1 },
  footerButtons: { flexDirection: 'row', gap: 14 },
  footerButton: { flex: 1 },
  projectInfo: { backgroundColor: colors.soft, borderColor: colors.border, paddingVertical: 18, gap: 14, marginTop: 2 },
  infoBlock: { gap: 3, marginTop: 4 },
  emptySaved: { marginTop: 4, padding: 24, backgroundColor: colors.soft, borderColor: colors.soft },
  profileHeader: { flexDirection: 'row', alignItems: 'center', gap: 20, marginBottom: 12 },
  avatarLarge: { width: 72, height: 72, borderRadius: 36, backgroundColor: colors.blue, alignItems: 'center', justifyContent: 'center' },
  avatarLargeText: { color: colors.white, fontSize: 24, fontWeight: '600' },
  profileName: { color: colors.ink, fontSize: 23, fontWeight: '700', flexShrink: 1 },
  profileEdit: { marginTop: 10, marginBottom: 14 },
  completenessHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 2 },
  profileCountries: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  profileCountryChip: { flex: 0, minHeight: 40, paddingHorizontal: 16 },
  formError: { color: colors.red, fontSize: 14, lineHeight: 20 },
  accountHint: { color: colors.muted, fontSize: 13, lineHeight: 19, marginTop: -8 },
  accountSectionTitle: { color: colors.ink, fontSize: 20, lineHeight: 27, fontWeight: '700', marginTop: 16, marginBottom: 8 },
  completionTrack: { height: 8, borderRadius: 5, backgroundColor: colors.border, overflow: 'hidden' },
  completionFill: { height: '100%', width: '85%', backgroundColor: colors.green, borderRadius: 5 },
  toggleRow: { minHeight: 58, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 14 },
  toggleLabel: { color: colors.ink, fontSize: 14, lineHeight: 20, flex: 1 },
  switch: { width: 50, height: 30, borderRadius: 16, backgroundColor: colors.border, padding: 3, justifyContent: 'center' },
  switchOn: { backgroundColor: colors.blue },
  switchKnob: { width: 24, height: 24, borderRadius: 12, backgroundColor: colors.white },
  switchKnobOn: { alignSelf: 'flex-end' },
  noMatchCard: { padding: 22, marginTop: 10, gap: 18 },
  sadFace: { color: colors.muted, fontSize: 42, textAlign: 'center', marginVertical: 22 },
  errorCard: { borderWidth: 1, borderColor: colors.red, backgroundColor: colors.redSoft, borderRadius: 20, padding: 22, gap: 22 },
  errorTitle: { color: colors.red, fontSize: 22, lineHeight: 30, fontWeight: '700' },
  errorDescription: { color: colors.red, fontSize: 15, lineHeight: 23, marginTop: 24 },
  retryButton: { backgroundColor: colors.red, flex: 1 },
  modalOverlay: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(15, 23, 42, 0.96)', justifyContent: 'center', paddingHorizontal: 24, zIndex: 5 },
  topicsModal: { backgroundColor: colors.white, borderRadius: 26, padding: 24, gap: 12 },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
});

export const styles = createThemedStyles(createStyles);
