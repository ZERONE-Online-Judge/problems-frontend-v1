import type { ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { problemsPages } from '@/shared/lib/pageTitle';
import './ProblemCatalog.css';

const views = [
  { path: problemsPages.catalog.path, title: '전체 문제' },
  problemsPages.steps,
  problemsPages.algorithms,
  problemsPages.sources,
];
const formatNumber = new Intl.NumberFormat('ko-KR');

export default function CatalogHeading({
  total,
  description,
  children,
}: {
  total?: number | null;
  description?: string;
  children?: ReactNode;
}) {
  const path = useLocation().pathname.replace(/\/+$/, '');
  return (
    <>
      <header className="practice-page-heading practice-page-heading--actions">
        <div>
          <div className="practice-heading-group">
            <h1 id="problem-catalog-title">{problemsPages.catalog.title}</h1>
            <span className="practice-count" aria-live="polite">
              {total != null && (
                <>
                  {formatNumber.format(total)}
                  <span className="catalog-count-unit">문제</span>
                </>
              )}
            </span>
          </div>
          {description && <p>{description}</p>}
        </div>
        {children}
      </header>
      <nav className="catalog-tabs" aria-label="문제 목록 보기">
        {views.map((view) => (
          <Link
            key={view.path}
            to={view.path}
            aria-current={path === view.path ? 'page' : undefined}
          >
            {view.title}
          </Link>
        ))}
      </nav>
    </>
  );
}
