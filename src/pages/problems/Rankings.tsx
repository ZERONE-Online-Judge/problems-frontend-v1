import { useQuery } from '@tanstack/react-query';
import { useSearchParams } from 'react-router-dom';
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  GraduationCap,
  Trophy,
} from 'lucide-react';
import AccountHandle from '@/components/common/AccountHandle';
import { UserTier } from '@/components/common/UserTier';
import { requestProblems } from '@/domains/practice/api';
import Select from '@/shared/ui/Select';
import {
  ProblemsError,
  ProblemsLoading,
  ProblemsPager,
  ProblemsSearch,
} from './parts';
import './Rankings.css';

type School = { id: string; name: string };
type Result = { rank: number; solved: number } & (
  | (School & { members: number })
  | {
      handle: string;
      service_admin?: boolean;
      zoj_tier: string;
      zoj_score: number;
      solved_ac_tier: string | null;
      solved_ac_score: number | null;
      schools: string[];
      monthly_solved?: number;
    }
);
type RankingPage = {
  items: Result[];
  total: number;
  schools: School[];
  month?: string;
  current_month?: string;
  has_previous_month?: boolean;
};
const modes = [
  [
    'overall',
    '전체 랭킹',
    'ZOJ에서 해결한 공개 문제 중 난이도가 높은 100문제의 점수와 해결 수 보너스를 합산합니다. 레이팅이 같으면 더 많은 문제를 해결한 사람이 앞섭니다.',
  ],
  [
    'solved',
    '문제 풀이',
    '해결한 공개 문제 수가 많은 순입니다. 같은 문제를 여러 번 풀어도 한 번만 셉니다.',
  ],
  [
    'monthly',
    '월간 랭킹',
    '한국 시간 기준으로 해당 월에 처음 해결한 공개 문제 수를 비교합니다. 이전에 해결한 문제는 다시 풀어도 집계되지 않습니다.',
  ],
  [
    'solved_ac',
    'solved.ac 티어',
    '계정을 연동한 회원의 solved.ac 레이팅이 높은 순입니다. 연동 여부와 solved.ac 레이팅은 ZOJ 전체 랭킹에 영향을 주지 않습니다.',
  ],
  [
    'schools',
    '학교별',
    'solved.ac에 학교를 공개한 연동 회원의 ZOJ 해결 수를 학교별로 합산합니다. 학교를 선택하면 회원별 순위를 볼 수 있습니다.',
  ],
] as const;
const size = 30;
const number = (n: number) => n.toLocaleString('ko-KR');

function MonthNavigation({
  month,
  current,
  hasPrevious,
  onChange,
}: {
  month: string;
  current: string;
  hasPrevious: boolean;
  onChange: (month: string) => void;
}) {
  const [year, value] = month.split('-').map(Number);
  function move(delta: number) {
    const date = new Date(Date.UTC(year, value - 1 + delta, 1));
    const next = date.toISOString().slice(0, 7);
    onChange(next === current ? '' : next);
  }
  return (
    <div className="ranking-month" role="group" aria-label="집계 월">
      <button
        type="button"
        aria-label="이전 달"
        disabled={!hasPrevious}
        onClick={() => move(-1)}
      >
        <ChevronLeft size={18} aria-hidden />
      </button>
      <strong aria-live="polite">
        {year}년 {value}월
      </strong>
      <button
        type="button"
        aria-label="다음 달"
        disabled={month >= current}
        onClick={() => move(1)}
      >
        <ChevronRight size={18} aria-hidden />
      </button>
      {month !== current && (
        <button type="button" onClick={() => onChange('')}>
          이번 달
        </button>
      )}
    </div>
  );
}

export default function Rankings({ handle }: { handle?: string | null }) {
  const [params, setParams] = useSearchParams();
  const [order, , description] =
    modes.find(([key]) => key === params.get('order')) ?? modes[0];
  const grouped = order === 'schools';
  const monthly = order === 'monthly';
  const month = monthly ? params.get('month') : null;
  const page = Math.max(
    0,
    Math.min(1000000, Math.trunc(Number(params.get('page')) || 1) - 1),
  );
  const school = grouped ? '' : (params.get('school') ?? '');
  const q = (params.get('q') ?? '').slice(0, 120);
  function change(updates: Record<string, string>) {
    const next = new URLSearchParams(params);
    next.delete('page');
    for (const [key, value] of Object.entries(updates)) {
      if (value) next.set(key, value);
      else next.delete(key);
    }
    setParams(next);
  }
  const query = useQuery({
    queryKey: ['practice', 'rankings', order, month, school, q, page],
    queryFn: ({ signal }) =>
      requestProblems<RankingPage>(
        '/rankings?' +
          new URLSearchParams({
            order,
            ...(month && { month }),
            school,
            q,
            offset: String(page * size),
            limit: String(size),
          }),
        { signal },
      ),
    staleTime: 30000,
  });
  const data = query.data;
  const byRating = order === 'overall' || order === 'solved_ac';
  return (
    <>
      <header className="practice-page-heading">
        <h1>랭킹</h1>
        <p>ZOJ 문제집의 레이팅과 공개 문제 풀이 기록을 비교해 보세요.</p>
      </header>
      <section className="practice-card rankings">
        <nav className="practice-inner-nav" aria-label="랭킹 기준">
          {modes.map(([value, label]) => (
            <button
              key={value}
              type="button"
              aria-current={order === value ? 'page' : undefined}
              onClick={() =>
                change({
                  order: value,
                  month: '',
                  school: value === 'schools' ? '' : school,
                  q: grouped || value === 'schools' ? '' : q,
                })
              }
            >
              {label}
            </button>
          ))}
        </nav>
        <div className="ranking-controls">
          {monthly && data?.month && data.current_month && (
            <MonthNavigation
              month={data.month}
              current={data.current_month}
              hasPrevious={!!data.has_previous_month}
              onChange={(month) => change({ month })}
            />
          )}
          <p>{description}</p>
          <div className="ranking-tools">
            <strong aria-live="polite">
              {data
                ? '총 ' + number(data.total) + (grouped ? '개 학교' : '명')
                : ''}
            </strong>
            {!grouped && (
              <Select
                aria-label="학교 필터"
                value={school}
                onChange={(e) => change({ school: e.target.value })}
              >
                <option value="">모든 학교</option>
                {school && !data?.schools.some((s) => s.id === school) && (
                  <option value={school}>선택한 학교</option>
                )}
                {data?.schools.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </Select>
            )}
            <ProblemsSearch
              key={String(grouped) + q}
              label={grouped ? '학교 이름 검색' : 'ZOJ 아이디 검색'}
              initialValue={q}
              onSearch={(value) => change({ q: value })}
            />
            {(q || school) && (
              <button
                type="button"
                className="practice-button"
                onClick={() => change({ school: '', q: '' })}
              >
                초기화
              </button>
            )}
          </div>
        </div>
        {query.isPending ? (
          <ProblemsLoading>순위를 불러오고 있습니다.</ProblemsLoading>
        ) : query.isError ? (
          <ProblemsError
            error={query.error}
            message="랭킹을 불러오지 못했습니다"
            onRetry={() => void query.refetch()}
          />
        ) : (
          data && (
            <>
              {data.items.length ? (
                <ol className="ranking-list">
                  {data.items.map((row) => {
                    const person = 'handle' in row;
                    const ac = order === 'solved_ac';
                    const tier = person
                      ? ac
                        ? row.solved_ac_tier
                        : row.zoj_tier
                      : null;
                    const rating = person
                      ? ac
                        ? row.solved_ac_score
                        : row.zoj_score
                      : null;
                    const mine = person && row.handle === handle;
                    return (
                      <li
                        className="ranking-row"
                        data-me={mine || undefined}
                        key={person ? row.handle : row.id}
                      >
                        <strong className="ranking-place" data-place={row.rank}>
                          {row.rank <= 3 && <Trophy size={17} aria-hidden />}
                          {number(row.rank)}위
                        </strong>
                        {person ? (
                          <>
                            <div className="ranking-user">
                              <AccountHandle handle={row.handle} user={row}>
                                @{row.handle}
                              </AccountHandle>
                              {mine && <b>나</b>}
                              {row.schools.length > 0 && (
                                <small>{row.schools.join(' · ')}</small>
                              )}
                            </div>
                            <div className="ranking-tier">
                              <UserTier
                                tier={tier}
                                source={ac ? 'solved.ac' : undefined}
                              />
                              <span>
                                <strong>{tier}</strong>
                                <small>{ac ? 'solved.ac' : 'ZOJ'} 티어</small>
                              </span>
                            </div>
                            <div className="ranking-numbers">
                              <span>
                                <small>누적 해결</small>
                                <strong>{number(row.solved)}문제</strong>
                              </span>
                              {byRating && (
                                <span>
                                  <small>
                                    {ac ? 'solved.ac' : 'ZOJ'} 레이팅
                                  </small>
                                  <strong>{number(rating ?? 0)}점</strong>
                                </span>
                              )}
                              {monthly && row.monthly_solved !== undefined && (
                                <span>
                                  <small>월간 해결</small>
                                  <strong>
                                    {number(row.monthly_solved)}문제
                                  </strong>
                                </span>
                              )}
                            </div>
                          </>
                        ) : (
                          <>
                            <button
                              className="ranking-school"
                              onClick={() =>
                                change({
                                  order: 'solved',
                                  school: row.id,
                                  q: '',
                                })
                              }
                            >
                              <GraduationCap size={20} aria-hidden />
                              {row.name}
                              <ArrowRight size={15} aria-hidden />
                            </button>
                            <div className="ranking-numbers">
                              <span>
                                <small>연동 회원</small>
                                <strong>{number(row.members)}명</strong>
                              </span>
                              <span>
                                <small>해결 수 합계</small>
                                <strong>{number(row.solved)}문제</strong>
                              </span>
                            </div>
                          </>
                        )}
                      </li>
                    );
                  })}
                </ol>
              ) : (
                <div className="practice-state" role="status">
                  {q || school
                    ? '조건에 맞는 결과가 없습니다.'
                    : monthly
                      ? '이 달에 처음 해결한 공개 문제가 없습니다.'
                      : '아직 표시할 순위가 없습니다.'}
                </div>
              )}
              <ProblemsPager
                page={page}
                pageSize={size}
                count={data.items.length}
                total={data.total}
                onPageChange={(i) => change({ page: String(i + 1) })}
              />
            </>
          )
        )}
      </section>
    </>
  );
}
