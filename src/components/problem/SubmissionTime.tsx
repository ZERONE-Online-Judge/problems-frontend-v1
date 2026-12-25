import { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { submissionAge } from '@/domains/practice/submissionDisplay';
import './SubmissionTime.css';

const format = new Intl.DateTimeFormat('ko-KR', {
  dateStyle: 'medium',
  timeStyle: 'medium',
  timeZone: 'Asia/Seoul',
});

export default function SubmissionTime({
  value,
  label = '제출 시간',
}: {
  value: string;
  label?: string;
}) {
  const timestamp = Date.parse(value);
  const anchor = useRef<HTMLButtonElement>(null);
  const id = useId();
  const [age, setAge] = useState(() => submissionAge(timestamp, Date.now()));
  const [position, setPosition] = useState<{
    left: number;
    top: number;
  } | null>(null);
  const pinned = useRef(false);

  useEffect(() => {
    if (!Number.isFinite(timestamp)) return;
    let timer: number;
    function update() {
      window.clearTimeout(timer);
      const now = Date.now();
      setAge(submissionAge(timestamp, now));
      const elapsed = Math.max(0, now - timestamp);
      const interval = elapsed < 60000 ? 1000 : 60000;
      if (!document.hidden)
        timer = window.setTimeout(update, interval - (elapsed % interval));
    }
    update();
    document.addEventListener('visibilitychange', update);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', update);
    };
  }, [timestamp]);

  function show() {
    const rect = anchor.current?.getBoundingClientRect();
    if (!rect) return;
    setPosition({
      left: Math.max(
        8,
        Math.min(window.innerWidth - 232, rect.left + rect.width / 2 - 112),
      ),
      top: rect.top > 50 ? rect.top - 43 : rect.bottom + 6,
    });
  }
  function hide() {
    pinned.current = false;
    setPosition(null);
  }
  useEffect(() => {
    if (!position) return;
    function outside(event: PointerEvent) {
      if (!anchor.current?.contains(event.target as Node)) hide();
    }
    function escape(event: KeyboardEvent) {
      if (event.key === 'Escape') hide();
    }
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', escape);
    window.addEventListener('scroll', hide, true);
    window.addEventListener('resize', hide);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('keydown', escape);
      window.removeEventListener('scroll', hide, true);
      window.removeEventListener('resize', hide);
    };
  }, [position]);
  if (!Number.isFinite(timestamp)) return null;
  const exact = format.format(timestamp) + ' KST';
  return (
    <>
      <button
        className="practice-submitted-at"
        ref={anchor}
        type="button"
        aria-label={label + ' ' + age + ', ' + exact}
        aria-describedby={position ? id : undefined}
        onPointerEnter={(e) => {
          if (e.pointerType === 'mouse') show();
        }}
        onPointerLeave={(e) => {
          if (e.pointerType === 'mouse') hide();
        }}
        onFocus={(e) => {
          if (e.currentTarget.matches(':focus-visible')) show();
        }}
        onBlur={hide}
        onClick={() => {
          if (pinned.current) hide();
          else {
            pinned.current = true;
            show();
          }
        }}
      >
        <time dateTime={new Date(timestamp).toISOString()}>{age}</time>
      </button>
      {position &&
        createPortal(
          <span
            id={id}
            role="tooltip"
            className="practice-submitted-exact"
            style={position}
          >
            {exact}
          </span>,
          document.body,
        )}
    </>
  );
}
