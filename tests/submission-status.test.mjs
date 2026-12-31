import assert from 'node:assert/strict';
import test from 'node:test';
import {
  isPracticeSubmissionPending,
  normalizePracticeSubmissionStatus,
  practiceSubmissionElapsedSeconds,
  practiceSubmissionPollInterval,
} from '../src/domains/practice/submissionStatus.ts';

test('active aliases keep polling with the same result labels', () => {
  for (const [input, normalized] of [
    ['queued', 'waiting'],
    ['running', 'judging'],
    ['waiting', 'waiting'],
    ['preparing', 'preparing'],
    ['judging', 'judging'],
  ]) {
    assert.equal(normalizePracticeSubmissionStatus(input), normalized);
    assert.equal(isPracticeSubmissionPending(input), true);
  }
  for (const status of [
    'accepted',
    'wrong_answer',
    'compile_error',
    'runtime_error',
    'time_limit_exceeded',
    'memory_limit_exceeded',
    'output_limit_exceeded',
    'system_error',
    'unknown',
    undefined,
    null,
  ]) {
    assert.equal(isPracticeSubmissionPending(status), false);
    assert.equal(normalizePracticeSubmissionStatus(status), status);
  }
});

test('only my pending submissions poll faster, with normal retries after an error', () => {
  for (const status of [
    'queued',
    'waiting',
    'preparing',
    'running',
    'judging',
  ]) {
    const items = [{ status: 'accepted' }, { status }];
    assert.equal(practiceSubmissionPollInterval('mine', items, false), 500);
    assert.equal(practiceSubmissionPollInterval('all', items, false), 2_000);
    assert.equal(practiceSubmissionPollInterval('mine', items, true), 2_000);
  }
});

test('polling stops when the current page has no pending submissions', () => {
  const results = [{ status: 'wrong_answer' }, { status: 'accepted' }];
  for (const items of [undefined, [], results]) {
    assert.equal(practiceSubmissionPollInterval('mine', items, false), false);
    assert.equal(practiceSubmissionPollInterval('all', items, false), false);
  }
});

test('elapsed time continues through queue and polling from submission time', () => {
  const submission = { created_at: '2026-12-03T01:02:03.250+09:00' };
  const initial = Date.parse(submission.created_at);
  assert.equal(practiceSubmissionElapsedSeconds(submission, initial), 0);
  assert.equal(practiceSubmissionElapsedSeconds(submission, initial + 999), 0);
  assert.equal(practiceSubmissionElapsedSeconds(submission, initial + 1000), 1);
  assert.equal(
    practiceSubmissionElapsedSeconds(submission, initial + 125999),
    125,
  );
  assert.equal(
    practiceSubmissionElapsedSeconds(submission, initial + 86401000),
    86401,
  );
});

test('rejudging uses this execution start instead of the older original submission', () => {
  const submission = {
    created_at: '2026-12-01T00:00:00Z',
    execution_started_at: '2026-12-03T00:00:00Z',
  };
  assert.equal(
    practiceSubmissionElapsedSeconds(
      submission,
      Date.parse('2026-12-03T00:00:07.999Z'),
    ),
    7,
  );
});

test('missing or malformed execution start safely falls back to submission time', () => {
  for (const execution_started_at of [undefined, null, '', 'not a timestamp']) {
    assert.equal(
      practiceSubmissionElapsedSeconds(
        { created_at: '2026-12-03T00:00:00Z', execution_started_at },
        Date.parse('2026-12-03T00:00:04Z'),
      ),
      4,
    );
  }
});

test('clock skew and malformed dates cannot display negative or NaN seconds', () => {
  assert.equal(
    practiceSubmissionElapsedSeconds({ created_at: 'bad date' }, Date.now()),
    0,
  );
  assert.equal(
    practiceSubmissionElapsedSeconds(
      { created_at: '2026-12-03T00:00:00Z' },
      Number.NaN,
    ),
    0,
  );
  assert.equal(
    practiceSubmissionElapsedSeconds(
      { created_at: '2026-12-03T00:00:00Z' },
      Date.parse('2026-12-02T23:59:59Z'),
    ),
    0,
  );
});

test('keep refreshing the previous verdict until the rejudge worker picks up the request', () => {
  const row = { status: 'accepted', rejudge: { pending: true } };
  assert.equal(practiceSubmissionPollInterval('all', [row], false), 2_000);
  row.rejudge.pending = false;
  assert.equal(practiceSubmissionPollInterval('all', [row], false), false);
});
