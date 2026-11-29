export const PENDING_SUBMISSION_STATUSES = [
  'waiting',
  'preparing',
  'judging',
] as const;

export function isSubmissionPending(status?: string | null) {
  return PENDING_SUBMISSION_STATUSES.includes(
    status as (typeof PENDING_SUBMISSION_STATUSES)[number],
  );
}

export function submissionStatusLabel(status?: string | null) {
  switch (status) {
    case 'waiting':
      return '채점 대기 중';
    case 'preparing':
      return '채점 준비 중';
    case 'judging':
      return '채점 중';
    case 'accepted':
      return '맞았습니다';
    case 'wrong_answer':
      return '틀렸습니다';
    case 'compile_error':
      return '컴파일 에러';
    case 'runtime_error':
      return '런타임 에러';
    case 'time_limit_exceeded':
      return '시간 초과';
    case 'memory_limit_exceeded':
      return '메모리 초과';
    case 'output_limit_exceeded':
      return '출력 초과';
    case 'presentation_error':
    case 'output_format_error':
      return '출력 형식 오류';
    case 'system_error':
      return '시스템 에러';
    default:
      return status ?? '미제출';
  }
}

export function submissionStatusTone(status?: string | null) {
  switch (status) {
    case 'accepted':
      return 'success';
    case 'waiting':
      return 'waiting';
    case 'preparing':
    case 'judging':
      return 'judging';
    case 'runtime_error':
      return 'runtime';
    case 'wrong_answer':
    case 'time_limit_exceeded':
    case 'memory_limit_exceeded':
    case 'output_limit_exceeded':
    case 'presentation_error':
    case 'output_format_error':
      return 'danger';
    case 'compile_error':
    case 'system_error':
      return 'neutral';
    default:
      return 'neutral';
  }
}
