import { scoreResult } from '@zoj/problem-workspace-ui';
import type { ProblemSummary } from '@/domains/practice/api';
import './ProblemSolveState.css';

const labels = {
  unsubmitted: '미제출',
  wrong_answer: '오답',
  accepted: '정답',
  pending: '채점 중',
} as const;

export default function ProblemSolveState({
  problem,
}: {
  problem: ProblemSummary;
}) {
  const status = problem.my_status;
  if (!status) return null;
  const maximum = problem.my_score_max ?? problem.max_score;
  const partial =
    status === 'wrong_answer' &&
    problem.score_mode === 'ioi' &&
    scoreResult(problem.my_score, maximum, status)?.tone === 'partial';
  const score =
    problem.score_mode === 'ioi' && problem.my_score != null
      ? ` · ${problem.my_score.toLocaleString('ko-KR')}${maximum == null ? '' : ` / ${maximum.toLocaleString('ko-KR')}`}점`
      : '';
  return (
    <span
      className="practice-solve-state"
      data-state={partial ? 'partial' : status}
    >
      {partial ? '부분 정답' : labels[status]}
      {score}
    </span>
  );
}
