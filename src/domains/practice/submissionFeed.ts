import { requestPublicProblems, type PracticeSubmission } from './api';

export type PublicPracticeSubmission = PracticeSubmission & {
  author_handle: string | null;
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
  { value: 'system_error', label: '시스템 에러' },
] as const;

export function getPublicSubmissionFeed(
  signal: AbortSignal,
  filters: {
    submission_id: string;
    problem_id: string;
    handle: string;
    language: string;
    status: string;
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
