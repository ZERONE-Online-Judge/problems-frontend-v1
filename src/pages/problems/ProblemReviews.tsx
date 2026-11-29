import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import InterfaceIcon from '@/components/common/InterfaceIcon';
import { tokenQueryIdentity } from '@/domains/identityAccess/queryIdentity';
import {
  decideProblemReview,
  getProblemReview,
  listProblemReviews,
  problemPath,
  type ProblemReview,
} from '@/domains/practice/api';
import useConfirmation from '@/shared/ui/useConfirmation';
import {
  ProblemDocument,
  ProblemLimits,
  ProblemsDate,
  ProblemsError,
  ProblemsGate,
  ProblemsLoading,
  ProblemsPager,
  type ProblemsAccess,
} from './parts';

const statuses: Record<ProblemReview['status'], string> = {
  pending: '심사 대기',
  approved: '공개 승인',
  rejected: '반려',
};
const pageSize = 15;

export function ProblemReviewIndex({ access }: { access: ProblemsAccess }) {
  return (
    <>
      <header className="practice-page-heading">
        <h1>문제 공개 심사</h1>
        <p>
          ZOJ Editor에서 요청한 문제를 검토하고 문제집 공개 여부를 결정합니다.
        </p>
      </header>
      <section className="practice-card">
        <ProblemsGate access={access} action="공개 심사" admin>
          {(token) => (
            <ReviewQueue key={tokenQueryIdentity(token)} token={token} />
          )}
        </ProblemsGate>
      </section>
    </>
  );
}

function ReviewQueue({ token }: { token: string }) {
  const [status, setStatus] = useState<ProblemReview['status']>('pending');
  const [page, setPage] = useState(0);
  const query = useQuery({
    queryKey: ['practice', 'reviews', tokenQueryIdentity(token), status, page],
    queryFn: ({ signal }) =>
      listProblemReviews(token, status, signal, page * pageSize, pageSize),
    placeholderData: undefined,
  });
  return (
    <>
      <header className="practice-section-heading">
        <h2>공개 요청</h2>
        <label className="practice-select">
          <span className="sr-only">심사 상태</span>
          <select
            value={status}
            onChange={(event) => {
              setStatus(event.target.value as ProblemReview['status']);
              setPage(0);
            }}
          >
            {Object.entries(statuses).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
      </header>
      {query.isPending ? (
        <ProblemsLoading>공개 요청을 불러오고 있습니다.</ProblemsLoading>
      ) : query.isError ? (
        <ProblemsError
          error={query.error}
          message="공개 요청을 불러오지 못했습니다"
          onRetry={() => void query.refetch()}
        />
      ) : query.data.items.length === 0 ? (
        <div className="practice-state">해당하는 공개 요청이 없습니다.</div>
      ) : (
        <div className="practice-table-scroll">
          <table className="practice-table">
            <thead>
              <tr>
                <th scope="col">문제</th>
                <th scope="col">출제자</th>
                <th scope="col">요청 시간</th>
                <th scope="col">상태</th>
              </tr>
            </thead>
            <tbody>
              {query.data.items.map((item) => (
                <tr key={item.id}>
                  <td>
                    <Link
                      to={'/problems/review/' + encodeURIComponent(item.id)}
                    >
                      {item.title}
                    </Link>
                  </td>
                  <td>{item.author_name}</td>
                  <td>
                    <ProblemsDate value={item.requested_at} />
                  </td>
                  <td>
                    <span className="practice-chip">
                      {statuses[item.status]}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {query.data && (
        <ProblemsPager
          page={page}
          pageSize={pageSize}
          count={query.data.items.length}
          total={query.data.total}
          onPageChange={setPage}
        />
      )}
    </>
  );
}

export function ProblemReviewView({ access }: { access: ProblemsAccess }) {
  const { problemId = '' } = useParams();
  return (
    <ProblemsGate access={access} action="공개 심사" admin>
      {(token) => (
        <ReviewDetail
          key={problemId + ':' + tokenQueryIdentity(token)}
          id={problemId}
          token={token}
        />
      )}
    </ProblemsGate>
  );
}

function ReviewDetail({ id, token }: { id: string; token: string }) {
  const query = useQuery({
    queryKey: ['practice', 'review', tokenQueryIdentity(token), id],
    queryFn: ({ signal }) => getProblemReview(token, id, signal),
    placeholderData: undefined,
  });
  if (query.isPending)
    return <ProblemsLoading>공개 요청을 불러오고 있습니다.</ProblemsLoading>;
  if (query.isError)
    return (
      <ProblemsError
        error={query.error}
        message="공개 요청을 불러오지 못했습니다"
        onRetry={() => void query.refetch()}
      />
    );
  const review = query.data;
  return (
    <>
      <header className="practice-page-heading">
        <Link className="practice-back" to="/problems/review">
          <InterfaceIcon name="arrowLeft" size={15} /> 공개 심사
        </Link>
        <h1>{review.title}</h1>
        <div className="practice-post-meta">
          <span className="practice-chip">{statuses[review.status]}</span>
          <span>{review.author_name}</span>{' '}
          <ProblemsDate value={review.requested_at} />
        </div>
        <ProblemLimits problem={review} />
      </header>
      <section className="practice-card">
        <ProblemDocument problem={review} />
      </section>
      <section className="practice-card">
        <header className="practice-section-heading">
          <h2>심사 결과</h2>
        </header>
        {review.status === 'pending' ? (
          <ReviewDecision review={review} token={token} />
        ) : (
          <div className="practice-form">
            {review.review_note && (
              <p className="practice-user-text">{review.review_note}</p>
            )}
            {review.status === 'approved' && (
              <div>
                <Link className="practice-button" to={problemPath(review.id)}>
                  공개 문제 보기 <InterfaceIcon name="arrowRight" size={16} />
                </Link>
              </div>
            )}
          </div>
        )}
      </section>
    </>
  );
}

function ReviewDecision({
  review,
  token,
}: {
  review: ProblemReview;
  token: string;
}) {
  const [note, setNote] = useState('');
  const { confirm, dialog } = useConfirmation();
  const client = useQueryClient();
  const identity = tokenQueryIdentity(token);
  const mutation = useMutation({
    mutationFn: (decision: 'approve' | 'reject') =>
      decideProblemReview(token, review.id, decision, note.trim()),
    onSuccess: (result) => {
      client.setQueryData(['practice', 'review', identity, review.id], result);
      void client.invalidateQueries({
        queryKey: ['practice', 'reviews', identity],
      });
      void client.invalidateQueries({ queryKey: ['practice', 'catalog'] });
    },
    onError: () => {
      void client.invalidateQueries({
        queryKey: ['practice', 'review', identity, review.id],
      });
    },
  });

  async function decide(decision: 'approve' | 'reject') {
    if (mutation.isPending || (decision === 'reject' && !note.trim())) return;
    const approve = decision === 'approve';
    if (
      await confirm(
        approve
          ? '이 문제를 문제집에 공개할까요?'
          : '이 공개 요청을 반려할까요?',
        {
          title: '심사 결과 확인',
          confirmLabel: approve ? '공개 승인' : '반려',
          tone: approve ? 'primary' : 'danger',
        },
      )
    )
      mutation.mutate(decision);
  }

  return (
    <div className="practice-form">
      {dialog}
      <label className="practice-field">
        심사 메모
        <textarea
          rows={3}
          maxLength={1_500}
          value={note}
          onChange={(event) => setNote(event.target.value)}
          placeholder="반려할 때 사유를 입력하세요."
        />
      </label>
      {mutation.isError && (
        <ProblemsError
          error={mutation.error}
          message="심사 결과를 저장하지 못했습니다"
        />
      )}
      <div className="practice-toolbar">
        <button
          className="practice-button practice-button--danger"
          type="button"
          disabled={mutation.isPending || !note.trim()}
          onClick={() => void decide('reject')}
        >
          반려
        </button>
        <button
          className="practice-button practice-button--primary"
          type="button"
          disabled={mutation.isPending}
          onClick={() => void decide('approve')}
        >
          공개 승인
        </button>
      </div>
    </div>
  );
}
