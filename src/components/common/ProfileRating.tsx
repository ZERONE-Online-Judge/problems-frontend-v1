import { useId, useState } from 'react';
import { Link } from 'react-router-dom';
import { SolvedAccountStatus } from './SolvedAccount';
import { UserTier } from './UserTier';
import { positionProfileTip } from './positionProfileTip';
import {
  ProblemTier,
  ProblemTierLabel,
} from '@/components/problem/ProblemTier';
import { problemPath } from '@/domains/practice/api';
import { formatProblemNumber } from '@/domains/practice/problemNumber';
import './ProfileRating.css';

import type {
  SolvedProblem,
  Rating,
  Point,
} from '@/domains/practice/publicProfile';

export function RatingSummary({
  rating: r,
  rank,
  linked,
}: {
  rating: Rating;
  rank: number | null;
  linked: boolean;
}) {
  const progress =
    r.next_score === null
      ? 100
      : (100 * (r.score - r.floor)) / (r.next_score - r.floor);
  return (
    <section className="solver-rating" aria-label="ZOJ 레이팅">
      <div className="solver-tier">
        <UserTier tier={r.tier} />
        <div>
          <strong>{r.tier}</strong>
          <span>
            레이팅 <b>{r.score.toLocaleString('ko-KR')}</b>
          </span>
        </div>
      </div>
      <div className="solver-progress">
        <div>
          {r.next_score === null ? (
            <b>최고 티어 달성</b>
          ) : (
            <>
              <span>
                <b>{r.next_tier}</b>까지{' '}
                <strong>{r.next_score - r.score}점</strong>
              </span>
              <span>
                {r.score.toLocaleString('ko-KR')} /{' '}
                {r.next_score.toLocaleString('ko-KR')}
              </span>
            </>
          )}
        </div>
        <div className="solver-track">
          <span style={{ width: progress + '%' }} />
        </div>
      </div>
      <div className="solver-rank">
        <span className="sr-only">ZOJ 전체 순위</span>
        <strong>{rank ? rank.toLocaleString('ko-KR') + '위' : '—'}</strong>
      </div>
      {!linked && <SolvedAccountStatus />}
    </section>
  );
}

const day = 86400000;
const ranges = ['90일', '1년', '전체'] as const;
type Range = (typeof ranges)[number];

function plot(history: Point[], today: string, range: Range) {
  const end = Date.parse(today);
  const start =
    range === '전체'
      ? Math.min(Date.parse(history[0].date), end - day)
      : end - day * (range === '90일' ? 89 : 364);
  const events = history.map((p) => ({
    time: Date.parse(p.date),
    score: p.score,
  }));
  const initial = events.findLast((p) => p.time <= start)?.score ?? 0;
  const last = events[events.length - 1].score;
  const span = Math.max(4, last - initial);
  const step = Math.ceil(span / 4);
  const low = Math.max(0, Math.min(initial, last - step * 4));
  const high = low + step * 4;
  const x = (t: number) => ((t - start) / (end - start)) * 1000;
  const y = (score: number) => ((high - score) / (high - low)) * 160;
  const path =
    'M0 ' +
    y(initial) +
    events
      .filter((p) => p.time > start)
      .map((p) => 'H' + x(p.time) + 'V' + y(p.score))
      .join('') +
    'H1000';
  return { start, end, events, path, high, step, y };
}

function RatingHistory({
  history,
  today,
}: {
  history: Point[];
  today: string;
}) {
  const [range, setRange] = useState<Range>('1년');
  const [cursor, setCursor] = useState<number | null>(null);
  const gradient = useId();
  if (!history.length)
    return (
      <p className="solver-empty">첫 문제를 풀면 레이팅 변화가 표시됩니다.</p>
    );
  const { start, end, events, path, step, high, y } = plot(
    history,
    today,
    range,
  );
  const time = Math.min(end, Math.max(start, cursor ?? end));
  const score = events.findLast((p) => p.time <= time)?.score ?? 0;
  const date = (ms: number) =>
    new Date(ms).toISOString().slice(0, 10).replaceAll('-', '.');
  const percent = ((time - start) / (end - start)) * 100;
  return (
    <section className="solver-history">
      <div className="solver-section-title">
        <h3>레이팅 변화</h3>
        <div className="solver-periods" role="group" aria-label="조회 기간">
          {ranges.map((value) => (
            <button
              key={value}
              type="button"
              aria-pressed={range === value}
              onClick={() => {
                setRange(value);
                setCursor(null);
              }}
            >
              {value}
            </button>
          ))}
        </div>
      </div>
      <div className="solver-graph-value">
        {date(time)} <b>{score.toLocaleString('ko-KR')}점</b>
      </div>
      <div className="solver-plot">
        {Array.from({ length: 5 }, (_, i) => (
          <span className="solver-axis" key={i} style={{ top: i * 25 + '%' }}>
            {high - i * step}
          </span>
        ))}
        <svg viewBox="0 0 1000 160" preserveAspectRatio="none" aria-hidden>
          <defs>
            <linearGradient id={gradient} x2="0" y2="1">
              <stop stopColor="currentColor" stopOpacity=".17" />
              <stop offset="1" stopColor="currentColor" stopOpacity=".015" />
            </linearGradient>
          </defs>
          <path fill={'url(#' + gradient + ')'} d={path + 'V160H0Z'} />
          <path
            fill="none"
            d={path}
            stroke="currentColor"
            strokeWidth={2.25}
            vectorEffect="non-scaling-stroke"
            strokeLinejoin="round"
          />
        </svg>
        <span
          className="solver-point"
          style={{ left: percent + '%', top: y(score) / 1.6 + '%' }}
        />
        <input
          type="range"
          aria-label="날짜별 레이팅"
          min={0}
          max={(end - start) / day}
          value={(time - start) / day}
          aria-valuetext={date(time) + ' ' + score + '점'}
          onChange={(e) => setCursor(start + Number(e.target.value) * day)}
          onMouseMove={(e) => {
            const box = e.currentTarget.getBoundingClientRect();
            setCursor(
              start +
                Math.round(
                  (((e.clientX - box.left) / box.width) * (end - start)) / day,
                ) *
                  day,
            );
          }}
          onMouseLeave={() => setCursor(null)}
        />
        <div className="solver-dates">
          <span>{date(start)}</span>
          <span>{date(end)}</span>
        </div>
      </div>
      <p className="solver-note">
        현재 공개된 문제의 난이도와 처음 맞힌 날짜로 계산합니다. 난이도가 바뀌면
        과거 레이팅도 달라집니다.
      </p>
    </section>
  );
}

export function TopProblems({
  problems,
  close,
}: {
  problems: SolvedProblem[];
  close: () => void;
}) {
  const [selected, setSelected] = useState(0);
  const [tip, setTip] = useState<number | null>(null);
  function reveal(link: HTMLAnchorElement, index: number) {
    positionProfileTip(link);
    setSelected(index);
    setTip(index);
  }
  const active = problems[selected] ?? problems[0];
  const describe = (p: SolvedProblem) =>
    formatProblemNumber(p.id) +
    ' ' +
    p.title +
    ' · ' +
    ProblemTierLabel({ problem: p });
  return (
    <section className="solver-top">
      <div className="solver-section-title">
        <h3>해결한 상위 100문제</h3>
        <span>난이도순 · {problems.length}개</span>
      </div>
      {active ? (
        <>
          <div className="solver-badges">
            {problems.map((p, i) => (
              <Link
                key={p.id}
                to={problemPath(p.id)}
                onClick={close}
                onFocus={(e) => reveal(e.currentTarget, i)}
                onMouseEnter={(e) => reveal(e.currentTarget, i)}
                onBlur={() => setTip(null)}
                onMouseLeave={() => setTip(null)}
                onKeyDown={(e) => {
                  if (e.key === 'Escape' && tip !== null) {
                    e.preventDefault();
                    e.stopPropagation();
                    setTip(null);
                  }
                }}
                aria-label={describe(p)}
                data-selected={p.id === active.id || undefined}
              >
                <ProblemTier problem={p} />
                <span className="solver-problem-tip" aria-hidden data-open={tip === i || undefined}>
                  {p.title} · {ProblemTierLabel({ problem: p })}
                </span>
              </Link>
            ))}
          </div>
        </>
      ) : (
        <p className="solver-empty">
          난이도가 있는 문제를 풀면 여기에 표시됩니다.
        </p>
      )}
    </section>
  );
}

export function ProfileRating({
  rating,
  today,
}: {
  rating: Rating;
  today: string;
}) {
  return (
    <div className="solver-rating-details">
      <div className="solver-formula">
        <span>
          상위 문제 <b>{rating.base.toLocaleString('ko-KR')}점</b>
        </span>{' '}
        +{' '}
        <span>
          해결 수 보너스 <b>{rating.bonus}점</b>
        </span>
      </div>
      <RatingHistory history={rating.history} today={today} />
    </div>
  );
}
