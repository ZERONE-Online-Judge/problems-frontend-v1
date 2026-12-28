import { useState } from 'react';
import ModalDialog from '@/shared/ui/ModalDialog';
import { useQuery } from '@tanstack/react-query';
import { useSearchParams } from 'react-router-dom';
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Info,
  Trophy,
} from 'lucide-react';
import AccountHandle, {
  StatusMessage,
  AffiliationIcon,
  Affiliations,
} from '@/components/common/AccountHandle';
import type { Affiliation } from '@/domains/practice/publicProfile';
import { UserTier } from '@/components/common/UserTier';
import {
  requestPublicProblems,
  type AvatarFields,
} from '@/domains/practice/api';
import Select from '@/shared/ui/Select';
import {
  ProblemsError,
  ProblemsLoading,
  ProblemsPager,
  ProblemsSearch,
} from './parts';
import './Rankings.css';

const periods = {
  daily: {
    unit: 'day',
    metric: 'daily_solved',
    label: '일간 해결',
    previous: '전날',
    next: '다음 날',
    today: '오늘',
  },
  weekly: {
    unit: 'week',
    metric: 'weekly_solved',
    label: '주간 해결',
    previous: '이전 주',
    next: '다음 주',
    today: '이번 주',
  },
  monthly: {
    unit: 'month',
    metric: 'monthly_solved',
    label: '월간 해결',
    previous: '이전 달',
    next: '다음 달',
    today: '이번 달',
  },
} as const;
type Period = (typeof periods)[keyof typeof periods];
type Unit = Period['unit'];
type Result = { rank: number; solved: number } & (
  | (Affiliation & { members: number })
  | ({
      handle: string;
      status_message?: string;
      service_admin?: boolean;
      zoj_tier: string;
      zoj_score: number;
      solved_ac_tier: string | null;
      solved_ac_score: number | null;
      schools: string[];
      affiliations?: Affiliation[];
    } & AvatarFields &
      Partial<Record<Period['metric'], number>>)
);
type RankingPage = {
  items: Result[];
  mine?: Extract<Result, { handle: string }>;
  total: number;
  schools: Affiliation[];
} & Partial<Record<Unit | `current_${Unit}`, string>> &
  Partial<Record<`has_previous_${Unit}`, boolean>>;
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
    'daily',
    '일간 랭킹',
    '한국 시간으로 자정부터 하루 동안 처음 해결한 공개 문제 수를 비교합니다. 이전에 해결한 문제는 다시 풀어도 집계되지 않습니다.',
  ],
  [
    'weekly',
    '주간 랭킹',
    '한국 시간으로 월요일부터 일요일까지 처음 해결한 공개 문제 수를 비교합니다. 이전에 해결한 문제는 다시 풀어도 집계되지 않습니다.',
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
    '학교/회사별',
    '각 학교와 회사에 소속된 회원이 ZOJ에서 해결한 공개 문제 수를 합산합니다. solved.ac에 여러 학교나 회사를 공개한 회원은 각 소속에 한 번씩 집계됩니다. 소속을 선택하면 회원별 순위를 볼 수 있습니다.',
  ],
] as const;
const size = 30;
const number = (n: number) => n.toLocaleString('ko-KR');

function PeriodNavigation({
  period,
  data,
  onChange,
}: {
  period: Period;
  data: RankingPage;
  onChange: (value: string) => void;
}) {
  const { unit } = period;
  const selected = data[unit];
  const current = data[`current_${unit}`];
  if (!selected || !current) return null;
  // Use the server's KST calendar dates regardless of the browser time zone.
  const [year, month, day = 1] = selected.split('-').map(Number);
  const date = (days: number, months = 0) =>
    new Date(Date.UTC(year, month - 1 + months, day + days));
  let label = `${year}년 ${month}월`;
  if (unit === 'day') label += ` ${day}일`;
  if (unit === 'week') {
    const end = date(6);
    const endYear =
      end.getUTCFullYear() === year ? '' : `${end.getUTCFullYear()}. `;
    label = `${year}. ${month}. ${day}. ~ ${endYear}${end.getUTCMonth() + 1}. ${end.getUTCDate()}.`;
  }
  function move(delta: number) {
    const target =
      unit === 'month'
        ? date(0, delta)
        : date(delta * (unit === 'week' ? 7 : 1));
    const next = target.toISOString().slice(0, unit === 'month' ? 7 : 10);
    onChange(next === current ? '' : next);
  }
  return (
    <div className="ranking-period" role="group" aria-label="집계 기간">
      <div className="ranking-period-range">
        <button
          type="button"
          aria-label={period.previous}
          disabled={!data[`has_previous_${unit}`]}
          onClick={() => move(-1)}
        >
          <ChevronLeft size={18} aria-hidden />
        </button>
        <strong aria-live="polite">{label}</strong>
        <button
          type="button"
          aria-label={period.next}
          disabled={selected >= current}
          onClick={() => move(1)}
        >
          <ChevronRight size={18} aria-hidden />
        </button>
      </div>
      {selected !== current && (
        <button type="button" onClick={() => onChange('')}>
          {period.today}
        </button>
      )}
    </div>
  );
}

export default function Rankings({
  handle,
  token,
}: {
  handle?: string | null;
  token?: string;
}) {
  const [info, setInfo] = useState<(typeof modes)[number] | null>(null);
  const [params, setParams] = useSearchParams();
  const [order] =
    modes.find(([key]) => key === params.get('order')) ?? modes[0];
  const grouped = order === 'schools';
  const period =
    order === 'daily' || order === 'weekly' || order === 'monthly'
      ? periods[order]
      : null;
  const selected = period ? params.get(period.unit) : null;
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
    queryKey: [
      'practice',
      'rankings',
      order,
      selected,
      school,
      q,
      page,
      handle,
    ],
    queryFn: ({ signal }) =>
      requestPublicProblems<RankingPage>(
        '/rankings?' +
          new URLSearchParams({
            order,
            ...(period && selected && { [period.unit]: selected }),
            school,
            q,
            offset: String(page * size),
            limit: String(size),
          }),
        { signal, token },
      ),
    staleTime: 0,
  });
  const data = query.data;
  const byRating = order === 'overall' || order === 'solved_ac';
  const featured =
    !grouped &&
    data?.mine &&
    data.mine.handle === handle &&
    !data.items.some((row) => 'handle' in row && row.handle === handle)
      ? data.mine
      : null;
  function renderRow(row: Result, featured = false) {
    const person = 'handle' in row;
    const periodSolved = person && period ? row[period.metric] : undefined;
    const ac = order === 'solved_ac';
    const tier = person ? (ac ? row.solved_ac_tier : row.zoj_tier) : null;
    const rating = person ? (ac ? row.solved_ac_score : row.zoj_score) : null;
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
              <AccountHandle handle={row.handle} user={row} withAvatar>
                @{row.handle}
              </AccountHandle>
              {mine && <b>{featured ? '내 순위' : '나'}</b>}
              <StatusMessage message={row.status_message} />
              <Affiliations
                items={
                  row.affiliations ??
                  row.schools.map((name, index) => ({
                    id: String(index),
                    name,
                    kind: 'school',
                  }))
                }
              />
            </div>
            <div className="ranking-tier">
              <UserTier tier={tier} source={ac ? 'solved.ac' : undefined} />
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
                  <small>{ac ? 'solved.ac' : 'ZOJ'} 레이팅</small>
                  <strong>{number(rating ?? 0)}점</strong>
                </span>
              )}
              {period && periodSolved !== undefined && (
                <span>
                  <small>{period.label}</small>
                  <strong>{number(periodSolved)}문제</strong>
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
              <AffiliationIcon kind={row.kind} size={20} />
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
  }
  return (
    <>
      <header className="practice-page-heading">
        <h1>랭킹</h1>
        <p>ZOJ 문제집의 레이팅과 공개 문제 풀이 기록을 비교해 보세요.</p>
      </header>
      <section className="practice-card rankings">
        <nav className="practice-inner-nav" aria-label="랭킹 기준">
          {modes.map((mode) => {
            const [value, label] = mode;
            return (
              <span key={value} className="ranking-mode">
                <button
                  type="button"
                  aria-current={order === value ? 'page' : undefined}
                  onClick={() =>
                    change({
                      order: value,
                      day: '',
                      week: '',
                      month: '',
                      school: value === 'schools' ? '' : school,
                      q: grouped || value === 'schools' ? '' : q,
                    })
                  }
                >
                  {label}
                </button>
                <button
                  type="button"
                  className="ranking-info"
                  aria-label={label + ' 산정 기준'}
                  aria-haspopup="dialog"
                  onClick={() => setInfo(mode)}
                >
                  <Info size={15} aria-hidden />
                </button>
              </span>
            );
          })}
        </nav>
        {info && (
          <ModalDialog
            size="sm"
            title={info[1] + ' 산정 기준'}
            onClose={() => setInfo(null)}
          >
            <p className="ranking-explanation">{info[2]}</p>
          </ModalDialog>
        )}
        <div className="ranking-controls">
          {period && data && (
            <PeriodNavigation
              period={period}
              data={data}
              onChange={(value) => change({ [period.unit]: value })}
            />
          )}
          <div className="ranking-tools">
            <strong aria-live="polite">
              {data
                ? '총 ' + number(data.total) + (grouped ? '개 소속' : '명')
                : ''}
            </strong>
            {!grouped && (
              <Select
                aria-label="학교/회사 필터"
                value={school}
                onChange={(e) => change({ school: e.target.value })}
              >
                <option value="">모든 학교/회사</option>
                {school && !data?.schools.some((s) => s.id === school) && (
                  <option value={school}>선택한 학교/회사</option>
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
              label={grouped ? '학교/회사 이름 검색' : 'ZOJ 아이디 검색'}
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
              {featured && (
                <ol className="ranking-list ranking-self" aria-label="내 순위">
                  {renderRow(featured, true)}
                </ol>
              )}
              {data.items.length ? (
                <ol className="ranking-list">
                  {data.items.map((row) => renderRow(row))}
                </ol>
              ) : (
                <div className="practice-state" role="status">
                  {q || school
                    ? '조건에 맞는 결과가 없습니다.'
                    : period
                      ? '이 기간에 처음 해결한 공개 문제가 없습니다.'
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
