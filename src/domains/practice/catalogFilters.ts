import { tierRange } from './difficulty';

export const defaultCatalogSort = 'number';
export const sortGroups = [
  {
    label: '문제 정보',
    pairs: [
      ['번호', defaultCatalogSort, 'number_desc'],
      ['난이도', 'difficulty_asc', 'difficulty_desc'],
      ['공개일', 'oldest', 'latest'],
    ],
  },
  {
    label: '최근 30일',
    pairs: [
      ['인기도', 'least_popular', 'popular'],
      ['오답 수', 'least_missed', 'most_missed'],
    ],
  },
  {
    label: '전체 기록',
    pairs: [
      ['제출 수', 'submissions_asc', 'submissions_desc'],
      ['정답 수', 'accepted_asc', 'accepted_desc'],
      ['맞힌 사람', 'solved_asc', 'solved_desc'],
      ['정답 비율', 'acceptance_rate_asc', 'acceptance_rate_desc'],
      ['시도 인원', 'attempted_asc', 'attempted_desc'],
      ['인원별 해결률', 'solve_rate_asc', 'solve_rate_desc'],
    ],
  },
] as const;
export type ProblemSort = (typeof sortGroups)[number]['pairs'][number][1 | 2];

const sortValues = sortGroups.flatMap(({ pairs }) =>
  pairs.flatMap(([, asc, desc]) => [asc, desc]),
);

export const quickOrders: {
  value: ProblemSort;
  label: string;
  title: string;
}[] = [
  { value: defaultCatalogSort, label: '전체', title: '문제 번호순' },
  {
    value: 'difficulty_asc',
    label: '난이도순',
    title: '난이도가 낮은 문제부터',
  },
  { value: 'latest', label: '최근 공개', title: '최근에 공개된 문제부터' },
  { value: 'popular', label: '인기 문제', title: '최근 30일 제출이 많은 순' },
  {
    value: 'most_missed',
    label: '오답 많은 문제',
    title: '최근 30일 정답 외 판정이 많은 순',
  },
];

export function catalogTab(sort: ProblemSort) {
  for (const { pairs } of sortGroups) {
    const pair = pairs.find(([, asc, desc]) => sort === asc || sort === desc);
    if (pair)
      return (
        quickOrders.find(({ value }) => value === pair[1] || value === pair[2])
          ?.value ?? defaultCatalogSort
      );
  }
  return defaultCatalogSort;
}

export function catalogFilters(search: URLSearchParams) {
  const algorithms = [
    ...new Set((search.get('algorithm') ?? '').split(',').filter(Boolean)),
  ];
  const anyAlgorithm =
    algorithms.length > 1 && search.get('algorithm_match') === 'any';
  const keyword = (search.get('q') ?? '').trim().slice(0, 120);
  const sort =
    sortValues.find((value) => value === search.get('sort')) ??
    defaultCatalogSort;
  return { algorithms, anyAlgorithm, keyword, sort, range: tierRange(search) };
}
