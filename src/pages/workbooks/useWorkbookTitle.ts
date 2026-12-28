import { useSyncExternalStore } from 'react';
import type { Workbook } from '@/domains/practice/workbooks';
import { translatePage } from '@/pageLocale';

function subscribe(refresh: () => void) {
  window.addEventListener('zoj:languagechange', refresh);
  return () => window.removeEventListener('zoj:languagechange', refresh);
}

// The list API doesn't include the step number. Only use exact catalog
// matches for staff-published stages. Personal collection names stay intact.
export function useWorkbookTitle() {
  const language = useSyncExternalStore(
    subscribe,
    () => document.documentElement.lang,
    () => 'ko',
  );
  return ({ title, service_admin }: Workbook) =>
    service_admin && /^\d+단계 · /.test(title)
      ? (translatePage(title, language) ?? title)
      : title;
}
