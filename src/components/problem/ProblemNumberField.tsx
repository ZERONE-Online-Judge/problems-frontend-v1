import { useId, useState } from 'react';
import { Search } from 'lucide-react';
import {
  ProblemSearchDialog,
  problemSearchPageSize,
} from '@zoj/problem-search-ui';
import '@zoj/problem-search-ui/styles.css';
import { listProblems } from '@/domains/practice/api';
import './ProblemNumberField.css';

export default function ProblemNumberField({
  value,
  onChange,
  disabled,
  filter = false,
}: {
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  filter?: boolean;
}) {
  const id = useId();
  const [open, setOpen] = useState(false);
  return (
    <div
      className={
        filter ? 'problem-number-filter' : 'practice-field problem-number-post'
      }
    >
      <label htmlFor={id}>
        {!filter && <span className="sr-only">관련 </span>}문제 번호
      </label>
      <div className="problem-number-entry">
        <input
          id={id}
          name="problem_id"
          type="text"
          inputMode="numeric"
          autoComplete="off"
          pattern={filter ? undefined : '[1-9][0-9]{0,17}'}
          maxLength={filter ? 64 : 18}
          placeholder={filter ? '전체 문제' : '선택'}
          disabled={disabled}
          value={value}
          onChange={(event) => onChange(event.target.value)}
        />
        <button
          type="button"
          aria-label="문제 찾기"
          title="문제 찾기"
          aria-haspopup="dialog"
          disabled={disabled}
          onClick={() => setOpen(true)}
        >
          <Search size={18} aria-hidden="true" />
        </button>
      </div>
      {open && (
        <ProblemSearchDialog
          initial={value}
          selectedId={value}
          queryKey={['practice', 'problem-search']}
          search={(keyword, page, signal) =>
            listProblems(
              signal,
              page * problemSearchPageSize,
              problemSearchPageSize,
              keyword,
            )
          }
          onSelect={(problem) => onChange(problem.id)}
          onClose={() => setOpen(false)}
        />
      )}
    </div>
  );
}
