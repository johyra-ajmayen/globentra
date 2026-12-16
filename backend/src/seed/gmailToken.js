import "dotenv/config";
import crypto from "crypto";
import http from "http";
import { spawn } from "child_process";
import readline from "readline/promises";

// Run with: npm run gmail:token   (from E:\globentra\backend), ONCE, on your own computer.
//
// Gives GLOBENTRA permission to send emails from your GLOBENTRA Gmail account, and prints the
// GMAIL_REFRESH_TOKEN to paste into Render. Steps (details in docs/DEPLOYMENT.md step 9):
//   1. It asks for the OAuth client ID and secret (type "Desktop app" in Google Cloud), unless
//      GMAIL_CLIENT_ID and GMAIL_CLIENT_SECRET are already in backend\.env.
//   2. It opens Google's sign-in page. Sign in with the GLOBENTRA Gmail account and allow
//      "Send email on your behalf". (Google may warn the app is unverified: it is your own app,
//      so choose "Advanced" -> "Go to ... (unsafe)".)
//   3. Google sends the answer back to this script on http://127.0.0.1 (your own computer only).
//   4. The refresh token is printed HERE ONLY. It is not saved to any file and not sent anywhere
//      except Google. Treat it like a password.
//
// The only permission asked for is gmail.send: GLOBENTRA can send emails, but cannot read the inbox.
const SCOPE = "https://www.googleapis.com/auth/gmail.send";
const WAIT_MINUTES = 5;

function openBrowser(url) {
  const [command, args] = process.platform === "win32" ? ["explorer.exe", [url]]
    : process.platform === "darwin" ? ["open", [url]] : ["xdg-open", [url]];
  try {
    spawn(command, args, { stdio: "ignore", detached: true }).on("error", () => {}).unref();
  } catch { /* the link is printed too */ }
}

const page = (title, text) => `<!doctype html><meta charset="utf-8"><title>${title}</title>
<body style="font-family:Arial,sans-serif;max-width:520px;margin:60px auto;line-height:1.5"><h1 style="color:#7653B8">${title}</h1><p>${text}</p></body>`;

async function askForClient() {
  let clientId = String(process.env.GMAIL_CLIENT_ID || "").trim();
  let clientSecret = String(process.env.GMAIL_CLIENT_SECRET || "").trim();
  if (clientId && clientSecret) {
    console.log("Using GMAIL_CLIENT_ID and GMAIL_CLIENT_SECRET from backend\\.env.");
    return { clientId, clientSecret };
  }
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  try {
    if (!clientId) clientId = (await rl.question("OAuth client ID (ends with .apps.googleusercontent.com): ")).trim();
    if (!clientSecret) clientSecret = (await rl.question("OAuth client secret: ")).trim();
  } finally {
    rl.close();
  }
  if (!clientId.endsWith(".apps.googleusercontent.com") || !clientSecret) {
    throw new Error("That does not look like a Google OAuth client ID and secret. Copy them from Google Cloud -> APIs & Services -> Credentials.");
  }
  return { clientId, clientSecret };
}

// A tiny web server on this computer only (127.0.0.1), on any free port, that Google's sign-in
// page sends the browser back to.
function listenLocally() {
  return new Promise((resolve, reject) => {
    const server = http.createServer();
    server.on("error", reject);
    server.listen(0, "127.0.0.1", () => resolve({ server, port: server.address().port }));
  });
}

const run = async () => {
  try {
    const { clientId, clientSecret } = await askForClient();

    // A random "state" (checked when Google answers) and PKCE (proves the answer goes back to
    // this same script). Both are standard protections for sign-ins started from a computer.
    const state = crypto.randomBytes(16).toString("hex");
    const verifier = crypto.randomBytes(48).toString("base64url");
    const challenge = crypto.createHash("sha256").update(verifier).digest("base64url");

    let resolveCode;
    let rejectCode;
    const codePromise = new Promise((resolve, reject) => { resolveCode = resolve; rejectCode = reject; });
    const { server, port } = await listenLocally();
    server.on("request", (req, res) => {
      const url = new URL(req.url, "http://127.0.0.1");
      if (url.pathname !== "/") { res.writeHead(404).end(); return; }
      const done = (status, title, text) => {
        res.writeHead(status, { "content-type": "text/html; charset=utf-8" }).end(page(title, text));
        server.close();
      };
      if (url.searchParams.get("state") !== state) {
        done(400, "Something went wrong", "This answer did not come from the sign-in this script started. Run npm run gmail:token again.");
        rejectCode(new Error("The answer from Google did not match (state). Run the script again."));
      } else if (url.searchParams.get("error")) {
        const reason = url.searchParams.get("error").replace(/[<>&"]/g, "");
        done(400, "Permission not given", `Google said: ${reason}. You can close this tab.`);
        rejectCode(new Error(`Google did not give permission (${reason}).`));
      } else if (url.searchParams.get("code")) {
        done(200, "Done", "GLOBENTRA may now send emails from this Gmail account. Go back to the terminal window; you can close this tab.");
        resolveCode(url.searchParams.get("code"));
      } else {
        res.writeHead(400).end();
      }
    });
    const timer = setTimeout(() => {
      server.close();
      rejectCode(new Error(`No answer from Google within ${WAIT_MINUTES} minutes. Run the script again.`));
    }, WAIT_MINUTES * 60_000);

    const redirectUri = `http://127.0.0.1:${port}/`;
    const consentUrl = `https://accounts.google.com/o/oauth2/v2/auth?${new URLSearchParams({
      client_id: clientId,
      redirect_uri: redirectUri,
      response_type: "code",
      scope: SCOPE,
      access_type: "offline", // ask for a refresh token
      prompt: "consent", // always give a new refresh token, even if permission was given before
      state,
      code_challenge: challenge,
      code_challenge_method: "S256",
    })}`;

    console.log("\nOpening Google's sign-in page in your browser. Sign in with the GLOBENTRA Gmail account.");
    console.log("If it does not open, copy this link into your browser:\n");
    console.log(consentUrl, "\n");
    openBrowser(consentUrl);

    const code = await codePromise.finally(() => clearTimeout(timer));

    const response = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: redirectUri,
        grant_type: "authorization_code",
        code_verifier: verifier,
      }).toString(),
      signal: AbortSignal.timeout(15000),
    });
    let body = {};
    try { body = await response.json(); } catch { /* not JSON */ }
    if (!response.ok || !body.refresh_token) {
      throw new Error(`Google did not give a refresh token (${response.status}${body.error ? ` ${body.error}` : ""}${body.error_description ? `: ${body.error_description}` : ""}).`);
    }
    if (!String(body.scope || "").includes("gmail.send")) {
      throw new Error('The "Send email on your behalf" permission was not ticked. Run the script again and allow it.');
    }

    console.log("Success. Put these in Render (backend service -> Environment), then save:\n");
    console.log("  EMAIL_PROVIDER       gmail");
    console.log("  EMAIL_FROM           <the GLOBENTRA Gmail address you just signed in with>");
    console.log("  GMAIL_CLIENT_ID      <the client ID you used>");
    console.log("  GMAIL_CLIENT_SECRET  <the client secret you used>");
    console.log(`  GMAIL_REFRESH_TOKEN  ${body.refresh_token}`);
    console.log("\nKeep the refresh token secret, like a password. It is not saved anywhere by this script.");
    console.log("Then open Admin -> Email on the live site and press \"Send test email\".");
    process.exit(0);
  } catch (error) {
    console.error(`\nGmail setup failed: ${error.message}`);
    process.exit(1);
  }
};

run();
