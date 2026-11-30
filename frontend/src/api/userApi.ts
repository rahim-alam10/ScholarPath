import { apiRequest } from './client';
import { endpoints } from './endpoints';

export type UserProfile = {
  id: string;
  email: string;
  name: string;
  academicProfile?: AcademicProfile;
  role?: 'user' | 'admin';
};

export type AcademicProfile = {
  qualification: string;
  fieldOfStudy: string;
};

export type LoginResponse = {
  token: string;
  user: UserProfile;
};

export function register(
  name: string,
  email: string,
  password: string,
  academicProfile: AcademicProfile,
) {
  return apiRequest<LoginResponse>(endpoints.register, {
    method: 'POST',
    body: JSON.stringify({ name, email, password, academicProfile }),
  });
}

export function login(email: string, password: string) {
  return apiRequest<LoginResponse>(endpoints.login, {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });
}

export function forgotPassword(email: string) {
  return apiRequest<{ message: string }>(endpoints.forgotPassword, {
    method: 'POST',
    body: JSON.stringify({ email }),
  });
}

export function resetPassword(token: string, password: string) {
  return apiRequest<{ message: string }>(endpoints.resetPassword, {
    method: 'POST',
    body: JSON.stringify({ token, password }),
  });
}

export function getProfile(token: string) {
  return apiRequest<UserProfile>(endpoints.profile, {
    headers: { Authorization: `Bearer ${token}` },
  });
}
