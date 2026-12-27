import { type ReactNode, useEffect, useState } from 'react';

// Mount the workspace (including its first-visit tutorial) only after SSO
// finishes the account agreements and the separate Problems pledge.
export default function PracticeEntry({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(
    () => document.documentElement.dataset.zojPracticeReady === 'true',
  );
  const [delayed, setDelayed] = useState(false);
  useEffect(() => {
    if (ready) return;
    const allow = () => setReady(true);
    window.addEventListener('zoj:practice-ready', allow);
    if (document.documentElement.dataset.zojPracticeReady === 'true') allow();
    const timer = window.setTimeout(() => setDelayed(true), 10_000);
    return () => {
      window.removeEventListener('zoj:practice-ready', allow);
      window.clearTimeout(timer);
    };
  }, [ready]);
  if (!ready)
    return (
      <main className="practice-entry" role="status">
        {delayed ? (
          <>
            <p>문제집 이용 동의를 확인하고 있습니다.</p>
            <button type="button" onClick={() => window.location.reload()}>
              다시 시도
            </button>
          </>
        ) : (
          '문제집을 준비하고 있습니다.'
        )}
      </main>
    );
  return children;
}
