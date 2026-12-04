// Dark mode: the black-and-white site, inverted. The theme is set before first
// paint by the inline script in each page's <head> (so there's no flash of the
// wrong one); this adds the switch in the header's top-right corner.
// The switch is a circle, half ink and half paper: it turns over when pressed.
const KEY = 'theme';
const root = document.documentElement;
const sys = matchMedia('(prefers-color-scheme: dark)');

const current = () => (root.dataset.theme === 'dark' ? 'dark' : 'light');

function apply(theme) {
  root.dataset.theme = theme;
  btn.setAttribute('aria-pressed', String(theme === 'dark'));
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.content = theme === 'dark' ? '#000000' : '#ffffff';
  window.dispatchEvent(new CustomEvent('themechange', { detail: theme }));
}

const btn = document.createElement('button');
btn.type = 'button';
btn.className = 'theme-switch';
btn.setAttribute('aria-label', 'Dark mode');
btn.innerHTML = '<span aria-hidden="true"></span>';
(document.querySelector('.home-name, .masthead') || document.body).append(btn);
apply(current());

btn.addEventListener('click', () => {
  const next = current() === 'dark' ? 'light' : 'dark';
  try { localStorage.setItem(KEY, next); } catch {}
  apply(next);
});

// Until someone picks, follow the system as it changes (e.g. at sunset).
sys.addEventListener('change', (e) => {
  let saved = null;
  try { saved = localStorage.getItem(KEY); } catch {}
  if (!saved) apply(e.matches ? 'dark' : 'light');
});
