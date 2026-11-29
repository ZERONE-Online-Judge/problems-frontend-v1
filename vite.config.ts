import { fileURLToPath, URL } from 'node:url';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig(({ mode }) => {
  const env = { ...loadEnv(mode, process.cwd(), ''), ...process.env };
  return {
    plugins: [react(), tailwindcss()],
    resolve: {
      alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
    },
    server: {
      proxy: {
        '^/api/auth/general/problems-(?:id|sso|logout)$':
          env.VITE_ZOJ_SSO_ORIGIN
            ? env.ZOJ_PROBLEMS_DEV_PROXY || 'http://127.0.0.1:8073'
            : env.ZOJ_DEV_API_TARGET || 'http://127.0.0.1:8072',
        '/problems-api': {
          target: env.ZOJ_PROBLEMS_DEV_PROXY || 'http://127.0.0.1:8073',
          rewrite: (path) => path.replace(/^\/problems-api(?=\/|$)/, '/api'),
          configure(proxy) {
            proxy.on('proxyReq', (request) => request.removeHeader('Cookie'));
          },
        },
      },
    },
  };
});
