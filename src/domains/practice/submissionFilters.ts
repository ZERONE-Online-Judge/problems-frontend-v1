import { submissionStatusLabel } from '../submissionScoreboard/status.ts';
import { ACTIVE_LANGUAGES } from '../../shared/judgeCatalog.ts';

export type SubmissionFilters = {
  handle?: string;
  language_family?: string;
  status?: string;
};

export const submissionLanguageFamilies = [
  { value: 'c', label: 'C' },
  { value: 'cpp', label: 'C++' },
  { value: 'python', label: 'Python · PyPy' },
  { value: 'java', label: 'Java' },
  { value: 'kotlin', label: 'Kotlin' },
  { value: 'javascript', label: 'JavaScript' },
  { value: 'typescript', label: 'TypeScript' },
  { value: 'csharp', label: 'C#' },
  { value: 'go', label: 'Go' },
  { value: 'rust', label: 'Rust' },
] as const;

export const publicSubmissionStatuses = [
  'waiting',
  'preparing',
  'judging',
  'accepted',
  'wrong_answer',
  'compile_error',
  'runtime_error',
  'time_limit_exceeded',
  'memory_limit_exceeded',
  'output_limit_exceeded',
].map((value) => ({ value, label: submissionStatusLabel(value) }));

export const submissionFilterKeys = [
  'handle',
  'language_family',
  'status',
] as const;

export function readSubmissionFilters(search: URLSearchParams) {
  const family = search.get('language_family') ?? '';
  // Old bookmarks may contain an exact runtime without its family.
  const version = search.get('language');
  const legacyFamily =
    version === 'python3'
      ? 'python'
      : ACTIVE_LANGUAGES.find((profile) => profile.id === version)
          ?.monacoLanguage;
  const status = search.get('status') ?? '';
  return {
    handle: (search.get('handle') ?? '').trim().slice(0, 16),
    language_family: submissionLanguageFamilies.some(
      (item) => item.value === family,
    )
      ? family
      : (legacyFamily ?? ''),
    status: publicSubmissionStatuses.some((item) => item.value === status)
      ? status
      : '',
  };
}

export function submissionFiltersSearch(
  search: URLSearchParams,
  values: SubmissionFilters,
  pageParameter = 'page',
) {
  const next = new URLSearchParams(search);
  for (const key of submissionFilterKeys) {
    const value = values[key]?.trim();
    if (value) next.set(key, value);
    else next.delete(key);
  }
  next.delete('language');
  next.delete(pageParameter);
  next.delete('submission_problem');
  return next;
}
