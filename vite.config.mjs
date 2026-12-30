import { defineConfig, loadEnv, transformWithOxc } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const treatJsFilesAsJsx = () => ({
  name: 'treat-js-files-as-jsx',
  enforce: 'pre',
  async transform(code, id) {
    if (!id.replace(/\\/g, '/').includes('/src/') || !id.endsWith('.js')) {
      return null;
    }
    return transformWithOxc(code, id, {
      lang: 'jsx',
      jsx: { runtime: 'automatic' },
    });
  },
});

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, __dirname, '');

  return {
    plugins: [
      treatJsFilesAsJsx(),
      react({
        include: /\.[jt]sx?$/,
      }),
    ],
    resolve: {
      alias: {
        src: path.resolve(__dirname, 'src'),
      },
    },
    define: {
      'process.env.REACT_APP_API_BASE_URL': JSON.stringify(
        env.REACT_APP_API_BASE_URL || env.VITE_API_BASE_URL || '',
      ),
    },
    optimizeDeps: {
      rolldownOptions: {
        moduleTypes: {
          '.js': 'jsx',
        },
      },
    },
    server: {
      port: 3000,
    },
    build: {
      outDir: 'build',
      emptyOutDir: true,
      sourcemap: false,
      rolldownOptions: {
        moduleTypes: {
          '.js': 'jsx',
        },
      },
    },
  };
});
