import { useQuery } from '@tanstack/react-query';
import { createElement } from 'react';
import { Link } from 'react-router-dom';
import InterfaceIcon, {
  type InterfaceIconName,
} from '@/components/common/InterfaceIcon';
import { requestProblems } from '@/domains/practice/api';
import ProblemsDiscovery from './ProblemsDiscovery';
import type { ProblemsAccess } from './parts';
import './ProblemsHome.css';

type ProblemsOverview = {
  problem_count: number;
  workbook_count: number;
};

const overviewLinks: {
  name: string;
  icon: InterfaceIconName;
  description: string;
  path: string;
  metric?: keyof ProblemsOverview;
}[] = [
  {
    name: '공개 문제',
    icon: 'code',
    description: '알고리즘 문제를 찾아 풀고 채점 결과를 확인하세요.',
    path: '/problems',
    metric: 'problem_count',
  },
  {
    name: '공개 문제셋',
    icon: 'list',
    description: '주제별 문제를 모아 보고 나만의 문제셋을 만드세요.',
    path: '/problems/workbooks',
    metric: 'workbook_count',
  },
  {
    name: '커뮤니티',
    icon: 'people',
    description: '문제에 대해 질문하고 풀이를 나누세요.',
    path: '/problems/community',
  },
];

const exampleProblems = [
  { title: '두 신호의 합', topic: '입출력', solved: true },
  { title: '괄호 점검표', topic: '스택', solved: false },
  { title: '도서관의 구간 합', topic: '누적 합', solved: false },
];

function ProblemsHomeHero() {
  return (
    <section
      className="problems-home-hero"
      aria-labelledby="problems-home-title"
    >
      <div className="problems-home-aurora" aria-hidden="true" />
      <div className="problems-home-container">
        <div className="problems-home-heading">
          <h1 id="problems-home-title">ZOJ 문제집</h1>
          <p>
            알고리즘 문제를 풀고 채점 결과를 확인하세요. 풀고 싶은 문제는 나만의
            문제셋에 모을 수 있습니다.
          </p>
        </div>
        <div className="problems-home-actions">
          <Link className="problems-home-action is-primary" to="/problems">
            문제집 열기 <InterfaceIcon name="arrowRight" size={17} />
          </Link>
          <Link className="problems-home-action" to="/problems/workbooks">
            문제셋 보기 <InterfaceIcon name="arrowRight" size={17} />
          </Link>
        </div>
        <div
          className="problems-home-preview"
          role="img"
          aria-label="문제 목록에서 첫 번째 문제를 풀고 맞았습니다 판정을 받은 예시"
        >
          <div className="problems-home-sheet" aria-hidden="true">
            <div className="problems-home-sheet-header">
              <span className="problems-home-preview-mark">
                <InterfaceIcon name="list" size={16} />
              </span>
              <span>문제 목록</span>
              <span className="problems-home-preview-label">예시</span>
            </div>
            <div className="problems-home-preview-row problems-home-preview-columns">
              <span>상태</span>
              <span>제목</span>
              <span>알고리즘</span>
            </div>
            {exampleProblems.map(({ title, topic, solved }) => (
              <div className="problems-home-preview-row" key={title}>
                <span className="problems-home-verdict" data-solved={solved}>
                  {solved ? <InterfaceIcon name="check" size={14} /> : '–'}
                </span>
                <strong>{title}</strong>
                <span>{topic}</span>
              </div>
            ))}
          </div>
          <div className="problems-home-result" aria-hidden="true">
            <span className="problems-home-result-icon">
              <InterfaceIcon name="check" size={20} />
            </span>
            <span>
              <small>제출 결과</small>
              <strong>맞았습니다</strong>
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}

export function ProblemsHome({ access }: { access: ProblemsAccess }) {
  const overview = useQuery({
    queryKey: ['practice', 'overview'],
    queryFn: ({ signal }) =>
      requestProblems<ProblemsOverview>('/overview', { signal }),
  });
  return (
    <div className="problems-home">
      <ProblemsHomeHero />
      <section
        className="problems-home-container problems-home-overview"
        aria-labelledby="problems-home-overview-title"
      >
        <h2 id="problems-home-overview-title">문제집 둘러보기</h2>
        <ul className="problems-home-links">
          {overviewLinks.map(({ name, icon, description, path, metric }) => {
            const count = metric ? overview.data?.[metric] : undefined;
            return (
              <li key={path}>
                <Link to={path}>
                  <span className="problems-home-link-top">
                    <span className="problems-home-link-icon">
                      <InterfaceIcon name={icon} size={17} />
                    </span>
                    <InterfaceIcon name="arrowRight" size={16} />
                  </span>
                  <h3>
                    {name}
                    {count !== undefined && (
                      <span className="problems-home-count">
                        {' '}
                        {count.toLocaleString('ko-KR')}개
                      </span>
                    )}
                  </h3>
                  <p>{description}</p>
                </Link>
              </li>
            );
          })}
        </ul>
        {overview.isError && (
          <p className="problems-home-status" role="status">
            공개 현황을 불러오지 못했습니다.
            <button
              type="button"
              disabled={overview.isFetching}
              onClick={() => void overview.refetch()}
            >
              다시 시도
            </button>
          </p>
        )}
      </section>
      <ProblemsDiscovery access={access} />
      {createElement('zoj-public-notices')}
    </div>
  );
}
