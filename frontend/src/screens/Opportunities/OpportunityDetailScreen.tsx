import { useEffect, useMemo, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import type { Href } from 'expo-router';
import * as Linking from 'expo-linking';
import { getChecklist, getOpportunity, getSavedOpportunities, reportOpportunity, saveOpportunity, updateChecklistItem, updateTracker } from '../../api/pathReadyApi';
import type { ChecklistRecord, OpportunityCategory, PathReadyOpportunity } from '../../api/pathReadyApi';
import { Button } from '../../components/common/Controls';
import { MainLayout } from '../../components/common/ScreenLayout';
import { useAppState } from '../../hooks/useAppState';
import { routes } from '../../navigation/routes';
import { colors } from '../../config/theme';
import { createThemedStyles, styles } from '../../theme/styles';
import { evaluateEligibility } from '../../utils/eligibility';
import { syncDeadlineReminders } from '../../utils/deadlineReminders';

const categories: Exclude<OpportunityCategory, 'research'>[] = ['scholarship', 'admission', 'internship', 'job'];

export default function OpportunityDetailScreen() {
  const { id, category: categoryParam } = useLocalSearchParams<{ id?: string; category?: string }>();
  const category = categories.find((value) => value === categoryParam);
  const invalidLink = !category || !id;
  const { authToken, profile, reminders } = useAppState();
  const [opportunity, setOpportunity] = useState<PathReadyOpportunity | null>(null);
  const [checklist, setChecklist] = useState<ChecklistRecord[]>([]);
  const [saved, setSaved] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [reportVisible, setReportVisible] = useState(false);
  const [appliedPromptVisible, setAppliedPromptVisible] = useState(false);
  const [reportType, setReportType] = useState<'expired' | 'incorrect' | 'broken_link'>('incorrect');
  const [reportDescription, setReportDescription] = useState('');

  useEffect(() => {
    let active = true;
    if (!category || !id) {
      return () => { active = false; };
    }

    Promise.all([
      getOpportunity(category, id),
      authToken ? getChecklist(authToken, id).catch(() => []) : Promise.resolve([]),
      authToken ? getSavedOpportunities(authToken).catch(() => []) : Promise.resolve([]),
    ])
      .then(([item, items, savedItems]) => {
        if (!active) return;
        setOpportunity(item);
        setChecklist(items);
        setSaved(savedItems.some((savedItem) => savedItem.opportunityId === item.id));
      })
      .catch((requestError: unknown) => {
        if (active) setError(requestError instanceof Error ? requestError.message : 'Unable to load this opportunity.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => { active = false; };
  }, [authToken, category, id]);

  const eligibility = useMemo(() => opportunity
    ? evaluateEligibility(opportunity.eligibilityCriteria, {
      qualification: profile.qualification,
      educationLevel: profile.qualification,
      classOrDegree: profile.classOrDegree,
      province: profile.province,
      city: profile.city,
      fieldOfStudy: profile.fieldOfStudy,
      department: profile.department,
      marksOrCGPA: profile.marksOrCGPA,
    })
    : null, [
      opportunity,
      profile.city,
      profile.classOrDegree,
      profile.department,
      profile.fieldOfStudy,
      profile.marksOrCGPA,
      profile.province,
      profile.qualification,
    ]);

  const requiredDocuments = opportunity?.requiredDocuments.filter((item) => item.isMandatory) ?? [];
  const preparedCount = requiredDocuments.filter((document) =>
    checklist.find((item) => item.documentKey === document._id)?.status === 'Prepared',
  ).length;
  const readiness = requiredDocuments.length
    ? Math.round((preparedCount / requiredDocuments.length) * 100)
    : null;

  const toggleDocument = async (document: PathReadyOpportunity['requiredDocuments'][number]) => {
    if (!authToken || !id) {
      setNotice('Log in to save document preparation progress.');
      return;
    }
    const current = checklist.find((item) => item.documentKey === document._id);
    const nextStatus = current?.status === 'Prepared' ? 'Missing' : 'Prepared';
    setBusy(true);
    setError('');
    try {
      const updated = await updateChecklistItem(authToken, id, {
        documentKey: document._id,
        name: document.name,
        status: nextStatus,
      });
      setChecklist((currentItems) => [
        ...currentItems.filter((item) => item.documentKey !== document._id),
        updated,
      ]);
      setNotice('Checklist progress saved.');
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Could not save checklist progress.');
    } finally {
      setBusy(false);
    }
  };

  const save = async () => {
    if (!authToken || !opportunity) {
      setNotice('Log in to save opportunities to your account.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      if (!saved) {
        await saveOpportunity(authToken, opportunity.category, opportunity.id);
        setSaved(true);
        setNotice('Opportunity saved.');
      } else {
        setNotice('This opportunity is already saved.');
      }
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Could not save this opportunity.');
    } finally {
      setBusy(false);
    }
  };

  const addToTracker = async () => {
    if (!authToken || !opportunity) {
      setNotice('Log in to track application progress.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      await updateTracker(authToken, opportunity.category, opportunity.id, 'Interested');
      setNotice('Added to your application tracker.');
      try {
        await syncDeadlineReminders(authToken, reminders);
      } catch (syncError) {
        setError(`Tracker updated, but reminders could not be refreshed: ${
          syncError instanceof Error ? syncError.message : 'unknown error'
        }`);
      }
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Could not update your tracker.');
    } finally {
      setBusy(false);
    }
  };

  const openOfficialPortal = async () => {
    if (!opportunity?.officialUrl) return;
    setError('');
    try {
      if (!await Linking.canOpenURL(opportunity.officialUrl)) {
        throw new Error('This official application link cannot be opened on your device.');
      }
      await Linking.openURL(opportunity.officialUrl);
      setAppliedPromptVisible(true);
    } catch (linkError) {
      setError(linkError instanceof Error ? linkError.message : 'Unable to open the official application portal.');
    }
  };

  const recordApplicationStatus = async (applied: boolean) => {
    setAppliedPromptVisible(false);
    if (!applied) return;
    if (!authToken || !opportunity) {
      setNotice('Sign in to record an application in your tracker.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      await updateTracker(authToken, opportunity.category, opportunity.id, 'Applied');
      setNotice('Application status updated to Applied.');
      try {
        await syncDeadlineReminders(authToken, reminders);
      } catch (syncError) {
        setError(`Application status saved, but reminders could not be refreshed: ${
          syncError instanceof Error ? syncError.message : 'unknown error'
        }`);
      }
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Unable to update your application status.');
    } finally {
      setBusy(false);
    }
  };

  const submitReport = async () => {
    if (!authToken || !opportunity || !reportDescription.trim()) {
      setNotice('Log in and describe the listing issue before submitting a report.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      await reportOpportunity(authToken, {
        reportType,
        description: reportDescription.trim(),
        opportunityId: opportunity.id,
      });
      setReportVisible(false);
      setReportDescription('');
      setNotice('Thank you. Your report was sent to the content team.');
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Unable to send your report.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <MainLayout title="Opportunity details" onBack={() => router.back()}>
      {loading ? <Text style={styles.mutedText}>Loading opportunity…</Text> : null}
      {invalidLink ? <Text accessibilityRole="alert" style={styles.formError}>This opportunity link is incomplete.</Text> : null}
      {error ? <Text accessibilityRole="alert" style={styles.formError}>{error}</Text> : null}
      {opportunity ? (
        <>
          <Text style={styles.heading}>{opportunity.title}</Text>
          <Text style={styles.mutedText}>{opportunity.provider} · {opportunity.category}</Text>
          <View style={styles.softCard}>
            <Text style={styles.sectionTitle}>Application status</Text>
            <Text style={styles.bodyStrong}>{opportunity.status}</Text>
            <Text style={styles.mutedText}>
              Deadline: {opportunity.deadline ? new Date(opportunity.deadline).toLocaleDateString() : 'Not specified'}
            </Text>
            <Text style={styles.mutedText}>
              Eligibility: {eligibility?.status ?? 'Check details'}
            </Text>
            <Text style={styles.mutedText}>
              Documents: {readiness === null ? 'No documents specified' : `${readiness}% ready (${preparedCount}/${requiredDocuments.length})`}
            </Text>
          </View>
          {opportunity.verified ? (
            <Text style={{ color: colors.green, fontWeight: '700' }}>
              Verified source · {opportunity.sourceOrganization || 'Provider source checked'}
            </Text>
          ) : (
            <Text style={styles.mutedText}>This listing has not been verified by an administrator.</Text>
          )}
          {opportunity.summary ? <Text style={styles.mutedText}>{opportunity.summary}</Text> : null}
          <View style={styles.detailsList}>
            <Text style={styles.bodyStrong}>Location: {opportunity.location || 'Not specified'}</Text>
            <Text style={styles.bodyStrong}>Funding: {opportunity.fundingType || 'Not specified'}</Text>
            <Text style={styles.bodyStrong}>Duration: {opportunity.duration || 'Not specified'}</Text>
            <Text style={styles.bodyStrong}>Application instructions: {opportunity.applicationInstructions || 'Not specified'}</Text>
          </View>
          <Text style={styles.sectionTitle}>Eligibility check</Text>
          {eligibility?.results.length ? eligibility.results.map((criterion) => (
            <View key={criterion.id} style={styles.card}>
              <Text style={styles.bodyStrong}>{criterion.field} · {criterion.type}</Text>
              <Text style={styles.mutedText}>
                {criterion.result === 'Unknown'
                  ? `Add ${criterion.field} to your profile to check this criterion.`
                  : criterion.result}
              </Text>
            </View>
          )) : <Text style={styles.mutedText}>Eligibility criteria not specified.</Text>}
          <Text style={styles.smallMuted}>
            The official provider&apos;s criteria and final decision take precedence.
          </Text>
          <Text style={styles.sectionTitle}>Required documents</Text>
          {requiredDocuments.length ? requiredDocuments.map((document) => {
            const prepared = checklist.some(
              (item) => item.documentKey === document._id && item.status === 'Prepared',
            );
            return (
              <Pressable
                key={document._id}
                onPress={() => { void toggleDocument(document); }}
                disabled={busy}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: prepared, disabled: busy }}
                style={[styles.card, { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }]}
              >
                <View style={{ flex: 1 }}>
                  <Text style={styles.bodyStrong}>{document.name}</Text>
                  {document.description ? <Text style={styles.mutedText}>{document.description}</Text> : null}
                </View>
                <Text style={{ color: prepared ? colors.green : colors.muted, fontWeight: '700' }}>
                  {prepared ? 'Prepared' : 'Missing'}
                </Text>
              </Pressable>
            );
          }) : <Text style={styles.mutedText}>No documents specified by the listing source.</Text>}
          {opportunity.sourceUrl ? (
            <Text style={styles.smallMuted}>Source: {opportunity.sourceUrl}</Text>
          ) : null}
          {opportunity.officialUrl ? (
            <Text style={styles.smallMuted}>
              Official application portal: {opportunity.officialUrl}
            </Text>
          ) : null}
          <Button
            label={reportVisible ? 'Cancel report' : 'Report listing'}
            variant="outline"
            onPress={() => setReportVisible((visible) => !visible)}
            disabled={busy}
          />
          {reportVisible ? (
            <View style={styles.card}>
              <Text style={styles.bodyStrong}>What needs attention?</Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                {([
                  ['incorrect', 'Incorrect details'],
                  ['expired', 'Expired listing'],
                  ['broken_link', 'Broken link'],
                ] as const).map(([type, label]) => (
                  <Pressable
                    key={type}
                    onPress={() => setReportType(type)}
                    accessibilityRole="button"
                    accessibilityState={{ selected: reportType === type }}
                    style={{ minHeight: 44, justifyContent: 'center', paddingHorizontal: 12, borderRadius: 22, backgroundColor: reportType === type ? colors.paleBlue : colors.soft }}
                  >
                    <Text style={{ color: reportType === type ? colors.blueDark : colors.ink }}>{label}</Text>
                  </Pressable>
                ))}
              </View>
              <TextInput
                value={reportDescription}
                onChangeText={setReportDescription}
                placeholder="Add a short description"
                placeholderTextColor={colors.muted}
                multiline
                accessibilityLabel="Describe the listing issue"
                style={styles.searchInput}
              />
              <Button label="Send report" onPress={() => { void submitReport(); }} disabled={busy} />
            </View>
          ) : null}
          {notice ? <Text accessibilityRole="alert" style={{ color: colors.green }}>{notice}</Text> : null}
          <Button label={saved ? 'Saved' : 'Save opportunity'} onPress={() => { void save(); }} disabled={busy} />
          <Button label="Add to tracker" variant="outline" onPress={() => { void addToTracker(); }} disabled={busy} />
          <Button
            label="Fill application form"
            variant="outline"
            onPress={() => router.push(
              `${routes.applicationKit}?id=${encodeURIComponent(opportunity.id)}&category=${opportunity.category}` as Href,
            )}
            disabled={busy}
          />
          {opportunity.officialUrl ? (
            <>
              <Text style={styles.smallMuted}>
                PathReady does not submit applications. The provider controls the application process.
              </Text>
              <Button
                label="Open official application portal"
                variant="outline"
                onPress={() => { void openOfficialPortal(); }}
                disabled={busy}
              />
            </>
          ) : null}
        </>
      ) : null}
      <Modal
        visible={appliedPromptVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setAppliedPromptVisible(false)}
      >
        <View style={modalStyles.overlay}>
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Did you apply?</Text>
            <Text style={styles.mutedText}>
              Update your private tracker. PathReady does not submit or verify applications.
            </Text>
            <Button label="Yes, mark as applied" onPress={() => { void recordApplicationStatus(true); }} />
            <Button label="Not yet" variant="outline" onPress={() => { void recordApplicationStatus(false); }} />
          </View>
        </View>
      </Modal>
    </MainLayout>
  );
}

const createModalStyles = () => StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'center',
    padding: 24,
    backgroundColor: 'rgba(21, 29, 46, 0.45)',
  },
});

const modalStyles = createThemedStyles(createModalStyles);
