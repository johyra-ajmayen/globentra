# GLOBENTRA — Security and Deployment Notes

These are the operational settings that matter when GLOBENTRA moves from a local
machine to a real server. They are implemented in code; nothing here needs a new
service except where noted.

## Security headers

`backend/src/server.js` uses `helmet` on every response. The defaults are kept,
except:

- `contentSecurityPolicy` is disabled because this API only returns JSON and
  uploaded images. The React app is served separately and should set its own CSP.
- `crossOriginResourcePolicy` is set to `cross-origin`, so the frontend origin can
  load images from `/uploads`.

`Strict-Transport-Security` is only honoured by browsers over HTTPS, so production
must terminate TLS (directly or at the proxy).

## Rate limiting

`backend/src/routes/authRoutes.js` limits:

| Endpoint | Window | Limit | Counts |
|---|---|---|---|
| `POST /api/auth/login` | 15 minutes | 10 failed attempts per IP | Only failed logins |
| `POST /api/auth/register` | 1 hour | 10 accounts per IP | Every attempt |

The counters are stored in memory, which is correct for a single server process.
If the API runs as several instances, give `express-rate-limit` a shared store
(for example Redis) so the limits apply across all of them.

If the API sits behind a reverse proxy, set `TRUST_PROXY=1` in the backend
environment. Without it, every request appears to come from the proxy's IP and
one visitor could exhaust the limit for everyone.

## Uploaded files

Images (JPG/PNG/WebP, max 5 MB) and document templates (PDF/DOC/DOCX, max 10 MB)
are written by `multer` to `UPLOADS_DIR` (default: `backend/uploads`) and served
from `/uploads` with a 30-day cache. `UPLOADS_DIR` can point at a mounted
persistent volume.

### Private applicant files

Applicants' drafts and the files admins return to them contain personal details, so
they are stored in a separate folder, `PRIVATE_UPLOADS_DIR` (default:
`backend/private-uploads`), which is **never** served by `express.static`. The server
refuses to start if this folder is inside `UPLOADS_DIR`. They can only be downloaded
through `GET /api/document-requests/:id/files/draft|corrected`, which allows the
request's owner and admins, and sends `Cache-Control: private, no-store`.

- Each private file name starts with the uploader's user id. A request can only use a
  file its submitter uploaded, and an admin can only attach a returned file they uploaded.
- Applicant uploads are limited to 20 per user per hour.
- Private files older than one day that no request uses are removed automatically
  (on start-up and every hour).
- Before a file is deleted, every collection (opportunities, homepage, templates,
  requests) is checked, so a shared file is never removed while still in use
  (`backend/src/utils/fileUsage.js`).
- Request files uploaded before this change were saved in the public `uploads` folder. The
  one-time migration `npm run migrate:private-drafts` moves them to private storage. It is a
  dry run by default; `-- --apply` migrates and writes a log to `migration-logs/`, and
  `-- --rollback <log>` undoes it. It copies first, only updates records that still point at
  the old file, and deletes a public copy only when nothing else (such as a template) uses it.
  The local development database had nothing to migrate when this was checked (Dec 2026).
  **Run it on any other copy of the database (for example a server) before going live.**

**Viewing files on screen** (`frontend/src/components/FileViewer.jsx`): the browser fetches the
private file with the login token, exactly like a download, so the same owner/admin and
"paid first" checks apply. Because the file is shown inside the site (where the login token lives):
- A PDF is always re-typed as `application/pdf` before it is shown in a frame, so a file
  disguised as a PDF can never be opened as a web page.
- A Word `.docx` file is drawn by the `docx-preview` library into a detached box, then cleaned
  (`frontend/src/lib/fileViewing.js`: no scripts, frames, forms, `on...` attributes, embedded web
  parts or outside pictures; links only to web, email or inside the document, opened in a new tab)
  before it is shown. Tests check each of these. Old `.doc` files are download-only.

Local disk is fine for one server, but it is not durable on stateless platforms
(containers, serverless). For those, replace the multer storage in
`backend/src/middleware/uploadMiddleware.js` with object storage (S3, Cloudinary,
etc.). The rest of the app only stores and reads the returned path, so no other
file needs to change.

## Payments through SSLCommerz

Document Studio services can be priced by admins (Admin → Pricing). A service without an
active price stays free. Every payment goes through **SSLCommerz**: the live site uses its free
test store (`SSLCOMMERZ_LIVE=false`), so no real money moves. GLOBENTRA's checkout page asks only
for the billing details SSLCommerz needs; card and wallet details are typed on SSLCommerz's own
page and never reach GLOBENTRA. (A temporary built-in payment page, used for about a week in
December 2026 while SSLCommerz's test server could not be reached, has been removed.)

- Amounts are calculated on the server from the price list when a request is submitted.
  The browser never sends a price.
- Paying and refunding use one atomic update, so an order can't be paid or refunded twice.
- The returned document unlocks only after payment. Cancelling a pending request cancels an
  unpaid order; a paid one can't be cancelled by the customer (the team refunds it).
- The customer pays on SSLCommerz's own page (`backend/src/controllers/gatewayController.js`):
  - The amount sent to SSLCommerz is the order's server-side amount; each attempt gets a new
    transaction ID stored on the order.
  - Nothing posted to the IPN or return addresses is trusted. The server asks SSLCommerz's
    validation API itself and marks the order paid only for status VALID/VALIDATED, one of this
    order's transaction IDs, and exactly the order's amount and currency, in one atomic update.
  - Billing details (phone, address) are passed to SSLCommerz and not stored. GLOBENTRA never
    sees card or wallet details.
  - The store password is only read inside `backend/src/utils/sslcommerz.js` and is never logged;
    SSLCommerz error details are logged on the server but never shown to users.
  - Refunds are made in the SSLCommerz merchant panel and then recorded in Admin → Orders.
    For the same reason a student cannot cancel a request that is already paid (that would
    record a refund that never happened); they contact the team instead.
  - The site shows no "test mode" labels (removed on request, Dec 2026). Whether money is real is
    decided only by the server: the simulated checkout and SSLCommerz's test store never charge, and
    the start-up log names the mode (e.g. `sslcommerz (test store)`).

## AI guide (demo mode, Gemini or Claude)

The AI guide (`/assistant`) runs in **mock mode** by default (`AI_PROVIDER` unset or `mock`),
labelled "Demo". It answers only from GLOBENTRA's own data: published opportunities, published
FAQs and fixed general guidance, and costs nothing.

With `AI_PROVIDER=gemini` (`backend/src/utils/geminiAssistant.js`, official SDK `@google/genai`), Gemini
answers with exactly the same instructions and read-only tools as Claude (shared in `utils/aiGuideCore.js`):
- `GEMINI_API_KEY` stays in the backend environment; never logged or sent to the browser. The server
  refuses to start with `gemini` but no key. Default model `gemini-3.5-flash-lite` (`GEMINI_MODEL`).
- Free-tier limits: on HTTP 429 the guide pauses Gemini (Google's suggested wait, 5 s to 10 min)
  instead of calling it for every message; the demo guide answers, the reply says why, and
  `GET /api/assistant/status` reports `busy` so the page shows a banner. Other failures (wrong key,
  20-second timeout, empty or blocked answer) also fall back to the demo guide.
- On Gemini's free tier, Google may use the content (questions, and the study profile without
  name or email) to improve its products. The chat note and the Privacy Policy say so.

With `AI_PROVIDER=claude` (Module 33, `backend/src/utils/claudeAssistant.js`), Claude answers:
- The API key (`ANTHROPIC_API_KEY`) stays in the backend environment; it is never logged or sent
  to the browser. The server refuses to start with `claude` but no key.
- For facts, Claude can only use three **read-only** tools: search published, still-open
  opportunities; open one **published** opportunity; search **published** FAQs. It never sees
  drafts, archived listings, users, orders, requests or files. Tool inputs are validated again on
  the server, and tool results are labelled as data, not instructions.
- At most 5 calls to Claude per question (tool look-ups included). Safety refusals get a polite
  answer; Anthropic's server-side fallback is enabled for declined turns.
- If Claude is unavailable (network, rate limit, wrong key), the demo guide answers and the reply
  is marked so the page can say so.
- The page labels it "AI · Claude" and tells people that AI can make mistakes, that each question
  is sent to Anthropic, and not to share passwords or ID numbers.

Both modes:
- Signed-in users only. There are two per-user limits: 20 messages per 10 minutes and 100 per day
  (each Claude message costs money).
- Conversations are not stored on the server. The browser keeps them in that tab only.
- Replies are plain text, and links are internal paths only.
- Any other `AI_PROVIDER` value is refused (501 / start-up error).

## Two-step sign-in for admins

Admins turn it on in **Profile & settings → Two-step sign-in** (`backend/src/utils/twoFactor.js`,
`controllers/twoFactorController.js`). The admin dashboard reminds admins who have not.

- Standard authenticator-app codes (TOTP, RFC 6238: SHA-1, 30 s, 6 digits; checked against the
  RFC's test values), written with Node's crypto. One step of clock drift either way is accepted.
- The secret is stored **encrypted** (AES-256-GCM; key from `TWO_FACTOR_ENCRYPTION_KEY`, or
  `JWT_SECRET`). The QR code is drawn in the browser; the secret is never sent anywhere else.
- After the password, sign-in returns only a 5-minute **challenge**, signed with a different key
  than sign-in tokens, so it can never be used as one. A password change ends it.
- Each code works once (the last used time step is saved atomically). 8 recovery codes are shown
  once; only their SHA-256 fingerprints are stored, and each is removed atomically when used.
- Wrong codes are limited like wrong passwords (10 per 15 minutes per address).
- Turning it on signs out every other device; turning it off needs the password and a code.
- Turning it on, off and new recovery codes are recorded in the activity log.

## Staff accounts (least privilege)

Besides customers ("applicant") and admins there is a **staff** role, given in Admin → Users
(`PATCH /api/admin/users/:id/staff`, admins only, recorded in the activity log). A staff member
handles the service enquiries of the services an admin chose (for example medical and travel):

- Only the enquiry routes accept staff (`teamOnly` in `middleware/authMiddleware.js`); every
  other admin route still needs the admin role, so staff cannot see users, orders, documents,
  payments, settings or the activity log.
- Every enquiry request is checked against the staff member's services on the server: a list shows
  only those services, and another service's case answers "not found" (the same as a wrong id),
  for reading, messages, notes, files, status and estimates. Deleting a request is admin-only.
- Staff need **two-step sign-in** before the team area opens, like admins: they can read private
  medical questions and family plans.
- Alerts about an enquiry go to the admins and the staff of that service only.
- Removing staff access (or a service) un-assigns the cases they were handling.

## Password reset and email verification (mock email)

- **Forgot password** gives the same answer whether or not the email exists. The link works
  for 1 hour and only once, and resetting signs out every device (`tokenVersion`).
- **Email verification** is sent on sign-up and can be re-sent from the dashboard or settings.
  It does not block signing in.
- Link tokens are 32 random bytes. Only their SHA-256 hash is stored (hidden fields), so a
  database leak would not reveal working links.
- Rate limits: forgot password 5 per hour per IP; using a token 20 per 15 minutes; re-sending
  verification 3 per hour per user.
- `EMAIL_PROVIDER` is unset or `mock` by default: nothing is sent. The emails appear in
  **Admin → Email** (in memory, newest 50). The test inbox is refused when
  `NODE_ENV=production`, because it shows working links. Set `NODE_ENV=production` on real
  servers. For an online demo only, `ALLOW_DEV_INBOX=1` keeps it on in production (still
  admin-only, and the server prints a warning at start-up).
- `EMAIL_PROVIDER=gmail` sends real emails from a Gmail account through Google's Gmail API over
  HTTPS (`backend/src/utils/email.js`; not SMTP, which Render's free plan blocks). It uses OAuth:
  `GMAIL_CLIENT_ID`, `GMAIL_CLIENT_SECRET` and a `GMAIL_REFRESH_TOKEN` made once with
  `npm run gmail:token` (a local sign-in on 127.0.0.1 with state and PKCE checks; the token is
  printed in the owner's terminal only, never saved). The only permission is `gmail.send`: the
  server cannot read the inbox. The secrets are read only in `email.js`, never logged or returned,
  and the server refuses to start without them and a valid `EMAIL_FROM`. Header values have line
  breaks removed, so nothing typed into a name or subject can add a header (e.g. a hidden Bcc).
  Each email has a plain-text and an HTML version; the HTML is built from the text with everything
  escaped, so nothing a user typed can add HTML. Replies go to the contact email from Admin → Site
  & contact info. Registration and password reset still answer normally if an email can't be sent
  (the reset answer never reveals whether an account exists). Admins can send themselves a test
  email in Admin → Email, see Google's reason if it is refused, and see a "Recently sent" list
  (address, subject, type, time, result; never the email text; in memory only). An old
  `EMAIL_PROVIDER=brevo`/`mailjet` setting starts the server in test mode with a warning instead
  of failing.

## Frontend Content-Security-Policy

`npm run build` adds a Content-Security-Policy `<meta>` tag to `dist/index.html`
(`frontend/vite.config.js`):

- Scripts may come only from the site itself, plus Google's sign-in script
  (`https://accounts.google.com/gsi/client`, for "Sign in with Google"). There are no inline
  scripts: the theme setter is `public/theme-init.js`.
- Styles may come from the site, Google Fonts' stylesheet, Google's sign-in stylesheet
  (`https://accounts.google.com/gsi/style`), and inline style attributes.
- Images and API calls may come from the site and the backend origin taken from `VITE_API_URL`.
- API calls may also go to `https://accounts.google.com/gsi/` (Google sign-in).
- Frames only from `blob:` addresses (the on-screen PDF viewer) and Google's sign-in button
  (`https://accounts.google.com/gsi/`), `object-src 'none'`, `base-uri 'self'`
  and `form-action 'self'`.

**Set `VITE_API_URL` to the real API address before building**, because the policy uses it.
Some protections only work as HTTP headers, so set these on the web host (Netlify `_headers`,
Vercel `vercel.json`, Nginx…):

```
Content-Security-Policy: frame-ancestors 'none'
X-Content-Type-Options: nosniff
Referrer-Policy: strict-origin-when-cross-origin
Strict-Transport-Security: max-age=31536000; includeSubDomains
```

The single-page app also needs a "rewrite all paths to /index.html" rule, so links such as
`/reset-password?token=…` from emails open correctly.

## Official-link checks (SSRF protection)

Admins can ask the server to visit opportunities' official links ("Check links" / "Check link now")
to find broken or moved pages. A server that visits addresses typed by people could be misused to
reach private places (its own computer, the office network, or the cloud provider's secret metadata
address `169.254.169.254`). This attack is called SSRF. `backend/src/utils/linkCheck.js` prevents it:

- Only `http://` and `https://` on ports 80/443; links containing a user name or password are refused.
- Private, loopback, link-local, carrier-NAT, multicast and reserved addresses (IPv4 and IPv6,
  including IPv4 hidden inside IPv6) are refused, however the address is written.
- The address check runs inside the connection's own DNS lookup, so the checked address is the one
  used (no DNS-rebinding swap). Every redirect (at most 5) is checked again.
- Short time limits; only the status code is read, never the page; no cookies or credentials.
- Admin-only, rate-limited per admin (60 single checks / 20 batches per hour), and logged in the
  activity log. Results are hidden from students.

The check only says whether a page opens. Admins must still confirm the details on the official page.

**The daily check** (`backend/src/utils/dailyCheck.js`, feature 3) runs by itself from the server's
hourly housekeeping, at most once a day (an atomic record in the `jobruns` collection, so restarts
or several server copies never run it twice):
- checks up to 30 published listings' official links not checked in a week, with the same rules;
- archives published listings whose deadline passed more than `AUTO_ARCHIVE_AFTER_DAYS` days ago
  (default 30; 0 = never). Listings without a deadline are never archived. Admins can republish
  an archived listing with its next deadline.
- Admins get one notification when links are newly broken or listings were archived; each change
  is in the activity log as "Automatic daily check". The admin dashboard shows the last run.
- `AUTO_LINK_CHECKS=off` turns the link part off. On a hosting plan that sleeps when idle (Render
  free), it runs when the server wakes up.

## Start-up checks

- The server refuses to start if a required setting is missing, naming only the variable.
- When `NODE_ENV=production`, it also refuses a `JWT_SECRET` shorter than 32 characters.
- It prints which modes are active (payments / AI guide / email), and warns if any are still
  in demo mode in production.

## Pre-launch checklist

**Done in the code**
- [x] Input validation, NoSQL-injection protection, server-side role checks
- [x] Private storage for applicants' documents; owner/admin-only downloads
- [x] Rate limits (login, register, uploads, payments, AI guide, account recovery)
- [x] Password reset and email verification (one-time hashed tokens)
- [x] Content-Security-Policy on the production build; Helmet headers on the API
- [x] Automated backend tests plus CI (`.github/workflows/ci.yml`)
- [x] `.env.example` files (placeholders only)

**To do when deploying for real** (step-by-step for Vercel + Render: [DEPLOYMENT.md](DEPLOYMENT.md))
- [ ] Set `NODE_ENV=production`, a long random `JWT_SECRET`, the real `CLIENT_URL`, and `TRUST_PROXY=1` behind a proxy
- [ ] Serve both sites over HTTPS and add the host headers above
- [ ] Connect a real email provider (`backend/src/utils/email.js`), or accept that emails are not sent
- [x] Real payment provider with server-side verification (SSLCommerz, Module 28). Still to do by you: create the store and set its keys (docs/DEPLOYMENT.md, step 8)
- [ ] Optional: connect a real AI provider (`backend/src/utils/aiAssistant.js`), keeping the limits and grounding
- [ ] Put uploads on a persistent volume (`UPLOADS_DIR`, `PRIVATE_UPLOADS_DIR`) or move them to object storage
- [x] Backups: weekly encrypted backups with a test restore every time (`.github/workflows/backup.yml`, Phase 4). Still to do by you: add the two secrets (docs/DEPLOYMENT.md, "Backups") and keep the passphrase safe
- [ ] Use a shared rate-limit store (e.g. Redis) if the API runs as more than one instance
- [ ] On any server copy of the database, run `npm run migrate:private-drafts` (dry run), then `-- --apply` if it lists files
- [ ] Do a manual browser pass on phone and desktop: sign-up, verification, reset, request + payment, review, tracker, AI guide
