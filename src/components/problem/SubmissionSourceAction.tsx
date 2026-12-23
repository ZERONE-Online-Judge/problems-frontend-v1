import AccountHandle from '@/components/common/AccountHandle';
import type { RefObject } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { tokenQueryIdentity } from '@/domains/identityAccess/queryIdentity';
import {
  getPracticeSubmission,
  practiceSubmissionResubmitPath,
  type PracticeSubmission,
} from '@/domains/practice/api';
import { sourceAccessLabel } from '@/domains/practice/problemWorkspace';
import { submissionLanguageLabel } from '@/domains/submissionScoreboard/languageLabel';
import Modal from '@/shared/ui/Modal';
import CodeEditor from '@/shared/ui/CodeEditor';
import { sourceLengthLabel } from '@/domains/practice/submissionDisplay';
import { ProblemsError, ProblemsLoading } from '@/pages/problems/parts';
import './SubmissionSourceAction.css';

type SourceActionProps = {
  resumeFromMine?: boolean;
  linkRef?: RefObject<HTMLAnchorElement | null>;
  submission: PracticeSubmission;
  owner?: boolean;
  authenticated: boolean;
  onView: (submission: PracticeSubmission) => void;
};

export default function SubmissionSourceAction({
  submission,
  owner,
  linkRef,
  resumeFromMine,
  authenticated,
  onView,
}: SourceActionProps) {
  const own = authenticated && (owner ?? submission.is_own === true);
  if (own) {
    return (
      <Link
        ref={linkRef}
        state={
          resumeFromMine ? { resumeSubmissionId: submission.id } : undefined
        }
        className="practice-language-link"
        to={practiceSubmissionResubmitPath(submission)}
        title="이 코드로 다시 제출"
      >
        {submissionLanguageLabel(submission)}
      </Link>
    );
  }
  const allowed = authenticated && submission.can_view_source === true;
  const viewLabel = submission.code_public
    ? '공개 코드 보기'
    : '제출 코드 보기';
  const description = !authenticated
    ? '로그인한 뒤 이 문제를 맞히면 공개 코드를 볼 수 있습니다.'
    : sourceAccessLabel(submission);
  return (
    <button
      type="button"
      className="practice-language-link practice-source-action"
      disabled={!allowed}
      title={allowed ? viewLabel : description}
      aria-label={`${submissionLanguageLabel(submission)} ${allowed ? viewLabel : description}`}
      onClick={() => allowed && onView(submission)}
    >
      {submissionLanguageLabel(submission)}
      {!allowed && (
        <svg
          className="practice-source-lock"
          aria-hidden="true"
          width="12"
          height="12"
          viewBox="0 0 20 20"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
        >
          <rect x="4" y="9" width="12" height="8" rx="2" />
          <path d="M6.5 9V6a3.5 3.5 0 0 1 7 0v3" />
        </svg>
      )}
    </button>
  );
}

export function SubmissionSourceModal({
  submission,
  problemId,
  token,
  onClose,
}: {
  submission: PracticeSubmission;
  problemId: string;
  token: string;
  onClose: () => void;
}) {
  const query = useQuery({
    queryKey: [
      'practice',
      'submission-source',
      tokenQueryIdentity(token),
      submission.id,
      problemId,
    ],
    queryFn: async ({ signal }) => {
      const item = await getPracticeSubmission(token, submission.id, signal);
      if (item.problem_id !== problemId)
        throw new Error('이 문제에 제출한 코드를 선택해 주세요.');
      return item;
    },
    retry: false,
    staleTime: 0,
    refetchOnMount: 'always',
    placeholderData: undefined,
  });
  return (
    <Modal aria-label="제출 코드 보기" onClose={onClose}>
      <section className="practice-source-modal">
        <header>
          <div>
            <h2>제출 #{submission.submission_number ?? '—'} 코드</h2>
            <p>
              {submission.author_handle && (
                <>
                  <AccountHandle
                    user={submission}
                    handle={submission.author_handle}
                  >
                    @{submission.author_handle}
                  </AccountHandle>{' '}
                  ·{' '}
                </>
              )}
              {submissionLanguageLabel(submission)}
              {' · 코드 길이 '}
              {sourceLengthLabel(
                query.data?.source_length_bytes ??
                  submission.source_length_bytes,
              )}
            </p>
          </div>
          <button type="button" className="practice-button" onClick={onClose}>
            닫기
          </button>
        </header>
        {(query.isPending || query.isFetching) && (
          <ProblemsLoading>코드 열람 권한을 확인하고 있습니다.</ProblemsLoading>
        )}
        {query.isError && (
          <ProblemsError
            error={query.error}
            message="이 코드를 볼 수 없습니다"
          />
        )}
        {!query.isFetching && !query.isError && query.data && (
          <CodeEditor
            value={query.data.source_code}
            language={query.data.language}
            height="min(65dvh, 640px)"
            onChange={() => {}}
            disabled
          />
        )}
      </section>
    </Modal>
  );
}
