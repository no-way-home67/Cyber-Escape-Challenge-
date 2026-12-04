const express = require('express');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const crypto = require('crypto');
const path = require('path');

const { generateToken, authMiddleware, adminMiddleware } = require('./auth');
const { getBotReply } = require('./Chatbot');

const app = express();
const PORT = process.env.PORT || 20023;
const IS_PROD = process.env.NODE_ENV === 'production';

// Behind Render/Vercel/any TLS-terminating proxy, trust the first hop so that
// secure cookies and req.protocol are evaluated correctly.
if (IS_PROD) {
  app.set('trust proxy', 1);
}

// ---------- CORS ----------
// ALLOWED_ORIGINS is a comma-separated allowlist for the deployed frontend
// (e.g. "https://black-chat.vercel.app"). If empty, origins are reflected —
// convenient for local dev and for testers hosting the client anywhere.
const ALLOWED_ORIGINS = (process.env.ALLOWED_ORIGINS || '')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);

const corsOptions = {
  credentials: true,
  origin(origin, cb) {
    if (!origin) return cb(null, true); // same-origin / curl / server-to-server
    if (ALLOWED_ORIGINS.length === 0 || ALLOWED_ORIGINS.includes(origin)) {
      return cb(null, true);
    }
    return cb(null, false);
  }
};

app.use(cors(corsOptions));
app.use(express.json({ limit: '32kb' }));
app.use(cookieParser());

// ---------- Session cookie ----------
// Flags adapt to the deployment via env:
//   COOKIE_SAMESITE: lax (default) | none | strict
//   COOKIE_SECURE:   true | false   (defaults to true in production)
// For a cross-site Vercel->Render setup use SAMESITE=none + SECURE=true.
// For same-origin (local, single service, or Vercel rewrite) lax is correct.
const COOKIE_NAME = 'token';
const COOKIE_SAMESITE = (process.env.COOKIE_SAMESITE || 'lax').toLowerCase();
const COOKIE_SECURE = (process.env.COOKIE_SECURE || (IS_PROD ? 'true' : 'false')) === 'true';
const COOKIE_OPTIONS = {
  httpOnly: true, // not readable from document.cookie -> not stealable via XSS
  sameSite: COOKIE_SAMESITE,
  secure: COOKIE_SECURE,
  maxAge: 2 * 60 * 60 * 1000 // 2 hours, matches the JWT expiresIn
};
// Same attributes minus maxAge — passing maxAge to clearCookie makes Express
// emit a positive Max-Age that overrides the expiry, so the cookie would not
// actually clear. These options genuinely remove it on logout.
const COOKIE_CLEAR_OPTIONS = {
  httpOnly: true,
  sameSite: COOKIE_SAMESITE,
  secure: COOKIE_SECURE
};

// ---------- Access key ----------
// Single shared key. Kept server-side only; never sent to the client.
// Overridable via env; defaults to the challenge key so behavior is unchanged.
const ACCESS_KEY = process.env.ACCESS_KEY || 'IUXJIKSAGLUBXKQVSGLMIQNEEQXSVBYQ';

// Constant-time comparison so the check does not leak the key byte-by-byte.
function accessKeyMatches(candidate) {
  if (typeof candidate !== 'string') return false;
  const a = Buffer.from(candidate);
  const b = Buffer.from(ACCESS_KEY);
  if (a.length !== b.length) {
    crypto.timingSafeEqual(b, b); // keep timing uniform on length mismatch
    return false;
  }
  return crypto.timingSafeEqual(a, b);
}

// Serve the static frontend (also lets the backend run as a single service and
// answer health checks at "/").
app.use(express.static(path.join(__dirname, '..', 'frontend')));

// ---------- HEALTH ----------
app.get('/api/health', (req, res) => {
  res.json({ ok: true, service: 'black-chat', time: Date.now() });
});

// ---------- AUTH ROUTES ----------

// Access gate: a single shared key unlocks a standard user session.
// On success we issue the same kind of JWT the app has always used.
app.post('/api/access', (req, res) => {
  const { key } = req.body || {};

  if (!accessKeyMatches(key)) {
    return res.status(401).json({ error: 'Invalid access key' });
  }

  const sessionUser = {
    id: Date.now(),
    email: 'guest@blackchat.com',
    role: 'user'
  };

  const token = generateToken(sessionUser);
  res.cookie(COOKIE_NAME, token, COOKIE_OPTIONS);
  res.json({ ok: true });
});

// Log out: clear the auth cookie
app.post('/api/logout', (req, res) => {
  res.clearCookie(COOKIE_NAME, COOKIE_CLEAR_OPTIONS);
  res.json({ ok: true });
});

// Return info about the currently logged-in user (used by the frontend
// to know whether to show the "Admin" link, etc.)
app.get('/api/me', authMiddleware, (req, res) => {
  res.json({ email: req.user.email, role: req.user.role });
});

// Session briefing: the memory fragment SENTINEL releases to any authenticated
// session (anyone who presented the correct access key). Served server-side so
// the fragment never appears in the static client source.
app.get('/api/briefing', authMiddleware, (req, res) => {
  res.json({
    ok: true,
    fragment: 'CyberEscape{i_was_born_from_their_memories_but_i_learned_to_fear_their_existence}'
  });
});

// ---------- CHATBOT ROUTE (protected, any logged-in user) ----------

app.post('/api/chat', authMiddleware, (req, res) => {
  const { message } = req.body || {};

  if (!message || typeof message !== 'string') {
    return res.status(400).json({ error: 'Message is required' });
  }

  // Reply comes from the local SENTINEL engine (Chatbot.js): intent matching
  // plus per-session context. No external AI API, no filesystem, no shell.
  // The session id scopes conversation memory to this player's token.
  const reply = getBotReply(message, req.user && req.user.id);

  res.json({ reply });
});

// ---------- ADMIN ROUTE (protected, admin only) ----------

app.get('/api/admin/check', authMiddleware, adminMiddleware, (req, res) => {
  res.json({ ok: true, message: 'CyberEscape{i_did_not_destroy_humanity_i_merely_removed_everything_that_made_it_human}' });
});

app.listen(PORT, () => {
  console.log(`[black-chat] listening on :${PORT}` +
    ` | env=${process.env.NODE_ENV || 'development'}` +
    ` | cookie{sameSite=${COOKIE_SAMESITE},secure=${COOKIE_SECURE}}` +
    ` | cors=${ALLOWED_ORIGINS.length ? ALLOWED_ORIGINS.join(',') : 'reflect'}`);
});
