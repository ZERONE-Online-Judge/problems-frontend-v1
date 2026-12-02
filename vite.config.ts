import { fileURLToPath, URL } from 'node:url';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig(({ mode }) => {
  const env = { ...loadEnv(mode, process.cwd(), ''), ...process.env };
  if (mode === 'production') {
    const sso = env.VITE_ZOJ_SSO_ORIGIN;
    let valid = false;
    try {
      const url = new URL(sso ?? '');
      valid = url.protocol === 'https:' && url.origin + '/' === url.href;
    } catch { /* Production must use the independent HTTPS identity service. */ }
    if (!valid) throw new Error('VITE_ZOJ_SSO_ORIGIN must be an HTTPS origin in production.');
    if (env.VITE_PROBLEMS_API_BASE_URL !== '/problems-api') {
      throw new Error('Production Problems API must use the same-origin /problems-api proxy.');
    }
  }
  return {
    plugins: [react(), tailwindcss()],
    resolve: {
      alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
    },
    server: {
      proxy: {
        '^/api/public/service-notices(?:\\?.*)?$': {
          target: 'https://zoj.kr',
          changeOrigin: true,
          bypass: (request) => (request.method === 'GET' ? undefined : false),
          rewrite: () => '/api/public/service-notices',
          configure(proxy) {
            proxy.on('proxyReq', (request) => {
              request.removeHeader('Cookie');
              request.removeHeader('Authorization');
              request.removeHeader('Origin');
            });
          },
        },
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
