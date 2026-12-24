// Run before the stylesheets. Only an explicit choice overrides the OS.
(() => {
  const key = 'probnaya:theme';
  const system = matchMedia('(prefers-color-scheme: dark)');
  const root = document.documentElement;
  const controls = [];
  let choice = 'system';

  function apply() {
    const theme = choice === 'system' ? (system.matches ? 'dark' : 'light') : choice;
    for (const select of controls) {
      select.value = choice;
      select.title = 'Theme · ' + select.selectedOptions[0].text;
    }
    if (root.dataset.theme === theme) return;
    root.dataset.theme = theme;
    window.dispatchEvent(new Event('probnaya:theme'));
  }

  function restore() {
    try {
      const saved = localStorage.getItem(key);
      choice = saved === 'light' || saved === 'dark' ? saved : 'system';
    } catch { /* Keep this page's choice when storage is disabled. */ }
    apply();
  }

  restore();
  system.addEventListener('change', apply);
  window.addEventListener('storage', event => {
    if (event.key === key || event.key === null) restore();
  });
  window.addEventListener('pageshow', event => {
    if (event.persisted) restore();
  });

  document.addEventListener('DOMContentLoaded', () => {
    for (const slot of document.querySelectorAll('.theme-picker')) {
      const select = document.createElement('select');
      select.setAttribute('aria-label', 'Theme');
      select.add(new Option('System', 'system'));
      select.add(new Option('Light', 'light'));
      select.add(new Option('Dark', 'dark'));
      select.addEventListener('change', () => {
        choice = select.value;
        try {
          if (choice === 'system') localStorage.removeItem(key);
          else localStorage.setItem(key, choice);
        } catch { /* Switching still works on this page. */ }
        apply();
      });
      controls.push(select);
      slot.append(select);
    }
    apply();
  });
})();
