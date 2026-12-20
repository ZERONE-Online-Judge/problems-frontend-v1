import { useQueryClient } from '@tanstack/react-query';
import { tokenQueryIdentity } from '@/domains/identityAccess/queryIdentity';
import { listPracticeSubmissions } from '@/domains/practice/api';
import { CircleHelp, LockKeyhole, X } from 'lucide-react';
import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import Modal from '@/shared/ui/Modal';
import { ModalButton } from '@/shared/ui/ModalDialog';
import './WorkspaceViewGuide.css';

const seenKey = 'zoj.problems.workspaceViewGuide.v1';
let seenWithoutStorage = false;

function alreadySeen() {
  try {
    return seenWithoutStorage || window.localStorage.getItem(seenKey) === '1';
  } catch {
    return seenWithoutStorage;
  }
}

const modes = [
  ['전체', '지문을 보면서 코드를 작성해요.'],
  ['문제만', '지문을 넓게 펼쳐 읽어요.'],
  ['코드만', '코드 작성과 제출에 집중해요.'],
] as const;

export default function WorkspaceViewGuide({
  available,
  ...props
}: ViewGuideProps & { available: boolean }) {
  return available ? <Guide {...props} /> : <>{props.children}</>;
}

type ViewGuideProps = {
  children: ReactNode;
  guest: boolean;
  checkToken?: string;
};

function Guide({ children, guest, checkToken }: ViewGuideProps) {
  const [open, setOpen] = useState(false);
  const client = useQueryClient();
  const target = useRef<HTMLDivElement>(null);
  const ring = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLElement>(null);
  const title = useId();
  const description = useId();

  function dismiss() {
    setOpen(false);
  }

  useEffect(() => {
    if (!checkToken || alreadySeen()) return;
    let active = true;
    // A problem can be unsubmitted even when the account has solved others.
    // Query the account's full history with the smallest available page size.
    void client
      .fetchQuery({
        queryKey: [
          'practice',
          'workspace-first-visit',
          tokenQueryIdentity(checkToken),
        ],
        queryFn: async ({ signal }) => {
          const page = await listPracticeSubmissions(checkToken, signal, 0, 1);
          return page.total === 0 && page.items.length === 0;
        },
        staleTime: (query) => (query.state.data === false ? 5 * 60_000 : 0),
        retry: false,
      })
      .then(
        (firstVisit) => {
          if (
            active &&
            firstVisit &&
            !alreadySeen() &&
            !document.querySelector('dialog[open]') &&
            !document.activeElement?.matches(
              'textarea, input, [contenteditable="true"]',
            )
          )
            setOpen(true);
        },
        () => {
          /* If history is unavailable, keep the guide manual. */
        },
      );
    return () => {
      active = false;
    };
  }, [client, checkToken]);

  useEffect(() => {
    const controls = target.current;
    const focus = ring.current;
    const card = panel.current;
    if (!open || !controls || !focus || !card) return;

    try {
      window.localStorage.setItem(seenKey, '1');
    } catch {
      seenWithoutStorage = true;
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
      if (rect.top < 80 || rect.bottom > window.innerHeight - 8)
        controls.scrollIntoView({ block: 'end', behavior: 'instant' });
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
  }, [open]);

  return (
    <div className="practice-view-switch">
      <div ref={target} className="practice-view-target">
        {children}
      </div>
      <button
        type="button"
        className="practice-view-help"
        aria-haspopup="dialog"
        aria-label="풀이 화면 안내"
        title="풀이 화면 안내"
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
              <h2 id={title}>풀이 화면을 바꿔 보세요</h2>
              <button
                className="zoj-modal-close"
                type="button"
                aria-label="안내 닫기"
                onClick={dismiss}
              >
                <X size={19} aria-hidden="true" />
              </button>
            </header>
            <div id={description}>
              <dl>
                {modes.map(([label, text], index) => (
                  <div key={label}>
                    <dt>
                      <span
                        className="practice-view-diagram"
                        aria-hidden="true"
                      >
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
            </div>
            <ModalButton tone="primary" onClick={dismiss}>
              알겠어요
            </ModalButton>
          </section>
        </Modal>
      )}
    </div>
  );
}
