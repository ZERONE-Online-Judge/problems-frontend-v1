import { ACTIVE_LANGUAGE_IDS } from '../../shared/judgeCatalog.ts';
import { useQuery } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import InterfaceIcon from '@/components/common/InterfaceIcon';
import PracticeSubmissionResult from '@/components/problem/PracticeSubmissionResult';
import SubmissionSourceAction, {
  SubmissionSourceModal,
} from '@/components/problem/SubmissionSourceAction';
import { tokenQueryIdentity } from '@/domains/identityAccess/queryIdentity';
import { problemPath, type PracticeSubmission } from '@/domains/practice/api';
import {
  getPublicSubmissionFeed,
  publicSubmissionStatuses,
  type QueueEstimate,
} from '@/domains/practice/submissionFeed';
import { judgeLanguageLabel } from '@/domains/submissionScoreboard/languageLabel';
import { parseProblemsPage } from '@/domains/practice/submissionPagination';
import Select from '@/shared/ui/Select';
import {
  ProblemsDate,
  ProblemsError,
  ProblemsLoading,
  ProblemsPager,
  type ProblemsAccess,
} from './parts';
import './PublicSubmissions.css';

const pageSize = 30;
const supportedLanguages = [...new Set([...ACTIVE_LANGUAGE_IDS, 'python3'])];
const queueReasons = {
  ready: '배정 가능한 채점 슬롯이 있습니다.',
  estimated: '현재 대기열과 최근 채점 처리 기록을 반영합니다.',
  offline: '이 대기열에서 작업을 받을 수 있는 서버가 없습니다.',
  paused: '채점 작업 배정이 일시 중지되었습니다.',
  insufficient_data: '예상 대기 시간을 계산할 기록이 충분하지 않습니다.',
};

function timeEstimate(seconds: number) {
  if (seconds < 1) return '즉시';
  const rounded = Math.ceil(seconds);
  const minutes = Math.floor(rounded / 60);
  const remainder = rounded % 60;
  return minutes
    ? [minutes + '분', remainder ? remainder + '초' : ''].join(' ').trim()
    : remainder + '초';
}

export function PracticeSubmissionTabs({ mine = false }: { mine?: boolean }) {
  return (
    <nav className="practice-feed-tabs" aria-label="제출 현황 메뉴">
      <Link to="/problems/status" aria-current={mine ? undefined : 'page'}>
        전체 제출
      </Link>
      <Link to="/problems/submissions" aria-current={mine ? 'page' : undefined}>
        내 제출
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
              : timeEstimate(queue.estimated_start_seconds)}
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
        <div>
          <dt>온라인 서버</dt>
          <dd>{queue.online_nodes?.toLocaleString('ko-KR') ?? '—'}</dd>
        </div>
        <div>
          <dt>가용 슬롯</dt>
          <dd>{queue.free_slots?.toLocaleString('ko-KR') ?? '—'}</dd>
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
  const [search, setSearch] = useSearchParams();
  const page = parseProblemsPage(search.get('page'));
  const previousPage = useRef(page);
  const [viewedSource, setViewedSource] = useState<PracticeSubmission | null>(
    null,
  );
  const filters = {
    submission_id: search.get('submission_id') ?? '',
    problem_id: search.get('problem_id') ?? '',
    handle: search.get('handle') ?? '',
    language: search.get('language') ?? '',
    status: search.get('status') ?? '',
  };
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
      <PracticeSubmissionTabs />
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
            <h2 id="practice-feed-title">전체 제출</h2>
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
        <form
          key={JSON.stringify(filters)}
          className="practice-feed-filters"
          role="search"
          aria-label="전체 제출 검색"
          onSubmit={(event) => {
            event.preventDefault();
            const next = new URLSearchParams();
            for (const [key, value] of new FormData(event.currentTarget)) {
              if (typeof value === 'string' && value.trim())
                next.set(key, value.trim());
            }
            setSearch(next);
          }}
        >
          <label>
            제출 번호
            <input
              name="submission_id"
              type="search"
              maxLength={36}
              defaultValue={filters.submission_id}
            />
          </label>
          <label>
            문제 번호
            <input
              name="problem_id"
              type="search"
              maxLength={64}
              defaultValue={filters.problem_id}
            />
          </label>
          <label>
            아이디
            <input
              name="handle"
              type="search"
              maxLength={16}
              defaultValue={filters.handle}
            />
          </label>
          <label>
            제출 언어
            <Select name="language" defaultValue={filters.language}>
              <option value="">전체</option>
              {supportedLanguages.map((language) => (
                <option key={language} value={language}>
                  {judgeLanguageLabel(language)}
                </option>
              ))}
            </Select>
          </label>
          <label>
            결과
            <Select name="status" defaultValue={filters.status}>
              <option value="">전체</option>
              {publicSubmissionStatuses.map(({ value, label }) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </Select>
          </label>
          <div className="practice-feed-filter-actions">
            <button
              className="practice-button practice-button--primary"
              type="submit"
            >
              <InterfaceIcon name="search" size={15} /> 검색
            </button>
            <Link to="/problems/status" className="practice-button">
              초기화
            </Link>
          </div>
        </form>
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
                    <th scope="col">제출 시각</th>
                  </tr>
                </thead>
                <tbody>
                  {data.items.map((item) => (
                    <tr key={item.id}>
                      <td>
                        <Link
                          to={{
                            search:
                              '?submission_id=' + encodeURIComponent(item.id),
                          }}
                          title={item.id}
                        >
                          {item.submission_number ?? '—'}
                        </Link>
                      </td>
                      <td>
                        {item.author_handle ? (
                          <Link
                            to={{
                              search:
                                '?handle=' +
                                encodeURIComponent(item.author_handle),
                            }}
                          >
                            {item.author_handle}
                          </Link>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td>
                        <Link to={problemPath(item.problem_id)}>
                          {item.problem_title || item.problem_id}
                        </Link>
                      </td>
                      <td>
                        <PracticeSubmissionResult submission={item} />
                        {item.estimated_start_seconds != null && (
                          <span className="practice-feed-annotation">
                            시작까지{' '}
                            {timeEstimate(item.estimated_start_seconds)}
                          </span>
                        )}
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
                      </td>
                      <td>
                        <ProblemsDate value={item.created_at} />
                      </td>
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
