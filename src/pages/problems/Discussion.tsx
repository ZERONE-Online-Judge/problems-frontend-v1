import CommunityGuide from './CommunityGuide';
import { EntryMenu } from './CommunityModeration';
import { useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bookmark, ChevronDown, ThumbsUp } from 'lucide-react';
import ProfileAvatar from '@/components/common/ProfileAvatar';
import AccountHandle from '@/components/common/AccountHandle';
import SubmissionTime from '@/components/problem/SubmissionTime';
import { tokenQueryIdentity } from '@/domains/identityAccess/queryIdentity';
import {
  addCommunityComment,
  updateCommunityEntry,
  getCommunityReplies,
  deleteCommunityEntry,
  markCommunityEntry,
  type CommunityPost,
  type CommunityComment,
  type CommentSort,
  type CommentPosition,
} from '@/domains/practice/api';
import useConfirmation from '@/shared/ui/useConfirmation';
import { FilePicker, Media, MediaAccess } from './BoardMedia';
import {
  ProblemsGate,
  ProblemsPager,
  ProblemsError,
  type ProblemsAccess,
} from './parts';

type Entry = CommunityPost | CommunityComment;
type Actions = {
  postId: string;
  token?: string;
  refresh: () => Promise<void>;
  remove: (entry: Entry) => Promise<void>;
  deleting: boolean;
};
const replySize = 20;

function Byline({
  entry,
  actions,
  onEdit,
}: {
  entry: Entry;
  actions: Actions;
  onEdit: () => void;
}) {
  const { author_handle: handle } = entry;
  return (
    <div className="board-byline">
      <AccountHandle user={entry} handle={handle}>
        @{handle}
      </AccountHandle>
      {'is_author' in entry && entry.is_author && (
        <span className="board-op">글쓴이</span>
      )}
      <SubmissionTime value={entry.created_at} label="작성 시간" />
      {'comment_id' in entry && entry.hidden && (
        <span className="board-op">비공개</span>
      )}
      {entry.edited_at && <span>수정됨</span>}
      {actions.token && (
        <EntryMenu
          entry={entry}
          postId={actions.postId}
          token={actions.token}
          refresh={actions.refresh}
          onEdit={onEdit}
          deleting={actions.deleting}
          onDelete={() => void actions.remove(entry)}
        />
      )}
    </div>
  );
}

function Reaction({
  entry,
  actions,
  bookmark = false,
}: {
  entry: Entry;
  actions: Actions;
  bookmark?: boolean;
}) {
  const isComment = 'comment_id' in entry;
  const active = bookmark ? !isComment && entry.bookmarked : entry.liked;
  const name = bookmark ? '북마크' : '좋아요';
  const Icon = bookmark ? Bookmark : ThumbsUp;
  const mutation = useMutation({
    mutationFn: () =>
      markCommunityEntry(
        actions.token!,
        actions.postId,
        bookmark ? 'bookmark' : 'like',
        !active,
        isComment ? entry.comment_id : undefined,
      ),
    onSuccess: actions.refresh,
  });
  if (!actions.token && bookmark) return null;
  return (
    <>
      <button
        type="button"
        className="board-mark"
        aria-pressed={!!active}
        disabled={!actions.token || mutation.isPending}
        aria-label={
          name + (bookmark ? '' : ' ' + (entry.like_count ?? 0) + '개')
        }
        onClick={() => mutation.mutate()}
      >
        <Icon
          size={isComment ? 15 : 17}
          fill={active ? 'currentColor' : 'none'}
          aria-hidden
        />
        {!isComment && (bookmark && active ? '북마크됨' : name)}
        {!bookmark && <span>{entry.like_count ?? 0}</span>}
      </button>
      {mutation.isError && <span role="alert">{name} 처리 실패</span>}
    </>
  );
}

// Older browsers keep rows=1 even when the content wraps.
function fitComment(input: HTMLTextAreaElement | null) {
  if (
    !input ||
    typeof ResizeObserver === 'undefined' ||
    window.CSS?.supports('field-sizing', 'content')
  )
    return;
  const resize = () => {
    input.style.height = 'auto';
    input.style.height =
      input.scrollHeight + (input.offsetHeight - input.clientHeight) + 'px';
  };
  let width = input.offsetWidth;
  const observer = new ResizeObserver(() => {
    if (width === input.offsetWidth) return;
    width = input.offsetWidth;
    resize();
  });
  resize();
  observer.observe(input);
  input.addEventListener('input', resize);
  return () => {
    input.removeEventListener('input', resize);
    observer.disconnect();
  };
}

function Editor({
  actions,
  edit,
  target,
  onDone,
  onClose,
}: {
  actions: Actions;
  edit?: Entry;
  target?: CommunityComment;
  onDone: () => void;
  onClose?: () => void;
}) {
  const isPost = edit && 'post_id' in edit;
  const [title, setTitle] = useState(isPost ? edit.title : '');
  const [body, setBody] = useState(edit?.body ?? '');
  const [active, setActive] = useState(Boolean(target || edit));
  const [files, setFiles] = useState<File[]>([]);
  const [removed, setRemoved] = useState<string[]>([]);
  const retained = (edit?.attachments ?? []).filter(
    (item) => !removed.includes(item.file_id),
  );
  const label = edit ? '수정 저장' : target ? '답글 등록' : '댓글 등록';
  function cancel() {
    setActive(false);
    setBody('');
    setFiles([]);
    setRemoved([]);
    mutation.reset();
    onClose?.();
  }
  const mutation = useMutation({
    mutationFn: async () => {
      if (edit)
        await updateCommunityEntry(
          actions.token!,
          actions.postId,
          {
            title: isPost ? title.trim() : undefined,
            body: body.trim(),
            remove_files: removed,
          },
          files,
          'comment_id' in edit ? edit.comment_id : undefined,
        );
      else
        await addCommunityComment(
          actions.token!,
          actions.postId,
          body.trim(),
          target?.comment_id,
          files,
        );
    },
    onSuccess: async () => {
      await actions.refresh();
      setBody('');
      setFiles([]);
      setActive(false);
      onDone();
    },
  });
  const disabled = mutation.isPending;
  if (!active)
    return (
      <div className="board-editor">
        <textarea
          aria-label="댓글 작성"
          rows={1}
          placeholder="댓글을 남겨 보세요"
          readOnly
          onFocus={() => setActive(true)}
        />
      </div>
    );
  return (
    <CommunityGuide
      token={actions.token!}
      leave={cancel}
      posting={Boolean(isPost)}
    >
      <form
        className="board-editor"
        onSubmit={(e) => {
          e.preventDefault();
          if (!disabled && body.trim() && (!isPost || title.trim()))
            mutation.mutate();
        }}
      >
        {target && (
          <span className="board-target">
            {`@${target.author_handle}님에게 답글`}
          </span>
        )}
        {isPost && (
          <input
            required
            aria-label="제목"
            disabled={disabled}
            maxLength={150}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
        )}
        <textarea
          autoFocus
          disabled={disabled}
          required
          aria-label={isPost ? '본문' : target ? '답글 작성' : '댓글 작성'}
          placeholder={target ? '답글을 남겨 보세요' : '댓글을 남겨 보세요'}
          ref={isPost ? undefined : fitComment}
          rows={isPost ? 6 : 1}
          maxLength={isPost ? 10000 : 4000}
          value={body}
          onChange={(e) => setBody(e.target.value)}
        />
        {active && (
          <>
            <Media
              items={retained}
              disabled={disabled}
              remove={(id) => setRemoved([...removed, id])}
            />
            <div className="board-editor-bottom">
              <FilePicker
                files={files}
                setFiles={setFiles}
                retained={retained}
                disabled={disabled}
              />
              <div className="board-editor-actions">
                <button type="button" disabled={disabled} onClick={cancel}>
                  취소
                </button>
                <button
                  type="submit"
                  className="practice-button practice-button--primary"
                  disabled={
                    disabled || !body.trim() || (isPost && !title.trim())
                  }
                >
                  {disabled ? '저장 중' : label}
                </button>
              </div>
            </div>
            {mutation.isError && (
              <ProblemsError
                error={mutation.error}
                message="저장하지 못했습니다"
              />
            )}
          </>
        )}
      </form>
    </CommunityGuide>
  );
}

function Content({ entry }: { entry: Entry }) {
  return (
    <>
      <p className="practice-user-text">
        {'reply_to_handle' in entry && entry.reply_to_handle && (
          <span className="board-target">@{entry.reply_to_handle} </span>
        )}
        {entry.body}
      </p>
      <Media items={entry.attachments} />
    </>
  );
}

function revealTarget(node: HTMLDivElement | null) {
  if (node && window.location.hash === '#' + node.id) {
    node.dataset.reportTarget = 'true';
    requestAnimationFrame(() => node.scrollIntoView?.({ block: 'center' }));
  }
}

function Comment({
  entry,
  actions,
  onReplied,
}: {
  entry: CommunityComment;
  actions: Actions;
  onReplied: () => void;
}) {
  const [mode, setMode] = useState<'edit' | 'reply' | null>(null);
  const close = () => setMode(null);
  if (entry.deleted) return <p className="board-deleted">삭제된 댓글입니다.</p>;
  return (
    <MediaAccess token={entry.hidden ? actions.token : undefined}>
      <div
        className="board-comment"
        id={'comment-' + entry.comment_id}
        ref={revealTarget}
      >
        <ProfileAvatar
          className="board-avatar"
          handle={entry.author_handle}
          profile={entry}
        />
        <div>
          <Byline
            entry={entry}
            actions={actions}
            onEdit={() => setMode('edit')}
          />
          {mode === 'edit' ? (
            <Editor
              actions={actions}
              edit={entry}
              onDone={close}
              onClose={close}
            />
          ) : (
            <>
              <Content entry={entry} />
              <div className="board-comment-actions">
                <Reaction actions={actions} entry={entry} />
                {actions.token && (
                  <button
                    type="button"
                    aria-expanded={mode === 'reply'}
                    onClick={() => setMode(mode === 'reply' ? null : 'reply')}
                  >
                    답글
                  </button>
                )}
              </div>
              {mode === 'reply' && (
                <Editor
                  actions={actions}
                  target={entry}
                  onDone={() => {
                    close();
                    onReplied();
                  }}
                  onClose={close}
                />
              )}
            </>
          )}
        </div>
      </div>
    </MediaAccess>
  );
}

function Branch({
  root,
  replyIndex = 0,
  actions,
}: {
  root: CommunityComment;
  replyIndex?: number;
  actions: Actions;
}) {
  const [open, setOpen] = useState(true);
  const [page, setPage] = useState(Math.floor(replyIndex / replySize));
  const count = root.reply_count || 0;
  const current = Math.min(page, Math.max(0, Math.ceil(count / replySize) - 1));
  const query = useQuery({
    queryKey: [
      'practice',
      'thread',
      actions.postId,
      tokenQueryIdentity(actions.token),
      'replies',
      root.comment_id,
      current,
    ],
    queryFn: ({ signal }) =>
      getCommunityReplies(
        actions.postId,
        root.comment_id,
        signal,
        current * replySize,
        replySize,
        actions.token,
      ),
    enabled: open && count > 0,
    staleTime: 0,
  });
  function showAnswer() {
    setPage(Math.floor(count / replySize));
    setOpen(true);
  }
  return (
    <li className="board-branch">
      <Comment entry={root} actions={actions} onReplied={showAnswer} />
      {count > 0 && (
        <>
          <button
            type="button"
            className="board-expand"
            aria-expanded={open}
            onClick={() => setOpen(!open)}
          >
            <ChevronDown size={17} aria-hidden />
            {`답글 ${count}개${open ? ' 접기' : ''}`}
          </button>
          {open && (
            <MediaAccess token={root.hidden ? actions.token : undefined}>
              <div className="board-replies">
                {query.isPending ? (
                  <p role="status">답글을 불러오는 중입니다.</p>
                ) : query.isError ? (
                  <ProblemsError
                    error={query.error}
                    message="답글을 불러오지 못했습니다"
                    onRetry={() => void query.refetch()}
                  />
                ) : (
                  <>
                    {query.data.items.map((reply) => (
                      <Comment
                        key={reply.comment_id}
                        entry={reply}
                        actions={actions}
                        onReplied={showAnswer}
                      />
                    ))}
                    <ProblemsPager
                      page={current}
                      pageSize={replySize}
                      count={query.data.items.length}
                      total={query.data.total}
                      onPageChange={setPage}
                      label="답글 페이지 이동"
                    />
                  </>
                )}
              </div>
            </MediaAccess>
          )}
        </>
      )}
    </li>
  );
}

export default function Discussion({
  position,
  post,
  comments,
  access,
  back,
  topic,
  sort,
  onSort,
  onRootDeleted,
  pager,
}: {
  position?: CommentPosition;
  post: CommunityPost;
  comments: CommunityComment[];
  access: ProblemsAccess;
  back: string;
  topic: ReactNode;
  sort: CommentSort;
  onSort: (sort: CommentSort) => void;
  onRootDeleted: () => void;
  pager: ReactNode;
}) {
  const client = useQueryClient();
  const navigate = useNavigate();
  const [editing, setEditing] = useState(false);
  const { confirm, dialog } = useConfirmation();
  const token =
    access.profile?.handle && !access.pending && !access.error
      ? access.token
      : undefined;
  const threadKey = ['practice', 'thread', post.post_id];
  async function refresh() {
    await Promise.all([
      client.invalidateQueries({ queryKey: threadKey }),
      client.invalidateQueries({ queryKey: ['practice', 'community'] }),
    ]);
  }
  const deletion = useMutation({
    mutationFn: (entry: Entry) =>
      deleteCommunityEntry(
        token!,
        post.post_id,
        'comment_id' in entry ? entry.comment_id : undefined,
      ),
    onSuccess: async (_, entry) => {
      if ('post_id' in entry) {
        navigate(back, { replace: true });
        client.removeQueries({ queryKey: threadKey });
        await client.invalidateQueries({ queryKey: ['practice', 'community'] });
      } else {
        if (!entry.root_id && !entry.reply_count) onRootDeleted();
        await refresh();
      }
    },
  });
  async function remove(entry: Entry) {
    if (!token || deletion.isPending) return;
    if (
      await confirm(
        'post_id' in entry
          ? '게시글과 모든 댓글, 첨부파일을 삭제할까요?'
          : entry.reply_count
            ? '댓글을 삭제할까요? 이미 달린 답글은 남습니다.'
            : entry.root_id
              ? '답글을 삭제할까요?'
              : '댓글을 삭제할까요?',
      )
    )
      deletion.mutate(entry);
  }
  const actions = {
    token,
    postId: post.post_id,
    refresh,
    remove,
    deleting: deletion.isPending,
  };
  return (
    <div className="board-sheet">
      {dialog}
      <article className="board-article">
        {topic}
        {!editing && <h1>{post.title}</h1>}
        <div className="board-author">
          <ProfileAvatar
            className="board-avatar"
            handle={post.author_handle}
            profile={post}
          />
          <Byline
            entry={post}
            actions={actions}
            onEdit={() => setEditing(true)}
          />
        </div>
        {editing ? (
          <Editor
            actions={actions}
            edit={post}
            onClose={() => setEditing(false)}
            onDone={() => setEditing(false)}
          />
        ) : (
          <>
            <Content entry={post} />
            <div className="board-actions">
              <Reaction entry={post} actions={actions} />
              <Reaction entry={post} actions={actions} bookmark />
            </div>
          </>
        )}
      </article>
      {deletion.isError && (
        <ProblemsError error={deletion.error} message="삭제하지 못했습니다" />
      )}
      <section className="board-conversation">
        <div className="board-heading">
          <h2>
            댓글 <span>{post.comment_count}</span>
          </h2>
          <div aria-label="댓글 정렬" role="group">
            {(['popular', 'latest', 'oldest'] as const).map((key) => (
              <button
                type="button"
                key={key}
                aria-pressed={sort === key}
                onClick={() => onSort(key)}
              >
                {{ latest: '최신순', popular: '인기순', oldest: '등록순' }[key]}
              </button>
            ))}
          </div>
        </div>
        <ProblemsGate access={access} action="댓글 작성">
          {() => (
            <div className="board-write">
              <ProfileAvatar
                className="board-avatar"
                handle={access.profile?.handle ?? ''}
                profile={access.profile}
              />
              <Editor actions={actions} onDone={() => onSort('latest')} />
            </div>
          )}
        </ProblemsGate>
        <ul className="board-comments">
          {comments.map((comment) => (
            <Branch
              key={comment.comment_id}
              root={comment}
              actions={actions}
              replyIndex={
                position?.root_id === comment.comment_id
                  ? position.reply_index
                  : 0
              }
            />
          ))}
        </ul>
        {pager}
      </section>
    </div>
  );
}
