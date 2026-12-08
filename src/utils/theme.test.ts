import test from 'node:test';
import assert from 'node:assert/strict';
import {
  THEME_SKIN_STORAGE_KEY,
  THEME_SKINS,
  DARK_THEME_COLOR,
  LIGHT_THEME_COLOR,
  THEME_STORAGE_KEY,
  isSkinDark,
  normalizeThemeMode,
  normalizeThemeSkin,
  resolveInitialSkin,
  resolveInitialTheme,
  toggleThemeMode,
  toggleThemeSkin,
} from './theme';

test('normalizeThemeMode accepts only valid light/dark values', () => {
  assert.equal(normalizeThemeMode('light'), 'light');
  assert.equal(normalizeThemeMode('dark'), 'dark');
  assert.equal(normalizeThemeMode('system'), null);
  assert.equal(normalizeThemeMode(''), null);
  assert.equal(normalizeThemeMode(null), null);
  assert.equal(normalizeThemeMode(undefined), null);
  assert.equal(normalizeThemeMode(42), null);
});

test('resolveInitialTheme prioritizes saved preference over system media query', () => {
  assert.equal(resolveInitialTheme('dark', false), 'dark');
  assert.equal(resolveInitialTheme('light', true), 'light');
  assert.equal(resolveInitialTheme(null, true), 'dark');
  assert.equal(resolveInitialTheme(null, false), 'light');
  assert.equal(resolveInitialTheme('invalid', true), 'dark');
  assert.equal(resolveInitialTheme(undefined, false), 'light');
});

test('toggleThemeMode flips cleanly between light and dark', () => {
  assert.equal(toggleThemeMode('light'), 'dark');
  assert.equal(toggleThemeMode('dark'), 'light');
});

test('theme constants remain stable for storage and browser chrome', () => {
  assert.equal(THEME_STORAGE_KEY, 'cinearchive.theme.v1');
  assert.equal(THEME_SKIN_STORAGE_KEY, 'cinearchive.skin.v1');
  assert.equal(LIGHT_THEME_COLOR, '#FFFBFD');
  assert.equal(DARK_THEME_COLOR, '#19122A');
});

test('archival binding skins resolve, toggle, and map dark mode accurately', () => {
  assert.equal(THEME_SKINS.length, 4);
  assert.equal(normalizeThemeSkin('vintage'), 'vintage');
  assert.equal(normalizeThemeSkin('cyanotype'), 'cyanotype');
  assert.equal(normalizeThemeSkin('unknown'), null);
  assert.equal(isSkinDark('dawn'), false);
  assert.equal(isSkinDark('vintage'), false);
  assert.equal(isSkinDark('starlight'), true);
  assert.equal(isSkinDark('cyanotype'), true);
  assert.equal(resolveInitialSkin('vintage', 'dark', true), 'vintage');
  assert.equal(resolveInitialSkin(null, 'dark', false), 'starlight');
  assert.equal(resolveInitialSkin(null, null, false), 'dawn');
  assert.equal(toggleThemeSkin('dawn'), 'starlight');
  assert.equal(toggleThemeSkin('vintage'), 'cyanotype');
  assert.equal(toggleThemeSkin('cyanotype'), 'vintage');
});
