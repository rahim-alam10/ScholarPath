import { useEffect, useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import type { Href } from 'expo-router';
import * as Clipboard from 'expo-clipboard';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { Button, Field } from '../../components/common/Controls';
import { MainLayout } from '../../components/common/ScreenLayout';
import { useAppState } from '../../hooks/useAppState';
import { routes } from '../../navigation/routes';
import { styles } from '../../theme/styles';
import { colors } from '../../config/theme';
import { getOpportunity } from '../../api/pathReadyApi';
import type { OpportunityCategory, PathReadyOpportunity } from '../../api/pathReadyApi';
import { getApplicationDraft, saveApplicationDraft } from '../../utils/vaultStorage';

type FormField = {
  key: string;
  label: string;
  profileKey?: keyof ReturnType<typeof useAppState>['profile'];
  required: boolean;
};

const sampleFormFields: FormField[] = [
  { key: 'applicantName', label: 'Applicant name', profileKey: 'fullName', required: true },
  { key: 'email', label: 'Email address', profileKey: 'email', required: true },
  { key: 'phone', label: 'Phone number', profileKey: 'phone', required: false },
  { key: 'institution', label: 'Current institution', profileKey: 'institution', required: false },
  { key: 'department', label: 'Department / field', profileKey: 'department', required: false },
  { key: 'educationLevel', label: 'Education level', profileKey: 'educationLevel', required: true },
  { key: 'marksOrCGPA', label: 'Marks / CGPA', profileKey: 'marksOrCGPA', required: false },
  { key: 'skills', label: 'Skills', profileKey: 'skills', required: false },
  { key: 'experience', label: 'Relevant experience', profileKey: 'experience', required: false },
  { key: 'motivation', label: 'Why are you applying?', required: true },
];

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  })[character] ?? character);
}

export default function FormFillScreen() {
  const { id, category: categoryParam } = useLocalSearchParams<{ id?: string; category?: string }>();
  const { profile } = useAppState();
  const category = categoryParam as OpportunityCategory | undefined;
  const [values, setValues] = useState<Record<string, string>>(() =>
    Object.fromEntries(sampleFormFields.map((field) => [
      field.key,
      field.profileKey ? profile[field.profileKey] : '',
    ])),
  );
  const [opportunity, setOpportunity] = useState<PathReadyOpportunity | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [draftReady, setDraftReady] = useState(false);
  const draftId = useMemo(
    () => `${profile.email.trim().toLowerCase() || 'guest'}:${category ?? 'unknown'}:${id ?? 'new'}`,
    [category, id, profile.email],
  );

  useEffect(() => {
    let active = true;
    getApplicationDraft(draftId)
      .then((draft) => {
        if (active && draft) setValues((current) => ({ ...current, ...draft }));
      })
      .catch((draftError: unknown) => {
        if (active) setError(draftError instanceof Error ? draftError.message : 'Unable to load the saved draft.');
      })
      .finally(() => {
        if (active) setDraftReady(true);
      });
    return () => { active = false; };
  }, [draftId]);

  useEffect(() => {
    if (!draftReady) return;
    const timer = setTimeout(() => {
      saveApplicationDraft(draftId, values)
        .then(() => setNotice('Draft saved on this device.'))
        .catch((draftError: unknown) => {
          setError(draftError instanceof Error ? draftError.message : 'Unable to save the local draft.');
        });
    }, 500);
    return () => clearTimeout(timer);
  }, [draftId, draftReady, values]);

  useEffect(() => {
    if (!id || !category) return;
    let active = true;
    void getOpportunity(category, id)
      .then((item) => { if (active) setOpportunity(item); })
      .catch((requestError: unknown) => {
        if (active) setError(requestError instanceof Error ? requestError.message : 'Unable to load opportunity details.');
      });
    return () => { active = false; };
  }, [category, id]);

  const missingRequired = sampleFormFields.filter(
    (field) => field.required && !values[field.key]?.trim(),
  );

  const copyValue = async (value: string) => {
    try {
      await Clipboard.setStringAsync(value);
      setNotice('Copied to clipboard.');
    } catch (copyError) {
      setError(copyError instanceof Error ? copyError.message : 'Unable to copy this value.');
    }
  };

  const exportPdf = async () => {
    setError('');
    setNotice('');
    if (missingRequired.length) {
      setError(`Complete required fields: ${missingRequired.map((field) => field.label).join(', ')}.`);
      return;
    }
    setBusy(true);
    try {
      const fieldRows = sampleFormFields.map((field) => (
        `<tr><th>${escapeHtml(field.label)}</th><td>${escapeHtml(values[field.key] || 'Not specified')}</td></tr>`
      )).join('');
      const html = `
        <html><head><meta name="viewport" content="width=device-width, initial-scale=1.0" />
        <style>body{font-family:Arial,sans-serif;padding:28px;color:#151D2E}
        h1{font-size:22px}p{color:#687893}table{width:100%;border-collapse:collapse}
        th,td{text-align:left;padding:10px;border-bottom:1px solid #DCE3EF}
        th{width:36%;color:#52627A}</style></head>
        <body><h1>PathReady Application Kit</h1>
        <p>${escapeHtml(opportunity?.title ?? 'Sample application form')} · ${escapeHtml(opportunity?.provider ?? '')}</p>
        <p>This is a user-reviewed draft. It has not been submitted to the provider.</p>
        <table>${fieldRows}</table></body></html>`;
      const result = await Print.printToFileAsync({ html });
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(result.uri, {
          mimeType: 'application/pdf',
          dialogTitle: 'Share your application PDF',
        });
      }
      setNotice('PDF created. Review and share it with the official provider yourself.');
    } catch (exportError) {
      setError(exportError instanceof Error ? exportError.message : 'Unable to create the PDF.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <MainLayout title="Application Kit" onBack={() => router.back()}>
      <Text style={styles.heading}>Review your application</Text>
      <Text style={styles.mutedText}>
        This sample form reuses your profile. Review every field; unmatched details stay empty and need your input.
      </Text>
      {opportunity ? <Text style={styles.bodyStrong}>{opportunity.title}</Text> : null}
      {sampleFormFields.map((field) => {
        const fromProfile = Boolean(field.profileKey && profile[field.profileKey]?.trim());
        return (
          <View key={field.key}>
            <Field
              label={`${field.label}${field.required ? ' *' : ''}`}
              value={values[field.key] ?? ''}
              onChangeText={(value) => setValues((current) => ({ ...current, [field.key]: value }))}
            />
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: -14, marginBottom: 8 }}>
              <Text style={styles.smallMuted}>{fromProfile ? 'From profile · review before use' : 'Needs your input'}</Text>
              {values[field.key] ? (
                <Pressable
                  accessibilityRole="button"
                  onPress={() => { void copyValue(values[field.key]); }}
                >
                  <Text style={{ color: colors.blue, minHeight: 44, paddingTop: 10, fontWeight: '600' }}>Copy</Text>
                </Pressable>
              ) : null}
            </View>
          </View>
        );
      })}
      {error ? <Text accessibilityRole="alert" style={styles.formError}>{error}</Text> : null}
      {notice ? <Text style={styles.mutedText}>{notice}</Text> : null}
      {missingRequired.length ? (
        <Text style={styles.formError}>
          Missing required fields: {missingRequired.map((field) => field.label).join(', ')}
        </Text>
      ) : null}
      <Button label={busy ? 'Preparing PDF…' : 'Confirm & export PDF'} onPress={() => { void exportPdf(); }} disabled={busy} />
      <Button
        label="Copy all form values"
        variant="outline"
        onPress={() => {
          const text = sampleFormFields.map((field) => `${field.label}: ${values[field.key] || 'Not specified'}`).join('\n');
          void copyValue(text);
        }}
        disabled={busy}
      />
      <Button
        label="Back to opportunity"
        variant="outline"
        onPress={() => router.replace({
          pathname: routes.opportunityDetail,
          params: { id: id ?? '', category: category ?? '' },
        } as Href)}
      />
    </MainLayout>
  );
}
