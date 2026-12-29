export type ThemeChoice = 'auto' | 'light' | 'dark';

const KEY = 'athlete-os:theme';
const BIG = 'athlete-os:big-text';
const light = () => matchMedia('(prefers-color-scheme: light)');

export function getTheme(): ThemeChoice {
  try {
    const v = localStorage.getItem(KEY);
    return v === 'light' || v === 'dark' ? v : 'auto';
  } catch {
    return 'auto';
  }
}

export function getBigText() {
  try {
    return localStorage.getItem(BIG) === '1';
  } catch {
    return false;
  }
}

export function setBigText(on: boolean) {
  try {
    localStorage.setItem(BIG, on ? '1' : '');
  } catch {
    /* private browsing */
  }
  apply();
}

function apply() {
  document.documentElement.style.fontSize = getBigText() ? '118%' : '';
  const choice = getTheme();
  const theme = choice === 'auto' ? (light().matches ? 'light' : 'dark') : choice;
  document.documentElement.dataset.theme = theme;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'light' ? '#f5f2ec' : '#0a0d12');
}

export function setTheme(choice: ThemeChoice) {
  try {
    localStorage.setItem(KEY, choice);
  } catch {
    /* private browsing: the choice lasts until the app is closed */
  }
  apply();
}

export function watchTheme() {
  apply();
  light().addEventListener('change', apply);
}
