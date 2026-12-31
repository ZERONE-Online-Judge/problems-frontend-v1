import CommunityGuide from './CommunityGuide';
import { useSeenPosts } from '@/domains/practice/communitySeen';
import AccountHandle, {
  PreviewAvatar,
} from '@/components/common/AccountHandle';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import {
  Link,
  useLocation,
  useNavigate,
  useParams,
  useSearchParams,
} from 'react-router-dom';
import InterfaceIcon from '@/components/common/InterfaceIcon';
import { tokenQueryIdentity } from '@/domains/identityAccess/queryIdentity';
import {
  addCommunityPost,
  changeCommunityPin,
  type PinAction,
  getCommunityPost,
  getCommentPosition,
  type CommentPosition,
  listCommunityPosts,
  postPath,
  problemPath,
  type CommunityCategory,
  type CommentSort,
  type CommunityScope,
  type CommunityPost,
  type QuestionType,
} from '@/domains/practice/api';
import {
  CircleCheck,
  Clock3,
  LockKeyhole,
  MessageSquareText,
  Pin,
  PinOff,
  ArrowUp,
  ArrowDown,
  CircleHelp,
  ArrowUpRight,
  MessageCircle,
  ThumbsUp,
  Paperclip,
  Bookmark,
} from 'lucide-react';
import ProblemNumberField from '@/components/problem/ProblemNumberField';
import PostFields from './PostFields';
import Select from '@/shared/ui/Select';
import SubmissionTime from '@/components/problem/SubmissionTime';
import { FilePicker, MediaAccess } from './BoardMedia';
import { PostingRestrictions } from './CommunityModeration';
import Discussion from './Discussion';
import './Discussion.css';
import {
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
  const number = problem_id.padStart(5, '0');
  if (problem_title === null)
    return <span className="practice-muted">문제 {number}</span>;
  const title = problem_title?.trim();
  return (
    <Link
      className="board-problem"
      to={problemPath(problem_id)}
      aria-label={'문제 ' + number + ' ' + (title ?? '') + '로 이동'}
    >
      <b>{number}</b>
      {title && <span>{title}</span>}
      <ArrowUpRight size={15} aria-hidden />
    </Link>
  );
}

function Topic({
  post,
  embedded = false,
}: {
  post: CommunityPost;
  embedded?: boolean;
}) {
  return (
    <div className="board-topic">
      {post.hidden && (
        <span className="board-pin">
          <LockKeyhole size={14} aria-hidden />
          비공개
        </span>
      )}
      {post.pinned && (
        <span className="board-pin">
          <Pin size={14} aria-hidden />
          상단 고정
        </span>
      )}
      <span className="board-category">
        {post.category === 'question'
          ? questionLabel(post)
          : labels[post.category]}
      </span>
      {post.category === 'question' && post.question_status && (
        <span
          className="board-question-status"
          data-status={post.question_status}
        >
          {post.question_status === 'resolved' ? (
            <>
              <CircleCheck size={14} aria-hidden />
              해결 완료
            </>
          ) : (
            <>
              <Clock3 size={14} aria-hidden />
              해결중
            </>
          )}
        </span>
      )}
      {!embedded && <LinkedProblem {...post} />}
    </div>
  );
}

const scopes = [
  { scope: 'all', label: '전체 글' },
  { scope: 'mine', label: '내가 쓴 글' },
  { scope: 'commented', label: '댓글 단 글' },
  { scope: 'bookmarked', label: '북마크' },
  { scope: 'hidden', label: '비공개 글' },
] as const;
function communityScope(search: URLSearchParams) {
  return scopes.find((item) => item.scope === search.get('scope')) ?? scopes[0];
}
function scopeSearch(scope: CommunityScope) {
  return scope === 'all' ? '' : '?scope=' + scope;
}

export function CommunityIndex({ access }: { access: ProblemsAccess }) {
  const [search] = useSearchParams();
  const operator =
    access.token &&
    !access.pending &&
    !access.error &&
    access.profile?.handle &&
    (access.profile.can_manage_community || access.profile.is_service_master);
  const { scope, label } = communityScope(search);
  const posts = <PostList key={scope} access={access} scope={scope} />;
  return (
    <>
      <header className="practice-page-heading practice-page-heading--actions">
        <div>
          <h1>커뮤니티</h1>
          <p>문제 질문과 풀이 경험을 나눕니다.</p>
        </div>
        <div className="board-moderation">
          {operator && access.token && (
            <PostingRestrictions token={access.token} />
          )}
          <Link
            className="practice-button practice-button--primary"
            to={communityPath + '/new'}
          >
            글쓰기
          </Link>
        </div>
      </header>
      <section className="practice-card">
        <nav className="practice-inner-nav" aria-label="커뮤니티 보기">
          {scopes
            .filter((item) => item.scope !== 'hidden' || operator)
            .map((item) => (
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
          admin={Boolean(access.profile?.is_service_master)}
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
  useSeenPosts(
    access.token,
    !problemId && !query.isError
      ? (query.data?.items.map((post) => post.post_id) ?? [])
      : [],
  );
  const client = useQueryClient();
  const admin =
    access.profile?.is_service_master && access.profile.handle && access.token;
  const reorder = scope === 'all' && !activeCategory && !keyword;
  const pin = useMutation({
    mutationFn: ({ id, action }: { id: string; action: PinAction }) =>
      changeCommunityPin(access.token!, id, action),
    onSuccess: async (_, { id, action }) => {
      if (action === 'pin') setPage(0);
      await Promise.all([
        client.invalidateQueries({ queryKey: ['practice', 'community'] }),
        client.invalidateQueries({ queryKey: ['practice', 'thread', id] }),
      ]);
    },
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
                <li
                  className={
                    'practice-post-row' + (post.pinned ? ' is-pinned' : '')
                  }
                  key={post.post_id}
                >
                  <Topic post={post} embedded={Boolean(problemId)} />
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
                    </Link>
                    <div className="practice-post-meta">
                      {post.author_handle && post.author_handle !== 'admin' && (
                        <PreviewAvatar
                          className="solver-avatar"
                          handle={post.author_handle}
                          profile={post}
                        />
                      )}
                      <AccountHandle user={post} handle={post.author_handle}>
                        @{post.author_handle}
                      </AccountHandle>
                      <SubmissionTime
                        value={post.created_at}
                        label="작성 시간"
                      />
                      {post.edited_at && <span>수정됨</span>}
                      <span className="board-totals">
                        {post.bookmarked && (
                          <Bookmark
                            size={14}
                            fill="currentColor"
                            aria-label="북마크한 글"
                          />
                        )}
                        {!!post.attachment_count && (
                          <Paperclip size={14} aria-label="첨부파일 있음" />
                        )}
                        <span
                          aria-label={'좋아요 ' + (post.like_count ?? 0) + '개'}
                        >
                          <ThumbsUp size={14} aria-hidden />
                          {post.like_count ?? 0}
                        </span>
                        <span aria-label={'댓글 ' + post.comment_count + '개'}>
                          <MessageCircle size={14} aria-hidden />
                          {post.comment_count}
                        </span>
                      </span>
                    </div>
                  </div>
                  {admin && (
                    <div
                      className="board-pin-actions"
                      role="group"
                      aria-label={post.title + ' 고정 관리'}
                    >
                      {post.pinned && reorder && (
                        <>
                          <button
                            type="button"
                            aria-label="위로 이동"
                            title="위로 이동"
                            disabled={!post.can_move_up || pin.isPending}
                            onClick={() =>
                              pin.mutate({ id: post.post_id, action: 'up' })
                            }
                          >
                            <ArrowUp size={16} />
                          </button>
                          <button
                            type="button"
                            aria-label="아래로 이동"
                            title="아래로 이동"
                            disabled={!post.can_move_down || pin.isPending}
                            onClick={() =>
                              pin.mutate({ id: post.post_id, action: 'down' })
                            }
                          >
                            <ArrowDown size={16} />
                          </button>
                        </>
                      )}
                      <button
                        type="button"
                        disabled={pin.isPending}
                        onClick={() =>
                          pin.mutate({
                            id: post.post_id,
                            action: post.pinned ? 'unpin' : 'pin',
                          })
                        }
                      >
                        {post.pinned ? (
                          <>
                            <PinOff size={15} />
                            고정 해제
                          </>
                        ) : (
                          <>
                            <Pin size={15} />
                            상단 고정
                          </>
                        )}
                      </button>
                      {pin.isError && pin.variables.id === post.post_id && (
                        <span role="alert">변경하지 못했습니다.</span>
                      )}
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
                      : scope === 'bookmarked'
                        ? '북마크한 글이 없습니다.'
                        : scope === 'hidden'
                          ? '비공개 글이 없습니다.'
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
              admin={Boolean(access.profile?.is_service_master)}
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

function PostForm(props: Parameters<typeof PostFieldsForm>[0]) {
  const navigate = useNavigate();
  return (
    <CommunityGuide
      posting
      token={props.token}
      leave={() => navigate(props.back, { replace: true })}
    >
      <PostFieldsForm {...props} />
    </CommunityGuide>
  );
}

function PostFieldsForm({
  admin,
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
  admin: boolean;
  onSaved?: (post: CommunityPost) => void;
}) {
  const [category, setCategory] = useState<CommunityCategory>(
    linkedProblem ? 'question' : 'general',
  );
  const [problemId, setProblemId] = useState(linkedProblem);
  const [questionType, setQuestionType] = useState<QuestionType>('question');
  const [pinned, setPinned] = useState(false);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [files, setFiles] = useState<File[]>([]);
  const client = useQueryClient();
  const navigate = useNavigate();
  const mutation = useMutation({
    mutationFn: () =>
      addCommunityPost(
        token,
        {
          pinned: admin && pinned,
          body: body.trim(),
          title: title.trim(),
          category,
          question_type: category === 'question' ? questionType : null,
          problem_id:
            category === 'question'
              ? (fromProblem ? linkedProblem : problemId.trim()) || undefined
              : undefined,
        },
        files,
      ),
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
      {admin && (
        <label className="board-pin-check">
          <input
            type="checkbox"
            checked={pinned}
            disabled={mutation.isPending}
            onChange={(e) => setPinned(e.target.checked)}
          />{' '}
          커뮤니티 상단에 고정
        </label>
      )}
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
      <FilePicker
        files={files}
        setFiles={setFiles}
        disabled={mutation.isPending}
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
  const { hash } = useLocation();
  const target = /^#comment-([0-9a-f]{32})$/.exec(hash)?.[1];
  const locate = Boolean(
    target &&
    access.token &&
    (access.profile?.can_manage_community || access.profile?.is_service_master),
  );
  const position = useQuery({
    queryKey: [
      'practice',
      'comment-position',
      postId,
      target,
      tokenQueryIdentity(access.token),
    ],
    enabled: locate,
    retry: false,
    staleTime: 0,
    refetchOnWindowFocus: false,
    queryFn: ({ signal }) =>
      getCommentPosition(postId, target!, access.token!, signal),
  });
  if (locate && position.isPending)
    return <ProblemsLoading>댓글을 찾고 있습니다.</ProblemsLoading>;
  return (
    <ThreadContent
      key={
        postId + hash + ':' + tokenQueryIdentity(access.token) + ':' + locate
      }
      position={locate ? position.data : undefined}
      postId={postId}
      access={access}
    />
  );
}

function ThreadContent({
  postId,
  access,
  embeddedProblemId,
  position,
}: {
  postId: string;
  access: ProblemsAccess;
  embeddedProblemId?: string;
  position?: CommentPosition;
}) {
  const [page, setPage] = useState(
    Math.floor((position?.comment_index ?? 0) / commentPageSize),
  );
  const [search] = useSearchParams();
  const [sort, setSort] = useState<CommentSort>('latest');
  const threadKey = ['practice', 'thread', postId];
  const query = useQuery({
    queryKey: [...threadKey, tokenQueryIdentity(access.token), page, sort],
    staleTime: 0,
    queryFn: ({ signal }) =>
      getCommunityPost(
        postId,
        signal,
        page * commentPageSize,
        commentPageSize,
        access.token,
        sort,
      ),
    placeholderData: undefined,
  });
  const linkedProblem = query.data?.post.problem_id;
  useSeenPosts(
    access.token,
    !embeddedProblemId && !query.isError && query.data
      ? [query.data.post.post_id]
      : [],
  );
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
    <div className="board-container">
      <Link className="practice-back" to={back}>
        <InterfaceIcon name="arrowLeft" size={15} />
        {embeddedProblemId
          ? '질문 목록'
          : fromProblem
            ? '문제 질문'
            : '커뮤니티'}
      </Link>
      <MediaAccess token={post.hidden ? access.token : undefined}>
        <Discussion
          templates={query.data.reason_templates}
          position={position}
          post={post}
          comments={comments}
          access={access}
          back={back}
          topic={<Topic post={post} embedded={Boolean(embeddedProblemId)} />}
          sort={sort}
          onSort={(value) => {
            setSort(value);
            setPage(0);
          }}
          onRootDeleted={() => {
            if (page && comments.length === 1) setPage(page - 1);
          }}
          pager={
            <ProblemsPager
              page={page}
              pageSize={commentPageSize}
              count={comments.length}
              total={total}
              onPageChange={setPage}
            />
          }
        />
      </MediaAccess>
    </div>
  );
}
