import http from "node:http";
import https from "node:https";
import dns from "node:dns";
import net from "node:net";

// ============================================================================
// Official-link health check (Module 21).
//
// The server visits an opportunity's official link to see whether it still works. Visiting a
// web address FROM the server is risky: someone could enter a link to a private address
// (the server itself, the home/office network, or the cloud provider's secret "metadata"
// address 169.254.169.254) and use our server to reach places they cannot (this attack is
// called SSRF). So every visit follows these rules:
//   1. Only http:// and https:// on the normal ports (80/443), no "user:password@" in the link.
//   2. Every address is checked before connecting: private, local and reserved ranges are refused.
//      The check runs INSIDE the connection's own address lookup, so the address that was checked
//      is exactly the one we connect to (a DNS trick cannot swap it afterwards).
//   3. Redirects are followed by hand (at most 5), and every new address is checked again.
//   4. Short time limits; the page itself is never downloaded (we only read the status code);
//      no cookies or credentials are sent.
// ============================================================================

export const LINK_STATUSES = ["ok", "moved", "unsure", "broken", "blocked"];

const USER_AGENT = "GLOBENTRA-LinkChecker/1.0 (checks that official links still work)";
const MAX_REDIRECTS = 5;

// Addresses the checker must never visit.
const BLOCKED_V4 = [
  ["0.0.0.0", 8],       // "this network"
  ["10.0.0.0", 8],      // private
  ["100.64.0.0", 10],   // carrier-grade NAT (shared private)
  ["127.0.0.0", 8],     // this computer (loopback)
  ["169.254.0.0", 16],  // link-local, includes the cloud metadata address 169.254.169.254
  ["172.16.0.0", 12],   // private
  ["192.0.0.0", 24],    // reserved
  ["192.0.2.0", 24],    // documentation
  ["192.88.99.0", 24],  // old 6to4 relay
  ["192.168.0.0", 16],  // private (home routers)
  ["198.18.0.0", 15],   // benchmarking
  ["198.51.100.0", 24], // documentation
  ["203.0.113.0", 24],  // documentation
  ["224.0.0.0", 4],     // multicast
  ["240.0.0.0", 4],     // reserved, includes 255.255.255.255
];
const BLOCKED_V6 = [
  ["::", 128],          // unspecified
  ["::1", 128],         // this computer (loopback)
  ["::ffff:0:0", 96],   // IPv4 written as IPv6 (could hide a private IPv4 address)
  ["64:ff9b::", 96],    // IPv4/IPv6 translation (could hide a private IPv4 address)
  ["100::", 64],        // discard
  ["2001::", 32],       // Teredo tunnels
  ["2001:db8::", 32],   // documentation
  ["2002::", 16],       // 6to4 (could hide a private IPv4 address)
  ["fc00::", 7],        // private (unique local)
  ["fe80::", 10],       // link-local
  ["ff00::", 8],        // multicast
];
// Two separate lists: Node also compares IPv4 addresses with IPv6 rules written in IPv4 form
// (::ffff:0:0/96), and one shared list would then block EVERY IPv4 address.
const blockedV4 = new net.BlockList();
for (const [address, prefix] of BLOCKED_V4) blockedV4.addSubnet(address, prefix, "ipv4");
const blockedV6 = new net.BlockList();
for (const [address, prefix] of BLOCKED_V6) blockedV6.addSubnet(address, prefix, "ipv6");

// true = never connect to this address. Anything that is not a valid IP address is blocked too.
export function isBlockedAddress(address) {
  const family = net.isIP(address);
  if (family === 4) return blockedV4.check(address, "ipv4");
  if (family === 6) return blockedV6.check(address, "ipv6");
  return true;
}

class BlockedError extends Error {
  constructor(message) {
    super(message);
    this.code = "BLOCKED_ADDRESS";
  }
}
const PRIVATE_MESSAGE = "The link points to a private or local network address, so it was not visited";

// Replaces the normal DNS lookup for our requests: finds the addresses, refuses the request if
// ANY of them is private, and hands only checked addresses to the connection.
function safeLookup(isAllowed) {
  return (hostname, options, callback) => {
    if (typeof options === "function") { callback = options; options = {}; }
    dns.lookup(hostname, { ...options, all: true }, (error, addresses) => {
      if (error) return callback(error);
      if (!addresses.length || addresses.some((a) => !isAllowed(a.address))) {
        return callback(new BlockedError(PRIVATE_MESSAGE));
      }
      if (options.all) return callback(null, addresses);
      return callback(null, addresses[0].address, addresses[0].family);
    });
  };
}

// Problems we can see from the address alone (before any network use). null = looks fine.
function unsafeUrlProblem(url, isAllowed, allowedPorts) {
  if (url.protocol !== "http:" && url.protocol !== "https:") return "Only http:// and https:// links can be checked";
  if (url.username || url.password) return "Links with a user name or password are not visited";
  const host = url.hostname.replace(/^\[|\]$/g, ""); // IPv6 is written in brackets in links
  // A link written as a bare IP address skips the DNS lookup, so it is checked here.
  if (net.isIP(host) && !isAllowed(host)) return PRIVATE_MESSAGE;
  if (!allowedPorts.includes(url.port)) return "Only the normal web ports (80 and 443) are visited";
  return null;
}

// One request. Resolves with the status code and the redirect target; the body is never read.
function requestOnce(url, method, { lookup, timeoutMs, signal }) {
  return new Promise((resolve, reject) => {
    const client = url.protocol === "https:" ? https : http;
    const req = client.request(
      url,
      {
        method,
        lookup,
        agent: false, // a fresh connection every time (no shared, reused connections)
        signal,
        timeout: timeoutMs,
        headers: { "User-Agent": USER_AGENT, Accept: "text/html,application/xhtml+xml,*/*;q=0.8" },
      },
      (res) => {
        resolve({ status: res.statusCode, location: res.headers.location });
        res.destroy(); // we only needed the status line: stop the download
      }
    );
    req.on("timeout", () => req.destroy(Object.assign(new Error("The site took too long to answer"), { code: "TIMEOUT" })));
    req.on("error", reject);
    req.end();
  });
}

// "https://www.example.com/page/" and "http://example.com/page" count as the same page.
const samePage = (a, b) => {
  const norm = (u) => `${u.hostname.replace(/^www\./, "")}${u.pathname.replace(/\/+$/, "")}${u.search}`;
  return norm(a) === norm(b);
};

const result = (status, { httpStatus = null, finalUrl = "", note = "" } = {}) => ({
  status, httpStatus, finalUrl, note, checkedAt: new Date(),
});

function fromStatusCode(code, { movedPermanently, original, final }) {
  const finalUrl = final.href;
  if (code >= 200 && code < 300) {
    // Moved permanently to a DIFFERENT page (not just http -> https or adding "www.")
    if (movedPermanently && !samePage(original, final)) {
      return result("moved", { httpStatus: code, finalUrl, note: "The page has moved permanently. Consider updating the link." });
    }
    return result("ok", { httpStatus: code, finalUrl });
  }
  if (code === 404 || code === 410) {
    return result("broken", { httpStatus: code, finalUrl, note: "The page was not found. It may have been removed or moved." });
  }
  if (code === 401 || code === 403 || code === 429) {
    return result("unsure", { httpStatus: code, finalUrl, note: "The site refused the automatic check. Open the link yourself to confirm it works." });
  }
  if (code >= 500) {
    return result("unsure", { httpStatus: code, finalUrl, note: "The site had a server problem. Try again later." });
  }
  return result("unsure", { httpStatus: code, finalUrl, note: `Unexpected answer (HTTP ${code}). Open the link yourself to confirm.` });
}

function fromError(error, finalUrl) {
  const code = error.code || error.cause?.code || "";
  if (code === "BLOCKED_ADDRESS") return result("blocked", { finalUrl, note: error.message });
  if (code === "ENOTFOUND") return result("broken", { finalUrl, note: "The website's domain name does not exist (any more)." });
  if (code === "TIMEOUT" || error.name === "AbortError" || code === "ABORT_ERR") {
    return result("unsure", { finalUrl, note: "The site took too long to answer. Try again later." });
  }
  if (/CERT|TLS|SSL|SELF_SIGNED|UNABLE_TO_VERIFY/i.test(code)) {
    return result("unsure", { finalUrl, note: "The site's security certificate has a problem." });
  }
  return result("unsure", { finalUrl, note: "Could not connect to the site. Try again later." });
}

// Checks one link and returns { status, httpStatus, finalUrl, note, checkedAt }.
// status: ok | moved (works, but redirects permanently elsewhere) | unsure (could not confirm) |
//         broken (not found / domain gone) | blocked (unsafe address, never visited)
// Never throws. `testing` exists ONLY for the automated tests (to visit a local test server).
export async function checkLink(rawUrl, { timeoutMs = 8000, testing = {} } = {}) {
  const isAllowed = (ip) => Boolean(testing.allowAddress?.(ip)) || !isBlockedAddress(ip);
  const allowedPorts = ["", "80", "443", ...(testing.extraPorts || []).map(String)];
  const lookup = safeLookup(isAllowed);

  let url;
  try {
    url = new URL(String(rawUrl).trim());
  } catch {
    return result("broken", { note: "This is not a valid web address." });
  }
  const original = url;
  let movedPermanently = false;

  // One overall time limit for the whole check, including redirects.
  const controller = new AbortController();
  const overall = setTimeout(() => controller.abort(), timeoutMs * 2);
  const options = { lookup, timeoutMs, signal: controller.signal };

  try {
    for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
      const problem = unsafeUrlProblem(url, isAllowed, allowedPorts);
      if (problem) return result("blocked", { finalUrl: url.href, note: problem });

      let answer;
      try {
        answer = await requestOnce(url, "HEAD", options);
        // Some sites answer HEAD (a "headers only" request) wrongly; ask again normally.
        if (answer.status >= 400) answer = await requestOnce(url, "GET", options);
      } catch (error) {
        return fromError(error, url.href);
      }

      if (answer.status >= 300 && answer.status < 400 && answer.location) {
        let next;
        try {
          next = new URL(answer.location, url); // the target may be written relative to this page
        } catch {
          return result("unsure", { httpStatus: answer.status, finalUrl: url.href, note: "The site redirects to an invalid address." });
        }
        if (answer.status === 301 || answer.status === 308) movedPermanently = true;
        url = next;
        continue;
      }
      return fromStatusCode(answer.status, { movedPermanently, original, final: url });
    }
    return result("unsure", { finalUrl: url.href, note: "The site redirects too many times." });
  } finally {
    clearTimeout(overall);
  }
}

// The controllers call linkChecker.check(...). Tests replace it, so they never use the internet.
export const linkChecker = { check: (url) => checkLink(url) };
