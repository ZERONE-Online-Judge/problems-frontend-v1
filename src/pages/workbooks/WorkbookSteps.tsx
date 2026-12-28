import CatalogHeading from '@/pages/problems/CatalogHeading';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowRight,
  CheckCircle2,
  ChevronRight,
  BookOpen,
  SquareTerminal,
  Blocks,
  Network,
  Trophy,
  Layers,
} from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { tokenQueryIdentity } from '@/domains/identityAccess/queryIdentity';
import {
  listWorkbookSteps,
  workbookPath,
  workbookQueryKey,
  type WorkbookStep,
} from '@/domains/practice/workbooks';
import {
  ProblemsError,
  ProblemsLoading,
  type ProblemsAccess,
} from '@/pages/problems/parts';
import './WorkbookSteps.css';

function totals(items: WorkbookStep[]) {
  const count = items.reduce((sum, item) => sum + item.problem_count, 0);
  const solved = items.reduce(
    (sum, item) => sum + (item.my_progress?.solved_count ?? 0),
    0,
  );
  return { count, solved };
}

const chapterIcons = [SquareTerminal, Blocks, Layers, Network, Trophy];

function StepRow({ item, chapter }: { item: WorkbookStep; chapter: string }) {
  const solved = item.my_progress?.solved_count;
  const complete = solved === item.problem_count;
  return (
    <li>
      <Link
        className="learning-step"
        to={workbookPath(item.id)}
        state={{ chapter }}
      >
        <span className="step-number">
          {String(item.step).padStart(2, '0')}
          <span className="sr-only">단계</span>
        </span>
        <div className="step-copy">
          <strong>{item.title.replace(/^\d+단계 \u00b7 /, '')}</strong>
          <p>{item.description}</p>
        </div>
        <div className="step-result" data-complete={complete}>
          {complete && <CheckCircle2 size={16} aria-label="완료" />}
          {solved !== undefined && (
            <>
              <b>{solved}</b> /{' '}
            </>
          )}
          {item.problem_count}문제
          {solved !== undefined && (
            <progress
              max={item.problem_count}
              value={solved}
              aria-label={item.step + '단계 해결한 문제'}
            />
          )}
        </div>
        <ChevronRight size={17} aria-hidden />
      </Link>
    </li>
  );
}

export default function WorkbookSteps({ access }: { access: ProblemsAccess }) {
  const [search, setSearch] = useSearchParams();
  const query = useQuery({
    queryKey: [...workbookQueryKey, 'steps', tokenQueryIdentity(access.token)],
    queryFn: ({ signal }) => listWorkbookSteps(signal, access.token),
    refetchOnMount: 'always',
  });
  const description = '입출력부터 최대 유량까지 차례로 연습하세요.';
  if (query.isPending || query.isError)
    return (
      <>
        <CatalogHeading description={description} />
        {query.isPending ? (
          <ProblemsLoading>단계별 문제를 불러오고 있습니다.</ProblemsLoading>
        ) : (
          <ProblemsError
            error={query.error}
            message="단계별 문제를 불러오지 못했습니다"
            onRetry={() => void query.refetch()}
          />
        )}
      </>
    );
  const items = query.data.items;
  const chapters = [...new Set(items.map((item) => item.chapter))];
  const chapter = search.get('chapter');
  const active = chapter && chapters.includes(chapter) ? chapter : '';
  const ChapterIcon = chapterIcons[chapters.indexOf(active)] ?? BookOpen;
  const visible = active
    ? items.filter((item) => item.chapter === active)
    : items;
  const { count, solved } = totals(visible);
  const personal = visible.some((item) => item.my_progress);
  const next = visible.find(
    (item) => (item.my_progress?.solved_count ?? 0) < item.problem_count,
  );
  return (
    <div className="learning-path">
      <CatalogHeading description={description}>
        {next && (
          <Link
            className="practice-button practice-button--primary"
            to={workbookPath(next.id)}
            state={{ chapter: active }}
          >
            {next.step}단계 {solved ? '이어 풀기' : '시작하기'}{' '}
            <ArrowRight size={16} aria-hidden />
          </Link>
        )}
      </CatalogHeading>
      {!items.length ? (
        <div className="practice-state">현재 공개된 단계가 없습니다.</div>
      ) : (
        <>
          <nav className="learning-filters" aria-label="학습 과정">
            {['', ...chapters].map((name) => (
              <button
                key={name}
                type="button"
                aria-pressed={active === name}
                onClick={() => {
                  if (name !== active) setSearch(name ? { chapter: name } : {});
                }}
              >
                {name || '전체 과정'}
              </button>
            ))}
          </nav>
          <div className="learning-summary">
            <span>
              {visible.length}단계 {count}문제
            </span>
            {personal ? (
              <span className="learning-progress">
                <progress
                  value={solved}
                  max={count}
                  aria-label="선택한 과정 진도"
                />
                <b>
                  {solved} / {count} 해결
                </b>
              </span>
            ) : (
              <span>로그인하면 내 진도를 볼 수 있습니다.</span>
            )}
          </div>
          {active ? (
            <section className="practice-card learning-chapter">
              <header>
                <ChapterIcon size={20} aria-hidden />
                <h2>{active}</h2>
                <span>{personal ? '내가 푼 문제 / 전체' : '문제 수'}</span>
              </header>
              <ol>
                {visible.map((item) => (
                  <StepRow key={item.id} item={item} chapter={active} />
                ))}
              </ol>
            </section>
          ) : (
            <div className="practice-card learning-overview">
              <table aria-label="전체 과정 한눈에 보기">
                <thead>
                  <tr>
                    <th scope="col">과정</th>
                    <th scope="col">단계</th>
                    <th scope="col">{personal ? '해결 / 전체' : '문제 수'}</th>
                    {personal && <th scope="col">진행률</th>}
                    <th scope="col">
                      <span className="sr-only">과정 보기</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {chapters.map((name, i) => {
                    const rows = items.filter((item) => item.chapter === name);
                    const Icon = chapterIcons[i] ?? BookOpen;
                    const chapterTotals = totals(rows);
                    const percent = chapterTotals.count
                      ? Math.floor(
                          (chapterTotals.solved * 100) / chapterTotals.count,
                        )
                      : 0;
                    return (
                      <tr
                        key={name}
                        data-current={personal && next?.chapter === name}
                      >
                        <th scope="row">
                          <Link
                            to={{
                              search:
                                '?' + new URLSearchParams({ chapter: name }),
                            }}
                          >
                            <Icon size={19} aria-hidden />
                            {name}
                          </Link>
                        </th>
                        <td>
                          {rows[0].step}
                          {rows.length > 1 && '–' + rows[rows.length - 1].step}
                        </td>
                        <td>
                          {personal && (
                            <>
                              <b>{chapterTotals.solved}</b> /{' '}
                            </>
                          )}
                          {chapterTotals.count}
                        </td>
                        {personal && (
                          <td>
                            <div
                              className="chapter-progress"
                              data-done={percent === 100}
                            >
                              <progress
                                aria-label={name + ' 진행률'}
                                value={percent}
                                max={100}
                              />
                              {percent}%
                            </div>
                          </td>
                        )}
                        <td>
                          <ChevronRight size={17} aria-hidden />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </div>
  );
}
