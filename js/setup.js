const COPIED_MS = 1500;
const SCROLL_OFFSET = 80;

document.documentElement.classList.add('js');

const groups = [...document.querySelectorAll('[data-tabs]')].map((list) => {
  const tabs = [...list.querySelectorAll('[role="tab"]')];
  return { list, tabs, ids: tabs.map((t) => t.getAttribute('aria-controls')) };
});

function select(group, id, { focus = false } = {}) {
  group.tabs.forEach((tab) => {
    const on = tab.getAttribute('aria-controls') === id;
    tab.setAttribute('aria-selected', String(on));
    tab.tabIndex = on ? 0 : -1;
    document.getElementById(tab.getAttribute('aria-controls')).hidden = !on;
    if (on && focus) tab.focus();
  });
}

function show(id, { scroll = false } = {}) {
  const target = document.getElementById(id);
  if (!target) return;
  for (const group of groups) {
    const owner = group.ids.find((panelId) => document.getElementById(panelId).contains(target));
    if (owner) select(group, owner);
  }
  if (scroll) {
    const anchor = groups.find((g) => g.ids.includes(id))?.list || target;
    scrollTo({ top: anchor.getBoundingClientRect().top + scrollY - SCROLL_OFFSET, behavior: 'smooth' });
  }
}

for (const group of groups) {
  select(group, group.ids[0]);
  group.tabs.forEach((tab, i) => {
    tab.addEventListener('click', (e) => {
      e.preventDefault();
      const id = tab.getAttribute('aria-controls');
      show(id);
      history.replaceState(null, '', `#${id}`);
    });
    tab.addEventListener('keydown', (e) => {
      const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
      if (!step) return;
      e.preventDefault();
      const next = group.tabs[(i + step + group.tabs.length) % group.tabs.length];
      select(group, next.getAttribute('aria-controls'), { focus: true });
      history.replaceState(null, '', `#${next.getAttribute('aria-controls')}`);
    });
  });
}

const fromHash = () => {
  const id = decodeURIComponent(location.hash.slice(1));
  if (id) show(id, { scroll: true });
};
document.addEventListener('click', (e) => {
  const link = e.target.closest('a[href^="#"]');
  if (!link || link.getAttribute('role') === 'tab') return;
  const id = link.getAttribute('href').slice(1);
  if (!groups.some((g) => g.ids.includes(id))) return;
  e.preventDefault();
  history.pushState(null, '', `#${id}`);
  show(id, { scroll: true });
});
addEventListener('hashchange', fromHash);
fromHash();

document.querySelectorAll('.code').forEach((block) => {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'copy';
  button.textContent = 'Copy';
  button.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(block.querySelector('code').textContent);
      button.textContent = 'Copied';
    } catch {
      button.textContent = 'Select and copy';
    }
    setTimeout(() => { button.textContent = 'Copy'; }, COPIED_MS);
  });
  block.append(button);
});
