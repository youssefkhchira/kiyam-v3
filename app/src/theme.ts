
export const light = {
  bg: '#F3F6F6',
  surface: '#FFFFFF',
  ink: '#12202A',
  muted: '#5E7380',
  line: '#DCE5E8',
  brand: '#1a9d55',
  onBrand: '#FFFFFF',
  accent: '#15560b',
  love: '#E0533D',
  soft: '#E3EFEE',
  danger: '#C23B2B',
};

export const dark: typeof light = {
  bg: '#0B1418',
  surface: '#131F25',
  ink: '#E8F0F2',
  muted: '#8CA3AD',
  line: '#223038',
  brand: '#3CC1B7',
  onBrand: '#06201F',
  accent: '#F0B454',
  love: '#F26B55',
  soft: '#173035',
  danger: '#F0786A',
};

export type Theme = typeof light;

export const font = {
  regular: 'Cairo_400Regular',
  semi: 'Cairo_600SemiBold',
  bold: 'Cairo_800ExtraBold',
} as const;

export const REACTIONS: { type: string; emoji: string }[] = [
  { type: 'LIKE', emoji: '' },
  { type: 'LOVE', emoji: '❤️' },
  { type: 'HAHA', emoji: '😂' },
  { type: 'WOW', emoji: '😮' },
  { type: 'SAD', emoji: '😢' },
];
