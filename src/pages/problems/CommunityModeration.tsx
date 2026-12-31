import { useId, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Ellipsis, Flag } from 'lucide-react';
import Select from '@/shared/ui/Select';
import {
  requestProblems,
  questionCredits,
  type QuestionCredit,
  type QuestionStatus,
  type CommunityPost,
  type CommunityComment,
} from '@/domains/practice/api';
import { tokenQueryIdentity } from '@/domains/identityAccess/queryIdentity';
import ModalDialog, { ModalButton } from '@/shared/ui/ModalDialog';
import useConfirmation from '@/shared/ui/useConfirmation';
import SubmissionTime from '@/components/problem/SubmissionTime';
import { ProblemsError, ProblemsLoading } from './parts';

const path = '/community/posting-restrictions';
type Restriction = {
  restriction_id: string;
  comments?: boolean;
  handle: string;
  created_at: string;
};
const key = (token: string) => [
  'practice',
  'posting-restrictions',
  tokenQueryIdentity(token),
];

function useRestrict(token: string) {
  const client = useQueryClient();
  const { confirm, dialog } = useConfirmation();
  const mutation = useMutation({
    mutationFn: (body: {
      handle: string;
      post_id?: string;
      comment_id?: string;
    }) => requestProblems(path, { token, method: 'POST', body }),
    onSuccess: () => client.invalidateQueries({ queryKey: key(token) }),
  });
  async function restrict(
    handle: string,
    post_id?: string,
    comment_id?: string,
  ) {
    if (!handle || mutation.isPending) return;
    if (
      await confirm(
        comment_id
          ? `@${handle} 님의 커뮤니티 게시글과 댓글, 답글 작성 및 수정을 제한할까요?`
          : `@${handle} 님의 게시글 작성과 수정을 제한할까요? 글 읽기와 댓글 작성은 계속 가능합니다.`,
        {
          title: '글쓰기 제한',
          confirmLabel: '제한하기',
        },
      )
    )
      mutation.mutate({ handle, post_id, comment_id });
  }
  return { restrict, dialog, mutation };
}

export function PostingRestrictions({ token }: { token: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        className="practice-button"
        onClick={() => setOpen(true)}
      >
        글쓰기 관리
      </button>
      {open && (
        <RestrictionDialog token={token} onClose={() => setOpen(false)} />
      )}
    </>
  );
}

function RestrictionDialog({
  token,
  onClose,
}: {
  token: string;
  onClose: () => void;
}) {
  const [input, setInput] = useState('');
  const handle = input.trim().replace(/^@/, '').toLowerCase();
  const { restrict, dialog, mutation } = useRestrict(token);
  const client = useQueryClient();
  const queryKey = key(token);
  const list = useQuery({
    queryKey,
    queryFn: ({ signal }) =>
      requestProblems<{ items: Restriction[] }>(path, { token, signal }),
    retry: false,
  });
  const lift = useMutation({
    mutationFn: (id: string) =>
      requestProblems(path + '/' + encodeURIComponent(id), {
        token,
        method: 'DELETE',
      }),
    onSuccess: () => client.invalidateQueries({ queryKey }),
  });
  const busy = lift.isPending || mutation.isPending;
  return (
    <>
      <ModalDialog
        size="md"
        title="글쓰기 관리"
        onClose={onClose}
        description="아이디로 직접 등록하면 게시글 작성과 수정만 제한합니다."
      >
        <form
          className="board-restriction-form"
          onSubmit={(e) => {
            e.preventDefault();
            void restrict(handle);
          }}
        >
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="ZOJ 아이디"
            aria-label="제한할 ZOJ 아이디"
            maxLength={25}
            required
          />
          <ModalButton
            type="submit"
            tone="danger"
            disabled={
              !handle ||
              busy ||
              list.data?.items.some((item) => item.handle === handle)
            }
          >
            글쓰기 제한
          </ModalButton>
        </form>
        {(mutation.error || lift.error) && (
          <p role="alert">{(mutation.error || lift.error)?.message}</p>
        )}
        {list.isPending ? (
          <ProblemsLoading>제한 목록을 불러오고 있습니다.</ProblemsLoading>
        ) : list.isError ? (
          <ProblemsError
            error={list.error}
            onRetry={() => void list.refetch()}
            message="제한 목록을 불러오지 못했습니다"
          />
        ) : list.data.items.length ? (
          <ul className="board-restricted">
            {list.data.items.map((item) => (
              <li key={item.restriction_id}>
                <div>
                  <strong>@{item.handle}</strong>{' '}
                  <span>{item.comments ? '게시글·댓글·답글' : '게시글'}</span>{' '}
                  <SubmissionTime value={item.created_at} label="제한 시각" />
                </div>
                <ModalButton
                  disabled={busy}
                  aria-label={'@' + item.handle + ' 글쓰기 제한 해제'}
                  onClick={() => lift.mutate(item.restriction_id)}
                >
                  해제
                </ModalButton>
              </li>
            ))}
          </ul>
        ) : (
          <p className="zoj-modal-copy">글쓰기가 제한된 사용자가 없습니다.</p>
        )}
      </ModalDialog>
      {dialog}
    </>
  );
}

export function EntryMenu({
  entry,
  templates,
  postId,
  token,
  refresh,
  deleting,
  onDelete,
  onEdit,
}: {
  entry: CommunityPost | CommunityComment;
  templates?: Record<string, string>;
  postId: string;
  token: string;
  refresh: () => Promise<void>;
  deleting: boolean;
  onDelete: (reason?: string) => Promise<void>;
  onEdit: () => void;
}) {
  const { restrict, dialog, mutation } = useRestrict(token);
  const comment = 'comment_id' in entry ? entry : undefined;
  const name = comment ? (comment.root_id ? '답글' : '댓글') : '게시글';
  const subject = comment
    ? comment.reply_count
      ? '이 댓글과 답글, 첨부파일을'
      : '이 ' + name + '과 첨부파일을'
    : '게시글과 댓글, 첨부파일을';
  const endpoint =
    '/community/posts/' +
    encodeURIComponent(postId) +
    (comment ? '/comments/' + encodeURIComponent(comment.comment_id) : '');
  const confirmation = useConfirmation();
  const deletePrompt = !comment
    ? '게시글과 모든 댓글, 첨부파일을 삭제할까요?'
    : comment.reply_count
      ? '댓글을 삭제할까요? 이미 달린 답글은 남습니다.'
      : comment.root_id
        ? '답글을 삭제할까요?'
        : '댓글을 삭제할까요?';
  const hidePrompt = subject + ' 커뮤니티 관리자만 볼 수 있도록 변경할까요?';
  const [moderating, setModerating] = useState<'hide' | 'delete'>();
  const toggle = useMutation({
    mutationFn: (body: { hidden: boolean; reason?: string }) =>
      requestProblems(endpoint + '/visibility', {
        token,
        method: 'PUT',
        body,
      }),
    onSuccess: refresh,
  });
  const label = entry.hidden ? '다시 공개' : '비공개로 전환';
  const question =
    entry.can_moderate && 'category' in entry && entry.category === 'question'
      ? entry
      : null;
  const [managing, setManaging] = useState(false);
  const [reporting, setReporting] = useState(false);
  async function change() {
    if (
      await confirmation.confirm(
        entry.hidden
          ? subject +
              ' 다시 공개할까요?' +
              (comment?.root_id
                ? ' 원 댓글이나 게시글이 비공개이면 답글도 계속 숨겨집니다.'
                : ' 따로 비공개로 설정한 항목은 그대로 유지됩니다.')
          : hidePrompt,
        {
          title: name + ' 공개 설정',
          confirmLabel: label,
          tone: 'primary',
        },
      )
    )
      toggle.mutate({ hidden: !entry.hidden });
  }
  async function choose(action: string) {
    if (entry.can_moderate && !entry.can_edit) {
      if (action === 'delete') return setModerating('delete');
      if (action === 'visibility' && !entry.hidden)
        return setModerating('hide');
    }
    switch (action) {
      case 'question':
        return setManaging(true);
      case 'edit':
        return onEdit();
      case 'delete':
        if (await confirmation.confirm(deletePrompt)) await onDelete();
        return;
      case 'visibility':
        return void change();
      case 'restrict':
        return void restrict(entry.author_handle, postId, comment?.comment_id);
      case 'report':
        return setReporting(true);
    }
  }
  return (
    <>
      {dialog}
      {confirmation.dialog}
      {question && managing && (
        <QuestionDialog
          post={question}
          token={token}
          refresh={refresh}
          close={() => setManaging(false)}
        />
      )}
      {moderating && (
        <ModerationDialog
          templates={templates}
          name={name}
          handle={entry.author_handle}
          deleting={moderating === 'delete'}
          description={moderating === 'hide' ? hidePrompt : deletePrompt}
          close={() => setModerating(undefined)}
          apply={async (reason) => {
            if (moderating === 'delete') await onDelete(reason);
            else await toggle.mutateAsync({ hidden: true, reason });
          }}
        />
      )}
      {(mutation.error || toggle.error) && (
        <span role="alert">{(mutation.error || toggle.error)?.message}</span>
      )}
      <div className="board-tools">
        <Select
          actionTrigger={<Ellipsis aria-hidden size={20} />}
          aria-label={name + ' 더보기'}
          title={name + ' 더보기'}
          value=""
          disabled={deleting || toggle.isPending || mutation.isPending}
          onChange={(e) => void choose(e.target.value)}
        >
          <option hidden value="" />
          {question && <option value="question">질문 관리</option>}
          {entry.can_edit && <option value="edit">수정</option>}
          {entry.can_moderate && <option value="visibility">{label}</option>}
          {entry.can_moderate && !entry.can_edit && (
            <option value="restrict" disabled={mutation.isSuccess}>
              {mutation.isSuccess
                ? '작성자 글쓰기 제한됨'
                : '작성자 글쓰기 제한'}
            </option>
          )}
          {entry.can_delete && <option value="delete">삭제</option>}
          {!entry.can_edit && !entry.can_moderate && (
            <option value="report" disabled={entry.has_reported}>
              {entry.has_reported ? '신고 접수됨' : '신고하기'}
            </option>
          )}
        </Select>
      </div>
      {reporting && (
        <ReportDialog
          name={name}
          token={token}
          postId={postId}
          commentId={comment?.comment_id}
          refresh={refresh}
          close={() => setReporting(false)}
        />
      )}
    </>
  );
}

function QuestionDialog({
  post,
  token,
  refresh,
  close,
}: {
  post: CommunityPost;
  token: string;
  refresh: () => Promise<void>;
  close: () => void;
}) {
  const client = useQueryClient();
  const [status, setStatus] = useState<QuestionStatus | null>(
    post.question_status ?? null,
  );
  const [credit, setCredit] = useState<QuestionCredit | null>(
    post.question_credit ?? null,
  );
  const creditChanged = credit !== (post.question_credit ?? null);
  const save = useMutation({
    mutationFn: () =>
      requestProblems(
        '/community/posts/' +
          encodeURIComponent(post.post_id) +
          '/question-status',
        {
          token,
          method: 'PUT',
          body: {
            question_status: status,
            ...(creditChanged && { question_credit: credit }),
          },
        },
      ),
    onSuccess: async () => {
      await Promise.all([
        refresh(),
        creditChanged &&
          client.invalidateQueries({
            queryKey: ['practice', 'problem', post.problem_id],
          }),
      ]);
      close();
    },
  });
  return (
    <ModalDialog
      title="질문 관리"
      eyebrow={'@' + post.author_handle}
      description={post.title}
      onClose={save.isPending ? undefined : close}
      footer={
        <>
          <ModalButton disabled={save.isPending} onClick={close}>
            취소
          </ModalButton>
          <ModalButton
            tone="primary"
            disabled={
              save.isPending ||
              (!creditChanged && status === (post.question_status ?? null))
            }
            onClick={() => save.mutate()}
          >
            저장
          </ModalButton>
        </>
      }
    >
      <div className="board-question-settings">
        <label>
          <span>질문 상태</span>
          <Select
            aria-label="질문 상태"
            disabled={save.isPending}
            value={status ?? ''}
            onChange={(e) =>
              setStatus((e.target.value || null) as QuestionStatus | null)
            }
          >
            <option value="">표시 안 함</option>
            <option value="in_progress">해결중</option>
            <option value="resolved">해결 완료</option>
          </Select>
        </label>
        {post.problem_id && (
          <label>
            <span>기여자 표시</span>
            <Select
              aria-label="기여자 표시"
              disabled={save.isPending}
              value={credit ?? ''}
              onChange={(e) =>
                setCredit((e.target.value || null) as QuestionCredit | null)
              }
            >
              <option value="">표시 안 함</option>
              {Object.entries(questionCredits).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </Select>
            <small>
              공개된 질문의 작성자를 해당 문제의 기여자로 표시합니다.
            </small>
          </label>
        )}
        {save.error && <p role="alert">{save.error.message}</p>}
      </div>
    </ModalDialog>
  );
}

function ModerationDialog({
  name,
  handle,
  templates,
  deleting,
  description,
  apply,
  close,
}: {
  name: string;
  handle: string;
  templates?: Record<string, string>;
  deleting: boolean;
  description: string;
  apply: (reason: string) => Promise<void>;
  close: () => void;
}) {
  const [reason, setReason] = useState('');
  const { mutate, isPending, error } = useMutation({
    mutationFn: apply,
    onSuccess: close,
  });
  const action = deleting ? '삭제' : '비공개로 전환';
  return (
    <ModalDialog
      eyebrow={'@' + handle}
      title={
        <>
          {name} <span>{action}</span>
        </>
      }
      description={description}
      onClose={isPending ? undefined : close}
      footer={
        <>
          <ModalButton disabled={isPending} onClick={close}>
            취소
          </ModalButton>
          <ModalButton
            tone={deleting ? 'danger' : 'primary'}
            disabled={!reason.trim() || isPending}
            onClick={() => mutate(reason.trim())}
          >
            {isPending ? '처리 중' : action}
          </ModalButton>
        </>
      }
    >
      <div className="board-notice-reason">
        <strong>작성자에게 전달할 사유</strong>
        <div role="group" aria-label="사유 템플릿">
          {Object.entries(templates ?? {}).map(([label, text]) => (
            <button
              key={label}
              type="button"
              disabled={isPending}
              aria-pressed={reason === text}
              onClick={() => setReason(text)}
            >
              {label}
            </button>
          ))}
        </div>
        <textarea
          rows={4}
          required
          maxLength={300}
          disabled={isPending}
          aria-label="작성자에게 전달할 사유"
          placeholder="사유를 직접 입력하거나 위의 문구를 선택해 수정하세요."
          value={reason}
          onChange={(e) => setReason(e.target.value)}
        />
        <small>
          <span>입력한 사유가 작성자에게 알림으로 전송됩니다.</span>
          <span>{reason.length}/300</span>
        </small>
        {error && <p role="alert">{error.message}</p>}
      </div>
    </ModalDialog>
  );
}

function ReportDialog({
  name,
  token,
  postId,
  commentId,
  refresh,
  close,
}: {
  name: string;
  token: string;
  postId: string;
  commentId?: string;
  refresh: () => Promise<void>;
  close: () => void;
}) {
  const formId = useId();
  const [reason, setReason] = useState('');
  const report = useMutation({
    mutationFn: () =>
      requestProblems(
        '/community/posts/' + encodeURIComponent(postId) + '/reports',
        {
          token,
          method: 'POST',
          body: { comment_id: commentId, reason: reason.trim() },
        },
      ),
    onSuccess: refresh,
  });
  return (
    <ModalDialog
      title={report.isSuccess ? '신고를 접수했습니다' : name + ' 신고'}
      icon={<Flag size={18} aria-hidden />}
      onClose={report.isPending ? undefined : close}
      footer={
        report.isSuccess ? (
          <ModalButton onClick={close}>확인</ModalButton>
        ) : (
          <>
            <ModalButton onClick={close} disabled={report.isPending}>
              취소
            </ModalButton>
            <ModalButton
              form={formId}
              type="submit"
              tone="primary"
              disabled={!reason.trim() || report.isPending}
            >
              {report.isPending ? '접수 중' : '신고 접수'}
            </ModalButton>
          </>
        )
      }
    >
      {report.isSuccess ? (
        <p className="zoj-modal-copy" role="status">
          운영자가 신고 내용을 확인한 후 처리합니다.
        </p>
      ) : (
        <form
          id={formId}
          onSubmit={(event) => {
            event.preventDefault();
            if (reason.trim() && !report.isPending) report.mutate();
          }}
        >
          <label className="practice-field">
            신고 사유
            <textarea
              autoFocus
              required
              rows={4}
              maxLength={500}
              placeholder="어떤 점이 커뮤니티 가이드에 어긋나는지 알려 주세요."
              value={reason}
              disabled={report.isPending}
              onChange={(e) => setReason(e.target.value)}
            />
          </label>
          {report.isError && (
            <ProblemsError
              error={report.error}
              message="신고를 접수하지 못했습니다"
            />
          )}
        </form>
      )}
    </ModalDialog>
  );
}
