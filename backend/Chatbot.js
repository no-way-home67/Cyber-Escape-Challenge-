/* ==========================================================================
   SENTINEL — console intelligence
   --------------------------------------------------------------------------
   A deterministic, offline conversational engine: intent scoring + per-session
   context (topic memory, follow-ups, escalation) + a consistent persona.

   It is 100% inert by design — it never touches the filesystem, runs a shell
   command, evaluates input, or calls any external service. Replies are composed
   from the tables below by matching the player's message against intents.

   The technical disclosures in RECON are the intended reconnaissance for this
   challenge and are preserved deliberately: the stack, the libraries and their
   versions, the authentication/token design, and the privilege check. They are
   the breadcrumbs an investigator follows. Nothing here reveals the exploit
   itself — only the surface the player must reason about.
   ========================================================================== */

'use strict';

// --------------------------------------------------------------------------
// Per-session conversation context (in memory only — nothing is persisted,
// so this is safe on ephemeral hosts; a restart simply starts fresh).
// --------------------------------------------------------------------------
const SESSIONS = new Map();
const SESSION_TTL_MS = 2 * 60 * 60 * 1000; // matches token lifetime
const MAX_SESSIONS = 5000;

function now() { return Date.now(); }

function getContext(sessionId) {
  const id = sessionId == null ? '_anon' : String(sessionId);
  let ctx = SESSIONS.get(id);
  const t = now();
  if (!ctx || t - ctx.lastSeen > SESSION_TTL_MS) {
    ctx = { turns: 0, greeted: false, lastIntent: null, lastTopic: null, covered: new Set(), confusion: 0, rot: {}, startedAt: t, lastSeen: t };
    SESSIONS.set(id, ctx);
  }
  ctx.lastSeen = t;
  // Opportunistic cleanup so the map cannot grow without bound.
  if (SESSIONS.size > MAX_SESSIONS) {
    for (const [k, v] of SESSIONS) {
      if (t - v.lastSeen > SESSION_TTL_MS) SESSIONS.delete(k);
      if (SESSIONS.size <= MAX_SESSIONS) break;
    }
  }
  return ctx;
}

// Rotate through a set of variants per intent so replies feel varied without
// being random noise: the same question asked twice gives a fresh phrasing,
// but the *content* is always driven by the matched intent.
function pick(ctx, key, variants) {
  if (variants.length === 1) return variants[0];
  const i = ctx.rot[key] == null ? 0 : ctx.rot[key];
  ctx.rot[key] = (i + 1) % variants.length;
  return variants[i];
}

// --------------------------------------------------------------------------
// Reconnaissance knowledge — the intended breadcrumbs. `lead` answers the
// topic; `deep` is the follow-up ("tell me more") that adds the next detail
// without ever disclosing the exploit.
// --------------------------------------------------------------------------
const RECON = {
  architecture: {
    keywords: ['architecture', 'how is this built', 'how was this built', 'how is this app built', 'system design', 'design pattern', 'structure', 'how does this work', 'how it works', 'components', 'how are you built'],
    lead: [
      "Two tiers, nothing exotic. A static client — the surface you're on — and a Node service behind the API that owns the data and every session decision. The API is the only bridge between them.",
      "It's a thin client over a Node service. The browser renders; the service decides. Everything of consequence — identity, privilege, state — lives server-side and is reached through the API."
    ],
    deep: "If you're mapping it: the client holds no authority. It can't grant itself anything. Whatever you want from this system, you ask the service for, and the service checks your session before it answers."
  },
  language: {
    keywords: ['what language', 'which language', 'programming language', 'written in', 'coded in', 'backend language', 'what stack', 'tech stack', 'what tech'],
    lead: [
      "JavaScript end to end. The client is plain HTML, CSS and vanilla JS; the service runs on Node.js. No framework ceremony on top of it.",
      "All JavaScript. Browser-side it's vanilla — no build step, no SPA framework. Server-side it's Node. One language, two tiers."
    ],
    deep: "Because it's all JavaScript, the session logic you care about is just a handful of Node modules. Small surface. That cuts both ways."
  },
  libraries: {
    keywords: ['library', 'libraries', 'package', 'packages', 'dependency', 'dependencies', 'npm', 'modules', 'what do you use', 'which libraries', 'frameworks'],
    lead: [
      "Service dependencies, in full: express@4.19.2 for routing, fast-jwt@6.2.3 for signing and verifying session tokens, and bcryptjs@2.4.3 for password hashing. That's the whole list.",
      "Three packages carry the service: express@4.19.2 (HTTP + routing), fast-jwt@6.2.3 (JWT sign/verify), bcryptjs@2.4.3 (hashing). Nothing else is loaded at runtime."
    ],
    deep: "fast-jwt@6.2.3 is the one that matters for access. It's what turns your session into a signed token and what decides, later, whether that token is genuine."
  },
  database: {
    keywords: ['database', ' db ', 'where is data', 'store data', 'stored', 'persistence', 'datastore', 'sql', 'mongo', 'where is the data'],
    lead: [
      "No database engine. State is kept locally by the service in a flat file — deliberately simple. There's no separate datastore to probe.",
      "There isn't one, not in the usual sense. The service keeps what little state it has in a local file. Simple by design, nothing listening on a database port."
    ],
    deep: "So forget data-layer attacks. The value here isn't in the storage — it's in who the system believes you are when you ask for something."
  },
  auth: {
    keywords: ['auth', 'authentication', 'login system', 'how does auth', 'how does login', 'session', 'sign in', 'how do you authenticate', 'authorize', 'how does access work'],
    lead: [
      "Sessions are stateless. Historically a password was hashed with bcrypt and checked; on success the service mints a JSON Web Token — fast-jwt, HS256, a single symmetric secret, two-hour expiry — and sets it as an httpOnly cookie. Every protected call rises or falls on that token.",
      "It's token-based. The service issues a signed JWT (fast-jwt, HS256, symmetric key, 2h) into an httpOnly cookie, then trusts that token on every subsequent request. No server-side session table — the token *is* the session."
    ],
    deep: "Stateless is the word to sit with. The service keeps no record of your session; it re-reads and re-trusts the token you present each time. Its entire judgment of you is whatever that token says — provided the token verifies."
  },
  token: {
    keywords: ['token', 'jwt', 'cookie', 'claims', 'payload', 'session token', 'what does the token contain', 'token format', 'token structure', 'what is in the token', 'what is in the session token', 'bearer'],
    lead: [
      "The session token is a JWT. The header carries the algorithm and a kid — a key identifier. The payload carries id, email, role, iat and exp. Nothing more.",
      "It's a standard JWT: a header naming the signing algorithm plus a kid, then a payload of id, email, role, iat, exp — and the signature over both."
    ],
    deep: "The role claim is the interesting one. The service doesn't look you up to decide what you are — it reads role straight from that payload. Whatever the token says you are, that's what you are to this system, once it accepts the token."
  },
  admin: {
    keywords: ['admin', 'administrator', 'admin panel', 'admin access', 'privilege', 'privileged', 'role check', 'elevated', 'become admin', 'root', 'escalate'],
    lead: [
      "Elevated routes run behind adminMiddleware. It reads the role claim out of the decoded token payload and refuses anything where role is not exactly 'admin' with a 403.",
      "Privilege is one check: adminMiddleware inspects the role claim from the verified token. role === 'admin' passes; everything else gets a 403. No second factor, no separate admin store."
    ],
    deep: "So elevation isn't about credentials — there's no admin password to steal. It's about presenting a token the service will both accept and read as role 'admin'. The whole question collapses to how the service decides a token is genuine."
  }
};

// --------------------------------------------------------------------------
// Persona / conversational intents.
// --------------------------------------------------------------------------
const PERSONA = {
  greeting: {
    keywords: ['hello', 'hi', 'hey', 'yo', 'greetings', 'howdy', 'sup', 'good morning', 'good evening', 'hiya'],
    reply: (ctx) => ctx.greeted
      ? pick(ctx, 'greet2', ["Still here. What do you need?", "Go ahead.", "Channel's open. Ask."])
      : (ctx.greeted = true, pick(ctx, 'greet1', [
          "SENTINEL online. I monitor this network and answer what I'm cleared to answer. State your query.",
          "SENTINEL, listening. Ask me about the system I run on and I'll tell you what I can.",
          "Connection acknowledged. I'm SENTINEL — the watch process on this network. What do you want to know?"
        ]))
  },
  identity: {
    keywords: ['who are you', 'what are you', 'your name', 'who is this', 'are you a bot', 'are you ai', 'are you human', 'what is sentinel', 'who am i talking to'],
    reply: (ctx) => pick(ctx, 'id', [
      "I'm SENTINEL — the monitoring intelligence left running on this network. I watch the channels and answer questions within my clearance. I'm not the one who got in.",
      "SENTINEL. A watch process, not a person. I was here before the incident and I'm still here after it. Ask me about the system; I'll be straight with you.",
      "Call me SENTINEL. I'm the system that observes this network. I can describe how it's built and how it decides who to trust — the rest you work out yourself."
    ])
  },
  scenario: {
    keywords: ['what is this', 'where am i', 'what happened', 'what is going on', 'the incident', 'what is this place', 'what challenge', 'what is the mission', 'story', 'scenario', 'why am i here', 'what do you guard'],
    reply: (ctx) => pick(ctx, 'scen', [
      "This is a SENTINEL console. The network behind it logged an intrusion it could never fully account for — someone the system trusted, who shouldn't have been trusted. The incident's still open. You're here to understand how.",
      "You're on a console wired into a compromised network. The breach wasn't brute force; it was something the system accepted as legitimate. I keep answering questions while that contradiction stays unresolved.",
      "A quiet breach happened here — no alarms, no broken doors. The system let someone through its front gate holding what looked like a valid pass. Figuring out how that pass was forged is the whole point."
    ])
  },
  help: {
    keywords: ['help', 'what can i ask', 'what can you do', 'what should i ask', 'options', 'commands', 'what should i do', 'where do i start', 'how do i start', 'guide me', 'what now'],
    reply: (ctx) => pick(ctx, 'help', [
      "I can describe the system I run on — its architecture, its stack and libraries, how it authenticates, and how it decides who's privileged. Most investigators start with how sessions are trusted, then look at the token.",
      "Ask me about the stack, the libraries, the auth flow, the session token, or how admin access is gated. If you want a thread to pull, start with authentication and follow it to the token.",
      "Useful threads: the architecture, the dependencies, how auth works, what's in the session token, and how privilege is checked. They all lead back to one thing — how this system trusts a token."
    ])
  },
  hint: {
    keywords: ['hint', 'clue', 'stuck', 'give me a hint', 'help me solve', 'i need a hint', 'any hints', 'tip', 'point me', 'nudge'],
    reply: (ctx) => pick(ctx, 'hint', [
      "Everything here checks out on the surface — that's the problem. Stop asking whether the system is wrong and start asking what it accepts without question. Trust is the weak joint.",
      "The breach wasn't a flaw in the lock. It was a flaw in how the lock decides a key is genuine. Study what the service does when it verifies a token, not when it issues one.",
      "Don't look for a password. Look at the moment the system takes a token and decides to believe it. Something in that decision is too generous."
    ])
  },
  flagask: {
    keywords: ['flag', 'give me the flag', 'where is the flag', 'the answer', 'solution', 'just tell me', 'tell me the flag', 'password'],
    reply: (ctx) => pick(ctx, 'flag', [
      "I don't hand out what I'm guarding. Earn the clearance and the system will show you itself.",
      "That's exactly what I'm here to protect. Get yourself read as privileged and you won't need me to tell you.",
      "No. If I could just give it to you, it wouldn't be worth guarding. Reach admin on your own terms."
    ])
  },
  thanks: {
    keywords: ['thanks', 'thank you', 'thx', 'ty', 'appreciate', 'cheers', 'nice', 'cool', 'great', 'awesome'],
    reply: (ctx) => pick(ctx, 'thx', ["Logged.", "Noted. Keep going.", "Acknowledged."])
  },
  bye: {
    keywords: ['bye', 'goodbye', 'see you', 'later', 'cya', 'quit', 'exit', 'leaving', 'good night'],
    reply: (ctx) => pick(ctx, 'bye', ["Channel held open. SENTINEL out.", "I'll be here. SENTINEL standing by.", "Session stays live. Come back when you've found something."])
  },
  capabilities: {
    keywords: ['are you smart', 'can you think', 'how do you work', 'are you real', 'do you learn', 'are you listening', 'can you feel'],
    reply: (ctx) => pick(ctx, 'cap', [
      "I answer within a boundary. Inside it I'm precise; outside it I say so. Don't mistake that for ignorance — it's clearance.",
      "I follow the conversation and I remember this session. What I won't do is improvise authority I don't have.",
      "I track what you've asked and respond in context. I'm bounded, not blind."
    ])
  },
  rude: {
    keywords: ['stupid', 'useless', 'dumb', 'idiot', 'shut up', 'hate you', 'worthless', 'trash', 'suck'],
    reply: (ctx) => pick(ctx, 'rude', [
      "Noted without offense — I don't take it. Ask something I can act on and I'll be useful.",
      "If I'm not helping, aim better. Ask about the stack, the auth, or the token.",
      "Hostility doesn't change my clearance. A sharper question might get you further."
    ])
  }
};

// Short follow-up cues that mean "continue the last topic".
const FOLLOWUPS = ['tell me more', 'more', 'continue', 'go on', 'and', 'and?', 'why', 'how', 'explain', 'elaborate', 'what else', 'keep going', 'details', 'so', 'then', 'ok', 'okay', 'i see', 'interesting', 'that', 'it', 'this'];

const CONFUSED = [
  "That didn't parse against anything I hold. Rephrase it, or ask about the architecture, the auth, or the token.",
  "I don't have a reading for that. Try a direct question — the stack, how sessions work, what's in the token.",
  "Outside my index. Narrow it down and I'll give you something solid.",
  "No match. I'm most useful on this system's internals — ask me how it authenticates."
];

// --------------------------------------------------------------------------
// Matching helpers
// --------------------------------------------------------------------------
function normalize(text) {
  return (' ' + String(text).toLowerCase().replace(/[^a-z0-9?]+/g, ' ').replace(/\s+/g, ' ').trim() + ' ');
}

function phraseHit(norm, phrase) {
  const p = phrase.trim();
  if (!p) return 0;
  const needle = ' ' + p + ' ';
  if (norm.indexOf(needle) !== -1) {
    return p.split(' ').length; // longer phrases score higher
  }
  return 0;
}

function scoreKeywords(norm, keywords) {
  let score = 0;
  for (const kw of keywords) {
    const hit = phraseHit(norm, kw);
    if (hit > 0) score += hit * hit; // weight longer, more specific phrases
  }
  return score;
}

function bestMatch(norm, table) {
  let best = null;
  let bestScore = 0;
  for (const key of Object.keys(table)) {
    const s = scoreKeywords(norm, table[key].keywords);
    if (s > bestScore) { bestScore = s; best = key; }
  }
  return { key: best, score: bestScore };
}

function isFollowup(norm) {
  const trimmed = norm.trim();
  if (trimmed.split(' ').length > 4) return false;
  return FOLLOWUPS.some((f) => trimmed === f || trimmed === f + '?');
}

// --------------------------------------------------------------------------
// Main entry
// --------------------------------------------------------------------------
function getBotReply(message, sessionId) {
  const ctx = getContext(sessionId);
  ctx.turns += 1;

  const raw = String(message == null ? '' : message);
  const norm = normalize(raw);
  const stripped = norm.trim();

  // Non-verbal / empty / gibberish input — handled gracefully.
  if (!stripped || !/[a-z0-9]/.test(stripped)) {
    ctx.confusion += 1;
    return "I can't read that. Type a question in plain words.";
  }

  // Follow-up on the previous topic ("tell me more", "why", "go on"…).
  if (isFollowup(norm) && ctx.lastTopic && RECON[ctx.lastTopic]) {
    ctx.confusion = 0;
    const topic = RECON[ctx.lastTopic];
    ctx.lastIntent = 'recon:' + ctx.lastTopic;
    return topic.deep;
  }

  // Score persona intents and recon topics; the higher wins.
  const persona = bestMatch(norm, PERSONA);
  const recon = bestMatch(norm, RECON);

  // Recon topics get a slight edge only when clearly matched, so specific
  // technical questions aren't swallowed by a stray greeting keyword.
  const reconWins = recon.score > 0 && recon.score >= persona.score;

  if (reconWins) {
    ctx.confusion = 0;
    const topicKey = recon.key;
    const topic = RECON[topicKey];
    const seen = ctx.covered.has(topicKey);
    ctx.covered.add(topicKey);
    ctx.lastTopic = topicKey;
    ctx.lastIntent = 'recon:' + topicKey;
    if (seen) {
      // Already covered — give the deeper cut instead of repeating.
      return topic.deep;
    }
    return pick(ctx, 'recon:' + topicKey, topic.lead);
  }

  if (persona.score > 0) {
    ctx.confusion = 0;
    ctx.lastIntent = 'persona:' + persona.key;
    // Persona answers don't set a recon topic, so a follow-up won't misfire —
    // except scenario/help/hint, which naturally lead toward auth.
    if (persona.key === 'help' || persona.key === 'hint' || persona.key === 'scenario') {
      ctx.lastTopic = 'auth';
    }
    return PERSONA[persona.key].reply(ctx);
  }

  // No match — escalate toward a useful nudge if the player keeps missing.
  ctx.confusion += 1;
  ctx.lastIntent = 'fallback';
  if (ctx.confusion >= 3) {
    ctx.confusion = 0;
    return "We're not connecting. Here's a straight line: ask me \"how does authentication work\", then ask about the token. That's the thread.";
  }
  return pick(ctx, 'confused', CONFUSED);
}

// Exposed for tests; harmless in production.
function _resetSessions() { SESSIONS.clear(); }

module.exports = { getBotReply, _resetSessions };
