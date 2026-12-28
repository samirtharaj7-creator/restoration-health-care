const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

// Nav: solid background once the hero scrolls away, mobile menu toggle
const nav = document.getElementById('nav');
const toggle = nav.querySelector('.nav-toggle');
const onScroll = () => nav.classList.toggle('is-scrolled', scrollY > 40);
addEventListener('scroll', onScroll, { passive: true });
onScroll();

function setMenu(open) {
  nav.classList.toggle('menu-open', open);
  toggle.setAttribute('aria-expanded', String(open));
  toggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
  document.body.style.overflow = open ? 'hidden' : '';
}
toggle.addEventListener('click', () => setMenu(!nav.classList.contains('menu-open')));
nav.querySelectorAll('.nav-links a').forEach(a => a.addEventListener('click', () => setMenu(false)));
addEventListener('keydown', e => { if (e.key === 'Escape') setMenu(false); });

// Hero carousel (home page only)
const SLIDE_MS = 8000;
const slides = [...document.querySelectorAll('.hero-slide')];
const heroImgs = [...document.querySelectorAll('.hero-img')];
const tabs = [...document.querySelectorAll('.hero-tabs button')];
const tabList = document.querySelector('.hero-tabs');
let current = 0;
let timer;
if (tabList) initCarousel();

function initCarousel() {
  tabList.style.setProperty('--slide-ms', SLIDE_MS + 'ms');
  tabs.forEach(t => t.addEventListener('click', () => { stop(); show(+t.dataset.go); }));
  if (reduceMotion) return;
  tabList.classList.add('is-playing');
  timer = setInterval(() => {
    if (document.hidden) return;
    show(current + 1);
    // restart the progress-bar animation
    tabList.classList.remove('is-playing');
    void tabList.offsetWidth;
    tabList.classList.add('is-playing');
  }, SLIDE_MS);
  document.querySelector('.hero-slides').addEventListener('focusin', stop, { once: true });
}
function show(i) {
  current = (i + slides.length) % slides.length;
  slides.forEach((s, n) => {
    const on = n === current;
    s.classList.toggle('is-active', on);
    s.setAttribute('aria-hidden', String(!on));
    s.inert = !on;
  });
  tabs.forEach((t, n) => t.setAttribute('aria-selected', String(n === current)));
  heroImgs.forEach(img => img.classList.toggle('is-active', +img.dataset.slide === current));
}
function stop() {
  clearInterval(timer);
  tabList.classList.remove('is-playing');
}

// Scroll reveals
const reveals = document.querySelectorAll('.reveal');
if (!reduceMotion && 'IntersectionObserver' in window) {
  document.documentElement.classList.add('motion');
  const io = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (!entry.isIntersecting) return;
      entry.target.classList.add('in');
      io.unobserve(entry.target);
    });
  }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
  reveals.forEach(el => {
    const siblings = [...el.parentElement.children].filter(c => c.classList.contains('reveal'));
    el.style.setProperty('--d', `${Math.min(siblings.indexOf(el), 5) * 80}ms`);
    io.observe(el);
  });
}

// Signup forms: any link with data-form opens its form right where the visitor is.
// Without JavaScript the link goes to the form's own page.
const FORMS = {
  join: { title: 'Join free', text: 'Get our free webinars, classes, and resources. It takes less than a minute.', height: 390, thanks: "Welcome! We'll email you about our upcoming free webinars and classes." },
  consult: { title: 'Book a free consultation', text: "Tell us how to reach you, and we'll contact you to set a time.", height: 600, thanks: "Thank you. We have your request, and we'll contact you to set a time." },
  member: { title: 'Ask about membership', text: "Tell us how to reach you, and we'll answer your questions.", height: 600, thanks: "Thank you. We have your question, and we'll contact you soon.", query: { help_with: "I'd like to know more about the Longevity Membership." } },
  privacy: { title: 'Privacy request', text: 'Tell us what you would like us to do: show, correct, or delete your details, or stop contacting you.', height: 600, thanks: "Thank you. We have your request, and we'll contact you about it.", query: { help_with: 'Privacy request: ' } },
};
const PRIVACY_URL = new URL('privacy.html', document.currentScript.src).href;
const formDialogs = {};

function buildFormDialog(key, link) {
  const { title, text, height, query } = FORMS[key];
  const id = link.href.split('/').pop();
  const dialog = document.createElement('dialog');
  dialog.className = 'form-dialog';
  dialog.setAttribute('aria-labelledby', `form-title-${key}`);
  dialog.innerHTML = `
    <div class="form-dialog-body">
      <button type="button" class="form-dialog-close" aria-label="Close"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button>
      <h2 id="form-title-${key}">${title}</h2>
      <p>${text}</p>
      <p class="form-loading" role="status">Loading the form…</p>
    </div>`;
  const frame = document.createElement('iframe');
  frame.id = `inline-${id}-${key}`;
  frame.title = `${title} form`;
  frame.style.height = `${height}px`;
  frame.style.minHeight = `${height}px`;
  frame.dataset.thanks = FORMS[key].thanks;
  Object.entries({ layout: "{'id':'INLINE'}", triggerType: 'alwaysShow', activationType: 'alwaysActivated', deactivationType: 'neverDeactivate', formName: title, height, layoutIframeId: frame.id, formId: id })
    .forEach(([name, value]) => { frame.dataset[name] = value; });
  frame.addEventListener('load', () => dialog.querySelector('.form-loading')?.remove(), { once: true });
  frame.src = link.href + (query ? '?' + new URLSearchParams(query).toString().replace(/\+/g, '%20') : '');
  dialog.firstElementChild.append(frame);
  if (key !== 'privacy') frame.insertAdjacentHTML('afterend', `<p class="form-note">See how we handle your details in our <a href="${PRIVACY_URL}" target="_blank">privacy policy</a>.</p>`);
  // The embed shrinks a hidden form to nothing, so remember its height for the next opening
  let openHeight = frame.style.height;
  dialog.addEventListener('close', () => { if (parseInt(frame.style.height) > 100) openHeight = frame.style.height; });
  dialog.restoreHeight = () => { frame.style.height = openHeight; };
  dialog.addEventListener('click', e => {
    if (e.target === dialog || e.target.closest('.form-dialog-close')) dialog.close();
  });
  // Once a form is sent, the next opening starts with a fresh one
  dialog.addEventListener('close', () => {
    if (!dialog.querySelector('.is-sent')) return;
    dialog.remove();
    delete formDialogs[key];
  });
  document.body.append(dialog);
  if (!document.querySelector('script[src*="form_embed.js"]')) {
    const script = document.createElement('script');
    script.src = 'https://link.msgsndr.com/js/form_embed.js';
    document.body.append(script);
  }
  return dialog;
}

document.querySelectorAll('[data-form]').forEach(link => link.addEventListener('click', e => {
  if (e.metaKey || e.ctrlKey || e.shiftKey || !window.HTMLDialogElement) return;
  e.preventDefault();
  const key = link.dataset.form;
  formDialogs[key] ??= buildFormDialog(key, link);
  formDialogs[key].restoreHeight();
  formDialogs[key].showModal();
}));

// The form tells the page once an entry is saved. Its frame would stay as tall as
// the empty form, so put a short thank-you in its place.
addEventListener('message', e => {
  if (e.origin !== 'https://api.leadconnectorhq.com' || !Array.isArray(e.data)) return;
  if (e.data[0] !== 'set-sticky-contacts' || e.data[1] !== '_ud') return;
  const frame = [...document.querySelectorAll('iframe[data-thanks]')].find(f => f.contentWindow === e.source);
  const box = frame?.closest('.interest-form, .form-dialog-body');
  if (!box || box.classList.contains('is-sent')) return;
  const thanks = document.createElement('p');
  thanks.className = 'form-thanks';
  thanks.tabIndex = -1;
  thanks.textContent = frame.dataset.thanks;
  box.append(thanks);
  box.classList.add('is-sent');
  thanks.focus({ preventScroll: true });
  if (!box.closest('dialog')) box.scrollIntoView({ block: 'center', behavior: reduceMotion ? 'auto' : 'smooth' });
});
