/* ==========================================================================
   SENTINEL — runtime frontend configuration
   --------------------------------------------------------------------------
   API_BASE is the origin the frontend sends API requests to.

   ""  (empty, the default) = same-origin. Use this when:
        - the Express backend serves these static files directly (local / single
          service on Render), OR
        - the frontend is deployed on Vercel with a /api/* rewrite that proxies
          to the backend (recommended — see DEPLOYMENT.md). Requests stay
          first-party, so the session cookie keeps SameSite=Lax and no CORS or
          third-party-cookie handling is needed.

   "https://your-backend.onrender.com" = call the Render backend cross-origin.
        Only use this if you are NOT using the Vercel rewrite. It requires the
        backend env: ALLOWED_ORIGINS=<your vercel url>, COOKIE_SAMESITE=none,
        COOKIE_SECURE=true (third-party cookies must be allowed by the browser).

   This file contains NO secrets — it is safe to ship to the browser.
   ========================================================================== */
window.APP_CONFIG = Object.freeze({
  API_BASE: ""
});
