import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import tsconfigPaths from 'vite-tsconfig-paths';

// Imported pages can contain HTML, which the editor shows as real elements. This keeps it from running scripts, opening
// frames or sending forms. Images may come from anywhere. The development server needs inline scripts, so it goes without.
const contentSecurityPolicy = [
  "default-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "font-src 'self' data:",
  'img-src * data: blob:',
  'media-src *',
  'connect-src *',
  "object-src 'none'",
  "frame-src 'none'",
  "form-action 'none'",
  "base-uri 'none'",
].join('; ');

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [
    react(),
    tsconfigPaths(),
    {
      name: 'content-security-policy',
      apply: 'build',
      transformIndexHtml: () => [
        {
          tag: 'meta',
          attrs: { 'http-equiv': 'Content-Security-Policy', content: contentSecurityPolicy },
          injectTo: 'head-prepend',
        },
      ],
    },
    VitePWA({
      // A new version waits until the user agrees to reload, so that it never interrupts writing.
      registerType: 'prompt',
      manifest: {
        name: 'Marky',
        short_name: 'Marky',
        description: 'A wiki that runs in your browser, also offline',
        display: 'standalone',
        theme_color: '#004d40',
        background_color: '#004d40',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
        // The editor is in the main bundle, which is close to the default limit of 2 MiB. Files over it are left out.
        maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
      },
    }),
  ],
  base: './',
  build: {
    rollupOptions: {
      output: {
        // About a hundred small files, one for each language in code blocks. The offline copy is downloaded file by
        // file, so one file makes that a lot faster.
        manualChunks: (id) => (id.includes('@codemirror/legacy-modes') ? 'code-languages' : undefined),
      },
    },
  },
  test: { environment: 'jsdom' },
});
