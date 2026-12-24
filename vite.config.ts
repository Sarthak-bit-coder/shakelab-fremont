import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'

/**
 * Tells the browser to run only this site's own code and to connect only to this site, so a bad package can't send
 * recordings anywhere. Only in the published build, because the dev server injects its own scripts.
 * KaTeX places its symbols with inline styles.
 */
const contentPolicy: Plugin = {
  name: 'content-policy',
  apply: 'build',
  transformIndexHtml: () => [
    {
      tag: 'meta',
      attrs: {
        'http-equiv': 'Content-Security-Policy',
        content: "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self' data:; object-src 'none'; base-uri 'none'; form-action 'none'",
      },
      injectTo: 'head-prepend',
    },
  ],
}

export default defineConfig({ plugins: [react(), contentPolicy], base: './' }) // relative links work at any address, including GitHub Pages
