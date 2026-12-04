/* ==========================================================================
   SENTINEL — shared frontend helpers
   API base comes from config.js (window.APP_CONFIG.API_BASE); empty = same-origin.
   ========================================================================== */

function apiBase() {
  return (window.APP_CONFIG && window.APP_CONFIG.API_BASE) || '';
}

async function apiFetch(path, options = {}) {
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {})
  };

  const res = await fetch(apiBase() + path, {
    ...options,
    headers,
    credentials: 'include'
  });

  const data = await res.json().catch(() => ({}));

  if (!res.ok) {
    throw new Error(data.error || 'Request failed');
  }
  return data;
}

async function logout() {
  try {
    await fetch(apiBase() + '/api/logout', { method: 'POST', credentials: 'include' });
  } catch (err) {
    /* ignore network errors on logout */
  }
  window.location.href = 'index.html';
}

async function requireAuth() {
  try {
    return await apiFetch('/api/me');
  } catch (err) {
    window.location.href = 'index.html';
    return null;
  }
}
