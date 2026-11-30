import { useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { router } from 'expo-router';
import type { Href } from 'expo-router';
import { getSavedOpportunities, removeSavedOpportunity } from '../../api/pathReadyApi';
import type { SavedOpportunity } from '../../api/pathReadyApi';
import { Button } from '../../components/common/Controls';
import { MainLayout } from '../../components/common/ScreenLayout';
import { useAppState } from '../../hooks/useAppState';
import { routes } from '../../navigation/routes';
import { styles } from '../../theme/styles';

export default function SavedResearchScreen() {
  const { authToken } = useAppState();
  const [items, setItems] = useState<SavedOpportunity[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!authToken) {
      const timer = setTimeout(() => setLoading(false), 0);
      return () => clearTimeout(timer);
    }
    let active = true;
    getSavedOpportunities(authToken)
      .then((savedItems) => {
        if (active) setItems(savedItems);
      })
      .catch((requestError: unknown) => {
        if (active) {
          setError(requestError instanceof Error ? requestError.message : 'Unable to load saved opportunities.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [authToken]);

  const openOpportunity = (item: SavedOpportunity) => {
    router.push({
      pathname: routes.opportunityDetail,
      params: { id: item.opportunityId, category: item.category },
    } as Href);
  };

  const remove = async (item: SavedOpportunity) => {
    if (!authToken) return;
    setBusyId(item.id);
    setError('');
    try {
      await removeSavedOpportunity(authToken, item.id);
      setItems((current) => current.filter(({ id }) => id !== item.id));
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Unable to remove the saved opportunity.');
    } finally {
      setBusyId('');
    }
  };

  return (
    <MainLayout title="Saved opportunities">
      <Text style={styles.heading}>Your saved opportunities</Text>
      <Text style={styles.mutedText}>Saved items sync to your MongoDB account.</Text>
      {loading ? <Text style={styles.mutedText}>Loading saved items…</Text> : null}
      {error ? <Text accessibilityRole="alert" style={styles.formError}>{error}</Text> : null}
      {!authToken ? (
        <View style={[styles.softCard, styles.emptySaved]}>
          <Text style={styles.sectionTitle}>Sign in to see saved items</Text>
          <Button
            label="Log in"
            onPress={() => router.push({ pathname: routes.account, params: { mode: 'login' } })}
          />
        </View>
      ) : null}
      {!loading && authToken && !error && !items.length ? (
        <View style={[styles.softCard, styles.emptySaved]}>
          <Text style={styles.sectionTitle}>No opportunities saved yet</Text>
          <Text style={styles.mutedText}>Save an opportunity to keep its deadline and preparation progress close by.</Text>
          <Button label="Discover opportunities" onPress={() => router.navigate(routes.discover as Href)} />
        </View>
      ) : null}
      {items.map((item) => {
        const opportunity = item.opportunity;
        return (
          <View key={item.id} style={styles.card}>
            <Pressable onPress={() => openOpportunity(item)} accessibilityRole="button">
              <Text style={styles.bodyStrong}>{opportunity?.title ?? 'Opportunity details unavailable'}</Text>
              <Text style={styles.mutedText}>
                {opportunity?.provider ?? 'Provider not specified'} · {item.category}
              </Text>
              <Text style={styles.smallMuted}>
                Deadline: {opportunity?.deadline ? new Date(opportunity.deadline).toLocaleDateString() : 'Not specified'}
              </Text>
            </Pressable>
            <Button
              label={busyId === item.id ? 'Removing…' : 'Remove'}
              variant="outline"
              onPress={() => { void remove(item); }}
              disabled={Boolean(busyId)}
            />
          </View>
        );
      })}
    </MainLayout>
  );
}
