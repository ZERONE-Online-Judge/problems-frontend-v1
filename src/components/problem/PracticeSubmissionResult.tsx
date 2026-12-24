import {
  ProblemResultBadge,
  RuntimeErrorButton,
  scoreResult,
} from '@zoj/problem-workspace-ui';
import '@zoj/problem-workspace-ui/result.css';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import ModalDialog from '@/shared/ui/ModalDialog';
import type { PracticeSubmission } from '@/domains/practice/api';
import {
  isPracticeSubmissionPending,
  normalizePracticeSubmissionStatus,
  practiceSubmissionElapsedSeconds,
} from '@/domains/practice/submissionStatus';
import {
  submissionStatusLabel,
  submissionStatusTone,
} from '@/domains/submissionScoreboard/status';
import { submissionStartEstimate } from '@/domains/practice/submissionDisplay';
import './PracticeSubmissionResult.css';

type Props = {
  submission: Pick<
    PracticeSubmission,
    | 'status'
    | 'runtime_reason'
    | 'created_at'
    | 'execution_started_at'
    | 'score'
    | 'max_score'
    | 'estimated_start_seconds'
    | 'estimate_reason'
  >;
  to?: string;
  showScore?: boolean;
};

export default function PracticeSubmissionResult({
  submission,
  to,
  showScore = true,
}: Props) {
  const [, tick] = useState(0);
  const status = normalizePracticeSubmissionStatus(submission.status);
  const pending = isPracticeSubmissionPending(status);
  const result = scoreResult(submission.score, submission.max_score, status);
  const estimate = submissionStartEstimate({
    ...submission,
    status: status ?? submission.status,
  });

  useEffect(() => {
    if (!pending) return;
    const interval = window.setInterval(
      () => tick((value) => value + 1),
      1_000,
    );
    return () => window.clearInterval(interval);
  }, [pending]);

  if (status === 'runtime_error' && !result) {
    return (
      <span className="practice-submission-result" role="status">
        <RuntimeErrorButton
          className="practice-verdict practice-submission-result__verdict"
          reason={submission.runtime_reason}
          Dialog={ModalDialog}
        />
      </span>
    );
  }

  const content =
    showScore && result ? (
      <span role="status">
        <ProblemResultBadge
          compact
          status={result.tone === 'success' ? 'accepted' : 'wrong_answer'}
          score={submission.score}
          maximum={submission.max_score}
        />
      </span>
    ) : (
      <span
        className="practice-verdict practice-submission-result__verdict"
        data-tone={result?.tone ?? submissionStatusTone(status)}
      >
        <span className="practice-submission-result__label" role="status">
          {result?.label ?? submissionStatusLabel(status)}
        </span>
      </span>
    );
  return (
    <span className="practice-submission-result">
      {to ? <Link to={to}>{content}</Link> : content}
      {pending && (
        <span className="practice-submission-result__elapsed">
          {practiceSubmissionElapsedSeconds(submission)}초
        </span>
      )}
      {showScore &&
        !result &&
        !pending &&
        typeof submission.score === 'number' && (
          <span className="practice-submission-result__score">
            {submission.score}
            {submission.max_score != null ? ' / ' + submission.max_score : ''}점
          </span>
        )}
      {estimate && (
        <span className="practice-submission-result__estimate">{estimate}</span>
      )}
    </span>
  );
}
