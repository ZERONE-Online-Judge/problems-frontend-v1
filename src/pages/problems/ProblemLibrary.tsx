import SubmissionRejudge, { ProblemRejudge } from '@/components/problem/SubmissionRejudge';
import SubmissionTime from '@/components/problem/SubmissionTime';
import Select from '@/shared/ui/Select';
import AccountHandle, {
  ProfileDialog,
} from '@/components/common/AccountHandle';
import {
  keepPreviousData,
  skipToken,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { useEffect, useRef, useState, type RefObject } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import InterfaceIcon from '@/components/common/InterfaceIcon';
import PracticeSubmissionResult from '@/components/problem/PracticeSubmissionResult';
import SubmissionSharing from '@/components/problem/SubmissionSharing';
import SubmissionFilters from '@/components/problem/SubmissionFilters';
import SubmissionSourceAction, {
  SubmissionSourceModal,
} from '@/components/problem/SubmissionSourceAction';
import { tokenQueryIdentity } from '@/domains/identityAccess/queryIdentity';
import {
  listPracticeSubmissions,
  listProblemSubmissions,
  type PracticeSubmission,
  type ProblemsAccount,
  problemPath,
} from '@/domains/practice/api';
import {
  isPracticeSubmissionPending,
  practiceSubmissionPollInterval,
} from '@/domains/practice/submissionStatus';
import {
  readSubmissionFilters,
  submissionFiltersSearch,
} from '@/domains/practice/submissionFilters';
import { sourceLengthLabel } from '@/domains/practice/submissionDisplay';
import {
  submissionPageFromSearch,
  submissionPageSearch,
  type SubmissionPaginationScope,
} from '@/domains/practice/submissionPagination';
import { SubmissionGuide } from './WorkspaceViewGuide';
import {
  PracticeSubmissionTabs,
  SubmissionNumberLink,
} from './PublicSubmissions';
import {
  ProblemsError,
  ProblemsGate,
  ProblemsLoading,
  ProblemsPager,
  type ProblemsAccess,
} from './parts';

const pageSize = 20;

export function MyPracticeSubmissions({ access }: { access: ProblemsAccess }) {
  const [search, setSearch] = useSearchParams();
  const problemId = search.get('problem_id') || undefined;
  const requested = search.get('profile');
  const profile =
    requested === 'me'
      ? access.profile?.handle
      : requested && /^[a-z0-9_.]{4,16}$/.test(requested)
        ? requested
        : null;
  return (
    <>
      <header className="practice-page-heading">
        {problemId && (
          <Link className="practice-back" to={problemPath(problemId)}>
            <InterfaceIcon name="arrowLeft" size={15} /> 문제 #{problemId}
          </Link>
        )}
        <h1>내 제출</h1>
        <p>제출한 코드의 채점 결과를 확인합니다.</p>
      </header>
      <PracticeSubmissionTabs mine />
      {profile && (
        <ProfileDialog
          key={profile}
          handle={profile}
          close={() => {
            const next = new URLSearchParams(search);
            next.delete('profile');
            setSearch(next, { replace: true });
          }}
        />
      )}
      <ProblemSubmissionHistory
        access={access}
        problemId={problemId}
        pageParameter="page"
      />
    </>
  );
}

export function ProblemSubmissionHistory({
  access,
  problemId,
  pageParameter = 'submission_page',
  scope = 'mine',
  problemTab,
}: {
  access: ProblemsAccess;
  problemId?: string;
  pageParameter?: SubmissionPaginationScope['parameter'];
  scope?: 'mine' | 'all';
  problemTab?: RefObject<HTMLAnchorElement | null>;
}) {
  const section = useRef<HTMLElement>(null);
  const history = (token?: string) => (
    <SubmissionHistory
      key={tokenQueryIdentity(token) + ':' + (problemId ?? '') + ':' + scope}
      token={token}
      scope={scope}
      problemId={problemId}
      pageParameter={pageParameter}
      problemTab={problemTab}
      containerRef={section}
    />
  );
  return (
    <section
      ref={section}
      className="practice-card practice-submission-history"
      aria-label={scope === 'mine' ? '내 제출 내역' : '이 문제의 채점현황'}
    >
      {scope === 'all' && problemId ? (
        history(access.pending || access.error ? undefined : access.token)
      ) : (
        <ProblemsGate access={access} action="제출 내역 확인">
          {history}
        </ProblemsGate>
      )}
    </section>
  );
}

function SubmissionHistory({
  token,
  problemId,
  pageParameter,
  containerRef,
  problemTab,
  scope,
}: {
  token?: string;
  scope: 'mine' | 'all';
  problemId?: string;
  pageParameter: SubmissionPaginationScope['parameter'];
  containerRef: RefObject<HTMLElement | null>;
  problemTab?: RefObject<HTMLAnchorElement | null>;
}) {
  const [search, setSearch] = useSearchParams();
  const client = useQueryClient();
  const page = submissionPageFromSearch(search, {
    parameter: pageParameter,
    problemId,
  });
  const previousPage = useRef(page);
  const firstLink = useRef<HTMLAnchorElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const [viewedSource, setViewedSource] = useState<PracticeSubmission | null>(
    null,
  );
  const showSort = Boolean(problemId) && scope === 'all';
  const shortest = showSort && search.get('sort') === 'shortest';
  const filters = readSubmissionFilters(search);
  if (shortest) filters.status = 'accepted';
  const query = useQuery({
    queryKey: [
      'practice',
      'submissions',
      tokenQueryIdentity(token),
      problemId,
      scope,
      shortest,
      filters,
      page,
    ],
    queryFn: problemId
      ? ({ signal }) =>
          listProblemSubmissions(
            token,
            problemId,
            scope,
            signal,
            page * pageSize,
            pageSize,
            filters,
            shortest ? 'shortest' : 'latest',
          )
      : token
        ? ({ signal }) =>
            listPracticeSubmissions(
              token,
              signal,
              page * pageSize,
              pageSize,
              problemId,
              filters,
            )
        : skipToken,
    refetchInterval: ({ state }) => {
      const bulk = state.data?.bulk_rejudge?.latest;
      if (bulk && bulk.status !== 'completed') return 2_000;
      return practiceSubmissionPollInterval(
        scope,
        state.data?.items,
        state.status === 'error',
      );
    },
    refetchIntervalInBackground: false,
    placeholderData: keepPreviousData,
  });
  useEffect(() => {
    if (
      previousPage.current === page ||
      query.isPending ||
      query.isPlaceholderData
    )
      return;
    previousPage.current = page;
    const frame = window.requestAnimationFrame(() => {
      if (pageParameter === 'page')
        window.scrollTo({ top: 0, behavior: 'instant' });
      else
        containerRef.current?.scrollIntoView({
          block: 'start',
          behavior: 'instant',
        });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [
    containerRef,
    page,
    pageParameter,
    query.isPending,
    query.isPlaceholderData,
  ]);
  useEffect(() => {
    const total = query.data?.total;
    if (total === undefined || query.isPlaceholderData) return;
    const lastPage = Math.max(0, Math.ceil(total / pageSize) - 1);
    if (page > lastPage)
      setSearch(
        (current) =>
          submissionPageSearch(current, lastPage, {
            parameter: pageParameter,
            problemId,
          }),
        { replace: true },
      );
  }, [
    page,
    pageParameter,
    problemId,
    query.data?.total,
    query.isPlaceholderData,
    setSearch,
  ]);
  const data = query.data;
  const rejudgeToken = data?.items.some((item) => item.rejudge)
    ? token
    : undefined;
  const loadingPage = query.isPending || query.isPlaceholderData;
  const settledSnapshot =
    data?.items
      .filter((item) => !isPracticeSubmissionPending(item.status))
      .map((item) => `${item.id}:${item.status}:${item.score ?? ''}`)
      .join(',') ?? '';
  const lastSettled = useRef('');
  useEffect(() => {
    if (
      !settledSnapshot ||
      settledSnapshot === lastSettled.current ||
      query.isPlaceholderData
    )
      return;
    lastSettled.current = settledSnapshot;
    const mine = scope === 'mine' && token ? data?.items[0] : undefined;
    if (mine?.user_tier && mine.author_handle) {
      client.setQueriesData<ProblemsAccount>(
        { queryKey: ['practice', 'account'], type: 'active' },
        (account) =>
          account &&
          account.handle === mine.author_handle &&
          (account.user_tier !== mine.user_tier ||
            account.user_tier_source !== mine.user_tier_source)
            ? {
                ...account,
                user_tier: mine.user_tier,
                user_tier_source: mine.user_tier_source,
              }
            : undefined,
      );
    }
    if (problemId)
      void client.invalidateQueries({
        queryKey: ['practice', 'problem', problemId],
      });
    void client.invalidateQueries({ queryKey: ['practice', 'catalog'] });
    void client.invalidateQueries({ queryKey: ['practice', 'workbooks'] });
  }, [
    client,
    data,
    scope,
    token,
    problemId,
    settledSnapshot,
    query.isPlaceholderData,
  ]);
  return (
    <>
      <header className="practice-section-heading">
        <div className="practice-heading-group">
          <h2 ref={title}>{scope === 'mine' ? '내 제출' : '채점현황'}</h2>
          {scope === 'mine' &&
            (problemTab || pageParameter === 'page') &&
            data &&
            !query.isPlaceholderData &&
            !query.isError && (
              <SubmissionGuide
                accountKey={tokenQueryIdentity(token)}
                first={data.items[0]}
                target={data.items.length ? firstLink : (problemTab ?? title)}
                checkToken={
                  problemTab &&
                  page === 0 &&
                  !Object.values(filters).some(Boolean) &&
                  data.items.length <= 1 &&
                  !data.items.some(
                    (item) =>
                      isPracticeSubmissionPending(item.status) ||
                      item.status === 'accepted',
                  ) &&
                  data.total === data.items.length
                    ? token
                    : undefined
                }
              />
            )}
        </div>
        <div className="practice-history-actions">
          {scope === 'all' && token && problemId && data?.bulk_rejudge && (
            <ProblemRejudge
              token={token}
              problemId={problemId}
              latest={data.bulk_rejudge.latest}
            />
          )}
          {showSort && (
            <Select
              aria-label="채점현황 정렬"
              value={shortest ? 'shortest' : 'latest'}
              onChange={(event) => {
                const params = submissionPageSearch(search, 0, {
                  parameter: pageParameter,
                  problemId,
                });
                if (event.currentTarget.value === 'shortest')
                  params.set('sort', 'shortest');
                else params.delete('sort');
                setSearch(params);
              }}
            >
              <option value="latest">최신순</option>
              <option value="shortest">숏 코딩 순</option>
            </Select>
          )}
          <button
            type="button"
            className="practice-button practice-button--compact"
            disabled={loadingPage}
            onClick={() => void query.refetch({ cancelRefetch: false })}
          >
            새로고침
          </button>
        </div>
      </header>
      <SubmissionFilters
        key={JSON.stringify([filters, shortest])}
        acceptedOnly={shortest}
        filters={filters}
        label={problemId ? '이 문제의 제출 검색' : '내 제출 검색'}
        onApply={(values) =>
          setSearch(
            submissionFiltersSearch(
              search,
              shortest ? { ...values, status: '' } : values,
              pageParameter,
            ),
          )
        }
        onReset={() => {
          const params = submissionFiltersSearch(search, {}, pageParameter);
          if (showSort) params.delete('sort');
          setSearch(params);
        }}
      />
      {loadingPage && (
        <ProblemsLoading>제출 내역을 불러오고 있습니다.</ProblemsLoading>
      )}
      {data &&
        !query.isPlaceholderData &&
        (data.items.length ? (
          <div className="practice-table-scroll">
            <table className="practice-table">
              <thead>
                <tr>
                  <th scope="col">제출 번호</th>
                  {scope === 'all' && <th scope="col">아이디</th>}
                  {!problemId && <th scope="col">문제</th>}
                  <th scope="col">결과</th>
                  <th scope="col">언어</th>
                  <th scope="col">코드 길이</th>
                  <th scope="col">실행 시간</th>
                  <th scope="col">메모리</th>
                  <th scope="col">공개</th>
                  <th scope="col">제출 시간</th>
                  {rejudgeToken && <th scope="col">관리</th>}
                </tr>
              </thead>
              <tbody>
                {data.items.map((item, index) => (
                  <tr key={item.id}>
                    <td className="practice-submission-number">
                      <SubmissionNumberLink value={item.submission_number} />
                    </td>
                    {scope === 'all' && (
                      <td>
                        {item.author_handle ? (
                          <AccountHandle
                            className="practice-table-handle"
                            user={item}
                            handle={item.author_handle}
                          >
                            @{item.author_handle}
                          </AccountHandle>
                        ) : (
                          '—'
                        )}
                      </td>
                    )}
                    {!problemId && (
                      <td>
                        <Link to={problemPath(item.problem_id)}>
                          {item.problem_title || '#' + item.problem_id}
                        </Link>
                      </td>
                    )}
                    <td>
                      <PracticeSubmissionResult submission={item} />
                    </td>
                    <td>
                      <SubmissionSourceAction
                        resumeFromMine={scope === 'mine'}
                        linkRef={index === 0 ? firstLink : undefined}
                        submission={item}
                        owner={scope === 'mine' || item.is_own === true}
                        authenticated={Boolean(token)}
                        onView={setViewedSource}
                      />
                    </td>
                    <td>{sourceLengthLabel(item.source_length_bytes)}</td>
                    <td>
                      {item.runtime_ms == null ? '—' : `${item.runtime_ms} ms`}
                    </td>
                    <td>
                      {item.memory_kb == null
                        ? '—'
                        : `${item.memory_kb.toLocaleString('ko-KR')} KB`}
                    </td>
                    <td>
                      <SubmissionSharing submission={item} token={token} />
                    </td>
                    <td>
                      <SubmissionTime value={item.created_at} />
                    </td>
                    {rejudgeToken && (
                      <td>
                        <SubmissionRejudge submission={item} token={rejudgeToken} />
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="practice-state">
            {scope === 'mine'
              ? '제출한 코드가 없습니다.'
              : '조건에 맞는 제출이 없습니다.'}
          </div>
        ))}
      {query.isError && (
        <ProblemsError
          error={query.error}
          message="최신 채점 결과를 불러오지 못했습니다"
          onRetry={() => void query.refetch()}
        />
      )}
      {viewedSource && token && (
        <SubmissionSourceModal
          key={viewedSource.id}
          submission={viewedSource}
          problemId={problemId ?? viewedSource.problem_id}
          token={token}
          onClose={() => setViewedSource(null)}
        />
      )}
      <ProblemsPager
        page={page}
        pageSize={pageSize}
        count={data?.items.length ?? 0}
        total={data?.total}
        alwaysShow
        disabled={loadingPage || !data}
        onPageChange={(value) =>
          setSearch((current) =>
            submissionPageSearch(current, value, {
              parameter: pageParameter,
              problemId,
            }),
          )
        }
      />
    </>
  );
}
