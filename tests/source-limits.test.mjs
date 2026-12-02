import assert from 'node:assert/strict';
import test from 'node:test';
import { File } from 'node:buffer';
import {
  SUBMISSION_SOURCE_LIMIT, checkSubmissionSource,
  readSubmissionFile, sourceBytes,
} from '../src/domains/practice/sourceLimits.ts';

test('submission sources use UTF-8 bytes at the exact 1 MiB boundary', () => {
  const ascii = 'a'.repeat(SUBMISSION_SOURCE_LIMIT);
  assert.equal(checkSubmissionSource(ascii), null);
  assert.match(checkSubmissionSource(ascii + 'a'), /1 MiB/);
  const korean = '가'.repeat(Math.floor(SUBMISSION_SOURCE_LIMIT / 3));
  assert.equal(sourceBytes(korean), 1048575);
  assert.equal(checkSubmissionSource(korean + 'a'), null);
  assert.match(checkSubmissionSource(korean + 'ab'), /1 MiB/);
  assert.equal(sourceBytes('😀'), 4);
});

test('file import allows the same limit, beyond old preview and local-run caps', async () => {
  const source = '//'.repeat(400000);
  assert.equal(await readSubmissionFile(new File([source], 'large.cpp')), source);
  const exact = 'x'.repeat(SUBMISSION_SOURCE_LIMIT);
  assert.equal(await readSubmissionFile(new File([exact], 'exact.cpp')), exact);
  await assert.rejects(readSubmissionFile(new File([exact + 'x'], 'oversized.cpp')), /1 MiB/);
});

test('file errors never silently replace invalid bytes or binary contents', async () => {
  await assert.rejects(readSubmissionFile(new File([new Uint8Array([0xc3, 0x28])], 'bad.cpp')), /UTF-8/);
  await assert.rejects(readSubmissionFile(new File(['a\0b'], 'binary.cpp')), /텍스트/);
});
