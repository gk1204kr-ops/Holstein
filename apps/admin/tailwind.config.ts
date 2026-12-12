import type { Config } from 'tailwindcss';

const config: Config = {
  darkMode: 'class',
  content: ['./src/**/*.{js,ts,jsx,tsx,mdx}'],
  theme: {
    extend: {
      colors: {
        erp: {
          ochre: '#A57C36',
          'ochre-dark': '#8D682B',
          cream: '#F7EED8',
          badge: '#FDF3DB',
          green: '#1E5B32',
        },
      },
    },
  },
  plugins: [],
};

export default config;
