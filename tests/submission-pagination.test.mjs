import assert from 'node:assert/strict';
import test from 'node:test';
import { URLSearchParams } from 'node:url';
import {
  parseProblemsPage,
  problemsPageWindow,
  submissionPageFromSearch,
  submissionPageSearch,
} from '../src/domains/practice/submissionPagination.ts';

test('page URLs are one-based and malformed values safely use the first page', () => {
  for (const value of [null, '', '0', '-1', '1.5', 'NaN', '1000000', 'x2'])
    assert.equal(parseProblemsPage(value), 0);
  assert.equal(parseProblemsPage('1'), 0);
  assert.equal(parseProblemsPage('2'), 1);
  assert.equal(parseProblemsPage('999999'), 999998);
});

test('standalone paging preserves problem filters and removes only its page on reset', () => {
  const original = new URLSearchParams('problem_id=123&language=cpp17&page=2');
  const scope = { parameter: 'page', problemId: '123' };
  assert.equal(submissionPageFromSearch(original, scope), 1);
  const next = submissionPageSearch(original, 3, scope);
  assert.equal(next.get('page'), '4');
  assert.equal(next.get('problem_id'), '123');
  assert.equal(next.get('language'), 'cpp17');
  assert.equal(original.get('page'), '2');
  const first = submissionPageSearch(next, 0, scope);
  assert.equal(first.has('page'), false);
  assert.equal(first.get('problem_id'), '123');
});

test('embedded paging never changes another tab page or the selected problem view', () => {
  const original = new URLSearchParams('view=mine&page=7&sort=latest');
  const scope = { parameter: 'submission_page', problemId: '123' };
  const next = submissionPageSearch(original, 2, scope);
  assert.equal(next.get('submission_page'), '3');
  assert.equal(next.get('submission_problem'), '123');
  assert.equal(next.get('view'), 'mine');
  assert.equal(next.get('page'), '7');
  assert.equal(next.get('sort'), 'latest');
  assert.equal(submissionPageFromSearch(next, scope), 2);
  const first = submissionPageSearch(next, 0, scope);
  assert.equal(first.has('submission_page'), false);
  assert.equal(first.has('submission_problem'), false);
  assert.equal(first.get('page'), '7');
});

test('changing the embedded problem resets that problem filter to page one', () => {
  const search = new URLSearchParams(
    'view=mine&submission_page=4&submission_problem=123',
  );
  assert.equal(
    submissionPageFromSearch(search, {
      parameter: 'submission_page',
      problemId: '456',
    }),
    0,
  );
  assert.equal(
    submissionPageFromSearch(search, {
      parameter: 'submission_page',
      problemId: '123',
    }),
    3,
  );
  assert.equal(
    submissionPageFromSearch(new URLSearchParams('submission_page=3'), {
      parameter: 'submission_page',
      problemId: '123',
    }),
    0,
  );
});

test('single and short pagination windows include valid current pages only', () => {
  assert.deepEqual(problemsPageWindow(0, 1), [0]);
  assert.deepEqual(problemsPageWindow(0, 2), [0, 1]);
  assert.deepEqual(problemsPageWindow(1, 3), [0, 1, 2]);
  assert.deepEqual(problemsPageWindow(3, 4), [0, 'start-gap', 2, 3]);
});

test('long pagination windows stay bounded while providing first, adjacent, and last pages', () => {
  assert.deepEqual(problemsPageWindow(50, 100), [
    0,
    'start-gap',
    49,
    50,
    51,
    'end-gap',
    99,
  ]);
  assert.deepEqual(problemsPageWindow(0, 100), [0, 1, 'end-gap', 99]);
  assert.deepEqual(problemsPageWindow(99, 100), [0, 'start-gap', 98, 99]);
  assert.deepEqual(problemsPageWindow(3), [0, 'start-gap', 2, 3, 4]);
});
