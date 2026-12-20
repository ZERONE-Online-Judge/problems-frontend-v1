import { useState, type FormEvent } from 'react';
import InterfaceIcon from '@/components/common/InterfaceIcon';
import ProblemNumberField from './ProblemNumberField';
import Select from '@/shared/ui/Select';
import {
  publicSubmissionStatuses,
  submissionLanguageFamilies,
  type SubmissionFilters as FilterValues,
} from '@/domains/practice/submissionFilters';
import './SubmissionFilters.css';

type Props = {
  filters: FilterValues;
  onApply: (values: FilterValues) => void;
  onReset: () => void;
  label: string;
  showHandle?: boolean;
  acceptedOnly?: boolean;
  extraFields?: { submission_id?: string; problem_id?: string };
  onApplyExtra?: (
    values: FilterValues,
    extra: { submission_id: string; problem_id: string },
  ) => void;
};

export default function SubmissionFilters({
  filters,
  onApply,
  onReset,
  label,
  showHandle = true,
  acceptedOnly = false,
  extraFields,
  onApplyExtra,
}: Props) {
  const [problemId, setProblemId] = useState(extraFields?.problem_id ?? '');
  const count = Object.values({ ...filters, ...extraFields }).filter(
    Boolean,
  ).length;
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const values = {
      handle: String(form.get('handle') ?? '').trim(),
      language_family: String(form.get('language_family') ?? ''),
      status: String(form.get('status') ?? ''),
    };
    if (onApplyExtra)
      onApplyExtra(values, {
        submission_id: String(form.get('submission_id') ?? '').trim(),
        problem_id: String(form.get('problem_id') ?? '').trim(),
      });
    else onApply(values);
  }
  return (
    <details className="practice-submission-filters" open>
      <summary>
        <InterfaceIcon name="search" size={15} />
        <span>필터</span>
        {count > 0 && <span className="practice-filter-count">{count}</span>}
        <InterfaceIcon
          name="chevronDown"
          size={16}
          className="practice-filter-chevron"
        />
      </summary>
      <form role="search" aria-label={label} onSubmit={submit}>
        {showHandle && (
          <label>
            아이디
            <input
              name="handle"
              type="search"
              maxLength={16}
              defaultValue={filters.handle}
              placeholder="전체 아이디"
              autoCapitalize="none"
              spellCheck={false}
            />
          </label>
        )}
        <label>
          언어
          <Select name="language_family" defaultValue={filters.language_family}>
            <option value="">전체 언어</option>
            {submissionLanguageFamilies.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </Select>
        </label>
        <label>
          결과
          <Select
            name="status"
            disabled={acceptedOnly}
            defaultValue={filters.status}
          >
            <option value="">전체 결과</option>
            {publicSubmissionStatuses.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </Select>
        </label>
        {extraFields && (
          <>
            <label>
              제출 번호
              <input
                name="submission_id"
                type="search"
                maxLength={36}
                defaultValue={extraFields.submission_id}
                placeholder="전체 제출"
              />
            </label>
            <ProblemNumberField
              value={problemId}
              onChange={setProblemId}
              filter
            />
          </>
        )}
        <div className="practice-submission-filter-actions">
          <button
            className="practice-button practice-button--primary"
            type="submit"
          >
            <InterfaceIcon name="search" size={15} /> 검색
          </button>
          <button
            className="practice-button"
            type="button"
            onClick={(event) => {
              event.currentTarget.form?.reset();
              setProblemId('');
              onReset();
            }}
          >
            초기화
          </button>
        </div>
      </form>
    </details>
  );
}
