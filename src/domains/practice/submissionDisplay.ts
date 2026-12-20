export function sourceLengthLabel(value?: number | null) {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0
    ? `${value.toLocaleString('ko-KR')} B`
    : '—';
}

export function judgeStartWait(seconds: number) {
  if (seconds < 1) return '즉시';
  const rounded = Math.ceil(seconds);
  const minutes = Math.floor(rounded / 60);
  const remainder = rounded % 60;
  return minutes
    ? [minutes + '분', remainder ? remainder + '초' : ''].join(' ').trim()
    : remainder + '초';
}

export function submissionStartEstimate(submission: {
  status: string;
  estimated_start_seconds?: number | null;
  estimate_reason?: string | null;
}) {
  if (submission.status !== 'waiting') return null;
  const seconds = submission.estimated_start_seconds;
  if (typeof seconds === 'number' && Number.isFinite(seconds) && seconds >= 0)
    return seconds < 1
      ? '곧 채점 시작'
      : `시작까지 약 ${judgeStartWait(seconds)}`;
  if (submission.estimate_reason === 'offline') return '채점 서버 연결 대기';
  if (submission.estimate_reason === 'paused') return '작업 배정 일시 중지';
  return '시작 시간 예측 중';
}

const KST = 9 * 60 * 60 * 1000;

// Count whole calendar months at the same time of day in Korea.
// A month starting on Jan 31 ends on the last day of February.
export function submissionAge(timestamp: number, now: number) {
  const seconds = Math.max(0, Math.floor((now - timestamp) / 1000));
  if (seconds < 1) return '방금 전';
  if (seconds < 60) return seconds + '초 전';
  if (seconds < 3600) return Math.floor(seconds / 60) + '분 전';
  if (seconds < 86400) return Math.floor(seconds / 3600) + '시간 전';
  const then = new Date(timestamp + KST);
  const today = new Date(now + KST);
  let months =
    (today.getUTCFullYear() - then.getUTCFullYear()) * 12 +
    today.getUTCMonth() -
    then.getUTCMonth();
  const lastDay = new Date(
    Date.UTC(today.getUTCFullYear(), today.getUTCMonth() + 1, 0),
  ).getUTCDate();
  then.setUTCFullYear(
    today.getUTCFullYear(),
    today.getUTCMonth(),
    Math.min(lastDay, then.getUTCDate()),
  );
  if (then > today) months--;
  if (months < 1) return Math.floor(seconds / 86400) + '일 전';
  if (months < 12) return months + '달 전';
  return Math.floor(months / 12) + '년 전';
}
