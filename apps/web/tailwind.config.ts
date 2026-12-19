import type { Config } from 'tailwindcss';

export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        mist: 'var(--bg-mist)',
        fog: 'var(--bg-fog)',
        surface: 'var(--bg-surface)',
        steel: 'var(--ink-steel)',
        ink: 'var(--ink-navy)',
        borderline: 'var(--border-line)',
        signal: {
          safe: '#1F9D63',
          risk: '#E8A317',
          critical: '#D64045',
          insufficient: '#7A8499',
          info: '#2F6FDE',
        },
      },
      fontFamily: {
        board: ['"Barlow Condensed"', 'system-ui', 'sans-serif'],
        sans: ['Inter', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'monospace'],
      },
    },
  },
  plugins: [],
} satisfies Config;
