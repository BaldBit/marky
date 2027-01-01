import { expect, test } from 'vitest';

import { getColors, isGradient, isThemeName, THEME_NAMES } from './themes';

const toChannels = (hex: string) => [1, 3, 5].map((start) => parseInt(hex.slice(start, start + 2), 16));

const getLuminance = (channels: number[]) => {
  const [r, g, b] = channels.map((channel) => {
    const value = channel / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

/** The contrast of two colors, where the text can be see-through. */
const getContrast = (text: string, background: string, opacity = 1) => {
  const behind = toChannels(background);
  const front = toChannels(text).map((channel, index) => channel * opacity + behind[index] * (1 - opacity));
  const [dark, light] = [getLuminance(front), getLuminance(behind)].sort((a, b) => a - b);
  return (light + 0.05) / (dark + 0.05);
};

test('there are five gradients and five solid colors', () => {
  expect(THEME_NAMES.filter(isGradient)).toHaveLength(5);
  expect(THEME_NAMES.filter((name) => !isGradient(name))).toHaveLength(5);
});

test('only the names of themes are themes', () => {
  expect(isThemeName('teal')).toBe(true);
  for (const value of ['constructor', 'neon', '', null, 1]) expect(isThemeName(value)).toBe(false);
});

test.each(THEME_NAMES.flatMap((name) => [false, true].map((isDark) => [name, isDark ? 'dark' : 'light'] as const)))(
  'text can be read in %s, %s',
  (name, mode) => {
    const { stops, accent, onAccent, paper, raised, soft, text, mutedText } = getColors(name, mode === 'dark');
    // The sidebar has text that is a little see-through.
    for (const stop of stops) expect(getContrast('#ffffff', stop, 0.8)).toBeGreaterThan(4.5);
    expect(getContrast(onAccent, accent)).toBeGreaterThan(4.5);
    for (const background of [paper, raised, soft]) {
      for (const color of [accent, text, mutedText]) expect(getContrast(color, background)).toBeGreaterThan(4.5);
    }
  }
);
