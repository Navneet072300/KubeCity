/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx,ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        mono: ['JetBrains Mono', 'Fira Code', 'monospace'],
      },
      colors: {
        city: {
          bg: '#0a0e1a',
          surface: '#111827',
          border: '#1f2937',
          accent: '#22d3ee',
        },
      },
      animation: {
        'pulse-red': 'pulse-red 1.5s ease-in-out infinite',
        fire: 'fire 0.3s ease-in-out infinite alternate',
        scaffold: 'scaffold 1s ease-in-out infinite',
        glow: 'glow 2s ease-in-out infinite alternate',
      },
      keyframes: {
        'pulse-red': {
          '0%, 100%': { boxShadow: '0 0 0 0 rgba(239,68,68,0.7)' },
          '50%': { boxShadow: '0 0 0 8px rgba(239,68,68,0)' },
        },
        fire: {
          '0%': { transform: 'scaleY(1) scaleX(1)' },
          '100%': { transform: 'scaleY(1.2) scaleX(0.9)' },
        },
        scaffold: {
          '0%, 100%': { opacity: '0.5' },
          '50%': { opacity: '1' },
        },
        glow: {
          '0%': { filter: 'brightness(1)' },
          '100%': { filter: 'brightness(1.4)' },
        },
      },
    },
  },
  plugins: [],
}
