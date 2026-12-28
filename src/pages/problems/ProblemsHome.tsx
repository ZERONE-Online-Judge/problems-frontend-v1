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
    icon: 'people',
    description: '스터디에서 풀 문제를 함께 골라 보세요.',
    path: '/problems/groups',
  },
  {
    name: '커뮤니티',
    icon: 'list',
    description: '막히는 부분을 질문하고 풀이를 나눠 보세요.',
    path: '/problems/community',
  },
  {
    name: '제출 현황',
    icon: 'clock',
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
      <section className="zh-hero" aria-labelledby="problems-home-title">
        <div className="zh-wrap">
          <div className="zh-copy">
            <span className="zh-brand">ZOJ PROBLEMS</span>
            <h1 id="problems-home-title">알고리즘 문제집</h1>
            <p>
              문제를 풀고, 다시 풀고 싶은 문제는 나만의 문제셋에 모아 보세요.
            </p>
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
          <div className="zh-art" aria-hidden="true">
            <i className="zh-orbit" />
            <i className="zh-orbit" />
            <div className="zh-object" />
          </div>
        </div>
      </section>
      <section
        className="zh-wrap zh-section"
        aria-labelledby="problems-home-books"
      >
        <div className="zh-heading">
          <h2 id="problems-home-books">
            공개 문제셋{' '}
            {total !== undefined && (
              <span>{total.toLocaleString('ko-KR')}</span>
            )}
          </h2>
          <Link className="zh-link" to={workbooksPath}>
            전체 보기 <InterfaceIcon name="arrowRight" size={16} />
          </Link>
        </div>
        {books.data &&
          (books.data.items.length ? (
            <ul className="home-workbooks">
              {books.data.items.map((book) => (
                <li key={book.id}>
                  <div className="home-workbook-card solver-link-card">
                    <span className="home-book-cover" aria-hidden="true" />
                    <span>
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
                    </span>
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
      <div className="zh-band">
        <ul className="zh-wrap zh-section zh-columns">
          {shortcuts.map(({ name, icon, description, path }) => (
            <li key={path}>
              <Link to={path}>
                <h3>
                  <InterfaceIcon name={icon} size={21} />
                  {name}
                  <InterfaceIcon name="arrowRight" size={16} />
                </h3>
                <p>{description}</p>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
