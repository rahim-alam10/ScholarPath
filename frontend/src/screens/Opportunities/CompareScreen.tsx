import { useEffect, useMemo, useState } from 'react';
import { Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { getOpportunity } from '../../api/pathReadyApi';
import type { OpportunityCategory, PathReadyOpportunity } from '../../api/pathReadyApi';
import { MainLayout } from '../../components/common/ScreenLayout';
import { styles } from '../../theme/styles';
import { colors } from '../../config/theme';

export default function CompareScreen() {
  const { items: itemsParam } = useLocalSearchParams<{ items?: string }>();
  const [opportunities, setOpportunities] = useState<PathReadyOpportunity[]>([]);
  const [error, setError] = useState('');
  const descriptors = useMemo(
    () => (itemsParam ?? '').split('|').filter(Boolean).map((value) => {
      const [category, id] = value.split(',');
      return { category: category as OpportunityCategory, id };
    }).filter(({ category, id }) =>
      ['scholarship', 'admission', 'internship', 'job'].includes(category) && Boolean(id)),
    [itemsParam],
  );

  useEffect(() => {
    let active = true;
    if (descriptors.length < 2) {
      return () => { active = false; };
    }

    Promise.all(descriptors.map(({ category, id }) => getOpportunity(category, id)))
      .then((results) => {
        if (active) {
          setOpportunities(results);
          setError('');
        }
      })
      .catch((requestError: unknown) => {
        if (active) setError(requestError instanceof Error ? requestError.message : 'Unable to compare opportunities.');
      });
    return () => { active = false; };
  }, [descriptors]);

  const rows: { label: string; value: (item: PathReadyOpportunity) => string }[] = [
    { label: 'Eligibility', value: (item) => item.eligibilityCriteria.length ? item.eligibilityCriteria.map((criterion) => `${criterion.field}: ${criterion.value}`).join('\n') : 'Not specified' },
    { label: 'Funding', value: (item) => item.fundingType || item.stipend || item.salary || 'Not specified' },
    { label: 'Location', value: (item) => item.location || item.country || 'Not specified' },
    { label: 'Deadline', value: (item) => item.deadline ? new Date(item.deadline).toLocaleDateString() : 'Not specified' },
    { label: 'Duration', value: (item) => item.duration || 'Not specified' },
    { label: 'Required documents', value: (item) => item.requiredDocuments.length ? item.requiredDocuments.map(({ name }) => name).join(', ') : 'Not specified' },
  ];

  return (
    <MainLayout title="Compare opportunities" onBack={() => router.back()}>
      <Text style={styles.heading}>Compare opportunities</Text>
      <Text style={styles.mutedText}>Missing details are shown as “Not specified”; compare is guidance only.</Text>
      {descriptors.length < 2 ? (
        <Text accessibilityRole="alert" style={styles.formError}>Select at least two opportunities to compare.</Text>
      ) : error ? <Text accessibilityRole="alert" style={styles.formError}>{error}</Text> : null}
      {opportunities.length ? (
        <View style={styles.card}>
          <View style={{ flexDirection: 'row', gap: 12 }}>
            <View style={{ width: 120 }} />
            {opportunities.map((item) => (
              <Text key={item.id} style={[styles.bodyStrong, { flex: 1 }]}>
                {item.title}
              </Text>
            ))}
          </View>
          {rows.map((row) => (
            <View key={row.label} style={{ flexDirection: 'row', gap: 12, borderTopWidth: 1, borderColor: colors.border, paddingVertical: 12 }}>
              <Text style={[styles.bodyStrong, { width: 120 }]}>{row.label}</Text>
              {opportunities.map((item) => (
                <Text key={item.id} style={[styles.mutedText, { flex: 1 }]}>
                  {row.value(item)}
                </Text>
              ))}
            </View>
          ))}
        </View>
      ) : null}
    </MainLayout>
  );
}
