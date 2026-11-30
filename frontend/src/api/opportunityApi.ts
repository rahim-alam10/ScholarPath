import { endpoints } from './endpoints';
import { apiRequest } from './client';

export type Scholarship = {
  id: string;
  slug?: string;
  title: string;
  provider: string;
  description?: string;
  country?: string;
  degreeLevels: string[];
  fieldsOfStudy: string[];
  funding?: string;
  deadline?: string;
  applicationUrl?: string;
  eligibilityCriteria: string[];
};

export function getScholarships() {
  return apiRequest<Scholarship[]>(endpoints.scholarships);
}

export function getScholarship(slug: string) {
  return apiRequest<Scholarship>(`${endpoints.scholarships}/${encodeURIComponent(slug)}`);
}
