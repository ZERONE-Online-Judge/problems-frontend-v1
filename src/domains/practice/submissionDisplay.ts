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
