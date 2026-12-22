import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useId, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import InterfaceIcon from '@/components/common/InterfaceIcon';
import ProblemPreview from './ProblemPreview';
import { ProblemTier } from '@/components/problem/ProblemTier';
import { formatProblemNumber } from '@/domains/practice/problemNumber';
import { listProblems, type ProblemSummary } from '@/domains/practice/api';
import { groupPath, type GroupSummary } from '@/domains/practice/groups';
import {
  saveWorkbook,
  workbookLimits,
  workbookPath,
  workbooksPath,
  type WorkbookDetail,
  type WorkbookVisibility,
} from '@/domains/practice/workbooks';
import {
  ProblemsError,
  ProblemsLoading,
  ProblemsPager,
} from '@/pages/problems/parts';
import { tokenQueryIdentity } from '@/domains/identityAccess/queryIdentity';
import { catalogFilters } from '@/domains/practice/catalogFilters';
import { Controls } from '@/pages/problems/CatalogViews';
import { isApiClientError } from '@/shared/api/errors';
import PageNotice from '@/shared/ui/PageNotice';

const pickerPageSize = 12;

export default function WorkbookForm({
  token,
  workbook,
  initialProblem,
  group,
}: {
  token: string;
  workbook?: WorkbookDetail;
  initialProblem?: ProblemSummary;
  group?: GroupSummary;
}) {
  const formId = useId();
  const [preview, setPreview] = useState<ProblemSummary>();
  const [title, setTitle] = useState(workbook?.title ?? '');
  const [description, setDescription] = useState(workbook?.description ?? '');
  const [visibility, setVisibility] = useState<WorkbookVisibility>(
    workbook?.visibility ?? 'private',
  );
  const privateGroup = group?.visibility === 'private';
  const [selected, setSelected] = useState(
    workbook?.problems ?? (initialProblem ? [initialProblem] : []),
  );
  const [sortMessage, setSortMessage] = useState('');
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const selectedIds = new Set(selected.map((problem) => problem.id));
  const save = useMutation({
    mutationFn: () =>
      saveWorkbook(
        token,
        {
          title: title.trim(),
          description: description.trim(),
          visibility: privateGroup ? 'private' : visibility,
          problem_ids: selected.map((problem) => problem.id),
          ...(group && !workbook ? { group_id: group.id } : {}),
        },
        workbook?.id,
      ),
    onSuccess: (result) => {
      void queryClient.invalidateQueries({
        queryKey: ['practice', 'workbooks'],
      });
      void queryClient.invalidateQueries({
        queryKey: ['practice', 'overview'],
      });
      if (group) {
        void queryClient.invalidateQueries({
          queryKey: ['practice', 'groups'],
        });
      }
      navigate(workbookPath(result.id), { replace: true });
    },
  });
  const ready = Boolean(title.trim() && selected.length && !save.isPending);

  function selectProblem(problem: ProblemSummary) {
    setSelected((current) => {
      if (
        current.length >= workbookLimits.problems ||
        current.some(({ id }) => id === problem.id)
      )
        return current;
      return [...current, problem];
    });
    setSortMessage(`${problem.title} 문제를 추가했습니다.`);
  }

  function moveProblem(from: number, to: number) {
    if (to < 0 || to >= selected.length) return;
    const next = [...selected];
    [next[from], next[to]] = [next[to], next[from]];
    setSelected(next);
    setSortMessage(`${next[to].title} 문제를 ${to + 1}번째로 옮겼습니다.`);
  }

  function removeProblem(problem: ProblemSummary) {
    setSelected((current) => current.filter(({ id }) => id !== problem.id));
    setSortMessage(`${problem.title} 문제를 제거했습니다.`);
  }

  return (
    <div className="workbook-editor">
      <section className="practice-card">
        <header className="practice-section-heading">
          <h2>문제셋 정보</h2>
        </header>
        <form
          id={formId}
          className="practice-form"
          onSubmit={(event) => {
            event.preventDefault();
            if (ready) save.mutate();
          }}
        >
          <div className="workbook-form-row">
            <label className="practice-field">
              제목
              <input
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                placeholder="예: 그래프 탐색 입문"
                required
                maxLength={workbookLimits.title}
                disabled={save.isPending}
              />
            </label>
            <label className="practice-field">
              공개 범위
              <select
                value={privateGroup ? 'private' : visibility}
                onChange={(event) =>
                  setVisibility(
                    event.target.value === 'public' ? 'public' : 'private',
                  )
                }
                disabled={save.isPending || privateGroup}
              >
                <option value="private">
                  {group ? '그룹 멤버만' : '나만 보기'}
                </option>
                {!privateGroup && <option value="public">전체 공개</option>}
              </select>
            </label>
          </div>
          <label className="practice-field">
            <span>
              소개 <span className="practice-muted">(선택)</span>
            </span>
            <textarea
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              rows={3}
              maxLength={workbookLimits.description}
              disabled={save.isPending}
            />
          </label>
        </form>
      </section>
      {preview && (
        <ProblemPreview
          problem={preview}
          token={token}
          onClose={() => setPreview(undefined)}
        />
      )}
      <div className="workbook-picker-grid">
        <section className="practice-card workbook-picker">
          <header className="practice-section-heading">
            <h2>문제 추가</h2>
          </header>
          <ProblemPicker
            token={token}
            selectedIds={selectedIds}
            canAdd={
              selected.length < workbookLimits.problems && !save.isPending
            }
            onPreview={setPreview}
            onChoose={selectProblem}
          />
        </section>
        <section className="practice-card workbook-picker">
          <header className="practice-section-heading">
            <div className="practice-heading-group">
              <h2>선택한 문제</h2>
              <span className="practice-count">{selected.length}개</span>
            </div>
          </header>
          <div className="sr-only" role="status">
            {sortMessage}
          </div>
          {selected.length ? (
            <ol className="workbook-picker-list">
              {selected.map((problem, index) => (
                <li key={problem.id} className="workbook-picker-row">
                  <span className="workbook-picker-position">{index + 1}</span>
                  <div className="workbook-picker-problem">
                    <span className="practice-problem-number">
                      {formatProblemNumber(problem.id)}
                    </span>
                    <button
                      className="workbook-problem-link"
                      type="button"
                      aria-haspopup="dialog"
                      onClick={() => setPreview(problem)}
                    >
                      <ProblemTier problem={problem} />
                      <span>{problem.title}</span>
                    </button>
                  </div>
                  <div className="workbook-picker-controls">
                    <button
                      className="practice-button"
                      type="button"
                      aria-label={`문제 #${formatProblemNumber(problem.id)} 위로 이동`}
                      disabled={index === 0 || save.isPending}
                      onClick={() => moveProblem(index, index - 1)}
                    >
                      <InterfaceIcon name="arrowUp" size={15} />
                    </button>
                    <button
                      className="practice-button"
                      type="button"
                      aria-label={`문제 #${formatProblemNumber(problem.id)} 아래로 이동`}
                      disabled={index === selected.length - 1 || save.isPending}
                      onClick={() => moveProblem(index, index + 1)}
                    >
                      <InterfaceIcon name="arrowDown" size={15} />
                    </button>
                    <button
                      className="practice-button practice-button--danger"
                      type="button"
                      aria-label={`문제 #${formatProblemNumber(problem.id)} 제거`}
                      disabled={save.isPending}
                      onClick={() => removeProblem(problem)}
                    >
                      <InterfaceIcon name="close" size={15} />
                    </button>
                  </div>
                </li>
              ))}
            </ol>
          ) : (
            <p className="practice-state">공개 문제를 1개 이상 추가하세요.</p>
          )}
          {selected.length >= workbookLimits.problems && (
            <p className="workbook-limit practice-muted">
              문제셋에 최대 {workbookLimits.problems}개까지 담을 수 있습니다.
            </p>
          )}
        </section>
      </div>
      {save.isError &&
        (isApiClientError(save.error) &&
        save.error.code === 'workbook_problem_unavailable' ? (
          <PageNotice status="error" message={save.error.message} />
        ) : (
          <ProblemsError
            error={save.error}
            message="문제셋을 저장하지 못했습니다"
          />
        ))}
      <div className="practice-toolbar">
        <Link
          className="practice-button"
          to={
            workbook
              ? workbookPath(workbook.id)
              : group
                ? groupPath(group.id)
                : workbooksPath
          }
        >
          취소
        </Link>
        <button
          className="practice-button practice-button--primary"
          type="submit"
          form={formId}
          disabled={!ready}
        >
          {save.isPending ? '저장 중' : '저장'}
        </button>
      </div>
    </div>
  );
}

function ProblemPicker({
  token,
  selectedIds,
  canAdd,
  onPreview,
  onChoose,
}: {
  token: string;
  selectedIds: Set<string>;
  canAdd: boolean;
  onPreview: (problem: ProblemSummary) => void;
  onChoose: (problem: ProblemSummary) => void;
}) {
  const [page, setPage] = useState(0);
  const [search, setSearch] = useState(() => new URLSearchParams());
  const { keyword, sort, algorithms, anyAlgorithm, range } =
    catalogFilters(search);
  const state = search.get('state') || '';
  const query = useQuery({
    queryKey: [
      'practice',
      'catalog',
      tokenQueryIdentity(token),
      state,
      keyword,
      algorithms,
      anyAlgorithm,
      range,
      page,
      pickerPageSize,
      sort,
    ],
    staleTime: state === 'marked' ? 0 : undefined,
    queryFn: ({ signal }) =>
      listProblems(
        signal,
        page * pickerPageSize,
        pickerPageSize,
        keyword,
        sort,
        token,
        state,
        algorithms,
        anyAlgorithm,
        range,
      ),
  });
  return (
    <>
      <div className="workbook-picker-search">
        <Controls
          picker
          signedIn
          search={search}
          setSearch={(next) => {
            setSearch(next);
            setPage(0);
          }}
        />
      </div>
      {query.isPending ? (
        <ProblemsLoading>공개 문제를 불러오고 있습니다.</ProblemsLoading>
      ) : query.isError ? (
        <ProblemsError
          error={query.error}
          message="공개 문제를 불러오지 못했습니다"
          onRetry={() => void query.refetch()}
        />
      ) : (
        <>
          {query.data.items.length ? (
            <ul className="workbook-picker-list">
              {query.data.items.map((problem) => {
                const chosen = selectedIds.has(problem.id);
                return (
                  <li key={problem.id} className="workbook-picker-row">
                    <div className="workbook-picker-problem">
                      <span className="practice-problem-number">
                        {formatProblemNumber(problem.id)}
                      </span>
                      <button
                        className="workbook-problem-link"
                        type="button"
                        aria-haspopup="dialog"
                        onClick={() => onPreview(problem)}
                      >
                        <ProblemTier problem={problem} />
                        <span>{problem.title}</span>
                      </button>
                    </div>
                    <button
                      className="practice-button"
                      type="button"
                      onClick={() => onChoose(problem)}
                      disabled={chosen || !canAdd}
                      aria-label={
                        chosen
                          ? `문제 #${formatProblemNumber(problem.id)} 추가됨`
                          : `문제 #${formatProblemNumber(problem.id)} 추가`
                      }
                    >
                      {chosen ? '추가됨' : '추가'}
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="practice-state">
              {keyword || state || algorithms.length
                ? '조건에 맞는 문제가 없습니다.'
                : '아직 공개된 문제가 없습니다.'}
            </p>
          )}
          <ProblemsPager
            page={page}
            pageSize={pickerPageSize}
            count={query.data.items.length}
            total={query.data.total}
            onPageChange={setPage}
          />
        </>
      )}
    </>
  );
}
