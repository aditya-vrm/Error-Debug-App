import { Platform } from 'react-native';

/**
 * Theme & Color System for Bug Root Cause Predictor
 * Aligned with the Stitch "Utilitarian Braun-Linear Hybrid" design system.
 */

export interface ThemeColors {
  background: string;
  surface: string;
  surfaceVariant: string;
  surfaceContainer: string;
  surfaceContainerHigh: string;
  surfaceContainerLowest: string;
  surfaceBorder: string;
  surfaceBorderFocused: string;
  
  primary: string;
  primaryLight: string;
  primaryDark: string;
  primaryForeground: string;

  secondary: string;
  secondaryLight: string;
  secondaryForeground: string;

  tertiary: string;
  tertiaryBg: string;

  text: string;
  textSecondary: string;
  textMuted: string;

  // Status & Severity Colors
  critical: string;
  criticalBg: string;
  criticalBorder: string;

  warning: string;
  warningBg: string;
  warningBorder: string;

  success: string;
  successBg: string;
  successBorder: string;

  info: string;
  infoBg: string;
  infoBorder: string;

  codeBackground: string;
  codeText: string;
  codeKeyword: string;
  codeLineNumber: string;

  badgeBackground: string;
  badgeText: string;

  keycapLip: string;
}

export const DarkThemeColors: ThemeColors = {
  background: '#131312',
  surface: '#1E1E1C',
  surfaceVariant: '#2A2A29',
  surfaceContainer: '#20201E',
  surfaceContainerHigh: '#2A2A29',
  surfaceContainerLowest: '#0E0E0D',
  surfaceBorder: '#2C2C29',
  surfaceBorderFocused: '#D97757',

  // Primary Terracotta
  primary: '#D97757',
  primaryLight: '#FFB59E',
  primaryDark: '#93462A',
  primaryForeground: '#141413',

  secondary: '#C7C6C2',
  secondaryLight: '#EDEDEC',
  secondaryForeground: '#141413',

  // Mint / Teal
  tertiary: '#5EDAC7',
  tertiaryBg: 'rgba(94, 218, 199, 0.12)',

  text: '#EDEDEC',
  textSecondary: '#C7C6C2',
  textMuted: '#888884',

  critical: '#E5484D',
  criticalBg: 'rgba(229, 72, 77, 0.15)',
  criticalBorder: 'rgba(229, 72, 77, 0.4)',

  warning: '#D97757',
  warningBg: 'rgba(217, 119, 87, 0.15)',
  warningBorder: 'rgba(217, 119, 87, 0.4)',

  success: '#5EDAC7',
  successBg: 'rgba(94, 218, 199, 0.15)',
  successBorder: 'rgba(94, 218, 199, 0.4)',

  info: '#7DF7E3',
  infoBg: 'rgba(125, 247, 227, 0.15)',
  infoBorder: 'rgba(125, 247, 227, 0.4)',

  codeBackground: '#0E0E0D',
  codeText: '#EDEDEC',
  codeKeyword: '#D97757',
  codeLineNumber: '#55433D',

  badgeBackground: '#20201E',
  badgeText: '#D97757',

  keycapLip: '#93462A',
};

export const LightThemeColors: ThemeColors = {
  background: '#F5F4F0',
  surface: '#FFFFFF',
  surfaceVariant: '#EBE9E1',
  surfaceContainer: '#F0EFEA',
  surfaceContainerHigh: '#E5E3DC',
  surfaceContainerLowest: '#FAF9F6',
  surfaceBorder: '#DCDAD1',
  surfaceBorderFocused: '#D97757',

  primary: '#D97757',
  primaryLight: '#B8583B',
  primaryDark: '#93462A',
  primaryForeground: '#FFFFFF',

  secondary: '#4A4A46',
  secondaryLight: '#2C2C29',
  secondaryForeground: '#FFFFFF',

  tertiary: '#09A493',
  tertiaryBg: 'rgba(9, 164, 147, 0.12)',

  text: '#1C1C1A',
  textSecondary: '#464744',
  textMuted: '#7A7A76',

  critical: '#D9383E',
  criticalBg: '#FDF2F2',
  criticalBorder: '#F8B4B7',

  warning: '#D97757',
  warningBg: '#FFF7F5',
  warningBorder: '#F5C4B5',

  success: '#09A493',
  successBg: '#F0FAF8',
  successBorder: '#A3E5DC',

  info: '#0284C7',
  infoBg: '#F0F9FF',
  infoBorder: '#BAE6FD',

  codeBackground: '#1C1C1A',
  codeText: '#F5F4F0',
  codeKeyword: '#FFB59E',
  codeLineNumber: '#7A7A76',

  badgeBackground: '#F0EFEA',
  badgeText: '#D97757',

  keycapLip: '#93462A',
};

export const Spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
};

export const BorderRadius = {
  sm: 4,
  md: 6,
  lg: 8,
  xl: 12,
  full: 9999,
};

const monoFont = Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' });

export const Typography = {
  titleLarge: {
    fontSize: 22,
    fontWeight: '700' as const,
    letterSpacing: -0.4,
  },
  titleMedium: {
    fontSize: 18,
    fontWeight: '600' as const,
    letterSpacing: -0.3,
  },
  titleSmall: {
    fontSize: 15,
    fontWeight: '600' as const,
    letterSpacing: -0.2,
  },
  bodyLarge: {
    fontSize: 15,
    fontWeight: '400' as const,
    lineHeight: 22,
  },
  bodyMedium: {
    fontSize: 14,
    fontWeight: '400' as const,
    lineHeight: 20,
  },
  bodySmall: {
    fontSize: 12,
    fontWeight: '400' as const,
    lineHeight: 16,
  },
  labelLarge: {
    fontSize: 13,
    fontWeight: '600' as const,
  },
  labelMedium: {
    fontSize: 12,
    fontWeight: '600' as const,
  },
  code: {
    fontFamily: monoFont,
    fontSize: 12,
    lineHeight: 18,
  },
  monoLabel: {
    fontFamily: monoFont,
    fontSize: 11,
    fontWeight: '600' as const,
    letterSpacing: 0.5,
  },
};
