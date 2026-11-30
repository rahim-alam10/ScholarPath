import { createContext, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import type { UserProfile } from '../api/userApi';
import { ApiError } from '../api/client';
import { getProfile } from '../api/userApi';
import { getUserProfile } from '../api/pathReadyApi';
import {
  getStoredAuthToken,
  removeStoredAuthToken,
  storeAuthToken,
} from '../utils/authTokenStorage';
import { loadAppPreferences, saveAppPreferences } from '../utils/appPreferencesStorage';

export type ProfileData = {
  fullName: string;
  email: string;
  qualification: string;
  fieldOfStudy: string;
  phone: string;
  address: string;
  province: string;
  city: string;
  educationLevel: string;
  classOrDegree: string;
  institution: string;
  department: string;
  semester: string;
  studentId: string;
  marksOrCGPA: string;
  graduationYear: string;
  skills: string;
  experience: string;
  interests: string;
  languages: string;
  portfolioUrl: string;
  linkedInUrl: string;
};

type AppStateValue = {
  query: string;
  setQuery: (value: string) => void;
  accountMode: 'create' | 'login';
  setAccountMode: (value: 'create' | 'login') => void;
  selectedResearch: string | null;
  setSelectedResearch: (value: string | null) => void;
  savedResearch: boolean;
  setSavedResearch: (value: boolean) => void;
  savedScholarship: boolean;
  setSavedScholarship: (value: boolean) => void;
  reminders: boolean[];
  setReminders: (value: boolean[]) => void;
  language: 'English' | 'اردو';
  setLanguage: (value: 'English' | 'اردو') => void;
  profile: ProfileData;
  updateProfile: (value: ProfileData) => void;
  authToken: string | null;
  authenticatedUser: UserProfile | null;
  authReady: boolean;
  setAuthenticatedSession: (token: string, user: UserProfile) => Promise<void>;
  signOut: () => Promise<void>;
};

export const AppStateContext = createContext<AppStateValue | null>(null);

export function AppStateProvider({ children }: { children: ReactNode }) {
  const [query, setQuery] = useState('');
  const [accountMode, setAccountMode] = useState<'create' | 'login'>('create');
  const [selectedResearch, setSelectedResearch] = useState<string | null>(null);
  const [savedResearch, setSavedResearch] = useState(false);
  const [savedScholarship, setSavedScholarship] = useState(false);
  const [reminders, setReminders] = useState([false, false, false]);
  const [language, setLanguage] = useState<'English' | 'اردو'>('English');
  const [profile, updateProfile] = useState<ProfileData>({
    fullName: '',
    email: '',
    qualification: '',
    fieldOfStudy: '',
    phone: '',
    address: '',
    province: '',
    city: '',
    educationLevel: '',
    classOrDegree: '',
    institution: '',
    department: '',
    semester: '',
    studentId: '',
    marksOrCGPA: '',
    graduationYear: '',
    skills: '',
    experience: '',
    interests: '',
    languages: '',
    portfolioUrl: '',
    linkedInUrl: '',
  });
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [authenticatedUser, setAuthenticatedUser] = useState<UserProfile | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [preferencesReady, setPreferencesReady] = useState(false);

  useEffect(() => {
    let active = true;
    loadAppPreferences()
      .then((preferences) => {
        if (!active) return;
        if (preferences.reminders) setReminders(preferences.reminders);
        if (preferences.language) setLanguage(preferences.language);
      })
      .catch((error: unknown) => {
        console.warn('Could not restore saved PathReady preferences.', error);
      })
      .finally(() => {
        if (active) setPreferencesReady(true);
      });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!preferencesReady) return;
    saveAppPreferences({ reminders, language }).catch((error: unknown) => {
      console.warn('Could not save PathReady preferences.', error);
    });
  }, [language, preferencesReady, reminders]);

  useEffect(() => {
    let active = true;
    async function restoreSession() {
      try {
        const token = await getStoredAuthToken();
        if (!token) return;
        const user = await getProfile(token);
        const detailedProfile = await getUserProfile(token);
        if (!active) return;
        setAuthToken(token);
        setAuthenticatedUser(user);
        updateProfile({
          fullName: user.name,
          email: user.email,
          qualification: user.academicProfile?.qualification ?? '',
          fieldOfStudy: user.academicProfile?.fieldOfStudy ?? '',
          phone: detailedProfile.phone ?? '',
          address: detailedProfile.address ?? '',
          province: detailedProfile.province ?? '',
          city: detailedProfile.city ?? '',
          educationLevel: detailedProfile.educationLevel ?? '',
          classOrDegree: detailedProfile.classOrDegree ?? '',
          institution: detailedProfile.institution ?? '',
          department: detailedProfile.department ?? '',
          semester: detailedProfile.semester ?? '',
          studentId: detailedProfile.studentId ?? '',
          marksOrCGPA: detailedProfile.marksOrCGPA ?? '',
          graduationYear: String(detailedProfile.graduationYear ?? ''),
          skills: detailedProfile.skills?.join(', ') ?? '',
          experience: detailedProfile.experience ?? '',
          interests: detailedProfile.interests?.join(', ') ?? '',
          languages: detailedProfile.languages?.join(', ') ?? '',
          portfolioUrl: detailedProfile.portfolioUrl ?? '',
          linkedInUrl: detailedProfile.linkedInUrl ?? '',
        });
        if (detailedProfile.preferences?.reminders) {
          setReminders(detailedProfile.preferences.reminders);
        }
        if (detailedProfile.preferences?.language) {
          setLanguage(detailedProfile.preferences.language);
        }
      } catch (error) {
        if (!active) return;
        if (error instanceof ApiError && error.statusCode === 401) {
          await removeStoredAuthToken();
        } else {
          console.warn('Could not restore the saved ScholarPath session.', error);
        }
      } finally {
        if (active) setAuthReady(true);
      }
    }

    void restoreSession();
    return () => {
      active = false;
    };
  }, []);

  const setAuthenticatedSession = async (token: string, user: UserProfile) => {
    await storeAuthToken(token);
    const detailedProfile = await getUserProfile(token);
    setAuthToken(token);
    setAuthenticatedUser(user);
    updateProfile({
      fullName: user.name,
      email: user.email,
      qualification: user.academicProfile?.qualification ?? '',
      fieldOfStudy: user.academicProfile?.fieldOfStudy ?? '',
      phone: detailedProfile.phone ?? '',
      address: detailedProfile.address ?? '',
      province: detailedProfile.province ?? '',
      city: detailedProfile.city ?? '',
      educationLevel: detailedProfile.educationLevel ?? user.academicProfile?.qualification ?? '',
      classOrDegree: detailedProfile.classOrDegree ?? user.academicProfile?.qualification ?? '',
      institution: detailedProfile.institution ?? '',
      department: detailedProfile.department ?? user.academicProfile?.fieldOfStudy ?? '',
      semester: detailedProfile.semester ?? '',
      studentId: detailedProfile.studentId ?? '',
      marksOrCGPA: detailedProfile.marksOrCGPA ?? '',
      graduationYear: String(detailedProfile.graduationYear ?? ''),
      skills: detailedProfile.skills?.join(', ') ?? '',
      experience: detailedProfile.experience ?? '',
      interests: detailedProfile.interests?.join(', ') ?? '',
      languages: detailedProfile.languages?.join(', ') ?? '',
      portfolioUrl: detailedProfile.portfolioUrl ?? '',
      linkedInUrl: detailedProfile.linkedInUrl ?? '',
    });
    if (detailedProfile.preferences?.reminders) {
      setReminders(detailedProfile.preferences.reminders);
    }
    if (detailedProfile.preferences?.language) {
      setLanguage(detailedProfile.preferences.language);
    }
    setAuthReady(true);
  };

  const signOut = async () => {
    await removeStoredAuthToken();
    setAuthToken(null);
    setAuthenticatedUser(null);
  };

  const value = useMemo(
    () => ({
      query,
      setQuery,
      accountMode,
      setAccountMode,
      selectedResearch,
      setSelectedResearch,
      savedResearch,
      setSavedResearch,
      savedScholarship,
      setSavedScholarship,
      reminders,
      setReminders,
      language,
      setLanguage,
      profile,
      updateProfile,
      authToken,
      authenticatedUser,
      authReady,
      setAuthenticatedSession,
      signOut,
    }),
    [
      query,
      accountMode,
      selectedResearch,
      savedResearch,
      savedScholarship,
      reminders,
      language,
      profile,
      authToken,
      authenticatedUser,
      authReady,
    ],
  );

  return <AppStateContext.Provider value={value}>{children}</AppStateContext.Provider>;
}
