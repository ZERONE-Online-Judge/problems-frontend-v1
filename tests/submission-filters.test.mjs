import assert from 'node:assert/strict';
import test from 'node:test';
import { URLSearchParams } from 'node:url';
import { ACTIVE_LANGUAGES } from '../src/shared/judgeCatalog.ts';
import {
  publicSubmissionStatuses,
  readSubmissionFilters,
  submissionFiltersSearch,
  submissionLanguageFamilies,
} from '../src/domains/practice/submissionFilters.ts';
import {
  sourceLengthLabel,
  submissionStartEstimate,
} from '../src/domains/practice/submissionDisplay.ts';

test('one language filter covers all ten languages and old version links', () => {
  const families = submissionLanguageFamilies.map(({ value }) => value);
  assert.deepEqual(families, [
    'c',
    'cpp',
    'python',
    'java',
    'kotlin',
    'javascript',
    'typescript',
    'csharp',
    'go',
    'rust',
  ]);
  for (const { id, monacoLanguage } of [
    ...ACTIVE_LANGUAGES,
    { id: 'python3', monacoLanguage: 'python' },
  ]) {
    assert.ok(families.includes(monacoLanguage));
    const params = new URLSearchParams({ language: id });
    const filters = readSubmissionFilters(params);
    assert.equal(filters.language_family, monacoLanguage);
    assert.equal('language' in filters, false);
    assert.equal(
      submissionFiltersSearch(params, filters).toString(),
      'language_family=' + monacoLanguage,
    );
    assert.equal(submissionFiltersSearch(params, {}).toString(), '');
  }
  assert.equal(
    readSubmissionFilters(
      new URLSearchParams('language_family=java&language=cpp17'),
    ).language_family,
    'java',
  );
  assert.equal(
    readSubmissionFilters(new URLSearchParams('language=unknown'))
      .language_family,
    '',
  );
});

test('only public outcomes are filterable', () => {
  assert.equal(publicSubmissionStatuses.length, 10);
  assert.equal(
    publicSubmissionStatuses.some((item) => item.value === 'system_error'),
    false,
  );
});

test('applying and resetting filters preserve the problem tab while returning to its first page', () => {
  const initial = new URLSearchParams(
    'view=status&submission_page=4&submission_problem=101&layout=full&language=cpp23',
  );
  const filtered = submissionFiltersSearch(
    initial,
    {
      handle: 'reader',
      language_family: 'cpp',
      status: 'runtime_error',
    },
    'submission_page',
  );
  assert.equal(filtered.get('view'), 'status');
  assert.equal(filtered.get('layout'), 'full');
  assert.equal(filtered.has('language'), false);
  assert.equal(filtered.has('submission_page'), false);
  assert.equal(filtered.has('submission_problem'), false);
  assert.deepEqual(readSubmissionFilters(filtered), {
    handle: 'reader',
    language_family: 'cpp',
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

test('relative times use completed months in Korea including leap days', async () => {
  const {submissionAge}=await import('../src/domains/practice/submissionDisplay.ts');
  const start=Date.parse('2024-01-31T09:30:00+09:00');
  for (const [age,expected] of [[0,'방금 전'],[59,'59초 전'],[60,'1분 전'],[3600,'1시간 전'],[86400,'1일 전'],[29*86400-1,'28일 전'],[29*86400,'1달 전'],[366*86400,'1년 전']]){
    assert.equal(submissionAge(start,start+age*1000),expected);
  }
});

test('judge filters use the same verdicts as scored submissions', () => {
  assert.equal(
    publicSubmissionStatuses.find((s) => s.value === 'accepted').label,
    '정답',
  );
  assert.equal(
    publicSubmissionStatuses.find((s) => s.value === 'wrong_answer').label,
    '오답',
  );
});
