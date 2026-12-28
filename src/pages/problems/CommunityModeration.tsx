import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { LockKeyhole, LockKeyholeOpen, UserRoundMinus } from 'lucide-react';
import { requestProblems, type CommunityPost } from '@/domains/practice/api';
import { tokenQueryIdentity } from '@/domains/identityAccess/queryIdentity';
import ModalDialog, { ModalButton } from '@/shared/ui/ModalDialog';
import useConfirmation from '@/shared/ui/useConfirmation';
import SubmissionTime from '@/components/problem/SubmissionTime';
import { ProblemsError, ProblemsLoading } from './parts';

const path = '/community/posting-restrictions';
type Restriction = {
  restriction_id: string;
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
    mutationFn: (body: { handle: string; post_id?: string }) =>
      requestProblems(path, { token, method: 'POST', body }),
    onSuccess: () => client.invalidateQueries({ queryKey: key(token) }),
  });
  async function restrict(handle: string, post_id?: string) {
    if (!handle || mutation.isPending) return;
    if (
      await confirm(
        '@' +
          handle +
          ' 님의 게시글 작성과 수정을 제한할까요? 글 읽기와 댓글 작성은 계속 가능합니다.',
        {
          title: '글쓰기 제한',
          confirmLabel: '제한하기',
        },
      )
    )
      mutation.mutate({ handle, post_id });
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
        description="게시글 작성과 수정을 제한합니다. 댓글은 작성할 수 있습니다."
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

export function PostModeration({
  post,
  token,
  refresh,
}: {
  post: CommunityPost;
  token: string;
  refresh: () => Promise<void>;
}) {
  const { restrict, dialog, mutation } = useRestrict(token);
  const visibility = useConfirmation();
  const toggle = useMutation({
    mutationFn: () =>
      requestProblems(
        '/community/posts/' + encodeURIComponent(post.post_id) + '/visibility',
        { token, method: 'PUT', body: { hidden: !post.hidden } },
      ),
    onSuccess: refresh,
  });
  const label = post.hidden ? '다시 공개' : '비공개로 전환';
  const Icon = post.hidden ? LockKeyholeOpen : LockKeyhole;
  async function change() {
    if (
      await visibility.confirm(
        post.hidden
          ? '게시글과 댓글, 첨부파일을 다시 공개할까요?'
          : '게시글과 댓글, 첨부파일을 서비스 운영자만 볼 수 있도록 변경할까요?',
        {
          title: '게시글 공개 설정',
          confirmLabel: label,
          tone: 'primary',
        },
      )
    )
      toggle.mutate();
  }
  return (
    <div className="board-moderation">
      {dialog}
      {visibility.dialog}
      <button
        type="button"
        className="practice-button practice-button--compact"
        disabled={toggle.isPending}
        onClick={() => void change()}
      >
        <Icon size={14} aria-hidden />
        {label}
      </button>
      {!post.can_edit && (
        <button
          type="button"
          className="practice-button practice-button--compact"
          disabled={mutation.isPending || mutation.isSuccess}
          onClick={() => void restrict(post.author_handle, post.post_id)}
        >
          <UserRoundMinus size={14} aria-hidden />
          {mutation.isSuccess ? '작성자 글쓰기 제한됨' : '작성자 글쓰기 제한'}
        </button>
      )}
      {(mutation.error || toggle.error) && (
        <span role="alert">{(mutation.error || toggle.error)?.message}</span>
      )}
    </div>
  );
}
