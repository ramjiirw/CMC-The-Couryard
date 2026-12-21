/**
 * auth.js — CMC The Courtyard shared authentication guard
 *
 * Include this script in the <head> of every protected page:
 *   <script src="auth.js"></script>
 *
 * Configuration is inherited from the session set by index.html.
 * To change idle timeout, update CONFIG.idleMinutes in index.html.
 *
 * 21 Dec 2026 -- "keep me signed in on this phone": a device where
 * localStorage cyard_remember = '1' (set by index.html, only offered when
 * signing in from the bio quick-check link) is signed in automatically and is
 * never logged out for being idle. Every other device works exactly as before.
 * The page asked for is now remembered in full (including ?quick=1 and any
 * #section) so the sign-in page can send you back to it. cmcLogout() also
 * forgets the device.
 */

(function () {
  const IDLE_MINUTES = 30;                  // must match index.html CONFIG.idleMinutes
  const LOGIN_PAGE   = 'index.html';
  const IDLE_MS      = IDLE_MINUTES * 60 * 1000;
  const REMEMBER_KEY = 'cyard_remember';    // set by index.html on this device only

  function isRemembered() {
    try { return localStorage.getItem(REMEMBER_KEY) === '1'; } catch (e) { return false; }
  }

  function getLastActive() {
    return parseInt(sessionStorage.getItem('cyard_last_active') || '0');
  }

  function updateLastActive() {
    sessionStorage.setItem('cyard_last_active', Date.now().toString());
  }

  function logout(reason) {
    // Only store return page if this is NOT a timeout logout
    if (reason !== 'timeout') {
      sessionStorage.setItem('cyard_return_to', window.location.pathname + window.location.search + window.location.hash);
    }
    sessionStorage.removeItem('cyard_auth');
    sessionStorage.removeItem('cyard_last_active');
    window.location.href = LOGIN_PAGE + (reason ? '?reason=' + reason : '');
  }

  // ── Check auth on load ──────────────────────────────────────────────
  let auth = sessionStorage.getItem('cyard_auth');
  const remembered = isRemembered();

  // A remembered device signs itself in (fresh session, no password)
  if (auth !== '1' && remembered) {
    sessionStorage.setItem('cyard_auth', '1');
    updateLastActive();
    auth = '1';
  }

  if (auth !== '1') {
    logout('');
    return; // stop executing — redirect is underway
  }

  window.cmcRemembered = remembered;

  // A remembered device is never logged out for being idle
  if (remembered) {
    updateLastActive();
    ['mousemove', 'mousedown', 'keydown', 'touchstart', 'scroll', 'click'].forEach(function (evt) {
      document.addEventListener(evt, updateLastActive, { passive: true });
    });
    window.cmcLogout = function () {
      try { localStorage.removeItem(REMEMBER_KEY); } catch (e) {}
      sessionStorage.removeItem('cyard_auth');
      sessionStorage.removeItem('cyard_last_active');
      window.location.href = LOGIN_PAGE;
    };
    return;
  }

  const elapsed = Date.now() - getLastActive();
  if (elapsed >= IDLE_MS) {
    logout('timeout');
    return;
  }

  // Valid session — refresh the timestamp
  updateLastActive();

  // ── Reset idle timer on any user activity ───────────────────────────
  let idleTimer = null;

  function resetIdleTimer() {
    clearTimeout(idleTimer);
    updateLastActive();
    idleTimer = setTimeout(function () {
      logout('timeout');
    }, IDLE_MS);
  }

  // Start the timer
  resetIdleTimer();

  // Listen for activity events
  ['mousemove', 'mousedown', 'keydown', 'touchstart', 'scroll', 'click'].forEach(function (evt) {
    document.addEventListener(evt, resetIdleTimer, { passive: true });
  });

  // ── Expose a logout function for pages that want a logout button ────
  window.cmcLogout = function () {
    clearTimeout(idleTimer);
    try { localStorage.removeItem(REMEMBER_KEY); } catch (e) {}
    sessionStorage.removeItem('cyard_auth');
    sessionStorage.removeItem('cyard_last_active');
    window.location.href = LOGIN_PAGE;
  };

})();
