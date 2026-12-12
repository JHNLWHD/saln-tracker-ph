/**
 * Design tokens from the BetterGov.ph design system: https://bettergov.ph/design
 * Values and names match https://github.com/bettergovph/bettergov (src/index.css) so markup can move between the two.
 * MIT License, Copyright (c) 2025-2026 BetterGov.ph contributors.
 */
export const colors = {
  ink: '#0c1b33',
  'ink-2': '#2b3a55',
  'ink-3': '#252629',
  rule: '#dbe3ef',
  'rule-strong': '#9fb2cc',
  paper: '#ffffff',
  'paper-2': '#f4f7fc',
  navy: '#0b4fd9',
  'navy-2': '#0a44bd',
  'navy-ink': '#08286e',
  'navy-tint': '#e8efff',
  /** BetterGov's `error-600`. */
  error: '#b42525',
} as const;

const system = ['ui-sans-serif', 'system-ui', '-apple-system', 'BlinkMacSystemFont', '"Segoe UI"', 'sans-serif'];

/** `serif-ed` is BetterGov's name for the display face. It is not a serif. */
export const fonts = {
  'serif-ed': ['"Figtree Variable"', ...system],
  'sans-ed': ['"Inter Variable"', ...system],
  'mono-ed': ['"JetBrains Mono Variable"', 'ui-monospace', 'Menlo', 'monospace'],
};
