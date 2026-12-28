// Runs at the top of <body>, before anything is painted, so the page never flashes one
// theme and then switches to another.
const THEMES = ['cute', 'glass', 'casino', 'cyberpunk'];

// Only this theme needs them, and the Chinese one comes with a sizeable stylesheet.
function loadThemeFonts(theme, onLoad = null) {
  if (theme !== 'cute' || document.getElementById('cuteFonts')) {
    if (onLoad) onLoad();
    return;
  }
  const link = document.createElement('link');
  link.id = 'cuteFonts';
  link.rel = 'stylesheet';
  link.href = 'https://fonts.googleapis.com/css2?family=Fredoka:wght@400;500;600;700&family=Huninn&display=swap';
  link.onload = onLoad;
  document.head.appendChild(link);
}

// The strip around the page: the status bar on phones, the title bar once installed.
const THEME_BAR = { cute: '#fff6ea', glass: '#89f7fe', casino: '#1a0000', cyberpunk: '#05050f' };

function setThemeBar(theme) {
  document.querySelector('meta[name="theme-color"]').content = THEME_BAR[theme];
}

(() => {
  let theme = null;
  try {
    theme = localStorage.getItem('wheelTheme');
    if (!THEMES.includes(theme)) {
      // The theme used to be saved only when somebody changed it, so having none does not
      // mean they are new. Anything else saved here means they already know the page as
      // Glassmorphism, and it stays that way.
      const returning = ['wheelOptions', 'wheelGroups', 'wheelMode', 'wheelMuted']
        .some(key => localStorage.getItem(key) !== null);
      theme = returning ? 'glass' : 'cute';
      localStorage.setItem('wheelTheme', theme);
    }
  } catch (err) { /* storage is blocked */ }
  document.body.dataset.theme = theme || 'cute';
  loadThemeFonts(document.body.dataset.theme);
  setThemeBar(document.body.dataset.theme);
})();
