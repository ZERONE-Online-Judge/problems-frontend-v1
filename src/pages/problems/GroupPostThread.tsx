import AccountHandle from '@/components/common/AccountHandle';
import PostFields from './PostFields';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import InterfaceIcon from '@/components/common/InterfaceIcon';
import { tokenQueryIdentity } from '@/domains/identityAccess/queryIdentity';
import {
  createGroupComment,
  deleteGroupComment,
  listGroupComments,
  updateGroupPost,
  type GroupComment,
  type GroupPost,
} from '@/domains/practice/groups';
import useConfirmation from '@/shared/ui/useConfirmation';
import {
  ProblemsDate,
  ProblemsError,
  ProblemsLoading,
  ProblemsPager,
} from './parts';

export function GroupPostForm({
  post,
  pending,
  error,
  onSave,
  onCancel,
}: {
  post?: GroupPost;
  pending: boolean;
  error: unknown;
  onSave: (input: { title: string; body: string }) => void;
  onCancel?: () => void;
}) {
  const [title, setTitle] = useState(post?.title ?? '');
  const [body, setBody] = useState(post?.body ?? '');
  const canSave = Boolean(title.trim() && body.trim() && !pending);

  return (
    <form
      className="practice-form practice-composer post-editor practice-group-board-form"
      onSubmit={(event) => {
        event.preventDefault();
        if (canSave) onSave({ title: title.trim(), body: body.trim() });
      }}
    >
      <PostFields
        title={title}
        body={body}
        setTitle={setTitle}
        setBody={setBody}
        disabled={pending}
        titleLimit={120}
      />
      {Boolean(error) && (
        <ProblemsError
          error={error}
          message="그룹 게시글을 저장하지 못했습니다"
        />
      )}
      <div className="practice-toolbar">
        {onCancel && (
          <button
            type="button"
            className="practice-button"
            onClick={onCancel}
            disabled={pending}
          >
            취소
          </button>
        )}
        <button
          type="submit"
          className="practice-button practice-button--primary"
          disabled={!canSave}
        >
          {pending ? '저장 중' : post ? '수정 저장' : '등록'}
        </button>
      </div>
    </form>
  );
}

export default function GroupPostThread({
  post,
  groupId,
  token,
  initiallyOpen,
  removing,
  onDelete,
  onEdit,
}: {
  post: GroupPost;
  groupId: string;
  token: string;
  initiallyOpen: boolean;
  removing: boolean;
  onDelete: () => void;
  onEdit: () => void;
}) {
  const [open, setOpen] = useState(initiallyOpen);
  const [editing, setEditing] = useState(false);
  const edit = useMutation({
    mutationFn: ({ title, body }: { title: string; body: string }) =>
      updateGroupPost(token, groupId, post.id, title, body),
    onSuccess: () => {
      setEditing(false);
      onEdit();
    },
  });
  return (
    <details
      className="practice-group-post"
      open={open}
      onToggle={(event) => setOpen(event.currentTarget.open)}
    >
      <summary>
        <div className="practice-group-row-body">
          <strong>{post.title}</strong>
          <span className="practice-post-meta">
            <AccountHandle user={post} handle={post.author_handle}>
              @{post.author_handle}
            </AccountHandle>
            <span aria-hidden="true">·</span>
            <ProblemsDate value={post.created_at} />
            {post.edited_at && <span>수정됨</span>}
          </span>
        </div>
        <InterfaceIcon name="chevronDown" size={16} />
      </summary>
      {open && (
        <>
          {editing ? (
            <GroupPostForm
              post={post}
              pending={edit.isPending}
              error={edit.error}
              onSave={edit.mutate}
              onCancel={() => {
                setEditing(false);
                edit.reset();
              }}
            />
          ) : (
            <div className="practice-group-post-content">
              <p className="practice-user-text">{post.body}</p>
              <div className="practice-toolbar">
                {post.can_edit && (
                  <button
                    type="button"
                    className="practice-button practice-button--compact"
                    onClick={() => setEditing(true)}
                  >
                    수정
                  </button>
                )}
                {post.can_delete && (
                  <button
                    type="button"
                    className="practice-button practice-button--danger practice-button--compact"
                    onClick={onDelete}
                    disabled={removing}
                  >
                    삭제
                  </button>
                )}
              </div>
            </div>
          )}
          <GroupComments token={token} groupId={groupId} postId={post.id} />
        </>
      )}
    </details>
  );
}

const commentsPageSize = 20;

function GroupComments({
  token,
  groupId,
  postId,
}: {
  token: string;
  groupId: string;
  postId: string;
}) {
  const client = useQueryClient();
  const { confirm, dialog } = useConfirmation();
  const [page, setPage] = useState(0);
  const [body, setBody] = useState('');
  const queryKey = [
    'practice',
    'groups',
    'comments',
    groupId,
    postId,
    tokenQueryIdentity(token),
  ] as const;
  const query = useQuery({
    queryKey: [...queryKey, page],
    queryFn: ({ signal }) =>
      listGroupComments(
        token,
        groupId,
        postId,
        signal,
        page * commentsPageSize,
        commentsPageSize,
      ),
  });
  const create = useMutation({
    mutationFn: () => createGroupComment(token, groupId, postId, body.trim()),
    onSuccess: () => {
      setBody('');
      void client.invalidateQueries({ queryKey });
    },
  });
  const remove = useMutation({
    mutationFn: (id: string) => deleteGroupComment(token, groupId, postId, id),
    onSuccess: () => void client.invalidateQueries({ queryKey }),
  });
  async function removeComment(comment: GroupComment) {
    if (await confirm('이 댓글을 삭제할까요?', { title: '댓글 삭제' }))
      remove.mutate(comment.id);
  }
  return (
    <div className="practice-group-comments">
      <h3>댓글 {query.data?.total.toLocaleString('ko-KR')}</h3>
      {dialog}
      {remove.isError && (
        <ProblemsError
          error={remove.error}
          message="댓글을 삭제하지 못했습니다"
        />
      )}
      {query.isPending ? (
        <ProblemsLoading>댓글을 불러오는 중입니다.</ProblemsLoading>
      ) : query.isError ? (
        <ProblemsError
          error={query.error}
          message="댓글을 불러오지 못했습니다"
          onRetry={() => void query.refetch()}
        />
      ) : (
        <>
          {query.data.items.length > 0 && (
            <ul className="practice-group-comment-list">
              {query.data.items.map((comment) => (
                <li key={comment.id}>
                  <div>
                    <div className="practice-post-meta">
                      <strong>
                        <AccountHandle
                          user={comment}
                          handle={comment.author_handle}
                        >
                          @{comment.author_handle}
                        </AccountHandle>
                      </strong>
                      <ProblemsDate value={comment.created_at} />
                    </div>
                    <p className="practice-user-text">{comment.body}</p>
                  </div>
                  {comment.can_delete && (
                    <button
                      type="button"
                      className="practice-button practice-button--compact"
                      aria-label={`@${comment.author_handle} 댓글 삭제`}
                      disabled={remove.isPending}
                      onClick={() => void removeComment(comment)}
                    >
                      삭제
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
          <ProblemsPager
            page={page}
            pageSize={commentsPageSize}
            count={query.data.items.length}
            total={query.data.total}
            onPageChange={setPage}
          />
        </>
      )}
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (body.trim() && !create.isPending) create.mutate();
        }}
      >
        <label className="practice-field">
          <span className="sr-only">댓글 내용</span>
          <textarea
            placeholder="댓글 쓰기"
            value={body}
            onChange={(event) => setBody(event.target.value)}
            required
            rows={2}
            maxLength={5000}
            disabled={create.isPending}
          />
        </label>
        {create.isError && (
          <ProblemsError
            error={create.error}
            message="댓글을 등록하지 못했습니다"
          />
        )}
        <div className="practice-toolbar">
          <button
            type="submit"
            className="practice-button practice-button--primary practice-button--compact"
            disabled={!body.trim() || create.isPending}
          >
            댓글 등록
          </button>
        </div>
      </form>
    </div>
  );
}
