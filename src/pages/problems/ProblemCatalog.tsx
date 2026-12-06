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
  requestProblems,
  type ProblemSort,
  type ProblemSummary,
} from '@/domains/practice/api';
import {
  ProblemsError,
  ProblemsLoading,
  ProblemsPager,
  ProblemsSearch,
  type ProblemsAccess,
} from './parts';
import './ProblemCatalog.css';

const pageSize = 20;
const formatNumber = new Intl.NumberFormat('ko-KR');
const sortOptions: { value: ProblemSort; label: string }[] = [
  { value: 'number', label: '번호 오름차순' },
  { value: 'latest', label: '최신 공개순' },
  { value: 'popular', label: '최근 30일 풀이 시도순' },
  { value: 'most_missed', label: '최근 30일 오답 많은 순' },
  { value: 'attempted_asc', label: '시도 인원 오름차순' },
  { value: 'attempted_desc', label: '시도 인원 내림차순' },
  { value: 'solve_rate_asc', label: '정답 비율 오름차순' },
  { value: 'solve_rate_desc', label: '정답 비율 내림차순' },
];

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

function ProblemMetadata({ problem }: { problem: ProblemSummary }) {
  const sourceLabel =
    problem.source_kind === 'contest'
      ? '대회 출제'
      : problem.source_kind === 'editor'
        ? '에디터 출제'
        : null;
  const metadata = [
    sourceLabel,
    problem.author_name && `출제 ${problem.author_name}`,
    problem.difficulty,
    problem.score_mode === 'ioi' && '부분 점수',
    problem.judging_enabled === false && '채점 준비 중',
  ].filter(Boolean);

  return metadata.length > 0 ? (
    <ul className="practice-catalog-metadata">
      {metadata.map((label, index) => (
        <li key={index}>{label}</li>
      ))}
    </ul>
  ) : null;
}

export default function ProblemCatalog({ access }: { access: ProblemsAccess }) {
  const [search, setSearch] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const catalogLocation = location.pathname + location.search;
  const random = useMutation({
    mutationFn: () => requestProblems<{ id: string }>('/problems/random'),
    onSuccess: ({ id }) =>
      navigate(problemPath(id), { state: { catalogLocation } }),
  });
  const keyword = (search.get('q') ?? '').trim().slice(0, 120);
  const pageNumber = Number(search.get('page'));
  const page =
    Number.isInteger(pageNumber) &&
    pageNumber > 0 &&
    Number.isSafeInteger(pageNumber * pageSize)
      ? Math.floor(pageNumber) - 1
      : 0;
  const sort =
    sortOptions.find(({ value }) => value === search.get('sort'))?.value ??
    'number';
  const query = useQuery({
    queryKey: [
      'practice',
      'catalog',
      tokenQueryIdentity(access.token),
      keyword,
      page,
      sort,
    ],
    queryFn: ({ signal }) =>
      listProblems(
        signal,
        page * pageSize,
        pageSize,
        keyword,
        sort,
        access.token,
      ),
  });
  const items = query.data?.items ?? [];
  const total = query.data?.total;

  return (
    <>
      <header className="practice-page-heading practice-page-heading--actions">
        <h1 id="problem-catalog-title">문제집</h1>
        <div className="practice-catalog-header-actions">
          <ProblemManagementLink access={access} />
          <button
            type="button"
            className="practice-button practice-button--compact"
            onClick={() => random.mutate()}
            disabled={random.isPending}
          >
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
        <div className="practice-catalog-toolbar">
          <span className="practice-count" aria-live="polite">
            {total !== undefined && `${formatNumber.format(total)}문제`}
          </span>
          <label className="practice-select practice-catalog-sort">
            <span className="sr-only">문제 정렬</span>
            <select
              value={sort}
              onChange={(event) => {
                const value = event.currentTarget.value;
                const next = new URLSearchParams(search);
                if (value === 'number') next.delete('sort');
                else next.set('sort', value);
                next.delete('page');
                setSearch(next);
              }}
            >
              {sortOptions.map(({ value, label }) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <ProblemsSearch
            key={keyword}
            label="제목 또는 문제 번호"
            initialValue={keyword}
            onSearch={(value) => {
              const next = new URLSearchParams(search);
              if (value) next.set('q', value);
              else next.delete('q');
              next.delete('page');
              setSearch(next);
            }}
          />
        </div>

        {query.isPending ? (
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
              {keyword
                ? '검색 조건에 맞는 문제가 없습니다.'
                : '아직 공개된 문제가 없습니다.'}
            </p>
          </div>
        ) : (
          <div className="practice-catalog-surface">
            <table className="practice-catalog-table" role="table">
              <caption className="sr-only">공개 문제 목록</caption>
              <thead role="rowgroup">
                <tr role="row">
                  <th scope="col" className="practice-catalog-number">
                    문제 번호
                  </th>
                  <th scope="col">제목</th>
                  <th scope="col" className="practice-catalog-stat">
                    시도 인원
                  </th>
                  <th scope="col" className="practice-catalog-stat">
                    정답 인원
                  </th>
                  <th
                    scope="col"
                    className="practice-catalog-stat"
                    title="정답 인원 / 시도 인원"
                  >
                    정답 비율
                  </th>
                  <th scope="col" className="practice-catalog-limit">
                    제한 시간
                  </th>
                  <th scope="col" className="practice-catalog-limit">
                    제한 메모리
                  </th>
                </tr>
              </thead>
              <tbody role="rowgroup">
                {items.map((problem) => (
                  <tr key={problem.id} role="row">
                    <td className="practice-catalog-number" role="cell">
                      <span className="practice-problem-number">
                        {problem.id}
                      </span>
                    </td>
                    <td className="practice-catalog-title" role="cell">
                      <Link
                        to={problemPath(problem.id)}
                        state={{ catalogLocation }}
                      >
                        {problem.title}
                      </Link>
                      {access.token && <ProblemSolveState problem={problem} />}
                      <ProblemMetadata problem={problem} />
                    </td>
                    <td
                      className="practice-catalog-stat practice-catalog-attempts"
                      role="cell"
                    >
                      <span
                        className="practice-catalog-mobile-label"
                        aria-hidden="true"
                      >
                        시도 인원
                      </span>
                      <strong className="practice-catalog-count">
                        <Count value={problem.attempted_count} />
                      </strong>
                    </td>
                    <td
                      className="practice-catalog-stat practice-catalog-accepted"
                      role="cell"
                    >
                      <span
                        className="practice-catalog-mobile-label"
                        aria-hidden="true"
                      >
                        정답 인원
                      </span>
                      <strong className="practice-catalog-count">
                        <Count value={problem.solved_count} />
                      </strong>
                    </td>
                    <td
                      className="practice-catalog-stat practice-catalog-rate"
                      role="cell"
                      title="정답 인원 / 시도 인원"
                    >
                      <span
                        className="practice-catalog-mobile-label"
                        aria-hidden="true"
                      >
                        정답 비율
                      </span>
                      <strong className="practice-catalog-count">
                        {problem.attempted_count && problem.solved_count != null
                          ? `${((problem.solved_count / problem.attempted_count) * 100).toLocaleString('ko-KR', { maximumFractionDigits: 1 })}%`
                          : '—'}
                      </strong>
                    </td>
                    <td
                      className="practice-catalog-limit practice-catalog-time"
                      role="cell"
                    >
                      <span
                        className="practice-catalog-mobile-label"
                        aria-hidden="true"
                      >
                        제한 시간
                      </span>
                      {formatNumber.format(problem.time_limit_ms / 1000)}초
                    </td>
                    <td
                      className="practice-catalog-limit practice-catalog-memory"
                      role="cell"
                    >
                      <span
                        className="practice-catalog-mobile-label"
                        aria-hidden="true"
                      >
                        제한 메모리
                      </span>
                      {formatNumber.format(problem.memory_limit_mb)} MB
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {query.data && (
          <ProblemsPager
            page={page}
            pageSize={pageSize}
            count={items.length}
            total={total}
            onPageChange={(nextPage) => {
              const next = new URLSearchParams(search);
              if (nextPage > 0) next.set('page', String(nextPage + 1));
              else next.delete('page');
              setSearch(next);
            }}
          />
        )}
      </section>
    </>
  );
}
