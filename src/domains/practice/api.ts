import type { SourceFilters, SourcePath } from './problemSource';
import type { ProblemSort } from './catalogFilters';
import type { TierRange } from './difficulty';
import { protectFrontendWrite } from '@zoj/frontend-update-ui';
import {
  currentProblemsSession,
  handleProblemsAccountSuspension,
  prepareProblemsSessionRetry,
  ProblemsCentralError,
  requestProblemsCentral,
} from '@/auth/session';
import { ApiClientError, toApiError } from '@/shared/api/errors';
import type { ProblemExample } from '@/domains/problemManagement/types';
import type { JudgeLanguage } from '@/domains/submissionScoreboard/types';
import { checkSubmissionSource } from './sourceLimits';
import type { SubmissionFilters } from './submissionFilters';

const baseUrl = (
  import.meta.env.VITE_PROBLEMS_API_BASE_URL || '/problems-api'
).replace(/\/+$/, '');

export type AvatarFields = {
  avatar_url?: string | null;
  avatar_emoji?: string | null;
};

export type ProblemsAccount = AvatarFields & {
  can_manage_community?: boolean;
  solved_available?: boolean;
  tier_promotion_pending?: boolean;
  handle: string | null;
  service_admin?: boolean;
  user_tier?: string | null;
  user_tier_source?: 'solved.ac';
  is_service_master: boolean;
};

export type ProblemSolveStatus =
  | 'unsubmitted'
  | 'wrong_answer'
  | 'accepted'
  | 'pending';

export type ProblemDifficulty = {
  difficulty?: string | null;
  difficulty_provisional?: boolean;
};

export type ProblemSummary = ProblemDifficulty & {
  my_status?: ProblemSolveStatus | null;
  my_score?: number | null;
  max_score?: number | null;
  my_score_max?: number | null;
  has_solved?: boolean;
  id: string;
  title: string;
  description?: string;
  created_at: string;
  published_at?: string | null;
  time_limit_ms: number;
  memory_limit_mb: number;
  author_name?: string;
  user_tier?: string | null;
  user_tier_source?: 'solved.ac';
  source_kind?: 'editor' | 'contest' | null;
  source_label?: string | null;
  source_path?: SourcePath;
  interactive?: boolean;
  score_mode?: 'acm' | 'ioi' | null;
  judging_enabled?: boolean;
  languages?: JudgeLanguage[];
  statement_languages?: string[];
  attempted_count?: number;
  solved_count?: number;
  submission_count?: number;
  accepted_count?: number;
  acceptance_rate?: number | null;
};

export type PracticeLanguageLimits = {
  time_limit_ms?: number | null;
  memory_limit_mb?: number | null;
  disable_auto_adjustment?: boolean | null;
  automatic_adjustment?: boolean;
};

export type Algorithm = {
  id: string;
  label: string;
  group?: string;
  aliases?: string[];
};

export const questionCredits = {
  data: '잘못된 데이터를 찾은 사람',
  statement: '지문 오류를 찾은 사람',
  translation: '번역 오류를 찾은 사람',
  judge: '채점 오류를 찾은 사람',
  improvement: '문제 개선에 기여한 사람',
} as const;
export const contributionRoles = {
  author: '문제 제작',
  reviewer: '검수자',
  translator: '번역자',
  ko_translation_edit: '한국어 번역 및 편집',
  editing: '편집',
  correction: '문제를 수정한 사람',
  ...questionCredits,
} as const;
export type QuestionCredit = keyof typeof questionCredits;
export type QuestionStatus = 'in_progress' | 'resolved';

export type PracticeProblem = ProblemSummary & {
  contributors?: {
    kind: keyof typeof contributionRoles;
    handle?: string;
    name?: string;
  }[];
  can_edit_source?: boolean;
  revision?: number;
  first_solved_submission_id?: string | null;
  solved_ac_problem_id?: number;
  solved_contribution?: {
    contributed?: boolean;
    checking?: boolean;
    linked: boolean;
    problem_id: number | null;
  };
  solved_tags?: string[];
  algorithms?: Algorithm[];
  input: string;
  output: string;
  examples: ProblemExample[];
  constraints?: string;
  note?: string;
  source?: string;
  default_language?: string;
  statement_translations?: Record<
    string,
    {
      title?: string;
      description?: string;
      input?: string;
      output?: string;
      examples?: ProblemExample[];
      constraints?: string;
      note?: string;
      source?: string;
    }
  >;
  language_resource_limits?: Partial<
    Record<JudgeLanguage, PracticeLanguageLimits>
  >;
  effective_language_limits?: Partial<
    Record<JudgeLanguage, PracticeLanguageLimits>
  >;
  verdict_counts?: Record<string, number>;
  score_counts?: { score: number | null; count: number }[];
};

export type PracticeSubmission = {
  runtime_reason?: string | null;
  language_catalog?: string | null;
  language_catalog_digest?: string | null;
  runtime_profile_id?: string | null;
  legacy_language?: boolean;
  rejudge_allowed?: boolean;
  rejudge?: { revision: number; available: boolean; pending: boolean };
  rejudge_unavailable_reason?: string | null;

  id: string;
  submission_number?: number;
  code_public?: boolean;
  code_public_only_when_accepted?: boolean;
  can_view_source?: boolean;
  is_own?: boolean;
  source_access_reason?: string;
  author_handle?: string | null;
  service_admin?: boolean;
  user_tier?: string | null;
  user_tier_source?: 'solved.ac';
  problem_id: string;
  problem_title?: string;
  language: JudgeLanguage;
  status: string;
  created_at: string;
  updated_at?: string;
  execution_started_at?: string | null;
  runtime_ms?: number | null;
  memory_kb?: number | null;
  score?: number | null;
  max_score?: number | null;
  source_length_bytes?: number;
  estimated_start_seconds?: number | null;
  estimate_reason?: string | null;
};

export type PracticeSubmissionDetail = PracticeSubmission & {
  source_code: string;
  message?: string | null;
};

export type CommunityCategory = 'general' | 'question';
export type QuestionType =
  | 'question'
  | 'statement_error'
  | 'judge_error'
  | 'translation_error'
  | 'other';
export type CommunityAttachment = {
  file_id: string;
  name: string;
  size: number;
  mime: string;
};
export type CommentSort = 'latest' | 'popular' | 'oldest';
type EntryInfo = AvatarFields & {
  hidden?: boolean;
  can_moderate?: boolean;
  has_reported?: boolean;
  can_edit: boolean;
  edited_at: string | null;
  attachments: CommunityAttachment[];
  liked: boolean;
  like_count: number;
};
export type CommunityPost = EntryInfo & {
  pinned?: boolean;
  can_move_up?: boolean;
  can_move_down?: boolean;
  bookmarked: boolean;
  attachment_count: number;
  post_id: string;
  author_handle: string;
  service_admin?: boolean;
  user_tier?: string | null;
  user_tier_source?: 'solved.ac';
  title: string;
  body: string;
  category: CommunityCategory;
  question_type?: QuestionType | null;
  question_status?: QuestionStatus | null;
  question_credit?: QuestionCredit | null;
  problem_id?: string | null;
  problem_title?: string | null;
  created_at: string;
  comment_count: number;
  can_delete: boolean;
};
export type CommunityComment = EntryInfo & {
  deleted: boolean;
  is_author: boolean;
  root_id: string | null;
  reply_count: number;
  reply_to_handle: string | null;
  comment_id: string;
  author_handle: string;
  service_admin?: boolean;
  user_tier?: string | null;
  user_tier_source?: 'solved.ac';
  body: string;
  created_at: string;
  can_delete: boolean;
};

type Collection<T> = { items: T[]; total?: number };

async function centralAccountRequest(token: string, init?: RequestInit) {
  try {
    return await requestProblemsCentral<ProblemsAccount>(
      '/auth/general/problems-id',
      token,
      init,
    );
  } catch (error) {
    if (error instanceof ProblemsCentralError) {
      throw new ApiClientError(
        error.status,
        error.code,
        error.message,
        undefined,
        error.details,
      );
    }
    throw error;
  }
}

export function getProblemsAccount(token: string) {
  return centralAccountRequest(token);
}

export function registerProblemsHandle(token: string, handle: string) {
  return centralAccountRequest(token, {
    method: 'PUT',
    body: JSON.stringify({ handle }),
  });
}

async function request<T>(
  path: string,
  options: {
    token?: string;
    signal?: AbortSignal;
    keepalive?: boolean;
    method?: 'POST' | 'PUT' | 'DELETE';
    body?: object;
  } = {},
): Promise<T> {
  const headers = new Headers({ Accept: 'application/json' });
  const form = options.body instanceof FormData ? options.body : null;
  if (options.body && !form) headers.set('Content-Type', 'application/json');
  const init: RequestInit = {
    method: options.method ?? 'GET',
    credentials: 'omit',
    keepalive: options.keepalive,
    cache: options.token ? 'no-store' : 'default',
    redirect: 'error',
    headers,
    signal: options.signal,
    body: form ?? (options.body ? JSON.stringify(options.body) : undefined),
  };
  const send = async (token?: string): Promise<T> => {
    if (token) headers.set('Authorization', 'Bearer ' + token);
    const response = await fetch(baseUrl + path, init);
    if (response.status === 204) return undefined as T;
    const payload: unknown = await response.json().catch(() => null);
    if (!response.ok) {
      const error = practiceApiError(response, payload);
      if (
        response.status === 403 &&
        error.code === 'verification_required' &&
        !headers.has('X-ZOJ-Verification')
      ) {
        const moduleUrl = '/assets/zoj-shared/v19/zoj-verification.js';
        const { verifyHuman } = await import(/* @vite-ignore */ moduleUrl);
        const proof = await verifyHuman(error.details, options.signal);
        headers.set('X-ZOJ-Verification', proof);
        return send(token);
      }
      if (token && !options.signal?.aborted)
        handleProblemsAccountSuspension(error, token);
      throw error;
    }
    if (payload === null) {
      throw new ApiClientError(
        502,
        'problems_response_invalid',
        '문제집 서비스의 응답을 읽을 수 없습니다.',
      );
    }
    return payload as T;
  };

  const retryToken = options.token && prepareProblemsSessionRetry(options.token);
  const release = protectFrontendWrite(init);
  try {
    try {
      return await send(options.token);
    } catch (error) {
      if (
        !(error instanceof ApiClientError) ||
        error.status !== 401 ||
        error.code === 'account_suspended' ||
        !retryToken ||
        options.signal?.aborted
      )
        throw error;
      const token = await retryToken();
      if (!token || options.signal?.aborted) throw error;
      return await send(token);
    }
  } finally {
    release();
  }
}

/** Fall back to public data only after sign-out, never in a signed-in query. */
export async function requestPublicProblems<T>(
  path: string,
  options: { token?: string; signal?: AbortSignal } = {},
): Promise<T> {
  try {
    return await request<T>(path, options);
  } catch (error) {
    if (
      !options.token ||
      options.signal?.aborted ||
      !(error instanceof ApiClientError) ||
      error.status !== 401 ||
      error.code === 'account_suspended' ||
      currentProblemsSession().session
    )
      throw error;
    return request<T>(path, { signal: options.signal });
  }
}

function practiceApiError(response: Response, payload: unknown) {
  const detail = (payload as { detail?: unknown } | null)?.detail;
  if (typeof detail === 'string') {
    return new ApiClientError(
      response.status,
      'problems_request_failed',
      detail,
    );
  }
  if (
    detail &&
    typeof detail === 'object' &&
    'message' in detail &&
    typeof detail.message === 'string'
  ) {
    const code =
      'code' in detail && typeof detail.code === 'string'
        ? detail.code
        : 'problems_request_failed';
    const details =
      'details' in detail &&
      detail.details &&
      typeof detail.details === 'object'
        ? (detail.details as Record<string, unknown>)
        : undefined;
    return new ApiClientError(
      response.status,
      code,
      detail.message,
      undefined,
      details,
    );
  }
  return toApiError(response, payload);
}

export { request as requestProblems };

export const problemPath = (id: string) =>
  '/problems/' + encodeURIComponent(id);

export const practiceSubmissionResubmitPath = (
  submission: Pick<PracticeSubmission, 'id' | 'problem_id'>,
) =>
  problemPath(submission.problem_id) +
  '?view=submit&submission_id=' +
  encodeURIComponent(submission.id);

export type { ProblemSort } from './catalogFilters';

function catalogQuery(
  ids: string[],
  any: boolean,
  keyword: string,
  state?: string,
  range?: TierRange,
  topic?: string,
  source?: SourceFilters,
) {
  const params = new URLSearchParams(source);
  if (topic) params.set('topic', topic);
  // The server compares the search term with the unpadded publication ID.
  const term = keyword.trim();
  if (term)
    params.set('q', /^0\d{4}$/.test(term) ? String(Number(term)) : term);
  if (range?.min !== undefined) params.set('min_level', String(range.min));
  if (range?.max !== undefined) params.set('max_level', String(range.max));
  if (state) params.set('state', state);
  if (ids.length) params.set('algorithm', ids.join(','));
  if (ids.length > 1 && any) params.set('algorithm_match', 'any');
  return params;
}

export function randomProblem(
  algorithms: string[],
  anyAlgorithm: boolean,
  options: {
    keyword?: string;
    state?: string;
    token?: string;
    range?: TierRange;
    topic?: string;
    source?: SourceFilters;
  } = {},
) {
  const { keyword = '', state, token, range } = options;
  const params = catalogQuery(
    algorithms,
    anyAlgorithm,
    keyword,
    state,
    range,
    options.topic,
    options.source,
  ).toString();
  return request<{ id: string }>(
    '/problems/random' + (params ? '?' + params : ''),
    { token: state ? token : undefined },
  );
}

export function listProblems(
  signal: AbortSignal,
  offset: number,
  limit: number,
  keyword: string,
  sort?: ProblemSort,
  token?: string,
  state?: string,
  algorithms: string[] = [],
  anyAlgorithm = false,
  range?: TierRange,
  topic?: string,
  source?: SourceFilters,
) {
  const query = new URLSearchParams({
    ...Object.fromEntries(
      catalogQuery(
        algorithms,
        anyAlgorithm,
        keyword,
        state,
        range,
        topic,
        source,
      ),
    ),
    offset: String(offset),
    limit: String(limit),
  });
  if (sort) query.set('sort', sort);
  const read = state ? request : requestPublicProblems;
  return read<Collection<ProblemSummary> & { topic_title?: string }>(
    '/problems?' + query,
    {
      signal,
      token,
    },
  );
}

export function getPracticeProblem(
  id: string,
  signal: AbortSignal,
  token?: string,
) {
  return requestPublicProblems<PracticeProblem>(problemPath(id), {
    signal,
    token,
  });
}

export type RejudgeReceipt = {
  status: 'queued' | 'running' | 'completed';
  total: number;
  completed: number;
  failed: number;
  skipped: number;
};

type RejudgePlan = {
  revision: number;
  language: string | null;
  language_family: string | null;
  available_languages: string[];
  eligible: number;
  busy: number;
  legacy: number;
  selection: string;
};

type SubmissionPage = Collection<PracticeSubmission> & {
  bulk_rejudge?: { latest: RejudgeReceipt | null };
};

export async function previewProblemRejudge(
  token: string,
  problemId: string,
  signal: AbortSignal,
  scope = '',
) {
  const family = scope.startsWith('family:') ? scope.slice(7) : '';
  const language = family ? '' : scope;
  const query = new URLSearchParams();
  if (family) query.set('language_family', family);
  if (language) query.set('language', language);
  const plan = await request<RejudgePlan>(
    problemPath(problemId) + '/rejudge-preview' + (scope ? '?' + query : ''),
    { token, signal },
  );
  if (
    (plan.language ?? '') !== language ||
    (plan.language_family ?? '') !== family
  )
    throw new Error('재채점 대상을 확인해 주세요.');
  return plan;
}

export function rejudgeProblem(
  token: string,
  problemId: string,
  plan: RejudgePlan,
  reason: string,
) {
  return request<RejudgeReceipt>(problemPath(problemId) + '/rejudge', {
    token,
    method: 'POST',
    body: {
      expected_revision: plan.revision,
      expected_selection: plan.selection,
      ...(plan.language && { language: plan.language }),
      ...(plan.language_family && { language_family: plan.language_family }),
      reason: reason.trim(),
    },
  });
}

export function listPracticeSubmissions(
  token: string,
  signal: AbortSignal,
  offset: number,
  limit: number,
  problemId?: string,
  filters: SubmissionFilters = {},
) {
  const query = new URLSearchParams({
    offset: String(offset),
    limit: String(limit),
  });
  if (problemId) query.set('problem_id', problemId);
  for (const [key, value] of Object.entries(filters))
    if (value) query.set(key, value);
  return request<SubmissionPage>('/submissions?' + query, {
    token,
    signal,
  });
}

export function listProblemSubmissions(
  token: string | undefined,
  problemId: string,
  scope: 'mine' | 'all',
  signal: AbortSignal,
  offset: number,
  limit: number,
  filters: SubmissionFilters = {},
  sort: 'latest' | 'shortest' = 'latest',
) {
  const query = new URLSearchParams({
    scope,
    offset: String(offset),
    limit: String(limit),
  });
  for (const [key, value] of Object.entries(filters))
    if (value) query.set(key, value);
  if (sort === 'shortest') query.set('sort', sort);
  return request<SubmissionPage>(
    problemPath(problemId) + '/submissions?' + query,
    { token, signal },
  );
}

export type CodeSharing = 'private' | 'accepted' | 'public';

function sharingFlags(value: CodeSharing) {
  return {
    code_public: value === 'public',
    code_public_only_when_accepted: value === 'accepted',
  };
}

export function rejudgeSubmission(
  token: string,
  submission: PracticeSubmission,
  reason: string,
) {
  return request<{ id: string; status: string; submission_id: string }>(
    '/submissions/' + encodeURIComponent(submission.id) + '/rejudge',
    {
      token,
      method: 'POST',
      body: {
        expected_revision: submission.rejudge?.revision,
        expected_updated_at: submission.updated_at,
        reason: reason.trim(),
      },
    },
  );
}

export function updateSubmissionSharing(
  token: string,
  id: string,
  sharing: CodeSharing,
) {
  return request<ReturnType<typeof sharingFlags>>(
    '/submissions/' + encodeURIComponent(id) + '/sharing',
    { token, method: 'PUT', body: sharingFlags(sharing) },
  );
}

export function submitPracticeSolution(
  token: string,
  id: string,
  language: JudgeLanguage,
  sourceCode: string,
  codePublic = false,
  codePublicOnlyWhenAccepted = false,
) {
  const error = checkSubmissionSource(sourceCode);
  if (error) return Promise.reject(new Error(error));
  return request<PracticeSubmissionDetail>(problemPath(id) + '/submissions', {
    token,
    method: 'POST',
    body: {
      language,
      source_code: sourceCode,
      ...sharingFlags(
        !codePublic
          ? 'private'
          : codePublicOnlyWhenAccepted
            ? 'accepted'
            : 'public',
      ),
    },
  });
}

export function getPracticeSubmission(
  token: string,
  id: string,
  signal: AbortSignal,
) {
  return request<PracticeSubmissionDetail>(
    '/submissions/' + encodeURIComponent(id),
    { token, signal },
  );
}

const postsPath = '/community/posts';
type GuideStatus = {
  version: number;
  accepted: boolean;
  posting_restricted?: boolean;
  comments_restricted?: boolean;
};
export function getCommunityGuide(token: string, signal: AbortSignal) {
  return request<GuideStatus>('/community/guide', { token, signal });
}
export function acceptCommunityGuide(token: string, version: number) {
  return request<GuideStatus>('/community/guide', {
    token,
    method: 'PUT',
    body: { version, accepted: true },
  });
}
export type PinAction = 'pin' | 'unpin' | 'up' | 'down';
export function changeCommunityPin(
  token: string,
  id: string,
  action: PinAction,
) {
  return request<{ pinned: boolean }>(
    postsPath + '/' + encodeURIComponent(id) + '/pin',
    { token, method: 'PUT', body: { action } },
  );
}

export function postPath(id: string) {
  return '/problems/community/' + encodeURIComponent(id);
}

export type CommunityScope =
  | 'all'
  | 'mine'
  | 'commented'
  | 'bookmarked'
  | 'hidden';

export function listCommunityPosts(
  signal: AbortSignal,
  offset: number,
  limit: number,
  category?: CommunityCategory,
  keyword?: string,
  token?: string,
  problemId?: string,
  scope: CommunityScope = 'all',
) {
  const search = new URLSearchParams({
    offset: String(offset),
    limit: String(limit),
  });
  if (category) search.set('category', category);
  if (keyword) search.set('q', keyword);
  if (problemId) search.set('problem_id', problemId);
  if (scope !== 'all') search.set('scope', scope);
  const read = scope === 'all' ? requestPublicProblems : request;
  return read<Collection<CommunityPost>>(postsPath + '?' + search, {
    token,
    signal,
  });
}

export type CommentPosition = {
  root_id: string;
  comment_index: number;
  reply_index: number;
};

export function getCommentPosition(
  postId: string,
  id: string,
  token: string,
  signal: AbortSignal,
) {
  return request<CommentPosition>(
    postsPath +
      '/' +
      encodeURIComponent(postId) +
      '/comments/' +
      encodeURIComponent(id) +
      '/position',
    { token, signal },
  );
}

export function getCommunityPost(
  id: string,
  signal: AbortSignal,
  offset: number,
  limit: number,
  token?: string,
  sort: CommentSort = 'latest',
) {
  const search = new URLSearchParams({
    sort,
    comment_offset: String(offset),
    comment_limit: String(limit),
  });
  return requestPublicProblems<{
    post: CommunityPost;
    reason_templates?: Record<string, string>;
    comments: CommunityComment[];
    comments_total: number;
    comments_next_offset: number | null;
  }>(postsPath + '/' + encodeURIComponent(id) + '?' + search, {
    token,
    signal,
  });
}

export function attachmentUrl(id: string) {
  return baseUrl + '/community/files/' + encodeURIComponent(id);
}
function entryPath(postId: string, commentId?: string) {
  return (
    postsPath +
    '/' +
    encodeURIComponent(postId) +
    (commentId ? '/comments/' + encodeURIComponent(commentId) : '')
  );
}

function writeEntry<T>(
  path: string,
  token: string,
  method: 'POST' | 'PUT',
  body: object,
  files: File[],
) {
  if (!files.length) return request<T>(path, { token, method, body });
  const form = new FormData();
  form.set('payload', JSON.stringify(body));
  for (const file of files) form.append('files', file);
  return request<T>(path + '/with-files', { token, method, body: form });
}

export function addCommunityPost(
  token: string,
  body: Pick<
    CommunityPost,
    'title' | 'body' | 'category' | 'problem_id' | 'question_type' | 'pinned'
  >,
  files: File[] = [],
) {
  return writeEntry<CommunityPost>(postsPath, token, 'POST', body, files);
}

export function addCommunityComment(
  token: string,
  id: string,
  body: string,
  replyTo?: string,
  files: File[] = [],
) {
  return writeEntry<CommunityComment>(
    entryPath(id) + '/comments',
    token,
    'POST',
    { body, reply_to_id: replyTo },
    files,
  );
}

export function updateCommunityEntry(
  token: string,
  id: string,
  data: { body: string; title?: string; remove_files: string[] },
  files: File[],
  commentId?: string,
) {
  return writeEntry<{ edited_at: string | null }>(
    entryPath(id, commentId),
    token,
    'PUT',
    data,
    files,
  );
}

export function markCommunityEntry(
  token: string,
  id: string,
  mark: 'like' | 'bookmark',
  active: boolean,
  commentId?: string,
) {
  const path =
    entryPath(id, commentId) + (commentId ? '/like' : '/marks/' + mark);
  return request<{ active: boolean }>(path, {
    token,
    method: active ? 'PUT' : 'DELETE',
  });
}

export function getCommunityReplies(
  postId: string,
  rootId: string,
  signal: AbortSignal,
  offset: number,
  limit: number,
  token?: string,
) {
  const search = new URLSearchParams({
    offset: String(offset),
    limit: String(limit),
  });
  return requestPublicProblems<Collection<CommunityComment>>(
    entryPath(postId, rootId) + '/replies?' + search,
    { token, signal },
  );
}

export function deleteCommunityEntry(
  token: string,
  id: string,
  commentId?: string,
  reason?: string,
) {
  const path = entryPath(id, commentId);
  return request<undefined>(path, {
    token,
    method: 'DELETE',
    body: reason ? { reason } : undefined,
  });
}

export function getProblemManagementAccess(
  token: string,
  signal?: AbortSignal,
) {
  return request<{ permissions: string[] }>('/me/management-access', {
    token,
    signal,
  });
}
