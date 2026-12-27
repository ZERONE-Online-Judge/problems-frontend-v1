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
