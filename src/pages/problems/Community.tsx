import AccountHandle from '@/components/common/AccountHandle';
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
  type CommunityScope,
  type CommunityPost,
  type QuestionType,
} from '@/domains/practice/api';
import { MessageSquareText, CircleHelp } from 'lucide-react';
import ProblemNumberField from '@/components/problem/ProblemNumberField';
import PostFields from './PostFields';
import Select from '@/shared/ui/Select';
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
const questionTypes: { value: QuestionType; label: string }[] = [
  { value: 'question', label: '질문' },
  { value: 'statement_error', label: '지문 오류' },
  { value: 'judge_error', label: '채점 오류' },
  { value: 'translation_error', label: '번역 오류' },
  { value: 'other', label: '기타' },
];

function questionLabel(post: CommunityPost) {
  return (
    questionTypes.find((item) => item.value === post.question_type)?.label ??
    '질문'
  );
}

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

const scopes = [
  { scope: 'all', label: '전체 글' },
  { scope: 'mine', label: '내가 쓴 글' },
  { scope: 'commented', label: '댓글 단 글' },
] as const;
function communityScope(search: URLSearchParams) {
  return scopes.find((item) => item.scope === search.get('scope')) ?? scopes[0];
}
function scopeSearch(scope: CommunityScope) {
  return scope === 'all' ? '' : '?scope=' + scope;
}

export function CommunityIndex({ access }: { access: ProblemsAccess }) {
  const [search] = useSearchParams();
  const { scope, label } = communityScope(search);
  const posts = <PostList key={scope} access={access} scope={scope} />;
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
      <section className="practice-card">
        <nav className="practice-inner-nav" aria-label="커뮤니티 보기">
          {scopes.map((item) => (
            <Link
              key={item.scope}
              to={communityPath + scopeSearch(item.scope)}
              aria-current={scope === item.scope ? 'page' : undefined}
            >
              {item.label}
            </Link>
          ))}
        </nav>
        {scope === 'all' ? (
          posts
        ) : (
          <ProblemsGate access={access} action={label + ' 보기'}>
            {() => posts}
          </ProblemsGate>
        )}
      </section>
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
  const [search] = useSearchParams();
  const navigate = useNavigate();
  const postId = search.get('post_id');
  const canWrite = Boolean(
    access.token && !access.pending && !access.error && access.profile?.handle,
  );
  if (postId)
    return (
      <ThreadContent
        key={problemId + ':' + postId + ':' + tokenQueryIdentity(access.token)}
        postId={postId}
        access={access}
        embeddedProblemId={problemId}
      />
    );
  if (search.get('compose') === '1' && canWrite) {
    return (
      <section className="practice-card practice-question-compose">
        <header className="practice-section-heading">
          <h2>질문 작성</h2>
        </header>
        <PostForm
          token={access.token!}
          linkedProblem={problemId}
          fromProblem
          back={questionPath(problemId)}
          onSaved={(post) =>
            navigate(
              questionPath(problemId) +
                '&post_id=' +
                encodeURIComponent(post.post_id),
              { replace: true },
            )
          }
        />
      </section>
    );
  }
  return <PostList access={access} problemId={problemId} key={problemId} />;
}

function PostList({
  scope = 'all',
  access,
  problemId,
}: {
  access: ProblemsAccess;
  problemId?: string;
  scope?: CommunityScope;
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
      scope,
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
        scope,
      ),
    staleTime: 0,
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
      className={problemId ? 'practice-card' : undefined}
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
            <Select
              aria-label="게시판 분류"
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
            </Select>
          </label>
        )}
        {problemId &&
          (access.token &&
          !access.pending &&
          !access.error &&
          access.profile?.handle ? (
            <Link
              className="practice-button practice-button--primary ml-auto"
              to={questionPath(problemId) + '&compose=1'}
            >
              질문 작성
            </Link>
          ) : (
            <button
              type="button"
              className="practice-button ml-auto"
              disabled
              title="로그인한 뒤 질문을 작성할 수 있습니다."
            >
              질문 작성
            </button>
          ))}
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
                  <div className="practice-post-link solver-link-card">
                    <Link
                      className="practice-post-title solver-card-link"
                      to={
                        problemId
                          ? questionPath(problemId) +
                            '&post_id=' +
                            encodeURIComponent(post.post_id)
                          : postPath(post.post_id) + scopeSearch(scope)
                      }
                    >
                      {post.title}
                      <span
                        className="practice-comment-count"
                        aria-label={`댓글 ${post.comment_count}개`}
                      >
                        {post.comment_count}
                      </span>
                    </Link>
                    <span className="practice-post-meta">
                      {problemId && (
                        <span className="practice-chip">
                          {questionLabel(post)}
                        </span>
                      )}
                      <span>
                        <AccountHandle user={post} handle={post.author_handle}>
                          @{post.author_handle}
                        </AccountHandle>
                      </span>
                      <ProblemsDate value={post.created_at} />
                    </span>
                  </div>
                  {!problemId && (
                    <div className="practice-post-meta">
                      <span className="practice-chip">
                        {post.category === 'question'
                          ? questionLabel(post)
                          : labels[post.category]}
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
                  : scope === 'mine'
                    ? '작성한 글이 없습니다.'
                    : scope === 'commented'
                      ? '댓글을 단 글이 없습니다.'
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
  onSaved,
}: {
  token: string;
  linkedProblem: string;
  fromProblem: boolean;
  back: string;
  onSaved?: (post: CommunityPost) => void;
}) {
  const [category, setCategory] = useState<CommunityCategory>(
    linkedProblem ? 'question' : 'general',
  );
  const [problemId, setProblemId] = useState(linkedProblem);
  const [questionType, setQuestionType] = useState<QuestionType>('question');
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
        question_type: category === 'question' ? questionType : null,
        problem_id:
          category === 'question'
            ? (fromProblem ? linkedProblem : problemId.trim()) || undefined
            : undefined,
      }),
    onSuccess: (post) => {
      void client.invalidateQueries({ queryKey: ['practice', 'community'] });
      if (onSaved) {
        onSaved(post);
        return;
      }
      navigate(
        postPath(post.post_id) +
          (fromProblem ? questionContext(linkedProblem) : ''),
        { replace: true },
      );
    },
  });

  return (
    <form
      className="practice-form practice-composer post-editor"
      onSubmit={(event) => {
        event.preventDefault();
        if (!mutation.isPending && title.trim() && body.trim())
          mutation.mutate();
      }}
    >
      <div className="post-options">
        {!fromProblem && (
          <fieldset className="post-category" disabled={mutation.isPending}>
            <legend className="sr-only">분류</legend>
            {(['general', 'question'] as const).map((kind) => {
              const Icon = kind === 'general' ? MessageSquareText : CircleHelp;
              return (
                <label key={kind}>
                  <input
                    type="radio"
                    className="sr-only"
                    name="category"
                    value={kind}
                    checked={category === kind}
                    onChange={() => setCategory(kind)}
                  />
                  <Icon size={17} aria-hidden="true" />
                  {labels[kind]}
                </label>
              );
            })}
          </fieldset>
        )}
        {category === 'question' && !fromProblem && (
          <ProblemNumberField
            value={problemId}
            onChange={setProblemId}
            disabled={mutation.isPending}
          />
        )}
        {category === 'question' && (
          <label className="practice-field">
            <span>질문 유형</span>
            <Select
              aria-label="질문 유형"
              disabled={mutation.isPending}
              value={questionType}
              required
              onChange={(event) => {
                const value = questionTypes.find(
                  (item) => item.value === event.currentTarget.value,
                )?.value;
                if (value) setQuestionType(value);
              }}
            >
              {questionTypes.map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </Select>
          </label>
        )}
      </div>
      <PostFields
        title={title}
        body={body}
        setTitle={setTitle}
        setBody={setBody}
        disabled={mutation.isPending}
        titleLimit={150}
      />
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
  embeddedProblemId,
}: {
  postId: string;
  access: ProblemsAccess;
  embeddedProblemId?: string;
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
  const back = embeddedProblemId
    ? questionPath(embeddedProblemId)
    : fromProblem && linkedProblem
      ? questionPath(linkedProblem)
      : communityPath + scopeSearch(communityScope(search).scope);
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
  if (
    embeddedProblemId &&
    (post.problem_id !== embeddedProblemId || post.category !== 'question')
  ) {
    return (
      <section className="practice-card practice-state">
        <p>이 문제에 등록된 질문이 아닙니다.</p>
        <Link to={back}>질문 목록으로 돌아가기</Link>
      </section>
    );
  }

  return (
    <>
      {dialog}
      <header
        className={
          embeddedProblemId
            ? 'practice-question-heading'
            : 'practice-page-heading'
        }
      >
        <Link className="practice-back" to={back}>
          <InterfaceIcon name="arrowLeft" size={15} />{' '}
          {embeddedProblemId
            ? '질문 목록'
            : fromProblem
              ? '문제 질문'
              : '커뮤니티'}
        </Link>
        <h1>{post.title}</h1>
        <div className="practice-post-meta">
          <span className="practice-chip">
            {post.category === 'question'
              ? questionLabel(post)
              : labels[post.category]}
          </span>
          {!embeddedProblemId && !fromProblem && <LinkedProblem {...post} />}
        </div>
        <div className="practice-post-meta">
          <strong>
            <AccountHandle user={post} handle={post.author_handle}>
              @{post.author_handle}
            </AccountHandle>
          </strong>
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
                  <strong>
                    <AccountHandle
                      user={comment}
                      handle={comment.author_handle}
                    >
                      @{comment.author_handle}
                    </AccountHandle>
                  </strong>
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
