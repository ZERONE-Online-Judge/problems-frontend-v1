import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useEffect, useRef, type RefObject } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import InterfaceIcon from '@/components/common/InterfaceIcon';
import PracticeSubmissionResult from '@/components/problem/PracticeSubmissionResult';
import { tokenQueryIdentity } from '@/domains/identityAccess/queryIdentity';
import {
  listPracticeSubmissions,
  practiceSubmissionResubmitPath,
  problemPath,
} from '@/domains/practice/api';
import { judgeLanguageLabel } from '@/domains/submissionScoreboard/languageLabel';
import { isPracticeSubmissionPending } from '@/domains/practice/submissionStatus';
import {
  submissionPageFromSearch,
  submissionPageSearch,
  type SubmissionPaginationScope,
} from '@/domains/practice/submissionPagination';
import { PracticeSubmissionTabs } from './PublicSubmissions';
import {
  ProblemsDate,
  ProblemsError,
  ProblemsGate,
  ProblemsLoading,
  ProblemsPager,
  type ProblemsAccess,
} from './parts';

const pageSize = 20;

export function MyPracticeSubmissions({ access }: { access: ProblemsAccess }) {
  const [search] = useSearchParams();
  const problemId = search.get('problem_id') || undefined;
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
}: {
  access: ProblemsAccess;
  problemId?: string;
  pageParameter?: SubmissionPaginationScope['parameter'];
}) {
  const section = useRef<HTMLElement>(null);
  return (
    <section
      ref={section}
      className="practice-card practice-submission-history"
      aria-label="내 제출 내역"
    >
      <ProblemsGate access={access} action="제출 내역 확인">
        {(token) => (
          <SubmissionHistory
            key={tokenQueryIdentity(token) + ':' + (problemId ?? '')}
            token={token}
            problemId={problemId}
            pageParameter={pageParameter}
            containerRef={section}
          />
        )}
      </ProblemsGate>
    </section>
  );
}

function SubmissionHistory({
  token,
  problemId,
  pageParameter,
  containerRef,
}: {
  token: string;
  problemId?: string;
  pageParameter: SubmissionPaginationScope['parameter'];
  containerRef: RefObject<HTMLElement | null>;
}) {
  const [search, setSearch] = useSearchParams();
  const page = submissionPageFromSearch(search, {
    parameter: pageParameter,
    problemId,
  });
  const previousPage = useRef(page);
  const query = useQuery({
    queryKey: [
      'practice',
      'submissions',
      tokenQueryIdentity(token),
      problemId,
      page,
    ],
    queryFn: ({ signal }) =>
      listPracticeSubmissions(
        token,
        signal,
        page * pageSize,
        pageSize,
        problemId,
      ),
    refetchInterval: (request) =>
      request.state.data?.items.some((item) =>
        isPracticeSubmissionPending(item.status),
      )
        ? 2_000
        : false,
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
  return (
    <>
      {(query.isPending || query.isPlaceholderData) && (
        <ProblemsLoading>제출 내역을 불러오고 있습니다.</ProblemsLoading>
      )}
      {data &&
        !query.isPlaceholderData &&
        (data.items.length ? (
          <div className="practice-table-scroll">
            <table className="practice-table">
              <thead>
                <tr>
                  <th scope="col">문제</th>
                  <th scope="col">결과</th>
                  <th scope="col">언어</th>
                  <th scope="col">실행 시간</th>
                  <th scope="col">메모리</th>
                  <th scope="col">제출 시간</th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((item) => (
                  <tr key={item.id}>
                    <td>
                      <Link to={problemPath(item.problem_id)}>
                        {item.problem_title || '#' + item.problem_id}
                      </Link>
                    </td>
                    <td>
                      <PracticeSubmissionResult submission={item} />
                    </td>
                    <td>
                      <Link
                        to={practiceSubmissionResubmitPath(item)}
                        className="practice-language-link"
                        title="이 코드로 다시 제출"
                      >
                        {judgeLanguageLabel(item.language)}
                      </Link>
                    </td>
                    <td>
                      {item.runtime_ms == null ? '—' : `${item.runtime_ms} ms`}
                    </td>
                    <td>
                      {item.memory_kb == null
                        ? '—'
                        : `${item.memory_kb.toLocaleString('ko-KR')} KB`}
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
          <div className="practice-state">제출한 코드가 없습니다.</div>
        ))}
      {query.isError && (
        <ProblemsError
          error={query.error}
          message="최신 채점 결과를 불러오지 못했습니다"
          onRetry={() => void query.refetch()}
        />
      )}
      <ProblemsPager
        page={page}
        pageSize={pageSize}
        count={data?.items.length ?? 0}
        total={data?.total}
        alwaysShow
        disabled={query.isFetching || !data}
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
