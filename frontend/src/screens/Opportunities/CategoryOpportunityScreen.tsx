import { useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { router } from 'expo-router';
import type { Href } from 'expo-router';
import { getOpportunities } from '../../api/pathReadyApi';
import type { OpportunityCategory, PathReadyOpportunity } from '../../api/pathReadyApi';
import { Button } from '../../components/common/Controls';
import { MainLayout } from '../../components/common/ScreenLayout';
import { colors } from '../../config/theme';
import { routes } from '../../navigation/routes';
import { styles } from '../../theme/styles';

type DisplayCategory = Exclude<OpportunityCategory, 'research'>;

const copy: Record<DisplayCategory, { title: string; description: string }> = {
  scholarship: {
    title: 'Scholarships',
    description: 'Explore funding opportunities that support your studies.',
  },
  admission: {
    title: 'Admissions',
    description: 'Find programmes and intakes that match your academic plans.',
  },
  internship: {
    title: 'Internships',
    description: 'Build practical experience with student-friendly placements.',
  },
  job: {
    title: 'Jobs',
    description: 'Browse entry-level roles and graduate opportunities.',
  },
};

export default function CategoryOpportunityScreen({ category }: { category: DisplayCategory }) {
  const [items, setItems] = useState<PathReadyOpportunity[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const content = copy[category];

  useEffect(() => {
    let active = true;
    getOpportunities('', category)
      .then((opportunities) => {
        if (active) setItems(opportunities);
      })
      .catch((requestError: unknown) => {
        if (active) setError(requestError instanceof Error ? requestError.message : 'Unable to load opportunities.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [category]);

  return (
    <MainLayout title={content.title}>
      <Text style={styles.heading}>{content.title}</Text>
      <Text style={styles.mutedText}>{content.description}</Text>
      {loading ? <Text style={styles.mutedText}>Loading opportunities…</Text> : null}
      {error ? <Text accessibilityRole="alert" style={styles.formError}>{error}</Text> : null}
      {!loading && !error && !items.length ? (
        <View style={[styles.softCard, styles.emptySaved]}>
          <Text style={styles.sectionTitle}>No listings available yet</Text>
          <Text style={styles.mutedText}>Check back soon or explore another category.</Text>
          <Button label="Browse all opportunities" variant="outline" onPress={() => router.push(routes.discover as Href)} />
        </View>
      ) : null}
      {items.map((item) => (
        <Pressable
          key={item.id}
          onPress={() => router.push({
            pathname: routes.opportunityDetail,
            params: { id: item.id, category: item.category },
          } as Href)}
          accessibilityRole="button"
          style={[styles.card, { cursor: 'pointer' }]}
        >
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 10 }}>
            <Text style={[styles.bodyStrong, { flex: 1 }]}>{item.title}</Text>
            {item.verified ? <Text style={{ color: colors.green, fontWeight: '600' }}>Verified</Text> : null}
          </View>
          <Text style={styles.mutedText}>{item.provider}</Text>
          {item.summary ? <Text style={styles.mutedText}>{item.summary}</Text> : null}
          <Text style={styles.smallMuted}>
            Deadline: {item.deadline ? new Date(item.deadline).toLocaleDateString() : 'Not specified'}
          </Text>
        </Pressable>
      ))}
    </MainLayout>
  );
}
