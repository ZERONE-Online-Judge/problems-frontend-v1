import { Link } from 'react-router-dom';
import type { ProblemSummary } from '@/domains/practice/api';
import {
  sourceDisplay,
  sourceUrl,
  type SourceFilters,
} from '@/domains/practice/problemSource';

export default function ProblemOrigin({
  problem,
  compact,
  selected,
  originalTitle,
}: {
  problem: ProblemSummary;
  compact?: boolean;
  selected?: SourceFilters;
  originalTitle?: string;
}) {
  const path = problem.source_path;
  if (!path)
    return compact && problem.source_label ? (
      <span className="practice-catalog-source" title={problem.source_label}>
        {problem.source_label}
      </span>
    ) : null;
  const { parts, url } = sourceDisplay(path, selected, originalTitle);
  const label = parts.join(' › ');
  if (compact)
    return (
      <Link className="practice-catalog-source" to={url} title={label}>
        {label}
      </Link>
    );
  return (
    <div className="practice-source-path">
      <Link to={sourceUrl({ series: String(path.series_id) })}>{parts[0]}</Link>
      {parts.length > 1 && (
        <>
          <span aria-hidden>›</span>
          <Link to={url}>{parts.slice(1).join(' › ')}</Link>
        </>
      )}
    </div>
  );
}
