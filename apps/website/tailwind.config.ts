import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./src/**/*.{js,ts,jsx,tsx,mdx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          forest: '#A37835',
          dark: '#7A561E',
          surface: '#FAF6ED',
          border: '#E8D7B8',
          green: '#1E5B32',
          'green-dark': '#164626',
          'green-light': '#E8F3EC',
          ochre: '#A37835',
          cream: '#FAF6ED',
          canvas: '#FFFFFF',
        },
      },
    },
  },
  plugins: [],
};

export default config;
