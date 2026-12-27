import { fileURLToPath, URL } from 'node:url';
import { defineConfig, loadEnv, type Plugin } from 'vite';
import { execFileSync } from 'node:child_process';
import { frontendVersionPlugin } from '@zoj/frontend-update-ui/vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// The updater tracks the main application. The frame is loaded independently
// by SSO and must never become the update manifest's application entry.
function appVersion(version: string, revision: string | null): Plugin {
  const plugin = frontendVersionPlugin(version, revision);
  return {
    ...plugin,
    generateBundle: {
      order: 'post',
      handler(options, bundle) {
        const application = Object.fromEntries(
          Object.entries(bundle).filter(
            ([, output]) =>
              output.type !== 'chunk' ||
              !output.isEntry ||
              output.name !== 'template',
          ),
        );
        plugin.generateBundle.handler.call(this, options, application);
      },
    },
  };
}

export default defineConfig(({ mode, command }) => {
  let revision: string | null =
    process.env.PROBLEMS_FRONTEND_REVISION?.trim() || null;
  if (command === 'build' && !revision) {
    try {
      revision = execFileSync('git', ['rev-parse', 'HEAD'], {
        cwd: fileURLToPath(new URL('.', import.meta.url)),
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'ignore'],
        timeout: 2_000,
      }).trim();
    } catch {
      /* Archive builds must supply ZOJ_FRONTEND_VERSION. */
    }
  }
  const env = { ...loadEnv(mode, process.cwd(), ''), ...process.env };
  const lspEnabled = env.VITE_LSP_ENABLED === 'true';
  const baseVersion =
    command === 'build'
      ? process.env.ZOJ_FRONTEND_VERSION?.trim() ||
        process.env.VITE_FRONTEND_VERSION?.trim() ||
        revision
      : '';
  const version =
    baseVersion && lspEnabled ? baseVersion + '-lsp' : baseVersion;
  if (
    command === 'build' &&
    (!version || !/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,127}$/.test(version))
  ) {
    throw new Error('Set ZOJ_FRONTEND_VERSION to a valid release identifier');
  }
  if (mode === 'production') {
    const sso = env.VITE_ZOJ_SSO_ORIGIN;
    let valid = false;
    try {
      const url = new URL(sso ?? '');
      valid = url.protocol === 'https:' && url.origin + '/' === url.href;
    } catch {
      /* Production must use the independent HTTPS identity service. */
    }
    if (!valid)
      throw new Error(
        'VITE_ZOJ_SSO_ORIGIN must be an HTTPS origin in production.',
      );
    if (env.VITE_PROBLEMS_API_BASE_URL !== '/problems-api') {
      throw new Error(
        'Production Problems API must use the same-origin /problems-api proxy.',
      );
    }
  }
  return {
    define: {
      'import.meta.env.VITE_FRONTEND_VERSION': JSON.stringify(version),
      'import.meta.env.VITE_LSP_ENABLED': JSON.stringify(
        lspEnabled ? 'true' : 'false',
      ),
    },
    build: {
      rolldownOptions: {
        input: { index: 'index.html', template: 'template-editor.html' },
      },
    },
    plugins: [react(), tailwindcss(), appVersion(version ?? '', revision)],
    resolve: {
      alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
    },
    server: {
      proxy: {
        ...(env.ZOJ_LSP_DEV_PROXY
          ? {
              '/lsp/ws': {
                target: env.ZOJ_LSP_DEV_PROXY,
                ws: true,
                changeOrigin: false,
              },
            }
          : {}),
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
        '^/api/auth/general/problems-(?:id|sso|logout|template-lsp)$':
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
