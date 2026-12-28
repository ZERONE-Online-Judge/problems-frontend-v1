import { translatePage } from './pageLocale';
import { installGuideTranslations } from './guideLocale';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter } from 'react-router-dom';
import { ProblemsSessionProvider } from '@/auth/ProblemsSessionProvider';
import PracticeEntry from '@/app/providers/PracticeEntry';
import FrontendUpdateNotice from '@/app/providers/FrontendUpdateNotice';
import ProblemsPage from '@/pages/problems/ProblemsPage';
import './index.css';

installGuideTranslations(translatePage);

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: 1, staleTime: 10_000 } },
});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <PracticeEntry>
        <ProblemsSessionProvider>
          <BrowserRouter>
            <FrontendUpdateNotice />
            <ProblemsPage />
          </BrowserRouter>
        </ProblemsSessionProvider>
      </PracticeEntry>
    </QueryClientProvider>
  </StrictMode>,
);
