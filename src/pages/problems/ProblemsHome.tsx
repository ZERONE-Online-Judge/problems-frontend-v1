import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import InterfaceIcon, {
  type InterfaceIconName,
} from '@/components/common/InterfaceIcon';
import { requestProblems } from '@/domains/practice/api';
import { accountIdentityLabel } from '@/auth/session';

type ProblemsOverview = {
  problem_count: number;
  workbook_count: number;
};

const overviewLinks: {
  name: string;
  icon: InterfaceIconName;
  description: string;
  path: string;
}[] = [
  {
    name: '문제 풀이',
    icon: 'code',
    description: '문제를 검색하고 코드를 제출해 채점 결과를 확인하세요.',
    path: '/problems',
  },
  {
    name: '나만의 문제집',
    icon: 'list',
    description: '풀고 싶은 문제를 골라 순서를 정하고 필요하면 공유하세요.',
    path: '/problems/workbooks',
  },
  {
    name: '커뮤니티',
    icon: 'people',
    description: '문제에 대해 질문하고 풀이를 나누세요.',
    path: '/problems/community',
  },
];

export function ProblemsHome() {
  const overview = useQuery({
    queryKey: ['practice', 'overview'],
    queryFn: ({ signal }) =>
      requestProblems<ProblemsOverview>('/overview', { signal }),
  });
  const metrics = [
    {
      label: '공개 문제',
      icon: 'code' as const,
      value: overview.data?.problem_count,
      unit: '개',
      path: '/problems',
    },
    {
      label: '공개 문제집',
      icon: 'list' as const,
      value: overview.data?.workbook_count,
      unit: '개',
      path: '/problems/workbooks',
    },
  ];

  return (
    <>
      <header className="practice-page-heading practice-home-heading">
        <h1>ZOJ Problems</h1>
        <p>알고리즘 문제를 풀고 나만의 문제집을 만드는 ZOJ 연습 공간입니다.</p>
      </header>
      <section aria-label="공개 현황">
        <div className="practice-metrics" aria-busy={overview.isPending}>
          {metrics.map(({ label, icon, value, unit, path }) => (
            <Link
              key={label}
              className="practice-card practice-metric"
              to={path}
            >
              <span className="practice-metric-icon">
                <InterfaceIcon name={icon} size={18} />
              </span>
              <span className="practice-metric-value">
                <span>{label}</span>
                <strong>
                  {value?.toLocaleString('ko-KR') ?? '—'}
                  {value !== undefined && <small>{unit}</small>}
                </strong>
              </span>
              <span className="practice-item-arrow" aria-hidden="true">
                <InterfaceIcon name="arrowRight" size={16} />
              </span>
            </Link>
          ))}
        </div>
        {overview.isError && (
          <p className="practice-metrics-note" role="status">
            공개 현황을 불러오지 못했습니다.
            <button type="button" onClick={() => void overview.refetch()}>
              다시 시도
            </button>
          </p>
        )}
      </section>
      <section className="practice-card">
        <header className="practice-section-heading">
          <h2>서비스 개요</h2>
        </header>
        <ul className="practice-service-links">
          {overviewLinks.map(({ name, icon, description, path }) => (
            <li key={path}>
              <Link to={path}>
                <span className="practice-service-link-title">
                  <InterfaceIcon name={icon} size={17} />
                  {name}
                  <InterfaceIcon
                    name="arrowRight"
                    className="practice-item-arrow"
                    size={15}
                  />
                </span>
                <span className="practice-service-link-copy">
                  {description}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}

const publishSteps = [
  {
    title: '문제 작성 후 커밋',
    description:
      '에디터에서 지문, 예제, 테스트 데이터와 정답 코드를 준비한 뒤 작업 사본을 커밋하세요.',
  },
  {
    title: '검증된 ZOJ 패키지 준비',
    description:
      '패키지 형식에서 ZOJ 문제 ZIP을 선택하고 ‘새 패키지 생성 전 풀이·구성요소 검증 실행’을 켜세요. 현재 커밋의 검증이 완료된 패키지를 사용합니다.',
  },
  {
    title: '공개 검토 요청',
    description: `패키지 실행 결과의 ‘ZOJ Problems에 공개’에서 ‘공개 검토 요청’을 누르세요. ${accountIdentityLabel}가 필요합니다.`,
  },
  {
    title: '검토 결과 확인',
    description:
      '같은 화면의 ‘내 공개 요청’에서 상태와 검토 의견을 확인하세요. 승인된 문제는 공개 문제 목록에 나타납니다.',
  },
];

export function ProblemsPublishGuide() {
  const editorUrl =
    import.meta.env.VITE_ZOJ_EDITOR_URL || 'https://editor.zoj.kr';

  return (
    <>
      <header className="practice-page-heading">
        <Link className="practice-back" to="/problems">
          <InterfaceIcon name="arrowLeft" size={15} /> 문제 목록
        </Link>
        <h1>문제 올리기</h1>
        <p>ZOJ Editor에서 문제를 준비하고 공개 검토를 요청하세요.</p>
      </header>
      <section
        className="practice-card"
        aria-labelledby="problem-publish-steps"
      >
        <header className="practice-section-heading">
          <h2 id="problem-publish-steps">공개 절차</h2>
        </header>
        <ol className="practice-guide-steps">
          {publishSteps.map(({ title, description }, index) => (
            <li key={title}>
              <span className="practice-guide-step-index" aria-hidden="true">
                {index + 1}
              </span>
              <div>
                <h3>{title}</h3>
                <p>{description}</p>
              </div>
            </li>
          ))}
        </ol>
        <div className="practice-guide-actions">
          <a
            className="practice-button practice-button--primary"
            href={editorUrl}
            target="_blank"
            rel="noopener noreferrer"
          >
            ZOJ Editor 열기 <InterfaceIcon name="arrowUpRight" size={15} />
          </a>
          <Link
            className="practice-button"
            to={
              '/problems/account?next=' +
              encodeURIComponent('/problems/publish')
            }
          >
            내 {accountIdentityLabel}
          </Link>
        </div>
      </section>
    </>
  );
}
