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

Local disk is fine for one server, but it is not durable on stateless platforms
(containers, serverless). For those, replace the multer storage in
`backend/src/middleware/uploadMiddleware.js` with object storage (S3, Cloudinary,
etc.). The rest of the app only stores and reads the returned path, so no other
file needs to change.

## Still to add before public launch

- Email verification and password reset (needs an email provider).
- A Content-Security-Policy for the frontend build.
- A persistent rate-limit store if the API runs on more than one instance.
- Automated backups and a restore test for MongoDB Atlas.
