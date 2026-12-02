import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import InterfaceIcon from '@/components/common/InterfaceIcon';
import { tokenQueryIdentity } from '@/domains/identityAccess/queryIdentity';
import {
  getPracticeSubmission,
  listPracticeSubmissions,
  problemPath,
} from '@/domains/practice/api';
import { judgeLanguageLabel } from '@/domains/submissionScoreboard/languageLabel';
import {
  isSubmissionPending,
  submissionStatusLabel,
  submissionStatusTone,
} from '@/domains/submissionScoreboard/status';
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
      <ProblemSubmissionHistory access={access} problemId={problemId} />
    </>
  );
}

export function ProblemSubmissionHistory({
  access,
  problemId,
}: {
  access: ProblemsAccess;
  problemId?: string;
}) {
  return (
    <section className="practice-card" aria-label="내 제출 내역">
      <ProblemsGate access={access} action="제출 내역 확인">
        {(token) => (
          <SubmissionHistory
            key={tokenQueryIdentity(token) + ':' + (problemId ?? '')}
            token={token}
            problemId={problemId}
          />
        )}
      </ProblemsGate>
    </section>
  );
}

function SubmissionHistory({
  token,
  problemId,
}: {
  token: string;
  problemId?: string;
}) {
  const [page, setPage] = useState(0);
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
      request.state.data?.items.some(
        (item) =>
          isSubmissionPending(item.status) ||
          item.status === 'queued' ||
          item.status === 'running',
      )
        ? 2_000
        : false,
    refetchIntervalInBackground: false,
    placeholderData: undefined,
  });
  if (query.isPending)
    return <ProblemsLoading>제출 내역을 불러오고 있습니다.</ProblemsLoading>;
  if (query.isError && !query.data)
    return (
      <ProblemsError
        error={query.error}
        message="제출 내역을 불러오지 못했습니다"
        onRetry={() => void query.refetch()}
      />
    );
  const data = query.data;
  if (!data) return null;
  return (
    <>
      {data.items.length ? (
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
              {data.items.map((item) => {
                const status =
                  item.status === 'queued'
                    ? 'waiting'
                    : item.status === 'running'
                      ? 'judging'
                      : item.status;
                return (
                  <tr key={item.id}>
                    <td>
                      <Link to={problemPath(item.problem_id)}>
                        {item.problem_title || '#' + item.problem_id}
                      </Link>
                    </td>
                    <td>
                      <Link
                        to={
                          '/problems/submissions/' + encodeURIComponent(item.id)
                        }
                        className="practice-verdict"
                        data-tone={submissionStatusTone(status)}
                      >
                        {submissionStatusLabel(status)}
                      </Link>
                      {isSubmissionPending(status) &&
                        Boolean(item.progress_total) && (
                          <span className="practice-progress">
                            {' '}
                            {item.progress_current ?? 0}/{item.progress_total}
                          </span>
                        )}
                      {typeof item.score === 'number' && (
                        <span className="practice-progress">
                          {' '}
                          {item.score}점
                        </span>
                      )}
                    </td>
                    <td>{judgeLanguageLabel(item.language)}</td>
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
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="practice-state">제출한 코드가 없습니다.</div>
      )}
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
        count={data.items.length}
        total={data.total}
        onPageChange={setPage}
      />
    </>
  );
}

export function PracticeSubmissionView({ access }: { access: ProblemsAccess }) {
  const { submissionId = '' } = useParams();
  return (
    <ProblemsGate access={access} action="제출 내역 확인">
      {(token) => (
        <PracticeSubmissionDetail
          key={submissionId + ':' + tokenQueryIdentity(token)}
          id={submissionId}
          token={token}
        />
      )}
    </ProblemsGate>
  );
}

function PracticeSubmissionDetail({
  id,
  token,
}: {
  id: string;
  token: string;
}) {
  const query = useQuery({
    queryKey: ['practice', 'submission', tokenQueryIdentity(token), id],
    queryFn: ({ signal }) => getPracticeSubmission(token, id, signal),
    refetchInterval: ({ state }) =>
      isSubmissionPending(state.data?.status) ? 2_000 : false,
    refetchIntervalInBackground: false,
    placeholderData: undefined,
  });
  if (query.isPending)
    return <ProblemsLoading>제출을 불러오고 있습니다.</ProblemsLoading>;
  if (query.isError && !query.data)
    return (
      <ProblemsError
        error={query.error}
        message="제출을 불러오지 못했습니다"
        onRetry={() => void query.refetch()}
      />
    );
  const item = query.data;
  if (!item) return null;
  return (
    <>
      <header className="practice-page-heading">
        <Link
          className="practice-back"
          to={
            '/problems/submissions?problem_id=' +
            encodeURIComponent(item.problem_id)
          }
        >
          <InterfaceIcon name="arrowLeft" size={15} /> 내 제출
        </Link>
        <h1>제출 상세</h1>
        <div className="practice-post-meta">
          <Link to={problemPath(item.problem_id)}>
            {item.problem_title || '#' + item.problem_id}
          </Link>
          <ProblemsDate value={item.created_at} />
        </div>
      </header>
      <section className="practice-card">
        <header className="practice-section-heading">
          <h2>채점 결과</h2>
          <span
            role="status"
            className="practice-verdict"
            data-tone={submissionStatusTone(item.status)}
          >
            {submissionStatusLabel(item.status)}
          </span>
        </header>
        <dl className="practice-limits practice-limits--submission">
          <div>
            <dt>언어</dt>
            <dd>{judgeLanguageLabel(item.language)}</dd>
          </div>
          <div>
            <dt>실행 시간</dt>
            <dd>{item.runtime_ms == null ? '—' : item.runtime_ms + ' ms'}</dd>
          </div>
          <div>
            <dt>메모리</dt>
            <dd>
              {item.memory_kb == null
                ? '—'
                : item.memory_kb.toLocaleString('ko-KR') + ' KB'}
            </dd>
          </div>
          {typeof item.score === 'number' && (
            <div>
              <dt>점수</dt>
              <dd>{item.score}점</dd>
            </div>
          )}
          {isSubmissionPending(item.status) && Boolean(item.progress_total) && (
            <div>
              <dt>진행</dt>
              <dd>
                {item.progress_current ?? 0}/{item.progress_total}
              </dd>
            </div>
          )}
        </dl>
        {item.status === 'compile_error' && item.message && (
          <pre className="practice-code practice-code--message">
            {item.message}
          </pre>
        )}
        {query.isError && (
          <ProblemsError
            error={query.error}
            message="최신 채점 결과를 불러오지 못했습니다"
            onRetry={() => void query.refetch()}
          />
        )}
      </section>
      <section className="practice-card">
        <header className="practice-section-heading">
          <h2>제출 코드</h2>
        </header>
        <pre className="practice-code">{item.source_code}</pre>
      </section>
    </>
  );
}
