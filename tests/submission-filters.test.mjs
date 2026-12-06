import assert from 'node:assert/strict';
import test from 'node:test';
import { URLSearchParams } from 'node:url';
import {
  publicSubmissionStatuses,
  readSubmissionFilters,
  submissionFiltersSearch,
  submissionLanguageOptions,
} from '../src/domains/practice/submissionFilters.ts';
import {
  sourceLengthLabel,
  submissionStartEstimate,
} from '../src/domains/practice/submissionDisplay.ts';

test('language families include every supported version and legacy Python', () => {
  assert.deepEqual(
    submissionLanguageOptions
      .filter((item) => item.family === 'cpp')
      .map((item) => item.value),
    ['cpp14', 'cpp17', 'cpp20', 'cpp23'],
  );
  assert.deepEqual(
    submissionLanguageOptions
      .filter((item) => item.family === 'python')
      .map((item) => item.value),
    ['python311', 'python313', 'python314', 'pypy3', 'python3'],
  );
  assert.equal(submissionLanguageOptions.length, 23);
  assert.equal(publicSubmissionStatuses.length, 10);
  assert.equal(
    publicSubmissionStatuses.some((item) => item.value === 'system_error'),
    false,
  );
});

test('applying and resetting filters preserve the problem tab while returning to its first page', () => {
  const initial = new URLSearchParams(
    'view=status&submission_page=4&submission_problem=101&layout=full',
  );
  const filtered = submissionFiltersSearch(
    initial,
    {
      handle: 'reader',
      language_family: 'cpp',
      language: 'cpp23',
      status: 'runtime_error',
    },
    'submission_page',
  );
  assert.equal(filtered.get('view'), 'status');
  assert.equal(filtered.get('layout'), 'full');
  assert.equal(filtered.has('submission_page'), false);
  assert.equal(filtered.has('submission_problem'), false);
  assert.deepEqual(readSubmissionFilters(filtered), {
    handle: 'reader',
    language_family: 'cpp',
    language: 'cpp23',
    status: 'runtime_error',
  });
  const reset = submissionFiltersSearch(filtered, {}, 'submission_page');
  assert.equal(reset.toString(), 'view=status&layout=full');
  assert.equal(
    readSubmissionFilters(new URLSearchParams('status=system_error')).status,
    '',
  );
});

test('result metadata uses byte units and a start estimate only before judging begins', () => {
  assert.equal(sourceLengthLabel(1048576), '1,048,576 B');
  assert.equal(sourceLengthLabel(undefined), '—');
  assert.equal(
    submissionStartEstimate({ status: 'waiting', estimated_start_seconds: 72 }),
    '시작까지 약 1분 12초',
  );
  assert.equal(
    submissionStartEstimate({ status: 'waiting', estimated_start_seconds: 0 }),
    '곧 채점 시작',
  );
  assert.equal(
    submissionStartEstimate({
      status: 'waiting',
      estimated_start_seconds: null,
      estimate_reason: 'offline',
    }),
    '채점 서버 연결 대기',
  );
  assert.equal(
    submissionStartEstimate({
      status: 'waiting',
      estimate_reason: 'insufficient_data',
    }),
    '시작 시간 예측 중',
  );
  assert.equal(
    submissionStartEstimate({ status: 'judging', estimated_start_seconds: 72 }),
    null,
  );
  assert.equal(
    submissionStartEstimate({
      status: 'accepted',
      estimated_start_seconds: 72,
    }),
    null,
  );
});
