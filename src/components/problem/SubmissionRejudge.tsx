import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { RefreshCw } from 'lucide-react';
import { useState } from 'react';
import { tokenQueryIdentity } from '@/domains/identityAccess/queryIdentity';
import {
  rejudgeSubmission,
  previewProblemRejudge,
  rejudgeProblem,
  type RejudgeReceipt,
  type PracticeSubmission,
} from '@/domains/practice/api';
import { formatUserApiError } from '@/shared/api/errors';
import ModalDialog, { ModalButton } from '@/shared/ui/ModalDialog';
import './SubmissionRejudge.css';

type Props = { submission: PracticeSubmission; token: string };

export default function SubmissionRejudge({ submission, token }: Props) {
  // Polling must not silently change the revision or receipt the operator confirms.
  const [target, setTarget] = useState<PracticeSubmission | null>(null);
  const { rejudge, updated_at } = submission;
  return (
    <>
      {rejudge?.pending ? (
        <span role="status">재채점 중</span>
      ) : rejudge?.available && updated_at ? (
        <button
          type="button"
          className="practice-rejudge-action"
          aria-haspopup="dialog"
          onClick={() => setTarget(submission)}
        >
          <RefreshCw size={14} aria-hidden="true" />
          재채점
        </button>
      ) : (
        '—'
      )}
      {target && (
        <RejudgeDialog
          submission={target}
          problemId={target.problem_id}
          token={token}
          onClose={() => setTarget(null)}
        />
      )}
    </>
  );
}

export function ProblemRejudge({
  token,
  problemId,
  latest,
}: {
  token: string;
  problemId: string;
  latest: RejudgeReceipt | null;
}) {
  const [open, setOpen] = useState(false);
  const busy = latest && latest.status !== 'completed';
  return (
    <>
      {latest && latest.total > 0 && (
        <span className="practice-rejudge-progress" role="status">
          <span>{busy ? '일괄 재채점 중' : '최근 일괄 재채점'}</span>{' '}
          {latest.completed} / {latest.total}
          {latest.failed > 0 && (
            <>
              {' '}
              · <span>실패</span> {latest.failed}
            </>
          )}
          {latest.skipped > 0 && (
            <>
              {' '}
              · <span>건너뜀</span> {latest.skipped}
            </>
          )}
        </span>
      )}
      <button
        type="button"
        className="practice-button practice-button--compact"
        disabled={Boolean(busy)}
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
      >
        <RefreshCw size={14} aria-hidden="true" />
        전체 재채점
      </button>
      {open && (
        <RejudgeDialog
          token={token}
          problemId={problemId}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  );
}

function RejudgeDialog({
  submission,
  token,
  onClose,
  problemId,
}: {
  submission?: PracticeSubmission;
  token: string;
  problemId: string;
  onClose: () => void;
}) {
  const [reason, setReason] = useState('');
  const client = useQueryClient();
  const owner = tokenQueryIdentity(token);
  const preview = useQuery({
    queryKey: ['practice', 'rejudge-preview', owner, problemId],
    queryFn: ({ signal }) => previewProblemRejudge(token, problemId, signal),
    enabled: !submission,
    retry: false,
    gcTime: 0,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
  const plan = preview.data;
  const retry = useMutation({
    mutationFn: async () => {
      if (submission) await rejudgeSubmission(token, submission, reason);
      else if (plan?.eligible)
        await rejudgeProblem(token, problemId, plan, reason);
      else throw new Error('재채점 대상을 확인해 주세요.');
    },
    retry: false,
    onSuccess: async () => {
      void client.invalidateQueries({ queryKey: ['practice', 'rejudges'] });
      await Promise.all(
        ['submissions', 'public-submissions'].map((kind) =>
          client.invalidateQueries({ queryKey: ['practice', kind, owner] }),
        ),
      );
      void client.invalidateQueries({
        queryKey: [
          'practice',
          'submission-source',
          owner,
          ...(submission ? [submission.id] : []),
        ],
      });
      onClose();
    },
  });
  const ready = submission || (plan?.eligible && !preview.isFetching);
  return (
    <ModalDialog
      title={submission ? '제출 재채점' : '문제 전체 재채점'}
      eyebrow={
        submission
          ? '#' + (submission.submission_number ?? submission.id)
          : undefined
      }
      description={
        submission
          ? '이 제출 한 건만 다시 채점합니다. 이전 판정은 기록에 남고 새 결과가 반영됩니다.'
          : '검색 조건과 페이지에 관계없이 이 문제의 모든 채점 완료 제출을 다시 채점합니다. 현재 버전의 제출도 포함하며 이전 판정은 기록에 남습니다.'
      }
      onClose={retry.isPending ? undefined : onClose}
      footer={
        <>
          <ModalButton disabled={retry.isPending} onClick={onClose}>
            취소
          </ModalButton>
          <ModalButton
            tone="primary"
            disabled={retry.isPending || !ready || !reason.trim()}
            onClick={() => retry.mutate()}
          >
            {retry.isPending
              ? '요청 중…'
              : submission
                ? '재채점 요청'
                : '전체 재채점 요청'}
          </ModalButton>
        </>
      }
    >
      <p className="practice-rejudge-target">
        <span>문제</span> #{problemId}
        {(submission || plan) && (
          <>
            {' '}
            · <span>채점 버전</span>{' '}
            {submission?.rejudge?.revision ?? plan?.revision}
          </>
        )}
      </p>
      {!submission &&
        (preview.isError ? (
          <p role="alert" className="practice-rejudge-error">
            {formatUserApiError(
              preview.error,
              '재채점 대상을 불러오지 못했습니다.',
            )}
          </p>
        ) : plan ? (
          <dl className="practice-rejudge-plan">
            <div>
              <dt>재채점 대상</dt>
              <dd>{plan.eligible.toLocaleString()}</dd>
            </div>
            <div>
              <dt>채점 중으로 제외</dt>
              <dd>{plan.busy.toLocaleString()}</dd>
            </div>
            <div>
              <dt>이전 실행 환경으로 제외</dt>
              <dd>{plan.legacy.toLocaleString()}</dd>
            </div>
          </dl>
        ) : (
          <p role="status">재채점 대상을 확인하고 있습니다.</p>
        ))}
      {ready ? (
        <label className="practice-rejudge-reason">
          재채점 사유
          <small>
            재채점 현황에 공개됩니다. 개인정보와 비공개 테스트 내용은 적지
            마세요.
          </small>
          <textarea
            rows={3}
            maxLength={500}
            required
            disabled={retry.isPending}
            value={reason}
            onChange={(event) => setReason(event.target.value)}
          />
        </label>
      ) : null}
      {retry.isError && (
        <p role="alert" className="practice-rejudge-error">
          {formatUserApiError(retry.error, '재채점을 요청하지 못했습니다.')}
        </p>
      )}
    </ModalDialog>
  );
}
