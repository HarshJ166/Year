import { useColorScheme } from 'react-native';

export const light = {
  bg: '#F2F4F1', surface: '#FAFBF9', ink: '#1C1D20', soft: '#5A5C5E', line: '#DCDEDB', edge: '#858787', onInk: '#F2F4F1',
  accent: '#FFC92B', onAccent: '#1C1D20', todayRing: '#1C1D20', future: '#C9CBC8',
  ramp: ['#DCDEDB', '#B4B6B5', '#868888', '#515355', '#1C1D20'],
};
export const dark: typeof light = {
  bg: '#1C1D20', surface: '#26272A', ink: '#F2F4F1', soft: '#A6A8A7', line: '#343538', edge: '#77797A', onInk: '#1C1D20',
  accent: '#FFC92B', onAccent: '#1C1D20', todayRing: '#FFC92B', future: '#45464A',
  ramp: ['#323336', '#505254', '#7C7E7F', '#B2B4B2', '#F2F4F1'],
};
export type Theme = typeof light;
export const useTheme = () => (useColorScheme() === 'dark' ? dark : light);
export const font = { 400: 'Parkinsans_400Regular', 500: 'Parkinsans_500Medium', 600: 'Parkinsans_600SemiBold' } as const;
