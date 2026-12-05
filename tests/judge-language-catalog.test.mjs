import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ACTIVE_LANGUAGES,
  inferSourceLanguage,
} from '../src/shared/judgeCatalog.ts';
import { editorLanguageForJudgeLanguage } from '../src/domains/problemManagement/document.ts';
import { inspectSubmissionEntryPoint } from '../src/domains/submissionScoreboard/submissionEntryPoint.ts';

test('all current submission languages have an editor mode and retain exact versions', () => {
  assert.equal(ACTIVE_LANGUAGES.length, 22);
  for (const profile of ACTIVE_LANGUAGES) {
    assert.equal(
      editorLanguageForJudgeLanguage(profile.id),
      profile.monacoLanguage,
    );
    assert.equal(
      inferSourceLanguage('Main' + profile.sourceExtension, profile.id),
      profile.id,
    );
  }
  assert.equal(editorLanguageForJudgeLanguage('unknown-runtime'), 'plaintext');
  assert.equal(inferSourceLanguage('main.cpp', 'cpp23'), 'cpp23');
  assert.equal(inferSourceLanguage('main.py', 'python313'), 'python313');
  assert.equal(inferSourceLanguage('main.py', 'python314'), 'python314');
});

test('all Java and Kotlin versions use the shared executable entrypoint contract', () => {
  let checked = 0;
  for (const profile of ACTIVE_LANGUAGES) {
    if (!['java', 'kotlin'].includes(profile.monacoLanguage)) continue;
    const java = profile.monacoLanguage === 'java';
    const source = java
      ? 'public class Main { public static void main(String[] args) {} }'
      : 'fun main() { println(1) }';
    const result = inspectSubmissionEntryPoint(profile.id, source);
    assert.equal(result.filename, java ? 'Main.java' : 'Main.kt');
    assert.deepEqual(result.issues, []);
    checked++;
  }
  assert.equal(checked, 6);
});
