import { useQueryClient } from '@tanstack/react-query';
import { tokenQueryIdentity } from '@/domains/identityAccess/queryIdentity';
import {
  listPracticeSubmissions,
  type PracticeSubmission,
} from '@/domains/practice/api';
import { submissionLanguageLabel } from '@/domains/submissionScoreboard/languageLabel';
import { CircleHelp, LockKeyhole, X, Send, FilePenLine } from 'lucide-react';
import {
  useEffect,
  useId,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from 'react';
import Modal from '@/shared/ui/Modal';
import { ModalButton } from '@/shared/ui/ModalDialog';
import './WorkspaceViewGuide.css';

const seenWithoutStorage = new Set<string>();

function alreadySeen(seenKey: string) {
  try {
    return (
      seenWithoutStorage.has(seenKey) ||
      window.localStorage.getItem(seenKey) === '1'
    );
  } catch {
    return seenWithoutStorage.has(seenKey);
  }
}

const modes = [
  ['전체', '지문을 보면서 코드를 작성해요.'],
  ['문제만', '지문을 넓게 펼쳐 읽어요.'],
  ['코드만', '코드 작성과 제출에 집중해요.'],
] as const;

export default function WorkspaceViewGuide({
  available,
  accountKey,
  children,
  guest,
  resumed,
  checkToken,
}: {
  available: boolean;
  accountKey: string;
  children: ReactNode;
  guest: boolean;
  resumed?: boolean;
  checkToken?: string;
}) {
  const target = useRef<HTMLDivElement>(null);
  if (!available) return <>{children}</>;
  return (
    <div className="practice-view-switch">
      <div ref={target} className="practice-view-target">
        {children}
      </div>
      <Guide
        accountKey={accountKey}
        target={target}
        checkToken={checkToken}
        resumed={resumed}
        seenKey={
          resumed
            ? 'zoj.problems.resumedViewGuide.v1'
            : 'zoj.problems.workspaceViewGuide.v1'
        }
        label="풀이 화면 안내"
        heading="풀이 화면을 바꿔 보세요"
      >
        <dl>
          {modes.map(([label, text], index) => (
            <div key={label}>
              <dt>
                <span className="practice-view-diagram" aria-hidden="true">
                  {index !== 2 && <span />}
                  {index !== 1 && (
                    <span className="practice-view-code">&lt;/&gt;</span>
                  )}
                </span>
                {label}
              </dt>
              <dd>{text}</dd>
            </div>
          ))}
        </dl>
        {guest && (
          <p>
            <LockKeyhole aria-hidden="true" size={14} />
            로그인하면 ‘전체’와 ‘코드만’도 쓸 수 있어요.
          </p>
        )}
      </Guide>
    </div>
  );
}

export function SubmissionGuide({
  accountKey,
  checkToken,
  first,
  target,
}: {
  checkToken?: string;
  accountKey: string;
  first?: PracticeSubmission;
  target: RefObject<HTMLElement | null>;
}) {
  const submit = (
    <div>
      <dt>
        <Send aria-hidden="true" size={16} />
        코드 제출하기
      </dt>
      <dd>
        <strong>문제</strong> 탭에서 <strong>전체</strong> 또는{' '}
        <strong>코드만</strong>을 선택해요. 언어를 고르고 코드를 작성한 뒤
        편집기 아래 <strong>제출하기</strong>를 눌러요.
      </dd>
    </div>
  );
  const resume = (
    <div>
      <dt>
        <FilePenLine aria-hidden="true" size={16} />
        이전 코드로 이어 쓰기
      </dt>
      <dd>
        <strong>내 제출</strong>에서{' '}
        {first ? (
          <>
            <strong>{submissionLanguageLabel(first)}</strong> 같은{' '}
          </>
        ) : null}
        언어 이름을 누르면 해당 코드가 편집기에 열려요. 수정 후 제출하면 새
        기록이 생겨요.
      </dd>
    </div>
  );
  return (
    <Guide
      accountKey={accountKey}
      key={first?.id ?? 'start'}
      target={target}
      checkToken={checkToken}
      firstId={first?.id}
      seenKey={
        first ? 'zoj.problems.resumeGuide.v1' : 'zoj.problems.submitGuide.v1'
      }
      label="코드 제출과 이어 쓰기 안내"
      heading={
        first ? '언어를 눌러 코드를 열어 보세요' : '코드를 제출해 보세요'
      }
    >
      <dl className="practice-submission-guide">
        {first ? resume : submit}
        {first ? submit : resume}
      </dl>
    </Guide>
  );
}

function Guide({
  children,
  checkToken,
  accountKey,
  seenKey: guide,
  label,
  heading,
  target,
  firstId,
  resumed,
}: {
  children: ReactNode;
  checkToken?: string;
  accountKey: string;
  seenKey: string;
  label: string;
  heading: string;
  target: RefObject<HTMLElement | null>;
  firstId?: string;
  resumed?: boolean;
}) {
  // Old unsuffixed flags might belong to a guest or another account.
  const seenKey = guide + ':' + accountKey;
  const [open, setOpen] = useState(false);
  const client = useQueryClient();
  const ring = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLElement>(null);
  const title = useId();
  const description = useId();

  function dismiss() {
    setOpen(false);
  }

  useEffect(() => {
    if ((!resumed && !checkToken) || alreadySeen(seenKey)) return;
    let active = true;
    let otherDialog: Element | null = null;
    function showWhenReady() {
      if (!active || alreadySeen(seenKey)) return;
      otherDialog = document.querySelector('dialog[open]');
      if (otherDialog) {
        otherDialog.addEventListener('close', showWhenReady, { once: true });
        return;
      }
      if (
        !document.activeElement?.matches(
          'textarea, input, [contenteditable="true"]',
        )
      )
        setOpen(true);
    }
    // A problem can be unsubmitted even when the account has solved others.
    // Query the account's full history with the smallest available page size.
    const eligible = checkToken
      ? client
          .fetchQuery({
            queryKey: [
              'practice',
              'workspace-first-visit',
              tokenQueryIdentity(checkToken),
            ],
            queryFn: async ({ signal }) => {
              const page = await listPracticeSubmissions(
                checkToken,
                signal,
                0,
                1,
              );
              return {
                total: page.total,
                count: page.items.length,
                id: page.items[0]?.id,
              };
            },
            staleTime: (query) =>
              (query.state.data?.total ?? 0) > 1 ? 5 * 60_000 : 0,
            retry: false,
          })
          .then((history) =>
            firstId
              ? history.total === 1 &&
                history.count === 1 &&
                history.id === firstId
              : history.total === 0 && history.count === 0,
          )
      : Promise.resolve(resumed);
    void eligible.then(
      (firstVisit) => {
        if (firstVisit) showWhenReady();
      },
      () => {
        /* If history is unavailable, keep the guide manual. */
      },
    );
    return () => {
      active = false;
      otherDialog?.removeEventListener('close', showWhenReady);
    };
  }, [client, checkToken, seenKey, firstId, resumed]);

  useEffect(() => {
    const controls = target.current;
    const focus = ring.current;
    const card = panel.current;
    if (!open || !controls || !focus || !card) return;

    try {
      window.localStorage.setItem(seenKey, '1');
    } catch {
      seenWithoutStorage.add(seenKey);
    }

    // Measure after the modal locks page scrolling. The toolbar wraps when
    // changing language, loading fonts or rotating a phone.
    const place = () => {
      const rect = controls.getBoundingClientRect();
      const width = document.documentElement.clientWidth;
      const height = window.innerHeight;
      const gap = 18;
      const center = rect.left + rect.width / 2;
      const left = Math.max(
        12,
        Math.min(center - card.offsetWidth / 2, width - card.offsetWidth - 12),
      );
      const below = height - rect.bottom - gap;
      const above = rect.top - gap;
      const flip = below < card.scrollHeight + 14 && above > below;
      Object.assign(focus.style, {
        top: rect.top + 'px',
        left: rect.left + 'px',
        width: rect.width + 'px',
        height: rect.height + 'px',
      });
      card.dataset.side = flip ? 'above' : 'below';
      Object.assign(card.style, {
        left: left + 'px',
        top: flip ? 'auto' : rect.bottom + gap + 'px',
        bottom: flip ? height - rect.top + gap + 'px' : 'auto',
        maxHeight: Math.max(0, (flip ? above : below) - 12) + 'px',
      });
      focus.dataset.side = card.dataset.side;
    };

    const reveal = () => {
      const rect = controls.getBoundingClientRect();
      const cramped =
        Math.max(rect.top, window.innerHeight - rect.bottom) <
        card.scrollHeight + 32;
      if (
        cramped ||
        rect.top < 80 ||
        rect.bottom > window.innerHeight - 8 ||
        rect.left < 8 ||
        rect.right > document.documentElement.clientWidth - 8 ||
        firstId
      )
        controls.scrollIntoView({
          block: cramped || window.innerHeight < 600 ? 'end' : 'center',
          inline: 'center',
          behavior: 'instant',
        });
      place();
    };
    reveal();
    const observer = window.ResizeObserver && new window.ResizeObserver(place);
    observer?.observe(controls);
    observer?.observe(document.body);
    window.addEventListener('resize', reveal);
    window.addEventListener('scroll', place, true);
    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', reveal);
      window.removeEventListener('scroll', place, true);
    };
  }, [open, seenKey, target, firstId]);

  return (
    <>
      <button
        type="button"
        className="practice-view-help"
        aria-haspopup="dialog"
        aria-label={label}
        title={label}
        onClick={() => setOpen(true)}
      >
        <CircleHelp size={17} aria-hidden="true" />
      </button>
      {open && (
        <Modal
          aria-labelledby={title}
          aria-describedby={description}
          onClose={dismiss}
        >
          <div ref={ring} className="practice-view-ring" aria-hidden="true" />
          <section ref={panel} className="practice-view-guide">
            <header>
              <h2 id={title}>{heading}</h2>
              <button
                className="zoj-modal-close"
                type="button"
                aria-label="안내 닫기"
                onClick={dismiss}
              >
                <X size={19} aria-hidden="true" />
              </button>
            </header>
            <div id={description}>{children}</div>
            <ModalButton tone="primary" onClick={dismiss}>
              알겠어요
            </ModalButton>
          </section>
        </Modal>
      )}
    </>
  );
}
