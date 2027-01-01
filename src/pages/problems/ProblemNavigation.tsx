import {
  createContext,
  useContext,
  useLayoutEffect,
  useState,
  type ReactNode,
} from 'react';
import {
  Link,
  useLocation,
  useNavigate,
  useNavigationType,
} from 'react-router-dom';
import { safeProblemsReturnPath } from '@/shared/lib/loginRedirect';
import InterfaceIcon from '@/components/common/InterfaceIcon';

type Origin = { path: string; steps: number };
const ReturnContext = createContext<Origin | null>(null);
const problem = /^\/problems\/\d+\/?$/;

// React Router gives each history entry its own key, even for identical searches.
function restorePosition(top: number) {
  const scroll = () => window.scrollTo({ top, behavior: 'instant' });
  scroll();
  if (!top || window.scrollY === top || !window.ResizeObserver) return;
  // The account settings and the list may arrive in different renders.
  const observer = new ResizeObserver(() => {
    scroll();
    if (Math.abs(window.scrollY - top) < 1) stop();
  });
  const events = ['pointerdown', 'keydown', 'wheel', 'touchstart'];
  const timeout = window.setTimeout(stop, 10000);
  function stop() {
    observer.disconnect();
    window.clearTimeout(timeout);
    for (const event of events) window.removeEventListener(event, stop);
  }
  for (const event of events)
    window.addEventListener(event, stop, { passive: true });
  observer.observe(document.body);
  return stop;
}

export function ProblemNavigation({ children }: { children: ReactNode }) {
  const { key, pathname, search, hash } = useLocation();
  const action = useNavigationType();
  const path = pathname + search + hash;
  const [entries] = useState(
    () => new Map<string, { top: number; origin: Origin | null }>(),
  );
  const [current, setCurrent] = useState({
    key,
    path,
    pathname,
    origin: null as Origin | null,
  });
  if (key !== current.key) {
    let origin = entries.get(key)?.origin ?? null;
    if (action !== 'POP' && problem.test(pathname)) {
      if (pathname === current.pathname) {
        if (current.origin)
          origin = {
            ...current.origin,
            steps: current.origin.steps + Number(action === 'PUSH'),
          };
      } else if (action === 'PUSH' && safeProblemsReturnPath(current.path)) {
        origin = { path: current.path, steps: 1 };
      }
    }
    setCurrent({ key, path, pathname, origin });
  }

  useLayoutEffect(() => {
    const previous = window.history.scrollRestoration;
    window.history.scrollRestoration = 'manual';
    return () => {
      window.history.scrollRestoration = previous;
    };
  }, []);

  useLayoutEffect(() => {
    const saved = entries.get(key);
    const cancel =
      saved && action === 'POP'
        ? restorePosition(saved.top)
        : current.origin?.steps === 1 &&
            problem.test(pathname) &&
            !search &&
            !hash
          ? restorePosition(0)
          : undefined;
    let top = window.scrollY;
    const remember = () => {
      // The browser can scroll-anchor the old list while the router is
      // already committing the next URL (notably when the mobile nav shrinks).
      if (
        window.location.pathname +
          window.location.search +
          window.location.hash ===
        path
      )
        top = window.scrollY;
    };
    window.addEventListener('scroll', remember, { passive: true });
    document.addEventListener('click', remember, true);
    return () => {
      cancel?.();
      window.removeEventListener('scroll', remember);
      document.removeEventListener('click', remember, true);
      entries.set(key, { top, origin: current.origin });
      if (entries.size > 100) entries.delete(entries.keys().next().value!);
    };
  }, [key, entries, action, current.origin, pathname, search, hash, path]);

  return (
    <ReturnContext.Provider value={current.origin}>
      {children}
    </ReturnContext.Provider>
  );
}

export function ProblemBackLink({ fallback }: { fallback: string }) {
  const origin = useContext(ReturnContext);
  const navigate = useNavigate();
  const path = origin?.path ?? fallback;
  return (
    <Link
      to={path}
      className="practice-button practice-detail-list-link"
      onClick={(event) => {
        if (
          !origin ||
          event.button !== 0 ||
          event.ctrlKey ||
          event.metaKey ||
          event.shiftKey ||
          event.altKey
        )
          return;
        event.preventDefault();
        navigate(-origin.steps);
      }}
    >
      <InterfaceIcon name="arrowLeft" size={16} />
      {/^\/problems(?:\/bookmarks|\/sources)?\/?(?:[?#]|$)/.test(path)
        ? '문제 목록'
        : '돌아가기'}
    </Link>
  );
}
