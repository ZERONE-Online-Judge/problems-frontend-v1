import { tierRange } from './difficulty';
import type { ProblemSort } from './api';

export const defaultCatalogSort = 'difficulty_asc';

export const quickOrders: {
  value: ProblemSort;
  label: string;
  title: string;
}[] = [
  {
    value: defaultCatalogSort,
    label: '전체',
    title: '전체 문제를 난이도 낮은 순으로 보기',
  },
  { value: 'latest', label: '최근 공개', title: '최근에 공개된 문제부터' },
  { value: 'popular', label: '인기 문제', title: '최근 30일 제출이 많은 순' },
  {
    value: 'most_missed',
    label: '오답 많은 문제',
    title: '최근 30일 정답 외 판정이 많은 순',
  },
];
export const sortOptions: { value: ProblemSort; label: string }[] = [
  { value: defaultCatalogSort, label: '난이도 낮은 순' },
  { value: 'difficulty_desc', label: '난이도 높은 순' },
  { value: 'number', label: '번호 오름차순' },
  { value: 'submissions_desc', label: '제출 많은 순' },
  { value: 'acceptance_rate_asc', label: '정답 비율 낮은 순' },
  { value: 'acceptance_rate_desc', label: '정답 비율 높은 순' },
  { value: 'solved_desc', label: '맞힌 사람 많은 순' },
  { value: 'attempted_asc', label: '시도 인원 오름차순' },
  { value: 'attempted_desc', label: '시도 인원 내림차순' },
  { value: 'solve_rate_asc', label: '인원별 해결률 오름차순' },
  { value: 'solve_rate_desc', label: '인원별 해결률 내림차순' },
];

const orders = [...quickOrders, ...sortOptions];

export function catalogFilters(search: URLSearchParams) {
  const algorithms = [
    ...new Set((search.get('algorithm') ?? '').split(',').filter(Boolean)),
  ];
  const anyAlgorithm =
    algorithms.length > 1 && search.get('algorithm_match') === 'any';
  const keyword = (search.get('q') ?? '').trim().slice(0, 120);
  const sort =
    orders.find(({ value }) => value === search.get('sort'))?.value ??
    defaultCatalogSort;
  return { algorithms, anyAlgorithm, keyword, sort, range: tierRange(search) };
}
