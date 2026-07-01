(function () {
  var STORAGE_KEY = 'theme';
  var root = document.documentElement;
  var toggle = document.getElementById('theme-toggle');
  var mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');

  function resolvedTheme() {
    var explicit = root.getAttribute('data-theme');
    if (explicit === 'dark' || explicit === 'light') return explicit;
    return mediaQuery.matches ? 'dark' : 'light';
  }

  function updateToggleUI() {
    if (!toggle) return;
    var theme = resolvedTheme();
    var isDark = theme === 'dark';
    toggle.setAttribute('aria-pressed', String(isDark));
    var icon = toggle.querySelector('.theme-toggle-icon');
    if (icon) icon.textContent = isDark ? '☀️' : '🌙';
  }

  function setTheme(theme) {
    root.setAttribute('data-theme', theme);
    try {
      localStorage.setItem(STORAGE_KEY, theme);
    } catch (e) {}
    updateToggleUI();
  }

  if (toggle) {
    toggle.addEventListener('click', function () {
      setTheme(resolvedTheme() === 'dark' ? 'light' : 'dark');
    });
  }

  mediaQuery.addEventListener('change', function () {
    var hasManualOverride = (function () {
      try {
        return localStorage.getItem(STORAGE_KEY) !== null;
      } catch (e) {
        return false;
      }
    })();
    if (!hasManualOverride) updateToggleUI();
  });

  updateToggleUI();
})();
