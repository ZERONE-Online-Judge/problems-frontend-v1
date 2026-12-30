import { Medal } from 'lucide-react';
import { useId, useState } from 'react';
import { useProfileContests } from '@/domains/practice/accountProfile';
import { positionProfileTip } from './positionProfileTip';

const medals = { gold: '금상', silver: '은상', bronze: '동상' };

function BronzeCrest() {
  const [open, setOpen] = useState(false);
  function show(target: HTMLElement) {
    positionProfileTip(target);
    setOpen(true);
  }
  return (
    <span
      className="solver-bronze-crest"
      role="img"
      aria-label={medals.bronze}
      tabIndex={0}
      onMouseEnter={(event) => show(event.currentTarget)}
      onFocus={(event) => show(event.currentTarget)}
      onMouseLeave={() => setOpen(false)}
      onBlur={() => setOpen(false)}
      onKeyDown={(event) => {
        if (open && event.key === 'Escape') {
          event.preventDefault();
          event.stopPropagation();
          setOpen(false);
        }
      }}
    >
      <BronzeIcon />
      <span className="solver-problem-tip" data-open={open || undefined} aria-hidden>
        {medals.bronze}
      </span>
    </span>
  );
}

function BronzeIcon() {
  const id = useId();
  return (
    <svg
      aria-hidden
      viewBox="-4 -3 30 28"
      width="26"
      height="24"
    >
      <defs>
        <linearGradient id={id} x2=".35" y2="1">
          <stop stopColor="#ffca8d" />
          <stop offset=".37" stopColor="#c36a37" />
          <stop offset="1" stopColor="#76321b" />
        </linearGradient>
      </defs>
      {[false, true].map((right) => (
        <g key={String(right)} transform={right ? 'translate(22 0) scale(-1 1)' : undefined}>
          <path d="M4 7-3.5 1l1 7 3 3-3-1 2.8 5.5L5 19z" fill="#a7522a" />
          <path d="M-3.5 1 4 6v5l-6.5-5ZM-2.5 10 4 12v4z" fill="#ec9958" />
          <path d="M-3.5 1 4 6v2ZM-2.5 10 4 12v1.6z" fill="#ffdaa1" />
        </g>
      ))}
      <path d="M11 .2 21.4 3.8v8.7L19 18l-8 5.6L3 18 .6 12.5V3.8z"
        fill="#f5ae70" stroke="#9c4925" strokeWidth=".7" />
      <path d="M11 2.1 19.6 5v7.2l-2 4.6-6.6 4.6-6.6-4.6-2-4.6V5z"
        fill={`url(#${id})`} />
      <path d="M.6 3.8 11 .2 21.4 3.8 19.6 5 11 2.1 2.4 5Z" fill="#ffe0a7" />
      <path d="M2.4 12.2 4.4 16.8 11 21.4l6.6-4.6 2-4.6-4.1 4.1L11 18.8l-4.5-2.5z" fill="#e78a4a" />
      <path d="M11-2.5 15 1l-4 3.5L7 1Z" fill="#b75a2b" />
      <path d="M11-2.5 15 1H7Z" fill="#ffbc71" />
      <path d="M11-2.5 12.4 1 11 4.5 9.6 1Z" fill="#fff1c6" />
      <path d="M7.5 6.5h7v2.7c0 2.1-1 3.5-2.7 4v1.5h1.8l.8 1.6H7.6l.8-1.6h1.8v-1.5c-1.7-.5-2.7-1.9-2.7-4z" fill="white" />
      <path d="M8 7.8H5.4q.2 4 4 4M14 7.8h2.6q-.2 4-4 4" fill="none" stroke="white" strokeWidth="1.3" />
    </svg>
  );
}

export function ProfileContests({ handle }: { handle: string }) {
  const query = useProfileContests(handle);
  if (query.isPending)
    return (
      <p className="solver-message" role="status">
        대회 기록을 불러오는 중입니다.
      </p>
    );
  if (query.isError)
    return (
      <p className="solver-message" role="alert">
        대회 기록을 불러오지 못했습니다.{' '}
        <button
          className="zoj-modal-action"
          type="button"
          onClick={() => void query.refetch()}
        >
          다시 시도
        </button>
      </p>
    );
  const { contests, own } = query.data;
  return (
    <section className="solver-contests">
      <header>
        <h3>
          참가한 대회 <b>{contests.length}</b>
        </h3>
        {Object.entries(medals).map(([key, label]) => {
          const count = contests.filter((row) => row.medal === key).length;
          return count ? (
            <span data-medal={key} key={key}>
              {label} {count}
            </span>
          ) : null;
        })}
      </header>
      {contests.map((row) => (
        <article key={JSON.stringify([row.start, row.title, row.division])}>
          <div>
            <strong>
              {row.title}
              {row.medal === 'bronze' && <BronzeCrest />}
            </strong>
            <p>
              {new Date(row.start).toLocaleDateString('ko-KR', {
                timeZone: 'Asia/Seoul',
              })}{' '}
              {row.division}
            </p>
          </div>
          {row.medal && row.medal !== 'bronze' && (
            <span data-medal={row.medal}>
              <Medal size={16} aria-hidden />
              {medals[row.medal]}
            </span>
          )}
          <div>
            {row.rank ? (
              <>
                <strong>
                  {row.rank}위 / {row.teams}팀
                </strong>
                <p>
                  {row.score}
                  {row.scoring === 'ioi' ? '점' : '문제 해결'}
                </p>
              </>
            ) : (
              <p>{row.ended ? '순위 미공개' : '진행 중'}</p>
            )}
          </div>
        </article>
      ))}
      {!contests.length ? (
        <p>
          {own
            ? '아직 참가한 대회가 없습니다.'
            : '공개된 대회 기록이 없습니다.'}
        </p>
      ) : (
        <p>
          {own
            ? '비공개 대회와 참가자 전용 기록은 본인에게만 표시됩니다.'
            : '최종 순위가 공개된 대회만 표시합니다.'}
        </p>
      )}
    </section>
  );
}
