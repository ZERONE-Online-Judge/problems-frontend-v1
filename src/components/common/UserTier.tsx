import { Sprout } from 'lucide-react';
import { ProblemTier } from '@/components/problem/ProblemTier';

export function UserTier({
  tier,
  source,
}: {
  tier?: string | null;
  source?: 'solved.ac';
}) {
  if (!tier) return null;
  const label = (source ?? 'ZOJ') + ' 티어 ' + tier;
  return (
    <span
      className="solver-tier-icon"
      data-source={source ?? 'zoj'}
      role="img"
      aria-label={label}
      title={label}
    >
      {tier === '새싹' ? (
        <Sprout size="100%" color="#09835a" aria-hidden />
      ) : (
        <ProblemTier problem={{ difficulty: tier }} />
      )}
    </span>
  );
}
