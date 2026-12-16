import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  return {
    plugins: [react(), tailwindcss()],
    build: {
      rolldownOptions: {
        output: {
          // Libraries change less often than app code, so give them their own cacheable chunks.
          codeSplitting: {
            groups: [
              {
                name: 'react',
                test: /node_modules[\\/](react|react-dom|react-router|scheduler)[\\/]/,
              },
              { name: 'data', test: /node_modules[\\/](@tanstack|axios)[\\/]/ },
              { name: 'forms', test: /node_modules[\\/](zod|react-hook-form|@hookform)[\\/]/ },
            ],
          },
        },
      },
    },
    server: {
      port: 5173,
      // In dev the browser calls /api on the Vite origin and Vite forwards it to
      // the gateway, so no CORS is involved. In Docker, nginx does the same job.
      proxy: {
        '/api': { target: env.API_PROXY_TARGET ?? 'http://localhost:3000', changeOrigin: true },
      },
    },
  };
});
