type ColorName = keyof typeof lightColors;

export const DEFAULT_DARK_MODE = false;

const lightColors = {
  white: '#FFFFFF',
  ink: '#151D2E',
  muted: '#687893',
  blue: '#2863EE',
  blueDark: '#174FCB',
  paleBlue: '#EEF5FF',
  border: '#C9D5E6',
  soft: '#F6F8FB',
  green: '#176B3B',
  greenSoft: '#D9F9E6',
  orange: '#9B4310',
  red: '#C3261C',
  redSoft: '#FFF4F3',
};

const darkColors: typeof lightColors = {
  white: '#111827',
  ink: '#F3F7FF',
  muted: '#AAB8CC',
  blue: '#79A6FF',
  blueDark: '#B7D0FF',
  paleBlue: '#1B335C',
  border: '#34445B',
  soft: '#182233',
  green: '#76D69C',
  greenSoft: '#183A2A',
  orange: '#F4B183',
  red: '#FF958C',
  redSoft: '#42211F',
};

let darkModeEnabled = DEFAULT_DARK_MODE;

export const colors = new Proxy(lightColors, {
  get(_target, property: ColorName) {
    return (darkModeEnabled ? darkColors : lightColors)[property];
  },
});

export function setDarkMode(enabled: boolean) {
  darkModeEnabled = enabled;
}

export function isDarkMode() {
  return darkModeEnabled;
}
