import { useMutation, useQueryClient } from '@tanstack/react-query';
import { scoreResult } from '@zoj/problem-workspace-ui';
import { Pencil } from 'lucide-react';
import { useState } from 'react';
import { tokenQueryIdentity } from '@/domains/identityAccess/queryIdentity';
import {
  updateSubmissionSharing,
  type CodeSharing,
  type PracticeSubmission,
} from '@/domains/practice/api';
import { formatUserApiError } from '@/shared/api/errors';
import ModalDialog, { ModalButton } from '@/shared/ui/ModalDialog';
import './SubmissionSharing.css';

const options = [
  ['private', '비공개', '다른 풀이자에게 코드를 공개하지 않습니다.'],
  [
    'accepted',
    '정답 시 공개',
    '이 제출이 정답이나 만점일 때만 이 문제를 푼 사람에게 공개합니다.',
  ],
  ['public', '공개', '채점 결과와 관계없이 이 문제를 푼 사람에게 공개합니다.'],
] as const;

type Props = { submission: PracticeSubmission; token?: string };

export default function SubmissionSharing({ submission, token }: Props) {
  const [open, setOpen] = useState(false);
  const [current, label] = submission.code_public_only_when_accepted
    ? options[1]
    : submission.code_public
      ? options[2]
      : options[0];
  const { status, score, max_score } = submission;
  const shared =
    current === 'public' ||
    (current === 'accepted' &&
      (status === 'accepted' ||
        scoreResult(score, max_score, status)?.tone === 'success'));

  if (!token || !submission.is_own) {
    return (
      <span className="practice-code-sharing" data-public={shared}>
        {label}
      </span>
    );
  }
  return (
    <>
      <button
        type="button"
        className="practice-code-sharing"
        data-public={shared}
        aria-haspopup="dialog"
        title="코드 공개 범위 변경"
        onClick={() => setOpen(true)}
      >
        {label}
        <Pencil size={12} aria-hidden="true" />
      </button>
      {open && (
        <SharingDialog
          submission={submission}
          current={current}
          token={token}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  );
}

function SharingDialog({
  submission,
  token,
  current,
  onClose,
}: Required<Props> & { current: CodeSharing; onClose: () => void }) {
  const [choice, setChoice] = useState(current);
  const client = useQueryClient();
  const owner = tokenQueryIdentity(token);
  const save = useMutation({
    mutationFn: () => updateSubmissionSharing(token, submission.id, choice),
    onSuccess: ({ code_public, code_public_only_when_accepted }) => {
      for (const kind of ['submissions', 'public-submissions']) {
        const queryKey = ['practice', kind, owner];
        client.setQueriesData<{ items: PracticeSubmission[] }>(
          { queryKey },
          (page) => {
            if (
              !page?.items.some(
                (item) => item.id === submission.id && item.is_own,
              )
            )
              return page;
            return {
              ...page,
              items: page.items.map((item) =>
                item.id === submission.id
                  ? { ...item, code_public, code_public_only_when_accepted }
                  : item,
              ),
            };
          },
        );
        void client.invalidateQueries({ queryKey });
      }
      void client.invalidateQueries({
        queryKey: ['practice', 'submission-source', owner, submission.id],
      });
      onClose();
    },
  });

  return (
    <ModalDialog
      title="코드 공개 범위"
      eyebrow={
        submission.submission_number
          ? '#' + submission.submission_number
          : undefined
      }
      description="이 제출에만 적용됩니다. 다음 제출의 기본 설정은 바뀌지 않습니다."
      onClose={save.isPending ? undefined : onClose}
      footer={
        <>
          <ModalButton disabled={save.isPending} onClick={onClose}>
            취소
          </ModalButton>
          <ModalButton
            tone="primary"
            disabled={save.isPending || choice === current}
            onClick={() => save.mutate()}
          >
            {save.isPending ? '저장 중…' : '저장'}
          </ModalButton>
        </>
      }
    >
      <fieldset className="practice-sharing-options" disabled={save.isPending}>
        <legend className="sr-only">코드 공개 범위</legend>
        {options.map(([value, title, detail]) => (
          <label key={value}>
            <input
              type="radio"
              name="sharing"
              value={value}
              checked={choice === value}
              onChange={() => setChoice(value)}
            />
            <span>
              <strong>{title}</strong>
              <small>{detail}</small>
            </span>
          </label>
        ))}
      </fieldset>
      {save.isError && (
        <p role="alert" className="practice-sharing-error">
          {formatUserApiError(save.error, '공개 범위를 저장하지 못했습니다.')}
        </p>
      )}
    </ModalDialog>
  );
}
