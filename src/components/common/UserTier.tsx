import { Sprout } from 'lucide-react';
import { ProblemTier } from '@/components/problem/ProblemTier';

export function UserTier({ tier }: { tier?: string | null }) {
  if (!tier) return null;
  const label = '사용자 티어 ' + tier;
  return (
    <span
      className="solver-tier-icon"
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
