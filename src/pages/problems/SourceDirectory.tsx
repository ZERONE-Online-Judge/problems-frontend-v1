import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, ChevronRight, Search, Trophy, X } from 'lucide-react';
import { useLayoutEffect } from 'react';
import { Link, useNavigationType, useSearchParams } from 'react-router-dom';
import { tokenQueryIdentity } from '@/domains/identityAccess/queryIdentity';
import { requestPublicProblems } from '@/domains/practice/api';
import {
  sectionKeys,
  sourceUrl,
  yearLabel,
  type SourceFilters,
  type SourceSection,
  type SourceYear,
} from '@/domains/practice/problemSource';
import { problemsPages } from '@/shared/lib/pageTitle';
import Select from '@/shared/ui/Select';
import CatalogHeading from './CatalogHeading';
import ProblemCatalog from './ProblemCatalog';
import { ProblemsError, ProblemsLoading, type ProblemsAccess } from './parts';
import './SourceDirectory.css';

type Edition = SourceYear & { title: string; sections: SourceSection[] };
type Series = {
  id: number;
  name: string;
  alias: string | null;
  count: number;
  hosted: boolean;
  solved: number | null;
  editions: Edition[];
};
type Directory = { items: Series[]; total: number };
const labels = {
  year: '연도',
  season: '시즌',
  stage: '라운드',
  division: '부문',
  event_type: '유형',
};
const kinds: Record<string, string> = {
  qualifier: '예선',
  semifinal: '준결승',
  final: '본선',
  practice: '연습',
  library: '라이브러리',
  optimization: '최적화',
};
const fields = ['year', ...sectionKeys] as const;
const collator = new Intl.Collator('ko', {
  numeric: true,
  sensitivity: 'base',
});
const number = new Intl.NumberFormat('ko-KR');
const normalize = (text: string) => text.normalize('NFKC').toLowerCase();

function years(series: Series) {
  return series.editions.flatMap((e) =>
    e.year ? [e.year, e.end_year ?? e.year] : [],
  );
}

function SourceLink({ item, back }: { item: Series; back: string }) {
  const dates = years(item);
  const first = Math.min(...dates),
    last = Math.max(...dates);
  return (
    <Link
      className="source-link"
      to={sourceUrl({ series: String(item.id) }) + back}
    >
      <span className="source-link-name">
        <strong>{item.name}</strong>
        {(item.alias || dates.length > 0) && (
          <small>
            {item.alias && <span>{item.alias}</span>}
            {dates.length > 0 && (
              <span>{first === last ? first : first + '–' + last}</span>
            )}
          </small>
        )}
      </span>
      <span className="source-link-count">
        {item.solved != null && (
          <>
            <b>{number.format(item.solved)}</b> /{' '}
          </>
        )}
        {number.format(item.count)}문제
        <ChevronRight size={16} aria-hidden />
      </span>
    </Link>
  );
}

function Index({ data }: { data: Directory }) {
  const [search, setSearch] = useSearchParams();
  const term = search.get('find') ?? '';
  const order = search.get('order') || 'name';
  const words = normalize(term).trim().split(/\s+/);
  const visible = data.items
    .filter(
      (item) =>
        !term.trim() ||
        item.editions.some((e) => {
          const text = normalize(
            [item.name, item.alias, e.title, e.year, e.end_year].join(' '),
          );
          return words.every((w) => text.includes(w));
        }),
    )
    .sort((a, b) => {
      if (order === 'size' && a.count !== b.count) return b.count - a.count;
      if (order === 'latest') {
        const diff = Math.max(0, ...years(b)) - Math.max(0, ...years(a));
        if (diff) return diff;
      }
      return collator.compare(a.name, b.name);
    });
  function change(field: string, value: string) {
    const next = new URLSearchParams(search);
    if (value) next.set(field, value);
    else next.delete(field);
    setSearch(next, { replace: true });
  }
  const back = new URLSearchParams();
  if (term) back.set('find', term);
  if (order !== 'name') back.set('order', order);
  const suffix = back.size ? '&' + back : '';
  const groups = [
    { title: 'ZOJ 대회', hosted: true, items: visible.filter((i) => i.hosted) },
    {
      title: '외부 출처',
      hosted: false,
      items: visible.filter((i) => !i.hosted),
    },
  ];
  return (
    <>
      <CatalogHeading total={data.total} />
      <div className="source-toolbar">
        <div className="source-search" role="search">
          <Search size={18} aria-hidden />
          <input
            aria-label="출처 검색"
            placeholder="대회명, 출처명, 연도 검색"
            maxLength={120}
            value={term}
            onChange={(e) => change('find', e.target.value)}
          />
          {term && (
            <button
              type="button"
              aria-label="검색 지우기"
              onClick={() => change('find', '')}
            >
              <X size={17} />
            </button>
          )}
        </div>
        <Select
          aria-label="출처 정렬"
          value={order}
          onChange={(e) => change('order', e.target.value)}
        >
          <option value="name">이름순</option>
          <option value="size">문제 많은 순</option>
          <option value="latest">최근 연도순</option>
        </Select>
      </div>
      {!visible.length && (
        <p className="practice-card practice-state" role="status">
          검색 조건에 맞는 출처가 없습니다.
        </p>
      )}
      {groups.map(
        (g) =>
          g.items.length > 0 && (
            <section className="source-group" key={g.title}>
              <h2>
                {g.hosted && <Trophy size={19} aria-hidden />}
                {g.title} <span>{g.items.length}</span>
              </h2>
              <div className="source-links">
                {g.items.map((item) => (
                  <SourceLink key={item.id} item={item} back={suffix} />
                ))}
              </div>
            </section>
          ),
      )}
    </>
  );
}

function Selection({ item, access }: { item: Series; access: ProblemsAccess }) {
  const [search, setSearch] = useSearchParams();
  const filters: SourceFilters = { series: String(item.id) };
  for (const key of fields) {
    const value = search.get(key);
    if (value) filters[key] = value;
  }
  const back = new URLSearchParams();
  for (const key of ['find', 'order']) {
    const value = search.get(key);
    if (value) back.set(key, value);
  }
  // Only offer divisions that exist for the selected year and round.
  const options = item.editions.flatMap((e) =>
    (e.sections.length ? e.sections : [{}]).map((part) => ({
      ...part,
      year: e.year ? String(e.year) : '',
      yearLabel: yearLabel(e),
    })),
  );
  const controls = fields.map((key, index) => {
    const choices = new Map<string, string>();
    const active = filters[key] || '';
    const parents = fields.slice(0, index);
    for (const row of options) {
      if (parents.some((k) => filters[k] && row[k] !== filters[k])) continue;
      const value = row[key];
      if (value)
        choices.set(
          value,
          key === 'year'
            ? row.yearLabel
            : key === 'event_type'
              ? (kinds[value] ?? value)
              : value,
        );
    }
    if (active && !choices.has(active)) choices.set(active, active);
    if (!choices.size) return null;
    return (
      <Select
        key={key}
        value={active}
        aria-label={labels[key]}
        onChange={(event) => {
          const next = new URLSearchParams(search);
          for (const name of fields.slice(index)) next.delete(name);
          next.delete('page');
          if (event.target.value) next.set(key, event.target.value);
          setSearch(next);
        }}
      >
        <option value="">{labels[key] + ' 전체'}</option>
        {[...choices]
          .sort(([a], [b]) =>
            key === 'year' ? Number(b) - Number(a) : collator.compare(a, b),
          )
          .map(([value, title]) => (
            <option key={value} value={value}>
              {title}
            </option>
          ))}
      </Select>
    );
  });
  return (
    <ProblemCatalog
      key={JSON.stringify(filters)}
      access={access}
      source={filters}
    >
      <div className="source-selection">
        <Link
          to={{ pathname: problemsPages.sources.path, search: back.toString() }}
        >
          <ArrowLeft size={16} aria-hidden /> 출처 목록
        </Link>
        <h2>{item.name}</h2>
        <div className="source-controls">{controls}</div>
      </div>
    </ProblemCatalog>
  );
}

export default function SourceDirectory({
  access,
}: {
  access: ProblemsAccess;
}) {
  const [search] = useSearchParams();
  const id = search.get('series');
  const navigation = useNavigationType();
  useLayoutEffect(() => {
    // Opening a source far down the directory should start at its filters.
    // POP is handled by the catalog's history restoration.
    if (navigation === 'PUSH') window.scrollTo({ top: 0, behavior: 'instant' });
  }, [id, navigation]);
  const query = useQuery({
    queryKey: ['practice', 'sources', tokenQueryIdentity(access.token)],
    queryFn: ({ signal }) =>
      requestPublicProblems<Directory>('/problem-sources', {
        signal,
        token: access.token,
      }),
    staleTime: 60_000,
  });
  if (query.isPending || query.isError)
    return (
      <>
        <CatalogHeading />
        {query.isPending ? (
          <ProblemsLoading>출처를 불러오고 있습니다.</ProblemsLoading>
        ) : (
          <ProblemsError
            error={query.error}
            message="출처를 불러오지 못했습니다"
            onRetry={() => void query.refetch()}
          />
        )}
      </>
    );
  if (!id) return <Index data={query.data} />;
  const item = query.data.items.find((i) => String(i.id) === id);
  if (!item)
    return (
      <>
        <CatalogHeading />
        <div className="practice-state practice-card">
          <p>출처를 찾을 수 없습니다.</p>
          <Link to={problemsPages.sources.path}>출처 목록</Link>
        </div>
      </>
    );
  return <Selection item={item} access={access} />;
}
