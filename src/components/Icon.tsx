import Svg, { Path } from 'react-native-svg';

// The app's own small line icons, drawn in one stroke weight so they look the same on every phone
// (emoji differ between iPhone, Android and the web and break the two-colour look).
const PATHS = {
  flame: 'M12 3c1 3.5 5 5.5 5 10.5a5 5 0 0 1-10 0c0-2 .8-3.3 2-4.5 0 2 .8 3 2 3 .3-3-1-5.5 1-9z',
  bolt: 'M13 2.5 4.5 14H11l-1 7.5L18.5 10H12z',
  tree: 'M12 2.5 6.5 10H9l-4 6h14l-4-6h2.5z M12 16v5',
  sweet: 'M6 12.5h12l-1.5 8h-9z M7 12.5a5 5 0 0 1 10 0 M12 4v3.5',
  savory: 'M8 9.5h8l1 11H7z M9 9.5a3 3 0 0 1 6 0 M11 6.5h.01 M13 6.5h.01 M12 4.5h.01',
  meat: 'M4.5 12a7.5 5.5 0 1 0 15 0a7.5 5.5 0 1 0-15 0z M9.5 12a2 1.6 0 1 0 4 0a2 1.6 0 1 0-4 0z',
  fish: 'M3 12c3-5 9-6 13-2l4.5-3v10L16 14c-4 4-10 3-13-2z M8 11h.01',
  veg: 'M5 19C5 10 10 5 19 5c0 9-5 14-14 14z M5 19l9-9',
  vegan: 'M12 21v-8 M12 13c0-4-3-6.5-7.5-6.5C4.5 10.5 8 13 12 13z M12 15c0-3 2.5-5 6.5-5 0 3-2.5 5-6.5 5z',
  clock: 'M12 4a8 8 0 1 0 0 16a8 8 0 1 0 0-16z M12 8v4.5l3 2',
  people: 'M9 11a3 3 0 1 0 0-6a3 3 0 0 0 0 6z M3.5 19c0-3 2.5-5 5.5-5s5.5 2 5.5 5 M16 5.5a3 3 0 0 1 0 5.5 M17.5 14c2 .6 3 2.4 3 5',
  cart: 'M3 4.5h2.5l2 10.5h10l2-7.5H7 M9.5 19.5h.01 M16.5 19.5h.01',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  pot: 'M5 10h14v6a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3z M3 12h2 M19 12h2 M9 7c0-1 1-1 1-2 M14 7c0-1 1-1 1-2',
  bulb: 'M9 17h6 M10 20h4 M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z',
  alert: 'M12 4 3 19.5h18z M12 10v4.5 M12 17.2h.01',
} as const;
export type IconName = keyof typeof PATHS;

export function Icon({ name, size = 16, color = '#FFFFFF', width = 1.8 }: { name: IconName; size?: number; color?: string; width?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d={PATHS[name]} fill="none" stroke={color} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}
