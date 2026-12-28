import { CircleCheck, ExternalLink, Sparkle, X } from 'lucide-react';
import { zojSsoAccountUrl } from '@/auth/session';
import { solvedLogo } from '@/domains/practice/accountProfile';
import { problemPath, type PracticeProblem } from '@/domains/practice/api';
import {
  formatProblemNumber,
  solvedProblemUrl,
} from '@/domains/practice/problemNumber';
import Modal from '@/shared/ui/Modal';
import './SolveFeedback.css';

type Destination = NonNullable<PracticeProblem['solved_contribution']>;

function ContributionLink({
  destination,
  returnTo,
  onOpen,
}: {
  destination: Destination;
  returnTo: string;
  onOpen?: () => void;
}) {
  const { linked, problem_id: number } = destination;
  const problemUrl = solvedProblemUrl(number);
  if (linked && !problemUrl)
    return <span className="practice-muted">solved.ac에 문제 등록 중</span>;
  const account = !linked && zojSsoAccountUrl(returnTo);
  if (!linked && !account) return null;
  return (
    <a
      className="solved-contribute"
      href={linked ? `${problemUrl}/contributions` : `${account}#solved-ac`}
      target="_blank"
      rel="noopener noreferrer"
      onClick={onOpen}
    >
      {solvedLogo && <img src={solvedLogo} width={29} height={16} alt="" />}
      {linked
        ? onOpen
          ? 'solved.ac 바로가기'
          : 'solved.ac에서 기여하기'
        : 'solved.ac 연동 후 기여하기'}
      <ExternalLink size={15} aria-hidden />
    </a>
  );
}

export default function SolveFeedback({
  problem,
  first,
  onClose,
  showBanner,
}: {
  problem: PracticeProblem;
  first: boolean;
  onClose: () => void;
  showBanner: boolean;
}) {
  const destination = problem.solved_contribution;
  const invite = destination && !destination.contributed;
  const returnTo = problemPath(problem.id);
  const description = destination?.linked
    ? 'solved.ac에서 난이도와 알고리즘 태그를 제안해 주세요.'
    : 'solved.ac 계정을 연동하면 이 문제의 난이도와 알고리즘 태그를 제안할 수 있어요.';
  if (!first) {
    if (!invite) return null;
    if (!showBanner)
      return <ContributionLink destination={destination} returnTo={returnTo} />;
    return (
      <aside className="solve-invite" aria-label="문제 기여 안내">
        <div>
          <strong>이 문제의 난이도는 어땠나요?</strong>
          <p>{description}</p>
        </div>
        <ContributionLink destination={destination} returnTo={returnTo} />
      </aside>
    );
  }
  return (
    <Modal
      aria-labelledby="solve-title"
      aria-describedby="solve-description"
      onClose={onClose}
    >
      <section className="zoj-modal-shell solve-success" data-size="sm">
        <button
          className="zoj-modal-close"
          type="button"
          aria-label="닫기"
          onClick={onClose}
        >
          <X size={19} aria-hidden />
        </button>
        <div className="solve-success-icon" aria-hidden>
          <Sparkle size={15} />
          <CircleCheck size={39} strokeWidth={2.3} />
          <Sparkle size={11} />
        </div>
        <h2 id="solve-title">정답입니다!</h2>
        <p className="solve-success-problem">
          <span>#{formatProblemNumber(problem.id)}</span> {problem.title}
        </p>
        <div id="solve-description">
          {invite ? (
            <>
              <strong>이 문제의 난이도는 어땠나요?</strong>
              <p>{description}</p>
            </>
          ) : (
            '이 문제를 처음으로 해결했어요.'
          )}
        </div>
        <div className="solve-success-actions">
          <button type="button" onClick={onClose}>
            {invite && (!destination.linked || destination.problem_id)
              ? '나중에'
              : '확인'}
          </button>
          {invite && (
            <ContributionLink
              destination={destination}
              returnTo={returnTo}
              onOpen={onClose}
            />
          )}
        </div>
      </section>
    </Modal>
  );
}
