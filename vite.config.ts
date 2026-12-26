import { fileURLToPath, URL } from 'node:url';
import { defineConfig, loadEnv } from 'vite';
import vue from '@vitejs/plugin-vue';
import tailwindcss from '@tailwindcss/vite';
import Icons from 'unplugin-icons/vite';

export default defineConfig(({ command, mode }) => {
  const env = loadEnv(mode, process.cwd(), ['VITE_', 'VUE_APP_']);

  return {
    base: command === 'build' ? '/kc-web/' : '/',
    envPrefix: ['VITE_', 'VUE_APP_'],
    define: {
      'process.env.VUE_APP_SHORTENER_BASE_URL': JSON.stringify(env.VUE_APP_SHORTENER_BASE_URL ?? ''),
    },
    plugins: [
      vue(),
      tailwindcss(),
      Icons({
        compiler: 'vue3',
        autoInstall: false,
      }),
    ],
    resolve: {
      alias: {
        '@': fileURLToPath(new URL('./src', import.meta.url)),
      },
    },
    build: {
      sourcemap: true,
    },
    server: {
      port: 5173,
    },
  };
});
