import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import InterfaceIcon from '@/components/common/InterfaceIcon';
import ProblemSubmitPanel from '@/components/problem/ProblemSubmitPanel';
import { tokenQueryIdentity } from '@/domains/identityAccess/queryIdentity';
import {
  getPracticeProblem,
  getPracticeSubmission,
  listPracticeSubmissions,
  listProblems,
  problemPath,
  submitPracticeSolution,
  type PracticeProblem,
} from '@/domains/practice/api';
import { judgeLanguageLabel } from '@/domains/submissionScoreboard/languageLabel';
import {
  isSubmissionPending,
  submissionStatusLabel,
  submissionStatusTone,
} from '@/domains/submissionScoreboard/status';
import type { JudgeLanguage } from '@/domains/submissionScoreboard/types';
import { formatUserApiError } from '@/shared/api/errors';
import {
  ProblemDocument,
  ProblemLimits,
  ProblemsDate,
  ProblemsError,
  ProblemsGate,
  ProblemsLoading,
  ProblemsPager,
  ProblemsSearch,
  type ProblemsAccess,
} from './parts';

const pageSize = 20;
const languages: JudgeLanguage[] = [
  'cpp17',
  'python311',
  'java8',
  'c99',
  'pypy3',
  'kotlin',
];

export function ProblemLibrary() {
  const [keyword, setKeyword] = useState('');
  const [page, setPage] = useState(0);
  const query = useQuery({
    queryKey: ['practice', 'catalog', keyword, page],
    queryFn: ({ signal }) =>
      listProblems(signal, page * pageSize, pageSize, keyword),
    placeholderData: undefined,
  });
  const items = query.data?.items ?? [];
  const total = query.data?.total;

  return (
    <>
      <section className="practice-hero">
        <div>
          <h1>ZOJ Problems</h1>
          <p>
            문제를 풀고, 풀이를 나누고, 직접 만든 문제로 다른 사람에게 도전장을
            건네세요.
          </p>
          <a
            className="practice-button practice-button--hero"
            href={
              import.meta.env.VITE_ZOJ_EDITOR_URL || 'https://editor.zoj.kr'
            }
            target="_blank"
            rel="noopener noreferrer"
          >
            에디터에서 문제 만들기{' '}
            <InterfaceIcon name="arrowUpRight" size={16} />
          </a>
        </div>
        <InterfaceIcon name="braces" className="practice-hero-icon" />
      </section>
      <section className="practice-card">
        <header className="practice-section-heading">
          <div className="practice-heading-group">
            <h2>문제집</h2>
            {total !== undefined && (
              <span className="practice-count">
                {total.toLocaleString('ko-KR')}문제
              </span>
            )}
          </div>
          <ProblemsSearch
            label="제목 또는 문제 번호"
            onSearch={(value) => {
              setKeyword(value);
              setPage(0);
            }}
          />
        </header>
        {query.isPending ? (
          <ProblemsLoading>문제를 불러오고 있습니다.</ProblemsLoading>
        ) : query.isError ? (
          <ProblemsError
            error={query.error}
            message="문제집을 불러오지 못했습니다"
            onRetry={() => void query.refetch()}
          />
        ) : items.length === 0 ? (
          <div className="practice-state">
            <p>
              {keyword
                ? '검색 조건에 맞는 문제가 없습니다.'
                : '아직 공개된 문제가 없습니다.'}
            </p>
          </div>
        ) : (
          <>
            <div className="practice-table-scroll">
              <table className="practice-table">
                <thead>
                  <tr>
                    <th scope="col">번호</th>
                    <th scope="col">제목</th>
                    <th scope="col">시간 제한</th>
                    <th scope="col">메모리 제한</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((problem) => (
                    <tr key={problem.id}>
                      <td>
                        <span className="practice-problem-number">
                          {problem.id}
                        </span>
                      </td>
                      <td>
                        <Link to={problemPath(problem.id)}>
                          {problem.title}
                        </Link>
                      </td>
                      <td>
                        {(problem.time_limit_ms / 1000).toLocaleString('ko-KR')}
                        초
                      </td>
                      <td>
                        {problem.memory_limit_mb.toLocaleString('ko-KR')} MB
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <ProblemsPager
              page={page}
              pageSize={pageSize}
              count={items.length}
              total={total}
              onPageChange={setPage}
            />
          </>
        )}
      </section>
    </>
  );
}

export function ProblemView({ access }: { access: ProblemsAccess }) {
  const { problemId = '' } = useParams();
  const [search, setSearch] = useSearchParams();
  const view = search.get('view') === 'submit' ? 'submit' : 'statement';
  const query = useQuery({
    queryKey: ['practice', 'problem', problemId],
    queryFn: ({ signal }) => getPracticeProblem(problemId, signal),
    placeholderData: undefined,
  });
  if (query.isPending)
    return <ProblemsLoading>문제를 불러오고 있습니다.</ProblemsLoading>;
  if (query.isError)
    return (
      <ProblemsError
        error={query.error}
        message="문제를 불러오지 못했습니다"
        onRetry={() => void query.refetch()}
      />
    );
  const problem = query.data;

  return (
    <>
      <header className="practice-page-heading">
        <Link to="/problems" className="practice-back">
          <InterfaceIcon name="arrowLeft" size={15} /> 문제집
        </Link>
        <h1>
          <span className="practice-problem-number">{problem.id}</span>{' '}
          {problem.title}
        </h1>
        {problem.author_name && (
          <p className="practice-post-meta">출제 @{problem.author_name}</p>
        )}
        <ProblemLimits problem={problem} />
      </header>
      <section className="practice-card">
        <nav className="practice-inner-nav" aria-label="문제 메뉴">
          <button
            type="button"
            aria-current={view === 'statement' ? 'page' : undefined}
            onClick={() => setSearch({})}
          >
            문제
          </button>
          <button
            type="button"
            aria-current={view === 'submit' ? 'page' : undefined}
            onClick={() => setSearch({ view: 'submit' })}
          >
            코드 제출
          </button>
          <Link
            to={
              '/problems/submissions?problem_id=' +
              encodeURIComponent(problem.id)
            }
          >
            내 제출
          </Link>
          <Link
            to={
              '/problems/community/new?problem_id=' +
              encodeURIComponent(problem.id)
            }
          >
            질문하기
          </Link>
        </nav>
        {view === 'statement' ? (
          <ProblemDocument problem={problem} />
        ) : (
          <ProblemsGate access={access} action="코드 제출">
            {(token) => (
              <PracticeSubmit
                key={problem.id + ':' + tokenQueryIdentity(token)}
                problem={problem}
                token={token}
              />
            )}
          </ProblemsGate>
        )}
      </section>
    </>
  );
}

function PracticeSubmit({
  problem,
  token,
}: {
  problem: PracticeProblem;
  token: string;
}) {
  const allowed = languages.filter(
    (language) => !problem.languages || problem.languages.includes(language),
  );
  const [language, setLanguage] = useState<JudgeLanguage>(
    allowed[0] ?? 'cpp17',
  );
  const [code, setCode] = useState('');
  const client = useQueryClient();
  const identity = tokenQueryIdentity(token);
  const mutation = useMutation({
    mutationFn: () => submitPracticeSolution(token, problem.id, language, code),
    onSuccess: () => {
      void client.invalidateQueries({
        queryKey: ['practice', 'submissions', identity],
      });
    },
  });
  return (
    <ProblemSubmitPanel
      allowedLanguages={allowed}
      problemTitle={problem.title}
      layout="standalone"
      language={language}
      sourceCode={code}
      isSubmitting={mutation.isPending}
      messageStatus={
        mutation.isError ? 'error' : mutation.isSuccess ? 'ready' : 'idle'
      }
      message={
        mutation.isError
          ? formatUserApiError(mutation.error, '코드를 제출하지 못했습니다')
          : mutation.isSuccess
            ? '코드를 제출했습니다.'
            : ''
      }
      onLanguageChange={setLanguage}
      onSourceCodeChange={setCode}
      onSubmit={() => mutation.mutate()}
      footer={
        mutation.data && (
          <Link
            className="practice-button"
            to={'/problems/submissions/' + encodeURIComponent(mutation.data.id)}
          >
            채점 결과 보기 <InterfaceIcon name="arrowRight" size={16} />
          </Link>
        )
      }
    />
  );
}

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
      <section className="practice-card">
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
    </>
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
