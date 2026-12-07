// Analytics, the same way HabiTap does it: small anonymous events, sent with
// navigator.sendBeacon to /e on this site (functions/e.js), which keeps them in
// a Cloudflare D1 database. Sam reads them on the private /stats page.
// No cookies, no IDs: just the last day this browser visited, kept in its own
// localStorage, so a visit can count as new or returning.
// Only the real site (samkushell.com) is counted; the server drops the rest.

const LIVE = /(^|\.)samkushell\.com$/.test(location.hostname) && !location.hostname.startsWith('preview.');

export function track(name, props = {}) {
  if (!LIVE) return;
  try { navigator.sendBeacon && navigator.sendBeacon('/e', JSON.stringify({ n: name, p: props })); } catch { /* blocked: no harm */ }
}

// One visit per page load: which day this browser first and last came, so the
// stats can tell new from returning visitors, and where the visit came from.
export function trackVisit() {
  const day = Math.floor((Date.now() - new Date().getTimezoneOffset() * 6e4) / 864e5);   // the visitor's local day
  let seen = {};
  try { seen = JSON.parse(localStorage.getItem('sk-seen')) || {}; } catch { /* private mode */ }
  const first = seen.first ?? day, prev = seen.last ?? null;
  try { localStorage.setItem('sk-seen', JSON.stringify({ first, last: day })); } catch { /* private mode */ }
  track('visit', { path: location.pathname, first, prev, day, fresh: prev !== day, ref: document.referrer || null });
}

// Clicks on links that leave the site (Steam, App Store, LinkedIn...).
export function trackOutbound() {
  document.addEventListener('click', (e) => {
    const a = e.target.closest?.('a[href]');
    if (!a) return;
    let u;
    try { u = new URL(a.href, location.href); } catch { return; }
    if (!/^https?:$/.test(u.protocol) && u.protocol !== 'mailto:') return;
    if (u.host === location.host) return;
    track('outbound', { url: (u.protocol === 'mailto:' ? 'mailto' : u.host.replace(/^www\./, '') + u.pathname).slice(0, 80), from: location.pathname });
  }, { capture: true });
}
