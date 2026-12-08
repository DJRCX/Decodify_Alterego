import type { Theme, ThemeName } from '@/types';

export const NEON = {
  void: 0x050712,
  panel: 0x0c1326,
  raised: 0x152340,
  border: 0x2f4d73,
  cyan: 0x38f5ff,
  magenta: 0xff4fd8,
  lime: 0xbaff5c,
  amber: 0xffb84d,
  crimson: 0xff3864,
  white: 0xf4faff,
  muted: 0x9ab4d4,
} as const;

export function hex(color: number): string {
  return `#${color.toString(16).padStart(6, '0')}`;
}

export function rgba(color: number, alpha: number): string {
  const r = (color >> 16) & 0xff;
  const g = (color >> 8) & 0xff;
  const b = color & 0xff;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

/**
 * Visual themes. A level picks one with `"theme": "cave"`.
 *
 * Colours are plain numbers so you can pass them straight to Phaser.
 * Add a theme here and it is instantly usable in any level JSON.
 */
export const THEMES: Record<ThemeName, Theme> = {
  meadow: {
    sky: 0x050816,
    skyHorizon: 0x13284a,
    hillFar: 0x0c1833,
    hillNear: 0x091124,
    cloud: 0x2a4e7c,
    accent: NEON.cyan,
    secondary: NEON.magenta,
  },
  cave: {
    sky: 0x040d14,
    skyHorizon: 0x0f323b,
    hillFar: 0x0b222b,
    hillNear: 0x07171f,
    cloud: 0x265f63,
    accent: NEON.lime,
    secondary: NEON.cyan,
  },
  dusk: {
    sky: 0x0d0516,
    skyHorizon: 0x38133d,
    hillFar: 0x1f0d2c,
    hillNear: 0x14081f,
    cloud: 0x6f3175,
    accent: NEON.magenta,
    secondary: NEON.amber,
  },
};

export function resolveTheme(name?: string): Theme {
  if (name && name in THEMES) return THEMES[name as ThemeName];
  return THEMES.meadow;
}
