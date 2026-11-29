import { requestProblems, type ProblemSummary } from './api';

export const workbooksPath = '/problems/workbooks';

export const workbookPath = (id: string) =>
  workbooksPath + '/' + encodeURIComponent(id);

export const workbookLimits = {
  title: 120,
  description: 2000,
  problems: 200,
} as const;

export type WorkbookVisibility = 'public' | 'private';
export type WorkbookScope = 'public' | 'mine';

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
  created_at: string;
  updated_at: string;
  problem_count: number;
  can_edit: boolean;
};

export type WorkbookDetail = Workbook & { problems: ProblemSummary[] };

export type WorkbookInput = {
  title: string;
  description: string;
  visibility: WorkbookVisibility;
  problem_ids: string[];
};

const resourcePath = (id: string) => '/workbooks/' + encodeURIComponent(id);

export function listWorkbooks(
  signal: AbortSignal,
  options: {
    scope: WorkbookScope;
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
  return requestProblems<{ items: Workbook[]; total: number }>(
    '/workbooks?' + params,
    { signal, token: options.token },
  );
}

export function getWorkbook(id: string, signal: AbortSignal, token?: string) {
  return requestProblems<WorkbookDetail>(resourcePath(id), { signal, token });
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
