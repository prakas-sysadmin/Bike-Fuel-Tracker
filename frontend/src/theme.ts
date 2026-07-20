// Design tokens for both dark and light themes
export type ColorScheme = {
  surface: string;
  onSurface: string;
  surfaceSecondary: string;
  onSurfaceSecondary: string;
  surfaceTertiary: string;
  onSurfaceTertiary: string;
  brand: string;
  brandPrimary: string;
  onBrandPrimary: string;
  brandSecondary: string;
  onBrandSecondary: string;
  brandTertiary: string;
  onBrandTertiary: string;
  success: string;
  warning: string;
  error: string;
  info: string;
  border: string;
  borderStrong: string;
  divider: string;
  muted: string;
};

export const darkColors: ColorScheme = {
  surface: '#090A0C',
  onSurface: '#FDFDFD',
  surfaceSecondary: '#16191D',
  onSurfaceSecondary: '#E2E8F0',
  surfaceTertiary: '#22262B',
  onSurfaceTertiary: '#CBD5E1',
  brand: '#005F73',
  brandPrimary: '#00839B',
  onBrandPrimary: '#FFFFFF',
  brandSecondary: '#00E676',
  onBrandSecondary: '#00331A',
  brandTertiary: '#003A47',
  onBrandTertiary: '#80D8E9',
  success: '#00E676',
  warning: '#FFB300',
  error: '#FF5252',
  info: '#4DD0E1',
  border: '#22262B',
  borderStrong: '#3A414A',
  divider: '#16191D',
  muted: '#8B95A3',
};

export const lightColors: ColorScheme = {
  surface: '#F8FAFB',
  onSurface: '#0E1216',
  surfaceSecondary: '#FFFFFF',
  onSurfaceSecondary: '#0E1216',
  surfaceTertiary: '#EEF2F5',
  onSurfaceTertiary: '#334155',
  brand: '#005F73',
  brandPrimary: '#005F73',
  onBrandPrimary: '#FFFFFF',
  brandSecondary: '#009E4E',
  onBrandSecondary: '#FFFFFF',
  brandTertiary: '#DFF3F7',
  onBrandTertiary: '#005F73',
  success: '#009E4E',
  warning: '#B08000',
  error: '#D32F2F',
  info: '#0288D1',
  border: '#E2E8F0',
  borderStrong: '#CBD5E1',
  divider: '#E2E8F0',
  muted: '#64748B',
};

// Backward compat: some legacy imports still use `colors`
export const colors = darkColors;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
  xxxl: 48,
};

export const radius = {
  sm: 6,
  md: 12,
  lg: 20,
  pill: 999,
};

export const images = {
  heroMotorcycle:
    'https://images.unsplash.com/photo-1653554933059-38638b993b40?crop=entropy&cs=srgb&fm=jpg&ixid=M3w4NTYxODd8MHwxfHNlYXJjaHwxfHxkYXJrJTIwc2xlZWslMjBtb3RvcmN5Y2xlJTIwY2xvc2UlMjB1cCUyMHRhbmt8ZW58MHx8fHwxNzg0NTI4ODE1fDA&ixlib=rb-4.1.0&q=85',
  emptyGasStation:
    'https://images.unsplash.com/photo-1695561324569-5e47c76dc0a3?crop=entropy&cs=srgb&fm=jpg&ixid=M3w3NTY2ODh8MHwxfHNlYXJjaHwxfHxnYXMlMjBzdGF0aW9uJTIwcHVtcCUyMG5pZ2h0fGVufDB8fHx8MTc4NDUyODgxNXww&ixlib=rb-4.1.0&q=85',
  emptyRoad:
    'https://images.unsplash.com/photo-1495709165577-351d14380bdd?crop=entropy&cs=srgb&fm=jpg&ixid=M3w3NDk1ODF8MHwxfHNlYXJjaHwxfHxlbXB0eSUyMGRhcmslMjByb2FkJTIwbmlnaHR8ZW58MHx8fHwxNzg0NTI4ODE1fDA&ixlib=rb-4.1.0&q=85',
};
