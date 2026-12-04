// A deliberately simple password gate. Cloudflare Pages runs this before
// every request.
//
// The public site (samkushell.com, the `main` branch) is open to everyone.
// Every other address, so the preview (preview.samkushell.com, the `preview`
// branch) and any *.pages.dev address, stays behind the password.
//
// The password is not in the repo: set SITE_PASSWORD in the Cloudflare Pages
// project (Settings > Variables and Secrets, Preview environment). With no
// password set, the gate stays closed.

const COOKIE = 'site_gate';

// Served to everyone, no password.
const PUBLIC_HOSTS = new Set(['samkushell.com', 'www.samkushell.com']);

// Served without the password, so link previews (iMessage, Slack, X...) can
// fetch the share image.
const PUBLIC_PATHS = new Set(['/og.png', '/favicon.svg', '/favicon-32.png', '/apple-touch-icon.png', '/favicon.ico']);

async function token(password) {
  const data = new TextEncoder().encode(`samkushell-gate:${password}`);
  const hash = await crypto.subtle.digest('SHA-256', data);
  return [...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

function readCookie(request, name) {
  const header = request.headers.get('Cookie') || '';
  for (const part of header.split(';')) {
    const [k, ...v] = part.trim().split('=');
    if (k === name) return v.join('=');
  }
  return null;
}

function page(wrong) {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>Website under construction</title>
<!-- Link previews: crawlers only ever see this page while the gate is up. -->
<meta property="og:type" content="website">
<meta property="og:site_name" content="Sam Kushell">
<meta property="og:title" content="Sam Kushell">
<meta property="og:description" content="I build things that make people smile.">
<meta property="og:url" content="https://samkushell.com/">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="icon" href="/favicon-32.png" type="image/png" sizes="32x32">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<meta property="og:image" content="https://samkushell.com/og.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="Sam Kushell, drawn as a geometric Vitruvian figure">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="Sam Kushell">
<meta name="twitter:description" content="I build things that make people smile.">
<meta name="twitter:image" content="https://samkushell.com/og.png">
<style>
  html, body { height: 100%; margin: 0; }
  body {
    display: flex; align-items: center; justify-content: center;
    background: #fff; color: #000;
    font: 16px/1.4 -apple-system, BlinkMacSystemFont, "Helvetica Neue", Helvetica, Arial, sans-serif;
  }
  form { display: flex; flex-direction: column; align-items: center; gap: 16px; padding: 16px; }
  h1 { font-size: 20px; font-weight: 400; letter-spacing: 0.04em; margin: 0; }
  .row { display: flex; flex-wrap: wrap; justify-content: center; gap: 8px; }
  input, button {
    font: inherit; border: 1px solid #000; border-radius: 0; background: #fff; color: #000;
    padding: 8px 12px;
  }
  input { width: min(200px, 100%); font-size: 16px; } /* 16px: iOS won't zoom in on focus */
  button { min-height: 40px; }
  button { cursor: pointer; }
  button:hover { background: #000; color: #fff; }
  p { margin: 0; font-size: 14px; min-height: 1.4em; }
</style>
</head>
<body>
<form method="POST">
  <h1>website under construction</h1>
  <div class="row">
    <input type="password" name="password" placeholder="password" aria-label="Password" autocomplete="current-password" autocapitalize="off" autofocus required>
    <button type="submit">enter</button>
  </div>
  <p>${wrong ? 'wrong password' : ''}</p>
</form>
</body>
</html>`;
}

function gate(wrong) {
  return new Response(page(wrong), {
    status: 401,
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Robots-Tag': 'noindex, nofollow',
    },
  });
}

// Keep the preview out of search engines even once past the gate.
async function hidden(next) {
  const res = await next();
  const out = new Response(res.body, res);
  out.headers.set('X-Robots-Tag', 'noindex, nofollow');
  return out;
}

export async function onRequest(context) {
  const { request, env, next } = context;
  const url = new URL(request.url);
  if (PUBLIC_HOSTS.has(url.hostname)) return next();
  if (PUBLIC_PATHS.has(url.pathname)) return next();
  const password = env.SITE_PASSWORD;
  // No password configured: stay closed rather than open.
  if (!password) return gate(false);

  const expected = await token(password);
  if (readCookie(request, COOKIE) === expected) return hidden(next);

  if (request.method === 'POST') {
    const form = await request.formData().catch(() => null);
    const given = form && form.get('password');
    if (given === password) {
      const url = new URL(request.url);
      return new Response(null, {
        status: 303,
        headers: {
          Location: url.pathname + url.search,
          'Set-Cookie': `${COOKIE}=${expected}; Path=/; Max-Age=31536000; HttpOnly; Secure; SameSite=Lax`,
          'Cache-Control': 'no-store',
        },
      });
    }
    return gate(true);
  }

  return gate(false);
}
