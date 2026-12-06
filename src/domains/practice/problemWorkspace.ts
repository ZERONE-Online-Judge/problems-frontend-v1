export type ProblemWorkspaceTab =
  | 'statement'
  | 'mine'
  | 'status'
  | 'questions'
  | 'statistics';
export type ProblemWorkspaceView = 'full' | 'statement' | 'code';

export const problemWorkspaceTabs = [
  { key: 'statement', label: '문제', authenticated: false },
  { key: 'mine', label: '내 제출', authenticated: true },
  { key: 'status', label: '채점현황', authenticated: true },
  { key: 'questions', label: '질문', authenticated: false },
  { key: 'statistics', label: '풀이통계', authenticated: false },
] as const;

export function problemWorkspaceState(
  search: URLSearchParams,
  authenticated: boolean,
) {
  const requested = search.get('view');
  const match = problemWorkspaceTabs.find(({ key }) => key === requested);
  const tab: ProblemWorkspaceTab =
    match && (!match.authenticated || authenticated) ? match.key : 'statement';
  const requestedLayout = search.get('layout');
  const layout: ProblemWorkspaceView = !authenticated
    ? 'statement'
    : requested === 'submit'
      ? 'code'
      : requestedLayout === 'statement' ||
          requestedLayout === 'code' ||
          requestedLayout === 'full'
        ? requestedLayout
        : requested === 'statement'
          ? 'statement'
          : 'full';
  return { tab, layout };
}

export function problemWorkspaceSearch(
  search: URLSearchParams,
  tab: ProblemWorkspaceTab,
) {
  const next = new URLSearchParams(search);
  if (tab === 'statement') next.delete('view');
  else next.set('view', tab);
  for (const key of [
    'submission_page',
    'submission_problem',
    'post_id',
    'compose',
  ])
    next.delete(key);
  if (tab !== 'status')
    for (const key of ['handle', 'language_family', 'language', 'status'])
      next.delete(key);
  if (tab !== 'statement') next.delete('submission_id');
  return next;
}

const sharingPreferencePrefix = 'zoj.practiceCodePublic.';
const acceptedOnlyPreferencePrefix = 'zoj.practiceCodePublicOnlyWhenAccepted.';

export function readCodeAcceptedOnlyPreference(identity: string): boolean {
  if (identity === 'previous-session' || typeof window === 'undefined')
    return false;
  try {
    return (
      window.localStorage.getItem(
        acceptedOnlyPreferencePrefix + encodeURIComponent(identity),
      ) === 'true'
    );
  } catch {
    return false;
  }
}

export function saveCodeAcceptedOnlyPreference(
  identity: string,
  value: boolean,
) {
  if (identity === 'previous-session' || typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      acceptedOnlyPreferencePrefix + encodeURIComponent(identity),
      String(value),
    );
  } catch {
    // The account-scoped preference must not block submitting code.
  }
}

export function readCodePublicPreference(identity: string): boolean {
  if (identity === 'previous-session' || typeof window === 'undefined')
    return false;
  try {
    return (
      window.localStorage.getItem(
        sharingPreferencePrefix + encodeURIComponent(identity),
      ) === 'true'
    );
  } catch {
    return false;
  }
}

export function saveCodePublicPreference(identity: string, value: boolean) {
  if (identity === 'previous-session' || typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      sharingPreferencePrefix + encodeURIComponent(identity),
      String(value),
    );
  } catch {
    // A blocked or full storage must not prevent a submission.
  }
}

export function sourceAccessLabel(record: {
  source_access_reason?: string;
  code_public?: boolean;
}) {
  if (record.source_access_reason === 'accepted_required')
    return '이 제출이 정답을 받은 뒤 공개됩니다.';
  if (record.source_access_reason === 'solve_required')
    return '이 문제를 맞힌 뒤 공개 코드를 볼 수 있습니다.';
  if (!record.code_public || record.source_access_reason === 'private')
    return '작성자가 비공개로 제출한 코드입니다.';
  return '이 코드의 열람 권한이 없습니다.';
}
