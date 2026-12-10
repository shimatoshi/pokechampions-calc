// Apply appearance before first paint; keep saved preferences optional.
(() => {
  const root = document.documentElement;
  const media = matchMedia('(prefers-color-scheme: dark)');
  let preference;
  try { preference = localStorage.getItem('pokechamp-theme'); } catch {}
  const apply = theme => {
    root.dataset.theme = theme;
    document.querySelector('meta[name="theme-color"]').content = theme === 'dark' ? '#17191d' : '#ffffff';
    const button = document.getElementById('theme-toggle');
    if (button) {
      // 切り替え先のモードをアイコンで示す (ダーク中は太陽、ライト中は月)
      button.innerHTML = theme === 'dark'
        ? '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4.5"/><path d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M4.9 19.1l1.8-1.8M17.3 6.7l1.8-1.8"/></svg>'
        : '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/></svg>';
      button.title = `${theme === 'dark' ? 'ライト' : 'ダーク'}表示に切り替え`;
      button.setAttribute('aria-label', `${theme === 'dark' ? 'ライト' : 'ダーク'}モードに切り替え`);
    }
  };
  const preferred = () => preference === 'light' || preference === 'dark' ? preference : media.matches ? 'dark' : 'light';
  apply(preferred());
  media.addEventListener('change', () => apply(preferred()));
  window.addEventListener('storage', event => {
    if (event.key !== 'pokechamp-theme') return;
    preference = event.newValue;
    apply(preferred());
  });
  document.addEventListener('DOMContentLoaded', () => {
    apply(preferred());
    document.getElementById('theme-toggle').addEventListener('click', () => {
      preference = root.dataset.theme === 'dark' ? 'light' : 'dark';
      apply(preference);
      try { localStorage.setItem('pokechamp-theme', preference); } catch {}
    });
    // Existing editors use visual labels; associate them with their controls too.
    const labelControls = () => {
      document.querySelectorAll('label:not([for])').forEach(label => {
        if (label.querySelector('input, select, textarea')) return;
        const next = label.nextElementSibling;
        const control = next?.matches('input, select, textarea') ? next : next?.querySelector('input:not([type=hidden]), select, textarea');
        if (control?.id) label.htmlFor = control.id;
      });
      document.querySelectorAll('.sp-row').forEach(row => {
        const label = row.querySelector('.sp-label')?.textContent;
        const input = row.querySelector('input');
        if (input && label) input.setAttribute('aria-label', `${label}のSP配分`);
        row.querySelectorAll('.sp-btn').forEach(button => {
          const action = button.dataset.act;
          button.setAttribute('aria-label', `${label}のSPを${action === '+' ? '1増やす' : action === '-' ? '1減らす' : action + 'にする'}`);
        });
      });
      document.querySelectorAll('input[id*="-move-"]').forEach(input => {
        if (!input.getAttribute('aria-label')) input.setAttribute('aria-label', `わざ${Number(input.id.split('-').pop()) + 1}`);
      });
    };
    labelControls();
    new MutationObserver(labelControls).observe(document.body, { childList: true, subtree: true });
  });
})();
