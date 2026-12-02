import process from 'node:process'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'
import tailwindcss from '@tailwindcss/vite'

// Content-Security-Policy for the PRODUCTION build.
// It tells the browser where this app may load scripts, styles, images and data from,
// which blocks most cross-site scripting (XSS) attacks.
// - Scripts: only our own files (no inline scripts; see public/theme-init.js).
// - Styles: our files, Google Fonts' stylesheet, and inline style attributes (React uses them
//   for things like progress-bar widths).
// - Images and API calls: our own site plus the backend from VITE_API_URL.
// It is added only to `npm run build` output, because the dev server needs inline scripts.
// (frame-ancestors cannot be set in a <meta> tag; set it as a header on the web host, see the docs.)
function contentSecurityPolicy(apiUrl) {
  let apiOrigin = ''
  try {
    if (/^https?:\/\//i.test(apiUrl || '')) apiOrigin = new URL(apiUrl).origin
  } catch {
    apiOrigin = ''
  }
  const withApi = (...sources) => [...sources, apiOrigin].filter(Boolean).join(' ')

  return [
    "default-src 'self'",
    "script-src 'self'",
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' https://fonts.gstatic.com data:",
    `img-src ${withApi("'self'", 'data:', 'blob:')}`,
    `connect-src ${withApi("'self'")}`,
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
  ].join('; ')
}

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_')
  return {
    // Automated tests (npm test): a simulated browser (jsdom), never the real backend.
    test: {
      environment: 'jsdom',
      setupFiles: ['./src/test/setup.js'],
      include: ['src/**/*.test.{js,jsx}'],
      // The API address the code sees during tests (requests are always faked, never sent).
      env: { VITE_API_URL: 'http://api.test/api' },
      restoreMocks: true,
    },
    plugins: [
      react(),
      tailwindcss(),
      {
        name: 'globentra-csp',
        apply: 'build',
        transformIndexHtml(html) {
          const policy = contentSecurityPolicy(env.VITE_API_URL)
          return html.replace(
            '<meta charset="UTF-8" />',
            `<meta charset="UTF-8" />\n    <meta http-equiv="Content-Security-Policy" content="${policy}" />`
          )
        },
      },
    ],
  }
})
