import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import InterfaceIcon from '@/components/common/InterfaceIcon';
import { ProblemTier } from '@/components/problem/ProblemTier';
import ProblemSolveState from '@/components/problem/ProblemSolveState';
import { tokenQueryIdentity } from '@/domains/identityAccess/queryIdentity';
import type { ProblemsAccess } from './parts';
import {
  problemPath,
  requestPublicProblems,
  type ProblemSummary,
} from '@/domains/practice/api';
import { workbooksPath } from '@/domains/practice/workbooks';
import './ProblemsDiscovery.css';

type RankedProblem = ProblemSummary & {
  recent_submission_count?: number;
  recent_accepted_count?: number;
};

type ProblemDiscovery = {
  window_days: number;
  latest_problems: RankedProblem[];
  popular_problems: RankedProblem[];
  most_missed_problems: RankedProblem[];
  popular_workbooks: {
    id: string;
    title: string;
    problem_count: number;
    favorite_count?: number;
    recent_submission_count?: number;
  }[];
};

const categories = [
  { key: 'latest_problems', label: '최근 공개', path: '/problems?sort=latest' },
  {
    key: 'popular_problems',
    label: '인기 문제',
    path: '/problems?sort=popular',
  },
  {
    key: 'most_missed_problems',
    label: '오답이 많은 문제',
    path: '/problems?sort=most_missed',
  },
  {
    key: 'popular_workbooks',
    label: '인기 문제셋',
    path: workbooksPath + '?sort=popular',
  },
] as const;

const date = new Intl.DateTimeFormat('ko-KR', {
  dateStyle: 'medium',
  timeZone: 'Asia/Seoul',
});

function shortDate(value?: string | null) {
  return value && Number.isFinite(Date.parse(value))
    ? date.format(new Date(value))
    : '—';
}

export default function ProblemsDiscovery({
  access,
}: {
  access: ProblemsAccess;
}) {
  const [selected, setSelected] = useState<(typeof categories)[number]>(
    categories[0],
  );
  const discovery = useQuery({
    queryKey: [
      'practice',
      'discovery',
      tokenQueryIdentity(access.token),
      30,
      5,
    ],
    queryFn: ({ signal }) =>
      requestPublicProblems<ProblemDiscovery>('/discovery?days=30&limit=5', {
        signal,
        token: access.token,
      }),
  });
  const wrapper = discovery.data;
  const rows = !wrapper
    ? []
    : selected.key === 'popular_workbooks'
      ? wrapper.popular_workbooks.map((item) => ({
          ...item,
          path: workbooksPath + '/' + encodeURIComponent(item.id),
          solveStatus: null,
          icon: null,
          summary: item.favorite_count
            ? '즐겨찾기 ' + item.favorite_count.toLocaleString('ko-KR')
            : item.recent_submission_count === undefined
              ? '문제 ' + item.problem_count.toLocaleString('ko-KR') + '개'
              : '수록 문제 제출 ' +
                item.recent_submission_count.toLocaleString('ko-KR') +
                '건',
        }))
      : wrapper[selected.key].map((item) => {
          let summary = shortDate(item.published_at);
          if (item.recent_submission_count !== undefined) {
            if (selected.key === 'popular_problems')
              summary =
                '제출 ' +
                item.recent_submission_count.toLocaleString('ko-KR') +
                '건';
            if (
              selected.key === 'most_missed_problems' &&
              item.recent_accepted_count !== undefined
            ) {
              summary =
                '정답 외 ' +
                (
                  item.recent_submission_count - item.recent_accepted_count
                ).toLocaleString('ko-KR') +
                '건';
            }
          }
          return {
            ...item,
            path: problemPath(item.id),
            icon: <ProblemTier value={item.difficulty} />,
            summary,
            solveStatus: access.token ? (
              <ProblemSolveState problem={item} />
            ) : null,
          };
        });

  return (
    <section
      className="problems-discovery"
      aria-labelledby="problems-discovery-heading"
    >
      <div className="problems-home-container">
        <header className="problems-discovery-heading">
          <h2 id="problems-discovery-heading">둘러볼 만한 문제</h2>
          <Link to={selected.path}>
            전체 보기 <InterfaceIcon name="arrowRight" size={16} />
          </Link>
        </header>
        <div
          role="group"
          aria-label="추천 분류"
          className="problems-discovery-tabs"
        >
          {categories.map((category) => (
            <button
              key={category.key}
              type="button"
              aria-pressed={selected.key === category.key}
              onClick={() => setSelected(category)}
            >
              {category.label}
            </button>
          ))}
        </div>
        <p className="problems-discovery-period">
          {selected.key === 'latest_problems'
            ? '최근 공개된 문제부터 보여줍니다.'
            : selected.key === 'popular_workbooks'
              ? '즐겨찾기 수와 최근 ' +
                (wrapper?.window_days ?? 30) +
                '일의 수록 문제 제출을 반영합니다.'
              : '최근 ' +
                (wrapper?.window_days ?? 30) +
                '일의 유효 제출을 기준으로 집계합니다.'}
        </p>
        {discovery.isPending && (
          <p className="problems-discovery-empty" role="status">
            목록을 불러오고 있습니다.
          </p>
        )}
        {discovery.isError && (
          <p className="problems-home-status" role="status">
            추천 목록을 불러오지 못했습니다.
            <button type="button" onClick={() => void discovery.refetch()}>
              다시 시도
            </button>
          </p>
        )}
        {wrapper &&
          (rows.length ? (
            <ul className="problems-discovery-rows" aria-label={selected.label}>
              {rows.map(({ id, title, path, summary, solveStatus, icon }) => (
                <li key={id}>
                  <Link to={path}>
                    <strong>
                      {icon}
                      {title}
                      {solveStatus}
                    </strong>
                    <span>{summary}</span>
                    <InterfaceIcon name="arrowRight" size={15} />
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="problems-discovery-empty">
              아직 표시할 항목이 없습니다.
            </p>
          ))}
      </div>
    </section>
  );
}
