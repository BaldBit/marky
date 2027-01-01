import type { Connect } from 'vite';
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

/** Adds the slash that is missing, as GitHub Pages does. The app would open instead. */
const redirectToWelcome: Connect.NextHandleFunction = (request, response, next) => {
  if (!/^\/welcome(?:\?|$)/.test(request.url ?? '')) return next();
  response.writeHead(302, { Location: request.url!.replace('/welcome', '/welcome/') }).end();
};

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
    {
      name: 'redirect-to-welcome',
      configureServer: ({ middlewares }) => void middlewares.use(redirectToWelcome),
      configurePreviewServer: ({ middlewares }) => void middlewares.use(redirectToWelcome),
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
        // Puts the installed app in the share menu of Android. The offline worker answers this address, so what is
        // shared does not go to the server.
        share_target: {
          action: './',
          method: 'GET',
          params: { title: 'share-title', text: 'share-text', url: 'share-url' },
        },
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
        // The pages about the app are not part of it. Every other address opens the app.
        globIgnores: ['welcome/**', 'assets/welcome*', 'assets/policy*'],
        navigateFallbackDenylist: [/\/welcome(?:[/?]|$)/],
        // The editor is in the main bundle, which is close to the default limit of 2 MiB. Files over it are left out.
        maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
      },
    }),
    {
      // The plugin above adds the manifest to every page as if they were all in the main folder.
      name: 'manifest-of-welcome-page',
      apply: 'build',
      enforce: 'post',
      transformIndexHtml: {
        order: 'post',
        handler: (html, { path }) =>
          path.includes('welcome') ? html.replace('"./manifest.webmanifest"', '"../manifest.webmanifest"') : html,
      },
    },
  ],
  worker: { plugins: () => [tsconfigPaths()] },
  base: './',
  build: {
    rollupOptions: {
      input: {
        index: 'index.html',
        welcome: 'welcome/index.html',
        'welcome-privacy': 'welcome/privacy.html',
        'welcome-terms': 'welcome/terms.html',
      },
      output: {
        // About a hundred small files, one for each language in code blocks. The offline copy is downloaded file by
        // file, so one file makes that a lot faster.
        manualChunks: (id) => (id.includes('@codemirror/legacy-modes') ? 'code-languages' : undefined),
      },
    },
  },
  test: { environment: 'jsdom' },
});
