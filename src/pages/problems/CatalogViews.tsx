import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Bookmark, Search, X } from 'lucide-react';
import Select from '@/shared/ui/Select';
import type { useBookmarks } from './useBookmarks';
import {
  catalogFilters,
  defaultCatalogSort,
  quickOrders,
  sortGroups,
  catalogTab,
} from '@/domains/practice/catalogFilters';
import {
  type Algorithm,
  requestPublicProblems,
  type ProblemSummary,
  type ProblemSort,
} from '@/domains/practice/api';

import { rangeLabel, type TierRange } from '@/domains/practice/difficulty';
import TierRangeFilter from './TierRangeFilter';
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
  signedIn,
  topicTitle,
  picker = false,
}: {
  search: URLSearchParams;
  setSearch: (next: URLSearchParams) => void;
  signedIn: boolean;
  topicTitle?: string;
  picker?: boolean;
}) {
  const { sort, algorithms, anyAlgorithm, range } = catalogFilters(search);
  const options = useQuery({
    queryKey: ['practice', 'problem-algorithms'],
    queryFn: ({ signal }) =>
      requestPublicProblems<Algorithm[]>('/problem-algorithms?details=true', {
        signal,
      }),
    staleTime: 3600000,
  });
  const groups: Record<string, Algorithm[]> = Object.create(null);
  for (const option of options.data ?? []) {
    (groups[option.group ?? '알고리즘'] ??= []).push(option);
  }
  function setRange(value?: TierRange) {
    const next = new URLSearchParams(search);
    next.delete('page');
    for (const bound of ['min', 'max'] as const) {
      const key = bound + '_level';
      if (value?.[bound] === undefined) next.delete(key);
      else next.set(key, String(value[bound]));
    }
    if (next.toString() !== search.toString()) setSearch(next);
  }
  function selectAlgorithms(ids: string[]) {
    const next = new URLSearchParams(search);
    if (ids.length) next.set('algorithm', ids.join(','));
    else next.delete('algorithm');
    if (ids.length < 2) next.delete('algorithm_match');
    next.delete('page');
    setSearch(next);
  }
  const query = search.get('q') || '';
  const [entry, setEntry] = useState(query);
  const [previous, sync] = useState(query);
  if (previous !== query) {
    sync(query);
    setEntry(query);
  }
  const marked = search.get('state') === 'marked';
  const active = marked ? 'marked' : catalogTab(sort);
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
    if (value === 'marked' || value === defaultCatalogSort) next.delete('sort');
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
    change('sort', value === defaultCatalogSort ? '' : value);
  return (
    <>
      <div className="catalog-controls">
        {!picker && (
          <div
            className="catalog-orders"
            role="group"
            aria-label="문제 목록 필터"
          >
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
        )}
        <div
          className={
            signedIn ? 'catalog-queries with-state' : 'catalog-queries'
          }
        >
          <div className="catalog-search-box">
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
                placeholder="문제 번호, 제목, 출처"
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
            <TierRangeFilter range={range} onChange={setRange} />
          </div>
          <Select
            aria-label="알고리즘 분류"
            className="catalog-algorithm-select"
            searchPlaceholder="분류 이름, 영문 또는 약칭"
            value=""
            disabled={
              !options.data || algorithms.length === options.data.length
            }
            onChange={(e) => {
              if (e.target.value)
                selectAlgorithms([...algorithms, e.target.value]);
            }}
          >
            <option value="" hidden>
              {algorithms.length ? '분류 추가' : '알고리즘 분류'}
            </option>
            {Object.entries(groups).map(([name, group]) => (
              <optgroup key={name} label={name}>
                {group?.map(({ id, label, aliases }) => (
                  <option
                    key={id}
                    value={id}
                    disabled={algorithms.includes(id)}
                    data-keywords={[id, ...(aliases ?? [])].join('|')}
                  >
                    {label}
                  </option>
                ))}
              </optgroup>
            ))}
          </Select>
          <Select
            aria-label="문제 정렬"
            value={sort}
            onChange={(e) => orderBy(e.target.value)}
          >
            {sortGroups.map(({ label, pairs }) => (
              <optgroup key={label} label={label}>
                {pairs.flatMap(([name, asc, desc]) => [
                  <option key={asc} value={asc}>
                    {name} 오름차순
                  </option>,
                  <option key={desc} value={desc}>
                    {name} 내림차순
                  </option>,
                ])}
              </optgroup>
            ))}
          </Select>
          {signedIn && (
            <Select
              aria-label="풀이 상태"
              value={search.get('state') || ''}
              onChange={(e) => change('state', e.target.value)}
            >
              <option value="">전체 문제</option>
              {picker && <option value="marked">북마크</option>}
              <option value="solved">푼 문제</option>
              <option value="unsolved">미해결 전체</option>
              <option value="attempted">시도 중</option>
              <option value="unsubmitted">미시도</option>
            </Select>
          )}
        </div>
      </div>
      {options.isError && (
        <button
          type="button"
          className="catalog-filter-retry"
          onClick={() => void options.refetch()}
        >
          알고리즘 분류 다시 불러오기
        </button>
      )}
      {(topicTitle || range || algorithms.length > 0) && (
        <div
          className="catalog-algorithms"
          role="group"
          aria-label="선택한 검색 조건"
        >
          {topicTitle && (
            <>
              <Link className="practice-back" to="/problems/algorithms">
                주제 바꾸기
              </Link>
              <button
                type="button"
                className="catalog-tag"
                aria-label={topicTitle + ' 주제 해제'}
                onClick={() => change('topic', '')}
              >
                {topicTitle} <X aria-hidden="true" size={14} />
              </button>
            </>
          )}
          {range && (
            <button
              type="button"
              className="catalog-tag"
              aria-label="난이도 범위 해제"
              onClick={() => setRange()}
            >
              {rangeLabel(range)} <X aria-hidden="true" size={14} />
            </button>
          )}
          {algorithms.length > 1 && (
            <div className="catalog-match">
              <button
                type="button"
                aria-pressed={!anyAlgorithm}
                onClick={() => change('algorithm_match', '')}
              >
                모두 포함
              </button>
              <button
                type="button"
                aria-pressed={anyAlgorithm}
                onClick={() => change('algorithm_match', 'any')}
              >
                하나 이상
              </button>
            </div>
          )}
          {algorithms.map((id) => {
            const label = options.data?.find((t) => t.id === id)?.label ?? id;
            return (
              <button
                key={id}
                type="button"
                className="catalog-tag"
                aria-label={label + ' 분류 제거'}
                onClick={() =>
                  selectAlgorithms(algorithms.filter((t) => t !== id))
                }
              >
                {label}
                <X aria-hidden="true" size={14} />
              </button>
            );
          })}
          {algorithms.length > 1 && (
            <button
              type="button"
              className="catalog-clear"
              onClick={() => selectAlgorithms([])}
            >
              분류 초기화
            </button>
          )}
        </div>
      )}
    </>
  );
}
