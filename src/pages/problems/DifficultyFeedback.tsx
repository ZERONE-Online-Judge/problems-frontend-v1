import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  ArrowDown,
  ArrowUp,
  Check,
  ChartNoAxesColumn,
  Pencil,
  X,
  CircleCheck,
} from 'lucide-react';
import {
  ProblemTier,
  ProblemTierLabel,
} from '@/components/problem/ProblemTier';
import { tokenQueryIdentity } from '@/domains/identityAccess/queryIdentity';
import {
  problemPath,
  requestProblems,
  type DifficultyVote,
  type PracticeProblem,
} from '@/domains/practice/api';
import { ApiClientError } from '@/shared/api/errors';
import { formatProblemNumber } from '@/domains/practice/problemNumber';
import Modal from '@/shared/ui/Modal';
import './DifficultyFeedback.css';

const tiers = [
  '브론즈',
  '실버',
  '골드',
  '플래티넘',
  '다이아',
  '루비',
  '마스터',
];
const ranks = ['V', 'IV', 'III', 'II', 'I'];
const choices = [
  { direction: -1, text: '더 쉬웠어요', icon: ArrowDown },
  { direction: 0, text: '적절해요', icon: Check },
  { direction: 1, text: '더 어려웠어요', icon: ArrowUp },
];

function label(level: number) {
  return tiers[Math.floor((level - 1) / 5)] + ' ' + (5 - ((level - 1) % 5));
}

type Props = {
  problem: PracticeProblem;
  vote: DifficultyVote;
  prompt: boolean;
  token: string;
};
type Response =
  | { action: 'rate'; target: number }
  | { action: 'skip' | 'withdraw' };

export default function DifficultyFeedback({
  problem,
  vote,
  prompt,
  token,
}: Props) {
  const client = useQueryClient();
  const key = ['practice', 'problem', problem.id, tokenQueryIdentity(token)];
  const { baseline, target } = vote;
  const [open, setOpen] = useState(prompt && vote.state === 'new');
  const [direction, setDirection] = useState<number | null>(
    target && baseline ? Math.sign(target - baseline) : null,
  );
  const [selected, setSelected] = useState(target);
  const save = useMutation({
    mutationFn: (response: Response) =>
      requestProblems<DifficultyVote>(
        problemPath(problem.id) + '/difficulty-vote',
        {
          token,
          method: 'PUT',
          body: {
            version: vote.version,
            revision: problem.revision ?? 1,
            baseline,
            ...response,
          },
        },
      ),
    onSuccess: async (updated) => {
      await client.cancelQueries({ queryKey: key, exact: true });
      client.setQueryData<PracticeProblem>(key, (current) =>
        current && (current.difficulty_vote?.version ?? 0) <= updated.version
          ? { ...current, difficulty_vote: updated }
          : current,
      );
      setOpen(false);
    },
    onError: (error) => {
      if (error instanceof ApiClientError && error.status === 409) {
        void client.invalidateQueries({ queryKey: key, exact: true });
      }
    },
  });

  const congratulations = prompt && vote.state === 'new';
  function dismiss() {
    if (save.isPending) return;
    if (congratulations && !save.isError) save.mutate({ action: 'skip' });
    else setOpen(false);
  }

  if (!open)
    return (
      <div className="tier-feedback-closed" aria-live="polite">
        <button
          type="button"
          aria-haspopup="dialog"
          onClick={() => setOpen(true)}
        >
          {target ? (
            <>
              <ProblemTier problem={{ difficulty: label(target) }} />내 평가 ·{' '}
              {label(target)} <Pencil size={13} /> 수정
            </>
          ) : (
            <>
              <ChartNoAxesColumn size={16} />
              난이도 평가
            </>
          )}
        </button>
      </div>
    );

  return (
    <Modal aria-label="난이도 평가" closeOnBackdrop={false} onClose={dismiss}>
      <section className="zoj-modal-shell tier-feedback">
        <fieldset disabled={save.isPending}>
          <header className="tier-feedback-heading">
            <div>
              {congratulations ? (
                <span className="tier-feedback-success">
                  <CircleCheck size={17} strokeWidth={2.5} />
                  정답입니다
                </span>
              ) : (
                <span>
                  <ChartNoAxesColumn size={16} />
                  난이도 평가
                </span>
              )}
              <button type="button" aria-label="평가 창 닫기" onClick={dismiss}>
                <X size={20} />
              </button>
            </div>
            <h2>
              {baseline ? '문제 난이도는 어땠나요?' : '어떤 티어가 적절한가요?'}
            </h2>
          </header>
          <div className="tier-feedback-problem">
            <div>
              <small>문제 {formatProblemNumber(problem.id)}</small>
              <strong>{problem.title}</strong>
            </div>
            <div>
              <small>현재 티어</small>
              <span>
                <ProblemTier problem={problem} />
                <ProblemTierLabel problem={problem} />
              </span>
            </div>
          </div>
          <div className="tier-feedback-top">
            {baseline && (
              <div className="tier-feedback-choices">
                {choices.map(({ direction: value, text, icon: Icon }) => (
                  <button
                    type="button"
                    key={value}
                    aria-pressed={direction === value}
                    disabled={
                      baseline + value < 1 ||
                      baseline + value > tiers.length * 5
                    }
                    onClick={() => {
                      setDirection(value);
                      setSelected(
                        value === 0
                          ? baseline
                          : target && Math.sign(target - baseline) === value
                            ? target
                            : null,
                      );
                    }}
                  >
                    <Icon size={21} strokeWidth={2.2} aria-hidden />
                    {text}
                  </button>
                ))}
              </div>
            )}
          </div>
          {(!baseline || (direction !== null && direction !== 0)) && (
            <div
              className="tier-feedback-picker"
              role="group"
              aria-label="예상 티어 선택"
            >
              {tiers.map((tier, i) => {
                const levels = ranks
                  .map((_, j) => i * 5 + j + 1)
                  .filter(
                    (level) =>
                      !baseline || Math.sign(level - baseline) === direction,
                  );
                return (
                  levels.length > 0 && (
                    <div key={tier}>
                      <span>
                        <ProblemTier problem={{ difficulty: tier }} />
                        {tier}
                      </span>
                      {levels.map((level) => (
                        <button
                          key={level}
                          type="button"
                          style={{ gridColumn: 2 + ((level - 1) % 5) }}
                          aria-label={label(level)}
                          title={label(level)}
                          aria-pressed={selected === level}
                          onClick={() => setSelected(level)}
                        >
                          {ranks[(level - 1) % 5]}
                        </button>
                      ))}
                    </div>
                  )
                );
              })}
            </div>
          )}
          <div className="tier-feedback-actions">
            <span aria-live="polite">
              {selected ? (
                <>
                  <ProblemTier problem={{ difficulty: label(selected) }} />
                  {label(selected)}
                </>
              ) : (
                '나중에 수정할 수 있어요.'
              )}
            </span>
            {target && (
              <button
                type="button"
                onClick={() => save.mutate({ action: 'withdraw' })}
              >
                평가 철회
              </button>
            )}
            <button type="button" onClick={dismiss}>
              {congratulations ? '다음에 평가' : '닫기'}
            </button>
            <button
              type="button"
              className="tier-feedback-save"
              disabled={!selected || selected === target}
              onClick={() => {
                if (selected) save.mutate({ action: 'rate', target: selected });
              }}
            >
              {save.isPending ? '저장 중' : target ? '수정 저장' : '평가 저장'}
            </button>
          </div>
          {save.error && (
            <p role="alert">
              {save.error.message || '저장하지 못했습니다. 다시 시도해 주세요.'}
            </p>
          )}
        </fieldset>
      </section>
    </Modal>
  );
}
