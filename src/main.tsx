import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ProblemsSessionProvider } from '@/auth/ProblemsSessionProvider';
import ProblemsPage from '@/pages/problems/ProblemsPage';
import './index.css';

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: 1, staleTime: 10_000 } },
});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <ProblemsSessionProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/problems/*" element={<ProblemsPage />} />
            <Route path="/" element={<Navigate replace to="/problems" />} />
            <Route path="*" element={<Navigate replace to="/problems" />} />
          </Routes>
        </BrowserRouter>
      </ProblemsSessionProvider>
    </QueryClientProvider>
  </StrictMode>,
);
