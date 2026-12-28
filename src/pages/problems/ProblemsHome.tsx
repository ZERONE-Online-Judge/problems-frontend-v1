import { useWorkbookTitle } from '@/pages/workbooks/useWorkbookTitle';
import AccountHandle from '@/components/common/AccountHandle';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import InterfaceIcon from '@/components/common/InterfaceIcon';
import { requestProblems } from '@/domains/practice/api';
import {
  listWorkbooks,
  workbookPath,
  workbookQueryKey,
  workbooksPath,
} from '@/domains/practice/workbooks';
import '@/service-home.css';
import './ProblemsHome.css';

type ProblemsOverview = { problem_count: number; workbook_count: number };

const shortcuts = [
  {
    name: '그룹',
    description: '스터디에서 풀 문제를 함께 골라 보세요.',
    path: '/problems/groups',
  },
  {
    name: '커뮤니티',
    description: '막히는 부분을 질문하고 풀이를 나눠 보세요.',
    path: '/problems/community',
  },
  {
    name: '제출 현황',
    description: '채점 결과와 실행 시간, 메모리를 확인하세요.',
    path: '/problems/status',
  },
] as const;

export function ProblemsHome() {
  const overview = useQuery({
    queryKey: ['practice', 'overview'],
    queryFn: ({ signal }) =>
      requestProblems<ProblemsOverview>('/overview', { signal }),
  });
  const workbookTitle = useWorkbookTitle();
  const books = useQuery({
    queryKey: [...workbookQueryKey, 'home', 'public'],
    queryFn: ({ signal }) =>
      listWorkbooks(signal, {
        scope: 'public',
        sort: 'recent',
        keyword: '',
        offset: 0,
        limit: 3,
      }),
    staleTime: 60_000,
  });
  const total = books.data?.total ?? overview.data?.workbook_count;
  return (
    <div className="zh-home problems-home">
      <header className="zh-wrap zh-hero" aria-labelledby="problems-home-title">
        <div className="zh-copy">
          <span className="zh-brand">ZOJ PROBLEMS</span>
          <h1 id="problems-home-title">알고리즘 문제집</h1>
          <p>문제를 풀고, 다시 풀고 싶은 문제는 나만의 문제셋에 모아 보세요.</p>
          <div className="zh-actions">
            <Link to="/problems">
              문제 목록{' '}
              {overview.data && (
                <span>
                  {overview.data.problem_count.toLocaleString('ko-KR')}
                </span>
              )}
              <InterfaceIcon name="arrowRight" size={17} />
            </Link>
            <Link to={workbooksPath}>
              문제셋 보기 <InterfaceIcon name="arrowRight" size={17} />
            </Link>
          </div>
        </div>
        <div className="zh-visual" aria-hidden="true">
          <PathExample />
        </div>
      </header>
      <div className="zh-wrap zh-dashboard">
        <section aria-labelledby="problems-home-books">
          <div className="zh-heading">
            <h2 id="problems-home-books">
              공개 문제셋{' '}
              {total !== undefined && (
                <span>{total.toLocaleString('ko-KR')}</span>
              )}
            </h2>
          </div>
          {books.data &&
            (books.data.items.length ? (
              <ul className="home-workbooks">
                {books.data.items.map((book) => (
                  <li key={book.id}>
                    <div className="home-workbook-card solver-link-card">
                      <Link
                        className="solver-card-link"
                        to={workbookPath(book.id)}
                      >
                        <strong>{workbookTitle(book)}</strong>
                      </Link>
                      <small>
                        {book.problem_count}문제 ·{' '}
                        <AccountHandle user={book} handle={book.author_handle}>
                          @{book.author_handle}
                        </AccountHandle>
                      </small>
                      <InterfaceIcon name="arrowRight" size={18} />
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="zh-feedback">아직 공개된 문제셋이 없어요.</p>
            ))}
          {(overview.isError || books.isError) && (
            <p className="zh-feedback" role="status">
              {books.isError
                ? '문제셋을 불러오지 못했습니다.'
                : '문제 수를 불러오지 못했습니다.'}
              <button
                type="button"
                disabled={overview.isFetching || books.isFetching}
                onClick={() => {
                  if (overview.isError) void overview.refetch();
                  if (books.isError) void books.refetch();
                }}
              >
                다시 시도
              </button>
            </p>
          )}
        </section>
        <section aria-labelledby="problems-home-links">
          <div className="zh-heading">
            <h2 id="problems-home-links">서비스 바로가기</h2>
          </div>
          <ul className="zh-rows">
            {shortcuts.map(({ name, description, path }) => (
              <li key={path}>
                <Link className="home-shortcut" to={path}>
                  <h3>{name}</h3>
                  <p>{description}</p>
                  <InterfaceIcon name="arrowRight" size={16} />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}

// S → B → C → T is the shortest route, with a total weight of 6.
function PathExample() {
  return (
    <svg viewBox="0 0 480 240" className="home-path" focusable="false">
      <g fill="none" stroke="currentColor" strokeWidth="2">
        <path
          opacity=".28"
          d="M34 120 158 40H322L446 120 322 200H158V40M322 40V200"
        />
        <path className="home-route" d="M34 120 158 200 322 40 446 120" />
      </g>
      <g className="home-weights">
        <text x="82" y="69">
          5
        </text>
        <text x="240" y="26">
          4
        </text>
        <text x="140" y="120">
          6
        </text>
        <text x="340" y="120">
          5
        </text>
        <text x="240" y="217">
          6
        </text>
        <text x="398" y="171">
          3
        </text>
        <g className="home-route-cost">
          <text x="82" y="171">
            2
          </text>
          <text x="222" y="106">
            1
          </text>
          <text x="398" y="69">
            3
          </text>
        </g>
      </g>
      <g className="home-vertices">
        <circle cx="158" cy="40" r="21" />
        <circle cx="322" cy="200" r="21" />
        <text x="158" y="40">
          A
        </text>
        <text x="322" y="200">
          D
        </text>
        <g className="home-route-cost">
          <circle cx="158" cy="200" r="21" />
          <circle cx="322" cy="40" r="21" />
          <text x="158" y="200">
            B
          </text>
          <text x="322" y="40">
            C
          </text>
        </g>
        <g className="home-endpoints">
          <circle cx="34" cy="120" r="26" />
          <circle cx="446" cy="120" r="26" />
          <text x="34" y="120">
            S
          </text>
          <text x="446" y="120">
            T
          </text>
        </g>
      </g>
    </svg>
  );
}
