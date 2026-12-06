import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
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
import './PracticeSubmissionResult.css';
import { submissionStartEstimate } from '@/domains/practice/submissionDisplay';

type Props = {
  submission: Pick<
    PracticeSubmission,
    | 'status'
    | 'created_at'
    | 'execution_started_at'
    | 'score'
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

  const content = (
    <>
      <span className="practice-submission-result__label" role="status">
        {submissionStatusLabel(status)}
      </span>
      {pending && (
        <span className="practice-submission-result__elapsed">
          {practiceSubmissionElapsedSeconds(submission)}초
        </span>
      )}
    </>
  );
  return (
    <span className="practice-submission-result">
      {to ? (
        <Link
          to={to}
          className="practice-verdict practice-submission-result__verdict"
          data-tone={submissionStatusTone(status)}
        >
          {content}
        </Link>
      ) : (
        <span
          className="practice-verdict practice-submission-result__verdict"
          data-tone={submissionStatusTone(status)}
        >
          {content}
        </span>
      )}
      {showScore && !pending && typeof submission.score === 'number' && (
        <span className="practice-submission-result__score">
          {submission.score}점
        </span>
      )}
      {estimate && (
        <span className="practice-submission-result__estimate">{estimate}</span>
      )}
    </span>
  );
}
