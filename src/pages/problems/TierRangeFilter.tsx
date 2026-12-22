import { useState } from 'react';
import { SlidersHorizontal } from 'lucide-react';
import { ProblemTier } from '@/components/problem/ProblemTier';
import {
  grade,
  rangeLabel,
  tiers,
  topLevel,
  type TierRange,
} from '@/domains/practice/difficulty';
import ModalDialog, { ModalButton } from '@/shared/ui/ModalDialog';
import Select from '@/shared/ui/Select';
import './TierRangeFilter.css';

const levels = Array.from({ length: topLevel }, (_, i) => i + 1);
const presets = [...tiers, '미정'].map((name, i) => ({
  name,
  min: i === tiers.length ? 0 : i * 5 + 1,
  max: i === tiers.length ? 0 : i * 5 + 5,
}));

export default function TierRangeFilter({
  range,
  onChange,
}: {
  range?: TierRange;
  onChange: (value?: TierRange) => void;
}) {
  const [draft, setDraft] = useState<TierRange | null>(null);
  const close = () => setDraft(null);
  const unrated = draft?.min === 0;
  function update(bound: 'min' | 'max', value: string) {
    const level = value ? Number(value) : undefined;
    const next = { ...draft, [bound]: level };
    if (next.min && next.max && next.min > next.max)
      next[bound === 'min' ? 'max' : 'min'] = level;
    setDraft(next);
  }
  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        aria-label="난이도 범위"
        className="catalog-tier-trigger"
        data-active={!!range}
        title={range ? rangeLabel(range) : '난이도 범위'}
        onClick={() => setDraft(range ?? {})}
      >
        <SlidersHorizontal size={16} aria-hidden />
        난이도
      </button>
      {draft && (
        <ModalDialog
          title="난이도 범위"
          onClose={close}
          className="catalog-tier-dialog"
          footer={
            <>
              <ModalButton onClick={() => setDraft({})}>초기화</ModalButton>
              <ModalButton
                tone="primary"
                onClick={() => {
                  onChange(
                    draft.min == null && draft.max == null ? undefined : draft,
                  );
                  close();
                }}
              >
                적용
              </ModalButton>
            </>
          }
        >
          <div
            className="catalog-tier-presets"
            role="group"
            aria-label="티어별 빠른 선택"
          >
            {presets.map(({ name, min, max }) => {
              const active = draft.min === min && draft.max === max;
              return (
                <button
                  type="button"
                  key={name}
                  aria-pressed={active}
                  onClick={() => setDraft(active ? {} : { min, max })}
                >
                  <ProblemTier problem={{ difficulty: name }} />
                  {name}
                </button>
              );
            })}
          </div>
          {!unrated && (
            <div className="catalog-tier-bounds">
              {(['min', 'max'] as const).map((bound) => {
                const label = bound === 'min' ? '최소 난이도' : '최대 난이도';
                return (
                  <div key={bound}>
                    <span>{label}</span>
                    <Select
                      aria-label={label}
                      value={draft[bound] ?? ''}
                      onChange={(e) => update(bound, e.currentTarget.value)}
                    >
                      <option value="">제한 없음</option>
                      {levels.map((level) => (
                        <option key={level} value={level}>
                          {grade(level)}
                        </option>
                      ))}
                    </Select>
                  </div>
                );
              })}
            </div>
          )}
          <p aria-live="polite">{rangeLabel(draft)}</p>
        </ModalDialog>
      )}
    </>
  );
}
