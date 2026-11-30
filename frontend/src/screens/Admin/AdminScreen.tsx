import { useEffect, useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import {
  createAdminOpportunity,
  deleteAdminOpportunity,
  getAdminOpportunities,
  getAdminReports,
  updateAdminOpportunity,
  updateReportStatus,
  verifyAdminOpportunity,
} from '../../api/pathReadyApi';
import type {
  AdminOpportunity,
  OpportunityCategory,
  UserReport,
} from '../../api/pathReadyApi';
import { Button, Field } from '../../components/common/Controls';
import { MainLayout } from '../../components/common/ScreenLayout';
import { useAppState } from '../../hooks/useAppState';
import { colors } from '../../config/theme';
import { styles } from '../../theme/styles';
import { routes } from '../../navigation/routes';

const categories: { value: OpportunityCategory; label: string }[] = [
  { value: 'scholarship', label: 'Scholarship' },
  { value: 'research', label: 'Research' },
  { value: 'admission', label: 'Admission' },
  { value: 'internship', label: 'Internship' },
  { value: 'job', label: 'Job' },
];

export default function AdminScreen() {
  const { authToken, authenticatedUser } = useAppState();
  const [opportunities, setOpportunities] = useState<AdminOpportunity[]>([]);
  const [reports, setReports] = useState<UserReport[]>([]);
  const [category, setCategory] = useState<OpportunityCategory>('scholarship');
  const [title, setTitle] = useState('');
  const [provider, setProvider] = useState('');
  const [summary, setSummary] = useState('');
  const [sourceUrl, setSourceUrl] = useState('');
  const [officialUrl, setOfficialUrl] = useState('');
  const [criteriaJson, setCriteriaJson] = useState('[]');
  const [documentsJson, setDocumentsJson] = useState('[]');
  const [editingId, setEditingId] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  useEffect(() => {
    if (!authToken || authenticatedUser?.role !== 'admin') return;
    let active = true;
    Promise.all([getAdminOpportunities(authToken), getAdminReports(authToken)])
      .then(([listing, userReports]) => {
        if (!active) return;
        setOpportunities(listing);
        setReports(userReports);
      })
      .catch((requestError: unknown) => {
        if (active) setError(requestError instanceof Error ? requestError.message : 'Unable to load admin data.');
      });
    return () => { active = false; };
  }, [authToken, authenticatedUser?.role]);

  const resetForm = () => {
    setTitle('');
    setProvider('');
    setSummary('');
    setSourceUrl('');
    setOfficialUrl('');
    setCriteriaJson('[]');
    setDocumentsJson('[]');
    setEditingId('');
  };

  const refresh = async () => {
    if (!authToken) return;
    const [listing, userReports] = await Promise.all([
      getAdminOpportunities(authToken),
      getAdminReports(authToken),
    ]);
    setOpportunities(listing);
    setReports(userReports);
  };

  const save = async () => {
    if (!authToken) return;
    setBusy(true);
    setError('');
    setMessage('');
    let eligibilityCriteria: unknown;
    let requiredDocuments: unknown;
    try {
      eligibilityCriteria = JSON.parse(criteriaJson);
      requiredDocuments = JSON.parse(documentsJson);
      if (!Array.isArray(eligibilityCriteria) || !Array.isArray(requiredDocuments)) {
        throw new Error('Eligibility and document requirements must be JSON arrays.');
      }
    } catch (parseError) {
      setError(parseError instanceof Error ? parseError.message : 'Requirements must be valid JSON arrays.');
      setBusy(false);
      return;
    }
    const payload = {
      category,
      title: title.trim(),
      provider: provider.trim(),
      summary: summary.trim(),
      sourceUrl: sourceUrl.trim(),
      officialUrl: officialUrl.trim(),
      published: false,
      eligibilityCriteria,
      requiredDocuments,
    };
    try {
      if (editingId) {
        await updateAdminOpportunity(authToken, editingId, payload);
      } else {
        await createAdminOpportunity(authToken, payload);
      }
      await refresh();
      resetForm();
      setMessage('Listing saved as unpublished. Verify its source before publishing.');
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Unable to save this listing.');
    } finally {
      setBusy(false);
    }
  };

  const edit = (item: AdminOpportunity) => {
    setEditingId(item._id);
    setCategory(item.category);
    setTitle(item.title);
    setProvider(item.provider);
    setSummary(item.summary ?? '');
    setSourceUrl(item.sourceUrl ?? '');
    setOfficialUrl(item.officialUrl ?? '');
    setCriteriaJson(JSON.stringify(item.eligibilityCriteria ?? [], null, 2));
    setDocumentsJson(JSON.stringify(item.requiredDocuments ?? [], null, 2));
  };

  const updateListing = async (item: AdminOpportunity, changes: Record<string, unknown>) => {
    if (!authToken) return;
    setBusy(true);
    setError('');
    try {
      await updateAdminOpportunity(authToken, item._id, changes);
      await refresh();
      setMessage('Listing updated.');
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Unable to update this listing.');
    } finally {
      setBusy(false);
    }
  };

  const verify = async (item: AdminOpportunity) => {
    if (!authToken) return;
    setBusy(true);
    setError('');
    try {
      await verifyAdminOpportunity(authToken, item._id);
      await refresh();
      setMessage('Source verification recorded.');
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Unable to verify this listing.');
    } finally {
      setBusy(false);
    }
  };

  const remove = async (item: AdminOpportunity) => {
    if (!authToken) return;
    setBusy(true);
    setError('');
    try {
      await deleteAdminOpportunity(authToken, item._id);
      await refresh();
      setMessage('Listing deleted.');
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Unable to delete this listing.');
    } finally {
      setBusy(false);
    }
  };

  const triageReport = async (report: UserReport, status: 'reviewing' | 'resolved') => {
    if (!authToken) return;
    setBusy(true);
    setError('');
    try {
      await updateReportStatus(authToken, report._id, status);
      await refresh();
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Unable to update the report.');
    } finally {
      setBusy(false);
    }
  };

  if (!authToken || authenticatedUser?.role !== 'admin') {
    return (
      <MainLayout title="Admin dashboard" onBack={() => router.back()}>
        <Text style={styles.heading}>Administrator access required</Text>
        <Text style={styles.mutedText}>Only accounts assigned the admin role in MongoDB can manage listings and reports.</Text>
        <Button label="Back to profile" onPress={() => router.replace(routes.profile)} />
      </MainLayout>
    );
  }

  return (
    <MainLayout title="Admin dashboard" onBack={() => router.back()}>
      <Text style={styles.heading}>Opportunity management</Text>
      <Text style={styles.mutedText}>
        Create and maintain catalogue entries. New listings stay unpublished until reviewed.
      </Text>
      <Text style={styles.sectionTitle}>{editingId ? 'Edit listing' : 'Add listing'}</Text>
      <Text style={styles.mutedText}>Category</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {categories.map((item) => {
          const selected = category === item.value;
          return (
            <Pressable
              key={item.value}
              onPress={() => setCategory(item.value)}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              style={{
                minHeight: 46,
                justifyContent: 'center',
                paddingHorizontal: 13,
                borderRadius: 24,
                backgroundColor: selected ? colors.paleBlue : colors.soft,
              }}
            >
              <Text style={{ color: selected ? colors.blueDark : colors.ink }}>{item.label}</Text>
            </Pressable>
          );
        })}
      </View>
      <Field label="Title" value={title} onChangeText={setTitle} />
      <Field label="Provider" value={provider} onChangeText={setProvider} />
      <Field label="Summary" value={summary} onChangeText={setSummary} />
      <Field label="Source URL" value={sourceUrl} onChangeText={setSourceUrl} />
      <Field label="Official application URL" value={officialUrl} onChangeText={setOfficialUrl} />
      <Text style={styles.bodyStrong}>Eligibility criteria (JSON array)</Text>
      <TextInput
        value={criteriaJson}
        onChangeText={setCriteriaJson}
        multiline
        accessibilityLabel="Structured eligibility criteria JSON"
        style={styles.searchInput}
      />
      <Text style={styles.smallMuted}>
        Example: [{"{"}&quot;field&quot;:&quot;educationLevel&quot;,&quot;operator&quot;:&quot;equals&quot;,&quot;value&quot;:&quot;Undergraduate&quot;,&quot;type&quot;:&quot;mandatory&quot;{"}"}]
      </Text>
      <Text style={styles.bodyStrong}>Required documents (JSON array)</Text>
      <TextInput
        value={documentsJson}
        onChangeText={setDocumentsJson}
        multiline
        accessibilityLabel="Required documents JSON"
        style={styles.searchInput}
      />
      <Text style={styles.smallMuted}>
        Example: [{"{"}&quot;name&quot;:&quot;CV&quot;,&quot;description&quot;:&quot;Current resume&quot;,&quot;isMandatory&quot;:true{"}"}]
      </Text>
      {error ? <Text accessibilityRole="alert" style={styles.formError}>{error}</Text> : null}
      {message ? <Text style={{ color: colors.green }}>{message}</Text> : null}
      <Button label={busy ? 'Saving…' : editingId ? 'Save listing' : 'Create listing'} onPress={() => { void save(); }} disabled={busy} />
      {editingId ? <Button label="Cancel edit" variant="outline" onPress={resetForm} disabled={busy} /> : null}

      <Text style={styles.sectionTitle}>Listings ({opportunities.length})</Text>
      {opportunities.map((item) => (
        <View key={item._id} style={styles.card}>
          <Text style={styles.bodyStrong}>{item.title}</Text>
          <Text style={styles.mutedText}>{item.provider} · {item.category}</Text>
          <Text style={styles.smallMuted}>
            {item.published ? 'Published' : 'Unpublished'} · {item.verified ? 'Verified' : 'Not verified'}
          </Text>
          <View style={{ gap: 10 }}>
            <Button label="Edit" variant="outline" onPress={() => edit(item)} disabled={busy} />
            <Button
              label={item.published ? 'Unpublish' : 'Publish'}
              variant="outline"
              onPress={() => { void updateListing(item, { published: !item.published }); }}
              disabled={busy || (!item.verified && !item.published)}
            />
            {!item.verified ? (
              <Button label="Mark source verified" onPress={() => { void verify(item); }} disabled={busy} />
            ) : null}
            <Button label="Delete listing" variant="outline" onPress={() => { void remove(item); }} disabled={busy} />
          </View>
        </View>
      ))}

      <Text style={styles.sectionTitle}>User reports</Text>
      {!reports.length ? <Text style={styles.mutedText}>No reports to review.</Text> : null}
      {reports.map((report) => (
        <View key={report._id} style={styles.card}>
          <Text style={styles.bodyStrong}>{report.reportType} · {report.status}</Text>
          <Text style={styles.mutedText}>{report.description}</Text>
          {report.status === 'open' ? (
            <Button label="Start review" variant="outline" onPress={() => { void triageReport(report, 'reviewing'); }} disabled={busy} />
          ) : null}
          {report.status !== 'resolved' ? (
            <Button label="Resolve report" onPress={() => { void triageReport(report, 'resolved'); }} disabled={busy} />
          ) : null}
        </View>
      ))}
    </MainLayout>
  );
}
