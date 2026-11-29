import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import {
  Link,
  useNavigate,
  useParams,
  useSearchParams,
} from 'react-router-dom';
import InterfaceIcon from '@/components/common/InterfaceIcon';
import { tokenQueryIdentity } from '@/domains/identityAccess/queryIdentity';
import {
  addCommunityComment,
  addCommunityPost,
  deleteCommunityEntry,
  getCommunityPost,
  listCommunityPosts,
  postPath,
  problemPath,
  type CommunityCategory,
} from '@/domains/practice/api';
import useConfirmation from '@/shared/ui/useConfirmation';
import {
  ProblemsDate,
  ProblemsError,
  ProblemsGate,
  ProblemsLoading,
  ProblemsPager,
  ProblemsSearch,
  type ProblemsAccess,
} from './parts';

const listPageSize = 20;
const commentPageSize = 40;
const labels: Record<CommunityCategory, string> = {
  general: '자유',
  question: '문제 질문',
};

export function CommunityIndex({ access }: { access: ProblemsAccess }) {
  const [category, setCategory] = useState<CommunityCategory | ''>('');
  const [keyword, setKeyword] = useState('');
  const [page, setPage] = useState(0);
  const query = useQuery({
    queryKey: [
      'practice',
      'community',
      tokenQueryIdentity(access.token),
      category,
      keyword,
      page,
    ],
    queryFn: ({ signal }) =>
      listCommunityPosts(
        signal,
        page * listPageSize,
        listPageSize,
        category || undefined,
        keyword,
        access.token,
      ),
    placeholderData: undefined,
  });
  return (
    <>
      <header className="practice-page-heading practice-page-heading--actions">
        <div>
          <h1>커뮤니티</h1>
          <p>문제 질문과 풀이 경험을 나눕니다.</p>
        </div>
        <Link
          className="practice-button practice-button--primary"
          to="/problems/community/new"
        >
          글쓰기
        </Link>
      </header>
      <section className="practice-card">
        <header className="practice-section-heading">
          <label className="practice-select">
            <span className="sr-only">게시판 분류</span>
            <select
              value={category}
              onChange={(event) => {
                const value = event.target.value;
                setCategory(
                  value === 'general' || value === 'question' ? value : '',
                );
                setPage(0);
              }}
            >
              <option value="">전체 게시판</option>
              <option value="general">{labels.general}</option>
              <option value="question">{labels.question}</option>
            </select>
          </label>
          <ProblemsSearch
            label="게시글 검색"
            onSearch={(value) => {
              setKeyword(value);
              setPage(0);
            }}
          />
        </header>
        {query.isPending ? (
          <ProblemsLoading>게시글을 불러오고 있습니다.</ProblemsLoading>
        ) : query.isError ? (
          <ProblemsError
            error={query.error}
            message="게시글을 불러오지 못했습니다"
            onRetry={() => void query.refetch()}
          />
        ) : (
          <>
            {query.data.items.length ? (
              <ul className="practice-post-list">
                {query.data.items.map((post) => (
                  <li key={post.post_id}>
                    <Link to={postPath(post.post_id)}>
                      <span className="practice-post-meta">
                        <span className="practice-chip">
                          {labels[post.category]}
                        </span>
                        {post.problem_id && (
                          <span className="practice-muted">
                            문제 #{post.problem_id}
                          </span>
                        )}
                      </span>
                      <span className="practice-post-title">
                        {post.title}
                        <span
                          className="practice-comment-count"
                          aria-label={`댓글 ${post.comment_count}개`}
                        >
                          {post.comment_count}
                        </span>
                      </span>
                      <span className="practice-post-meta">
                        <span>@{post.author_handle}</span>
                        <ProblemsDate value={post.created_at} />
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="practice-state">
                {keyword ? '검색 결과가 없습니다.' : '아직 게시글이 없습니다.'}
              </div>
            )}
            <ProblemsPager
              page={page}
              pageSize={listPageSize}
              count={query.data.items.length}
              total={query.data.total}
              onPageChange={setPage}
            />
          </>
        )}
      </section>
    </>
  );
}

export function CommunityCompose({ access }: { access: ProblemsAccess }) {
  const [search] = useSearchParams();
  return (
    <>
      <header className="practice-page-heading">
        <Link className="practice-back" to="/problems/community">
          <InterfaceIcon name="arrowLeft" size={15} /> 커뮤니티
        </Link>
        <h1>글쓰기</h1>
      </header>
      <section className="practice-card">
        <ProblemsGate access={access} action="글쓰기">
          {(token) => (
            <PostForm
              key={tokenQueryIdentity(token)}
              token={token}
              linkedProblem={search.get('problem_id') ?? ''}
            />
          )}
        </ProblemsGate>
      </section>
    </>
  );
}

function PostForm({
  token,
  linkedProblem,
}: {
  token: string;
  linkedProblem: string;
}) {
  const [category, setCategory] = useState<CommunityCategory>(
    linkedProblem ? 'question' : 'general',
  );
  const [problemId, setProblemId] = useState(linkedProblem);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const client = useQueryClient();
  const navigate = useNavigate();
  const mutation = useMutation({
    mutationFn: () =>
      addCommunityPost(token, {
        body: body.trim(),
        title: title.trim(),
        category,
        problem_id:
          category === 'question' ? problemId.trim() || undefined : undefined,
      }),
    onSuccess: (post) => {
      void client.invalidateQueries({ queryKey: ['practice', 'community'] });
      navigate(postPath(post.post_id), { replace: true });
    },
  });

  return (
    <form
      className="practice-form"
      onSubmit={(event) => {
        event.preventDefault();
        if (!mutation.isPending && title.trim() && body.trim())
          mutation.mutate();
      }}
    >
      <div className="practice-form-row">
        <label className="practice-field">
          분류
          <select
            value={category}
            onChange={(event) =>
              setCategory(
                event.target.value === 'question' ? 'question' : 'general',
              )
            }
            required
          >
            <option value="general">{labels.general}</option>
            <option value="question">{labels.question}</option>
          </select>
        </label>
        {category === 'question' && (
          <label className="practice-field">
            관련 문제 번호
            <input
              type="text"
              inputMode="numeric"
              pattern="[1-9][0-9]{0,17}"
              maxLength={18}
              value={problemId}
              onChange={(event) => setProblemId(event.target.value)}
              placeholder="선택"
            />
          </label>
        )}
      </div>
      <label className="practice-field">
        제목
        <input
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          required
          maxLength={150}
        />
      </label>
      <label className="practice-field">
        본문
        <textarea
          value={body}
          onChange={(event) => setBody(event.target.value)}
          rows={9}
          required
          maxLength={10_000}
        />
      </label>
      {mutation.isError && (
        <ProblemsError
          error={mutation.error}
          message="게시글을 등록하지 못했습니다"
        />
      )}
      <div className="practice-toolbar">
        <Link className="practice-button" to="/problems/community">
          취소
        </Link>
        <button
          className="practice-button practice-button--primary"
          type="submit"
          disabled={mutation.isPending || !title.trim() || !body.trim()}
        >
          {mutation.isPending ? '등록 중' : '등록하기'}
        </button>
      </div>
    </form>
  );
}

export function CommunityThread({ access }: { access: ProblemsAccess }) {
  const { postId = '' } = useParams();
  return (
    <ThreadContent
      key={postId + ':' + tokenQueryIdentity(access.token)}
      postId={postId}
      access={access}
    />
  );
}

function ThreadContent({
  postId,
  access,
}: {
  postId: string;
  access: ProblemsAccess;
}) {
  const [page, setPage] = useState(0);
  const client = useQueryClient();
  const navigate = useNavigate();
  const { confirm, dialog } = useConfirmation();
  const threadKey = ['practice', 'thread', postId];
  const query = useQuery({
    queryKey: [...threadKey, tokenQueryIdentity(access.token), page],
    queryFn: ({ signal }) =>
      getCommunityPost(
        postId,
        signal,
        page * commentPageSize,
        commentPageSize,
        access.token,
      ),
    placeholderData: undefined,
  });
  const remove = useMutation({
    mutationFn: (commentId?: string) =>
      deleteCommunityEntry(access.token!, postId, commentId),
    onSuccess: (_, commentId) => {
      void client.invalidateQueries({ queryKey: ['practice', 'community'] });
      if (commentId) {
        if (page && query.data?.comments.length === 1) setPage(page - 1);
        void client.invalidateQueries({ queryKey: threadKey });
      } else {
        client.removeQueries({ queryKey: threadKey });
        navigate('/problems/community', { replace: true });
      }
    },
  });
  async function deleteEntry(commentId?: string) {
    if (!access.token || remove.isPending) return;
    if (
      await confirm(
        commentId
          ? '이 댓글을 삭제할까요?'
          : '게시글과 모든 댓글이 삭제됩니다. 이 글을 삭제할까요?',
      )
    ) {
      remove.mutate(commentId);
    }
  }
  if (query.isPending)
    return <ProblemsLoading>게시글을 불러오고 있습니다.</ProblemsLoading>;
  if (query.isError)
    return (
      <ProblemsError
        error={query.error}
        message="게시글을 불러오지 못했습니다"
        onRetry={() => void query.refetch()}
      />
    );
  const { post, comments, comments_total: total } = query.data;

  return (
    <>
      {dialog}
      <header className="practice-page-heading">
        <Link className="practice-back" to="/problems/community">
          <InterfaceIcon name="arrowLeft" size={15} /> 커뮤니티
        </Link>
        <p className="practice-post-meta">
          <span className="practice-chip">{labels[post.category]}</span>
          {post.problem_id && (
            <Link to={problemPath(post.problem_id)}>
              문제 #{post.problem_id}
            </Link>
          )}
        </p>
        <h1>{post.title}</h1>
        <div className="practice-post-meta">
          <strong>@{post.author_handle}</strong>
          <ProblemsDate value={post.created_at} />
        </div>
      </header>
      <article className="practice-card practice-thread">
        <p className="practice-user-text">{post.body}</p>
        {post.can_delete && access.token && (
          <button
            className="practice-button practice-button--danger"
            type="button"
            onClick={() => void deleteEntry()}
            disabled={remove.isPending}
          >
            게시글 삭제
          </button>
        )}
      </article>
      <section className="practice-card">
        <header className="practice-section-heading">
          <div className="practice-heading-group">
            <h2>댓글</h2>
            <span className="practice-count">{total ?? comments.length}개</span>
          </div>
        </header>
        {comments.length === 0 && (
          <div className="practice-state">아직 댓글이 없습니다.</div>
        )}
        {comments.length > 0 && (
          <ul className="practice-comment-list">
            {comments.map((comment) => (
              <li key={comment.comment_id}>
                <header className="practice-post-meta">
                  <strong>@{comment.author_handle}</strong>
                  <ProblemsDate value={comment.created_at} />
                  {comment.can_delete && access.token && (
                    <button
                      className="practice-text-danger"
                      type="button"
                      onClick={() => void deleteEntry(comment.comment_id)}
                      disabled={remove.isPending}
                    >
                      삭제
                    </button>
                  )}
                </header>
                <p className="practice-user-text">{comment.body}</p>
              </li>
            ))}
          </ul>
        )}
        <ProblemsPager
          page={page}
          pageSize={commentPageSize}
          count={comments.length}
          total={total}
          onPageChange={setPage}
        />
        {remove.isError && (
          <ProblemsError error={remove.error} message="삭제하지 못했습니다" />
        )}
        <ProblemsGate access={access} action="댓글 작성">
          {(token) => <CommentForm token={token} postId={postId} />}
        </ProblemsGate>
      </section>
    </>
  );
}

function CommentForm({ token, postId }: { token: string; postId: string }) {
  const [body, setBody] = useState('');
  const client = useQueryClient();
  const mutation = useMutation({
    mutationFn: () => addCommunityComment(token, postId, body.trim()),
    onSuccess: () => {
      setBody('');
      void client.invalidateQueries({
        queryKey: ['practice', 'thread', postId],
      });
      void client.invalidateQueries({ queryKey: ['practice', 'community'] });
    },
  });
  return (
    <form
      className="practice-form practice-form--comment"
      onSubmit={(event) => {
        event.preventDefault();
        if (!mutation.isPending && body.trim()) mutation.mutate();
      }}
    >
      <label className="practice-field">
        댓글 작성
        <textarea
          value={body}
          onChange={(event) => setBody(event.target.value)}
          rows={3}
          required
          maxLength={4_000}
        />
      </label>
      {mutation.isError && (
        <ProblemsError
          error={mutation.error}
          message="댓글을 등록하지 못했습니다"
        />
      )}
      <div className="practice-toolbar">
        <button
          className="practice-button practice-button--primary"
          type="submit"
          disabled={mutation.isPending || !body.trim()}
        >
          {mutation.isPending ? '등록 중' : '댓글 등록'}
        </button>
      </div>
    </form>
  );
}
