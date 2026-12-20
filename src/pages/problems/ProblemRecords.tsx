import AccountHandle from '@/components/common/AccountHandle';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  requestProblems,
  problemPath,
  type PracticeProblem,
} from '@/domains/practice/api';
import { judgeLanguageLabel } from '@/domains/submissionScoreboard/languageLabel';
import Select from '@/shared/ui/Select';
import { ProblemsError, ProblemsLoading, ProblemsPager } from './parts';

type ProblemRecord = {
  author_handle: string;
  service_admin?: boolean;
  language: string;
  score: number | null;
  runtime_ms: number | null;
  memory_kb: number | null;
  source_bytes: number;
};

const pageSize = 10;
const formats = {
  runtime: '실행 시간',
  memory: '메모리',
  length: '코드 길이',
} as const;

export default function ProblemRecords({
  problem,
  canViewSubmissions = false,
}: {
  problem: PracticeProblem;
  canViewSubmissions?: boolean;
}) {
  const [sort, setSort] = useState<keyof typeof formats>('runtime');
  const [language, setLanguage] = useState('');
  const [page, setPage] = useState(0);
  const query = useQuery({
    queryKey: ['practice', 'problem-records', problem.id, sort, language, page],
    queryFn: ({ signal }) => {
      const params = new URLSearchParams({
        sort,
        limit: String(pageSize),
        offset: String(page * pageSize),
      });
      if (language) params.set('language', language);
      return requestProblems<{ items: ProblemRecord[]; total: number }>(
        '/problems/' + encodeURIComponent(problem.id) + '/records?' + params,
        { signal },
      );
    },
  });
  const scored = problem.score_mode === 'ioi';
  const records = query.data?.items ?? [];

  return (
    <section
      className="practice-detail-verdicts"
      aria-labelledby="practice-records-title"
    >
      <header className="practice-detail-records-header">
        <div>
          <h3 id="practice-records-title">풀이 기록</h3>
          <p>계정당 선택한 기준으로 가장 좋은 제출 한 건을 보여줍니다.</p>
        </div>
        <div className="practice-detail-records-filters">
          <Select
            aria-label="풀이 기록 정렬"
            value={sort}
            onChange={(event) => {
              setPage(0);
              setSort(event.currentTarget.value as keyof typeof formats);
            }}
          >
            {Object.entries(formats).map(([key, label]) => (
              <option key={key} value={key}>
                {label} 순
              </option>
            ))}
          </Select>
          {Boolean(problem.languages?.length) && (
            <Select
              aria-label="풀이 기록 언어"
              value={language}
              onChange={(event) => {
                setPage(0);
                setLanguage(event.currentTarget.value);
              }}
            >
              <option value="">전체 언어</option>
              {problem.languages?.map((code) => (
                <option key={code} value={code}>
                  {judgeLanguageLabel(code)}
                </option>
              ))}
            </Select>
          )}
        </div>
      </header>
      {query.isPending && (
        <ProblemsLoading>풀이 기록을 불러오고 있습니다.</ProblemsLoading>
      )}
      {query.isError && (
        <ProblemsError
          error={query.error}
          message="풀이 기록을 불러오지 못했습니다"
          onRetry={() => void query.refetch()}
        />
      )}
      {query.data && !records.length && (
        <p className="practice-detail-stat-note">
          표시할 풀이 기록이 없습니다.
        </p>
      )}
      {records.length > 0 && (
        <div
          className="practice-table-scroll"
          role="region"
          aria-label="풀이 기록 표"
          tabIndex={0}
        >
          <table className="practice-table">
            <thead>
              <tr>
                <th scope="col">순위</th>
                <th scope="col">제출 아이디</th>
                <th scope="col">언어</th>
                {scored && <th scope="col">점수</th>}
                <th scope="col">실행 시간</th>
                <th scope="col">메모리</th>
                <th scope="col">코드 길이</th>
              </tr>
            </thead>
            <tbody>
              {records.map((record, index) => {
                return (
                  <tr key={index}>
                    <td>{page * pageSize + index + 1}</td>
                    <td>
                      {canViewSubmissions ? (
                        <Link
                          className="practice-table-handle"
                          title={record.author_handle}
                          to={
                            problemPath(problem.id) +
                            '?view=status&handle=' +
                            encodeURIComponent(record.author_handle)
                          }
                        >
                          <AccountHandle user={record}>
                            {record.author_handle}
                          </AccountHandle>
                        </Link>
                      ) : (
                        <span
                          className="practice-table-handle"
                          title={`${record.author_handle} · 로그인한 뒤 이 사용자의 제출을 확인할 수 있습니다.`}
                        >
                          <AccountHandle user={record}>
                            {record.author_handle}
                          </AccountHandle>
                        </span>
                      )}
                    </td>
                    <td>{judgeLanguageLabel(record.language)}</td>
                    {scored && <td>{record.score ?? '—'}</td>}
                    <td>
                      {record.runtime_ms == null
                        ? '—'
                        : record.runtime_ms + ' ms'}
                    </td>
                    <td>
                      {record.memory_kb == null
                        ? '—'
                        : record.memory_kb.toLocaleString('ko-KR') + ' KB'}
                    </td>
                    <td>{record.source_bytes.toLocaleString('ko-KR')} B</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      {query.data && (
        <ProblemsPager
          page={page}
          pageSize={pageSize}
          count={records.length}
          total={query.data.total}
          onPageChange={setPage}
        />
      )}
    </section>
  );
}
