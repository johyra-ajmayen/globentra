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
- Drafts uploaded before this change are still in the public `uploads` folder. They keep
  working, but anyone who has their link can still open them. Moving them needs a one-time
  migration that updates their database records.

Local disk is fine for one server, but it is not durable on stateless platforms
(containers, serverless). For those, replace the multer storage in
`backend/src/middleware/uploadMiddleware.js` with object storage (S3, Cloudinary,
etc.). The rest of the app only stores and reads the returned path, so no other
file needs to change.

## Payments (sandbox / test mode)

Document Studio services can be priced by admins (Admin → Pricing). A service without an
active price stays free. Payments currently run in **sandbox mode** (`PAYMENT_PROVIDER`
unset or `sandbox`): no real money moves, and the checkout page has no card fields. The
person chooses "successful" or "failed" to demonstrate both paths.

- Amounts are calculated on the server from the price list when a request is submitted.
  The browser never sends a price.
- Paying and refunding use one atomic update, so an order can't be paid or refunded twice.
- The returned document unlocks only after payment. Cancelling a pending request cancels an
  unpaid order, or refunds a paid one.
- Setting `PAYMENT_PROVIDER` to anything else makes the sandbox checkout refuse with 501.
  A real provider (SSLCommerz, bKash, Stripe…) must be added in `backend/src/utils/payments.js`
  with **server-side verification of the provider's callback/webhook signature** before going live.

## AI guide (mock / demo mode)

The AI guide (`/assistant`) runs in **mock mode** by default (`AI_PROVIDER` unset or `mock`).
It answers only from GLOBENTRA's own data: published opportunities, published FAQs and fixed
general guidance. It never invents requirements, deadlines or visa rules, and costs nothing.

- Signed-in users only. There are two per-user limits: 20 messages per 10 minutes and 100 per day.
- Conversations are not stored on the server. The browser keeps them in that tab only.
- Replies are plain text, and links are internal paths only.
- Setting `AI_PROVIDER` to anything else returns 501 until a real provider is implemented in
  `backend/src/utils/aiAssistant.js`. When adding one: keep the API key in the backend
  environment only, ground answers in the same data, keep the per-user limits (each message
  costs money), and keep the "confirm on the official page" rule.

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
  **Admin → Dev inbox** (in memory, newest 50). The dev inbox is refused when
  `NODE_ENV=production`, because it shows working links. Set `NODE_ENV=production` on real
  servers. Any other provider value fails clearly until it is implemented in
  `backend/src/utils/email.js`. Registration still succeeds if an email can't be sent.

## Still to add before public launch

- A real email provider (SMTP, Resend, SendGrid…) in `backend/src/utils/email.js`.
- A Content-Security-Policy for the frontend build.
- A persistent rate-limit store if the API runs on more than one instance.
- Automated backups and a restore test for MongoDB Atlas.
