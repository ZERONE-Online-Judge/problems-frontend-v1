import { useEffect, useTransition } from 'react';
import Select from '@/shared/ui/Select';
import {
  catalogPageSizes,
  useCatalogPageSize,
} from '@/domains/practice/useCatalogPageSize';
import { parseProblemsPage } from '@/domains/practice/submissionPagination';
import { useMutation, useQuery } from '@tanstack/react-query';
import { tokenQueryIdentity } from '@/domains/identityAccess/queryIdentity';
import ProblemSolveState from '@/components/problem/ProblemSolveState';
import ProblemManagementLink from '@/components/problem/ProblemManagementLink';
import {
  Link,
  useLocation,
  useNavigate,
  useSearchParams,
} from 'react-router-dom';
import {
  listProblems,
  problemPath,
  randomProblem,
  type ProblemSort,
  type ProblemSummary,
} from '@/domains/practice/api';
import {
  ProblemsError,
  ProblemsGate,
  ProblemsLoading,
  ProblemsPager,
  type ProblemsAccess,
} from './parts';
import { Shuffle } from 'lucide-react';
import { useBookmarks } from './useBookmarks';
import { Controls, Mark } from './CatalogViews';
import { ProblemTier } from '@/components/problem/ProblemTier';
import { formatProblemNumber } from '@/domains/practice/problemNumber';
import './ProblemCatalog.css';

const formatNumber = new Intl.NumberFormat('ko-KR');
const quickOrders: { value: ProblemSort; label: string; title: string }[] = [
  { value: 'number', label: '전체', title: '문제 번호순' },
  { value: 'latest', label: '최근 공개', title: '최근에 공개된 문제부터' },
  { value: 'popular', label: '인기 문제', title: '최근 30일 제출이 많은 순' },
  {
    value: 'most_missed',
    label: '오답 많은 문제',
    title: '최근 30일 정답 외 판정이 많은 순',
  },
];
const sortOptions: { value: ProblemSort; label: string }[] = [
  { value: 'number', label: '번호 오름차순' },
  { value: 'submissions_desc', label: '제출 많은 순' },
  { value: 'acceptance_rate_asc', label: '정답 비율 낮은 순' },
  { value: 'acceptance_rate_desc', label: '정답 비율 높은 순' },
  { value: 'solved_desc', label: '맞힌 사람 많은 순' },
  { value: 'attempted_asc', label: '시도 인원 오름차순' },
  { value: 'attempted_desc', label: '시도 인원 내림차순' },
  { value: 'solve_rate_asc', label: '인원별 해결률 오름차순' },
  { value: 'solve_rate_desc', label: '인원별 해결률 내림차순' },
];

const orders = [...quickOrders, ...sortOptions];

function Count({ value }: { value?: number | null }) {
  return value == null ? (
    <>
      <span aria-hidden="true">—</span>
      <span className="sr-only">집계 정보 없음</span>
    </>
  ) : (
    formatNumber.format(value)
  );
}

function ProblemBadges({ problem }: { problem: ProblemSummary }) {
  return (
    <>
      {problem.score_mode === 'ioi' && (
        <span className="catalog-badge catalog-badge-score">부분점수</span>
      )}
      {problem.interactive && (
        <span className="catalog-badge catalog-badge-interactive">
          인터랙티브
        </span>
      )}
      {problem.judging_enabled === false && (
        <span className="catalog-badge">채점 준비 중</span>
      )}
    </>
  );
}

export default function ProblemCatalog({ access }: { access: ProblemsAccess }) {
  const token = access.profile?.handle ? access.token : undefined;
  return (
    <Catalog key={tokenQueryIdentity(token)} access={access} token={token} />
  );
}

function Catalog({
  access,
  token,
}: {
  access: ProblemsAccess;
  token?: string;
}) {
  const [search, setSearch] = useSearchParams();
  const { pageSize, setPageSize, status, retry, load } =
    useCatalogPageSize(token);
  // Settings change synchronously, while the router transitions to the new page.
  // Do not fetch the old page number with the new size.
  const [changingPage, startPageChange] = useTransition();
  const loadingSize = access.pending || status === 'loading' || changingPage;
  const settingsError =
    status === 'loadError' || status === 'conflict' || status === 'error';
  const bookmarks = useBookmarks(token);
  const filter = search.get('state') || '';
  const markedOnly = filter === 'marked';
  const needsAccount =
    markedOnly &&
    (access.pending ||
      !!access.error ||
      !access.token ||
      !access.profile?.handle);
  const state =
    markedOnly ||
    (access.token &&
      ['solved', 'unsolved', 'attempted', 'unsubmitted'].includes(filter))
      ? filter
      : '';
  const location = useLocation();
  const navigate = useNavigate();
  const catalogLocation = location.pathname + location.search;
  const algorithms = [
    ...new Set((search.get('algorithm') ?? '').split(',').filter(Boolean)),
  ];
  const anyAlgorithm = search.get('algorithm_match') === 'any';
  const random = useMutation({
    mutationFn: () => randomProblem(algorithms, anyAlgorithm),
    onSuccess: ({ id }) =>
      navigate(problemPath(id), { state: { catalogLocation } }),
  });
  const keyword = (search.get('q') ?? '').trim().slice(0, 120);
  const page = parseProblemsPage(search.get('page'));

  function changePage(nextPage: number, replace = false) {
    const next = new URLSearchParams(search);
    if (nextPage > 0) next.set('page', String(nextPage + 1));
    else next.delete('page');
    setSearch(next, { replace });
  }
  const sort =
    orders.find(({ value }) => value === search.get('sort'))?.value ?? 'number';
  const query = useQuery({
    queryKey: [
      'practice',
      'catalog',
      tokenQueryIdentity(access.token),
      state,
      keyword,
      algorithms,
      anyAlgorithm,
      page,
      pageSize,
      sort,
    ],
    enabled: !needsAccount && !loadingSize,
    staleTime: markedOnly ? 0 : undefined,
    queryFn: ({ signal }) =>
      listProblems(
        signal,
        page * pageSize,
        pageSize,
        keyword,
        sort,
        access.token,
        state,
        algorithms,
        anyAlgorithm,
      ),
  });
  const items = query.data?.items ?? [];
  const total = needsAccount ? undefined : query.data?.total;
  useEffect(() => {
    if (
      loadingSize ||
      total == null ||
      page === 0 ||
      page * pageSize < total ||
      query.isFetching
    )
      return;
    const next = new URLSearchParams(search);
    const last = Math.ceil(total / pageSize);
    if (last > 1) next.set('page', String(last));
    else next.delete('page');
    setSearch(next, { replace: true });
  }, [loadingSize, total, page, pageSize, query.isFetching, search, setSearch]);

  return (
    <>
      <header className="practice-page-heading practice-page-heading--actions">
        <div className="practice-heading-group">
          <h1 id="problem-catalog-title">문제 목록</h1>
          <span className="practice-count" aria-live="polite">
            {total != null && (
              <>
                {formatNumber.format(total)}
                <span className="catalog-count-unit">문제</span>
              </>
            )}
          </span>
        </div>
        <div className="practice-catalog-header-actions">
          <ProblemManagementLink access={access} />
          <button
            type="button"
            className="practice-button practice-button--compact"
            onClick={() => random.mutate()}
            disabled={random.isPending}
          >
            <Shuffle size={17} />
            {random.isPending ? '고르는 중' : '랜덤 문제'}
          </button>
        </div>
      </header>
      {random.isError && (
        <ProblemsError
          error={random.error}
          message="랜덤 문제를 열지 못했습니다"
        />
      )}

      <section
        className="practice-catalog"
        aria-labelledby="problem-catalog-title"
      >
        {bookmarks.error && (
          <p role="alert">
            북마크를 처리하지 못했습니다. 잠시 후 다시 시도하세요.
          </p>
        )}
        <Controls
          {...{
            search,
            setSearch,
            sort,
            quickOrders,
            sortOptions,
            algorithms,
            anyAlgorithm,
          }}
          signedIn={!!access.token && !markedOnly}
        />
        {needsAccount ? (
          <div className="practice-card">
            <ProblemsGate access={access} action="북마크 보기">
              {() => null}
            </ProblemsGate>
          </div>
        ) : loadingSize || query.isPending ? (
          <div className="practice-card">
            <ProblemsLoading>문제 목록을 불러오는 중입니다.</ProblemsLoading>
          </div>
        ) : query.isError ? (
          <div className="practice-card">
            <ProblemsError
              error={query.error}
              message="문제 목록을 불러오지 못했습니다"
              onRetry={() => void query.refetch()}
            />
          </div>
        ) : items.length === 0 ? (
          <div className="practice-state practice-card" role="status">
            <p>
              {markedOnly && !keyword && !algorithms.length
                ? '북마크한 문제가 없습니다.'
                : keyword || state || algorithms.length
                  ? '검색 조건에 맞는 문제가 없습니다.'
                  : '아직 공개된 문제가 없습니다.'}
            </p>
          </div>
        ) : (
          <div className="practice-catalog-surface">
            <table
              className="practice-catalog-table"
              aria-label={markedOnly ? '북마크' : '문제 목록'}
            >
              <thead>
                <tr>
                  <th scope="col" className="col-number">
                    번호
                  </th>
                  <th scope="col">제목</th>
                  {access.token && (
                    <th scope="col" className="col-state">
                      내 풀이
                    </th>
                  )}
                  <th scope="col" className="col-stat col-count">
                    제출 수
                  </th>
                  <th scope="col" className="col-stat col-count">
                    정답 수
                  </th>
                  <th scope="col" className="col-stat">
                    맞힌 사람
                  </th>
                  <th
                    scope="col"
                    className="col-stat"
                    title="정답 제출 수 ÷ 유효 제출 수"
                  >
                    정답 비율
                  </th>
                  <th scope="col" className="col-stat col-limit">
                    시간 제한
                  </th>
                  <th scope="col" className="col-stat col-limit">
                    메모리 제한
                  </th>
                  {access.token && (
                    <th scope="col" className="col-save">
                      <span className="sr-only">북마크</span>
                    </th>
                  )}
                </tr>
              </thead>
              <tbody>
                {items.map((problem) => (
                  <tr key={problem.id}>
                    <td className="col-number">
                      {formatProblemNumber(problem.id)}
                    </td>
                    <td className="practice-catalog-title">
                      <div className="practice-catalog-heading">
                        <ProblemTier value={problem.difficulty} />
                        <div>
                          <Link
                            to={problemPath(problem.id)}
                            state={{ catalogLocation }}
                          >
                            {problem.title}
                          </Link>
                          <ProblemBadges problem={problem} />
                        </div>
                      </div>
                      {problem.source_label && (
                        <span
                          className="practice-catalog-source"
                          title={problem.source_label}
                        >
                          {problem.source_label}
                        </span>
                      )}
                    </td>
                    {access.token && (
                      <td className="col-state">
                        <ProblemSolveState problem={problem} />
                      </td>
                    )}
                    <td className="col-stat col-count" data-label="제출 수">
                      <Count value={problem.submission_count} />
                    </td>
                    <td className="col-stat col-count" data-label="정답 수">
                      <Count value={problem.accepted_count} />
                    </td>
                    <td className="col-stat" data-label="맞힌 사람">
                      <Count value={problem.solved_count} />
                    </td>
                    <td
                      className={
                        problem.acceptance_rate == null
                          ? 'col-stat'
                          : 'col-stat col-rate'
                      }
                      data-label="정답 비율"
                    >
                      {problem.acceptance_rate == null
                        ? '—'
                        : problem.acceptance_rate.toFixed(2) + '%'}
                    </td>
                    <td className="col-stat col-limit">
                      {formatNumber.format(problem.time_limit_ms / 1000)}초
                    </td>
                    <td className="col-stat col-limit">
                      {formatNumber.format(problem.memory_limit_mb)} MB
                    </td>
                    {access.token && (
                      <td className="col-save">
                        <Mark bookmarks={bookmarks} problem={problem} />
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {settingsError && (
          <p role="alert" className="practice-sync-warning">
            {status === 'conflict'
              ? '다른 화면에서 페이지당 문제 수가 변경됐습니다.'
              : status === 'loadError'
                ? '페이지당 문제 수를 불러오지 못했습니다.'
                : '페이지당 문제 수를 저장하지 못했습니다.'}
            <button type="button" onClick={status === 'error' ? retry : load}>
              {status === 'conflict' ? '서버 설정 불러오기' : '다시 시도'}
            </button>
          </p>
        )}
        {!needsAccount && !loadingSize && query.data && (
          <div className="practice-catalog-footer">
            <ProblemsPager
              showPageCount
              page={page}
              pageSize={pageSize}
              count={items.length}
              total={total}
              onPageChange={changePage}
            />
            <label className="practice-catalog-page-size">
              페이지당 문제 수
              <Select
                aria-label="페이지당 문제 수"
                value={pageSize}
                disabled={status === 'loadError' || status === 'conflict'}
                onChange={(event) => {
                  const size = Number(event.currentTarget.value);
                  const nextPage = Math.floor((page * pageSize) / size);
                  setPageSize(size);
                  if (nextPage !== page)
                    startPageChange(() => changePage(nextPage, true));
                }}
              >
                {catalogPageSizes.map((size) => (
                  <option value={size} key={size}>
                    {size}개
                  </option>
                ))}
              </Select>
            </label>
          </div>
        )}
      </section>
    </>
  );
}
