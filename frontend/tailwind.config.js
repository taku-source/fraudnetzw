/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        base: {
          bg: '#0F1419',      // deep charcoal-blue, not pure black
          surface: '#171D26', // card/panel surface
          raised: '#1E2530',  // hovered/raised surface
          border: '#2A323D',
          borderLight: '#374150',
        },
        text: {
          primary: '#E8ECF1',
          secondary: '#8B96A5',
          muted: '#5C6774',
        },
        accent: {
          DEFAULT: '#5B8DBA', // steady, trustworthy blue — primary actions
          hover: '#71A0C9',
        },
        risk: {
          low: '#4A9B7F',
          medium: '#D4A94D',
          high: '#C4633F',
          critical: '#B8455C',
        },
      },
      fontFamily: {
        display: ['"Space Grotesk"', 'sans-serif'],
        body: ['"Inter"', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'monospace'],
      },
    },
  },
  plugins: [],
}
