export const colors = {
  bg: '#F8F7F4',
  surface: '#FFFFFF',
  surfaceMuted: '#F2EFE9',
  border: '#E7E4DC',
  borderStrong: '#D6D1C6',
  text: '#1C1917',
  textSecondary: '#57534E',
  textMuted: '#A8A29E',
  primary: '#15803D',
  primaryDark: '#166534',
  primarySoft: '#ECFDF3',
  primaryBorder: '#BBF7D0',
  accent: '#EA580C',
  accentDark: '#C2410C',
  accentSoft: '#FFF7ED',
  accentBorder: '#FED7AA',
  info: '#0369A1',
  infoSoft: '#F0F9FF',
  infoBorder: '#BAE6FD',
  danger: '#DC2626',
  dangerSoft: '#FEF2F2',
  dangerBorder: '#FECACA',
  overlay: 'rgba(28, 25, 23, 0.55)',
  white: '#FFFFFF',
} as const;

export const radius = {
  sm: 10,
  md: 14,
  lg: 20,
  xl: 26,
  pill: 999,
} as const;

export const shadow = {
  card: {
    shadowColor: '#1C1917',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 2,
  },
  floating: {
    shadowColor: '#1C1917',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.12,
    shadowRadius: 16,
    elevation: 6,
  },
} as const;
