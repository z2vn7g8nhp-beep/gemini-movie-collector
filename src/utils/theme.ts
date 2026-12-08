export type ThemeMode = 'light' | 'dark';
export type ThemeSkin = 'dawn' | 'starlight' | 'vintage' | 'cyanotype';

export const THEME_STORAGE_KEY = 'cinearchive.theme.v1';
export const THEME_SKIN_STORAGE_KEY = 'cinearchive.skin.v1';
export const LIGHT_THEME_COLOR = '#FFFBFD';
export const DARK_THEME_COLOR = '#19122A';

export interface ThemeSkinMeta {
  id: ThemeSkin;
  name: string;
  subtitle: string;
  mode: ThemeMode;
  themeColor: string;
  swatches: [string, string, string, string];
}

export const THEME_SKINS: ThemeSkinMeta[] = [
  {
    id: 'dawn',
    name: '晨曦樱粉',
    subtitle: '珍珠樱雾 · 香槟烫金',
    mode: 'light',
    themeColor: '#FFFBFD',
    swatches: ['#FDF8FC', '#FFFBFD', '#C25686', '#D4A54B'],
  },
  {
    id: 'starlight',
    name: '星夜暗房',
    subtitle: '暮紫星穹 · 鎏金徽章',
    mode: 'dark',
    themeColor: '#19122A',
    swatches: ['#161024', '#231C34', '#F4A6CE', '#F6D88C'],
  },
  {
    id: 'vintage',
    name: '复古胶片',
    subtitle: '暖棕牛皮纸 · 琥珀铜箔',
    mode: 'light',
    themeColor: '#FBF6EC',
    swatches: ['#F6EFE2', '#FFFDF7', '#A4532E', '#C48A3B'],
  },
  {
    id: 'cyanotype',
    name: '蓝晒氰版',
    subtitle: '普鲁士靛蓝 · 银盐画册',
    mode: 'dark',
    themeColor: '#0E1B30',
    swatches: ['#0C1729', '#152540', '#7AB8F5', '#D6E6FA'],
  },
];

export function normalizeThemeMode(value: unknown): ThemeMode | null {
  if (value === 'dark' || value === 'light') {
    return value;
  }
  return null;
}

export function normalizeThemeSkin(value: unknown): ThemeSkin | null {
  if (
    value === 'dawn' ||
    value === 'starlight' ||
    value === 'vintage' ||
    value === 'cyanotype'
  ) {
    return value;
  }
  return null;
}

export function getSkinMeta(skin: ThemeSkin): ThemeSkinMeta {
  return THEME_SKINS.find((s) => s.id === skin) ?? THEME_SKINS[0];
}

export function isSkinDark(skin: ThemeSkin): boolean {
  return getSkinMeta(skin).mode === 'dark';
}

export function resolveInitialTheme(
  storedValue: string | null | undefined,
  prefersDark = false
): ThemeMode {
  const normalized = normalizeThemeMode(storedValue);
  if (normalized) return normalized;
  return prefersDark ? 'dark' : 'light';
}

export function resolveInitialSkin(
  storedSkin: string | null | undefined,
  storedTheme: string | null | undefined,
  prefersDark = false
): ThemeSkin {
  const normalizedSkin = normalizeThemeSkin(storedSkin);
  if (normalizedSkin) return normalizedSkin;
  const mode = resolveInitialTheme(storedTheme, prefersDark);
  return mode === 'dark' ? 'starlight' : 'dawn';
}

export function toggleThemeMode(current: ThemeMode): ThemeMode {
  return current === 'dark' ? 'light' : 'dark';
}

export function toggleThemeSkin(current: ThemeSkin): ThemeSkin {
  if (current === 'dawn') return 'starlight';
  if (current === 'starlight') return 'dawn';
  if (current === 'vintage') return 'cyanotype';
  return 'vintage';
}

export function loadSavedTheme(): ThemeMode {
  if (typeof window === 'undefined') return 'light';
  let stored: string | null = null;
  try {
    stored = window.localStorage.getItem(THEME_STORAGE_KEY);
  } catch {
    stored = null;
  }
  const prefersDark =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-color-scheme: dark)').matches;
  return resolveInitialTheme(stored, prefersDark);
}

export function loadSavedSkin(): ThemeSkin {
  if (typeof window === 'undefined') return 'dawn';
  let storedSkin: string | null = null;
  let storedTheme: string | null = null;
  try {
    storedSkin = window.localStorage.getItem(THEME_SKIN_STORAGE_KEY);
    storedTheme = window.localStorage.getItem(THEME_STORAGE_KEY);
  } catch {
    storedSkin = null;
    storedTheme = null;
  }
  const prefersDark =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-color-scheme: dark)').matches;
  return resolveInitialSkin(storedSkin, storedTheme, prefersDark);
}

export function saveThemePreference(theme: ThemeMode): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // Ignore storage quota or private-mode errors
  }
}

export function saveSkinPreference(skin: ThemeSkin): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(THEME_SKIN_STORAGE_KEY, skin);
    window.localStorage.setItem(THEME_STORAGE_KEY, getSkinMeta(skin).mode);
  } catch {
    // Ignore storage quota or private-mode errors
  }
}

export function applyThemeToDocument(theme: ThemeMode): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  const isDark = theme === 'dark';
  root.classList.toggle('dark', isDark);
  root.style.colorScheme = theme;

  const metaThemeColor = document.querySelector('meta[name="theme-color"]');
  if (metaThemeColor) {
    metaThemeColor.setAttribute(
      'content',
      isDark ? DARK_THEME_COLOR : LIGHT_THEME_COLOR
    );
  }
}

export function applySkinToDocument(skin: ThemeSkin): void {
  if (typeof document === 'undefined') return;
  const meta = getSkinMeta(skin);
  const root = document.documentElement;
  const isDark = meta.mode === 'dark';
  root.classList.toggle('dark', isDark);
  root.dataset.skin = skin;
  root.style.colorScheme = meta.mode;

  const metaThemeColor = document.querySelector('meta[name="theme-color"]');
  if (metaThemeColor) {
    metaThemeColor.setAttribute('content', meta.themeColor);
  }
}
