import { useEffect, useMemo, useState } from 'react';
import { Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { Button } from '../../components/common/Controls';
import { ResearchCard, ScholarshipCard, StatCard } from '../../components/specific/OpportunityCards';
import { ApiStatus } from '../../components/common/ApiStatus';
import type { ResearchOpportunity, Scholarship } from '../../api/opportunityApi';
import { useApiData } from '../../hooks/useApiData';
import { formatDate } from '../../utils/formatDate';
import { colors } from '../../config/theme';
import { routes } from '../../navigation/routes';
import { useAppState } from '../../hooks/useAppState';
import { styles } from '../../theme/styles';
import { MainLayout } from '../../components/common/ScreenLayout';
import { homeStyles } from './Home.styles';
import { getOpportunities } from '../../api/pathReadyApi';
import type { OpportunityCategory, PathReadyOpportunity } from '../../api/pathReadyApi';
import type { Href } from 'expo-router';

export default function HomeScreen() {
  const { query, setQuery, profile } = useAppState();
  const [opportunities, setOpportunities] = useState<PathReadyOpportunity[]>([]);
  const [catalogueError, setCatalogueError] = useState('');
  useEffect(() => {
    let active = true;
    getOpportunities()
      .then((items) => { if (active) setOpportunities(items); })
      .catch((error: unknown) => {
        if (active) setCatalogueError(error instanceof Error ? error.message : 'Unable to load recommended opportunities.');
      });
    return () => { active = false; };
  }, []);
  const closingSoon = opportunities.filter((item) => item.status === 'Closing Soon').slice(0, 3);
  const recommendations = useMemo(() => opportunities
    .map((item) => {
      const educationMatch = Boolean(
        profile.educationLevel
        && item.educationLevels?.some((level) => level.toLowerCase() === profile.educationLevel.toLowerCase()),
      );
      const fieldMatch = Boolean(
        profile.fieldOfStudy
        && item.fields?.some((field) => field.toLowerCase().includes(profile.fieldOfStudy.toLowerCase())),
      );
      const locationMatch = Boolean(
        profile.province
        && item.provinces?.some((province) => province.toLowerCase() === profile.province.toLowerCase()),
      );
      const reasons = [
        educationMatch && 'matches your education level',
        fieldMatch && 'matches your field',
        locationMatch && 'matches your province',
      ].filter(Boolean);
      return { item, score: Number(educationMatch) + Number(fieldMatch) + Number(locationMatch), reason: reasons.join(' and ') };
    })
    .filter(({ score }) => score > 0)
    .sort((left, right) => right.score - left.score)
    .slice(0, 3), [opportunities, profile.educationLevel, profile.fieldOfStudy, profile.province]);
  const openCategory = (category: OpportunityCategory) => router.push({
    pathname: routes.discover,
    params: { category },
  } as Href);
  const { data: scholarships, loading: scholarshipsLoading, error: scholarshipsError } =
    useApiData<Scholarship[]>('/scholarships');
  const { data: research, loading: researchLoading, error: researchError } =
    useApiData<ResearchOpportunity[]>('/research');

  return (
    <MainLayout title="Home">
      <Text style={homeStyles.greeting}>
        Welcome back, {profile.fullName.trim().split(/\s+/)[0] || 'there'}!
      </Text>
      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Smart next step</Text>
        <Text style={styles.mutedText}>
          {profile.educationLevel || profile.fieldOfStudy
            ? opportunities.length
              ? 'Review a recommended opportunity, check eligibility, and prepare its required documents.'
              : 'Browse the catalogue and complete your profile to get a useful match.'
            : 'Complete your education level and field of study to improve your recommendations.'}
        </Text>
        <Button
          label={profile.educationLevel || profile.fieldOfStudy ? 'Discover opportunities' : 'Complete profile'}
          onPress={() => router.push(profile.educationLevel || profile.fieldOfStudy ? routes.discover : routes.profile)}
        />
      </View>
      <Text style={styles.sectionTitle}>Discover by category</Text>
      <View style={styles.row}>
        <Button label="Scholarships" onPress={() => openCategory('scholarship')} style={{ flex: 1 }} />
        <Button label="Research" variant="outline" onPress={() => openCategory('research')} style={{ flex: 1 }} />
      </View>
      <View style={styles.row}>
        <Button label="Admissions" variant="outline" onPress={() => openCategory('admission')} style={{ flex: 1 }} />
        <Button label="Internships" variant="outline" onPress={() => openCategory('internship')} style={{ flex: 1 }} />
      </View>
      <Button label="Jobs" variant="outline" onPress={() => openCategory('job')} />
      <Button
        label="View deadline agenda"
        variant="outline"
        onPress={() => router.push(routes.deadlineAgenda as Href)}
      />
      <TextInput
        value={query}
        onChangeText={setQuery}
        placeholder="Search scholarships by name, field, or location..."
        placeholderTextColor={colors.muted}
        style={styles.searchInput}
        multiline
      />
      <Button label="Search" onPress={() => router.push(query.toLowerCase().includes('no match') ? routes.noMatches : routes.scholarships)} />
      {catalogueError ? <Text style={styles.smallMuted}>{catalogueError}</Text> : null}
      {closingSoon.length ? (
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Closing soon</Text>
          {closingSoon.map((item) => (
            <Text key={item.id} style={styles.mutedText}>
              {item.title} · Deadline {item.deadline ? new Date(item.deadline).toLocaleDateString() : 'Not specified'}
            </Text>
          ))}
        </View>
      ) : null}
      {recommendations.length ? (
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Recommended for you</Text>
          {recommendations.map(({ item, reason }) => (
            <Text key={item.id} style={styles.mutedText}>
              {item.title} · {reason}
            </Text>
          ))}
        </View>
      ) : null}
      <View style={styles.row}>
        <StatCard
          title="Scholarships"
          value={scholarships ? String(scholarships.length) : '—'}
          caption="Available in the database"
          valueColor={colors.green}
        />
        <StatCard
          title="Research projects"
          value={research ? String(research.length) : '—'}
          caption="Available in the database"
          valueColor={colors.orange}
        />
      </View>
      <Text style={styles.sectionTitle}>Scholarships</Text>
      <ApiStatus loading={scholarshipsLoading} error={scholarshipsError} empty={!scholarshipsLoading && !scholarshipsError && !scholarships?.length} />
      {scholarships?.slice(0, 1).map((scholarship) => (
        <ScholarshipCard
          key={scholarship.id}
          title={`${scholarship.title} - Pakistan`}
          subtitle={`Deadline: ${formatDate(scholarship.deadline)}`}
          compact
          onPress={() => router.push({
            pathname: routes.scholarshipDetail,
            params: { id: scholarship.slug ?? scholarship.id },
          })}
        />
      ))}
      <Button label="View all scholarships" variant="outline" onPress={() => router.navigate(routes.scholarships)} />
      <Text style={styles.sectionTitle}>Research for you</Text>
      <ApiStatus loading={researchLoading} error={researchError} empty={!researchLoading && !researchError && !research?.length} />
      {research?.slice(0, 1).map((project) => (
        <ResearchCard
          key={project.id}
          project={project}
          onPress={() => router.push({
            pathname: routes.researchDetail,
            params: { id: project.slug ?? project.id },
          })}
        />
      ))}
    </MainLayout>
  );
}
