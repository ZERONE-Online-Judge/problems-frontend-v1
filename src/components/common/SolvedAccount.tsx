import type { SolvedRating } from '@/domains/practice/publicProfile';
import { solvedLogo } from '@/domains/practice/accountProfile';
import { UserTier } from './UserTier';
import './SolvedAccount.css';

export function SolvedRatingSummary({ data }: { data: SolvedRating }) {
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
    </section>
  );
}

export function SolvedAccountStatus({ handle }: { handle?: string }) {
  return (
    <strong className="solved-origin" data-linked={Boolean(handle)}>
      {solvedLogo ? (
        <img src={solvedLogo} alt="solved.ac" width={30} height={18} />
      ) : (
        'solved.ac'
      )}
      <bdi>{handle ? '@' + handle : '미연동'}</bdi>
    </strong>
  );
}
