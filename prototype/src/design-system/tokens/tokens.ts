/**
 * Typed mirror of tokens.css for places CSS variables can't reach
 * (SVG geometry, canvas-rendered tray icons, Rust-side toast colours).
 * Values are Mawaqeet's final THEMES / RAMP / RING / OK constants.
 */
export type ThemeName = 'light' | 'dark';

export const themes = {
  light: {
    canvas: '#D9DEE6', card: '#FFFFFF', line: '#E1E1EC', line2: '#EEF0F5',
    fg1: '#1A1B28', fg2: '#54566C', fg3: '#6C6E85', faint: '#9AA0B4',
    hover: '#F3F3FA', sub: '#F6F7FA', seg: '#FFFFFF', track: '#E6E9EF', btnBorder: '#C9CCDA',
    acc: '#1F5FA8', accBg: '#E5F0FC', onAcc: '#FFFFFF',
    okFg: '#107C41', okBg: '#E3F3EA', okOn: '#FFFFFF',
    rose: '#B4466E', roseBg: '#FBEAF1', live: '#D0505E',
    tb: '#F3F3F3', tbFg: '#1A1A1A', tbSub: '#5F5F5F',
  },
  dark: {
    canvas: '#0A0D12', card: '#171C25', line: '#29303C', line2: '#232A36',
    fg1: '#ECEFF4', fg2: '#A3ABB8', fg3: '#858E9C', faint: '#5B6474',
    hover: '#1F2530', sub: '#1C222D', seg: '#2A3241', track: '#262E3B', btnBorder: '#3A4352',
    acc: '#8CC4FF', accBg: '#16304D', onAcc: '#0C1A2B',
    okFg: '#6CCB8F', okBg: '#163626', okOn: '#0B1F14',
    rose: '#F2A7C3', roseBg: '#3A1F2C', live: '#F2919B',
    tb: '#1C1C1C', tbFg: '#FFFFFF', tbSub: '#BDBDBD',
  },
} as const;

/** Intensity ramp, index 0 = none … 4 = most. (Mawaqeet RAMP reversed.) */
export const ramp = {
  light: ['#E6E9EF', '#C9DEF5', '#8DB9E8', '#4D8BCF', '#1F5FA8'],
  dark: ['#262E3B', '#24476E', '#3C6FA3', '#5E9BD8', '#8CC4FF'],
} as const;

export const ring = {
  light: { base: '#E6E9EF', pass: '#1A4A80', hover: '#143A66' },
  dark: { base: '#262E3B', pass: '#1B3D63', hover: '#24507F' },
} as const;
