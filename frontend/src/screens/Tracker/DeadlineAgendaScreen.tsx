import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { router } from 'expo-router';
import type { Href } from 'expo-router';
import { getOpportunity, getTracker } from '../../api/pathReadyApi';
import type { OpportunityCategory, PathReadyOpportunity, TrackerStatus } from '../../api/pathReadyApi';
import { Button } from '../../components/common/Controls';
import { MainLayout } from '../../components/common/ScreenLayout';
import { useAppState } from '../../hooks/useAppState';
import { routes } from '../../navigation/routes';
import { styles } from '../../theme/styles';

type AgendaEntry = {
  id: string;
  category: OpportunityCategory;
  status: TrackerStatus;
  opportunity: PathReadyOpportunity;
};

export default function DeadlineAgendaScreen() {
  const { authToken } = useAppState();
  const [entries, setEntries] = useState<AgendaEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [today, setToday] = useState<number | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => setToday(Date.now()), 0);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    let active = true;
    if (!authToken) {
      return () => { active = false; };
    }

    getTracker(authToken)
      .then((records) => Promise.all(records.map(async (record) => {
        const opportunity = await getOpportunity(record.opportunityType, String(record.opportunity));
        return {
          id: record._id,
          category: record.opportunityType,
          status: record.status,
          opportunity,
        };
      })))
      .then((items) => {
        if (!active) return;
        setEntries(items.sort((left, right) => {
          const leftTime = left.opportunity.deadline ? new Date(left.opportunity.deadline).getTime() : Infinity;
          const rightTime = right.opportunity.deadline ? new Date(right.opportunity.deadline).getTime() : Infinity;
          return leftTime - rightTime;
        }));
      })
      .catch((requestError: unknown) => {
        if (active) setError(requestError instanceof Error ? requestError.message : 'Unable to load your deadline agenda.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => { active = false; };
  }, [authToken]);

  return (
    <MainLayout title="Deadline agenda" onBack={() => router.back()}>
      <Text style={styles.heading}>Your upcoming deadlines</Text>
      <Text style={styles.mutedText}>
        Deadlines are based on provider listings. Confirm dates on the official application portal.
      </Text>
      {authToken && loading ? <Text style={styles.mutedText}>Loading your agenda…</Text> : null}
      {error ? <Text accessibilityRole="alert" style={styles.formError}>{error}</Text> : null}
      {!authToken ? (
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Sign in to see your agenda</Text>
          <Button
            label="Log in"
            onPress={() => router.push({ pathname: routes.account, params: { mode: 'login' } })}
          />
        </View>
      ) : null}
      {!loading && authToken && !error && !entries.length ? (
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>No tracked deadlines yet</Text>
          <Text style={styles.mutedText}>Add an opportunity to your tracker to see its deadline here.</Text>
          <Button label="Discover opportunities" onPress={() => router.navigate(routes.discover as Href)} />
        </View>
      ) : null}
      {entries.map(({ id, category, status, opportunity }) => {
        const daysRemaining = opportunity.deadline && today !== null
          ? Math.ceil((new Date(opportunity.deadline).getTime() - today) / 86400000)
          : null;
        return (
          <View key={id} style={styles.card}>
            <Text style={styles.bodyStrong}>{opportunity.title}</Text>
            <Text style={styles.mutedText}>{opportunity.provider} · {category}</Text>
            <Text style={styles.bodyStrong}>
              Deadline: {opportunity.deadline ? new Date(opportunity.deadline).toLocaleDateString() : 'Not specified'}
            </Text>
            <Text style={styles.smallMuted}>
              {daysRemaining === null
                ? `Status: ${status}`
                : daysRemaining < 0
                  ? `Deadline passed · Status: ${status}`
                  : daysRemaining === 0
                    ? `Due today · Status: ${status}`
                    : `${daysRemaining} days remaining · Status: ${status}`}
            </Text>
            <Button
              label="View opportunity"
              variant="outline"
              onPress={() => router.push({
                pathname: routes.opportunityDetail,
                params: { id: opportunity.id, category },
              } as Href)}
            />
          </View>
        );
      })}
    </MainLayout>
  );
}
