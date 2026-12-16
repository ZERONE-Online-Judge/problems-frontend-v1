import { useState } from 'react';
import { Bookmark, Search, X } from 'lucide-react';
import Select from '@/shared/ui/Select';
import type { useBookmarks } from './useBookmarks';
import type { SetURLSearchParams } from 'react-router-dom';
import { type ProblemSummary, type ProblemSort } from '@/domains/practice/api';

import './CatalogViews.css';

export function Mark({
  problem,
  bookmarks,
}: {
  problem: ProblemSummary;
  bookmarks: ReturnType<typeof useBookmarks>;
}) {
  const on = bookmarks.saved.includes(problem.id);
  return (
    <button
      type="button"
      className="catalog-icon"
      title={on ? '북마크 해제' : '북마크'}
      aria-label={problem.title + ' 북마크'}
      disabled={bookmarks.disabled}
      aria-pressed={on}
      onClick={() => bookmarks.change(problem.id)}
    >
      <Bookmark size={18} fill={on ? 'currentColor' : 'none'} />
    </button>
  );
}
export function Controls({
  search,
  setSearch,
  sort,
  quickOrders,
  sortOptions,
  signedIn,
}: {
  search: URLSearchParams;
  setSearch: SetURLSearchParams;
  sort: ProblemSort;
  quickOrders: { label: string; value: ProblemSort; title: string }[];
  sortOptions: { label: string; value: ProblemSort }[];
  signedIn: boolean;
}) {
  const query = search.get('q') || '';
  const [entry, setEntry] = useState(query);
  const [previous, sync] = useState(query);
  if (previous !== query) {
    sync(query);
    setEntry(query);
  }
  const quick = quickOrders.find((o) => o.value === sort);
  const marked = search.get('state') === 'marked';
  const active = marked ? 'marked' : (quick?.value ?? 'number');
  const filters = [
    quickOrders[0],
    { value: 'marked' as const, label: '북마크', title: '북마크한 문제' },
    ...quickOrders.slice(1),
  ];
  const chooseFilter = (value: ProblemSort | 'marked') => {
    const next = new URLSearchParams(search);
    if (marked && value === 'marked') return;
    if (value === 'marked') next.set('state', 'marked');
    else if (marked) next.delete('state');
    if (value === 'marked' || value === 'number') next.delete('sort');
    else next.set('sort', value);
    next.delete('page');
    if (next.toString() !== search.toString()) setSearch(next);
  };
  const change = (key: string, value: string) => {
    const next = new URLSearchParams(search);
    if (value) next.set(key, value);
    else next.delete(key);
    next.delete('page');
    if (next.toString() !== search.toString()) setSearch(next);
  };
  const orderBy = (value: string) =>
    change('sort', value === 'number' ? '' : value);
  return (
    <div className="catalog-controls">
      <div className="catalog-orders" role="group" aria-label="문제 목록 필터">
        {filters.map(({ value, label, title }) => (
          <button
            key={value}
            type="button"
            title={title}
            aria-pressed={value === active}
            onClick={() => chooseFilter(value)}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="catalog-queries">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            change('q', entry.trim());
          }}
          role="search"
        >
          <button type="submit" className="catalog-icon" aria-label="검색">
            <Search size={20} />
          </button>
          <input
            maxLength={120}
            placeholder="문제 번호 또는 제목"
            aria-label="문제 검색"
            autoComplete="off"
            value={entry}
            onChange={(e) => setEntry(e.target.value)}
          />
          {entry && (
            <button
              type="button"
              className="catalog-icon"
              aria-label="검색 지우기"
              onClick={() => {
                setEntry('');
                change('q', '');
              }}
            >
              <X size={17} />
            </button>
          )}
        </form>
        <Select
          aria-label="문제 정렬"
          value={sort}
          onChange={(e) => orderBy(e.target.value)}
        >
          {!marked && quick && sort !== 'number' && (
            <option value={sort} hidden>
              다른 정렬
            </option>
          )}
          {marked &&
            quickOrders.slice(1).map(({ value, label }) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          {sortOptions.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </Select>
        {signedIn && (
          <Select
            aria-label="풀이 상태"
            value={search.get('state') || ''}
            onChange={(e) => change('state', e.target.value)}
          >
            <option value="">전체 문제</option>
            <option value="solved">푼 문제</option>
            <option value="unsolved">미해결 전체</option>
            <option value="attempted">시도 중</option>
            <option value="unsubmitted">미시도</option>
          </Select>
        )}
      </div>
    </div>
  );
}
