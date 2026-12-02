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
  type CommunityPost,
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

const communityPath = '/problems/community';

function questionPath(problemId: string) {
  return problemPath(problemId) + '?view=questions';
}

function questionContext(problemId: string) {
  return '?' + new URLSearchParams({ problem_id: problemId, from: 'problem' });
}

function LinkedProblem({
  problem_id,
  problem_title,
}: Pick<CommunityPost, 'problem_id' | 'problem_title'>) {
  if (!problem_id) return null;
  const number = `문제 #${problem_id}`;
  if (problem_title === null)
    return <span className="practice-muted">{number}</span>;
  const title = problem_title?.trim();

  return (
    <Link
      className="practice-post-problem"
      to={problemPath(problem_id)}
      aria-label={title ? `${number} ${title}` : undefined}
    >
      <span className="practice-post-problem-number">{number}</span>
      {title && <span className="practice-post-problem-title">{title}</span>}
      <InterfaceIcon name="arrowRight" size={14} />
    </Link>
  );
}

export function CommunityIndex({ access }: { access: ProblemsAccess }) {
  return (
    <>
      <header className="practice-page-heading practice-page-heading--actions">
        <div>
          <h1>커뮤니티</h1>
          <p>문제 질문과 풀이 경험을 나눕니다.</p>
        </div>
        <Link
          className="practice-button practice-button--primary"
          to={communityPath + '/new'}
        >
          글쓰기
        </Link>
      </header>
      <PostList access={access} />
    </>
  );
}

export function ProblemQuestions({
  problemId,
  access,
}: {
  problemId: string;
  access: ProblemsAccess;
}) {
  return <PostList access={access} problemId={problemId} key={problemId} />;
}

function PostList({
  access,
  problemId,
}: {
  access: ProblemsAccess;
  problemId?: string;
}) {
  const [category, setCategory] = useState<CommunityCategory | ''>('');
  const [keyword, setKeyword] = useState('');
  const [page, setPage] = useState(0);
  const activeCategory = problemId ? 'question' : category || undefined;
  const query = useQuery({
    queryKey: [
      'practice',
      'community',
      tokenQueryIdentity(access.token),
      activeCategory,
      problemId,
      keyword,
      page,
    ],
    queryFn: ({ signal }) =>
      listCommunityPosts(
        signal,
        page * listPageSize,
        listPageSize,
        activeCategory,
        keyword,
        access.token,
        problemId,
      ),
  });
  const rows = query.data?.items ?? [];
  const items = problemId
    ? rows.filter(
        (post) => post.category === 'question' && post.problem_id === problemId,
      )
    : rows;
  const total = rows.length === items.length ? query.data?.total : undefined;

  return (
    <section
      className="practice-card"
      aria-label={problemId ? '이 문제의 질문' : undefined}
    >
      <header className="practice-section-heading">
        {problemId ? (
          <div className="practice-heading-group">
            <h2>문제 질문</h2>
            {total !== undefined && (
              <span className="practice-count">
                {total.toLocaleString('ko-KR')}개
              </span>
            )}
          </div>
        ) : (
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
        )}
        {problemId && (
          <Link
            className="practice-button practice-button--primary ml-auto"
            to={communityPath + '/new' + questionContext(problemId)}
          >
            질문 작성
          </Link>
        )}
        <ProblemsSearch
          label={problemId ? '질문 검색' : '게시글 검색'}
          onSearch={(value) => {
            setKeyword(value);
            setPage(0);
          }}
        />
      </header>
      {query.isPending ? (
        <ProblemsLoading>
          {problemId
            ? '질문을 불러오는 중입니다.'
            : '게시글을 불러오고 있습니다.'}
        </ProblemsLoading>
      ) : query.isError ? (
        <ProblemsError
          error={query.error}
          message={
            problemId
              ? '질문을 불러오지 못했습니다'
              : '게시글을 불러오지 못했습니다'
          }
          onRetry={() => void query.refetch()}
        />
      ) : (
        <>
          {items.length ? (
            <ul className="practice-post-list">
              {items.map((post) => (
                <li className="practice-post-row" key={post.post_id}>
                  <Link
                    className="practice-post-link"
                    to={
                      postPath(post.post_id) +
                      (problemId ? questionContext(problemId) : '')
                    }
                  >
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
                  {!problemId && (
                    <div className="practice-post-meta">
                      <span className="practice-chip">
                        {labels[post.category]}
                      </span>
                      <LinkedProblem {...post} />
                    </div>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <div className="practice-state" role="status">
              {keyword
                ? '검색 결과가 없습니다.'
                : problemId
                  ? '이 문제에 등록된 질문이 없습니다.'
                  : '아직 게시글이 없습니다.'}
            </div>
          )}
          <ProblemsPager
            page={page}
            pageSize={listPageSize}
            count={rows.length}
            total={total}
            onPageChange={setPage}
          />
        </>
      )}
    </section>
  );
}

export function CommunityCompose({ access }: { access: ProblemsAccess }) {
  const [search] = useSearchParams();
  const linkedProblem = search.get('problem_id') ?? '';
  const fromProblem = Boolean(
    linkedProblem && search.get('from') === 'problem',
  );
  const back = fromProblem ? questionPath(linkedProblem) : communityPath;
  const title = fromProblem ? '질문 작성' : '글쓰기';
  return (
    <>
      <header className="practice-page-heading">
        <Link className="practice-back" to={back}>
          <InterfaceIcon name="arrowLeft" size={15} />{' '}
          {fromProblem ? '문제 질문' : '커뮤니티'}
        </Link>
        <h1>{title}</h1>
      </header>
      <section className="practice-card">
        <ProblemsGate access={access} action={title}>
          {(token) => (
            <PostForm
              key={JSON.stringify([
                tokenQueryIdentity(token),
                linkedProblem,
                fromProblem,
              ])}
              token={token}
              linkedProblem={linkedProblem}
              fromProblem={fromProblem}
              back={back}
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
  fromProblem,
  back,
}: {
  token: string;
  linkedProblem: string;
  fromProblem: boolean;
  back: string;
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
      navigate(
        postPath(post.post_id) +
          (fromProblem ? questionContext(linkedProblem) : ''),
        { replace: true },
      );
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
        {!fromProblem && (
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
        )}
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
              readOnly={fromProblem}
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
        <Link className="practice-button" to={back}>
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
  const [search] = useSearchParams();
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
  const linkedProblem = query.data?.post.problem_id;
  const fromProblem = Boolean(
    linkedProblem &&
    query.data?.post.category === 'question' &&
    search.get('from') === 'problem' &&
    linkedProblem === search.get('problem_id'),
  );
  const back =
    fromProblem && linkedProblem ? questionPath(linkedProblem) : communityPath;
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
        navigate(back, { replace: true });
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
        <Link className="practice-back" to={back}>
          <InterfaceIcon name="arrowLeft" size={15} />{' '}
          {fromProblem ? '문제 질문' : '커뮤니티'}
        </Link>
        <h1>{post.title}</h1>
        <div className="practice-post-meta">
          <span className="practice-chip">{labels[post.category]}</span>
          <LinkedProblem {...post} />
        </div>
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
