import { ProblemResultBadge } from '@zoj/problem-workspace-ui';
import '@zoj/problem-workspace-ui/result.css';
import type { ProblemSummary } from '@/domains/practice/api';
import './ProblemSolveState.css';

export default function ProblemSolveState({
  problem,
  compact = false,
}: {
  problem: ProblemSummary;
  compact?: boolean;
}) {
  if (!problem.my_status) return null;
  return (
    <ProblemResultBadge
      className="practice-solve-state"
      status={problem.my_status}
      score={problem.score_mode === 'ioi' ? problem.my_score : null}
      maximum={problem.my_score_max ?? problem.max_score}
      compact={compact}
    />
  );
}
