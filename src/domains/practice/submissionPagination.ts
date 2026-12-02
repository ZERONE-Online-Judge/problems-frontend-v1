export type SubmissionPaginationScope = {
  parameter: 'page' | 'submission_page';
  problemId?: string;
};

export function parseProblemsPage(value: string | null) {
  return value && /^\d{1,6}$/.test(value) ? Math.max(0, Number(value) - 1) : 0;
}

export function submissionPageFromSearch(
  search: URLSearchParams,
  scope: SubmissionPaginationScope,
) {
  if (
    scope.parameter === 'submission_page' &&
    search.get('submission_problem') !== scope.problemId
  )
    return 0;
  return parseProblemsPage(search.get(scope.parameter));
}

export function submissionPageSearch(
  search: URLSearchParams,
  page: number,
  scope: SubmissionPaginationScope,
) {
  const next = new URLSearchParams(search);
  if (page > 0) next.set(scope.parameter, String(page + 1));
  else next.delete(scope.parameter);
  if (scope.parameter === 'submission_page') {
    if (page > 0 && scope.problemId)
      next.set('submission_problem', scope.problemId);
    else next.delete('submission_problem');
  }
  return next;
}

export function problemsPageWindow(page: number, totalPages?: number) {
  const last =
    totalPages === undefined ? page + 1 : Math.max(0, totalPages - 1);
  const pages = [...new Set([0, page - 1, page, page + 1, last])]
    .filter((value) => value >= 0 && value <= last)
    .sort((a, b) => a - b);
  const result: (number | 'start-gap' | 'end-gap')[] = [];
  for (const value of pages) {
    const previous = result.at(-1);
    if (typeof previous === 'number' && value - previous > 1)
      result.push(value <= page ? 'start-gap' : 'end-gap');
    result.push(value);
  }
  return result;
}
