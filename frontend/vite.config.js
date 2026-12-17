import process from 'node:process'
import fs from 'node:fs'
import path from 'node:path'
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

  // "Sign in with Google" (components/GoogleSignInButton.jsx): Google's script, its button (drawn
  // in a frame), its stylesheet and its calls. Only these exact Google addresses are allowed,
  // as Google's documentation lists them; everything else stays limited to our own site.
  const GOOGLE_SIGN_IN = 'https://accounts.google.com/gsi/'
  return [
    "default-src 'self'",
    `script-src 'self' ${GOOGLE_SIGN_IN}client`,
    `style-src 'self' 'unsafe-inline' https://fonts.googleapis.com ${GOOGLE_SIGN_IN}style`,
    "font-src 'self' https://fonts.gstatic.com data:",
    `img-src ${withApi("'self'", 'data:', 'blob:')}`,
    `connect-src ${withApi("'self'", GOOGLE_SIGN_IN)}`,
    // Viewing a private PDF on screen: the file is fetched with the login token and shown from a
    // blob: address in a frame (components/FileViewer.jsx). The only other frame allowed is
    // Google's sign-in button.
    `frame-src blob: ${GOOGLE_SIGN_IN}`,
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
  ].join('; ')
}

// Search engines and link previews (Module 27). When the website's public address is known
// (VITE_SITE_URL, e.g. https://globentra.vercel.app, set on the web host), the build adds:
// - the full address of the preview picture and page (WhatsApp, Facebook and LinkedIn need
//   complete addresses; they do not run the site's JavaScript),
// - a "Sitemap:" line in robots.txt pointing at the backend's /api/sitemap.xml (search engines
//   accept a sitemap on another server when robots.txt names it), so they find every public page.
// Without VITE_SITE_URL nothing changes.
function siteAddress(siteUrl, apiUrl) {
  let site = ''
  try {
    if (/^https?:\/\//i.test(siteUrl || '')) site = new URL(siteUrl).origin
  } catch {
    site = ''
  }
  return {
    name: 'globentra-site-address',
    apply: 'build',
    transformIndexHtml(html) {
      if (!site) return html
      const tags = [
        `<meta property="og:url" content="${site}/" />`,
        `<meta property="og:image" content="${site}/og-image.jpg" />`,
        '<meta property="og:image:width" content="1200" />',
        '<meta property="og:image:height" content="630" />',
        '<meta property="og:image:alt" content="GLOBENTRA — Your gateway to global opportunities" />',
        `<meta name="twitter:image" content="${site}/og-image.jpg" />`,
      ].join('\n    ')
      return html
        .replace('<meta name="twitter:card" content="summary" />', '<meta name="twitter:card" content="summary_large_image" />')
        .replace('</head>', `    ${tags}\n  </head>`)
    },
    writeBundle(options) {
      if (!site) return
      const robots = path.join(options.dir, 'robots.txt')
      const api = /^https?:\/\//i.test(apiUrl || '') ? apiUrl.replace(/\/+$/, '') : ''
      if (api && fs.existsSync(robots)) fs.appendFileSync(robots, `\nSitemap: ${api}/sitemap.xml\n`)
    },
  }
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
      // A whole test may take longer than one wait (setup.js allows 5 s per wait) on a busy computer.
      testTimeout: 15000,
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
      siteAddress(env.VITE_SITE_URL, env.VITE_API_URL),
    ],
  }
})
