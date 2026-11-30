import { useEffect, useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import type { Href } from 'expo-router';
import {
  createSavedSearch,
  getOpportunities,
  getSavedSearches,
  removeSavedSearch,
} from '../../api/pathReadyApi';
import type {
  OpportunityCategory,
  PathReadyOpportunity,
  SavedSearch,
} from '../../api/pathReadyApi';
import { MainLayout } from '../../components/common/ScreenLayout';
import { Button } from '../../components/common/Controls';
import { colors } from '../../config/theme';
import { routes } from '../../navigation/routes';
import { styles } from '../../theme/styles';
import { useAppState } from '../../hooks/useAppState';

const categories: { key: OpportunityCategory | 'all'; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'scholarship', label: 'Scholarships' },
  { key: 'admission', label: 'Admissions' },
  { key: 'internship', label: 'Internships' },
  { key: 'job', label: 'Jobs' },
];

export default function DiscoverScreen() {
  const { category: categoryParam } = useLocalSearchParams<{ category?: string }>();
  const { authToken } = useAppState();
  const initialCategory = categories.some((item) => item.key === categoryParam) ? categoryParam : 'all';
  const [category, setCategory] = useState<OpportunityCategory | 'all'>(initialCategory as OpportunityCategory | 'all');
  const [search, setSearch] = useState('');
  const [educationLevel, setEducationLevel] = useState('');
  const [field, setField] = useState('');
  const [province, setProvince] = useState('');
  const [fundingType, setFundingType] = useState('');
  const [selectedForCompare, setSelectedForCompare] = useState<string[]>([]);
  const [opportunities, setOpportunities] = useState<PathReadyOpportunity[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [savedSearches, setSavedSearches] = useState<SavedSearch[]>([]);
  const [savedSearchName, setSavedSearchName] = useState('');
  const [savedSearchError, setSavedSearchError] = useState('');

  useEffect(() => {
    if (!authToken) return;
    let active = true;
    getSavedSearches(authToken)
      .then((items) => { if (active) setSavedSearches(items); })
      .catch((requestError: unknown) => {
        if (active) {
          setSavedSearchError(requestError instanceof Error ? requestError.message : 'Unable to load saved searches.');
        }
      });
    return () => { active = false; };
  }, [authToken]);


  useEffect(() => {
    let active = true;
    const timer = setTimeout(() => {
      setLoading(true);
      setError('');
      getOpportunities(search, category === 'all' ? undefined : category, {
        educationLevel: educationLevel.trim() ? [educationLevel.trim()] : [],
        field: field.trim() ? [field.trim()] : [],
        province: province.trim() ? [province.trim()] : [],
        fundingType: fundingType.trim() ? [fundingType.trim()] : [],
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
  }, [category, educationLevel, field, fundingType, province, search]);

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

  const saveCurrentSearch = async () => {
    if (!authToken) {
      setSavedSearchError('Sign in to save filter combinations to your account.');
      return;
    }
    if (!savedSearchName.trim()) {
      setSavedSearchError('Enter a name for this saved search.');
      return;
    }
    setSavedSearchError('');
    try {
      const savedSearch = await createSavedSearch(authToken, {
        name: savedSearchName.trim(),
        category,
        search: search.trim(),
        filters: {
          educationLevel: educationLevel.trim() ? [educationLevel.trim()] : [],
          field: field.trim() ? [field.trim()] : [],
          province: province.trim() ? [province.trim()] : [],
          fundingType: fundingType.trim() ? [fundingType.trim()] : [],
        },
      });
      setSavedSearches((current) => [savedSearch, ...current]);
      setSavedSearchName('');
    } catch (requestError) {
      setSavedSearchError(requestError instanceof Error ? requestError.message : 'Unable to save this search.');
    }
  };

  const applySavedSearch = (savedSearch: SavedSearch) => {
    setCategory(savedSearch.category);
    setSearch(savedSearch.search);
    setEducationLevel(savedSearch.filters.educationLevel?.[0] ?? '');
    setField(savedSearch.filters.field?.[0] ?? '');
    setProvince(savedSearch.filters.province?.[0] ?? '');
    setFundingType(savedSearch.filters.fundingType?.[0] ?? '');
  };

  const deleteSavedSearch = async (id: string) => {
    if (!authToken) return;
    setSavedSearchError('');
    try {
      await removeSavedSearch(authToken, id);
      setSavedSearches((current) => current.filter((entry) => entry._id !== id));
    } catch (requestError) {
      setSavedSearchError(requestError instanceof Error ? requestError.message : 'Unable to delete this saved search.');
    }
  };

  return (
    <MainLayout title="Discover">
      <Text style={styles.heading}>Find your next opportunity</Text>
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
      <Text style={styles.bodyStrong}>Filters</Text>
      <View style={{ gap: 10 }}>
        <TextInput
          value={educationLevel}
          onChangeText={setEducationLevel}
          placeholder="Education level"
          placeholderTextColor={colors.muted}
          accessibilityLabel="Filter by education level"
          style={[styles.searchInput, { minHeight: 52 }]}
        />
        <TextInput
          value={field}
          onChangeText={setField}
          placeholder="Field of study"
          placeholderTextColor={colors.muted}
          accessibilityLabel="Filter by field of study"
          style={[styles.searchInput, { minHeight: 52 }]}
        />
        <TextInput
          value={province}
          onChangeText={setProvince}
          placeholder="Province"
          placeholderTextColor={colors.muted}
          accessibilityLabel="Filter by province"
          style={[styles.searchInput, { minHeight: 52 }]}
        />
        <TextInput
          value={fundingType}
          onChangeText={setFundingType}
          placeholder="Funding type"
          placeholderTextColor={colors.muted}
          accessibilityLabel="Filter by funding type"
          style={[styles.searchInput, { minHeight: 52 }]}
        />
      </View>
      {(educationLevel || field || province || fundingType) ? (
        <Pressable
          onPress={() => {
            setEducationLevel('');
            setField('');
            setProvince('');
            setFundingType('');
          }}
          accessibilityRole="button"
          style={{ minHeight: 48, justifyContent: 'center' }}
        >
          <Text style={{ color: colors.blue, fontWeight: '600' }}>Clear filters</Text>
        </Pressable>
      ) : null}
      {authToken ? (
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Save this filter combination</Text>
          <TextInput
            value={savedSearchName}
            onChangeText={setSavedSearchName}
            placeholder="Search name"
            placeholderTextColor={colors.muted}
            accessibilityLabel="Name for saved search"
            style={[styles.searchInput, { minHeight: 52 }]}
          />
          <Button label="Save search" variant="outline" onPress={() => { void saveCurrentSearch(); }} />
          {savedSearchError ? <Text accessibilityRole="alert" style={styles.formError}>{savedSearchError}</Text> : null}
          {savedSearches.map((savedSearch) => (
            <View key={savedSearch._id} style={{ gap: 8, paddingVertical: 8 }}>
              <Text style={styles.bodyStrong}>{savedSearch.name}</Text>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <View style={{ flex: 1 }}>
                  <Button label="Apply" variant="outline" onPress={() => applySavedSearch(savedSearch)} />
                </View>
                <View style={{ flex: 1 }}>
                  <Button label="Delete" variant="outline" onPress={() => { void deleteSavedSearch(savedSearch._id); }} />
                </View>
              </View>
            </View>
          ))}
        </View>
      ) : (
        <Text style={styles.smallMuted}>Sign in to save and reuse filter combinations.</Text>
      )}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
        {categories.map((item) => {
          const selected = category === item.key;
          return (
            <Pressable
              key={item.key}
              onPress={() => setCategory(item.key)}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              style={{
                minHeight: 48,
                justifyContent: 'center',
                paddingHorizontal: 16,
                borderRadius: 24,
                backgroundColor: selected ? colors.blue : colors.soft,
              }}
            >
              <Text style={{ color: selected ? colors.white : colors.ink, fontWeight: '600' }}>
                {item.label}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>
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
    </MainLayout>
  );
}
