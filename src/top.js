// "Top": once you've scrolled a way down a long page (Career on a phone, a
// project's page), a button pinned just above the footer takes you back up.
const btn = document.createElement('button');
btn.type = 'button';
btn.className = 'to-top';
btn.textContent = 'Top';
document.body.append(btn);

const foot = document.querySelector('.home-foot');
const place = () => btn.style.setProperty('--foot', `${foot ? foot.offsetHeight : 0}px`);
const show = () => btn.classList.toggle('is-shown', scrollY > Math.min(400, innerHeight * 0.6));
place(); show();
addEventListener('scroll', show, { passive: true });
addEventListener('resize', () => { place(); show(); });

btn.addEventListener('click', () => {
  const smooth = !matchMedia('(prefers-reduced-motion: reduce)').matches;
  scrollTo({ top: 0, behavior: smooth ? 'smooth' : 'auto' });
  btn.blur();
});
