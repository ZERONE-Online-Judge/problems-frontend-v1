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
      <div className="solved-origin">
        <strong>
          {solvedLogo ? (
            <img src={solvedLogo} alt="solved.ac" width={30} height={18} />
          ) : (
            'solved.ac'
          )}
          <bdi>@{data.handle}</bdi>
        </strong>
        <span>
          {new Date(data.checked * 1000).toLocaleString('ko-KR')} 확인
        </span>
      </div>
    </section>
  );
}
