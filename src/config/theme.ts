import type { Theme, ThemeName } from '@/types';

export const NEON = {
  void: 0x070917,
  panel: 0x10182d,
  raised: 0x192844,
  border: 0x42617e,
  cyan: 0x51f7ff,
  magenta: 0xff71d9,
  lime: 0xcaff74,
  white: 0xf1f9ff,
  muted: 0xb4c8df,
} as const;

export function hex(color: number): string {
  return `#${color.toString(16).padStart(6, '0')}`;
}

/**
 * Visual themes. A level picks one with `"theme": "cave"`.
 *
 * Colours are plain numbers so you can pass them straight to Phaser.
 * Add a theme here and it is instantly usable in any level JSON.
 */
export const THEMES: Record<ThemeName, Theme> = {
  meadow: {
    sky: NEON.void,
    hillFar: 0x101930,
    hillNear: 0x111327,
    cloud: 0x355679,
    accent: NEON.cyan,
  },
  cave: {
    sky: 0x080e16,
    hillFar: 0x16252a,
    hillNear: 0x0d1a22,
    cloud: 0x426153,
    accent: NEON.lime,
  },
  dusk: {
    sky: 0x100818,
    hillFar: 0x261632,
    hillNear: 0x180f25,
    cloud: 0x76517d,
    accent: NEON.magenta,
  },
};

export function resolveTheme(name?: string): Theme {
  if (name && name in THEMES) return THEMES[name as ThemeName];
  return THEMES.meadow;
}
