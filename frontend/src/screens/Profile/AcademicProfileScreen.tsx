import { useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import {
  AcademicQualificationField,
  Button,
  Field,
} from '../../components/common/Controls';
import { PageHeader } from '../../components/common/ScreenLayout';
import { useAppState } from '../../hooks/useAppState';
import type { ProfileData } from '../../state/AppState';
import { routes } from '../../navigation/routes';
import { colors } from '../../config/theme';
import { styles } from '../../theme/styles';
import { saveUserProfile, updateAccount } from '../../api/pathReadyApi';

export default function AcademicProfileScreen() {
  const { from } = useLocalSearchParams<{ from?: string }>();
  const { profile, updateProfile, authToken, setAuthenticatedSession } = useAppState();
  const [draft, setDraft] = useState<ProfileData>(() => ({ ...profile }));
  const [error, setError] = useState('');
  const editingProfile = from === 'profile';
  const updateField = (field: keyof ProfileData, value: string) => {
    setDraft((current) => ({ ...current, [field]: value }));
  };
  const saveProfile = async () => {
    setError('');
    if (!draft.fullName.trim()) {
      setError('Please enter your name.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(draft.email.trim())) {
      setError('Please enter a valid email address.');
      return;
    }
    const savedProfile = {
      ...draft,
      fullName: draft.fullName.trim(),
      email: draft.email.trim(),
      qualification: draft.qualification.trim(),
      fieldOfStudy: draft.fieldOfStudy.trim(),
    };
    if (authToken) {
      try {
        await saveUserProfile(authToken, {
          phone: draft.phone.trim(),
          address: draft.address.trim(),
          province: draft.province.trim(),
          city: draft.city.trim(),
          educationLevel: draft.educationLevel.trim() || draft.qualification.trim(),
          classOrDegree: draft.classOrDegree.trim() || draft.qualification.trim(),
          institution: draft.institution.trim(),
          department: draft.department.trim() || draft.fieldOfStudy.trim(),
          semester: draft.semester.trim(),
          studentId: draft.studentId.trim(),
          marksOrCGPA: draft.marksOrCGPA.trim(),
          graduationYear: draft.graduationYear.trim() ? Number(draft.graduationYear) : '',
          skills: draft.skills.split(',').map((item) => item.trim()).filter(Boolean),
          experience: draft.experience.trim(),
          interests: draft.interests.split(',').map((item) => item.trim()).filter(Boolean),
          languages: draft.languages.split(',').map((item) => item.trim()).filter(Boolean),
          portfolioUrl: draft.portfolioUrl.trim(),
          linkedInUrl: draft.linkedInUrl.trim(),
        });
        const account = await updateAccount(authToken, {
          name: draft.fullName.trim(),
          email: draft.email.trim().toLowerCase(),
        });
        await setAuthenticatedSession(authToken, account);
      } catch (requestError) {
        setError(requestError instanceof Error ? requestError.message : 'Unable to save your profile.');
        return;
      }
    }
    updateProfile(savedProfile);
    if (editingProfile) {
      router.back();
    } else {
      router.replace(routes.home);
    }
  };
  const cancel = () => {
    if (editingProfile) {
      router.back();
    } else {
      router.replace(routes.home);
    }
  };

  return (
    <View style={styles.page}>
      <ScrollView contentContainerStyle={[styles.pageContent, { paddingBottom: 16 }]}>
        <PageHeader title={editingProfile ? 'Edit profile' : 'Academic profile'} onBack={cancel} />
        <Text style={styles.heading}>
          {editingProfile ? 'Update your information' : 'Set up your profile'}
        </Text>
        <Text style={styles.mutedText}>Add your details to personalize scholarships, admissions, internships, and jobs.</Text>
        <View style={{ height: 8, borderRadius: 5, backgroundColor: colors.border, marginTop: 4, marginBottom: 12 }}>
          <View style={{ height: 8, width: `${Math.round(Object.values(draft).filter((value) => String(value).trim()).length / Object.keys(draft).length * 100)}%`, borderRadius: 5, backgroundColor: colors.blue }} />
        </View>
        <Field
          label="Full name"
          value={draft.fullName}
          onChangeText={(value) => updateField('fullName', value)}
        />
        <Field
          label="Email address"
          value={draft.email}
          keyboardType="email-address"
          onChangeText={(value) => updateField('email', value)}
        />
        <AcademicQualificationField
          value={draft.qualification}
          onChange={(value) => updateField('qualification', value)}
        />
        <Field
          label="Field of study"
          value={draft.fieldOfStudy}
          onChangeText={(value) => updateField('fieldOfStudy', value)}
        />
        <Text style={styles.accountSectionTitle}>Personal details</Text>
        <Field label="Phone" value={draft.phone} onChangeText={(value) => updateField('phone', value)} keyboardType="numeric" />
        <Field label="Address" value={draft.address} onChangeText={(value) => updateField('address', value)} />
        <Field label="Province" value={draft.province} onChangeText={(value) => updateField('province', value)} />
        <Field label="City" value={draft.city} onChangeText={(value) => updateField('city', value)} />
        <Text style={styles.accountSectionTitle}>Academic details</Text>
        <Field label="Education level" value={draft.educationLevel} onChangeText={(value) => updateField('educationLevel', value)} />
        <Field label="Class or degree" value={draft.classOrDegree} onChangeText={(value) => updateField('classOrDegree', value)} />
        <Field label="Institution" value={draft.institution} onChangeText={(value) => updateField('institution', value)} />
        <Field label="Department" value={draft.department} onChangeText={(value) => updateField('department', value)} />
        <Field label="Semester" value={draft.semester} onChangeText={(value) => updateField('semester', value)} />
        <Field label="Student ID" value={draft.studentId} onChangeText={(value) => updateField('studentId', value)} />
        <Field label="Marks / percentage / CGPA" value={draft.marksOrCGPA} onChangeText={(value) => updateField('marksOrCGPA', value)} keyboardType="numeric" />
        <Field label="Graduation year" value={draft.graduationYear} onChangeText={(value) => updateField('graduationYear', value)} keyboardType="numeric" />
        <Text style={styles.accountSectionTitle}>Skills and interests</Text>
        <Field label="Skills (comma-separated)" value={draft.skills} onChangeText={(value) => updateField('skills', value)} />
        <Field label="Experience" value={draft.experience} onChangeText={(value) => updateField('experience', value)} />
        <Field label="Interests (comma-separated)" value={draft.interests} onChangeText={(value) => updateField('interests', value)} />
        <Field label="Languages (comma-separated)" value={draft.languages} onChangeText={(value) => updateField('languages', value)} />
        <Field label="Portfolio URL" value={draft.portfolioUrl} onChangeText={(value) => updateField('portfolioUrl', value)} />
        <Field label="LinkedIn URL" value={draft.linkedInUrl} onChangeText={(value) => updateField('linkedInUrl', value)} />
        {error ? <Text style={styles.formError}>{error}</Text> : null}
      </ScrollView>
      <View style={[styles.row, { paddingHorizontal: 24, paddingVertical: 10, alignItems: 'center' }]}>
        <Button label={editingProfile ? 'Save changes' : 'Save & Continue'} onPress={saveProfile} />
        <Button label="Cancel" variant="outline" onPress={cancel} />
      </View>
    </View>
  );
}
