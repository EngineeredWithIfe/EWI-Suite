// Only marked groups participate. Leave their original cards and tables in place.
(() => {
  const prefix = 'etcc.pages.sections.v1.';
  const choices = new Map();
  function expanded(key, fallback = true) {
    if (choices.has(key)) return choices.get(key);
    try {
      const value = localStorage.getItem(prefix + key);
      return value === null ? fallback : value === 'open';
    } catch { return fallback; }
  }

  function enhance(group) {
    const key = group.dataset.etccSection;
    const heading = group.firstElementChild;
    if (!heading || heading.querySelector('button')) return;
    const content = Array.from(group.children).slice(1);
    if (group.matches('.plan-section')) {
      const cards = group.querySelectorAll(':scope > .plan-card');
      if (cards.length < 2 && !(cards.length && key === 'long-term')) return;
    } else if (content.length < 2) return;

    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'etcc-disclosure';
    const text = document.createElement('span');
    text.append(...heading.childNodes);
    button.append(text);
    button.setAttribute('aria-controls', content.map((item, index) => {
      if (!item.id) item.id = 'etcc-' + key + '-' + index;
      return item.id;
    }).join(' '));
    heading.append(button);

    function show(open) {
      button.setAttribute('aria-expanded', String(open));
      group.classList.toggle('etcc-collapsed', !open);
    }
    show(expanded(key));
    function choose(open) {
      show(open);
      remember(key, open);
    }
    handlers.set(group, choose);
    button.addEventListener('click', () => choose(button.getAttribute('aria-expanded') === 'false'));
    // Period links reveal their target without replacing the saved preference.
    if (group.id) {
      const reveal = () => { if (location.hash === '#' + group.id) show(true); };
      if (performance.getEntriesByType('navigation')[0]?.type !== 'reload') reveal();
      window.addEventListener('hashchange', reveal);
      document.querySelectorAll('nav a[href="#' + group.id + '"]').forEach(link =>
        link.addEventListener('click', () => show(true)));
    }
  }
  const nativeSelector = 'details[data-etcc-native]';
  const initialized = new WeakSet();
  const handlers = new WeakMap();

  function remember(key, open) {
    choices.set(key, open);
    try { localStorage.setItem(prefix + key, open ? 'open' : 'closed'); }
    catch { /* Use in-memory choices when storage is unavailable. */ }
  }

  function nativeSection(item) {
    if (initialized.has(item)) return;
    initialized.add(item);
    const key = item.dataset.etccNative;
    item.open = expanded(key, item.open);
    handlers.set(item, open => {
      item.open = open;
      remember(key, open);
    });
    // Attribute changes arrive before a redraw can replace a native disclosure.
    new MutationObserver(() => {
      if (!printing && item.isConnected) remember(key, item.open);
    }).observe(item, {attributes:true, attributeFilter:['open']});
  }

  function init(root) {
    // Static Pages renders these groups anew after a headline or record refresh.
    const planKeys = ['long-term', 'intraday', 'headlines', 'platforms'];
    root.querySelectorAll('#plan-output > .plan-section').forEach(group => {
      const number = group.querySelector('h3')?.textContent.match(/^([1-4])\s*·/);
      if (number) group.dataset.etccSection = planKeys[Number(number[1]) - 1];
    });
    root.querySelectorAll('#journal-output > details').forEach(item => {
      const date = item.querySelector('summary')?.textContent.match(/^\d{4}-\d{2}-\d{2}/);
      if (date) item.dataset.etccNative = 'record-' + date[0];
    });
    root.querySelectorAll('[data-etcc-section]').forEach(enhance);
    root.querySelectorAll(nativeSelector).forEach(nativeSection);
    scopes.forEach(refresh);
  }

  const scopes = [];
  function refresh(scope) {
    scope.members = Array.from(scope.root.querySelectorAll(
      '[data-etcc-section], ' + nativeSelector
    )).filter(item => handlers.has(item));
    scope.bar.hidden = scope.members.length < 2;
  }

  function mount(root, anchor, label) {
    if (!anchor) return;
    const bar = document.createElement('div');
    bar.className = 'etcc-bulk';
    bar.setAttribute('role', 'group');
    bar.setAttribute('aria-label', label + ' sections');
    const scope = {root, bar};
    scopes.push(scope);
    for (const open of [true, false]) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'btn btn-ghost btn-sm';
      button.textContent = open ? 'Expand All' : 'Collapse All';
      button.addEventListener('click', () => {
        refresh(scope);
        scope.members.forEach(item => handlers.get(item)(open));
      });
      bar.append(button);
    }
    anchor.before(bar);
  }

  // Native details need to be open during printing. Restore the exact view
  // afterwards without writing the temporary print state to preferences.
  let printing = null;
  window.addEventListener('beforeprint', () => {
    if (printing) return;
    printing = Array.from(document.querySelectorAll(nativeSelector)).filter(item => !item.open);
    printing.forEach(item => { item.open = true; });
  });
  window.addEventListener('afterprint', () => {
    printing?.forEach(item => { item.open = false; });
    printing = null;
  });

  document.addEventListener('DOMContentLoaded', () => {
    const find = selector => document.querySelector(selector);
    if (find('#tab-plan')) {
      mount(find('#tab-plan'), find('#plan-output'), 'Daily Plan');
      mount(find('#tab-journal'), find('#journal-output'), 'Report Card');
    } else {
      const anchor = find('#replays') || find('section');
      mount(document, anchor, document.title);
    }
    init(document);
    // Observe only the containers whose direct children the web edition redraws.
    for (const panel of document.querySelectorAll('#plan-output, #journal-output, #replays')) {
      new MutationObserver(() => init(panel)).observe(panel, {childList:true});
    }
  });
})();
