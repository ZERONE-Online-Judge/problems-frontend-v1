import { useMutation, useQueryClient } from '@tanstack/react-query';
import { RefreshCw } from 'lucide-react';
import { useState } from 'react';
import { tokenQueryIdentity } from '@/domains/identityAccess/queryIdentity';
import {
  rejudgeSubmission,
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
          token={token}
          onClose={() => setTarget(null)}
        />
      )}
    </>
  );
}

function RejudgeDialog({
  submission,
  token,
  onClose,
}: Props & { onClose: () => void }) {
  const [reason, setReason] = useState('');
  const client = useQueryClient();
  const owner = tokenQueryIdentity(token);
  const retry = useMutation({
    mutationFn: () => rejudgeSubmission(token, submission, reason),
    retry: false,
    onSuccess: async () => {
      await Promise.all(
        ['submissions', 'public-submissions'].map((kind) =>
          client.invalidateQueries({ queryKey: ['practice', kind, owner] }),
        ),
      );
      void client.invalidateQueries({
        queryKey: ['practice', 'submission-source', owner, submission.id],
      });
      onClose();
    },
  });
  return (
    <ModalDialog
      title="제출 재채점"
      eyebrow={'#' + (submission.submission_number ?? submission.id)}
      description="이 제출 한 건만 다시 채점합니다. 이전 판정은 기록에 남고 새 결과가 반영됩니다."
      onClose={retry.isPending ? undefined : onClose}
      footer={
        <>
          <ModalButton disabled={retry.isPending} onClick={onClose}>
            취소
          </ModalButton>
          <ModalButton
            tone="primary"
            disabled={retry.isPending || !reason.trim()}
            onClick={() => retry.mutate()}
          >
            {retry.isPending ? '요청 중…' : '재채점 요청'}
          </ModalButton>
        </>
      }
    >
      <p className="practice-rejudge-target">
        <span>문제</span> #{submission.problem_id}
        {' · '}
        <span>채점 버전</span> {submission.rejudge?.revision}
      </p>
      <label className="practice-rejudge-reason">
        재채점 사유
        <textarea
          rows={3}
          maxLength={500}
          required
          disabled={retry.isPending}
          value={reason}
          onChange={(event) => setReason(event.target.value)}
        />
      </label>
      {retry.isError && (
        <p role="alert" className="practice-rejudge-error">
          {formatUserApiError(retry.error, '재채점을 요청하지 못했습니다.')}
        </p>
      )}
    </ModalDialog>
  );
}
