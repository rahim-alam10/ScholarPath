import { useEffect, useState } from 'react';
import { Modal, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import type { Href } from 'expo-router';
import {
  getOpportunities,
} from '../../api/pathReadyApi';
import type {
  OpportunityCategory,
  PathReadyOpportunity,
} from '../../api/pathReadyApi';
import { MainLayout } from '../../components/common/ScreenLayout';
import { Button } from '../../components/common/Controls';
import { colors } from '../../config/theme';
import { routes } from '../../navigation/routes';
import { styles } from '../../theme/styles';

const categories: { key: OpportunityCategory | 'all'; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'scholarship', label: 'Scholarships' },
  { key: 'admission', label: 'Admissions' },
  { key: 'internship', label: 'Internships' },
  { key: 'job', label: 'Jobs' },
];

const educationLevels = [
  'Class 10 / O Levels',
  'Class 11 / A Levels (First Year)',
  'Class 12 / A Levels (Second Year)',
  'Associate Degree',
  'Bachelor’s (BS/BA/BSc)',
  'Master’s (MS/MPhil/MA/MSc)',
  'Doctoral (PhD)',
];

export default function DiscoverScreen() {
  const { category: categoryParam } = useLocalSearchParams<{ category?: string }>();
  const initialCategory = categories.some((item) => item.key === categoryParam) ? categoryParam : 'all';
  const [category, setCategory] = useState<OpportunityCategory | 'all'>(initialCategory as OpportunityCategory | 'all');
  const [search, setSearch] = useState('');
  const [educationLevel, setEducationLevel] = useState('');
  const [filterVisible, setFilterVisible] = useState(false);
  const [selectedForCompare, setSelectedForCompare] = useState<string[]>([]);
  const [opportunities, setOpportunities] = useState<PathReadyOpportunity[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  useEffect(() => {
    let active = true;
    const timer = setTimeout(() => {
      setLoading(true);
      setError('');
      getOpportunities(search, category === 'all' ? undefined : category, {
        educationLevel: educationLevel.trim() ? [educationLevel.trim()] : [],
      })
        .then((items) => {
          if (active) setOpportunities(items.filter((item) => item.category !== 'research'));
        })
        .catch((requestError: unknown) => {
          if (active) {
            setError(requestError instanceof Error ? requestError.message : 'Unable to load opportunities.');
          }
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    }, 250);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [category, educationLevel, search]);

  const openOpportunity = (item: PathReadyOpportunity) => {
    router.push({
      pathname: routes.opportunityDetail,
      params: { id: item.id, category: item.category },
    } as Href);
  };

  const toggleCompare = (item: PathReadyOpportunity) => {
    const key = `${item.category},${item.id}`;
    setSelectedForCompare((current) => current.includes(key)
      ? current.filter((entry) => entry !== key)
      : current.length < 3 ? [...current, key] : current);
  };

  return (
    <MainLayout title="Discover">
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 16 }}>
        <Text style={[styles.heading, { flex: 1 }]}>Find your next opportunity</Text>
        <Pressable
          onPress={() => setFilterVisible(true)}
          accessibilityRole="button"
          accessibilityLabel="Filter opportunities by education level"
          accessibilityState={{ expanded: filterVisible }}
          style={{ minHeight: 48, borderRadius: 24, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingHorizontal: 14, backgroundColor: educationLevel ? colors.paleBlue : colors.soft, cursor: 'pointer' }}
        >
          <Text style={{ color: colors.blueDark, fontSize: 15, fontWeight: '600' }}>Filter</Text>
          <Text style={{ color: colors.blueDark, fontSize: 24, lineHeight: 28 }}>≋</Text>
        </Pressable>
      </View>
      <Text style={styles.mutedText}>
        Browse verified listings and check their requirements before applying.
      </Text>
      <TextInput
        value={search}
        onChangeText={setSearch}
        placeholder="Search title, provider, field..."
        placeholderTextColor={colors.muted}
        accessibilityLabel="Search opportunities"
        returnKeyType="search"
        style={styles.searchInput}
      />
      {educationLevel ? (
        <Pressable
          onPress={() => setFilterVisible(true)}
          accessibilityRole="button"
          style={{ minHeight: 36, justifyContent: 'center', cursor: 'pointer' }}
        >
          <Text style={{ color: colors.blue, fontWeight: '600' }}>Education level: {educationLevel}</Text>
        </Pressable>
      ) : null}
      {category !== 'all' ? (
        <Pressable
          onPress={() => setFilterVisible(true)}
          accessibilityRole="button"
          style={{ minHeight: 36, justifyContent: 'center', cursor: 'pointer' }}
        >
          <Text style={{ color: colors.blue, fontWeight: '600' }}>Category: {categories.find((item) => item.key === category)?.label}</Text>
        </Pressable>
      ) : null}
      <Text style={styles.bodyStrong}>
        {loading ? 'Searching…' : `${opportunities.length} opportunities`}
      </Text>
      {selectedForCompare.length ? (
        <View style={styles.card}>
          <Text style={styles.mutedText}>
            {selectedForCompare.length} selected · select 2 or 3 listings
          </Text>
          {selectedForCompare.length >= 2 ? (
            <Button
              label="Compare selected"
              onPress={() => router.push(
                `${routes.compare}?items=${encodeURIComponent(selectedForCompare.join('|'))}` as Href,
              )}
            />
          ) : null}
          <Button label="Clear comparison" variant="outline" onPress={() => setSelectedForCompare([])} />
        </View>
      ) : null}
      {error ? <Text accessibilityRole="alert" style={styles.formError}>{error}</Text> : null}
      {!loading && !error && !opportunities.length ? (
        <View style={[styles.softCard, styles.emptySaved]}>
          <Text style={styles.sectionTitle}>No published listings yet</Text>
          <Text style={styles.mutedText}>
            Try another category or search. Listings appear here after they are added to the MongoDB catalogue and published.
          </Text>
          {search ? <Button label="Clear search" variant="outline" onPress={() => setSearch('')} /> : null}
        </View>
      ) : null}
      {opportunities.map((item) => {
        const selected = selectedForCompare.includes(`${item.category},${item.id}`);
        return (
          <View key={item.id} style={styles.card}>
            <Pressable onPress={() => openOpportunity(item)} accessibilityRole="button">
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 10 }}>
                <Text style={[styles.bodyStrong, { flex: 1 }]}>{item.title}</Text>
                {item.verified ? (
                  <Text style={{ color: colors.green, fontWeight: '600' }}>Verified</Text>
                ) : null}
              </View>
              <Text style={styles.mutedText}>{item.provider} · {item.category}</Text>
              <Text style={styles.mutedText}>{item.summary || 'Details not specified.'}</Text>
              <Text style={styles.smallMuted}>
                {item.status} · Deadline: {item.deadline ? new Date(item.deadline).toLocaleDateString() : 'Not specified'}
              </Text>
            </Pressable>
            <Button
              label={selected ? 'Selected for compare' : 'Add to compare'}
              variant="outline"
              onPress={() => toggleCompare(item)}
              disabled={!selected && selectedForCompare.length >= 3}
            />
          </View>
        );
      })}
      <Modal
        visible={filterVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setFilterVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.topicsModal}>
            <View style={styles.modalHeader}>
              <Text style={styles.sectionTitle}>Filter</Text>
              <Pressable
                onPress={() => setFilterVisible(false)}
                accessibilityRole="button"
                accessibilityLabel="Close filters"
                style={{ minHeight: 44, minWidth: 44, alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}
              >
                <Text style={{ color: colors.blue, fontSize: 28, lineHeight: 30 }}>×</Text>
              </Pressable>
            </View>
            <Text style={styles.bodyStrong}>Category</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {categories.map((item) => {
                const selected = category === item.key;
                return (
                  <Pressable
                    key={item.key}
                    onPress={() => setCategory(item.key)}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    style={{ minHeight: 44, justifyContent: 'center', paddingHorizontal: 12, borderRadius: 22, backgroundColor: selected ? colors.paleBlue : colors.soft, cursor: 'pointer' }}
                  >
                    <Text style={{ color: selected ? colors.blueDark : colors.ink, fontWeight: selected ? '600' : '400' }}>
                      {item.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            <Text style={styles.bodyStrong}>Education level</Text>
            <ScrollView style={{ maxHeight: 360 }} contentContainerStyle={{ gap: 8 }}>
              {educationLevels.map((level) => {
                const selected = level === educationLevel;
                return (
                  <Pressable
                    key={level}
                    onPress={() => {
                      setEducationLevel(level);
                      setFilterVisible(false);
                    }}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    style={{ minHeight: 48, justifyContent: 'center', paddingHorizontal: 14, borderRadius: 12, backgroundColor: selected ? colors.paleBlue : colors.soft, cursor: 'pointer' }}
                  >
                    <Text style={{ color: selected ? colors.blueDark : colors.ink, fontWeight: selected ? '600' : '400' }}>{level}</Text>
                  </Pressable>
                );
              })}
            </ScrollView>
            {educationLevel ? (
              <Button
                label="Clear education level"
                variant="outline"
                onPress={() => {
                  setEducationLevel('');
                  setFilterVisible(false);
                }}
              />
            ) : null}
          </View>
        </View>
      </Modal>
    </MainLayout>
  );
}
