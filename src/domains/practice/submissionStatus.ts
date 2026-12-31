type SubmissionClock = {
  created_at: string;
  execution_started_at?: string | null;
};

export function normalizePracticeSubmissionStatus(status?: string | null) {
  if (status === 'queued') return 'waiting';
  if (status === 'running') return 'judging';
  return status;
}

export function isPracticeSubmissionPending(status?: string | null) {
  const normalized = normalizePracticeSubmissionStatus(status);
  return (
    normalized === 'waiting' ||
    normalized === 'preparing' ||
    normalized === 'judging'
  );
}

export function practiceSubmissionPollInterval(
  scope: 'mine' | 'all',
  items: readonly { status: string; rejudge?: { pending: boolean } }[] | undefined,
  hasError: boolean,
) {
  if (
    !items?.some(
      (item) => item.rejudge?.pending || isPracticeSubmissionPending(item.status),
    )
  )
    return false;
  return scope === 'mine' && !hasError ? 500 : 2_000;
}

export function practiceSubmissionElapsedSeconds(
  submission: SubmissionClock,
  now = Date.now(),
) {
  const executionStart = submission.execution_started_at
    ? Date.parse(submission.execution_started_at)
    : Number.NaN;
  const start = Number.isFinite(executionStart)
    ? executionStart
    : Date.parse(submission.created_at);
  if (!Number.isFinite(start) || !Number.isFinite(now)) return 0;
  return Math.max(0, Math.floor((now - start) / 1_000));
}
