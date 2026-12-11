import type { ThemeId } from '../types';

export interface ThemeConfig {
  id: ThemeId;
  name: string;
  isDark: boolean;
  backdropImage: string;
  swatchGradient: string;
  /** CSS overlay gradient applied above the wallpaper for guaranteed text legibility */
  scrimStyle: string;
  /** Root shell background color */
  shellBg: string;
  /** Top bar / tab strip surface */
  chromeBg: string;
  /** Glass card surface */
  cardBg: string;
  /** Elevated modal / drawer surface */
  elevatedBg: string;
  /** Primary text color */
  textPrimary: string;
  /** Secondary / muted text color */
  textSecondary: string;
  /** Subtle hairline border */
  borderColor: string;
  /** Primary brand / action accent hex */
  accentHex: string;
  /** Secondary complementary accent hex */
  secondaryHex: string;
  /** Soft tinted surface for active tab / hover */
  accentSoft: string;
  /** Text color on solid accent button */
  accentContrastText: string;
}

export const THEMES: Record<ThemeId, ThemeConfig> = {
  cyberpunk: {
    id: 'cyberpunk',
    name: 'Cyberpunk Dark',
    isDark: true,
    backdropImage: '/src/assets/images/theme_cyberpunk_1797015764044.jpg',
    swatchGradient: 'linear-gradient(135deg, #090d16 0%, #06b6d4 100%)',
    scrimStyle:
      'linear-gradient(180deg, rgba(7, 10, 18, 0.72) 0%, rgba(7, 10, 18, 0.84) 55%, rgba(6, 9, 15, 0.94) 100%)',
    shellBg: '#070a12',
    chromeBg: 'rgba(10, 14, 24, 0.88)',
    cardBg: 'rgba(14, 19, 32, 0.78)',
    elevatedBg: 'rgba(15, 21, 36, 0.96)',
    textPrimary: '#f1f5f9',
    textSecondary: '#94a3b8',
    borderColor: 'rgba(56, 189, 248, 0.18)',
    accentHex: '#06b6d4',
    secondaryHex: '#10b981',
    accentSoft: 'rgba(6, 182, 212, 0.15)',
    accentContrastText: '#04131a',
  },
  'flower-hill': {
    id: 'flower-hill',
    name: 'Sunny Flower Hill',
    isDark: false,
    backdropImage: '/src/assets/images/theme_flower_hill_1797015765258.jpg',
    swatchGradient: 'linear-gradient(135deg, #fde047 0%, #22c55e 100%)',
    scrimStyle:
      'linear-gradient(180deg, rgba(255, 252, 240, 0.48) 0%, rgba(255, 250, 235, 0.62) 60%, rgba(250, 247, 236, 0.78) 100%)',
    shellBg: '#f9f6ea',
    chromeBg: 'rgba(255, 252, 242, 0.88)',
    cardBg: 'rgba(255, 253, 247, 0.86)',
    elevatedBg: 'rgba(255, 253, 248, 0.97)',
    textPrimary: '#14261c',
    textSecondary: '#3f5246',
    borderColor: 'rgba(20, 83, 45, 0.16)',
    accentHex: '#059669',
    secondaryHex: '#d97706',
    accentSoft: 'rgba(5, 150, 105, 0.12)',
    accentContrastText: '#ffffff',
  },
  city: {
    id: 'city',
    name: 'City Skyline',
    isDark: true,
    backdropImage: '/src/assets/images/theme_city_1797015765037.jpg',
    swatchGradient: 'linear-gradient(135deg, #1e293b 0%, #38bdf8 100%)',
    scrimStyle:
      'linear-gradient(180deg, rgba(11, 18, 34, 0.66) 0%, rgba(11, 18, 34, 0.80) 60%, rgba(9, 14, 28, 0.92) 100%)',
    shellBg: '#0b1222',
    chromeBg: 'rgba(15, 23, 42, 0.88)',
    cardBg: 'rgba(18, 28, 50, 0.78)',
    elevatedBg: 'rgba(17, 25, 45, 0.96)',
    textPrimary: '#f8fafc',
    textSecondary: '#cbd5e1',
    borderColor: 'rgba(148, 163, 184, 0.22)',
    accentHex: '#38bdf8',
    secondaryHex: '#f59e0b',
    accentSoft: 'rgba(56, 189, 248, 0.16)',
    accentContrastText: '#081826',
  },
  'mountain-sunset': {
    id: 'mountain-sunset',
    name: 'Mountain Sunset',
    isDark: true,
    backdropImage: '/src/assets/images/theme_mountain_sunset_1797015764819.jpg',
    swatchGradient: 'linear-gradient(135deg, #fb923c 0%, #7c3aed 100%)',
    scrimStyle:
      'linear-gradient(180deg, rgba(22, 13, 24, 0.60) 0%, rgba(22, 13, 24, 0.78) 60%, rgba(16, 10, 18, 0.92) 100%)',
    shellBg: '#140c16',
    chromeBg: 'rgba(26, 16, 28, 0.88)',
    cardBg: 'rgba(30, 19, 34, 0.80)',
    elevatedBg: 'rgba(32, 20, 36, 0.96)',
    textPrimary: '#fdf4f0',
    textSecondary: '#d6c3cc',
    borderColor: 'rgba(251, 146, 60, 0.22)',
    accentHex: '#fb923c',
    secondaryHex: '#f43f5e',
    accentSoft: 'rgba(251, 146, 60, 0.16)',
    accentContrastText: '#230d05',
  },
  beach: {
    id: 'beach',
    name: 'Golden Beach',
    isDark: false,
    backdropImage: '/src/assets/images/theme_beach_1797015765920.jpg',
    swatchGradient: 'linear-gradient(135deg, #38bdf8 0%, #fbbf24 100%)',
    scrimStyle:
      'linear-gradient(180deg, rgba(255, 250, 242, 0.44) 0%, rgba(248, 246, 240, 0.64) 60%, rgba(242, 245, 248, 0.82) 100%)',
    shellBg: '#f6f2e9',
    chromeBg: 'rgba(252, 249, 242, 0.88)',
    cardBg: 'rgba(255, 252, 247, 0.86)',
    elevatedBg: 'rgba(255, 253, 249, 0.97)',
    textPrimary: '#0e2433',
    textSecondary: '#3b5566',
    borderColor: 'rgba(8, 145, 178, 0.20)',
    accentHex: '#0891b2',
    secondaryHex: '#ea580c',
    accentSoft: 'rgba(8, 145, 178, 0.12)',
    accentContrastText: '#ffffff',
  },
};

export const THEME_LIST: ThemeConfig[] = Object.values(THEMES);
