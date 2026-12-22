import type { ProblemDifficulty } from '@/domains/practice/api';
import { TierCrest } from './TierCrest';
import './tier.css';

const emblems = {
  미정: (
    <path
      d="M8 9a3 3 0 1 1 4.7 2.5C11.5 12.3 11 12.6 11 14m0 3v.1"
      stroke="currentColor"
      strokeWidth="2.3"
      strokeLinecap="round"
      fill="none"
    />
  ),
  브론즈: <path d="m4.8 12 6.2-5.5 6.2 5.5v4.5L11 11l-6.2 5.5z" />,
  실버: (
    <path d="m5 9 6-4.5L17 9v3l-6-4.5L5 12zm0 5.5 6-4.5 6 4.5v3L11 13l-6 4.5z" />
  ),
  골드: (
    <path d="m11 4 2.2 4.6 5 .7-3.6 3.5.9 5-4.5-2.4-4.5 2.4.9-5-3.6-3.5 5-.7z" />
  ),
  플래티넘: (
    <path d="M11 3.6C12.4 9 13 9.6 18.5 11 13 12.4 12.4 13 11 18.6 9.6 13 9 12.4 3.5 11 9 9.6 9.6 9 11 3.6Z" />
  ),
  다이아: (
    <path fillRule="evenodd" d="M4 9.5 7.5 6h7L18 9.5 11 18zm3 1 4 5 4-5z" />
  ),
  루비: (
    <path
      fillRule="evenodd"
      d="M11 4 17 7.5v7L11 18l-6-3.5v-7zm0 3-3.3 4 3.3 4 3.3-4z"
    />
  ),
  마스터: (
    <path d="m4 7 4.2 3 2.8-5.5 2.8 5.5L18 7l-1.7 7H5.7zm2 8.5h10v1.8H6z" />
  ),
};

type Tier = keyof typeof emblems;
const names = new Map<string, Tier>([
  ['bronze', '브론즈'],
  ['silver', '실버'],
  ['gold', '골드'],
  ['platinum', '플래티넘'],
  ['diamond', '다이아'],
  ['다이아몬드', '다이아'],
  ['ruby', '루비'],
  ['master', '마스터'],
]);

// Custom Roman numerals keep the strokes distinct even at 16px.
const rankPaths = {
  I: 'M7.8 6h6.4v1.7h-1.8v7.1h1.8v1.7H7.8v-1.7h1.8V7.7H7.8Z',
  II: 'M6.5 6h3.9v1.4h-.7v7.7h.7v1.4H6.5v-1.4h.7V7.4h-.7ZM11.6 6h3.9v1.4h-.7v7.7h.7v1.4h-3.9v-1.4h.7V7.4h-.7Z',
  III: 'M5.7 6h2.4v10.5H5.7ZM9.8 6h2.4v10.5H9.8ZM13.9 6h2.4v10.5h-2.4Z',
  IV: 'M4.9 6h2.5v10.5H4.9ZM8.5 6h2.7l1.9 7.1L15 6h2.5l-3.3 10.5h-2.4Z',
  V: 'M5.5 6h3l2.6 7.5L13.7 6h2.8l-4.1 10.5H9.6Z',
};
const romanRanks = ['I', 'II', 'III', 'IV', 'V'] as const;

type TierProps = { problem: ProblemDifficulty };

function parseTier({
  difficulty: value,
  difficulty_provisional,
}: ProblemDifficulty) {
  const [name = '', ...rank] = value?.trim().split(/\s+/) ?? [];
  const tier = Object.hasOwn(emblems, name)
    ? (name as Tier)
    : (names.get(name.toLowerCase()) ?? '미정');
  const suffix = rank.join(' ').toUpperCase();
  const level = /^[1-5]$/.test(suffix)
    ? Number(suffix)
    : romanRanks.findIndex((rank) => rank === suffix) + 1;
  const numeral = tier === '미정' ? undefined : romanRanks[level - 1];
  const provisional =
    difficulty_provisional === true && (tier !== '미정' || value == null);
  return { tier, level, numeral, provisional };
}

function tierText(
  tier: Tier,
  rank: string | number | undefined,
  provisional: boolean,
) {
  if (tier === '미정') return provisional ? '임시' : '미정';
  const name = rank ? `${tier} ${rank}` : tier;
  return provisional ? `${name} (임시)` : name;
}

function ProvisionalClock({ badge }: { badge: boolean }) {
  return (
    <g
      className="zoj-tier-clock"
      transform={
        badge ? 'translate(20.8 21.6)' : 'translate(11 11) scale(1.15)'
      }
      stroke="white"
      strokeWidth="1.6"
      strokeLinecap="round"
    >
      <circle r="5.8" fill={badge ? '#1f2c4a' : 'none'} />
      <path d="M0-3.2V0l2.3 1.4" fill="none" />
    </g>
  );
}

export function ProblemTierLabel({ problem }: TierProps) {
  const { tier, numeral, provisional } = parseTier(problem);
  return tierText(tier, numeral, provisional);
}

export function ProblemTier({ problem }: TierProps) {
  const { tier, level, numeral, provisional } = parseTier(problem);
  const label = tierText(tier, numeral ? level : undefined, provisional);
  return (
    <span
      className="zoj-tier"
      data-tier={tier}
      data-provisional={provisional || undefined}
      data-rank={numeral ? level : undefined}
      role="img"
      aria-label={`난이도 ${label}`}
      title={provisional && tier === '미정' ? '임시 난이도' : label}
    >
      <svg viewBox="0 0 22 24" aria-hidden="true">
        {tier === '플래티넘' ||
        tier === '다이아' ||
        tier === '루비' ||
        tier === '마스터' ? (
          <TierCrest tier={tier} />
        ) : (
          <>
            <path
              d="M11 1 21 4v8c0 5-4.8 8.4-10 11C5.8 20.4 1 17 1 12V4z"
              fill="var(--tier-fill, currentColor)"
              stroke="var(--tier-edge, none)"
            />
            <path d="M11 1 21 4v3L1 15V4z" fill="white" opacity=".16" />
            <path
              d="M11 23c5.2-2.6 10-6 10-11V4L11 1z"
              fill="#142043"
              opacity=".08"
            />
          </>
        )}
        {numeral ? (
          <path d={rankPaths[numeral]} fill="white" />
        ) : provisional && tier === '미정' ? null : (
          <g fill="white">{emblems[tier]}</g>
        )}
        {provisional && <ProvisionalClock badge={tier !== '미정'} />}
      </svg>
    </span>
  );
}
