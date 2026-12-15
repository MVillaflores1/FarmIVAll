import { createLightTheme, createDarkTheme } from '@fluentui/react-components';

// Brand ramp built around palay green #2E6B3F (shade 80 is the primary button colour).
const brand = {
  10: '#030a05', 20: '#0b1a0f', 30: '#112818', 40: '#16351f', 50: '#1b4226', 60: '#214f2e', 70: '#275d36', 80: '#2e6b3f',
  90: '#3c7a4c', 100: '#4d895b', 110: '#5f986b', 120: '#73a77d', 130: '#88b690', 140: '#9fc5a5', 150: '#b8d5bc', 160: '#d3e6d5',
};
const font = { fontFamilyBase: "'Public Sans Variable', 'Segoe UI', system-ui, sans-serif" };
export const lightTheme = { ...createLightTheme(brand), ...font };
export const darkTheme = { ...createDarkTheme(brand), ...font, colorBrandForeground1: brand[130], colorBrandForeground2: brand[140] };
export const MANGO = '#E8A317';
