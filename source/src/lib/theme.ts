export type ThemeChoice = 'auto' | 'light' | 'dark';

const KEY = 'athlete-os:theme';
const BIG = 'athlete-os:big-text';
const SIZE = 'athlete-os:text-size';
const light = () => matchMedia('(prefers-color-scheme: light)');

export function getTheme(): ThemeChoice {
  try {
    const v = localStorage.getItem(KEY);
    return v === 'light' || v === 'dark' ? v : 'auto';
  } catch {
    return 'auto';
  }
}

export type TextSize = 'small' | 'medium' | 'large';
export const TEXT_SIZES: { value: TextSize; label: string }[] = [{ value: 'small', label: 'Small' }, { value: 'medium', label: 'Medium' }, { value: 'large', label: 'Large' }];
const SCALE: Record<TextSize, string> = { small: '', medium: '112.5%', large: '125%' };

export function getTextSize(): TextSize {
  try {
    const v = localStorage.getItem(SIZE);
    if (v === 'small' || v === 'medium' || v === 'large') return v;
    // The old on/off "Larger text" switch.
    return localStorage.getItem(BIG) === '1' ? 'medium' : 'small';
  } catch {
    return 'small';
  }
}

export function setTextSize(size: TextSize) {
  try {
    localStorage.setItem(SIZE, size);
  } catch {
    /* private browsing */
  }
  apply();
}

function apply() {
  document.documentElement.style.fontSize = SCALE[getTextSize()];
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
