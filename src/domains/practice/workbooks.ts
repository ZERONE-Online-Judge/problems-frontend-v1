import {
  requestProblems,
  requestPublicProblems,
  type ProblemSummary,
} from './api';

export const workbooksPath = '/problems/workbooks';
export const workbookQueryKey = ['practice', 'workbooks'] as const;

export const workbookPath = (id: string) =>
  workbooksPath + '/' + encodeURIComponent(id);

export const workbookLimits = {
  title: 120,
  description: 2000,
  problems: 200,
} as const;

export type WorkbookVisibility = 'public' | 'private';
export type WorkbookScope = 'public' | 'mine' | 'favorites';
export type WorkbookSort = 'recent' | 'popular';

export const workbookVisibilityLabels: Record<WorkbookVisibility, string> = {
  public: '공개',
  private: '비공개',
};

export type Workbook = {
  id: string;
  title: string;
  description: string;
  visibility: WorkbookVisibility;
  author_handle: string;
  service_admin?: boolean;
  user_tier?: string | null;
  user_tier_source?: 'solved.ac';
  created_at: string;
  updated_at: string;
  problem_count: number;
  can_edit: boolean;
  group_id?: string | null;
  is_public?: boolean;
  favorite_count?: number;
  is_favorite?: boolean;
  my_progress?: { solved_count: number } | null;
};

export type WorkbookStep = Pick<
  Workbook,
  'id' | 'title' | 'description' | 'problem_count' | 'my_progress'
> & {
  step: number;
  chapter: string;
};

export function listWorkbookSteps(signal: AbortSignal, token?: string) {
  return requestPublicProblems<{ items: WorkbookStep[] }>('/workbook-steps', {
    signal,
    token,
  });
}

export type WorkbookDetail = Workbook & {
  step?: number;
  previous_step?: string | null;
  next_step?: string | null;
  problems: ProblemSummary[];
  has_reported?: boolean;
  my_progress?: {
    solved_count: number;
    attempted_count: number;
    problem_ids_solved: string[];
    problem_ids_attempted: string[];
  } | null;
};

export type WorkbookInput = {
  title: string;
  description: string;
  visibility: WorkbookVisibility;
  problem_ids: string[];
  group_id?: string;
};

const resourcePath = (id: string) => '/workbooks/' + encodeURIComponent(id);

export function getWorkbookCount(signal: AbortSignal, token?: string) {
  return requestPublicProblems<{ total: number }>('/workbook-count', {
    signal,
    token,
  });
}

export function listWorkbooks(
  signal: AbortSignal,
  options: {
    scope: WorkbookScope;
    sort?: WorkbookSort;
    keyword: string;
    offset: number;
    limit: number;
    token?: string;
  },
) {
  const params = new URLSearchParams({
    scope: options.scope,
    offset: String(options.offset),
    limit: String(options.limit),
  });
  if (options.keyword) params.set('q', options.keyword);
  if (options.sort) params.set('sort', options.sort);
  return requestProblems<{ items: Workbook[]; total: number }>(
    '/workbooks?' + params,
    { signal, token: options.token },
  );
}

export function getWorkbook(id: string, signal: AbortSignal, token?: string) {
  return requestPublicProblems<WorkbookDetail>(resourcePath(id), {
    signal,
    token,
  });
}

export function saveWorkbook(token: string, input: WorkbookInput, id?: string) {
  return requestProblems<WorkbookDetail>(id ? resourcePath(id) : '/workbooks', {
    method: id ? 'PUT' : 'POST',
    token,
    body: input,
  });
}

export function deleteWorkbook(token: string, id: string) {
  return requestProblems<void>(resourcePath(id), { token, method: 'DELETE' });
}

export function isPublicWorkbook(workbook: Workbook) {
  return (
    workbook.is_public ??
    (workbook.visibility === 'public' && !workbook.group_id)
  );
}

export function setWorkbookFavorite(
  token: string,
  id: string,
  favorite: boolean,
) {
  return requestProblems<{ is_favorite: boolean; favorite_count: number }>(
    resourcePath(id) + '/favorite',
    { method: favorite ? 'PUT' : 'DELETE', token },
  );
}

export function reportWorkbook(token: string, id: string, reason: string) {
  return requestProblems<{ reported: true }>(resourcePath(id) + '/reports', {
    method: 'POST',
    token,
    body: { reason },
  });
}
