const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const HOVER_TILT_DEG = 6;
const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));

document.documentElement.classList.add('js');

const revealObserver = new IntersectionObserver((entries) => {
  for (const entry of entries) {
    if (!entry.isIntersecting) continue;
    entry.target.classList.add('in');
    revealObserver.unobserve(entry.target);
  }
}, { rootMargin: '0px 0px -6% 0px' });
document.querySelectorAll('[data-reveal]').forEach((el, i) => {
  const group = el.closest('[data-reveal-group]');
  if (group) el.style.setProperty('--delay', `${[...group.querySelectorAll('[data-reveal]')].indexOf(el) * 70}ms`);
  revealObserver.observe(el);
});

const progressEls = [...document.querySelectorAll('[data-scroll-progress]')];
const parallaxEls = [...document.querySelectorAll('[data-parallax]')];

function update() {
  const vh = innerHeight;
  for (const el of progressEls) {
    const rect = el.getBoundingClientRect();
    const start = vh;
    const end = vh * Number(el.dataset.scrollProgress || 0.25);
    el.style.setProperty('--p', reducedMotion.matches ? 1 : clamp((start - rect.top) / (start - end)).toFixed(4));
  }
  for (const el of parallaxEls) {
    if (reducedMotion.matches) {
      el.style.setProperty('--shift', '0px');
      continue;
    }
    const rect = el.getBoundingClientRect();
    const fromCenter = rect.top + rect.height / 2 - vh / 2;
    el.style.setProperty('--shift', `${(-fromCenter * Number(el.dataset.parallax)).toFixed(1)}px`);
  }
  const hero = document.querySelector('.hero');
  if (hero) document.documentElement.style.setProperty('--hero-out', clamp(-hero.getBoundingClientRect().top / hero.offsetHeight).toFixed(4));
}

let queued = false;
const schedule = () => {
  if (queued) return;
  queued = true;
  requestAnimationFrame(() => {
    queued = false;
    update();
  });
};
addEventListener('scroll', schedule, { passive: true });
addEventListener('resize', schedule);
reducedMotion.addEventListener('change', schedule);
update();

document.querySelectorAll('[data-story]').forEach((story) => {
  const stage = story.querySelector('.story-stage');
  const steps = [...story.querySelectorAll('.story-step')];
  const setActive = (index) => {
    stage.dataset.active = String(index);
    steps.forEach((step, i) => step.classList.toggle('active', i === index));
    stage.querySelectorAll('.story-shot').forEach((shot, i) => {
      shot.classList.toggle('active', i === index);
      shot.classList.toggle('past', i < index);
    });
  };
  const observer = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (entry.isIntersecting) setActive(steps.indexOf(entry.target));
    }
  }, { rootMargin: '-45% 0px -45% 0px' });
  steps.forEach((step) => observer.observe(step));
  setActive(0);
});

document.querySelectorAll('[data-hover-tilt]').forEach((el) => {
  el.addEventListener('pointermove', (e) => {
    if (reducedMotion.matches || e.pointerType !== 'mouse') return;
    const rect = el.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width - 0.5;
    const y = (e.clientY - rect.top) / rect.height - 0.5;
    el.style.setProperty('--rx', `${(-y * HOVER_TILT_DEG).toFixed(2)}deg`);
    el.style.setProperty('--ry', `${(x * HOVER_TILT_DEG).toFixed(2)}deg`);
  });
  el.addEventListener('pointerleave', () => {
    el.style.setProperty('--rx', '0deg');
    el.style.setProperty('--ry', '0deg');
  });
});
