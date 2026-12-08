import { useEffect, useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import type { Href } from 'expo-router';
import { getOpportunity, getTracker, updateTracker } from '../../api/pathReadyApi';
import type { OpportunityCategory, PathReadyOpportunity, TrackerStatus } from '../../api/pathReadyApi';
import { Button } from '../../components/common/Controls';
import { MainLayout } from '../../components/common/ScreenLayout';
import { useAppState } from '../../hooks/useAppState';
import { routes } from '../../navigation/routes';
import { colors } from '../../config/theme';
import { styles } from '../../theme/styles';
import { syncDeadlineReminders } from '../../utils/deadlineReminders';

const statuses: TrackerStatus[] = [
  'Interested',
  'Preparing Documents',
  'Applied',
  'Under Review',
  'Accepted',
  'Rejected',
];

type TrackerItem = {
  id: string;
  category: OpportunityCategory;
  opportunityId: string;
  status: TrackerStatus;
  notes: string;
  outcomeFeedback: string;
  opportunity: PathReadyOpportunity | null;
};

export default function TrackerScreen() {
  const { authToken, reminders } = useAppState();
  const [items, setItems] = useState<TrackerItem[]>([]);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [outcomeFeedback, setOutcomeFeedback] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!authToken) {
      const timer = setTimeout(() => setLoading(false), 0);
      return () => clearTimeout(timer);
    }
    let active = true;
    getTracker(authToken)
      .then((records) => Promise.all(records.map(async (record) => {
        const category = record.opportunityType;
        const opportunityId = String(record.opportunity);
        const opportunity = await getOpportunity(category, opportunityId).catch(() => null);
        return {
          id: record._id,
          category,
          opportunityId,
          status: record.status,
          notes: record.notes ?? '',
          outcomeFeedback: record.outcomeFeedback ?? '',
          opportunity,
        };
      })))
      .then((hydrated) => {
        if (!active) return;
        setItems(hydrated);
        setNotes(Object.fromEntries(hydrated.map((item) => [item.id, item.notes])));
        setOutcomeFeedback(Object.fromEntries(hydrated.map((item) => [item.id, item.outcomeFeedback])));
      })
      .catch((requestError: unknown) => {
        if (active) {
          setError(requestError instanceof Error ? requestError.message : 'Unable to load your tracker.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [authToken]);

  const updateStatus = async (item: TrackerItem, status: TrackerStatus) => {
    if (!authToken) return;
    setBusyId(item.id);
    setError('');
    try {
      await updateTracker(
        authToken,
        item.category,
        item.opportunityId,
        status,
        notes[item.id] ?? item.notes,
        outcomeFeedback[item.id] ?? item.outcomeFeedback,
      );
      setItems((current) => current.map((entry) => entry.id === item.id ? { ...entry, status } : entry));
      try {
        await syncDeadlineReminders(authToken, reminders);
      } catch (syncError) {
        setError(`Status saved, but reminders could not be refreshed: ${
          syncError instanceof Error ? syncError.message : 'unknown error'
        }`);
      }
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Unable to update the application status.');
    } finally {
      setBusyId('');
    }
  };

  const saveNotes = async (item: TrackerItem) => {
    if (!authToken) return;
    setBusyId(item.id);
    setError('');
    try {
      await updateTracker(
        authToken,
        item.category,
        item.opportunityId,
        item.status,
        notes[item.id] ?? '',
        outcomeFeedback[item.id] ?? item.outcomeFeedback,
      );
      setItems((current) => current.map((entry) => entry.id === item.id
        ? { ...entry, notes: notes[item.id] ?? '' }
        : entry));
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Unable to save your note.');
    } finally {
      setBusyId('');
    }
  };

  const saveOutcomeFeedback = async (item: TrackerItem) => {
    if (!authToken) return;
    setBusyId(item.id);
    setError('');
    try {
      const savedFeedback = outcomeFeedback[item.id] ?? '';
      await updateTracker(
        authToken,
        item.category,
        item.opportunityId,
        item.status,
        notes[item.id] ?? item.notes,
        savedFeedback,
      );
      setItems((current) => current.map((entry) => entry.id === item.id
        ? { ...entry, outcomeFeedback: savedFeedback }
        : entry));
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Unable to save decision feedback.');
    } finally {
      setBusyId('');
    }
  };

  return (
    <MainLayout title="Application tracker">
      <Text style={styles.heading}>Your application tracker</Text>
      <Text style={styles.mutedText}>
        Track your own progress. Updating a status does not submit an application to a provider.
      </Text>
      {loading ? <Text style={styles.mutedText}>Loading applications…</Text> : null}
      {error ? <Text accessibilityRole="alert" style={styles.formError}>{error}</Text> : null}
      {!authToken ? (
        <View style={[styles.softCard, styles.emptySaved]}>
          <Text style={styles.sectionTitle}>Sign in to track applications</Text>
          <Button
            label="Log in"
            onPress={() => router.push({ pathname: routes.account, params: { mode: 'login' } })}
          />
        </View>
      ) : null}
      {!loading && authToken && !error && !items.length ? (
        <View style={[styles.softCard, styles.emptySaved]}>
          <Text style={styles.sectionTitle}>No applications in your tracker</Text>
          <Text style={styles.mutedText}>Add an opportunity to your tracker from its details.</Text>
          <Button label="Discover opportunities" onPress={() => router.navigate(routes.discover as Href)} />
        </View>
      ) : null}
      {items.map((item) => (
        <View key={item.id} style={styles.card}>
          <Pressable
            onPress={() => router.push({
              pathname: routes.opportunityDetail,
              params: { id: item.opportunityId, category: item.category },
            } as Href)}
            accessibilityRole="button"
          >
            <Text style={styles.bodyStrong}>{item.opportunity?.title ?? 'Opportunity details unavailable'}</Text>
            <Text style={styles.mutedText}>
              {item.opportunity?.provider ?? 'Provider not specified'} · {item.category}
            </Text>
            <Text style={styles.smallMuted}>
              Deadline: {item.opportunity?.deadline ? new Date(item.opportunity.deadline).toLocaleDateString() : 'Not specified'}
            </Text>
          </Pressable>
          <Text style={styles.bodyStrong}>Application status</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {statuses.map((status) => {
              const selected = status === item.status;
              return (
                <Pressable
                  key={status}
                  onPress={() => { void updateStatus(item, status); }}
                  disabled={Boolean(busyId)}
                  accessibilityRole="button"
                  accessibilityState={{ selected, disabled: Boolean(busyId) }}
                  style={{
                    minHeight: 44,
                    justifyContent: 'center',
                    borderRadius: 22,
                    paddingHorizontal: 12,
                    backgroundColor: selected ? colors.paleBlue : colors.soft,
                    borderWidth: 1,
                    borderColor: selected ? colors.blue : colors.border,
                  }}
                >
                  <Text style={{ color: selected ? colors.blueDark : colors.ink, fontSize: 13 }}>
                    {status}
                  </Text>
                </Pressable>
              );
            })}
          </View>
          <TextInput
            value={notes[item.id] ?? ''}
            onChangeText={(value) => setNotes((current) => ({ ...current, [item.id]: value }))}
            placeholder="Private notes"
            placeholderTextColor={colors.muted}
            multiline
            accessibilityLabel="Private application notes"
            style={styles.searchInput}
          />
          <Button
            label={busyId === item.id ? 'Saving…' : 'Save note'}
            variant="outline"
            onPress={() => { void saveNotes(item); }}
            disabled={Boolean(busyId)}
          />
          {item.status === 'Accepted' || item.status === 'Rejected' ? (
            <>
              <Text style={styles.bodyStrong}>Decision feedback</Text>
              <TextInput
                value={outcomeFeedback[item.id] ?? ''}
                onChangeText={(value) => setOutcomeFeedback((current) => ({ ...current, [item.id]: value }))}
                placeholder={`Add the reason you were ${item.status.toLowerCase()}...`}
                placeholderTextColor={colors.muted}
                multiline
                maxLength={2000}
                accessibilityLabel={`Reason you were ${item.status.toLowerCase()}`}
                style={styles.searchInput}
              />
              <Button
                label={busyId === item.id ? 'Saving…' : 'Save feedback'}
                variant="outline"
                onPress={() => { void saveOutcomeFeedback(item); }}
                disabled={Boolean(busyId)}
              />
            </>
          ) : null}
        </View>
      ))}
    </MainLayout>
  );
}
