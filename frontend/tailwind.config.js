/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        wisdom: {
          DEFAULT: '#043666',
          deep: '#021a32',
          accent: '#032b52',
          tint: '#f0f4f9',
          surface: '#e2ebf5',
        },
        dignity: {
          DEFAULT: '#E9C170',
          muted: '#BD944D',
          highlight: '#F7D896',
        },
      },
      fontFamily: {
        sans: ['Inter', 'Segoe UI', 'system-ui', 'sans-serif'],
        mono: ['JetBrains Mono', 'Cascadia Code', 'Consolas', 'monospace'],
      },
    },
  },
  plugins: [],
};
