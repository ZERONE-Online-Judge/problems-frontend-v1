import './tier.css';
export function ProblemTier({ value }: { value?: string | null }) {
  if (!value) return <span className="zoj-tier">미정</span>;
  const [tier, rank] = value.split(' ');
  const number = ['', 'I', 'II', 'III', 'IV', 'V'].indexOf(rank);
  return (
    <span className="zoj-tier" data-tier={tier}>
      <svg viewBox="0 0 20 23" width="17" height="20" aria-hidden="true">
        <path fill="currentColor" d="M10 1 19 4v9q0 4-9 9-9-5-9-9V4z" />
        <path fill="white" opacity=".17" d="M10 1 19 4v3L1 14V4z" />
        <text
          x="10"
          y="15"
          fill="white"
          fontFamily="system-ui,sans-serif"
          fontSize="11"
          fontWeight="800"
          textAnchor="middle"
        >
          {number > 0 ? number : ''}
        </text>
      </svg>
      {value}
    </span>
  );
}
