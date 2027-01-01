import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowRight, ChevronDown, RefreshCw } from 'lucide-react';
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import AccountHandle from '@/components/common/AccountHandle';
import { problemPath } from '@/domains/practice/api';
import {
  getRejudgeResults,
  getRejudges,
  type RejudgeRequest,
} from '@/domains/practice/submissionFeed';
import { parseProblemsPage } from '@/domains/practice/submissionPagination';
import { judgeLanguageLabel } from '@/domains/submissionScoreboard/languageLabel';
import {
  submissionStatusLabel,
  submissionStatusTone,
} from '@/domains/submissionScoreboard/status';
import {
  ProblemsDate,
  ProblemsError,
  ProblemsLoading,
  ProblemsPager,
} from './parts';
import { SubmissionNumberLink } from './SubmissionNumberLink';
import './RejudgeHistory.css';

const pageSize = 10;
const resultSize = 25;

function Verdict({
  status,
  score,
}: {
  status: string | null;
  score: number | null;
}) {
  if (!status) return <>—</>;
  return (
    <span className="practice-verdict" data-tone={submissionStatusTone(status)}>
      {submissionStatusLabel(status)}
      {score != null && <> · {score.toLocaleString()}점</>}
    </span>
  );
}

function Results({ group }: { group: RejudgeRequest }) {
  const [page, move] = useState(0);
  const [changed, setChanged] = useState(false);
  const query = useQuery({
    queryKey: [
      'practice',
      'rejudges',
      'results',
      group.request_id,
      group.pending,
      changed,
      page,
    ],
    queryFn: ({ signal }) =>
      getRejudgeResults(
        signal,
        group.request_id,
        changed,
        page * resultSize,
        resultSize,
      ),
    refetchInterval: group.pending ? 5000 : false,
  });
  const data = query.data;
  return (
    <>
      <div className="rejudge-summary">
        <div>
          <span>전체 {group.total.toLocaleString()}건</span>
          <strong>변경 {group.changed.toLocaleString()}건</strong>
          {group.pending > 0 && <span>진행 중 {group.pending}건</span>}
          {group.failed > 0 && <span>실패 {group.failed}건</span>}
          {group.skipped > 0 && <span>건너뜀 {group.skipped}건</span>}
        </div>
        <label>
          <input
            type="checkbox"
            checked={changed}
            onChange={(e) => {
              setChanged(e.target.checked);
              move(0);
            }}
          />
          변경만 보기
        </label>
      </div>
      {query.isPending && (
        <ProblemsLoading>재채점 결과를 불러오고 있습니다.</ProblemsLoading>
      )}
      {query.isError && (
        <ProblemsError
          error={query.error}
          message="재채점 결과를 불러오지 못했습니다"
          onRetry={() => void query.refetch()}
        />
      )}
      {data &&
        (data.items.length ? (
          <div className="rejudge-rows">
            <table className="practice-table" aria-label="제출별 재채점 결과">
              <thead>
                <tr>
                  <th scope="col">제출 번호</th>
                  <th scope="col">아이디</th>
                  <th scope="col">언어</th>
                  <th scope="col">문제 버전</th>
                  <th scope="col">재채점 전 → 후</th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((row) => (
                  <tr key={row.submission_number}>
                    <td>
                      <SubmissionNumberLink value={row.submission_number} />
                    </td>
                    <td>
                      {row.author_handle ? (
                        <AccountHandle
                          className="practice-table-handle"
                          user={{}}
                          handle={row.author_handle}
                        >
                          @{row.author_handle}
                        </AccountHandle>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td>{judgeLanguageLabel(row.language)}</td>
                    <td>
                      {row.previous_revision &&
                        row.previous_revision !== group.target_revision && (
                          <>r{row.previous_revision} → </>
                        )}
                      r{group.target_revision}
                    </td>
                    <td>
                      <div className="rejudge-pair">
                        <Verdict
                          status={row.previous_status}
                          score={row.previous_score}
                        />
                        <ArrowRight size={15} aria-label="재채점 후" />
                        {row.rejudge_status === 'completed' ? (
                          <Verdict status={row.verdict} score={row.score} />
                        ) : (
                          <span className="practice-verdict">
                            {
                              {
                                waiting: '재채점 대기',
                                running: '재채점 중',
                                failed: '재채점 실패',
                                skipped: '건너뜀',
                              }[row.rejudge_status]
                            }
                          </span>
                        )}
                        {Boolean(row.changed) && <strong>변경</strong>}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="rejudge-empty">판정이나 점수가 바뀐 제출이 없습니다.</p>
        ))}
      <ProblemsPager
        page={page}
        pageSize={resultSize}
        count={data?.items.length ?? 0}
        total={data?.total}
        onPageChange={move}
        disabled={query.isFetching}
        compact
      />
    </>
  );
}

function RejudgeCard({
  group,
  expanded,
}: {
  group: RejudgeRequest;
  expanded: boolean;
}) {
  const [open, setOpen] = useState(expanded);
  return (
    <article className="practice-card rejudge-card">
      <header>
        <div className="rejudge-meta">
          <span
            className="practice-verdict"
            data-tone={
              group.pending ? 'judging' : group.failed ? 'danger' : 'success'
            }
          >
            {group.pending ? '진행 중' : group.failed ? '실패 포함' : '완료'}
          </span>
          <span>
            {group.rejudge_scope === 'single' ? '개별 재채점' : '일괄 재채점'}
          </span>
          <ProblemsDate value={group.occurred_at} />
        </div>
        <h2>
          <Link to={problemPath(String(group.problem_id))}>
            <span>#{group.problem_id}</span> {group.problem_title}
          </Link>
        </h2>
        <div className="rejudge-reason">
          <strong>재채점 사유</strong>
          <p>{group.reason}</p>
        </div>
        <button
          className="practice-button practice-button--compact"
          type="button"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        >
          {open ? (
            '결과 접기'
          ) : (
            <>
              결과 보기 · {group.changed} / {group.total} 변경
            </>
          )}
          <ChevronDown size={15} aria-hidden />
        </button>
      </header>
      {open && <Results group={group} />}
    </article>
  );
}

export default function RejudgeHistory() {
  const [params, setParams] = useSearchParams();
  const page = parseProblemsPage(params.get('page'));
  const problem = params.get('problem_id') ?? '';
  const client = useQueryClient();
  const query = useQuery({
    queryKey: ['practice', 'rejudges', 'requests', problem, page],
    queryFn: ({ signal }) =>
      getRejudges(signal, problem, page * pageSize, pageSize),
    refetchInterval: (q) =>
      q.state.data?.items.some((g) => g.pending) ? 5000 : 30000,
  });
  const data = query.data;
  function navigate(id: string, index = 0) {
    const next = new URLSearchParams({ view: 'rejudges' });
    if (id) next.set('problem_id', id);
    if (index) next.set('page', String(index + 1));
    setParams(next);
  }
  return (
    <>
      <div className="rejudge-tools">
        <form
          className="practice-search"
          key={problem}
          role="search"
          onSubmit={(event) => {
            event.preventDefault();
            const value = String(
              new FormData(event.currentTarget).get('number') ?? '',
            );
            navigate(value ? String(Number(value)) : '');
          }}
        >
          <label>
            <input
              name="number"
              type="search"
              inputMode="numeric"
              placeholder="문제 번호"
              aria-label="문제 번호"
              defaultValue={problem}
              maxLength={9}
              pattern="0*[1-9][0-9]{0,8}"
            />
          </label>
          <button
            className="practice-button practice-button--compact"
            type="submit"
          >
            검색
          </button>
          {problem && (
            <button
              className="practice-button practice-button--compact"
              type="button"
              onClick={() => navigate('')}
            >
              초기화
            </button>
          )}
        </form>
        <button
          className="practice-button practice-button--compact"
          type="button"
          disabled={query.isFetching}
          onClick={() =>
            void client.invalidateQueries({
              queryKey: ['practice', 'rejudges'],
            })
          }
        >
          <RefreshCw size={14} aria-hidden /> 새로고침
        </button>
      </div>
      {query.isPending && (
        <ProblemsLoading>재채점 내역을 불러오고 있습니다.</ProblemsLoading>
      )}
      {query.isError && (
        <ProblemsError
          error={query.error}
          message="재채점 내역을 불러오지 못했습니다"
          onRetry={() => void query.refetch()}
        />
      )}
      {data?.items.map((group, i) => (
        <RejudgeCard key={group.request_id} group={group} expanded={i === 0} />
      ))}
      {data && !data.items.length && (
        <p className="practice-card rejudge-empty">재채점 내역이 없습니다.</p>
      )}
      <ProblemsPager
        page={page}
        pageSize={pageSize}
        count={data?.items.length ?? 0}
        total={data?.total}
        onPageChange={(next) => navigate(problem, next)}
        disabled={query.isFetching}
      />
    </>
  );
}
