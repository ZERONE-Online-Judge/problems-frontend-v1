import EditorEditButton from '@/components/problem/EditorEditButton';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import InterfaceIcon, {
  type InterfaceIconName,
} from '@/components/common/InterfaceIcon';
import { problemPath, requestProblems } from '@/domains/practice/api';
import { tokenQueryIdentity } from '@/domains/identityAccess/queryIdentity';
import {
  ProblemsDate,
  ProblemsError,
  ProblemsGate,
  ProblemsLoading,
  ProblemsPager,
  type ProblemsAccess,
} from './parts';
import { problemsPages } from '@/shared/lib/pageTitle';
import './ProblemProposal.css';

const editorOrigin =
  import.meta.env.VITE_ZOJ_EDITOR_URL || 'https://editor.zoj.kr';
const editorWorkspace = new URL('/problems', editorOrigin);
const editorImport = new URL('?action=import', editorWorkspace);

const steps: { icon: InterfaceIconName; title: string; detail: string }[] = [
  {
    icon: 'code',
    title: '문제 준비',
    detail:
      '에디터에서 지문, 예제, 테스트 데이터, 정답 코드를 작성하고 커밋하세요. Polygon ZIP은 가져온 뒤 에디터 문제로 저장할 수 있습니다.',
  },
  {
    icon: 'check',
    title: '검증 및 패키지 생성',
    detail:
      '에디터의 패키지 탭에서 ZOJ 문제 ZIP을 선택하고 풀이와 구성요소를 검증해 현재 커밋의 패키지를 만드세요.',
  },
  {
    icon: 'arrowUp',
    title: '공개 검토 요청',
    detail:
      '패키지 결과의 공개 검토 요청을 누르세요. 운영진이 검토하며 승인되면 문제집에 표시됩니다.',
  },
];

const publicationStatuses = {
  pending: { label: '검토 대기', tone: 'waiting' },
  approved: { label: '공개 승인', tone: 'success' },
  rejected: { label: '반려', tone: 'danger' },
} as const;

type Publication = {
  id: string;
  source_problem_id: string;
  title: string;
  status: keyof typeof publicationStatuses;
  source_revision: number;
  created_at: string;
  review_note: string | null;
  problem_id: string | null;
};

export default function ProblemProposal({
  access,
}: {
  access: ProblemsAccess;
}) {
  return (
    <>
      <header className="practice-page-heading practice-page-heading--actions">
        <h1>{problemsPages.publish.title}</h1>
        <div className="practice-proposal-launch">
          <a
            className="practice-button practice-button--compact practice-button--primary"
            href={editorWorkspace.href}
          >
            에디터 작업 공간 <InterfaceIcon name="arrowUpRight" size={16} />
          </a>
          <a
            className="practice-button practice-button--compact"
            href={editorImport.href}
          >
            Polygon 패키지 가져오기{' '}
            <InterfaceIcon name="arrowUpRight" size={16} />
          </a>
        </div>
      </header>
      <section
        className="practice-proposal-guide"
        aria-labelledby="practice-proposal-guide-title"
      >
        <h2 id="practice-proposal-guide-title">문제를 공개하는 방법</h2>
        <ol>
          {steps.map(({ icon, title, detail }, index) => (
            <li key={title} className="practice-card">
              <span className="practice-proposal-step-icon">
                <InterfaceIcon name={icon} size={18} />
              </span>
              <h3>
                {index + 1}. {title}
              </h3>
              <p>{detail}</p>
            </li>
          ))}
        </ol>
        <p>공개된 문제는 ‘에디터에서 수정’을 누르면 문제집에 저장된 최신 승인본으로 열립니다.</p>
      </section>
      <p className="practice-count">
        에디터와 동일하게 ZOJ ZIP은 2 GiB, 개별 파일은 128 MiB까지 지원합니다.
        큰 테스트 자료는 채점할 때 여러 묶음으로 나누고 전체 결과를 합칩니다.
      </p>
      <section
        className="practice-card"
        aria-labelledby="practice-proposal-history-title"
      >
        <header className="practice-section-heading">
          <h2 id="practice-proposal-history-title">내 공개 요청</h2>
        </header>
        <ProblemsGate access={access} action="공개 요청 확인">
          {(token) => (
            <ProposalHistory key={tokenQueryIdentity(token)} token={token} />
          )}
        </ProblemsGate>
      </section>
    </>
  );
}

function ProposalHistory({ token }: { token: string }) {
  const [page, setPage] = useState(0);
  const pageSize = 20;
  const history = useQuery({
    queryKey: ['practice', 'my-publications', tokenQueryIdentity(token), page],
    queryFn: ({ signal }) =>
      requestProblems<{ items: Publication[]; total: number }>(
        '/me/publications?limit=' + pageSize + '&offset=' + page * pageSize,
        { token, signal },
      ),
  });
  if (history.isPending)
    return <ProblemsLoading>공개 요청을 불러오고 있습니다.</ProblemsLoading>;
  if (history.isError)
    return (
      <ProblemsError
        error={history.error}
        message="공개 요청을 불러오지 못했습니다"
        onRetry={() => void history.refetch()}
      />
    );

  const { items, total } = history.data;
  return (
    <>
      {items.length ? (
        <ul className="practice-proposal-history">
          {items.map((item) => {
            const status = publicationStatuses[item.status];
            const source = new URL(
              '/problems/' +
                encodeURIComponent(item.source_problem_id) +
                '/packages',
              editorOrigin,
            );
            return (
              <li key={item.id}>
                <div>
                  <div className="practice-heading-group">
                    <h3>{item.title}</h3>
                    <span className="practice-verdict" data-tone={status.tone}>
                      {status.label}
                    </span>
                  </div>
                  <p className="practice-count">
                    리비전 r{item.source_revision} ·{' '}
                    <ProblemsDate value={item.created_at} />
                  </p>
                  {item.review_note && (
                    <p className="practice-proposal-note">{item.review_note}</p>
                  )}
                </div>
                <div className="practice-proposal-history-actions">
                  {item.problem_id && (
                    <EditorEditButton
                      token={token}
                      problemId={item.problem_id}
                      className="practice-button practice-button--compact"
                    />
                  )}
                  {item.problem_id && (
                    <Link
                      className="practice-button practice-button--compact"
                      to={problemPath(item.problem_id)}
                    >
                      공개 문제 보기
                    </Link>
                  )}
                  {!item.problem_id && (
                    <a
                      className="practice-button practice-button--compact"
                      href={source.href}
                    >
                      에디터에서 열기 <InterfaceIcon name="arrowUpRight" size={14} />
                    </a>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="practice-state">아직 공개를 요청한 문제가 없습니다.</p>
      )}
      <ProblemsPager
        page={page}
        pageSize={pageSize}
        count={items.length}
        total={total}
        onPageChange={setPage}
      />
    </>
  );
}
