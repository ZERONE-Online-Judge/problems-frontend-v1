import { SampleRunButton, type SampleRunner } from '@zoj/problem-workspace-ui';
import {
  LanguageServiceSwitch,
  SubmissionTemplateControl,
  type LanguageServiceBinding,
  type SubmissionTemplateKind,
} from '@zoj/code-editor';
import {
  ACTIVE_LANGUAGES,
  languageProfile,
} from '../../shared/judgeCatalog.ts';
import type { PersonalEditor } from '@/domains/practice/accountProfile';
import Select from '@/shared/ui/Select';
import ModalDialog, { ModalButton } from '@/shared/ui/ModalDialog';
import {
  type ReactNode,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  checkSubmissionSource,
  readSubmissionFile,
} from '@/domains/practice/sourceLimits';
import CodeEditor from '@/shared/ui/CodeEditor';
import PageNotice from '@/shared/ui/PageNotice';
import type { JudgeLanguage } from '@/domains/submissionScoreboard/types';
import {
  ResizableEditor,
  SubmitPinSwitch,
  WorkspaceFontSizeControl,
} from '@zoj/problem-workspace-ui';
import '@zoj/problem-workspace-ui/styles.css';
import {
  inspectSubmissionEntryPoint,
  type SubmissionEntryPointCheck,
} from '@/domains/submissionScoreboard/submissionEntryPoint';
import SubmissionEntryPointDialog from '@/components/problem/SubmissionEntryPointDialog';
import SubmissionHeaderCaseDialog from '@/components/problem/SubmissionHeaderCaseDialog';
import {
  inspectStandardLibraryCase,
  type StandardLibraryCaseIssue,
} from '@/shared/lib/standardLibraryCase';

type SubmissionCheck =
  | {
      kind: 'entry-point';
      value: SubmissionEntryPointCheck;
      libraryIssues: StandardLibraryCaseIssue[];
    }
  | { kind: 'header-case'; issues: StandardLibraryCaseIssue[] };

type ProblemSubmitPanelProps = {
  allowedLanguages?: JudgeLanguage[];
  personalEditor?: PersonalEditor;
  templatePreference?: {
    kind: SubmissionTemplateKind;
    onChange: (kind: SubmissionTemplateKind) => void;
  };
  languageService?: LanguageServiceBinding;
  problemCode?: string;
  problemTitle?: string;
  submissionContextKey?: string;
  language: JudgeLanguage;
  sourceCode: string;
  isSubmitting: boolean;
  message: string;
  messageStatus: 'idle' | 'loading' | 'ready' | 'error';
  onLanguageChange: (language: JudgeLanguage) => void;
  onSourceCodeChange: (sourceCode: string) => void;
  sampleRunner?: SampleRunner;
  onSubmit: () => void;
  canSubmit?: boolean;
  editorHeight?: number | string;
  layout?: 'side' | 'standalone';
  title?: string;
  submitLabel?: string;
  submittingLabel?: string;
  footer?: ReactNode;
  beforeSubmit?: ReactNode;
};

const languageOptions = ACTIVE_LANGUAGES.map((profile) => ({
  label: profile.label,
  value: profile.id,
}));

export default function ProblemSubmitPanel({
  allowedLanguages,
  personalEditor,
  templatePreference,
  languageService,
  problemCode,
  problemTitle,
  submissionContextKey,
  language,
  sourceCode,
  isSubmitting,
  message,
  messageStatus,
  onLanguageChange,
  onSourceCodeChange,
  sampleRunner,
  onSubmit,
  canSubmit = true,
  editorHeight = 'clamp(280px, 52dvh, 560px)',
  layout = 'side',
  title = '코드 제출',
  submitLabel = '제출하기',
  submittingLabel = '제출 중',
  footer,
  beforeSubmit,
}: ProblemSubmitPanelProps) {
  const [confirmation, setConfirmation] = useState<{
    language: JudgeLanguage;
    sourceCode: string;
    context: string;
    allowed: string;
    check: SubmissionCheck;
  } | null>(null);
  const submitLock = useRef(false);
  const [fileError, setFileError] = useState('');
  const fileInput = useRef<HTMLInputElement>(null);
  const fileRequest = useRef(0);
  const sourceError = useMemo(
    () => checkSubmissionSource(sourceCode),
    [sourceCode],
  );
  const context = JSON.stringify([
    submissionContextKey ?? '',
    problemCode ?? '',
    problemTitle ?? '',
    title,
    submitLabel,
  ]);
  const currentInput = useRef({ sourceCode, context, isSubmitting });
  useLayoutEffect(() => {
    currentInput.current = { sourceCode, context, isSubmitting };
  }, [sourceCode, context, isSubmitting]);
  useEffect(
    () => () => {
      fileRequest.current += 1;
    },
    [],
  );
  const allowed = allowedLanguages
    ? [...new Set(allowedLanguages)].sort().join(',')
    : '*';
  const order = new Map(personalEditor?.order.map((id, index) => [id, index]));
  const starred = new Set(personalEditor?.favorites);
  const options = languageOptions
    .filter(
      ({ value }) => !allowedLanguages || allowedLanguages.includes(value),
    )
    .sort(
      (a, b) =>
        (order.get(a.value) ?? order.size) - (order.get(b.value) ?? order.size),
    );
  const favorites = options.filter(({ value }) => starred.has(value));
  const others = options.filter(({ value }) => !starred.has(value));
  const renderLanguage = ({ value, label }: (typeof options)[number]) => (
    <option key={value} value={value}>
      {label}
    </option>
  );
  const languageAllowed =
    !allowedLanguages || allowedLanguages.includes(language);
  const submitDisabled =
    isSubmitting ||
    !sourceCode.trim() ||
    !canSubmit ||
    !languageAllowed ||
    Boolean(sourceError);
  const confirmationCurrent = Boolean(
    confirmation &&
    confirmation.language === language &&
    confirmation.sourceCode === sourceCode &&
    confirmation.context === context &&
    confirmation.allowed === allowed &&
    !submitDisabled,
  );
  // Discard the exact snapshot as soon as any submission input changes. A
  // later edit back to the same text must not revive an earlier confirmation.
  if (confirmation && !confirmationCurrent) setConfirmation(null);
  function sendSubmission() {
    if (submitDisabled || submitLock.current) return;
    submitLock.current = true;
    // Guard duplicate clicks in the same event batch. Ongoing requests use
    // isSubmitting; a completed failure must allow an immediate explicit retry.
    queueMicrotask(() => {
      submitLock.current = false;
    });
    setConfirmation(null);
    onSubmit();
  }

  function requestSubmission() {
    if (submitDisabled || submitLock.current) return;
    const check = inspectSubmissionEntryPoint(language, sourceCode);
    const issues = inspectStandardLibraryCase(language, sourceCode);
    const snapshot = { language, sourceCode, context, allowed };
    if (check && check.issues.length > 0) {
      setConfirmation({
        ...snapshot,
        check: { kind: 'entry-point', value: check, libraryIssues: issues },
      });
    } else if (issues.length) {
      setConfirmation({ ...snapshot, check: { kind: 'header-case', issues } });
    } else {
      sendSubmission();
    }
  }

  function confirmEntryPoint() {
    if (
      !confirmationCurrent ||
      !confirmation ||
      confirmation.check.kind !== 'entry-point'
    )
      return;
    const issues = confirmation.check.libraryIssues;
    if (issues.length) {
      // Continue with the same exact source/language snapshot, never bypass
      // another finding or recompute against a later edited source.
      setConfirmation({
        ...confirmation,
        check: { kind: 'header-case', issues },
      });
    } else {
      sendSubmission();
    }
  }

  const panelClassName =
    layout === 'standalone'
      ? 'bg-slate-50 px-4 py-5 sm:px-7 sm:py-7'
      : 'border-t border-slate-200 bg-slate-50 px-4 py-5 sm:px-5 sm:py-7 xl:border-t-0 xl:border-l';
  const headingProblemLabel =
    problemCode || problemTitle
      ? ` - ${problemCode ? `${problemCode}. ` : ''}${problemTitle ?? ''}`
      : '';

  return (
    <aside className={`zoj-problem-submit min-w-0 ${panelClassName}`}>
      <div className="zoj-editor-heading">
        <h2 className="text-lg font-semibold tracking-tight break-words text-slate-900">
          {title}
          {headingProblemLabel}
        </h2>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          {layout === 'side' && (
            <SubmitPinSwitch storageKey="zoj.problems.pinSubmit.v1" />
          )}
          {languageService && <LanguageServiceSwitch />}
          <WorkspaceFontSizeControl target="editor" SelectComponent={Select} />
        </div>
      </div>

      <label className="mt-6 grid gap-2">
        <span className="text-xs font-medium text-slate-500">제출 언어</span>
        <span className="relative block">
          <Select
            aria-label="제출 언어"
            className="h-11 w-full min-w-0 appearance-none rounded-lg border border-slate-200 bg-white px-5 pr-11 text-sm font-bold text-slate-700 transition outline-none focus:border-[#6d5dfc] focus:ring-2 focus:ring-[#6d5dfc]/15 disabled:bg-slate-100"
            disabled={isSubmitting}
            onChange={(event) =>
              onLanguageChange(event.target.value as JudgeLanguage)
            }
            value={languageAllowed ? language : ''}
          >
            {!languageAllowed && (
              <option value="" disabled>
                허용된 제출 언어를 선택하세요
              </option>
            )}
            {favorites.length > 0 ? (
              <>
                <optgroup label="★ 즐겨찾기">
                  {favorites.map(renderLanguage)}
                </optgroup>
                {others.length > 0 && (
                  <optgroup label="다른 언어">
                    {others.map(renderLanguage)}
                  </optgroup>
                )}
              </>
            ) : (
              others.map(renderLanguage)
            )}
          </Select>
        </span>
      </label>

      {['java', 'kotlin'].includes(
        languageProfile(language)?.monacoLanguage ?? '',
      ) ? (
        <p className="mt-3 rounded-lg border border-indigo-100 bg-indigo-50 px-3 py-2 text-xs leading-5 text-indigo-900">
          {language === 'java25' ? (
            <>
              파일 이름은 <strong className="font-mono">Main.java</strong>
              입니다. class Main 또는 최상위 void main(...)을 사용할 수
              있습니다.
            </>
          ) : languageProfile(language)?.monacoLanguage === 'java' ? (
            <>
              클래스 이름은 <strong className="font-mono">Main</strong>, 메인
              메서드 이름은 <strong className="font-mono">main</strong>으로
              해주세요.
            </>
          ) : (
            <>
              메인 함수 이름은 <strong className="font-mono">main</strong>으로
              해주세요.
            </>
          )}
        </p>
      ) : null}

      <SubmissionTemplateControl
        templates={personalEditor?.templates[language]}
        preference={templatePreference}
        profileId={language}
        value={sourceCode}
        disabled={isSubmitting || !languageAllowed}
        contextKey={context}
        identityKey={languageService?.identity}
        SelectComponent={Select}
        ModalComponent={ModalDialog}
        ButtonComponent={ModalButton}
        onChange={(next) => {
          fileRequest.current += 1;
          setFileError('');
          onSourceCodeChange(next);
        }}
      />

      <ResizableEditor
        className="mt-3 min-w-0"
        initialHeight={editorHeight}
        disabled={isSubmitting}
      >
        {(height) => (
          <CodeEditor
            preference={personalEditor?.theme}
            scrollAtEdges
            languageService={languageService}
            disabled={isSubmitting}
            height={height}
            language={language}
            onChange={(value) => {
              fileRequest.current += 1;
              setFileError('');
              onSourceCodeChange(value);
            }}
            value={sourceCode}
          />
        )}
      </ResizableEditor>
      <div className="mt-3 flex items-center justify-between gap-3 text-xs text-slate-500">
        <button
          className="shrink-0 font-semibold text-indigo-600 hover:text-indigo-800 disabled:text-slate-400"
          disabled={isSubmitting}
          type="button"
          onClick={() => fileInput.current?.click()}
        >
          소스 파일 열기
        </button>
        <input
          ref={fileInput}
          className="hidden"
          type="file"
          accept=".cpp,.cc,.cxx,.c++,.c,.py,.java,.kt,.js,.ts,.cs,.go,.rs,.txt,text/plain"
          disabled={isSubmitting}
          onChange={async (event) => {
            const file = event.currentTarget.files?.[0];
            event.currentTarget.value = '';
            if (!file) return;
            const request = ++fileRequest.current;
            const originalSource = sourceCode;
            const originalContext = context;
            try {
              const value = await readSubmissionFile(file);
              if (
                request !== fileRequest.current ||
                currentInput.current.sourceCode !== originalSource ||
                currentInput.current.context !== originalContext ||
                currentInput.current.isSubmitting
              )
                return;
              // A file selection is an explicit replacement. Do not retain
              // failed reads, or allow older reads to overwrite newer files.
              setFileError('');
              onSourceCodeChange(value);
            } catch (error) {
              if (request !== fileRequest.current) return;
              setFileError(
                error instanceof Error
                  ? error.message
                  : '파일을 읽지 못했습니다.',
              );
            }
          }}
        />
      </div>
      {(sourceError || fileError) && (
        <p role="alert" className="mt-2 text-xs text-red-600">
          {sourceError || fileError}
        </p>
      )}

      {beforeSubmit}
      <button
        className="mt-4 flex h-11 w-full items-center justify-center rounded bg-[#6d5dfc] px-5 text-sm font-black text-white transition hover:bg-[#5b4be6] disabled:bg-slate-300"
        disabled={submitDisabled}
        onClick={requestSubmission}
        type="button"
      >
        {isSubmitting ? submittingLabel : submitLabel}
      </button>
      {sampleRunner && (
        <SampleRunButton
          key={submissionContextKey}
          runner={sampleRunner}
          onSubmit={requestSubmission}
          submitLabel={submitLabel}
          Dialog={ModalDialog}
          language={languageProfile(language)?.label ?? language}
          source={sourceCode}
          disabled={submitDisabled}
        />
      )}

      <div className="mt-4">
        <PageNotice message={message} status={messageStatus} />
      </div>
      {footer ? <div className="mt-4">{footer}</div> : null}
      {confirmation &&
      confirmationCurrent &&
      confirmation.check.kind === 'entry-point' ? (
        <SubmissionEntryPointDialog
          check={confirmation.check.value}
          onClose={() => setConfirmation(null)}
          onConfirm={confirmEntryPoint}
        />
      ) : null}
      {confirmation &&
      confirmationCurrent &&
      confirmation.check.kind === 'header-case' ? (
        <SubmissionHeaderCaseDialog
          language={
            ({ c: 'C', cpp: 'C++' } as Record<string, string>)[
              languageProfile(confirmation.language)?.monacoLanguage ?? ''
            ] ??
            languageProfile(confirmation.language)?.label ??
            confirmation.language
          }
          issues={confirmation.check.issues}
          onClose={() => setConfirmation(null)}
          onConfirm={() => {
            if (confirmationCurrent) sendSubmission();
          }}
        />
      ) : null}
    </aside>
  );
}
