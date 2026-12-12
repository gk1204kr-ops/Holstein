/**
 * Centralized Holstein Nutrition Design Tokens
 * Combines Holstein's green-led agricultural brand identity
 * with the warm ochre & cream dairy ERP palette from client references.
 */
export const colors = {
  // Brand Primary & Forest Gold-Bronze (from Holstein reference website & ERP)
  primary: '#1E5B32',
  primaryHover: '#164626',
  primaryLight: '#E8F3EC',
  primaryMuted: '#4A7C59',

  // Brand Gold-Bronze / Forest Accent (#A37835) & Dark (#7A561E)
  secondary: '#A37835',
  secondaryHover: '#7A561E',
  secondaryLight: '#FAF6ED',
  differenceBand: '#E2B86B',
  differenceBandBorder: '#C99C4D',
  footerDark: '#1C1C1C',

  // Accent
  accent: '#5B8F29',
  accentLight: '#EEF6E5',

  // Backgrounds & Surfaces
  background: '#FAF6ED',
  erpBackground: '#F7EED8',
  surface: '#FFFFFF',
  surfaceMuted: '#FAF6ED',
  sidebarBg: '#A37835',
  sidebarActiveBg: '#FAF7EE',

  // Borders
  border: '#E8D7B8',
  borderSubtle: '#EFE9D8',

  // Typography
  text: '#1F2937',
  textSecondary: '#4B5563',
  textMuted: '#6B7280',
  textOnPrimary: '#FFFFFF',
  textOnSidebar: '#FFFBF2',

  // Semantic Status
  success: '#15803D',
  successBg: '#DCFCE7',
  warning: '#B45309',
  warningBg: '#FEF3C7',
  error: '#B91C1C',
  errorBg: '#FEE2E2',
  info: '#1D4ED8',
  infoBg: '#DBEAFE',

  // Chart series (matching Milk/Case/Animal distribution charts)
  chartBlue: '#2563EB',
  chartBlueLight: '#93C5FD',
  chartGreen: '#10B981',
  chartAmber: '#F59E0B',
  chartPurple: '#8B5CF6',
  chartRed: '#EF4444',
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  '2xl': 32,
  '3xl': 48,
} as const;

export const radius = {
  sm: 6,
  md: 10,
  lg: 14,
  xl: 20,
  full: 9999,
} as const;

export const typography = {
  fontFamilySans: 'Inter, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
  fontFamilyDisplay: '"Plus Jakarta Sans", Inter, system-ui, sans-serif',
  sizes: {
    xs: 12,
    sm: 14,
    base: 16,
    lg: 18,
    xl: 20,
    '2xl': 24,
    '3xl': 30,
    '4xl': 36,
  },
} as const;

export const shadows = {
  card: '0 1px 3px 0 rgba(31, 41, 55, 0.06), 0 1px 2px -1px rgba(31, 41, 55, 0.04)',
  elevated: '0 10px 25px -5px rgba(31, 41, 55, 0.08), 0 4px 10px -6px rgba(31, 41, 55, 0.04)',
} as const;

export const designTokens = {
  colors,
  spacing,
  radius,
  typography,
  shadows,
} as const;

export type DesignTokens = typeof designTokens;
