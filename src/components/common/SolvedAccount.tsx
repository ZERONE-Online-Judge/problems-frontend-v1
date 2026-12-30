import type { SolvedRating } from '@/domains/practice/publicProfile';
import { solvedLogo } from '@/domains/practice/accountProfile';
import { UserTier } from './UserTier';
import './SolvedAccount.css';

export function SolvedRatingSummary({
  data,
  rank,
}: {
  data: SolvedRating;
  rank: number | null;
}) {
  return (
    <section
      className="solver-rating solved-summary"
      aria-label="solved.ac 레이팅"
    >
      <div className="solver-tier">
        <UserTier tier={data.tier} source="solved.ac" />
        <div>
          <strong>{data.tier}</strong>
          <span>
            레이팅 <b>{data.score.toLocaleString('ko-KR')}</b>
          </span>
        </div>
      </div>
      <SolvedAccountStatus handle={data.handle} />
      <div className="solver-rank">
        <span className="sr-only">solved.ac 연동 회원 중 순위</span>
        <strong>{rank ? rank.toLocaleString('ko-KR') + '위' : '—'}</strong>
      </div>
    </section>
  );
}

export function SolvedAccountStatus({ handle }: { handle?: string }) {
  const content = (
    <>
      {solvedLogo ? (
        <img src={solvedLogo} alt="solved.ac" width={30} height={18} />
      ) : (
        'solved.ac'
      )}
      <bdi>{handle ? '@' + handle : '미연동'}</bdi>
    </>
  );
  return handle ? (
    <a
      className="solved-origin"
      data-linked="true"
      href={'https://solved.ac/profile/' + encodeURIComponent(handle)}
      target="_blank"
      rel="noopener noreferrer"
    >
      {content}
    </a>
  ) : (
    <strong className="solved-origin" data-linked="false">
      {content}
    </strong>
  );
}
