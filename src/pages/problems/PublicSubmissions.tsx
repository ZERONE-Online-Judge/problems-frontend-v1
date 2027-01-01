import { SubmissionNumberLink } from './SubmissionNumberLink';
export { SubmissionNumberLink } from './SubmissionNumberLink';
import RejudgeHistory from './RejudgeHistory';
import SubmissionRejudge from '@/components/problem/SubmissionRejudge';
import SubmissionTime from '@/components/problem/SubmissionTime';
import AccountHandle, { ProfileDialog } from '@/components/common/AccountHandle';
import { useQuery } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import InterfaceIcon from '@/components/common/InterfaceIcon';
import { ProblemTier } from '@/components/problem/ProblemTier';
import PracticeSubmissionResult from '@/components/problem/PracticeSubmissionResult';
import SubmissionSharing from '@/components/problem/SubmissionSharing';
import SubmissionFilters from '@/components/problem/SubmissionFilters';
import SubmissionSourceAction, {
  SubmissionSourceModal,
} from '@/components/problem/SubmissionSourceAction';
import { tokenQueryIdentity } from '@/domains/identityAccess/queryIdentity';
import { problemPath, type PracticeSubmission } from '@/domains/practice/api';
import {
  getPublicSubmissionFeed,
  type QueueEstimate,
} from '@/domains/practice/submissionFeed';
import {
  readSubmissionFilters,
  submissionFiltersSearch,
} from '@/domains/practice/submissionFilters';
import {
  judgeStartWait,
  sourceLengthLabel,
} from '@/domains/practice/submissionDisplay';
import { parseProblemsPage } from '@/domains/practice/submissionPagination';
import {
  ProblemsError,
  ProblemsLoading,
  ProblemsPager,
  type ProblemsAccess,
} from './parts';
import './PublicSubmissions.css';

const pageSize = 30;
const queueReasons = {
  ready: '배정 가능한 채점 슬롯이 있습니다.',
  estimated: '현재 대기열과 최근 채점 처리 기록을 반영합니다.',
  offline: '이 대기열에서 작업을 받을 수 있는 서버가 없습니다.',
  paused: '채점 작업 배정이 일시 중지되었습니다.',
  insufficient_data: '예상 대기 시간을 계산할 기록이 충분하지 않습니다.',
};

export function PracticeSubmissionTabs({
  handle,
  mine = false,
  rejudges = false,
}: {
  handle?: string | null;
  mine?: boolean;
  rejudges?: boolean;
}) {
  const [search] = useSearchParams();
  const target = (own: boolean) => {
    const next = new URLSearchParams(search);
    for (const key of ['page', 'profile', 'view', 'handle']) next.delete(key);
    if (own && handle) next.set('handle', handle);
    return {
      pathname: own && !handle ? '/problems/submissions' : '/problems/status',
      search: next.toString(),
    };
  };
  return (
    <nav className="practice-feed-tabs" aria-label="제출 현황 메뉴">
      <Link
        to={target(false)}
        aria-current={mine || rejudges ? undefined : 'page'}
      >
        전체 제출
      </Link>
      <Link to={target(true)} aria-current={mine ? 'page' : undefined}>
        내 제출
      </Link>
      <Link
        to="/problems/status?view=rejudges"
        aria-current={rejudges ? 'page' : undefined}
      >
        재채점 현황
      </Link>
    </nav>
  );
}

function QueueStatus({ queue }: { queue: QueueEstimate }) {
  return (
    <section
      className="practice-card practice-queue"
      aria-labelledby="practice-queue-title"
    >
      <div className="practice-queue-summary">
        <h2 id="practice-queue-title">
          <InterfaceIcon name="clock" size={17} /> 지금 제출하면
        </h2>
        <p className="practice-queue-time">
          <strong>
            {queue.estimated_start_seconds == null
              ? '계산 불가'
              : judgeStartWait(queue.estimated_start_seconds)}
          </strong>
          <span>채점 시작까지 예상 대기</span>
        </p>
        <p className="practice-feed-muted">
          {queueReasons[queue.estimate_reason]}
        </p>
      </div>
      <dl className="practice-queue-metrics">
        <div>
          <dt>대기 중</dt>
          <dd>{queue.waiting_count.toLocaleString('ko-KR')}</dd>
        </div>
        <div>
          <dt>처리 중</dt>
          <dd>{queue.active_count.toLocaleString('ko-KR')}</dd>
        </div>
      </dl>
    </section>
  );
}

export default function PublicSubmissions({
  access,
}: {
  access: ProblemsAccess;
}) {
  const [params] = useSearchParams();
  if (params.get('view') !== 'rejudges')
    return <SubmissionList access={access} />;
  return (
    <>
      <header className="practice-page-heading">
        <h1>제출 현황</h1>
        <p>재채점 사유와 제출별 판정 및 점수 변화를 확인하세요.</p>
      </header>
      <PracticeSubmissionTabs rejudges handle={access.profile?.handle} />
      <RejudgeHistory />
    </>
  );
}

function SubmissionList({ access }: { access: ProblemsAccess }) {
  const [search, setSearch] = useSearchParams();
  const requested = search.get('profile');
  const profile =
    requested === 'me'
      ? access.profile?.handle
      : requested && /^[a-z0-9_.]{4,16}$/.test(requested)
        ? requested
        : null;
  const page = parseProblemsPage(search.get('page'));
  const previousPage = useRef(page);
  const [viewedSource, setViewedSource] = useState<PracticeSubmission | null>(
    null,
  );
  const filters = {
    submission_id: search.get('submission_id') ?? '',
    problem_id: search.get('problem_id') ?? '',
    ...readSubmissionFilters(search),
  };
  const handle = access.token && !access.pending && !access.error
    ? access.profile?.handle
    : undefined;
  const mine = Boolean(handle && filters.handle.toLowerCase() === handle.toLowerCase());
  const query = useQuery({
    queryKey: [
      'practice',
      'public-submissions',
      tokenQueryIdentity(access.token),
      filters,
      page,
    ],
    queryFn: ({ signal }) =>
      getPublicSubmissionFeed(
        signal,
        filters,
        page * pageSize,
        pageSize,
        access.token,
      ),
    refetchInterval: 5_000,
    refetchIntervalInBackground: false,
    placeholderData: (previous, previousQuery) =>
      JSON.stringify(previousQuery?.queryKey[3]) === JSON.stringify(filters)
        ? previous
        : undefined,
  });
  const data = query.data;
  const rejudgeToken = data?.items.some((item) => item.rejudge)
    ? access.token
    : undefined;
  useEffect(() => {
    if (
      previousPage.current === page ||
      query.isPending ||
      query.isPlaceholderData
    )
      return;
    previousPage.current = page;
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [page, query.isPending, query.isPlaceholderData]);
  useEffect(() => {
    if (!data || query.isPlaceholderData) return;
    const lastPage = Math.max(0, Math.ceil(data.total / pageSize) - 1);
    if (page > lastPage)
      setSearch(
        (current) => {
          const next = new URLSearchParams(current);
          if (lastPage) next.set('page', String(lastPage + 1));
          else next.delete('page');
          return next;
        },
        { replace: true },
      );
  }, [data, page, query.isPlaceholderData, setSearch]);

  return (
    <>
      <header className="practice-page-heading">
        <h1>제출 현황</h1>
        <p>전체 채점 결과를 확인하고 문제, 아이디, 언어, 결과로 검색하세요.</p>
      </header>
      <PracticeSubmissionTabs handle={handle} mine={mine} />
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
      {viewedSource && access.token && (
        <SubmissionSourceModal
          key={viewedSource.id}
          submission={viewedSource}
          problemId={viewedSource.problem_id}
          token={access.token}
          onClose={() => setViewedSource(null)}
        />
      )}
      {data?.queue && <QueueStatus queue={data.queue} />}
      <section
        className="practice-card practice-feed"
        aria-labelledby="practice-feed-title"
      >
        <header className="practice-section-heading">
          <div className="practice-heading-group">
            <h2 id="practice-feed-title">{mine ? '내 제출' : '전체 제출'}</h2>
            {data && (
              <span className="practice-count">
                {data.total.toLocaleString('ko-KR')}건
              </span>
            )}
          </div>
          <button
            type="button"
            className="practice-button practice-button--compact"
            disabled={query.isFetching}
            onClick={() => void query.refetch()}
          >
            <InterfaceIcon name="refresh" size={14} /> 새로고침
          </button>
        </header>
        <SubmissionFilters
          key={JSON.stringify(filters)}
          filters={filters}
          label="전체 제출 검색"
          extraFields={filters}
          onApply={(values) =>
            setSearch(submissionFiltersSearch(search, values))
          }
          onApplyExtra={(values, extra) => {
            const next = submissionFiltersSearch(new URLSearchParams(), values);
            if (extra.submission_id)
              next.set('submission_id', extra.submission_id);
            if (extra.problem_id) next.set('problem_id', extra.problem_id);
            setSearch(next);
          }}
          onReset={() => setSearch(new URLSearchParams())}
        />
        {(query.isPending || query.isPlaceholderData) && (
          <ProblemsLoading>제출 현황을 불러오고 있습니다.</ProblemsLoading>
        )}
        {query.isError && (
          <ProblemsError
            error={query.error}
            message="제출 현황을 불러오지 못했습니다"
            onRetry={() => void query.refetch()}
          />
        )}
        {data &&
          !query.isPlaceholderData &&
          (data.items.length ? (
            <div
              className="practice-table-scroll"
              tabIndex={0}
              role="region"
              aria-label="제출 현황 표"
            >
              <table className="practice-table practice-feed-table">
                <thead>
                  <tr>
                    <th scope="col">제출 번호</th>
                    <th scope="col">아이디</th>
                    <th scope="col">문제</th>
                    <th scope="col">결과</th>
                    <th scope="col">메모리</th>
                    <th scope="col">실행 시간</th>
                    <th scope="col">언어</th>
                    <th scope="col">코드 길이</th>
                    <th scope="col">제출 시각</th>
                    {rejudgeToken && <th scope="col">관리</th>}
                  </tr>
                </thead>
                <tbody>
                  {data.items.map((item) => (
                    <tr key={item.id}>
                      <td>
                        <SubmissionNumberLink value={item.submission_number} />
                      </td>
                      <td>
                        {item.author_handle ? (
                          <AccountHandle
                            className="practice-table-handle"
                            user={item}
                            handle={item.author_handle}
                          >
                            {item.author_handle}
                          </AccountHandle>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td>
                        <Link
                          className="practice-feed-problem"
                          to={problemPath(item.problem_id)}
                        >
                          <ProblemTier problem={item} />
                          <span>{item.problem_title || item.problem_id}</span>
                        </Link>
                      </td>
                      <td>
                        <PracticeSubmissionResult submission={item} />
                      </td>
                      <td>
                        {item.memory_kb == null
                          ? '—'
                          : item.memory_kb.toLocaleString('ko-KR') + ' KB'}
                      </td>
                      <td>
                        {item.runtime_ms == null
                          ? '—'
                          : item.runtime_ms.toLocaleString('ko-KR') + ' ms'}
                      </td>
                      <td>
                        <SubmissionSourceAction
                          submission={item}
                          owner={Boolean(
                            access.token &&
                            !access.pending &&
                            !access.error &&
                            (item.is_own === true ||
                              (Boolean(access.profile?.handle) &&
                                item.author_handle === access.profile?.handle)),
                          )}
                          authenticated={Boolean(
                            access.token && !access.pending && !access.error,
                          )}
                          onView={setViewedSource}
                        />
                        {item.is_own &&
                          access.token &&
                          !access.pending &&
                          !access.error && (
                            <SubmissionSharing
                              submission={item}
                              token={access.token}
                            />
                          )}
                      </td>
                      <td>{sourceLengthLabel(item.source_length_bytes)}</td>
                      <td>
                        <SubmissionTime value={item.created_at} />
                      </td>
                      {rejudgeToken && (
                        <td>
                          <SubmissionRejudge
                            submission={item}
                            token={rejudgeToken}
                          />
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="practice-state">조건에 맞는 제출이 없습니다.</p>
          ))}
        <ProblemsPager
          page={page}
          pageSize={pageSize}
          count={data?.items.length ?? 0}
          total={data?.total}
          alwaysShow
          disabled={query.isFetching || !data}
          onPageChange={(value) => {
            const next = new URLSearchParams(search);
            if (value) next.set('page', String(value + 1));
            else next.delete('page');
            setSearch(next);
          }}
        />
      </section>
    </>
  );
}
