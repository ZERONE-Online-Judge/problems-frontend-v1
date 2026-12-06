import { ACTIVE_LANGUAGES } from '../../shared/judgeCatalog.ts';

export type SubmissionFilters = {
  handle?: string;
  language_family?: string;
  language?: string;
  status?: string;
};

export const submissionLanguageFamilies = [
  { value: 'c', label: 'C' },
  { value: 'cpp', label: 'C++' },
  { value: 'python', label: 'Python · CPython/PyPy' },
  { value: 'java', label: 'Java' },
  { value: 'kotlin', label: 'Kotlin' },
  { value: 'javascript', label: 'JavaScript' },
  { value: 'typescript', label: 'TypeScript' },
  { value: 'csharp', label: 'C#' },
  { value: 'go', label: 'Go' },
  { value: 'rust', label: 'Rust' },
] as const;

export const submissionLanguageOptions = [
  ...ACTIVE_LANGUAGES.map((profile) => ({
    value: profile.id,
    label: `${profile.label} · ${profile.version}`,
    family: profile.monacoLanguage,
  })),
  { value: 'python3', label: 'python3(이전)', family: 'python' },
];

export const publicSubmissionStatuses = [
  { value: 'waiting', label: '채점 대기 중' },
  { value: 'preparing', label: '채점 준비 중' },
  { value: 'judging', label: '채점 중' },
  { value: 'accepted', label: '맞았습니다' },
  { value: 'wrong_answer', label: '틀렸습니다' },
  { value: 'compile_error', label: '컴파일 에러' },
  { value: 'runtime_error', label: '런타임 에러' },
  { value: 'time_limit_exceeded', label: '시간 초과' },
  { value: 'memory_limit_exceeded', label: '메모리 초과' },
  { value: 'output_limit_exceeded', label: '출력 초과' },
] as const;

export const submissionFilterKeys = [
  'handle',
  'language_family',
  'language',
  'status',
] as const;

export function readSubmissionFilters(search: URLSearchParams) {
  const family = search.get('language_family') ?? '';
  const language = search.get('language') ?? '';
  const status = search.get('status') ?? '';
  return {
    handle: (search.get('handle') ?? '').trim().slice(0, 16),
    language_family: submissionLanguageFamilies.some(
      (item) => item.value === family,
    )
      ? family
      : '',
    language: submissionLanguageOptions.some((item) => item.value === language)
      ? language
      : '',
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
  next.delete(pageParameter);
  next.delete('submission_problem');
  return next;
}
