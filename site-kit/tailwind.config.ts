import type { Config } from 'tailwindcss';

const config: Config = {
  content: { relative: true, files: ['./src/**/*.{ts,tsx}'] },
  theme: {
    extend: {
      colors: {
        page: 'var(--bg)',
        ink: 'var(--ink)',
        soft: 'var(--soft)',
        line: 'var(--line)',
        surface: 'var(--card)',
        'accent-ink': 'var(--accent-ink)',
      },
      fontFamily: {
        heading: 'var(--font-heading)',
        body: 'var(--font-body)',
      },
    },
  },
  plugins: [],
};

export default config;
