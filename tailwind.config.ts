import type { Config } from 'tailwindcss';
import { colors, fonts } from './app/design/tokens';

export default {
  content: ['./app/**/*.{js,jsx,ts,tsx}'],
  theme: {
    extend: {
      colors: { ed: colors },
      fontFamily: fonts,
      maxWidth: { page: '94rem' },
    },
  },
  plugins: [],
} satisfies Config;
