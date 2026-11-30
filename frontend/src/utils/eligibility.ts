import type { EligibilityCriterion } from '../api/pathReadyApi';

export type EligibilityProfile = Record<string, string | number | undefined>;
export type CriterionResult = EligibilityCriterion & { result: 'Match' | 'No match' | 'Unknown' };

function profileValue(field: string, profile: EligibilityProfile) {
  const aliases: Record<string, string[]> = {
    educationLevel: ['educationLevel', 'qualification', 'classOrDegree'],
    field: ['field', 'fieldOfStudy', 'department'],
    fieldOfStudy: ['fieldOfStudy', 'department', 'field'],
    marksOrCGPA: ['marksOrCGPA', 'cgpa', 'marks'],
  };
  const keys = aliases[field] ?? [field];
  return keys.map((key) => profile[key]).find((value) => value !== undefined && String(value).trim() !== '');
}

function matches(criterion: EligibilityCriterion, actual: string | number): boolean {
  const expected = criterion.value;
  const normalize = (value: string | number) => String(value).trim().toLowerCase();
  switch (criterion.operator) {
    case 'in':
      return Array.isArray(expected)
        && expected.some((value) => normalize(value) === normalize(actual));
    case 'gte':
      return Number(actual) >= Number(expected);
    case 'lte':
      return Number(actual) <= Number(expected);
    case 'contains':
      return normalize(actual).includes(normalize(String(expected)));
    case 'equals':
      return normalize(actual) === normalize(String(expected));
  }
}

export function evaluateEligibility(
  criteria: EligibilityCriterion[],
  profile: EligibilityProfile,
) {
  const results: CriterionResult[] = criteria.map((criterion) => {
    const value = profileValue(criterion.field, profile);
    return {
      ...criterion,
      result: value === undefined ? 'Unknown' : matches(criterion, value) ? 'Match' : 'No match',
    };
  });
  const mandatory = results.filter((item) => item.type === 'mandatory');
  const status = mandatory.some((item) => item.result === 'No match')
    ? 'Not eligible'
    : results.some((item) => item.result === 'Unknown')
      ? 'Check details'
      : 'Eligible';
  return { status, results };
}
