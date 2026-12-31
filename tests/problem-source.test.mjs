import assert from 'node:assert/strict';
import test from 'node:test';
import { problemSourceParts } from '../src/domains/practice/problemSource.ts';

test('keep title and license links whole and preserve attribution order', () => {
  const title = '[Cup · A](https://example.org/problem_(1))';
  const details = 'Johan Sannemo · Principles of Algorithmic Problem Solving';
  const license =
    '[CC-BY-SA-3.0](https://creativecommons.org/licenses/by-sa/3.0/)';
  assert.deepEqual(problemSourceParts([title, details, license].join(' · ')), {
    title,
    details,
    license,
  });
  assert.equal(problemSourceParts(title + ' · ' + details).details, details);
  assert.equal(problemSourceParts(title + ' · ' + license).details, '');
  assert.equal(problemSourceParts(title), null);
  assert.equal(problemSourceParts(title + ' · author\nNotes'), null);
  assert.equal(problemSourceParts('Cup · <a href="/problem">Source</a>'), null);
});
