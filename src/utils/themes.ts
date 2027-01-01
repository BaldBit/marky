/** What can be around the page: the colors from top to bottom, and the accent on a light and on a dark page. */
export const THEMES = {
  aurora: { label: 'Aurora', frame: ['#06504a', '#1c4a80', '#4f2a86'], accent: ['#0e7080', '#6cc7d6'] },
  sunset: { label: 'Sunset', frame: ['#4a1f66', '#8c2a55', '#96401c'], accent: ['#b5344e', '#f79aa5'] },
  ocean: { label: 'Ocean', frame: ['#0c2f66', '#0b5072', '#00635e'], accent: ['#0b67a3', '#7cc4f0'] },
  meadow: { label: 'Meadow', frame: ['#0f4a3a', '#2c5a28', '#5a5812'], accent: ['#2f7a3f', '#8fcf98'] },
  berry: { label: 'Berry', frame: ['#27286e', '#5f2478', '#8f2259'], accent: ['#a02c80', '#f09bd0'] },
  teal: { label: 'Teal', frame: ['#004d40'], accent: ['#00796b', '#4db6ac'] },
  navy: { label: 'Navy', frame: ['#17335f'], accent: ['#1f5fb8', '#82b1f5'] },
  plum: { label: 'Plum', frame: ['#4a1f55'], accent: ['#8e3ba3', '#d49be3'] },
  brick: { label: 'Brick', frame: ['#6b2a1a'], accent: ['#b04020', '#f0a184'] },
  graphite: { label: 'Graphite', frame: ['#2d3338'], accent: ['#4a5a68', '#a9b9c7'] },
} as const;

export type ThemeName = keyof typeof THEMES;

export const THEME_NAMES = Object.keys(THEMES) as ThemeName[];
export const DEFAULT_THEME: ThemeName = 'teal';

export const isThemeName = (value: unknown): value is ThemeName => THEME_NAMES.includes(value as ThemeName);
export const isGradient = (name: ThemeName) => THEMES[name].frame.length > 1;

/** Puts some of one color into another. Both are written with six digits. */
const mix = (color: string, base: string, percent: number) => {
  const toChannels = (hex: string) => [1, 3, 5].map((start) => parseInt(hex.slice(start, start + 2), 16));
  const others = toChannels(base);
  return `#${toChannels(color)
    .map((channel, index) => Math.round((channel * percent + others[index] * (100 - percent)) / 100))
    .map((channel) => channel.toString(16).padStart(2, '0'))
    .join('')}`;
};

/** All colors of a theme. The neutral ones have a little of the accent in them. */
export const getColors = (name: ThemeName, isDark: boolean) => {
  const { frame, accent: accents } = THEMES[name];
  const accent = accents[isDark ? 1 : 0];
  const stops = frame.map((color) => (isDark ? mix(color, '#000000', 66) : color));

  return {
    name,
    isDark,
    stops,
    /** The background of the frame, which can be a gradient. */
    frame: stops.length > 1 ? `linear-gradient(${stops.join(', ')})` : stops[0],
    /** The frame where only one color is possible. It is the one at the top, next to the bars of the browser. */
    frameColor: stops[0],
    accent,
    accentDark: mix(accent, '#000000', isDark ? 85 : 70),
    /** Shows on the frame, in both modes. */
    accentLight: mix(accents[1], '#ffffff', 70),
    onAccent: isDark ? mix(accent, '#000000', 20) : '#ffffff',
    paper: isDark ? mix(accent, '#0e1311', 5) : '#ffffff',
    /** What opens above, or floats over, the page. It is a little lighter in the dark, where shadows do not show. */
    raised: isDark ? mix(accent, '#151917', 11) : '#ffffff',
    /** What is set apart on the page, such as code. */
    soft: isDark ? mix(accent, '#131714', 9) : mix(accent, '#ffffff', 5),
    text: isDark ? mix(accent, '#f4f2f1', 10) : mix(accent, '#171312', 15),
    mutedText: isDark ? mix(accent, '#aab1ae', 12) : mix(accent, '#656563', 15),
  };
};

export type ThemeColors = ReturnType<typeof getColors>;
