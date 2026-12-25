import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Flame } from 'lucide-react';
import './ProfileActivity.css';

import type { ProfileDay } from '@/domains/practice/publicProfile';

type Props = {
  activity: ProfileDay[];
  today: string;
  streak: { current: number; longest: number };
};

// Calendar keys are already KST dates. UTC arithmetic avoids changing days in the viewer's time zone.
function calendar(year: number, activity: ProfileDay[]) {
  const start = Date.UTC(year, 0, 1);
  const end = Date.UTC(year + 1, 0, 1);
  const offset = new Date(start).getUTCDay();
  const byDay = new Map(activity.map((d) => [d.date, d]));
  const days = [];
  for (let ms = start; ms < end; ms += 86400000) {
    const day = new Date(ms);
    const date = day.toISOString().slice(0, 10);
    const { submissions = 0, solved = 0 } = byDay.get(date) ?? {};
    days.push({
      date,
      submissions,
      solved,
      column: Math.floor((offset + days.length) / 7) + 2,
      month: day.getUTCMonth() + 1,
      day: day.getUTCDate(),
      row: day.getUTCDay() + 2,
    });
  }
  return days;
}

function DayGrid({
  year,
  activity,
  today,
}: Pick<Props, 'activity' | 'today'> & { year: number }) {
  const days = useMemo(() => calendar(year, activity), [year, activity]);
  const last = days.findLastIndex((d) => d.date <= today);
  const [index, setIndex] = useState(last);
  const grid = useRef<HTMLDivElement>(null);
  const chosen = days[index];
  const describe = (day: typeof chosen) =>
    day.month +
    '월 ' +
    day.day +
    '일 제출 ' +
    day.submissions +
    '건, 새로 푼 문제 ' +
    day.solved +
    '개';
  useEffect(() => {
    const el = grid.current;
    const current = el?.querySelector<HTMLElement>('[tabindex="0"]');
    if (el && current)
      el.scrollLeft =
        current.offsetLeft - el.clientWidth + current.offsetWidth + 12;
  }, [year]);
  return (
    <>
      <div className="solver-heat-scroll" ref={grid}>
        <div
          className="solver-heat"
          role="group"
          aria-label={year + '년 날짜별 활동'}
          style={{
            gridTemplateColumns:
              '18px repeat(' +
              (days[days.length - 1].column - 1) +
              ',minmax(var(--solver-day-size,10px),1fr))',
          }}
        >
          <div className="solver-weekdays" aria-hidden>
            <span>월</span>
            <span>수</span>
            <span>금</span>
          </div>
          {days.map(
            (d) =>
              d.day === 1 && (
                <span
                  className="solver-month"
                  key={d.month}
                  style={{ gridColumn: d.column + ' / span 3', gridRow: 1 }}
                >
                  {d.month}월
                </span>
              ),
          )}
          {days.map((d, i) => {
            const style = { gridColumn: d.column, gridRow: d.row };
            if (i > last)
              return (
                <span className="solver-future" key={d.date} style={style} />
              );
            return (
              <button
                key={d.date}
                style={style}
                data-level={
                  d.solved
                    ? Math.min(d.solved, 4)
                    : d.submissions
                      ? 'attempt'
                      : 0
                }
                type="button"
                aria-label={describe(d)}
                aria-current={d.date === today ? 'date' : undefined}
                tabIndex={i === index ? 0 : -1}
                onClick={() => setIndex(i)}
                onMouseEnter={() => setIndex(i)}
                onFocus={() => setIndex(i)}
                onKeyDown={(event) => {
                  const delta = (
                    {
                      ArrowLeft: -7,
                      ArrowRight: 7,
                      ArrowDown: 1,
                      ArrowUp: -1,
                    } as Record<string, number>
                  )[event.key];
                  if (!delta) return;
                  event.preventDefault();
                  const target = Math.max(0, Math.min(last, i + delta));
                  grid.current?.querySelectorAll('button')[target]?.focus();
                }}
              />
            );
          })}
        </div>
      </div>
      <div className="solver-day-note">
        <span>{describe(chosen)}</span>
        <span className="solver-legend">
          <i data-level="attempt" />
          제출만 <i data-level="1" />
          1개 <i data-level="2" />
          2개 <i data-level="3" />
          3개 <i data-level="4" />
          4개 이상
        </span>
      </div>
    </>
  );
}

export function ProfileActivity({ activity, today, streak }: Props) {
  const currentYear = Number(today.slice(0, 4));
  const firstYear = Number((activity[0]?.date ?? today).slice(0, 4));
  const [year, setYear] = useState(currentYear);
  const done = activity.some((d) => d.date === today && d.solved > 0);
  return (
    <section className="solver-activity" aria-label="풀이 활동">
      <div className="solver-activity-head">
        <h3>
          <Flame size={19} aria-hidden />
          현재 스트릭 <strong>{streak.current}일</strong>
        </h3>
        <span>최장 {streak.longest}일</span>
        <div className="solver-year">
          <button
            type="button"
            aria-label="이전 연도"
            disabled={year <= firstYear}
            onClick={() => setYear(year - 1)}
          >
            <ChevronLeft size={16} />
          </button>
          <b>{year}년</b>
          <button
            type="button"
            aria-label="다음 연도"
            disabled={year >= currentYear}
            onClick={() => setYear(year + 1)}
          >
            <ChevronRight size={16} />
          </button>
        </div>
      </div>
      <p className="solver-note">
        {done ? '오늘 풀이를 마쳤습니다. ' : ''}매일 새 문제를 풀면 이어집니다. (한국
        시간 기준)
      </p>
      <DayGrid key={year} year={year} activity={activity} today={today} />
    </section>
  );
}
