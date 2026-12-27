import { Medal, Trophy } from 'lucide-react';
import { usePublicContests } from '@/domains/practice/accountProfile';

const medals = { gold: '금상', silver: '은상', bronze: '동상' };
export function ProfileContests({ handle }: { handle: string }) {
  const query = usePublicContests(handle);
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
  const { contests } = query.data;
  return (
    <section className="solver-contests">
      <h3>
        <Trophy size={18} aria-hidden /> 참가한 대회 <b>{contests.length}</b>
      </h3>
      {contests.map((row) => (
        <article key={JSON.stringify([row.start, row.title, row.division])}>
          <div>
            <strong>{row.title}</strong>
            <p>
              {new Date(row.start).toLocaleDateString('ko-KR', {
                timeZone: 'Asia/Seoul',
              })}{' '}
              {row.division}
            </p>
          </div>
          {row.medal && (
            <span data-medal={row.medal}>
              <Medal size={16} aria-hidden />
              {medals[row.medal]}
            </span>
          )}
          <div>
            <strong>
              {row.rank}위 / {row.teams}팀
            </strong>
            <p>
              {row.score}
              {row.scoring === 'ioi' ? '점' : '문제 해결'}
            </p>
          </div>
        </article>
      ))}
      <p>
        {contests.length
          ? '최종 순위가 공개된 대회만 표시합니다.'
          : '공개된 대회 기록이 없습니다.'}
      </p>
    </section>
  );
}
