import {
  requestPublicProblems,
  type PracticeSubmission,
  type ProblemDifficulty,
} from './api';
import type { SubmissionFilters } from './submissionFilters';
export { publicSubmissionStatuses } from './submissionFilters';

export type PublicPracticeSubmission = PracticeSubmission &
  ProblemDifficulty & {
    author_handle: string | null;
    service_admin?: boolean;
    user_tier?: string | null;
    user_tier_source?: 'solved.ac';
    updated_at: string;
    estimated_start_seconds?: number | null;
  };

export type QueueEstimate = {
  waiting_count: number;
  active_count: number;
  online_nodes: number | null;
  free_slots: number | null;
  estimated_start_seconds: number | null;
  estimate_reason:
    | 'ready'
    | 'estimated'
    | 'offline'
    | 'paused'
    | 'insufficient_data';
};

type SubmissionFeed = {
  items: PublicPracticeSubmission[];
  total: number;
  queue: QueueEstimate;
};

export function getPublicSubmissionFeed(
  signal: AbortSignal,
  filters: SubmissionFilters & {
    submission_id: string;
    problem_id: string;
  },
  offset: number,
  limit: number,
  token?: string,
) {
  const params = new URLSearchParams({
    offset: String(offset),
    limit: String(limit),
  });
  for (const [key, value] of Object.entries(filters)) {
    if (value) params.set(key, value);
  }
  return requestPublicProblems<SubmissionFeed>(
    '/public/submissions?' + params,
    {
      signal,
      token,
    },
  );
}

export type RejudgeRequest = {
  request_id: string;
  problem_id: number;
  problem_title: string;
  occurred_at: string;
  rejudge_scope: 'single' | 'bulk';
  target_revision: number;
  reason: string;
  total: number;
  changed: number;
  pending: number;
  failed: number;
  skipped: number;
};

export type RejudgeResult = {
  submission_number: number;
  author_handle: string | null;
  language: string;
  previous_revision: number | null;
  previous_status: string | null;
  previous_score: number | null;
  verdict: string | null;
  score: number | null;
  rejudge_status: 'waiting' | 'running' | 'completed' | 'skipped' | 'failed';
  changed: boolean;
};

type RejudgePage<T> = { items: T[]; total: number };

export function getRejudges(
  signal: AbortSignal,
  problem: string,
  offset: number,
  limit: number,
) {
  const params = new URLSearchParams({
    offset: String(offset),
    limit: String(limit),
  });
  if (problem) params.set('problem_id', problem);
  return requestPublicProblems<RejudgePage<RejudgeRequest>>(
    '/public/rejudges?' + params,
    { signal },
  );
}

export function getRejudgeResults(
  signal: AbortSignal,
  id: string,
  changed: boolean,
  offset: number,
  limit: number,
) {
  const params = new URLSearchParams({
    changed_only: String(changed),
    offset: String(offset),
    limit: String(limit),
  });
  return requestPublicProblems<RejudgePage<RejudgeResult>>(
    '/public/rejudges/' + encodeURIComponent(id) + '?' + params,
    { signal },
  );
}
